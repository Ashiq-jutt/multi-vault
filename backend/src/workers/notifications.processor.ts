import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../infra/prisma/prisma.service';
import { JOB_NAMES, QUEUE_NAMES } from '../infra/queue/queue.constants';
import { PushService } from '../modules/notifications/push.service';

type SendPushJob = { notificationId: string; highPriority: boolean };

@Processor(QUEUE_NAMES.NOTIFICATIONS, { concurrency: 10 })
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {
    super();
  }

  async process(job: Job<SendPushJob>) {
    if (job.name !== JOB_NAMES.SEND_PUSH) return;

    const notification = await this.prisma.notification.findUnique({
      where: { id: job.data.notificationId },
      select: { id: true, userId: true, title: true, body: true, type: true, deepLink: true },
    });
    if (!notification) return;

    const devices = await this.prisma.device.findMany({
      where: { userId: notification.userId, revokedAt: null, pushToken: { not: null } },
      select: { id: true, pushToken: true },
    });

    const tokens = devices
      .map((device) => device.pushToken)
      .filter((token): token is string => Boolean(token));

    if (tokens.length === 0) return;

    const result = await this.push.send({
      tokens,
      title: notification.title,
      body: notification.body,
      data: {
        notificationId: notification.id,
        type: notification.type,
        ...(notification.deepLink ? { deepLink: notification.deepLink } : {}),
      },
      highPriority: job.data.highPriority,
    });

    // Purge tokens the provider rejected so we stop paying to deliver into a void.
    if (result.invalidTokens.length > 0) {
      await this.prisma.device.updateMany({
        where: { pushToken: { in: result.invalidTokens } },
        data: { pushToken: null },
      });
      this.logger.log(`Cleared ${result.invalidTokens.length} stale push token(s)`);
    }

    await this.prisma.notification.update({
      where: { id: notification.id },
      data: {
        pushSentAt: result.sent > 0 ? new Date() : null,
        deliveredAt: result.sent > 0 ? new Date() : null,
        pushError: result.sent === 0 && result.failed > 0 ? 'delivery_failed' : null,
      },
    });
  }
}
