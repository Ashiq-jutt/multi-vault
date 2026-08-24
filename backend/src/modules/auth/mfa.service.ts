import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { MFA_REPLAY_PREFIX } from '../../common/constants/cache-keys';
import { newId } from '../../common/utils/id';

/**
 * TOTP (RFC 6238) multi-factor authentication for the MultiVault account itself.
 *
 * MultiVault never touches the MFA of a third-party service — it neither
 * intercepts, proxies, nor bypasses it. This is only about protecting the
 * MultiVault account.
 */
@Injectable()
export class MfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly crypto: CryptoService,
    private readonly config: ConfigService,
  ) {
    // Accept the immediately preceding and following step, tolerating modest
    // clock skew on the user's phone without meaningfully widening the window.
    authenticator.options = { window: 1, step: 30 };
  }

  /** Generates a secret and provisioning URI. Not yet active — activate() does that. */
  async enroll(userId: string, email: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { mfaEnabled: true },
    });

    if (user.mfaEnabled) {
      throw AppException.conflict(
        ERROR_CODES.MFA_ALREADY_ENABLED,
        'Two-factor authentication is already turned on.',
      );
    }

    const secret = authenticator.generateSecret(20);
    const issuer = this.config.getOrThrow<string>('auth.mfaIssuer');
    const otpauthUrl = authenticator.keyuri(email, issuer, secret);

    // Store encrypted but inactive: an abandoned enrolment cannot lock anyone out.
    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaSecret: this.crypto.encrypt(secret) },
    });

    return {
      secret,
      otpauthUrl,
      qrSvg: await QRCode.toString(otpauthUrl, { type: 'svg', margin: 1, width: 240 }),
    };
  }

  /** Confirms the authenticator works, activates MFA and returns recovery codes. */
  async activate(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { mfaSecret: true, mfaEnabled: true },
    });

    if (user.mfaEnabled) {
      throw AppException.conflict(
        ERROR_CODES.MFA_ALREADY_ENABLED,
        'Two-factor authentication is already turned on.',
      );
    }
    if (!user.mfaSecret) {
      throw AppException.badRequest(
        ERROR_CODES.MFA_NOT_ENABLED,
        'Start the setup again — no pending enrolment was found.',
      );
    }

    const secret = this.crypto.decrypt(user.mfaSecret);
    if (!this.verifyTotp(secret, code)) {
      throw AppException.badRequest(
        ERROR_CODES.MFA_INVALID,
        'That code did not match. Check your authenticator app and try again.',
      );
    }

    const recoveryCodes = this.crypto.generateRecoveryCodes(10);
    const hashed = await Promise.all(
      recoveryCodes.map(async (code) => ({
        id: newId(),
        userId,
        codeHash: await this.crypto.hashRecoveryCode(code),
      })),
    );

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { mfaEnabled: true, mfaEnrolledAt: new Date() },
      }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.createMany({ data: hashed }),
    ]);

    await this.markCodeUsed(userId, code);

    // Shown exactly once. The API never returns them again.
    return { recoveryCodes };
  }

  async disable(userId: string, password: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true, mfaSecret: true, mfaEnabled: true },
    });

    if (!user.mfaEnabled || !user.mfaSecret) {
      throw AppException.badRequest(
        ERROR_CODES.MFA_NOT_ENABLED,
        'Two-factor authentication is not turned on.',
      );
    }

    // Both factors are required to remove a factor.
    if (!(await this.crypto.verifyPassword(user.passwordHash, password))) {
      throw AppException.unauthorized(ERROR_CODES.INVALID_CREDENTIALS, 'Incorrect password.');
    }
    if (!this.verifyTotp(this.crypto.decrypt(user.mfaSecret), code)) {
      throw AppException.badRequest(ERROR_CODES.MFA_INVALID, 'That code did not match.');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { mfaEnabled: false, mfaSecret: null, mfaEnrolledAt: null },
      }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
    ]);
  }

  /** Validates a TOTP code or a single-use recovery code. */
  async verify(userId: string, code: string): Promise<{ ok: boolean; usedRecoveryCode: boolean }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { mfaSecret: true, mfaEnabled: true },
    });

    if (!user.mfaEnabled || !user.mfaSecret) return { ok: false, usedRecoveryCode: false };

    const normalized = code.trim();

    if (/^\d{6}$/.test(normalized)) {
      if (await this.wasCodeUsed(userId, normalized)) {
        // Replay guard: a code intercepted mid-flight cannot be reused inside its
        // own 30-second window.
        return { ok: false, usedRecoveryCode: false };
      }
      const ok = this.verifyTotp(this.crypto.decrypt(user.mfaSecret), normalized);
      if (ok) await this.markCodeUsed(userId, normalized);
      return { ok, usedRecoveryCode: false };
    }

    return { ok: await this.consumeRecoveryCode(userId, normalized), usedRecoveryCode: true };
  }

  async regenerateRecoveryCodes(userId: string): Promise<string[]> {
    const codes = this.crypto.generateRecoveryCodes(10);
    const hashed = await Promise.all(
      codes.map(async (code) => ({
        id: newId(),
        userId,
        codeHash: await this.crypto.hashRecoveryCode(code),
      })),
    );

    await this.prisma.$transaction([
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.createMany({ data: hashed }),
    ]);

    return codes;
  }

  async remainingRecoveryCodes(userId: string): Promise<number> {
    return this.prisma.mfaRecoveryCode.count({ where: { userId, usedAt: null } });
  }

  private verifyTotp(secret: string, code: string): boolean {
    try {
      return authenticator.verify({ token: code, secret });
    } catch {
      return false;
    }
  }

  private async consumeRecoveryCode(userId: string, code: string): Promise<boolean> {
    const candidates = await this.prisma.mfaRecoveryCode.findMany({
      where: { userId, usedAt: null },
    });

    for (const candidate of candidates) {
      if (await this.crypto.verifyRecoveryCode(candidate.codeHash, code)) {
        // updateMany with the usedAt guard makes consumption atomic under a race.
        const consumed = await this.prisma.mfaRecoveryCode.updateMany({
          where: { id: candidate.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        return consumed.count === 1;
      }
    }
    return false;
  }

  private replayKey(userId: string, code: string): string {
    return `${MFA_REPLAY_PREFIX}${userId}:${this.crypto.sha256(code)}`;
  }

  private async wasCodeUsed(userId: string, code: string): Promise<boolean> {
    return (await this.redis.client.exists(this.replayKey(userId, code))) === 1;
  }

  private async markCodeUsed(userId: string, code: string): Promise<void> {
    // Two TOTP steps plus skew — long enough to cover the whole validity window.
    await this.redis.client.set(this.replayKey(userId, code), '1', 'EX', 90);
  }
}
