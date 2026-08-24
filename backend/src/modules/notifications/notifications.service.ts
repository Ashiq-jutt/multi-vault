import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { NotificationCategory, Prisma } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { JOB_NAMES, QUEUE_NAMES } from '../../infra/queue/queue.constants';
import { PaginatedResult } from '../../common/dto/pagination.dto';
import { decodeCursor, encodeCursor } from '../../common/utils/cursor';
import { newId } from '../../common/utils/id';
import { QueryNotificationsDto, UpdateNotificationPreferenceDto } from './dto/notification.dto';

export type DispatchInput = {
  userId: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  deepLink?: string;
  /** Security notifications ignore quiet hours — a stolen session cannot wait. */
  bypassQuietHours?: boolean;
  highPriority?: boolean;
};

const DEFAULT_CATEGORIES: NotificationCategory[] = [
  'SECURITY',
  'SHARING',
  'SYNC',
  'BACKUP',
  'SUBSCRIPTION',
  'PRODUCT',
];

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.NOTIFICATIONS) private readonly queue: Queue,
  ) {}

  /**
   * Persists the in-app notification immediately and queues push delivery.
   * Persisting first means the inbox is correct even if push fails.
   */
  async dispatch(input: DispatchInput): Promise<void> {
    const preference = await this.prisma.notificationPreference.findUnique({
      where: { userId_category: { userId: input.userId, category: input.category } },
    });

    const inAppEnabled = preference?.inAppEnabled ?? true;
    const pushEnabled = preference?.pushEnabled ?? true;

    if (!inAppEnabled && !pushEnabled) return;

    const notification = await this.prisma.notification.create({
      data: {
        id: newId(),
        userId: input.userId,
        category: input.category,
        type: input.type,
        title: input.title.slice(0, 140),
        body: input.body.slice(0, 500),
        data: (input.data ?? {}) as Prisma.InputJsonValue,
        deepLink: input.deepLink ?? null,
      },
    });

    if (!pushEnabled) return;

    const quiet =
      !input.bypassQuietHours &&
      input.category !== NotificationCategory.SECURITY &&
      this.isWithinQuietHours(preference);

    await this.queue.add(
      JOB_NAMES.SEND_PUSH,
      { notificationId: notification.id, highPriority: input.highPriority ?? false },
      quiet ? { delay: this.msUntilQuietHoursEnd(preference) } : {},
    );
  }

  /** Fans out one notification to several users (e.g. a shared workspace change). */
  async dispatchMany(userIds: string[], input: Omit<DispatchInput, 'userId'>): Promise<void> {
    await Promise.all(userIds.map((userId) => this.dispatch({ ...input, userId })));
  }

  async list(userId: string, query: QueryNotificationsDto) {
    const cursor = decodeCursor(query.cursor);

    const rows = await this.prisma.notification.findMany({
      where: {
        userId,
        ...(query.category ? { category: query.category } : {}),
        ...(query.unreadOnly ? { readAt: null } : {}),
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.at) } },
                { createdAt: new Date(cursor.at), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    });

    return PaginatedResult.from(rows, query.limit, (row) =>
      encodeCursor({ at: row.createdAt.toISOString(), id: row.id }),
    );
  }

  async unreadCount(userId: string): Promise<{ count: number }> {
    const count = await this.prisma.notification.count({ where: { userId, readAt: null } });
    return { count };
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  async getPreferences(userId: string) {
    const existing = await this.prisma.notificationPreference.findMany({ where: { userId } });
    const byCategory = new Map(existing.map((preference) => [preference.category, preference]));

    // Categories the user has never touched default to on — surfaced explicitly so
    // the client never has to guess what an absent row means.
    return DEFAULT_CATEGORIES.map(
      (category) =>
        byCategory.get(category) ?? {
          category,
          pushEnabled: true,
          inAppEnabled: true,
          emailEnabled: false,
          quietFromMinute: null,
          quietToMinute: null,
          timezone: 'UTC',
        },
    );
  }

  async updatePreferences(userId: string, updates: UpdateNotificationPreferenceDto[]) {
    await this.prisma.$transaction(
      updates.map((update) =>
        this.prisma.notificationPreference.upsert({
          where: { userId_category: { userId, category: update.category } },
          create: {
            id: newId(),
            userId,
            category: update.category,
            pushEnabled: update.pushEnabled ?? true,
            inAppEnabled: update.inAppEnabled ?? true,
            emailEnabled: update.emailEnabled ?? false,
            quietFromMinute: update.quietFromMinute ?? null,
            quietToMinute: update.quietToMinute ?? null,
            timezone: update.timezone ?? 'UTC',
          },
          update: {
            ...(update.pushEnabled !== undefined ? { pushEnabled: update.pushEnabled } : {}),
            ...(update.inAppEnabled !== undefined ? { inAppEnabled: update.inAppEnabled } : {}),
            ...(update.emailEnabled !== undefined ? { emailEnabled: update.emailEnabled } : {}),
            ...(update.quietFromMinute !== undefined
              ? { quietFromMinute: update.quietFromMinute }
              : {}),
            ...(update.quietToMinute !== undefined ? { quietToMinute: update.quietToMinute } : {}),
            ...(update.timezone !== undefined ? { timezone: update.timezone } : {}),
          },
        }),
      ),
    );

    return this.getPreferences(userId);
  }

  // ---- quiet hours ---------------------------------------------------------

  private currentMinuteInZone(timezone: string): number {
    try {
      const formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const [hour, minute] = formatter.format(new Date()).split(':').map(Number);
      return hour * 60 + minute;
    } catch {
      const now = new Date();
      return now.getUTCHours() * 60 + now.getUTCMinutes();
    }
  }

  private isWithinQuietHours(
    preference: { quietFromMinute: number | null; quietToMinute: number | null; timezone: string } | null,
  ): boolean {
    if (!preference?.quietFromMinute && preference?.quietFromMinute !== 0) return false;
    if (preference.quietToMinute === null) return false;

    const now = this.currentMinuteInZone(preference.timezone);
    const { quietFromMinute: from, quietToMinute: to } = preference;

    // A window like 22:00 → 07:00 wraps past midnight.
    return from <= to ? now >= from && now < to : now >= from || now < to;
  }

  private msUntilQuietHoursEnd(
    preference: { quietToMinute: number | null; timezone: string } | null,
  ): number {
    if (!preference || preference.quietToMinute === null) return 0;
    const now = this.currentMinuteInZone(preference.timezone);
    const minutes =
      preference.quietToMinute > now
        ? preference.quietToMinute - now
        : 1440 - now + preference.quietToMinute;
    return minutes * 60_000;
  }
}
