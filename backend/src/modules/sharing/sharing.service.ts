import { Injectable, Logger } from '@nestjs/common';
import { SharePermission, ShareStatus, SubscriptionPlan } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { RequestContext } from '../../common/decorators/device-context.decorator';
import { newId } from '../../common/utils/id';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateShareDto } from './dto/share.dto';

/**
 * Time-boxed, permissioned, revocable sharing of an instance's *configuration*.
 *
 * What is never shared: the third-party password (MultiVault does not have it),
 * and by default the session itself. A Team-plan owner may additionally attach an
 * end-to-end encrypted session blob, re-wrapped to the recipient's device public
 * key — the server relays ciphertext it cannot read.
 */
@Injectable()
export class SharingService {
  private readonly logger = new Logger(SharingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly entitlements: EntitlementsService,
    private readonly activity: ActivityService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async create(userId: string, dto: CreateShareDto, ctx: RequestContext) {
    await this.entitlements.assertFeature(userId, 'sharingEnabled');

    const activeShares = await this.prisma.sharedInstance.count({
      where: { ownerUserId: userId, status: { in: [ShareStatus.PENDING, ShareStatus.ACTIVE] } },
    });
    await this.entitlements.assertQuota(userId, 'maxShares', activeShares, 'active shares');

    const instance = await this.prisma.appInstance.findFirst({
      where: { id: dto.instanceId, userId, deletedAt: null },
      select: { id: true, label: true },
    });
    if (!instance) throw AppException.notFound('Instance');

    const recipient = dto.recipientEmail
      ? await this.prisma.user.findUnique({
          where: { email: dto.recipientEmail },
          select: { id: true, email: true, displayName: true },
        })
      : null;

    if (recipient?.id === userId) {
      throw AppException.badRequest(
        ERROR_CODES.VALIDATION_FAILED,
        'You cannot share an instance with yourself.',
      );
    }

    if (dto.includeSession) {
      await this.assertSessionSharingAllowed(userId, recipient?.id, dto.wrappedKey);
    }

    const inviteToken = this.crypto.generateToken(32);
    const expiresAt = new Date(Date.now() + dto.expiresInHours * 3_600_000);

    const share = await this.prisma.sharedInstance.create({
      data: {
        id: newId(),
        instanceId: dto.instanceId,
        ownerUserId: userId,
        recipientUserId: recipient?.id ?? null,
        recipientEmail: dto.recipientEmail ?? null,
        tokenHash: this.crypto.hashToken(inviteToken),
        permission: dto.permission,
        status: ShareStatus.PENDING,
        includesSession: dto.includeSession ?? false,
        wrappedKey: dto.wrappedKey ? Buffer.from(dto.wrappedKey, 'base64') : null,
        expiresAt,
        maxUses: dto.maxUses ?? null,
        message: dto.message ?? null,
      },
      include: { instance: { select: { id: true, label: true, iconKey: true, accentColor: true } } },
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.SHARE_CREATED,
      description: `${instance.label} shared with ${dto.recipientEmail ?? 'a link'} (${dto.permission.toLowerCase()}, expires ${expiresAt.toDateString()})`,
      instanceId: dto.instanceId,
      ip: ctx.ip,
      metadata: { permission: dto.permission, includesSession: dto.includeSession ?? false },
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'share.created',
      resource: 'shared_instance',
      resourceId: share.id,
      ip: ctx.ip,
      metadata: { permission: dto.permission, expiresAt: expiresAt.toISOString() },
    });

    if (recipient) {
      await this.notifications.dispatch({
        userId: recipient.id,
        category: 'SHARING',
        type: 'share.received',
        title: 'An instance was shared with you',
        body: `You have ${dto.permission.toLowerCase()} access to "${instance.label}" until ${expiresAt.toDateString()}.`,
        deepLink: 'multivault://shares/received',
        data: { shareId: share.id },
      });
      this.realtime.emitToUser(recipient.id, 'share.received', { shareId: share.id });
    }

    return {
      share: this.present(share),
      // Shown once. Only the hash is retained, so it cannot be recovered later.
      inviteToken,
      expiresAt,
      notice:
        'This grant shares configuration and access, never a password. Revoke it any time from Sharing.',
    };
  }

  async redeem(userId: string, inviteToken: string, ctx: RequestContext) {
    const share = await this.prisma.sharedInstance.findUnique({
      where: { tokenHash: this.crypto.hashToken(inviteToken) },
      include: {
        instance: {
          select: {
            id: true,
            label: true,
            iconKey: true,
            accentColor: true,
            customUrl: true,
            service: { select: { slug: true, name: true, baseUrl: true } },
            settings: true,
          },
        },
        owner: { select: { id: true, displayName: true } },
      },
    });

    if (!share) {
      throw AppException.notFound('Share', { hint: 'That invite link is not valid.' });
    }
    this.assertRedeemable(share);

    if (share.ownerUserId === userId) {
      throw AppException.badRequest(
        ERROR_CODES.VALIDATION_FAILED,
        'You already own this instance.',
      );
    }

    // A share addressed to a specific person may only be redeemed by that person.
    if (share.recipientUserId && share.recipientUserId !== userId) {
      throw AppException.forbidden('This invite was issued to a different account.');
    }
    if (share.recipientEmail && !share.recipientUserId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (user?.email.toLowerCase() !== share.recipientEmail.toLowerCase()) {
        throw AppException.forbidden('This invite was issued to a different email address.');
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.sharedInstance.update({
        where: { id: share.id },
        data: {
          recipientUserId: userId,
          status: ShareStatus.ACTIVE,
          redeemedAt: share.redeemedAt ?? new Date(),
          useCount: { increment: 1 },
        },
      });

      await tx.instancePermission.upsert({
        where: { instanceId_userId: { instanceId: share.instanceId, userId } },
        create: {
          id: newId(),
          instanceId: share.instanceId,
          userId,
          shareId: share.id,
          permission: share.permission,
          expiresAt: share.expiresAt,
        },
        update: { permission: share.permission, expiresAt: share.expiresAt, shareId: share.id },
      });

      if (result.maxUses !== null && result.useCount >= result.maxUses) {
        await tx.sharedInstance.update({
          where: { id: share.id },
          data: { status: ShareStatus.EXHAUSTED },
        });
      }

      await tx.shareAccessLog.create({
        data: {
          id: newId(),
          shareId: share.id,
          actorUserId: userId,
          action: 'redeemed',
          ip: ctx.ip,
          userAgent: ctx.userAgent,
        },
      });

      return result;
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.SHARE_REDEEMED,
      description: `Accepted access to "${share.instance.label}" from ${share.owner.displayName}`,
      ip: ctx.ip,
    });
    await this.notifications.dispatch({
      userId: share.ownerUserId,
      category: 'SHARING',
      type: 'share.redeemed',
      title: 'Your share was accepted',
      body: `Access to "${share.instance.label}" was accepted.`,
      deepLink: 'multivault://shares/sent',
    });

    return {
      permission: share.permission,
      expiresAt: share.expiresAt,
      instance: {
        id: share.instance.id,
        label: share.instance.label,
        iconKey: share.instance.iconKey,
        accentColor: share.instance.accentColor,
        url: share.instance.customUrl ?? share.instance.service?.baseUrl ?? null,
        serviceName: share.instance.service?.name ?? 'Custom web service',
        settings: share.instance.settings,
      },
      includesSession: share.includesSession,
      wrappedKey: share.wrappedKey ? Buffer.from(share.wrappedKey).toString('base64') : null,
      notice: share.includesSession
        ? 'An encrypted session was included. It is decrypted on your device; MultiVault never saw its contents.'
        : 'Sign in to this instance yourself — no credentials were shared.',
      useCount: updated.useCount,
    };
  }

  async listSent(userId: string) {
    const shares = await this.prisma.sharedInstance.findMany({
      where: { ownerUserId: userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        instance: { select: { id: true, label: true, iconKey: true, accentColor: true } },
        recipient: { select: { id: true, displayName: true, email: true } },
        _count: { select: { accessLogs: true } },
      },
    });

    return shares.map((share) => ({
      ...this.present(share),
      recipient: share.recipient
        ? { id: share.recipient.id, displayName: share.recipient.displayName }
        : { email: share.recipientEmail },
      accessCount: share._count.accessLogs,
    }));
  }

  async listReceived(userId: string) {
    const shares = await this.prisma.sharedInstance.findMany({
      where: {
        recipientUserId: userId,
        status: { in: [ShareStatus.ACTIVE, ShareStatus.PENDING] },
        expiresAt: { gt: new Date() },
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        instance: {
          select: {
            id: true,
            label: true,
            iconKey: true,
            accentColor: true,
            customUrl: true,
            service: { select: { slug: true, name: true, baseUrl: true, isolationLevel: true } },
          },
        },
        owner: { select: { id: true, displayName: true } },
      },
    });

    return shares.map((share) => ({
      ...this.present(share),
      owner: share.owner,
      instance: share.instance,
    }));
  }

  async revoke(userId: string, shareId: string, ctx: RequestContext) {
    const share = await this.prisma.sharedInstance.findFirst({
      where: { id: shareId, ownerUserId: userId },
      include: { instance: { select: { label: true } } },
    });
    if (!share) throw AppException.notFound('Share');

    await this.prisma.$transaction([
      this.prisma.sharedInstance.update({
        where: { id: shareId },
        data: { status: ShareStatus.REVOKED, revokedAt: new Date(), version: { increment: 1 } },
      }),
      this.prisma.instancePermission.deleteMany({ where: { shareId } }),
      this.prisma.shareAccessLog.create({
        data: {
          id: newId(),
          shareId,
          actorUserId: userId,
          action: 'revoked',
          ip: ctx.ip,
          userAgent: ctx.userAgent,
        },
      }),
    ]);

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.SHARE_REVOKED,
      description: `Access to "${share.instance.label}" revoked`,
      instanceId: share.instanceId,
      ip: ctx.ip,
    });

    if (share.recipientUserId) {
      await this.notifications.dispatch({
        userId: share.recipientUserId,
        category: 'SHARING',
        type: 'share.revoked',
        title: 'Shared access ended',
        body: `Your access to "${share.instance.label}" was revoked.`,
      });
      // Push it live so the recipient's open app drops the instance immediately.
      this.realtime.emitToUser(share.recipientUserId, 'share.revoked', {
        shareId,
        instanceId: share.instanceId,
      });
    }

    return { revoked: true };
  }

  async accessLog(userId: string, shareId: string) {
    const share = await this.prisma.sharedInstance.findFirst({
      where: { id: shareId, ownerUserId: userId },
      select: { id: true },
    });
    if (!share) throw AppException.notFound('Share');

    return this.prisma.shareAccessLog.findMany({
      where: { shareId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  /** Effective permission a user holds on an instance, honouring expiry. */
  async permissionFor(userId: string, instanceId: string): Promise<SharePermission | 'OWNER' | null> {
    const owned = await this.prisma.appInstance.findFirst({
      where: { id: instanceId, userId, deletedAt: null },
      select: { id: true },
    });
    if (owned) return 'OWNER';

    const permission = await this.prisma.instancePermission.findUnique({
      where: { instanceId_userId: { instanceId, userId } },
      select: { permission: true, expiresAt: true },
    });

    if (!permission) return null;
    if (permission.expiresAt && permission.expiresAt < new Date()) return null;
    return permission.permission;
  }

  private assertRedeemable(share: {
    status: ShareStatus;
    expiresAt: Date;
    revokedAt: Date | null;
    maxUses: number | null;
    useCount: number;
  }) {
    if (share.revokedAt || share.status === ShareStatus.REVOKED) {
      throw new AppException(
        ERROR_CODES.SHARE_REVOKED,
        'This share was revoked by its owner.',
        410,
      );
    }
    if (share.expiresAt < new Date() || share.status === ShareStatus.EXPIRED) {
      throw new AppException(ERROR_CODES.SHARE_EXPIRED, 'This share has expired.', 410);
    }
    if (share.maxUses !== null && share.useCount >= share.maxUses) {
      throw new AppException(
        ERROR_CODES.SHARE_EXHAUSTED,
        'This share has reached its usage limit.',
        410,
      );
    }
  }

  /** Session sharing is the most sensitive path, so it is gated on both sides. */
  private async assertSessionSharingAllowed(
    ownerId: string,
    recipientId: string | undefined,
    wrappedKey: string | undefined,
  ) {
    const ownerPlan = await this.entitlements.resolvePlan(ownerId);
    if (ownerPlan !== SubscriptionPlan.TEAM) {
      throw new AppException(
        ERROR_CODES.SHARE_SESSION_NOT_PERMITTED,
        'Sharing a live session requires the Team plan.',
        403,
      );
    }
    if (!recipientId) {
      throw new AppException(
        ERROR_CODES.SHARE_SESSION_NOT_PERMITTED,
        'A session can only be shared with a named MultiVault account, never an open link.',
        403,
      );
    }
    const recipientPlan = await this.entitlements.resolvePlan(recipientId);
    if (recipientPlan !== SubscriptionPlan.TEAM) {
      throw new AppException(
        ERROR_CODES.SHARE_SESSION_NOT_PERMITTED,
        'The recipient must also be on the Team plan to receive a shared session.',
        403,
      );
    }
    if (!wrappedKey) {
      throw new AppException(
        ERROR_CODES.SHARE_SESSION_NOT_PERMITTED,
        'The session key must be sealed to the recipient on your device before sharing.',
        403,
      );
    }
  }

  private present(share: {
    id: string;
    instanceId: string;
    permission: SharePermission;
    status: ShareStatus;
    expiresAt: Date;
    redeemedAt: Date | null;
    revokedAt: Date | null;
    maxUses: number | null;
    useCount: number;
    includesSession: boolean;
    message: string | null;
    createdAt: Date;
    instance?: { id: string; label: string; iconKey: string; accentColor: string };
  }) {
    const expired = share.expiresAt < new Date();
    return {
      id: share.id,
      instanceId: share.instanceId,
      instance: share.instance,
      permission: share.permission,
      status: expired && share.status === ShareStatus.ACTIVE ? ShareStatus.EXPIRED : share.status,
      expiresAt: share.expiresAt,
      redeemedAt: share.redeemedAt,
      revokedAt: share.revokedAt,
      maxUses: share.maxUses,
      useCount: share.useCount,
      includesSession: share.includesSession,
      message: share.message,
      createdAt: share.createdAt,
    };
  }
}
