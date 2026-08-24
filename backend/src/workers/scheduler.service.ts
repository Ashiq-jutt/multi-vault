import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '../infra/queue/queue.constants';

/**
 * Registers repeatable jobs on boot.
 *
 * BullMQ deduplicates repeatable jobs by key, so every API task can safely run
 * this — no leader election needed, and no duplicate sweeps when scaling out.
 */
@Injectable()
export class SchedulerService implements OnModuleInit {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    @InjectQueue(QUEUE_NAMES.RETENTION) private readonly retention: Queue,
    @InjectQueue(QUEUE_NAMES.BACKUPS) private readonly backups: Queue,
  ) {}

  async onModuleInit() {
    const schedules: Array<[Queue, string, string]> = [
      [this.retention, JOB_NAMES.REAP_TOMBSTONES, '0 3 * * *'], // 03:00 daily
      [this.retention, JOB_NAMES.REAP_SESSIONS, '15 3 * * *'],
      [this.retention, JOB_NAMES.REAP_IDEMPOTENCY, '30 * * * *'], // hourly
      [this.retention, JOB_NAMES.REAP_TEMP_INSTANCES, '*/15 * * * *'],
      [this.retention, JOB_NAMES.EXPIRE_SHARES, '*/10 * * * *'],
      [this.backups, JOB_NAMES.AUTO_BACKUP_SWEEP, '0 4 * * *'],
    ];

    for (const [queue, jobName, pattern] of schedules) {
      await queue.add(
        jobName,
        {},
        {
          repeat: { pattern, key: jobName },
          jobId: `repeat:${jobName}`,
          removeOnComplete: { count: 20 },
          removeOnFail: { count: 50 },
        },
      );
    }

    this.logger.log(`Registered ${schedules.length} repeatable job(s)`);
  }
}
