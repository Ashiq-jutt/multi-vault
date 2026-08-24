import { Injectable, Logger } from '@nestjs/common';
import { ActivityCategory, ActivitySeverity, Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { newId } from '../../common/utils/id';
import { decodeCursor, encodeCursor } from '../../common/utils/cursor';
import { PaginatedResult } from '../../common/dto/pagination.dto';
import { ACTIVITY_META, ActivityType } from './activity.constants';
import { QueryActivityDto } from './dto/query-activity.dto';

export type RecordActivityInput = {
  userId: string;
  type: ActivityType | string;
  description?: string;
  instanceId?: string | null;
  deviceId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
  /** Override the default title from ACTIVITY_META (e.g. to include a label). */
  title?: string;
};

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Records a MultiVault event. Never throws: an activity write must not be able
   * to fail the user action that produced it.
   */
  async record(input: RecordActivityInput): Promise<void> {
    const meta = ACTIVITY_META[input.type] ?? {
      category: ActivityCategory.SYSTEM,
      severity: ActivitySeverity.INFO,
      title: input.type,
    };

    try {
      await this.prisma.activityEvent.create({
        data: {
          id: newId(),
          userId: input.userId,
          category: meta.category,
          type: input.type,
          severity: meta.severity,
          title: input.title ?? meta.title,
          description: input.description?.slice(0, 500) ?? null,
          instanceId: input.instanceId ?? null,
          deviceId: input.deviceId ?? null,
          metadata: this.sanitize(input.metadata ?? {}) as Prisma.InputJsonValue,
          ip: input.ip ?? null,
        },
      });
    } catch (error) {
      this.logger.warn(`Failed to record activity ${input.type}: ${(error as Error).message}`);
    }
  }

  /** Batched writes for high-frequency events such as offline-queued launches. */
  async recordMany(inputs: RecordActivityInput[]): Promise<void> {
    if (!inputs.length) return;
    try {
      await this.prisma.activityEvent.createMany({
        data: inputs.map((input) => {
          const meta = ACTIVITY_META[input.type] ?? {
            category: ActivityCategory.SYSTEM,
            severity: ActivitySeverity.INFO,
            title: input.type,
          };
          return {
            id: newId(),
            userId: input.userId,
            category: meta.category,
            type: input.type,
            severity: meta.severity,
            title: input.title ?? meta.title,
            description: input.description?.slice(0, 500) ?? null,
            instanceId: input.instanceId ?? null,
            deviceId: input.deviceId ?? null,
            metadata: this.sanitize(input.metadata ?? {}) as Prisma.InputJsonValue,
            ip: input.ip ?? null,
          };
        }),
      });
    } catch (error) {
      this.logger.warn(`Failed to batch-record activity: ${(error as Error).message}`);
    }
  }

  async list(userId: string, query: QueryActivityDto) {
    const cursor = decodeCursor(query.cursor);

    const where: Prisma.ActivityEventWhereInput = {
      userId,
      ...(query.category ? { category: query.category } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.severity ? { severity: query.severity } : {}),
      ...(query.instanceId ? { instanceId: query.instanceId } : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: new Date(cursor.at) } },
              { createdAt: new Date(cursor.at), id: { lt: cursor.id } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.activityEvent.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      include: {
        instance: { select: { id: true, label: true, iconKey: true, accentColor: true } },
        device: { select: { id: true, name: true, platform: true } },
      },
    });

    return PaginatedResult.from(rows, query.limit, (row) =>
      encodeCursor({ at: row.createdAt.toISOString(), id: row.id }),
    );
  }

  /** Counts by category for the timeline header chips. */
  async summary(userId: string, days = 30) {
    const since = new Date(Date.now() - days * 86_400_000);

    const [byCategory, bySeverity, total] = await Promise.all([
      this.prisma.activityEvent.groupBy({
        by: ['category'],
        where: { userId, createdAt: { gte: since } },
        _count: { _all: true },
      }),
      this.prisma.activityEvent.groupBy({
        by: ['severity'],
        where: { userId, createdAt: { gte: since } },
        _count: { _all: true },
      }),
      this.prisma.activityEvent.count({ where: { userId, createdAt: { gte: since } } }),
    ]);

    return {
      days,
      total,
      byCategory: Object.fromEntries(byCategory.map((r) => [r.category, r._count._all])),
      bySeverity: Object.fromEntries(bySeverity.map((r) => [r.severity, r._count._all])),
    };
  }

  /**
   * Strips anything that could describe third-party content. MultiVault records
   * *that* an instance was launched, never *what* was viewed inside it.
   */
  private sanitize(metadata: Record<string, unknown>): Record<string, unknown> {
    const FORBIDDEN = ['url', 'href', 'pageTitle', 'cookie', 'token', 'password', 'content', 'html'];
    return Object.fromEntries(
      Object.entries(metadata).filter(([key]) => {
        const lower = key.toLowerCase();
        return !FORBIDDEN.some((forbidden) => lower.includes(forbidden));
      }),
    );
  }
}
