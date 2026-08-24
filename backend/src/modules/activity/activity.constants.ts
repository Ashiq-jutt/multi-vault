import { ActivityCategory, ActivitySeverity } from '@prisma/client';

/**
 * The complete, closed set of events MultiVault records about itself.
 *
 * Note what is absent: there is no event type for anything happening *inside* an
 * instance. MultiVault does not observe, log, or report what a user does on a
 * third-party service. Third-party events appear only if that service's official
 * API/webhook provides them, and are labelled with their source.
 */
export const ACTIVITY_TYPES = {
  // AUTH
  LOGIN: 'auth.login',
  LOGIN_FAILED: 'auth.login_failed',
  LOGOUT: 'auth.logout',
  PASSWORD_CHANGED: 'auth.password_changed',
  PASSWORD_RESET: 'auth.password_reset',
  MFA_ENABLED: 'auth.mfa_enabled',
  MFA_DISABLED: 'auth.mfa_disabled',
  RECOVERY_CODE_USED: 'auth.recovery_code_used',
  // DEVICE
  DEVICE_REGISTERED: 'device.registered',
  DEVICE_REVOKED: 'device.revoked',
  DEVICES_REVOKED_ALL: 'device.revoked_all',
  SESSION_REVOKED: 'device.session_revoked',
  // INSTANCE
  INSTANCE_CREATED: 'instance.created',
  INSTANCE_UPDATED: 'instance.updated',
  INSTANCE_DUPLICATED: 'instance.duplicated',
  INSTANCE_LAUNCHED: 'instance.launched',
  INSTANCE_ARCHIVED: 'instance.archived',
  INSTANCE_RESTORED: 'instance.restored',
  INSTANCE_DELETED: 'instance.deleted',
  INSTANCE_SESSION_CLEARED: 'instance.session_cleared',
  // SPACE
  SPACE_CREATED: 'space.created',
  SPACE_UPDATED: 'space.updated',
  SPACE_DELETED: 'space.deleted',
  // SECURITY
  SECURITY_SETTINGS_CHANGED: 'security.settings_changed',
  TOKEN_REUSE_DETECTED: 'security.token_reuse_detected',
  SUSPICIOUS_LOGIN: 'security.suspicious_login',
  VAULT_CONFIGURED: 'security.vault_configured',
  // SYNC
  SYNC_COMPLETED: 'sync.completed',
  SYNC_CONFLICT: 'sync.conflict',
  SYNC_FAILED: 'sync.failed',
  // BACKUP
  BACKUP_CREATED: 'backup.created',
  BACKUP_FAILED: 'backup.failed',
  BACKUP_RESTORED: 'backup.restored',
  BACKUP_DELETED: 'backup.deleted',
  // SHARING
  SHARE_CREATED: 'share.created',
  SHARE_REDEEMED: 'share.redeemed',
  SHARE_REVOKED: 'share.revoked',
  SHARE_EXPIRED: 'share.expired',
  // SUBSCRIPTION
  SUBSCRIPTION_STARTED: 'subscription.started',
  SUBSCRIPTION_RENEWED: 'subscription.renewed',
  SUBSCRIPTION_CANCELED: 'subscription.canceled',
  SUBSCRIPTION_EXPIRED: 'subscription.expired',
} as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[keyof typeof ACTIVITY_TYPES];

export const ACTIVITY_META: Record<
  string,
  { category: ActivityCategory; severity: ActivitySeverity; title: string }
> = {
  [ACTIVITY_TYPES.LOGIN]: { category: 'AUTH', severity: 'INFO', title: 'Signed in' },
  [ACTIVITY_TYPES.LOGIN_FAILED]: { category: 'AUTH', severity: 'WARNING', title: 'Failed sign-in attempt' },
  [ACTIVITY_TYPES.LOGOUT]: { category: 'AUTH', severity: 'INFO', title: 'Signed out' },
  [ACTIVITY_TYPES.PASSWORD_CHANGED]: { category: 'SECURITY', severity: 'WARNING', title: 'Password changed' },
  [ACTIVITY_TYPES.PASSWORD_RESET]: { category: 'SECURITY', severity: 'WARNING', title: 'Password reset' },
  [ACTIVITY_TYPES.MFA_ENABLED]: { category: 'SECURITY', severity: 'INFO', title: 'Two-factor authentication enabled' },
  [ACTIVITY_TYPES.MFA_DISABLED]: { category: 'SECURITY', severity: 'CRITICAL', title: 'Two-factor authentication disabled' },
  [ACTIVITY_TYPES.RECOVERY_CODE_USED]: { category: 'SECURITY', severity: 'WARNING', title: 'Recovery code used' },
  [ACTIVITY_TYPES.DEVICE_REGISTERED]: { category: 'DEVICE', severity: 'WARNING', title: 'New device signed in' },
  [ACTIVITY_TYPES.DEVICE_REVOKED]: { category: 'DEVICE', severity: 'WARNING', title: 'Device signed out' },
  [ACTIVITY_TYPES.DEVICES_REVOKED_ALL]: { category: 'DEVICE', severity: 'WARNING', title: 'All other devices signed out' },
  [ACTIVITY_TYPES.SESSION_REVOKED]: { category: 'DEVICE', severity: 'WARNING', title: 'Session revoked' },
  [ACTIVITY_TYPES.INSTANCE_CREATED]: { category: 'INSTANCE', severity: 'INFO', title: 'Instance created' },
  [ACTIVITY_TYPES.INSTANCE_UPDATED]: { category: 'INSTANCE', severity: 'INFO', title: 'Instance updated' },
  [ACTIVITY_TYPES.INSTANCE_DUPLICATED]: { category: 'INSTANCE', severity: 'INFO', title: 'Instance duplicated' },
  [ACTIVITY_TYPES.INSTANCE_LAUNCHED]: { category: 'INSTANCE', severity: 'INFO', title: 'Instance launched' },
  [ACTIVITY_TYPES.INSTANCE_ARCHIVED]: { category: 'INSTANCE', severity: 'INFO', title: 'Instance archived' },
  [ACTIVITY_TYPES.INSTANCE_RESTORED]: { category: 'INSTANCE', severity: 'INFO', title: 'Instance restored' },
  [ACTIVITY_TYPES.INSTANCE_DELETED]: { category: 'INSTANCE', severity: 'WARNING', title: 'Instance deleted' },
  [ACTIVITY_TYPES.INSTANCE_SESSION_CLEARED]: { category: 'INSTANCE', severity: 'INFO', title: 'Instance session data cleared' },
  [ACTIVITY_TYPES.SPACE_CREATED]: { category: 'SPACE', severity: 'INFO', title: 'Space created' },
  [ACTIVITY_TYPES.SPACE_UPDATED]: { category: 'SPACE', severity: 'INFO', title: 'Space updated' },
  [ACTIVITY_TYPES.SPACE_DELETED]: { category: 'SPACE', severity: 'WARNING', title: 'Space deleted' },
  [ACTIVITY_TYPES.SECURITY_SETTINGS_CHANGED]: { category: 'SECURITY', severity: 'WARNING', title: 'Security settings changed' },
  [ACTIVITY_TYPES.TOKEN_REUSE_DETECTED]: { category: 'SECURITY', severity: 'CRITICAL', title: 'Suspicious session activity blocked' },
  [ACTIVITY_TYPES.SUSPICIOUS_LOGIN]: { category: 'SECURITY', severity: 'CRITICAL', title: 'Unusual sign-in detected' },
  [ACTIVITY_TYPES.VAULT_CONFIGURED]: { category: 'SECURITY', severity: 'INFO', title: 'Encrypted vault configured' },
  [ACTIVITY_TYPES.SYNC_COMPLETED]: { category: 'SYNC', severity: 'INFO', title: 'Sync completed' },
  [ACTIVITY_TYPES.SYNC_CONFLICT]: { category: 'SYNC', severity: 'WARNING', title: 'Sync conflict resolved' },
  [ACTIVITY_TYPES.SYNC_FAILED]: { category: 'SYNC', severity: 'WARNING', title: 'Sync failed' },
  [ACTIVITY_TYPES.BACKUP_CREATED]: { category: 'BACKUP', severity: 'INFO', title: 'Backup created' },
  [ACTIVITY_TYPES.BACKUP_FAILED]: { category: 'BACKUP', severity: 'WARNING', title: 'Backup failed' },
  [ACTIVITY_TYPES.BACKUP_RESTORED]: { category: 'BACKUP', severity: 'WARNING', title: 'Backup restored' },
  [ACTIVITY_TYPES.BACKUP_DELETED]: { category: 'BACKUP', severity: 'INFO', title: 'Backup deleted' },
  [ACTIVITY_TYPES.SHARE_CREATED]: { category: 'SHARING', severity: 'INFO', title: 'Instance shared' },
  [ACTIVITY_TYPES.SHARE_REDEEMED]: { category: 'SHARING', severity: 'INFO', title: 'Share accepted' },
  [ACTIVITY_TYPES.SHARE_REVOKED]: { category: 'SHARING', severity: 'WARNING', title: 'Share revoked' },
  [ACTIVITY_TYPES.SHARE_EXPIRED]: { category: 'SHARING', severity: 'INFO', title: 'Share expired' },
  [ACTIVITY_TYPES.SUBSCRIPTION_STARTED]: { category: 'SUBSCRIPTION', severity: 'INFO', title: 'Subscription started' },
  [ACTIVITY_TYPES.SUBSCRIPTION_RENEWED]: { category: 'SUBSCRIPTION', severity: 'INFO', title: 'Subscription renewed' },
  [ACTIVITY_TYPES.SUBSCRIPTION_CANCELED]: { category: 'SUBSCRIPTION', severity: 'WARNING', title: 'Subscription canceled' },
  [ACTIVITY_TYPES.SUBSCRIPTION_EXPIRED]: { category: 'SUBSCRIPTION', severity: 'WARNING', title: 'Subscription expired' },
};
