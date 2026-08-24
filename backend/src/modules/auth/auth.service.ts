import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, SessionRevokeReason, SubscriptionPlan } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { LOGIN_ATTEMPT_PREFIX, MFA_CHALLENGE_PREFIX } from '../../common/constants/cache-keys';
import { RequestContext } from '../../common/decorators/device-context.decorator';
import { newId } from '../../common/utils/id';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { DevicesService } from '../devices/devices.service';
import { SpacesService } from '../spaces/spaces.service';
import { MfaService } from './mfa.service';
import { TokenService } from '../sessions/token.service';
import {
  ChangePasswordDto,
  DeviceInfoDto,
  ForgotPasswordDto,
  LoginDto,
  MfaVerifyDto,
  RegisterDto,
  ResetPasswordDto,
} from './dto/auth.dto';

type MfaChallenge = { userId: string; email: string };

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly crypto: CryptoService,
    private readonly config: ConfigService,
    private readonly tokens: TokenService,
    private readonly mfa: MfaService,
    private readonly devices: DevicesService,
    private readonly spaces: SpacesService,
    private readonly activity: ActivityService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly entitlements: EntitlementsService,
  ) {}

  // ---- registration --------------------------------------------------------

  async register(dto: RegisterDto, ctx: RequestContext) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) {
      throw AppException.conflict(
        ERROR_CODES.EMAIL_IN_USE,
        'An account with that email already exists. Try signing in instead.',
      );
    }

    const passwordHash = await this.crypto.hashPassword(dto.password);
    const userId = newId();

    // One transaction: a half-created account with no default space or
    // subscription row would break the dashboard on first launch.
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          id: userId,
          email: dto.email,
          passwordHash,
          displayName: dto.displayName,
          vaultSalt: this.crypto.generateVaultSalt(),
          preferences: { create: { id: newId() } },
          subscription: {
            create: { id: newId(), plan: SubscriptionPlan.FREE, status: 'ACTIVE' },
          },
        },
        select: { id: true, email: true, displayName: true, createdAt: true },
      });

      await this.spaces.createDefaultSpaces(created.id, tx);
      return created;
    });

    const device = await this.devices.register(user.id, dto.device, ctx);
    const { tokens } = await this.tokens.issue({
      userId: user.id,
      email: user.email,
      deviceId: device.id,
      plan: SubscriptionPlan.FREE,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });

    await this.activity.record({
      userId: user.id,
      type: ACTIVITY_TYPES.LOGIN,
      description: `Account created on ${dto.device.name}`,
      deviceId: device.id,
      ip: ctx.ip,
    });
    await this.audit.record({
      actorUserId: user.id,
      action: 'auth.register',
      resource: 'user',
      resourceId: user.id,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });

    return { user: await this.publicUser(user.id), tokens, device };
  }

  // ---- login ---------------------------------------------------------------

  async login(dto: LoginDto, ctx: RequestContext) {
    await this.assertNotLockedOut(dto.email, ctx.ip);

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        status: true,
        mfaEnabled: true,
      },
    });

    // Verify a dummy hash when the user does not exist so the response time does
    // not reveal whether the email is registered.
    const passwordValid = user
      ? await this.crypto.verifyPassword(user.passwordHash, dto.password)
      : await this.crypto.verifyPassword(DUMMY_HASH, dto.password);

    if (!user || !passwordValid) {
      await this.recordFailedAttempt(dto.email, ctx.ip);
      if (user) {
        await this.activity.record({
          userId: user.id,
          type: ACTIVITY_TYPES.LOGIN_FAILED,
          description: 'Incorrect password',
          ip: ctx.ip,
        });
      }
      throw AppException.unauthorized(
        ERROR_CODES.INVALID_CREDENTIALS,
        'That email or password is not correct.',
      );
    }

    if (user.status === 'SUSPENDED') {
      throw AppException.unauthorized(
        ERROR_CODES.ACCOUNT_SUSPENDED,
        'This account is suspended. Contact support for help.',
      );
    }

    await this.clearFailedAttempts(dto.email, ctx.ip);

    if (user.mfaEnabled) {
      if (!dto.mfaCode) {
        return { mfaRequired: true as const, mfaToken: await this.issueMfaChallenge(user) };
      }
      const { ok, usedRecoveryCode } = await this.mfa.verify(user.id, dto.mfaCode);
      if (!ok) {
        await this.recordFailedAttempt(dto.email, ctx.ip);
        throw AppException.badRequest(
          ERROR_CODES.MFA_INVALID,
          'That verification code did not match.',
        );
      }
      if (usedRecoveryCode) await this.onRecoveryCodeUsed(user.id, ctx);
    }

    return this.completeLogin(user.id, user.email, dto.device, ctx);
  }

  /** Second leg of the two-step MFA login. */
  async verifyMfa(dto: MfaVerifyDto, ctx: RequestContext) {
    const challengeKey = `${MFA_CHALLENGE_PREFIX}${this.crypto.hashToken(dto.mfaToken)}`;
    const challenge = await this.redis.get<MfaChallenge>(challengeKey);

    if (!challenge) {
      throw AppException.unauthorized(
        ERROR_CODES.TOKEN_EXPIRED,
        'That verification step expired. Please sign in again.',
      );
    }

    const { ok, usedRecoveryCode } = await this.mfa.verify(challenge.userId, dto.code);
    if (!ok) {
      await this.recordFailedAttempt(challenge.email, ctx.ip);
      throw AppException.badRequest(ERROR_CODES.MFA_INVALID, 'That verification code did not match.');
    }

    await this.redis.del(challengeKey);
    if (usedRecoveryCode) await this.onRecoveryCodeUsed(challenge.userId, ctx);

    return this.completeLogin(challenge.userId, challenge.email, dto.device, ctx);
  }

  private async completeLogin(
    userId: string,
    email: string,
    deviceInfo: DeviceInfoDto,
    ctx: RequestContext,
  ) {
    const knownDevice = await this.prisma.device.findUnique({
      where: { userId_installationId: { userId, installationId: deviceInfo.installationId } },
      select: { id: true },
    });

    const device = await this.devices.register(userId, deviceInfo, ctx);
    const plan = await this.entitlements.resolvePlan(userId);

    const { tokens } = await this.tokens.issue({
      userId,
      email,
      deviceId: device.id,
      plan,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });

    await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.LOGIN,
      description: `Signed in on ${deviceInfo.name}`,
      deviceId: device.id,
      ip: ctx.ip,
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'auth.login',
      resource: 'session',
      resourceId: device.id,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });

    // A first-time device is the signal that matters for account takeover.
    if (!knownDevice) {
      await this.activity.record({
        userId,
        type: ACTIVITY_TYPES.DEVICE_REGISTERED,
        description: `${deviceInfo.name} (${deviceInfo.model ?? deviceInfo.platform})`,
        deviceId: device.id,
        ip: ctx.ip,
      });
      await this.notifications.dispatch({
        userId,
        category: 'SECURITY',
        type: 'security.new_device',
        title: 'New device signed in',
        body: `${deviceInfo.name} just signed in to your MultiVault account. If this was not you, sign it out now.`,
        deepLink: 'multivault://settings/devices',
        bypassQuietHours: true,
        highPriority: true,
      });
    }

    return { user: await this.publicUser(userId), tokens, device };
  }

  // ---- logout --------------------------------------------------------------

  async logout(refreshToken: string, userId: string, ctx: RequestContext) {
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: this.crypto.hashToken(refreshToken) },
      select: { id: true, userId: true, deviceId: true },
    });

    // Silent success: telling a caller their token was already invalid gives an
    // attacker a token-probing oracle for nothing in return.
    if (!session || session.userId !== userId) return;

    await this.tokens.revokeSession(session.id, SessionRevokeReason.USER_LOGOUT);
    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.LOGOUT,
      deviceId: session.deviceId,
      ip: ctx.ip,
    });
  }

  async logoutAll(userId: string, currentSessionId: string, ctx: RequestContext) {
    const revokedCount = await this.tokens.revokeAllForUser(
      userId,
      SessionRevokeReason.USER_REVOKED,
      currentSessionId,
    );

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.DEVICES_REVOKED_ALL,
      description: `${revokedCount} other session(s) signed out`,
      ip: ctx.ip,
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'auth.logout_all',
      resource: 'session',
      ip: ctx.ip,
      metadata: { revokedCount },
    });

    return { revokedCount };
  }

  // ---- passwords -----------------------------------------------------------

  /**
   * Always returns 202 with the same shape regardless of whether the email is
   * registered — a differing response is an account-enumeration oracle.
   */
  async forgotPassword(dto: ForgotPasswordDto, ctx: RequestContext) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, email: true },
    });

    if (user) {
      const token = this.crypto.generateToken(32);
      const ttlMinutes = this.config.getOrThrow<number>('auth.passwordResetTtlMinutes');

      await this.prisma.passwordResetToken.create({
        data: {
          id: newId(),
          userId: user.id,
          tokenHash: this.crypto.hashToken(token),
          expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
          requestIp: ctx.ip,
        },
      });

      // Delivery is the email provider's job; the token never appears in a log or
      // an API response.
      this.logger.log(`Password reset issued for user ${user.id}`);
      await this.audit.record({
        actorUserId: user.id,
        action: 'auth.password_reset_requested',
        resource: 'user',
        resourceId: user.id,
        ip: ctx.ip,
      });
    }

    return { accepted: true };
  }

  async resetPassword(dto: ResetPasswordDto, ctx: RequestContext) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: this.crypto.hashToken(dto.token) },
      include: { user: { select: { id: true, email: true } } },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw AppException.badRequest(
        ERROR_CODES.TOKEN_INVALID,
        'That reset link is no longer valid. Request a new one.',
      );
    }

    const passwordHash = await this.crypto.hashPassword(dto.password);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash, passwordChangedAt: new Date() },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    // A password reset invalidates every existing session — that is the point.
    await this.tokens.revokeAllForUser(record.userId, SessionRevokeReason.PASSWORD_CHANGED);

    await this.activity.record({
      userId: record.userId,
      type: ACTIVITY_TYPES.PASSWORD_RESET,
      ip: ctx.ip,
    });
    await this.notifications.dispatch({
      userId: record.userId,
      category: 'SECURITY',
      type: 'security.password_reset',
      title: 'Your password was reset',
      body: 'All devices were signed out. If this was not you, contact support immediately.',
      bypassQuietHours: true,
      highPriority: true,
    });
  }

  async changePassword(userId: string, dto: ChangePasswordDto, sessionId: string, ctx: RequestContext) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true },
    });

    if (!(await this.crypto.verifyPassword(user.passwordHash, dto.currentPassword))) {
      throw AppException.unauthorized(
        ERROR_CODES.INVALID_CREDENTIALS,
        'Your current password is not correct.',
      );
    }

    if (dto.currentPassword === dto.newPassword) {
      throw AppException.badRequest(
        ERROR_CODES.VALIDATION_FAILED,
        'Choose a password different from your current one.',
      );
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await this.crypto.hashPassword(dto.newPassword),
        passwordChangedAt: new Date(),
      },
    });

    // Keep the caller signed in; sign every other session out.
    const revokedCount = await this.tokens.revokeAllForUser(
      userId,
      SessionRevokeReason.PASSWORD_CHANGED,
      sessionId,
    );

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.PASSWORD_CHANGED,
      description: `${revokedCount} other session(s) signed out`,
      ip: ctx.ip,
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'auth.password_changed',
      resource: 'user',
      resourceId: userId,
      ip: ctx.ip,
    });
    await this.notifications.dispatch({
      userId,
      category: 'SECURITY',
      type: 'security.password_changed',
      title: 'Your password was changed',
      body: 'Other devices were signed out. If this was not you, reset your password immediately.',
      bypassQuietHours: true,
      highPriority: true,
    });

    return { revokedCount };
  }

  // ---- session info --------------------------------------------------------

  async me(userId: string) {
    const [user, subscription, limits] = await Promise.all([
      this.publicUser(userId),
      this.prisma.subscription.findUnique({
        where: { userId },
        select: { plan: true, status: true, currentPeriodEnd: true, cancelAtPeriodEnd: true },
      }),
      this.entitlements.forUser(userId),
    ]);

    return { user, subscription, limits };
  }

  private async publicUser(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        avatarKey: true,
        locale: true,
        emailVerifiedAt: true,
        mfaEnabled: true,
        vaultSalt: true,
        vaultConfiguredAt: true,
        createdAt: true,
        lastLoginAt: true,
        preferences: true,
      },
    });

    return {
      ...user,
      // The salt is public by design: it is useless without the passphrase, and
      // the client needs it to derive the same vault key on every device.
      vaultSalt: user.vaultSalt ? Buffer.from(user.vaultSalt).toString('base64') : null,
    };
  }

  // ---- brute-force protection ---------------------------------------------

  private async assertNotLockedOut(email: string, ip: string) {
    const maxAttempts = this.config.getOrThrow<number>('auth.maxLoginAttempts');
    const [emailAttempts, ipAttempts] = await Promise.all([
      this.redis.client.get(`${LOGIN_ATTEMPT_PREFIX}e:${email}`),
      this.redis.client.get(`${LOGIN_ATTEMPT_PREFIX}i:${ip}`),
    ]);

    if (Number(emailAttempts ?? 0) >= maxAttempts || Number(ipAttempts ?? 0) >= maxAttempts * 3) {
      const ttl = await this.redis.ttl(`${LOGIN_ATTEMPT_PREFIX}e:${email}`);
      throw AppException.unauthorized(
        ERROR_CODES.ACCOUNT_LOCKED,
        'Too many sign-in attempts. Please wait a few minutes and try again.',
        { retryAfterSeconds: Math.max(ttl, 60) },
      );
    }
  }

  private async recordFailedAttempt(email: string, ip: string) {
    const window = this.config.getOrThrow<number>('auth.loginLockoutMinutes') * 60;
    await Promise.all([
      this.redis.incrementWindow(`${LOGIN_ATTEMPT_PREFIX}e:${email}`, window),
      this.redis.incrementWindow(`${LOGIN_ATTEMPT_PREFIX}i:${ip}`, window),
    ]);
  }

  private async clearFailedAttempts(email: string, ip: string) {
    await this.redis.del(`${LOGIN_ATTEMPT_PREFIX}e:${email}`, `${LOGIN_ATTEMPT_PREFIX}i:${ip}`);
  }

  private async issueMfaChallenge(user: { id: string; email: string }): Promise<string> {
    const token = this.crypto.generateToken(32);
    await this.redis.set(
      `${MFA_CHALLENGE_PREFIX}${this.crypto.hashToken(token)}`,
      { userId: user.id, email: user.email } satisfies MfaChallenge,
      300,
    );
    return token;
  }

  private async onRecoveryCodeUsed(userId: string, ctx: RequestContext) {
    const remaining = await this.mfa.remainingRecoveryCodes(userId);
    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.RECOVERY_CODE_USED,
      description: `${remaining} recovery code(s) remaining`,
      ip: ctx.ip,
    });
    await this.notifications.dispatch({
      userId,
      category: 'SECURITY',
      type: 'security.recovery_code_used',
      title: 'A recovery code was used',
      body:
        remaining <= 2
          ? `Only ${remaining} recovery codes remain. Generate a new set in Security Center.`
          : 'If this was not you, review your security settings now.',
      bypassQuietHours: true,
      highPriority: true,
    });
  }
}

/**
 * A real Argon2id hash of a random value, verified when an email does not exist so
 * that login timing is indistinguishable between known and unknown accounts.
 */
const DUMMY_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHR2YWx1ZXg$B4rHU8Uh6hHqNPzXQKrPZq0v5rM2Y3xN9wLpQeT1aBc';
