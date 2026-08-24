import { Injectable } from '@nestjs/common';
import { PlanLimit, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { AppException } from '../../common/exceptions/app.exception';
import { CACHE_TTL, PLAN_LIMITS_KEY, USER_LIMITS_PREFIX } from '../../common/constants/cache-keys';

export type Entitlements = PlanLimit & { plan: SubscriptionPlan };

export type FeatureFlag =
  | 'syncEnabled'
  | 'sharingEnabled'
  | 'backupEnabled'
  | 'customServicesEnabled'
  | 'encryptedSessionSyncEnabled'
  | 'prioritySupport';

const FEATURE_LABELS: Record<FeatureFlag, string> = {
  syncEnabled: 'Cross-device sync',
  sharingEnabled: 'Instance sharing',
  backupEnabled: 'Backup and restore',
  customServicesEnabled: 'Custom web services',
  encryptedSessionSyncEnabled: 'Encrypted session sync',
  prioritySupport: 'Priority support',
};

/**
 * Resolves what a user is allowed to do.
 *
 * Limits live in the database (`plan_limits`), never in the app bundle, so
 * packaging can change without an app-store release. The client's cached copy is
 * a hint for UI; this service is the authority.
 */
@Injectable()
export class EntitlementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** Effective plan for a user, accounting for expiry and grace periods. */
  async resolvePlan(userId: string): Promise<SubscriptionPlan> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { plan: true, status: true, currentPeriodEnd: true, gracePeriodEndsAt: true },
    });

    if (!subscription) return SubscriptionPlan.FREE;

    const now = new Date();
    const active =
      subscription.status === SubscriptionStatus.ACTIVE ||
      (subscription.status === SubscriptionStatus.IN_GRACE_PERIOD &&
        (subscription.gracePeriodEndsAt ?? now) > now) ||
      (subscription.status === SubscriptionStatus.CANCELED &&
        (subscription.currentPeriodEnd ?? new Date(0)) > now);

    return active ? subscription.plan : SubscriptionPlan.FREE;
  }

  async forUser(userId: string): Promise<Entitlements> {
    const cacheKey = `${USER_LIMITS_PREFIX}${userId}`;
    const cached = await this.redis.get<Entitlements>(cacheKey);
    if (cached) return cached;

    const plan = await this.resolvePlan(userId);
    const limits = await this.forPlan(plan);
    await this.redis.set(cacheKey, limits, CACHE_TTL.USER_LIMITS);
    return limits;
  }

  async forPlan(plan: SubscriptionPlan): Promise<Entitlements> {
    const all = await this.allPlans();
    const found = all.find((limit) => limit.plan === plan);
    if (!found) throw AppException.notFound('Plan configuration');
    return found;
  }

  async allPlans(): Promise<Entitlements[]> {
    return this.redis.remember(PLAN_LIMITS_KEY, CACHE_TTL.PLAN_LIMITS, async () =>
      this.prisma.planLimit.findMany({ orderBy: { plan: 'asc' } }),
    );
  }

  /** Throws PLAN_LIMIT_REACHED when creating one more would exceed the quota. */
  async assertQuota(
    userId: string,
    key: 'maxInstances' | 'maxSpaces' | 'maxDevices' | 'maxBackups' | 'maxShares',
    current: number,
    resource: string,
  ): Promise<void> {
    const limits = await this.forUser(userId);
    const limit = limits[key];
    if (limit === -1) return; // unlimited
    if (current >= limit) {
      throw AppException.planLimit(limit, current, limits.plan, resource);
    }
  }

  /** Throws FEATURE_NOT_IN_PLAN when the plan does not include a capability. */
  async assertFeature(userId: string, feature: FeatureFlag): Promise<void> {
    const limits = await this.forUser(userId);
    if (!limits[feature]) {
      throw AppException.featureNotInPlan(FEATURE_LABELS[feature], limits.plan);
    }
  }

  async hasFeature(userId: string, feature: FeatureFlag): Promise<boolean> {
    const limits = await this.forUser(userId);
    return Boolean(limits[feature]);
  }

  async invalidate(userId: string): Promise<void> {
    await this.redis.del(`${USER_LIMITS_PREFIX}${userId}`);
  }

  async invalidatePlanCache(): Promise<void> {
    await this.redis.del(PLAN_LIMITS_KEY);
    await this.redis.invalidatePattern(`${USER_LIMITS_PREFIX}*`);
  }
}
