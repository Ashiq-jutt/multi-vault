import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ConflictResolution, SyncEntity, SyncOperation } from './sync.types';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { newId } from '../../common/utils/id';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SyncMutationDto, UploadSessionBlobDto } from './dto/sync.dto';

/**
 * Fields a client may change through sync. Anything outside this list is ignored
 * rather than trusted — a compromised client must not be able to flip ownership,
 * bump its own version, or resurrect a tombstone by pushing arbitrary columns.
 */
const SYNCABLE_FIELDS: Record<SyncEntity, string[]> = {
  SPACE: ['name', 'iconKey', 'color', 'position', 'isFavorite'],
  INSTANCE: [
    'label',
    'accountLabel',
    'iconKey',
    'accentColor',
    'spaceId',
    'isFavorite',
    'isArchived',
    'isPrivate',
    'isHidden',
    'requiresBiometric',
    'position',
  ],
  INSTANCE_SETTINGS: [
    'userAgentMode',
    'customUserAgent',
    'desktopMode',
    'javascriptEnabled',
    'mediaAutoplay',
    'blockThirdPartyCookies',
    'notificationsEnabled',
    'clearOnExit',
    'autoDeleteAfterDays',
    'keepWarm',
    'zoomLevel',
  ],
  PREFERENCES: [
    'theme',
    'accentColor',
    'defaultViewMode',
    'defaultSort',
    'hapticsEnabled',
    'reduceMotion',
    'autoLockSeconds',
    'lockOnBackground',
    'lockAfterRestart',
    'biometricUnlock',
    'screenshotProtect',
  ],
};

export type ConflictReport = {
  entity: SyncEntity;
  id: string;
  resolution: ConflictResolution;
  serverVersion: number;
  clientVersion: number;
  /** Fields where the server value was kept, so the UI can say what changed. */
  overriddenFields: string[];
};

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly activity: ActivityService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ---- pull ----------------------------------------------------------------

  /**
   * Delta pull. Returns everything changed since the cursor, including tombstones,
   * so a device that was offline for a week converges in one round trip.
   */
  async pull(userId: string, deviceId: string, since?: string) {
    await this.entitlements.assertFeature(userId, 'syncEnabled');

    const cursor = since ? new Date(since) : new Date(0);
    const serverTime = new Date();

    const [spaces, instances, settings, preferences] = await Promise.all([
      this.prisma.space.findMany({
        where: { userId, updatedAt: { gt: cursor } },
        orderBy: { updatedAt: 'asc' },
      }),
      this.prisma.appInstance.findMany({
        where: { userId, updatedAt: { gt: cursor } },
        orderBy: { updatedAt: 'asc' },
      }),
      this.prisma.instanceSettings.findMany({
        where: { instance: { userId }, updatedAt: { gt: cursor } },
        orderBy: { updatedAt: 'asc' },
      }),
      this.prisma.userPreference.findFirst({
        where: { userId, updatedAt: { gt: cursor } },
      }),
    ]);

    await this.upsertSyncRecord(userId, deviceId, { lastPullAt: serverTime, cursor: serverTime });

    return {
      spaces: this.splitTombstones(spaces),
      instances: this.splitTombstones(instances),
      settings: { upserted: settings, deleted: [] },
      preferences: preferences ?? null,
      cursor: serverTime.toISOString(),
      serverTime: serverTime.toISOString(),
    };
  }

  // ---- push ----------------------------------------------------------------

  /**
   * Applies a batch of client mutations.
   *
   * Conflict policy (docs/01-architecture.md §7):
   *   • server version == client baseVersion  → apply cleanly
   *   • server version  > client baseVersion  → last-writer-wins per field,
   *     with the loser recorded so the UI can tell the user what happened
   *   • server row is a tombstone             → deletion wins, mutation dropped
   */
  async push(userId: string, deviceId: string, mutations: SyncMutationDto[]) {
    await this.entitlements.assertFeature(userId, 'syncEnabled');

    const conflicts: ConflictReport[] = [];
    let applied = 0;

    for (const mutation of mutations) {
      try {
        const outcome = await this.applyMutation(userId, mutation);
        if (outcome.conflict) conflicts.push(outcome.conflict);
        if (outcome.applied) applied++;
      } catch (error) {
        this.logger.warn(
          `Sync mutation ${mutation.entity}/${mutation.id} failed: ${(error as Error).message}`,
        );
      }
    }

    const serverTime = new Date();
    await this.upsertSyncRecord(userId, deviceId, {
      lastPushAt: serverTime,
      cursor: serverTime,
      pendingConflicts: conflicts.length,
      conflictLedger: conflicts,
    });

    if (applied > 0) {
      // Tell the user's other devices to pull, so a change on the phone appears
      // on the tablet without waiting for its next poll.
      this.realtime.emitToUser(userId, 'sync.invalidate', { cursor: serverTime.toISOString() }, deviceId);
    }

    if (conflicts.length > 0) {
      await this.activity.record({
        userId,
        type: ACTIVITY_TYPES.SYNC_CONFLICT,
        description: `${conflicts.length} change(s) were resolved automatically`,
        metadata: { conflicts: conflicts.length },
      });
    }

    return { applied, conflicts, cursor: serverTime.toISOString() };
  }

  private async applyMutation(
    userId: string,
    mutation: SyncMutationDto,
  ): Promise<{ applied: boolean; conflict?: ConflictReport }> {
    const allowedFields = SYNCABLE_FIELDS[mutation.entity];
    const payload = Object.fromEntries(
      Object.entries(mutation.payload ?? {}).filter(([key]) => allowedFields.includes(key)),
    );

    switch (mutation.entity) {
      case SyncEntity.SPACE:
        return this.applyToSpace(userId, mutation, payload);
      case SyncEntity.INSTANCE:
        return this.applyToInstance(userId, mutation, payload);
      case SyncEntity.INSTANCE_SETTINGS:
        return this.applyToSettings(userId, mutation, payload);
      case SyncEntity.PREFERENCES:
        return this.applyToPreferences(userId, mutation, payload);
      default:
        return { applied: false };
    }
  }

  private async applyToSpace(
    userId: string,
    mutation: SyncMutationDto,
    payload: Record<string, unknown>,
  ) {
    const server = await this.prisma.space.findFirst({ where: { id: mutation.id, userId } });
    if (!server) return { applied: false };

    if (server.deletedAt) {
      return {
        applied: false,
        conflict: this.tombstoneConflict(mutation, server.version),
      };
    }

    if (mutation.op === SyncOperation.DELETE) {
      if (server.isDefault) return { applied: false };
      await this.prisma.space.update({
        where: { id: mutation.id },
        data: { deletedAt: new Date(), version: { increment: 1 } },
      });
      return { applied: true };
    }

    const conflict = this.detectConflict(mutation, server.version, server.updatedAt, payload);
    const data = conflict ? this.dropOverridden(payload, conflict.overriddenFields) : payload;
    if (Object.keys(data).length === 0) return { applied: false, conflict };

    await this.prisma.space.update({
      where: { id: mutation.id },
      data: { ...data, version: { increment: 1 } },
    });
    return { applied: true, conflict };
  }

  private async applyToInstance(
    userId: string,
    mutation: SyncMutationDto,
    payload: Record<string, unknown>,
  ) {
    const server = await this.prisma.appInstance.findFirst({ where: { id: mutation.id, userId } });
    if (!server) return { applied: false };

    if (server.deletedAt) {
      return { applied: false, conflict: this.tombstoneConflict(mutation, server.version) };
    }

    if (mutation.op === SyncOperation.DELETE) {
      await this.prisma.appInstance.update({
        where: { id: mutation.id },
        data: { deletedAt: new Date(), version: { increment: 1 } },
      });
      return { applied: true };
    }

    // A spaceId coming from a client must still belong to that client's user.
    if (typeof payload.spaceId === 'string') {
      const space = await this.prisma.space.findFirst({
        where: { id: payload.spaceId, userId, deletedAt: null },
        select: { id: true },
      });
      if (!space) delete payload.spaceId;
    }

    const conflict = this.detectConflict(mutation, server.version, server.updatedAt, payload);
    const data = conflict ? this.dropOverridden(payload, conflict.overriddenFields) : payload;
    if (Object.keys(data).length === 0) return { applied: false, conflict };

    await this.prisma.appInstance.update({
      where: { id: mutation.id },
      data: { ...data, version: { increment: 1 } },
    });
    return { applied: true, conflict };
  }

  private async applyToSettings(
    userId: string,
    mutation: SyncMutationDto,
    payload: Record<string, unknown>,
  ) {
    const server = await this.prisma.instanceSettings.findFirst({
      where: { instanceId: mutation.id, instance: { userId, deletedAt: null } },
    });
    if (!server || Object.keys(payload).length === 0) return { applied: false };

    const conflict = this.detectConflict(mutation, server.version, server.updatedAt, payload);
    const data = conflict ? this.dropOverridden(payload, conflict.overriddenFields) : payload;
    if (Object.keys(data).length === 0) return { applied: false, conflict };

    await this.prisma.instanceSettings.update({
      where: { instanceId: mutation.id },
      data: { ...data, version: { increment: 1 } },
    });
    return { applied: true, conflict };
  }

  private async applyToPreferences(
    userId: string,
    mutation: SyncMutationDto,
    payload: Record<string, unknown>,
  ) {
    if (Object.keys(payload).length === 0) return { applied: false };

    const server = await this.prisma.userPreference.findUnique({ where: { userId } });
    if (!server) return { applied: false };

    const conflict = this.detectConflict(mutation, server.version, server.updatedAt, payload);
    const data = conflict ? this.dropOverridden(payload, conflict.overriddenFields) : payload;
    if (Object.keys(data).length === 0) return { applied: false, conflict };

    await this.prisma.userPreference.update({
      where: { userId },
      data: { ...data, version: { increment: 1 } },
    });
    return { applied: true, conflict };
  }

  /**
   * Last-writer-wins by wall-clock, per field. When the server row moved on since
   * the client read it, whichever side changed more recently keeps its value.
   */
  private detectConflict(
    mutation: SyncMutationDto,
    serverVersion: number,
    serverUpdatedAt: Date,
    payload: Record<string, unknown>,
  ): ConflictReport | undefined {
    if (serverVersion <= mutation.baseVersion) return undefined;

    const clientChangedAt = new Date(mutation.changedAt);
    const serverWins = serverUpdatedAt > clientChangedAt;

    return {
      entity: mutation.entity,
      id: mutation.id,
      resolution: serverWins ? ConflictResolution.SERVER_WON : ConflictResolution.CLIENT_WON,
      serverVersion,
      clientVersion: mutation.baseVersion,
      overriddenFields: serverWins ? Object.keys(payload) : [],
    };
  }

  private tombstoneConflict(mutation: SyncMutationDto, serverVersion: number): ConflictReport {
    return {
      entity: mutation.entity,
      id: mutation.id,
      resolution: ConflictResolution.TOMBSTONE_WON,
      serverVersion,
      clientVersion: mutation.baseVersion,
      overriddenFields: Object.keys(mutation.payload ?? {}),
    };
  }

  private dropOverridden(payload: Record<string, unknown>, overridden: string[]) {
    return Object.fromEntries(Object.entries(payload).filter(([key]) => !overridden.includes(key)));
  }

  private splitTombstones<T extends { deletedAt: Date | null; id: string }>(rows: T[]) {
    return {
      upserted: rows.filter((row) => !row.deletedAt),
      deleted: rows.filter((row) => row.deletedAt).map((row) => row.id),
    };
  }

  // ---- status --------------------------------------------------------------

  async status(userId: string, deviceId: string) {
    const [record, devices] = await Promise.all([
      this.prisma.syncRecord.findUnique({ where: { userId_deviceId: { userId, deviceId } } }),
      this.prisma.syncRecord.findMany({
        where: { userId },
        include: { device: { select: { id: true, name: true, platform: true } } },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    return {
      thisDevice: record
        ? {
            cursor: record.cursor,
            lastPullAt: record.lastPullAt,
            lastPushAt: record.lastPushAt,
            pendingConflicts: record.pendingConflicts,
          }
        : null,
      devices: devices.map((entry) => ({
        device: entry.device,
        lastPullAt: entry.lastPullAt,
        lastPushAt: entry.lastPushAt,
        pendingConflicts: entry.pendingConflicts,
      })),
      syncEnabled: await this.entitlements.hasFeature(userId, 'syncEnabled'),
    };
  }

  // ---- encrypted session vault --------------------------------------------

  /**
   * Stores an opaque ciphertext blob. The server has no key, no KDF secret, and
   * no way to read it — this endpoint is deliberately a dumb, size-capped store.
   */
  async uploadSessionBlob(userId: string, dto: UploadSessionBlobDto) {
    await this.entitlements.assertFeature(userId, 'encryptedSessionSyncEnabled');

    const preferences = await this.prisma.userPreference.findUnique({
      where: { userId },
      select: { encryptedSyncOptIn: true },
    });
    if (!preferences?.encryptedSyncOptIn) {
      throw AppException.forbidden(
        'Turn on encrypted session sync in Security Center before uploading session data.',
      );
    }

    const instance = await this.prisma.appInstance.findFirst({
      where: { id: dto.instanceId, userId, deletedAt: null },
      select: { id: true },
    });
    if (!instance) throw AppException.notFound('Instance');

    const ciphertext = Buffer.from(dto.ciphertext, 'base64');
    const nonce = Buffer.from(dto.nonce, 'base64');

    if (ciphertext.byteLength > 1_048_576) {
      throw AppException.badRequest(
        ERROR_CODES.VALIDATION_FAILED,
        'That session backup is too large. Clear the instance cache and try again.',
      );
    }

    await this.prisma.encryptedSessionBlob.upsert({
      where: { instanceId: dto.instanceId },
      create: {
        id: newId(),
        instanceId: dto.instanceId,
        ciphertext,
        nonce,
        algorithm: dto.algorithm,
        keyDerivation: dto.keyDerivation as Prisma.InputJsonValue,
        sizeBytes: ciphertext.byteLength,
        checksum: dto.checksum,
      },
      update: {
        ciphertext,
        nonce,
        algorithm: dto.algorithm,
        keyDerivation: dto.keyDerivation as Prisma.InputJsonValue,
        sizeBytes: ciphertext.byteLength,
        checksum: dto.checksum,
        version: { increment: 1 },
      },
    });

    return { stored: true, sizeBytes: ciphertext.byteLength };
  }

  async getSessionBlob(userId: string, instanceId: string) {
    const blob = await this.prisma.encryptedSessionBlob.findFirst({
      where: { instanceId, instance: { userId, deletedAt: null } },
    });
    if (!blob) throw AppException.notFound('Encrypted session backup');

    return {
      instanceId,
      ciphertext: Buffer.from(blob.ciphertext).toString('base64'),
      nonce: Buffer.from(blob.nonce).toString('base64'),
      algorithm: blob.algorithm,
      keyDerivation: blob.keyDerivation,
      checksum: blob.checksum,
      updatedAt: blob.updatedAt,
    };
  }

  private async upsertSyncRecord(
    userId: string,
    deviceId: string,
    data: {
      cursor: Date;
      lastPullAt?: Date;
      lastPushAt?: Date;
      pendingConflicts?: number;
      conflictLedger?: ConflictReport[];
    },
  ) {
    await this.prisma.syncRecord.upsert({
      where: { userId_deviceId: { userId, deviceId } },
      create: {
        id: newId(),
        userId,
        deviceId,
        cursor: data.cursor,
        lastPullAt: data.lastPullAt ?? null,
        lastPushAt: data.lastPushAt ?? null,
        pendingConflicts: data.pendingConflicts ?? 0,
        conflictLedger: (data.conflictLedger ?? []) as unknown as Prisma.InputJsonValue,
      },
      update: {
        cursor: data.cursor,
        ...(data.lastPullAt ? { lastPullAt: data.lastPullAt } : {}),
        ...(data.lastPushAt ? { lastPushAt: data.lastPushAt } : {}),
        ...(data.pendingConflicts !== undefined
          ? { pendingConflicts: data.pendingConflicts }
          : {}),
        ...(data.conflictLedger
          ? { conflictLedger: data.conflictLedger as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });
  }
}
