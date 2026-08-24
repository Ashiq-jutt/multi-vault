import { Injectable } from '@nestjs/common';
import { SessionRevokeReason } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { RequestContext } from '../../common/decorators/device-context.decorator';
import { newId } from '../../common/utils/id';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { AuditService } from '../audit/audit.service';
import { MfaService } from '../auth/mfa.service';
import { TokenService } from '../sessions/token.service';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { DeleteAccountDto, UpdatePreferencesDto, UpdateProfileDto } from './dto/user.dto';

/** Days between requesting deletion and the irreversible cascade. */
const DELETION_GRACE_DAYS = 30;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly tokens: TokenService,
    private readonly mfa: MfaService,
    private readonly activity: ActivityService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async getProfile(userId: string) {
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
        deletionScheduledA: true,
        createdAt: true,
        lastLoginAt: true,
        preferences: true,
      },
    });

    return {
      ...user,
      vaultSalt: user.vaultSalt ? Buffer.from(user.vaultSalt).toString('base64') : null,
      deletionScheduledAt: user.deletionScheduledA,
      deletionScheduledA: undefined,
      recoveryCodesRemaining: user.mfaEnabled
        ? await this.mfa.remainingRecoveryCodes(userId)
        : 0,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.displayName !== undefined ? { displayName: dto.displayName } : {}),
        ...(dto.avatarKey !== undefined ? { avatarKey: dto.avatarKey } : {}),
        ...(dto.locale !== undefined ? { locale: dto.locale } : {}),
      },
      select: { id: true, displayName: true, avatarKey: true, locale: true },
    });
  }

  async getPreferences(userId: string) {
    const preferences = await this.prisma.userPreference.findUnique({ where: { userId } });
    if (preferences) return preferences;
    return this.prisma.userPreference.create({ data: { id: newId(), userId } });
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDto, ctx: RequestContext) {
    if (dto.encryptedSyncOptIn) {
      await this.entitlements.assertFeature(userId, 'encryptedSessionSyncEnabled');
    }

    const securityFields: Array<keyof UpdatePreferencesDto> = [
      'autoLockSeconds',
      'lockOnBackground',
      'lockAfterRestart',
      'biometricUnlock',
      'screenshotProtect',
      'encryptedSyncOptIn',
    ];
    const changedSecurity = securityFields.filter((field) => dto[field] !== undefined);

    const updated = await this.prisma.userPreference.upsert({
      where: { userId },
      create: { id: newId(), userId, ...dto },
      update: { ...dto, version: { increment: 1 } },
    });

    if (changedSecurity.length > 0) {
      await this.activity.record({
        userId,
        type: ACTIVITY_TYPES.SECURITY_SETTINGS_CHANGED,
        description: `Updated: ${changedSecurity.join(', ')}`,
        ip: ctx.ip,
        metadata: { fields: changedSecurity },
      });
      await this.audit.record({
        actorUserId: userId,
        action: 'user.security_settings_changed',
        resource: 'user_preference',
        resourceId: updated.id,
        ip: ctx.ip,
        metadata: { fields: changedSecurity },
      });
    }

    return updated;
  }

  /**
   * A security score with concrete, actionable steps rather than a vague grade.
   * Every deduction names what to do about it.
   */
  async securityScore(userId: string) {
    const [user, preferences, deviceCount, oldSessions] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { mfaEnabled: true, passwordChangedAt: true, vaultConfiguredAt: true },
      }),
      this.getPreferences(userId),
      this.prisma.device.count({ where: { userId, revokedAt: null } }),
      this.prisma.session.count({
        where: {
          userId,
          revokedAt: null,
          lastUsedAt: { lt: new Date(Date.now() - 90 * 86_400_000) },
        },
      }),
    ]);

    const checks = [
      {
        id: 'mfa',
        label: 'Two-factor authentication',
        passed: user.mfaEnabled,
        weight: 30,
        action: 'Turn on 2FA so a stolen password alone cannot open your vault.',
        deepLink: 'multivault://security/mfa',
      },
      {
        id: 'app_lock',
        label: 'App lock',
        passed: preferences.biometricUnlock || preferences.autoLockSeconds > 0,
        weight: 20,
        action: 'Enable biometric unlock so someone holding your phone cannot open MultiVault.',
        deepLink: 'multivault://security/lock',
      },
      {
        id: 'lock_on_background',
        label: 'Lock when backgrounded',
        passed: preferences.lockOnBackground,
        weight: 10,
        action: 'Lock MultiVault whenever it leaves the foreground.',
        deepLink: 'multivault://security/lock',
      },
      {
        id: 'password_age',
        label: 'Recent password',
        passed: user.passwordChangedAt > new Date(Date.now() - 365 * 86_400_000),
        weight: 10,
        action: 'Your password is over a year old. Consider changing it.',
        deepLink: 'multivault://security/password',
      },
      {
        id: 'screenshot_protect',
        label: 'Screenshot protection',
        passed: preferences.screenshotProtect,
        weight: 10,
        action: 'Block screenshots on sensitive screens where your OS allows it.',
        deepLink: 'multivault://security/privacy',
      },
      {
        id: 'stale_sessions',
        label: 'No stale sessions',
        passed: oldSessions === 0,
        weight: 10,
        action: `${oldSessions} session(s) have been idle for over 90 days. Review and sign them out.`,
        deepLink: 'multivault://settings/devices',
      },
      {
        id: 'device_count',
        label: 'Reasonable device count',
        passed: deviceCount <= 5,
        weight: 10,
        action: `${deviceCount} devices are signed in. Remove any you no longer use.`,
        deepLink: 'multivault://settings/devices',
      },
    ];

    const score = checks.reduce((total, check) => total + (check.passed ? check.weight : 0), 0);

    return {
      score,
      grade: score >= 90 ? 'excellent' : score >= 70 ? 'good' : score >= 50 ? 'fair' : 'weak',
      checks: checks.map(({ weight, ...check }) => check),
      recommendations: checks.filter((check) => !check.passed).map((check) => check.action),
    };
  }

  /**
   * Schedules deletion with a 30-day grace period rather than deleting instantly —
   * account deletion is the one action a compromised session should not be able to
   * make irreversible.
   */
  async requestDeletion(userId: string, dto: DeleteAccountDto, ctx: RequestContext) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true, mfaEnabled: true },
    });

    if (!(await this.crypto.verifyPassword(user.passwordHash, dto.password))) {
      throw AppException.unauthorized(ERROR_CODES.INVALID_CREDENTIALS, 'Incorrect password.');
    }

    if (user.mfaEnabled) {
      if (!dto.mfaCode) {
        throw AppException.unauthorized(
          ERROR_CODES.MFA_REQUIRED,
          'Enter your two-factor code to confirm account deletion.',
        );
      }
      const { ok } = await this.mfa.verify(userId, dto.mfaCode);
      if (!ok) throw AppException.badRequest(ERROR_CODES.MFA_INVALID, 'That code did not match.');
    }

    const scheduledFor = new Date(Date.now() + DELETION_GRACE_DAYS * 86_400_000);

    await this.prisma.user.update({
      where: { id: userId },
      data: { status: 'PENDING_DELETION', deletionScheduledA: scheduledFor },
    });

    await this.tokens.revokeAllForUser(userId, SessionRevokeReason.USER_REVOKED);

    await this.audit.record({
      actorUserId: userId,
      action: 'user.deletion_requested',
      resource: 'user',
      resourceId: userId,
      ip: ctx.ip,
      metadata: { scheduledFor: scheduledFor.toISOString() },
    });

    return {
      scheduledFor,
      graceDays: DELETION_GRACE_DAYS,
      whatHappens: {
        now: 'You are signed out everywhere and your account is deactivated.',
        during: `Sign in again before ${scheduledFor.toDateString()} to cancel deletion.`,
        after:
          'Your account, instances, spaces, backups and encrypted session blobs are permanently deleted.',
        notCovered:
          'Accounts you hold with third-party services are unaffected — close those from each service directly.',
      },
    };
  }

  async cancelDeletion(userId: string, ctx: RequestContext) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { status: 'ACTIVE', deletionScheduledA: null },
    });

    await this.audit.record({
      actorUserId: userId,
      action: 'user.deletion_cancelled',
      resource: 'user',
      resourceId: userId,
      ip: ctx.ip,
    });

    return { cancelled: true };
  }

  /** GDPR export: everything MultiVault holds, which is deliberately not much. */
  async exportData(userId: string) {
    const [user, spaces, instances, activity, backups, devices] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          displayName: true,
          locale: true,
          createdAt: true,
          preferences: true,
        },
      }),
      this.prisma.space.findMany({ where: { userId, deletedAt: null } }),
      this.prisma.appInstance.findMany({
        where: { userId, deletedAt: null },
        include: { settings: true, service: { select: { slug: true, name: true } } },
      }),
      this.prisma.activityEvent.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5000,
      }),
      this.prisma.backup.findMany({ where: { userId }, select: { id: true, type: true, status: true, createdAt: true, sizeBytes: true } }),
      this.prisma.device.findMany({
        where: { userId },
        select: { name: true, platform: true, model: true, firstSeenAt: true, lastActiveAt: true },
      }),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      user,
      spaces,
      instances,
      devices,
      backups,
      activity,
      notIncluded: {
        thirdPartyCredentials: 'MultiVault never collects or stores these.',
        sessionData:
          'Cookies and local storage stay on your devices. Any encrypted backup is ciphertext MultiVault cannot read, so it cannot be exported in readable form.',
      },
    };
  }
}
