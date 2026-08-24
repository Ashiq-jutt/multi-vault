export const QUEUE_NAMES = {
  NOTIFICATIONS: 'notifications',
  BACKUPS: 'backups',
  RETENTION: 'retention',
  SHARES: 'shares',
  ACTIVITY: 'activity',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const JOB_NAMES = {
  SEND_PUSH: 'send-push',
  FANOUT_NOTIFICATION: 'fanout-notification',
  CREATE_BACKUP: 'create-backup',
  RESTORE_BACKUP: 'restore-backup',
  AUTO_BACKUP_SWEEP: 'auto-backup-sweep',
  REAP_TOMBSTONES: 'reap-tombstones',
  REAP_SESSIONS: 'reap-sessions',
  REAP_IDEMPOTENCY: 'reap-idempotency',
  REAP_TEMP_INSTANCES: 'reap-temp-instances',
  EXPIRE_SHARES: 'expire-shares',
  RECORD_ACTIVITY: 'record-activity',
} as const;

export const DEFAULT_JOB_OPTIONS = {
  attempts: 5,
  backoff: { type: 'exponential' as const, delay: 2000 },
  removeOnComplete: { age: 3600, count: 1000 },
  removeOnFail: { age: 86400 * 7 },
};
