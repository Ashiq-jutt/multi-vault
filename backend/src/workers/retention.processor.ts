import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { BackupStatus, ShareStatus } from '@prisma/client';
import { Job } from 'bullmq';
import { PrismaService } from '../infra/prisma/prisma.service';
import { StorageService } from '../infra/storage/storage.service';
import { JOB_NAMES, QUEUE_NAMES } from '../infra/queue/queue.constants';
import { ActivityService } from '../modules/activity/activity.service';
import { ACTIVITY_TYPES } from '../modules/activity/activity.constants';
import { NotificationsService } from '../modules/notifications/notifications.service';

/** How long tombstones stay queryable so offline devices can still converge. */
const TOMBSTONE_RETENTION_DAYS = 90;
const ACTIVITY_RETENTION_DAYS = 365;

@Processor(QUEUE_NAMES.RETENTION, { concurrency: 1 })
export class RetentionProcessor extends WorkerHost {
  private readonly logger = new Logger(RetentionProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationsService,
  ) {
    super();
  }

  async process(job: Job) {
    switch (job.name) {
      case JOB_NAMES.REAP_TOMBSTONES:
        return this.reapTombstones();
      case JOB_NAMES.REAP_SESSIONS:
        return this.reapSessions();
      case JOB_NAMES.REAP_IDEMPOTENCY:
        return this.reapIdempotencyKeys();
      case JOB_NAMES.REAP_TEMP_INSTANCES:
        return this.reapTemporaryInstances();
      case JOB_NAMES.EXPIRE_SHARES:
        return this.expireShares();
      default:
        this.logger.warn(`Unknown retention job: ${job.name}`);
    }
  }

  /** Permanently removes rows whose tombstones every device has had time to see. */
  private async reapTombstones() {
    const cutoff = new Date(Date.now() - TOMBSTONE_RETENTION_DAYS * 86_400_000);

    const [instances, spaces, activity] = await Promise.all([
      this.prisma.appInstance.deleteMany({ where: { deletedAt: { lt: cutoff } } }),
      this.prisma.space.deleteMany({ where: { deletedAt: { lt: cutoff } } }),
      this.prisma.activityEvent.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - ACTIVITY_RETENTION_DAYS * 86_400_000) } },
      }),
    ]);

    this.logger.log(
      `Reaped ${instances.count} instance(s), ${spaces.count} space(s), ${activity.count} activity event(s)`,
    );
    return { instances: instances.count, spaces: spaces.count, activity: activity.count };
  }

  private async reapSessions() {
    const result = await this.prisma.session.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { revokedAt: { lt: new Date(Date.now() - 30 * 86_400_000) } },
        ],
      },
    });
    this.logger.log(`Reaped ${result.count} expired session(s)`);
    return { sessions: result.count };
  }

  private async reapIdempotencyKeys() {
    const result = await this.prisma.idempotencyKey.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    return { keys: result.count };
  }

  /**
   * Deletes instances the user marked temporary. Only the metadata MultiVault
   * holds is removed — the on-device partition is wiped by the client when it
   * next syncs and sees the tombstone.
   */
  private async reapTemporaryInstances() {
    const due = await this.prisma.appInstance.findMany({
      where: { expiresAt: { lt: new Date() }, deletedAt: null },
      select: { id: true, userId: true, label: true },
    });

    for (const instance of due) {
      await this.prisma.appInstance.update({
        where: { id: instance.id },
        data: { deletedAt: new Date(), version: { increment: 1 } },
      });
      await this.activity.record({
        userId: instance.userId,
        type: ACTIVITY_TYPES.INSTANCE_DELETED,
        description: `Temporary instance "${instance.label}" reached its expiry and was removed`,
        instanceId: instance.id,
      });
    }

    if (due.length) this.logger.log(`Expired ${due.length} temporary instance(s)`);
    return { expired: due.length };
  }

  private async expireShares() {
    const due = await this.prisma.sharedInstance.findMany({
      where: {
        expiresAt: { lt: new Date() },
        status: { in: [ShareStatus.PENDING, ShareStatus.ACTIVE] },
      },
      select: { id: true, ownerUserId: true, instance: { select: { label: true } } },
    });

    if (due.length === 0) return { expired: 0 };

    const ids = due.map((share) => share.id);
    await this.prisma.$transaction([
      this.prisma.sharedInstance.updateMany({
        where: { id: { in: ids } },
        data: { status: ShareStatus.EXPIRED },
      }),
      this.prisma.instancePermission.deleteMany({ where: { shareId: { in: ids } } }),
    ]);

    for (const share of due) {
      await this.activity.record({
        userId: share.ownerUserId,
        type: ACTIVITY_TYPES.SHARE_EXPIRED,
        description: `Sharing of "${share.instance.label}" expired`,
      });
      await this.notifications.dispatch({
        userId: share.ownerUserId,
        category: 'SHARING',
        type: 'share.expired',
        title: 'A share expired',
        body: `Access to "${share.instance.label}" has ended as scheduled.`,
      });
    }

    this.logger.log(`Expired ${due.length} share(s)`);
    return { expired: due.length };
  }
}
