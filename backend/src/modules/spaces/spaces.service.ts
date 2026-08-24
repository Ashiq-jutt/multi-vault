import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { RequestContext } from '../../common/decorators/device-context.decorator';
import { newId } from '../../common/utils/id';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { CreateSpaceDto, ReorderSpacesDto, UpdateSpaceDto } from './dto/space.dto';

/** Shipped with every new account so the dashboard is never an empty shell. */
const DEFAULT_SPACES = [
  { name: 'Personal', iconKey: 'user', color: '#5B5BD6', isDefault: true },
  { name: 'Work', iconKey: 'briefcase', color: '#0EA5E9' },
  { name: 'Clients', iconKey: 'users', color: '#F59E0B' },
  { name: 'Social', iconKey: 'message-circle', color: '#EC4899' },
  { name: 'Finance', iconKey: 'credit-card', color: '#10B981' },
  { name: 'Study', iconKey: 'book-open', color: '#8B5CF6' },
];

@Injectable()
export class SpacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async createDefaultSpaces(userId: string, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    await client.space.createMany({
      data: DEFAULT_SPACES.map((space, index) => ({
        id: newId(),
        userId,
        name: space.name,
        iconKey: space.iconKey,
        color: space.color,
        position: index,
        isDefault: space.isDefault ?? false,
      })),
    });
  }

  async list(userId: string) {
    const spaces = await this.prisma.space.findMany({
      where: { userId, deletedAt: null },
      orderBy: { position: 'asc' },
      include: {
        _count: {
          select: { instances: { where: { deletedAt: null, isArchived: false } } },
        },
      },
    });

    return spaces.map(({ _count, ...space }) => ({ ...space, instanceCount: _count.instances }));
  }

  async create(userId: string, dto: CreateSpaceDto, ctx: RequestContext) {
    const current = await this.prisma.space.count({ where: { userId, deletedAt: null } });
    await this.entitlements.assertQuota(userId, 'maxSpaces', current, 'spaces');

    await this.assertNameAvailable(userId, dto.name);

    const maxPosition = await this.prisma.space.aggregate({
      where: { userId, deletedAt: null },
      _max: { position: true },
    });

    const space = await this.prisma.space.create({
      data: {
        id: newId(),
        userId,
        name: dto.name,
        iconKey: dto.iconKey ?? 'folder',
        color: dto.color ?? '#5B5BD6',
        position: (maxPosition._max.position ?? -1) + 1,
      },
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.SPACE_CREATED,
      description: dto.name,
      ip: ctx.ip,
    });

    return { ...space, instanceCount: 0 };
  }

  async update(userId: string, spaceId: string, dto: UpdateSpaceDto, ctx: RequestContext) {
    const space = await this.findOwned(userId, spaceId);

    if (dto.name && dto.name.toLowerCase() !== space.name.toLowerCase()) {
      await this.assertNameAvailable(userId, dto.name);
    }

    // Favourite is single-select: promoting one demotes the rest.
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isFavorite === true) {
        await tx.space.updateMany({
          where: { userId, isFavorite: true, id: { not: spaceId } },
          data: { isFavorite: false, version: { increment: 1 } },
        });
      }

      return tx.space.update({
        where: { id: spaceId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.iconKey !== undefined ? { iconKey: dto.iconKey } : {}),
          ...(dto.color !== undefined ? { color: dto.color } : {}),
          ...(dto.isFavorite !== undefined ? { isFavorite: dto.isFavorite } : {}),
          version: { increment: 1 },
        },
      });
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.SPACE_UPDATED,
      description: updated.name,
      ip: ctx.ip,
    });

    return updated;
  }

  /**
   * Soft-deletes a space and reassigns its instances in one transaction — an
   * instance must never be orphaned, and the default space cannot be removed.
   */
  async remove(userId: string, spaceId: string, reassignTo: string | undefined, ctx: RequestContext) {
    const space = await this.findOwned(userId, spaceId);

    if (space.isDefault) {
      throw AppException.conflict(
        ERROR_CODES.CONFLICT,
        'Your default space cannot be deleted. Make another space the default first.',
      );
    }

    const target = reassignTo
      ? await this.findOwned(userId, reassignTo)
      : await this.prisma.space.findFirst({
          where: { userId, isDefault: true, deletedAt: null },
        });

    if (!target || target.id === spaceId) {
      throw AppException.badRequest(
        ERROR_CODES.VALIDATION_FAILED,
        'Choose a different space to move these instances into.',
      );
    }

    const moved = await this.prisma.$transaction(async (tx) => {
      const result = await tx.appInstance.updateMany({
        where: { spaceId, userId, deletedAt: null },
        data: { spaceId: target.id, version: { increment: 1 } },
      });

      await tx.space.update({
        where: { id: spaceId },
        data: { deletedAt: new Date(), isFavorite: false, version: { increment: 1 } },
      });

      return result.count;
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.SPACE_DELETED,
      description: `${space.name} deleted; ${moved} instance(s) moved to ${target.name}`,
      ip: ctx.ip,
    });

    return { deleted: true, movedInstances: moved, movedTo: target.id };
  }

  async reorder(userId: string, dto: ReorderSpacesDto) {
    const owned = await this.prisma.space.findMany({
      where: { userId, deletedAt: null, id: { in: dto.orderedIds } },
      select: { id: true },
    });

    if (owned.length !== dto.orderedIds.length) {
      throw AppException.badRequest(
        ERROR_CODES.VALIDATION_FAILED,
        'That list contains a space that does not exist.',
      );
    }

    await this.prisma.$transaction(
      dto.orderedIds.map((id, index) =>
        this.prisma.space.update({
          where: { id },
          data: { position: index, version: { increment: 1 } },
        }),
      ),
    );

    return this.list(userId);
  }

  async findOwned(userId: string, spaceId: string) {
    const space = await this.prisma.space.findFirst({
      where: { id: spaceId, userId, deletedAt: null },
    });
    if (!space) throw AppException.notFound('Space');
    return space;
  }

  async defaultSpaceId(userId: string): Promise<string | null> {
    const space = await this.prisma.space.findFirst({
      where: { userId, isDefault: true, deletedAt: null },
      select: { id: true },
    });
    return space?.id ?? null;
  }

  private async assertNameAvailable(userId: string, name: string) {
    const clash = await this.prisma.space.findFirst({
      where: { userId, deletedAt: null, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (clash) {
      throw AppException.conflict(
        ERROR_CODES.CONFLICT,
        `You already have a space called "${name}".`,
      );
    }
  }
}
