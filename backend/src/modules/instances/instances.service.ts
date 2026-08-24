import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { RequestContext } from '../../common/decorators/device-context.decorator';
import { PaginatedResult } from '../../common/dto/pagination.dto';
import { decodeCursor, encodeCursor } from '../../common/utils/cursor';
import { newId, partitionKeyFor } from '../../common/utils/id';
import { validateCustomServiceUrl } from '../../common/utils/url';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { ServicesService } from '../services/services.service';
import { SpacesService } from '../spaces/spaces.service';
import {
  CreateInstanceDto,
  DuplicateInstanceDto,
  InstanceSettingsDto,
  QueryInstancesDto,
  ReorderInstancesDto,
  UpdateInstanceDto,
} from './dto/instance.dto';

const INSTANCE_INCLUDE = {
  settings: true,
  service: {
    select: {
      id: true,
      slug: true,
      name: true,
      iconKey: true,
      brandColor: true,
      baseUrl: true,
      isolationStrategy: true,
      isolationLevel: true,
      limitationNote: true,
      androidPackage: true,
      iosScheme: true,
    },
  },
  space: { select: { id: true, name: true, iconKey: true, color: true } },
} satisfies Prisma.AppInstanceInclude;

@Injectable()
export class InstancesService {
  private readonly logger = new Logger(InstancesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly entitlements: EntitlementsService,
    private readonly services: ServicesService,
    private readonly spaces: SpacesService,
  ) {}

  // ---- read ---------------------------------------------------------------

  async list(userId: string, query: QueryInstancesDto) {
    const cursor = decodeCursor(query.cursor);

    const where: Prisma.AppInstanceWhereInput = {
      userId,
      deletedAt: null,
      isArchived: query.archived ?? false,
      ...(query.includeHidden ? {} : { isHidden: false }),
      ...(query.spaceId ? { spaceId: query.spaceId } : {}),
      ...(query.serviceId ? { serviceId: query.serviceId } : {}),
      ...(query.favorite !== undefined ? { isFavorite: query.favorite } : {}),
      ...(query.q
        ? {
            OR: [
              { label: { contains: query.q, mode: 'insensitive' } },
              { accountLabel: { contains: query.q, mode: 'insensitive' } },
              { service: { name: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const orderBy = this.orderByFor(query.sort ?? 'manual');

    // Keyset paging only applies to the time-ordered sorts; manual/name ordering
    // is small enough to page by offsetless cursor on createdAt as a tiebreak.
    const rows = await this.prisma.appInstance.findMany({
      where: cursor ? { ...where, ...this.cursorFilter(query.sort ?? 'manual', cursor) } : where,
      orderBy,
      take: query.limit + 1,
      include: INSTANCE_INCLUDE,
    });

    return PaginatedResult.from(rows, query.limit, (row) =>
      encodeCursor({
        at: (query.sort === 'recent' ? row.lastUsedAt ?? row.createdAt : row.createdAt).toISOString(),
        id: row.id,
      }),
    );
  }

  async findOne(userId: string, instanceId: string) {
    const instance = await this.prisma.appInstance.findFirst({
      where: { id: instanceId, userId, deletedAt: null },
      include: INSTANCE_INCLUDE,
    });
    if (!instance) throw AppException.notFound('Instance');
    return instance;
  }

  /** Fast-switcher rail: the instances the user actually reaches for. */
  async recent(userId: string, limit = 8) {
    return this.prisma.appInstance.findMany({
      where: {
        userId,
        deletedAt: null,
        isArchived: false,
        isHidden: false,
        lastUsedAt: { not: null },
      },
      orderBy: { lastUsedAt: 'desc' },
      take: Math.min(limit, 30),
      include: INSTANCE_INCLUDE,
    });
  }

  async favorites(userId: string) {
    return this.prisma.appInstance.findMany({
      where: { userId, deletedAt: null, isArchived: false, isFavorite: true },
      orderBy: { position: 'asc' },
      include: INSTANCE_INCLUDE,
    });
  }

  // ---- create -------------------------------------------------------------

  async create(userId: string, dto: CreateInstanceDto, ctx: RequestContext) {
    if (Boolean(dto.serviceId) === Boolean(dto.customUrl)) {
      throw AppException.badRequest(
        ERROR_CODES.VALIDATION_FAILED,
        'Choose a service from the catalog, or enter a website address — not both.',
      );
    }

    let normalizedUrl: string | undefined;
    if (dto.customUrl) {
      await this.entitlements.assertFeature(userId, 'customServicesEnabled');
      const validation = validateCustomServiceUrl(dto.customUrl);
      if (!validation.ok) {
        throw AppException.badRequest(ERROR_CODES.VALIDATION_FAILED, validation.reason);
      }
      normalizedUrl = validation.normalized;
    }

    const service = dto.serviceId ? await this.services.findById(dto.serviceId) : null;
    const spaceId = dto.spaceId
      ? (await this.spaces.findOwned(userId, dto.spaceId)).id
      : await this.spaces.defaultSpaceId(userId);

    const instanceId = newId();

    // Serializable so two concurrent creates cannot both slip past the plan quota.
    const created = await this.prisma.withSerializableTransaction(async (tx) => {
      const current = await tx.appInstance.count({ where: { userId, deletedAt: null } });
      await this.entitlements.assertQuota(userId, 'maxInstances', current, 'instances');

      const maxPosition = await tx.appInstance.aggregate({
        where: { userId, deletedAt: null },
        _max: { position: true },
      });

      const autoDeleteDays = dto.settings?.autoDeleteAfterDays;

      return tx.appInstance.create({
        data: {
          id: instanceId,
          userId,
          serviceId: dto.serviceId ?? null,
          customUrl: normalizedUrl ?? null,
          spaceId,
          label: dto.label,
          accountLabel: dto.accountLabel ?? null,
          iconKey: dto.iconKey ?? service?.iconKey ?? 'globe',
          accentColor: dto.accentColor ?? service?.brandColor ?? '#5B5BD6',
          partitionKey: partitionKeyFor(instanceId),
          isFavorite: dto.isFavorite ?? false,
          isPrivate: dto.isPrivate ?? false,
          requiresBiometric: dto.requiresBiometric ?? false,
          position: (maxPosition._max.position ?? -1) + 1,
          expiresAt: autoDeleteDays
            ? new Date(Date.now() + autoDeleteDays * 86_400_000)
            : null,
          settings: {
            create: {
              id: newId(),
              userAgentMode: dto.settings?.userAgentMode ?? service?.defaultUserAgent ?? 'DEFAULT',
              customUserAgent: dto.settings?.customUserAgent ?? null,
              desktopMode: dto.settings?.desktopMode ?? false,
              javascriptEnabled: dto.settings?.javascriptEnabled ?? true,
              mediaAutoplay: dto.settings?.mediaAutoplay ?? false,
              blockThirdPartyCookies: dto.settings?.blockThirdPartyCookies ?? false,
              notificationsEnabled: dto.settings?.notificationsEnabled ?? true,
              clearOnExit: dto.settings?.clearOnExit ?? false,
              autoDeleteAfterDays: autoDeleteDays ?? null,
              keepWarm: dto.settings?.keepWarm ?? false,
              zoomLevel: dto.settings?.zoomLevel ?? 100,
            },
          },
        },
        include: INSTANCE_INCLUDE,
      });
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.INSTANCE_CREATED,
      description: `${created.label}${service ? ` · ${service.name}` : ' · Custom web service'}`,
      instanceId: created.id,
      ip: ctx.ip,
      metadata: { serviceSlug: service?.slug ?? 'custom-web' },
    });

    return created;
  }

  /**
   * Copies configuration only.
   *
   * Session data is never duplicated: a copied cookie jar would mean two
   * "independent" accounts silently sharing one login, which is exactly what this
   * product exists to prevent. The new instance gets a fresh storage partition and
   * the user signs in again.
   */
  async duplicate(userId: string, instanceId: string, dto: DuplicateInstanceDto, ctx: RequestContext) {
    const source = await this.findOne(userId, instanceId);
    const newInstanceId = newId();

    const spaceId = dto.spaceId
      ? (await this.spaces.findOwned(userId, dto.spaceId)).id
      : source.spaceId;

    const created = await this.prisma.withSerializableTransaction(async (tx) => {
      const current = await tx.appInstance.count({ where: { userId, deletedAt: null } });
      await this.entitlements.assertQuota(userId, 'maxInstances', current, 'instances');

      const maxPosition = await tx.appInstance.aggregate({
        where: { userId, deletedAt: null },
        _max: { position: true },
      });

      return tx.appInstance.create({
        data: {
          id: newInstanceId,
          userId,
          serviceId: source.serviceId,
          customUrl: source.customUrl,
          spaceId,
          label: dto.label,
          accountLabel: null,
          iconKey: source.iconKey,
          accentColor: source.accentColor,
          partitionKey: partitionKeyFor(newInstanceId),
          isPrivate: source.isPrivate,
          requiresBiometric: source.requiresBiometric,
          position: (maxPosition._max.position ?? -1) + 1,
          settings: {
            create: {
              id: newId(),
              userAgentMode: source.settings?.userAgentMode ?? 'DEFAULT',
              customUserAgent: source.settings?.customUserAgent ?? null,
              desktopMode: source.settings?.desktopMode ?? false,
              javascriptEnabled: source.settings?.javascriptEnabled ?? true,
              mediaAutoplay: source.settings?.mediaAutoplay ?? false,
              blockThirdPartyCookies: source.settings?.blockThirdPartyCookies ?? false,
              notificationsEnabled: source.settings?.notificationsEnabled ?? true,
              clearOnExit: source.settings?.clearOnExit ?? false,
              keepWarm: false,
              zoomLevel: source.settings?.zoomLevel ?? 100,
            },
          },
        },
        include: INSTANCE_INCLUDE,
      });
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.INSTANCE_DUPLICATED,
      description: `${dto.label} copied from ${source.label} — sign-in required`,
      instanceId: created.id,
      ip: ctx.ip,
    });

    return {
      ...created,
      /** The client shows this so nobody expects the copy to be already signed in. */
      notice: 'Settings were copied. Sign in to this instance separately — sessions are never shared.',
    };
  }

  // ---- update -------------------------------------------------------------

  async update(userId: string, instanceId: string, dto: UpdateInstanceDto, ctx: RequestContext) {
    const existing = await this.findOne(userId, instanceId);

    if (dto.spaceId) await this.spaces.findOwned(userId, dto.spaceId);

    let normalizedUrl: string | undefined;
    if (dto.customUrl !== undefined) {
      if (!existing.customUrl) {
        throw AppException.badRequest(
          ERROR_CODES.VALIDATION_FAILED,
          'This instance uses a catalog service, so its address cannot be changed.',
        );
      }
      const validation = validateCustomServiceUrl(dto.customUrl);
      if (!validation.ok) {
        throw AppException.badRequest(ERROR_CODES.VALIDATION_FAILED, validation.reason);
      }
      normalizedUrl = validation.normalized;
    }

    const updated = await this.prisma.appInstance.update({
      where: { id: instanceId },
      data: {
        ...(dto.label !== undefined ? { label: dto.label } : {}),
        ...(dto.accountLabel !== undefined ? { accountLabel: dto.accountLabel } : {}),
        ...(dto.iconKey !== undefined ? { iconKey: dto.iconKey } : {}),
        ...(dto.accentColor !== undefined ? { accentColor: dto.accentColor } : {}),
        ...(dto.spaceId !== undefined ? { spaceId: dto.spaceId } : {}),
        ...(dto.isFavorite !== undefined ? { isFavorite: dto.isFavorite } : {}),
        ...(dto.isPrivate !== undefined ? { isPrivate: dto.isPrivate } : {}),
        ...(dto.isHidden !== undefined ? { isHidden: dto.isHidden } : {}),
        ...(dto.requiresBiometric !== undefined ? { requiresBiometric: dto.requiresBiometric } : {}),
        ...(normalizedUrl !== undefined ? { customUrl: normalizedUrl } : {}),
        version: { increment: 1 },
      },
      include: INSTANCE_INCLUDE,
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.INSTANCE_UPDATED,
      description: updated.label,
      instanceId,
      ip: ctx.ip,
      metadata: { fields: Object.keys(dto) },
    });

    return updated;
  }

  async updateSettings(userId: string, instanceId: string, dto: InstanceSettingsDto) {
    await this.findOne(userId, instanceId);

    const expiresAt =
      dto.autoDeleteAfterDays !== undefined
        ? dto.autoDeleteAfterDays === null
          ? null
          : new Date(Date.now() + dto.autoDeleteAfterDays * 86_400_000)
        : undefined;

    const [settings] = await this.prisma.$transaction([
      this.prisma.instanceSettings.update({
        where: { instanceId },
        data: { ...dto, version: { increment: 1 } },
      }),
      this.prisma.appInstance.update({
        where: { id: instanceId },
        data: {
          ...(expiresAt !== undefined ? { expiresAt } : {}),
          version: { increment: 1 },
        },
      }),
    ]);

    return settings;
  }

  async setArchived(userId: string, instanceId: string, archived: boolean, ctx: RequestContext) {
    const instance = await this.findOne(userId, instanceId);

    const updated = await this.prisma.appInstance.update({
      where: { id: instanceId },
      data: {
        isArchived: archived,
        ...(archived ? { isFavorite: false } : {}),
        version: { increment: 1 },
      },
      include: INSTANCE_INCLUDE,
    });

    await this.activity.record({
      userId,
      type: archived ? ACTIVITY_TYPES.INSTANCE_ARCHIVED : ACTIVITY_TYPES.INSTANCE_RESTORED,
      description: instance.label,
      instanceId,
      ip: ctx.ip,
    });

    return updated;
  }

  /**
   * Soft-deletes so the change can propagate to other devices as a tombstone.
   * Returns the partition key so the calling device can wipe the local session
   * data that the server never had a copy of.
   */
  async remove(userId: string, instanceId: string, ctx: RequestContext) {
    const instance = await this.findOne(userId, instanceId);

    await this.prisma.$transaction([
      this.prisma.appInstance.update({
        where: { id: instanceId },
        data: {
          deletedAt: new Date(),
          isFavorite: false,
          isArchived: true,
          version: { increment: 1 },
        },
      }),
      this.prisma.encryptedSessionBlob.deleteMany({ where: { instanceId } }),
      this.prisma.sharedInstance.updateMany({
        where: { instanceId, status: { in: ['PENDING', 'ACTIVE'] } },
        data: { status: 'REVOKED', revokedAt: new Date() },
      }),
    ]);

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.INSTANCE_DELETED,
      description: instance.label,
      instanceId,
      ip: ctx.ip,
    });

    return {
      deleted: true,
      partitionKey: instance.partitionKey,
      /** Stated plainly rather than promising more than MultiVault controls. */
      dataRemoved: {
        onThisDevice: ['cookies', 'local storage', 'cache', 'saved session'],
        onMultiVaultServers: ['instance configuration', 'encrypted session backup (if any)'],
        notRemoved:
          'Your account with the third-party service still exists, and any session it holds ' +
          'server-side must be ended from that service own security settings.',
      },
    };
  }

  // ---- launch / ordering ---------------------------------------------------

  /** Records a launch. Batched by the client so a burst of switches is one call. */
  async recordLaunches(userId: string, instanceIds: string[], ctx: RequestContext) {
    const owned = await this.prisma.appInstance.findMany({
      where: { id: { in: instanceIds }, userId, deletedAt: null },
      select: { id: true, label: true },
    });

    if (owned.length === 0) return { recorded: 0 };

    const now = new Date();
    await this.prisma.$transaction(
      owned.map((instance) =>
        this.prisma.appInstance.update({
          where: { id: instance.id },
          data: { lastUsedAt: now, launchCount: { increment: 1 } },
        }),
      ),
    );

    await this.activity.recordMany(
      owned.map((instance) => ({
        userId,
        type: ACTIVITY_TYPES.INSTANCE_LAUNCHED,
        description: instance.label,
        instanceId: instance.id,
        ip: ctx.ip,
      })),
    );

    return { recorded: owned.length };
  }

  async reorder(userId: string, dto: ReorderInstancesDto) {
    const owned = await this.prisma.appInstance.findMany({
      where: { id: { in: dto.orderedIds }, userId, deletedAt: null },
      select: { id: true },
    });

    if (owned.length !== dto.orderedIds.length) {
      throw AppException.badRequest(
        ERROR_CODES.VALIDATION_FAILED,
        'That list contains an instance that no longer exists.',
      );
    }

    await this.prisma.$transaction(
      dto.orderedIds.map((id, index) =>
        this.prisma.appInstance.update({
          where: { id },
          data: { position: index, version: { increment: 1 } },
        }),
      ),
    );

    return { reordered: dto.orderedIds.length };
  }

  /** Clears the server-side encrypted session backup for an instance. */
  async clearSessionBackup(userId: string, instanceId: string, ctx: RequestContext) {
    const instance = await this.findOne(userId, instanceId);
    const removed = await this.prisma.encryptedSessionBlob.deleteMany({ where: { instanceId } });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.INSTANCE_SESSION_CLEARED,
      description: instance.label,
      instanceId,
      ip: ctx.ip,
    });

    return {
      clearedServerBackup: removed.count > 0,
      partitionKey: instance.partitionKey,
      note: 'Clear the local session on each device from that device — MultiVault cannot reach storage it does not hold.',
    };
  }

  // ---- helpers ------------------------------------------------------------

  private orderByFor(sort: 'recent' | 'name' | 'created' | 'manual'): Prisma.AppInstanceOrderByWithRelationInput[] {
    switch (sort) {
      case 'recent':
        return [{ lastUsedAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }];
      case 'name':
        return [{ label: 'asc' }, { id: 'asc' }];
      case 'created':
        return [{ createdAt: 'desc' }, { id: 'desc' }];
      case 'manual':
      default:
        return [{ position: 'asc' }, { createdAt: 'desc' }];
    }
  }

  private cursorFilter(
    sort: 'recent' | 'name' | 'created' | 'manual',
    cursor: { at: string; id: string },
  ): Prisma.AppInstanceWhereInput {
    const at = new Date(cursor.at);
    if (sort === 'recent') {
      return {
        OR: [{ lastUsedAt: { lt: at } }, { lastUsedAt: at, id: { lt: cursor.id } }],
      };
    }
    return {
      OR: [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: cursor.id } }],
    };
  }
}
