import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, SessionRevokeReason, SubscriptionPlan } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { REFRESH_LOCK_PREFIX, REVOKED_TOKEN_PREFIX } from '../../common/constants/cache-keys';
import { AccessTokenPayload } from '../../common/types/authenticated-user';
import { newId } from '../../common/utils/id';

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
  refreshExpiresIn: number;
};

export type IssueTokensInput = {
  userId: string;
  email: string;
  deviceId: string;
  plan: SubscriptionPlan;
  ip?: string;
  userAgent?: string;
  /** Continues an existing rotation lineage; omit to start a new one at login. */
  familyId?: string;
  rotatedFromId?: string;
  tx?: Prisma.TransactionClient;
};

/**
 * Issues, rotates and revokes tokens.
 *
 * The refresh token is opaque (never a JWT) and stored only as a SHA-256 digest.
 * Every use rotates it. Presenting an already-rotated token is treated as theft:
 * the whole family is revoked immediately. See docs/05-security.md §2.
 */
@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly crypto: CryptoService,
  ) {}

  async issue(input: IssueTokensInput): Promise<{ tokens: TokenPair; sessionId: string }> {
    const client = input.tx ?? this.prisma;
    const sessionId = newId();
    const familyId = input.familyId ?? newId();

    const refreshToken = this.crypto.generateToken(32);
    const refreshTtlDays = this.config.getOrThrow<number>('auth.refreshTokenTtlDays');
    const expiresAt = new Date(Date.now() + refreshTtlDays * 86_400_000);

    await client.session.create({
      data: {
        id: sessionId,
        userId: input.userId,
        deviceId: input.deviceId,
        refreshTokenHash: this.crypto.hashToken(refreshToken),
        familyId,
        rotatedFromId: input.rotatedFromId ?? null,
        ip: input.ip ?? null,
        userAgent: input.userAgent?.slice(0, 400) ?? null,
        expiresAt,
      },
    });

    const accessToken = await this.signAccessToken({
      sub: input.userId,
      email: input.email,
      sid: sessionId,
      did: input.deviceId,
      plan: input.plan,
      jti: newId(),
    });

    return {
      sessionId,
      tokens: {
        accessToken,
        refreshToken,
        accessExpiresIn: this.config.getOrThrow<number>('auth.accessTokenTtlSeconds'),
        refreshExpiresIn: refreshTtlDays * 86_400,
      },
    };
  }

  /**
   * Exchanges a refresh token for a new pair. Serialised per family with a Redis
   * lock so a double-submit from a flaky mobile connection cannot rotate twice
   * and self-trigger the reuse alarm.
   */
  async rotate(refreshToken: string, ip?: string, userAgent?: string): Promise<TokenPair> {
    const tokenHash = this.crypto.hashToken(refreshToken);

    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: {
        user: { select: { id: true, email: true, status: true } },
        device: { select: { id: true, revokedAt: true } },
      },
    });

    if (!session) {
      throw AppException.unauthorized(
        ERROR_CODES.TOKEN_INVALID,
        'That session is no longer valid. Please sign in again.',
      );
    }

    // A revoked-but-presented token means the token leaked: burn the family.
    if (session.revokedAt) {
      await this.revokeFamily(session.familyId, SessionRevokeReason.TOKEN_REUSE_DETECTED);
      this.logger.warn(`Refresh token reuse detected for family ${session.familyId}`);
      throw AppException.unauthorized(
        ERROR_CODES.TOKEN_REUSE_DETECTED,
        'For your security, all sessions on this device were signed out. Please sign in again.',
        { familyId: session.familyId },
      );
    }

    if (session.expiresAt < new Date()) {
      await this.revokeSession(session.id, SessionRevokeReason.EXPIRED);
      throw AppException.unauthorized(
        ERROR_CODES.TOKEN_EXPIRED,
        'Your session expired. Please sign in again.',
      );
    }

    if (session.device.revokedAt) {
      throw AppException.unauthorized(
        ERROR_CODES.SESSION_REVOKED,
        'This device was signed out. Please sign in again.',
      );
    }

    if (session.user.status !== 'ACTIVE') {
      throw AppException.unauthorized(
        ERROR_CODES.ACCOUNT_SUSPENDED,
        'This account is not active. Contact support for help.',
      );
    }

    const plan = await this.resolvePlan(session.userId);

    const result = await this.redis.withLock(
      `${REFRESH_LOCK_PREFIX}${session.familyId}`,
      5000,
      async () =>
        this.prisma.$transaction(async (tx) => {
          // Re-read inside the lock: another request may have rotated already.
          const fresh = await tx.session.findUnique({
            where: { id: session.id },
            select: { revokedAt: true },
          });
          if (fresh?.revokedAt) {
            throw AppException.unauthorized(
              ERROR_CODES.TOKEN_INVALID,
              'That session was already refreshed. Please retry.',
            );
          }

          await tx.session.update({
            where: { id: session.id },
            data: { revokedAt: new Date(), revokedReason: SessionRevokeReason.USER_LOGOUT },
          });

          const issued = await this.issue({
            userId: session.userId,
            email: session.user.email,
            deviceId: session.deviceId,
            plan,
            ip,
            userAgent,
            familyId: session.familyId,
            rotatedFromId: session.id,
            tx,
          });

          await tx.device.update({
            where: { id: session.deviceId },
            data: { lastActiveAt: new Date(), ...(ip ? { lastIp: ip } : {}) },
          });

          return issued.tokens;
        }),
    );

    if (!result) {
      throw AppException.unauthorized(
        ERROR_CODES.TOKEN_INVALID,
        'Another refresh is in progress. Please retry in a moment.',
      );
    }

    return result;
  }

  async revokeSession(sessionId: string, reason: SessionRevokeReason): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    await this.denyAccessToken(sessionId);
  }

  async revokeFamily(familyId: string, reason: SessionRevokeReason): Promise<number> {
    const sessions = await this.prisma.session.findMany({
      where: { familyId, revokedAt: null },
      select: { id: true },
    });

    const result = await this.prisma.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });

    await Promise.all(sessions.map((session) => this.denyAccessToken(session.id)));
    return result.count;
  }

  async revokeAllForUser(
    userId: string,
    reason: SessionRevokeReason,
    exceptSessionId?: string,
  ): Promise<number> {
    const where = {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
    };

    const sessions = await this.prisma.session.findMany({ where, select: { id: true } });
    const result = await this.prisma.session.updateMany({
      where,
      data: { revokedAt: new Date(), revokedReason: reason },
    });

    await Promise.all(sessions.map((session) => this.denyAccessToken(session.id)));
    return result.count;
  }

  async revokeAllForDevice(deviceId: string, reason: SessionRevokeReason): Promise<number> {
    const sessions = await this.prisma.session.findMany({
      where: { deviceId, revokedAt: null },
      select: { id: true },
    });

    const result = await this.prisma.session.updateMany({
      where: { deviceId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });

    await Promise.all(sessions.map((session) => this.denyAccessToken(session.id)));
    return result.count;
  }

  /**
   * Adds the session to the deny-list for the remaining access-token lifetime, so
   * revocation is instant instead of waiting out the 15-minute TTL.
   */
  private async denyAccessToken(sessionId: string): Promise<void> {
    const ttl = this.config.getOrThrow<number>('auth.accessTokenTtlSeconds');
    await this.redis.client.set(`${REVOKED_TOKEN_PREFIX}${sessionId}`, '1', 'EX', ttl + 60);
  }

  private async signAccessToken(payload: AccessTokenPayload): Promise<string> {
    return this.jwt.signAsync(payload, {
      privateKey: this.config.getOrThrow<string>('auth.jwtPrivateKey'),
      algorithm: 'RS256',
      expiresIn: this.config.getOrThrow<string>('auth.accessTokenTtl'),
      issuer: this.config.getOrThrow<string>('auth.jwtIssuer'),
      audience: this.config.getOrThrow<string>('auth.jwtAudience'),
    });
  }

  private async resolvePlan(userId: string): Promise<SubscriptionPlan> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { plan: true, status: true, currentPeriodEnd: true },
    });
    if (!subscription) return SubscriptionPlan.FREE;
    const stillPaid =
      subscription.status === 'ACTIVE' ||
      subscription.status === 'IN_GRACE_PERIOD' ||
      (subscription.currentPeriodEnd ?? new Date(0)) > new Date();
    return stillPaid ? subscription.plan : SubscriptionPlan.FREE;
  }
}
