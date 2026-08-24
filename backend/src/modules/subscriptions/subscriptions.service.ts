import { Injectable, Logger } from '@nestjs/common';
import { PurchaseStore, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { newId } from '../../common/utils/id';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { AuditService } from '../audit/audit.service';
import { EntitlementsService } from './entitlements.service';
import { StoreVerificationService, VerifiedPurchase } from './store-verification.service';
import { NotificationsService } from '../notifications/notifications.service';

/** Maps store product ids to plans. Kept server-side so pricing can change freely. */
const PRODUCT_PLAN_MAP: Record<string, SubscriptionPlan> = {
  multivault_pro_monthly: SubscriptionPlan.PRO,
  multivault_pro_yearly: SubscriptionPlan.PRO,
  multivault_team_monthly: SubscriptionPlan.TEAM,
  multivault_team_yearly: SubscriptionPlan.TEAM,
};

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly entitlements: EntitlementsService,
    private readonly storeVerification: StoreVerificationService,
    private readonly activity: ActivityService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async getMine(userId: string) {
    const [subscription, limits] = await Promise.all([
      this.prisma.subscription.findUnique({ where: { userId } }),
      this.entitlements.forUser(userId),
    ]);

    const usage = await this.currentUsage(userId);

    return {
      plan: limits.plan,
      status: subscription?.status ?? SubscriptionStatus.ACTIVE,
      store: subscription?.store ?? PurchaseStore.MANUAL,
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
      trialEndsAt: subscription?.trialEndsAt ?? null,
      limits,
      usage,
    };
  }

  async listPlans() {
    return { plans: await this.entitlements.allPlans() };
  }

  async currentUsage(userId: string) {
    const [instances, spaces, devices, backups, shares] = await Promise.all([
      this.prisma.appInstance.count({ where: { userId, deletedAt: null } }),
      this.prisma.space.count({ where: { userId, deletedAt: null } }),
      this.prisma.device.count({ where: { userId, revokedAt: null } }),
      this.prisma.backup.count({ where: { userId, status: 'COMPLETED' } }),
      this.prisma.sharedInstance.count({
        where: { ownerUserId: userId, status: { in: ['PENDING', 'ACTIVE'] } },
      }),
    ]);
    return { instances, spaces, devices, backups, shares };
  }

  async verifyApple(userId: string, receipt: string, ip?: string) {
    const verified = await this.storeVerification.verifyAppleReceipt(receipt);
    return this.applyPurchase(userId, PurchaseStore.APPLE, verified, ip);
  }

  async verifyGoogle(userId: string, purchaseToken: string, productId: string, ip?: string) {
    const verified = await this.storeVerification.verifyGooglePurchase(purchaseToken, productId);
    return this.applyPurchase(userId, PurchaseStore.GOOGLE, verified, ip);
  }

  /**
   * Idempotent by `originalTransactionId`: replaying the same receipt updates the
   * existing subscription instead of granting a second one, and a receipt already
   * bound to another account is refused rather than transferring the entitlement.
   */
  private async applyPurchase(
    userId: string,
    store: PurchaseStore,
    verified: VerifiedPurchase,
    ip?: string,
  ) {
    const plan = PRODUCT_PLAN_MAP[verified.productId] ?? SubscriptionPlan.FREE;

    const existingForTransaction = await this.prisma.subscription.findUnique({
      where: { originalTransactionId: verified.originalTransactionId },
      select: { userId: true },
    });
    if (existingForTransaction && existingForTransaction.userId !== userId) {
      this.logger.warn(
        `Receipt ${verified.originalTransactionId} already bound to another account`,
      );
      throw AppException.conflict(
        ERROR_CODES.RECEIPT_INVALID,
        'This purchase is already linked to a different MultiVault account.',
      );
    }

    const previous = await this.prisma.subscription.findUnique({ where: { userId } });

    const subscription = await this.prisma.subscription.upsert({
      where: { userId },
      create: {
        id: newId(),
        userId,
        plan,
        status: verified.status,
        store,
        productId: verified.productId,
        originalTransactionId: verified.originalTransactionId,
        latestReceiptHash: this.crypto.sha256(verified.rawReceipt),
        currentPeriodStart: verified.periodStart,
        currentPeriodEnd: verified.periodEnd,
        cancelAtPeriodEnd: verified.cancelAtPeriodEnd,
        trialEndsAt: verified.trialEndsAt,
      },
      update: {
        plan,
        status: verified.status,
        store,
        productId: verified.productId,
        originalTransactionId: verified.originalTransactionId,
        latestReceiptHash: this.crypto.sha256(verified.rawReceipt),
        currentPeriodStart: verified.periodStart,
        currentPeriodEnd: verified.periodEnd,
        cancelAtPeriodEnd: verified.cancelAtPeriodEnd,
        trialEndsAt: verified.trialEndsAt,
      },
    });

    await this.entitlements.invalidate(userId);

    const isNew = !previous || previous.plan !== plan;
    await this.activity.record({
      userId,
      type: isNew ? ACTIVITY_TYPES.SUBSCRIPTION_STARTED : ACTIVITY_TYPES.SUBSCRIPTION_RENEWED,
      description: `${plan} plan active until ${verified.periodEnd?.toDateString() ?? 'further notice'}`,
      metadata: { plan, store },
      ip,
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'subscription.verified',
      resource: 'subscription',
      resourceId: subscription.id,
      ip,
      metadata: { plan, store, productId: verified.productId },
    });

    if (isNew) {
      await this.notifications.dispatch({
        userId,
        category: 'SUBSCRIPTION',
        type: 'subscription.activated',
        title: `${plan} plan activated`,
        body: 'Your new features are ready to use.',
      });
    }

    return this.getMine(userId);
  }

  /** Applies a store server notification (renewal, cancellation, refund, expiry). */
  async applyStoreNotification(params: {
    originalTransactionId: string;
    status: SubscriptionStatus;
    periodEnd?: Date | null;
    cancelAtPeriodEnd?: boolean;
    gracePeriodEndsAt?: Date | null;
  }) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { originalTransactionId: params.originalTransactionId },
    });
    if (!subscription) {
      this.logger.warn(`Store notification for unknown transaction ${params.originalTransactionId}`);
      return;
    }

    await this.prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: params.status,
        currentPeriodEnd: params.periodEnd ?? subscription.currentPeriodEnd,
        cancelAtPeriodEnd: params.cancelAtPeriodEnd ?? subscription.cancelAtPeriodEnd,
        gracePeriodEndsAt: params.gracePeriodEndsAt ?? subscription.gracePeriodEndsAt,
      },
    });

    await this.entitlements.invalidate(subscription.userId);

    const typeByStatus: Partial<Record<SubscriptionStatus, string>> = {
      [SubscriptionStatus.ACTIVE]: ACTIVITY_TYPES.SUBSCRIPTION_RENEWED,
      [SubscriptionStatus.CANCELED]: ACTIVITY_TYPES.SUBSCRIPTION_CANCELED,
      [SubscriptionStatus.EXPIRED]: ACTIVITY_TYPES.SUBSCRIPTION_EXPIRED,
      [SubscriptionStatus.REFUNDED]: ACTIVITY_TYPES.SUBSCRIPTION_CANCELED,
    };

    const activityType = typeByStatus[params.status];
    if (activityType) {
      await this.activity.record({
        userId: subscription.userId,
        type: activityType,
        metadata: { status: params.status },
      });
    }

    await this.audit.record({
      actorUserId: subscription.userId,
      action: 'subscription.store_notification',
      resource: 'subscription',
      resourceId: subscription.id,
      metadata: { status: params.status },
    });
  }
}

