import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { BackupStatus } from '@prisma/client';
import { Job } from 'bullmq';
import { PrismaService } from '../infra/prisma/prisma.service';
import { StorageService } from '../infra/storage/storage.service';
import { JOB_NAMES, QUEUE_NAMES } from '../infra/queue/queue.constants';
import { NotificationsService } from '../modules/notifications/notifications.service';

@Processor(QUEUE_NAMES.BACKUPS, { concurrency: 2 })
export class BackupsProcessor extends WorkerHost {
  private readonly logger = new Logger(BackupsProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
  ) {
    super();
  }

  async process(job: Job) {
    switch (job.name) {
      case JOB_NAMES.AUTO_BACKUP_SWEEP:
        return this.sweepExpiredBackups();
      default:
        this.logger.warn(`Unknown backup job: ${job.name}`);
    }
  }

  /**
   * Removes expired backup objects and marks their rows EXPIRED.
   * Storage is deleted first: an orphaned S3 object costs money and holds user
   * data longer than promised, whereas an orphaned row is merely untidy.
   */
  private async sweepExpiredBackups() {
    const expired = await this.prisma.backup.findMany({
      where: {
        expiresAt: { lt: new Date() },
        status: BackupStatus.COMPLETED,
      },
      select: { id: true, storageKey: true, userId: true },
      take: 500,
    });

    let removed = 0;
    for (const backup of expired) {
      try {
        if (backup.storageKey) await this.storage.delete(backup.storageKey);
        await this.prisma.backup.update({
          where: { id: backup.id },
          data: { status: BackupStatus.EXPIRED, storageKey: null },
        });
        removed++;
      } catch (error) {
        this.logger.warn(`Could not expire backup ${backup.id}: ${(error as Error).message}`);
      }
    }

    if (removed) this.logger.log(`Expired ${removed} backup(s)`);
    return { removed };
  }
}
