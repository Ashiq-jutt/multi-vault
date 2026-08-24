import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '../infra/queue/queue.constants';
import { BackupsProcessor } from './backups.processor';
import { NotificationsProcessor } from './notifications.processor';
import { RetentionProcessor } from './retention.processor';
import { SchedulerService } from './scheduler.service';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: QUEUE_NAMES.NOTIFICATIONS },
      { name: QUEUE_NAMES.BACKUPS },
      { name: QUEUE_NAMES.RETENTION },
      { name: QUEUE_NAMES.SHARES },
      { name: QUEUE_NAMES.ACTIVITY },
    ),
  ],
  providers: [NotificationsProcessor, RetentionProcessor, BackupsProcessor, SchedulerService],
})
export class WorkersModule {}
