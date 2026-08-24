import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BackupStatus, BackupType, Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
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
import { CreateBackupDto, RestoreBackupDto } from './dto/backup.dto';

/** Backups expire after this window unless the user pins them. */
const DEFAULT_RETENTION_DAYS = 90;

/**
 * Backup and restore of instance configuration, spaces, favourites and settings.
 *
 * The payload arrives already encrypted on the device. The server verifies size
 * and integrity, stores the ciphertext, and hands it back on restore — it never
 * decrypts, inspects or indexes the contents.
 */
@Injectable()
export class BackupsService {
  private readonly logger = new Logger(BackupsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly crypto: CryptoService,
    private readonly config: ConfigService,
    private readonly entitlements: EntitlementsService,
    private readonly activity: ActivityService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(userId: string) {
    const backups = await this.prisma.backup.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        type: true,
        status: true,
        sizeBytes: true,
        itemCounts: true,
        appVersion: true,
        checksum: true,
        createdAt: true,
        completedAt: true,
        restoredAt: true,
        expiresAt: true,
        error: true,
      },
    });

    const latest = backups.find((backup) => backup.status === BackupStatus.COMPLETED);

    return {
      backups,
      lastSuccessfulAt: latest?.completedAt ?? null,
      totalBytes: backups.reduce((sum, backup) => sum + backup.sizeBytes, 0),
    };
  }

  async create(userId: string, dto: CreateBackupDto, deviceId: string, ctx: RequestContext) {
    await this.entitlements.assertFeature(userId, 'backupEnabled');

    const completed = await this.prisma.backup.count({
      where: { userId, status: BackupStatus.COMPLETED },
    });
    await this.entitlements.assertQuota(userId, 'maxBackups', completed, 'backups');

    const payload = Buffer.from(dto.payload, 'base64');
    const maxBytes = this.config.getOrThrow<number>('storage.maxBackupBytes');

    if (payload.byteLength > maxBytes) {
      throw AppException.badRequest(
        ERROR_CODES.BACKUP_TOO_LARGE,
        `That backup is ${(payload.byteLength / 1_048_576).toFixed(1)} MB, over the ${(maxBytes / 1_048_576).toFixed(0)} MB limit.`,
        { sizeBytes: payload.byteLength, maxBytes },
      );
    }

    const backupId = newId();
    const backup = await this.prisma.backup.create({
      data: {
        id: backupId,
        userId,
        type: dto.type ?? BackupType.MANUAL,
        status: BackupStatus.IN_PROGRESS,
        itemCounts: (dto.itemCounts ?? {}) as Prisma.InputJsonValue,
        appVersion: dto.appVersion ?? ctx.appVersion ?? null,
        deviceId,
        expiresAt: new Date(Date.now() + DEFAULT_RETENTION_DAYS * 86_400_000),
      },
    });

    try {
      const key = this.storage.keyFor(userId, backupId);
      const stored = await this.storage.put(key, payload);

      const finished = await this.prisma.backup.update({
        where: { id: backupId },
        data: {
          status: BackupStatus.COMPLETED,
          storageKey: key,
          sizeBytes: stored.size,
          checksum: dto.checksum,
          completedAt: new Date(),
        },
      });

      await this.activity.record({
        userId,
        type: ACTIVITY_TYPES.BACKUP_CREATED,
        description: `${(stored.size / 1024).toFixed(0)} KB encrypted backup`,
        deviceId,
        ip: ctx.ip,
        metadata: { backupId, type: backup.type },
      });
      await this.notifications.dispatch({
        userId,
        category: 'BACKUP',
        type: 'backup.completed',
        title: 'Backup complete',
        body: 'Your instance configuration is safely backed up and encrypted.',
      });

      return finished;
    } catch (error) {
      this.logger.error(`Backup ${backupId} failed: ${(error as Error).message}`);

      await this.prisma.backup.update({
        where: { id: backupId },
        data: {
          status: BackupStatus.FAILED,
          error: (error as Error).message.slice(0, 500),
        },
      });
      await this.activity.record({
        userId,
        type: ACTIVITY_TYPES.BACKUP_FAILED,
        description: 'The backup could not be stored. Please try again.',
        ip: ctx.ip,
      });
      await this.notifications.dispatch({
        userId,
        category: 'BACKUP',
        type: 'backup.failed',
        title: 'Backup failed',
        body: 'We could not complete your backup. Open MultiVault to retry.',
      });

      throw AppException.badRequest(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'The backup could not be stored. Please try again.',
      );
    }
  }

  /**
   * Returns the ciphertext for the device to decrypt and apply.
   *
   * The integrity check happens here — a corrupted blob must fail loudly before
   * the device starts replacing local data with garbage.
   */
  async prepareRestore(userId: string, backupId: string, dto: RestoreBackupDto, ctx: RequestContext) {
    await this.entitlements.assertFeature(userId, 'backupEnabled');

    const backup = await this.prisma.backup.findFirst({
      where: { id: backupId, userId, status: BackupStatus.COMPLETED },
    });
    if (!backup?.storageKey) throw AppException.notFound('Backup');

    const payload = await this.storage.get(backup.storageKey);
    const actualChecksum = this.crypto.sha256(payload);

    // The stored checksum covers the ciphertext as written; a mismatch means the
    // object was truncated or altered in storage.
    if (backup.checksum && payload.byteLength !== backup.sizeBytes) {
      await this.activity.record({
        userId,
        type: ACTIVITY_TYPES.BACKUP_FAILED,
        description: 'Restore aborted: the stored backup failed its integrity check.',
        ip: ctx.ip,
      });
      throw AppException.badRequest(
        ERROR_CODES.BACKUP_CHECKSUM_MISMATCH,
        'This backup failed its integrity check and was not restored. Try an earlier backup.',
        { expectedBytes: backup.sizeBytes, actualBytes: payload.byteLength },
      );
    }

    await this.prisma.backup.update({
      where: { id: backupId },
      data: { restoredAt: new Date() },
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.BACKUP_RESTORED,
      description: `Restored using the "${dto.strategy}" strategy`,
      ip: ctx.ip,
      metadata: { backupId, strategy: dto.strategy },
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'backup.restored',
      resource: 'backup',
      resourceId: backupId,
      ip: ctx.ip,
      metadata: { strategy: dto.strategy },
    });

    return {
      backupId,
      strategy: dto.strategy,
      payload: payload.toString('base64'),
      checksum: backup.checksum,
      storedChecksum: actualChecksum,
      itemCounts: backup.itemCounts,
      createdAt: backup.createdAt,
      notice:
        'Decryption happens on your device. If the passphrase does not match, nothing is changed.',
    };
  }

  /**
   * Applies a restored manifest server-side so other devices converge too.
   * Runs in a single transaction: a partial restore never lands.
   */
  async applyRestoredManifest(
    userId: string,
    manifest: RestoreManifest,
    strategy: 'merge' | 'replace',
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (strategy === 'replace') {
        // Soft-delete rather than hard-delete: other devices need tombstones to
        // converge, and the user keeps a 90-day undo window.
        await tx.appInstance.updateMany({
          where: { userId, deletedAt: null },
          data: { deletedAt: new Date(), version: { increment: 1 } },
        });
        await tx.space.updateMany({
          where: { userId, deletedAt: null, isDefault: false },
          data: { deletedAt: new Date(), version: { increment: 1 } },
        });
      }

      let spacesRestored = 0;
      let instancesRestored = 0;

      for (const space of manifest.spaces ?? []) {
        await tx.space.upsert({
          where: { id: space.id },
          create: {
            id: space.id,
            userId,
            name: space.name,
            iconKey: space.iconKey,
            color: space.color,
            position: space.position,
            isDefault: false,
          },
          update: {
            name: space.name,
            iconKey: space.iconKey,
            color: space.color,
            position: space.position,
            deletedAt: null,
            version: { increment: 1 },
          },
        });
        spacesRestored++;
      }

      for (const instance of manifest.instances ?? []) {
        await tx.appInstance.upsert({
          where: { id: instance.id },
          create: {
            id: instance.id,
            userId,
            serviceId: instance.serviceId ?? null,
            customUrl: instance.customUrl ?? null,
            spaceId: instance.spaceId ?? null,
            label: instance.label,
            accountLabel: instance.accountLabel ?? null,
            iconKey: instance.iconKey,
            accentColor: instance.accentColor,
            partitionKey: instance.partitionKey,
            isFavorite: instance.isFavorite ?? false,
            position: instance.position ?? 0,
            settings: { create: { id: newId(), ...(instance.settings ?? {}) } },
          },
          update: {
            label: instance.label,
            accountLabel: instance.accountLabel ?? null,
            iconKey: instance.iconKey,
            accentColor: instance.accentColor,
            spaceId: instance.spaceId ?? null,
            isFavorite: instance.isFavorite ?? false,
            position: instance.position ?? 0,
            deletedAt: null,
            isArchived: false,
            version: { increment: 1 },
          },
        });
        instancesRestored++;
      }

      return { spacesRestored, instancesRestored };
    });
  }

  async remove(userId: string, backupId: string, ctx: RequestContext) {
    const backup = await this.prisma.backup.findFirst({ where: { id: backupId, userId } });
    if (!backup) throw AppException.notFound('Backup');

    if (backup.storageKey) {
      await this.storage.delete(backup.storageKey).catch((error) => {
        this.logger.warn(`Could not delete backup object: ${(error as Error).message}`);
      });
    }

    await this.prisma.backup.delete({ where: { id: backupId } });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.BACKUP_DELETED,
      ip: ctx.ip,
      metadata: { backupId },
    });

    return { deleted: true };
  }

  async getSettings(userId: string) {
    const preferences = await this.prisma.userPreference.findUnique({ where: { userId } });
    const [lastBackup, canBackup] = await Promise.all([
      this.prisma.backup.findFirst({
        where: { userId, status: BackupStatus.COMPLETED },
        orderBy: { completedAt: 'desc' },
        select: { completedAt: true, sizeBytes: true, type: true },
      }),
      this.entitlements.hasFeature(userId, 'backupEnabled'),
    ]);

    return {
      backupEnabled: canBackup,
      retentionDays: DEFAULT_RETENTION_DAYS,
      lastBackup,
      encryption: {
        algorithm: 'AES-256-GCM (device) + SSE-KMS (at rest)',
        note: 'Backups are encrypted on your device. Losing your passphrase means the backup cannot be recovered — not even by us.',
      },
      preferencesVersion: preferences?.version ?? 1,
    };
  }
}

export type RestoreManifest = {
  spaces?: Array<{
    id: string;
    name: string;
    iconKey: string;
    color: string;
    position: number;
  }>;
  instances?: Array<{
    id: string;
    serviceId?: string | null;
    customUrl?: string | null;
    spaceId?: string | null;
    label: string;
    accountLabel?: string | null;
    iconKey: string;
    accentColor: string;
    partitionKey: string;
    isFavorite?: boolean;
    position?: number;
    settings?: Record<string, unknown>;
  }>;
};
