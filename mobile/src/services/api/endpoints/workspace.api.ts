import { api } from '../client';
import type {
  ActivityEvent,
  Backup,
  Device,
  NotificationItem,
  Paginated,
  PlanLimits,
  SearchResults,
  SecurityScore,
  Service,
  SessionRecord,
  Share,
  Space,
  User,
  UserPreferences,
} from '@/types/domain';

export const servicesApi = {
  list: (platform?: 'IOS' | 'ANDROID') =>
    api.get<{ services: Service[]; categories: string[] }>('/services', { platform }),
  get: (slug: string) => api.get<Service>(`/services/${slug}`),
};

export const spacesApi = {
  list: () => api.get<Space[]>('/spaces'),
  create: (input: { name: string; iconKey?: string; color?: string }) =>
    api.post<Space>('/spaces', input),
  update: (id: string, patch: Partial<Space>) => api.patch<Space>(`/spaces/${id}`, patch),
  remove: (id: string, reassignTo?: string) =>
    api.delete<{ deleted: boolean; movedInstances: number; movedTo: string }>(
      `/spaces/${id}`,
      undefined,
      { query: { reassignTo } },
    ),
  reorder: (orderedIds: string[]) => api.post<Space[]>('/spaces/reorder', { orderedIds }),
};

export const searchApi = {
  query: (q: string, types: string[] = [], limit = 10) =>
    api.get<SearchResults>('/search', { q, types: types.join(','), limit }),
};

export const devicesApi = {
  list: () => api.get<Device[]>('/devices'),
  update: (id: string, patch: { name?: string; trusted?: boolean }) =>
    api.patch<Device>(`/devices/${id}`, patch),
  revoke: (id: string) =>
    api.post<{ revokedSessions: number; wasCurrentDevice: boolean }>(`/devices/${id}/revoke`),
  revokeOthers: () =>
    api.post<{ revokedDevices: number; revokedSessions: number }>('/devices/revoke-others'),
  registerPushToken: (token: string, provider: 'fcm' | 'apns') =>
    api.post<{ ok: boolean }>('/devices/push-token', { token, provider }),
};

export const sessionsApi = {
  list: () => api.get<SessionRecord[]>('/sessions'),
  recent: (limit = 20) => api.get<SessionRecord[]>('/sessions/recent', { limit }),
  revoke: (id: string) => api.post<{ alreadyRevoked: boolean }>(`/sessions/${id}/revoke`),
};

export const activityApi = {
  list: (query: Record<string, string | number | undefined> = {}) =>
    api.get<Paginated<ActivityEvent>>('/activity', query),
  summary: (days = 30) =>
    api.get<{
      days: number;
      total: number;
      byCategory: Record<string, number>;
      bySeverity: Record<string, number>;
    }>('/activity/summary', { days }),
};

export const notificationsApi = {
  list: (query: { category?: string; unreadOnly?: boolean; cursor?: string; limit?: number } = {}) =>
    api.get<Paginated<NotificationItem>>('/notifications', query),
  unreadCount: () => api.get<{ count: number }>('/notifications/unread-count'),
  markRead: (id: string) => api.post<{ ok: boolean }>(`/notifications/${id}/read`),
  markAllRead: () => api.post<{ updated: number }>('/notifications/read-all'),
  getPreferences: () => api.get<unknown[]>('/notifications/preferences'),
  updatePreferences: (preferences: unknown[]) =>
    api.patch<unknown[]>('/notifications/preferences', { preferences }),
};

export const usersApi = {
  me: () => api.get<User>('/users/me'),
  updateProfile: (patch: { displayName?: string; avatarKey?: string; locale?: string }) =>
    api.patch<User>('/users/me', patch),
  getPreferences: () => api.get<UserPreferences>('/users/me/preferences'),
  updatePreferences: (patch: Partial<UserPreferences>) =>
    api.patch<UserPreferences>('/users/me/preferences', patch),
  securityScore: () => api.get<SecurityScore>('/users/me/security-score'),
  exportData: () => api.post<Record<string, unknown>>('/users/me/export'),
  requestDeletion: (password: string, mfaCode?: string) =>
    api.delete<{
      scheduledFor: string;
      graceDays: number;
      whatHappens: Record<string, string>;
    }>('/users/me', { password, mfaCode }),
  cancelDeletion: () => api.post<{ cancelled: boolean }>('/users/me/cancel-deletion'),
};

export const sharingApi = {
  create: (input: {
    instanceId: string;
    recipientEmail?: string;
    permission: 'VIEW' | 'USE' | 'MANAGE';
    expiresInHours: number;
    maxUses?: number;
    message?: string;
  }) =>
    api.post<{ share: Share; inviteToken: string; expiresAt: string; notice: string }>(
      '/shares',
      input,
    ),
  listSent: () => api.get<Share[]>('/shares/sent'),
  listReceived: () => api.get<Share[]>('/shares/received'),
  redeem: (inviteToken: string) => api.post<Record<string, unknown>>('/shares/redeem', { inviteToken }),
  revoke: (id: string) => api.post<{ revoked: boolean }>(`/shares/${id}/revoke`),
  accessLog: (id: string) => api.get<unknown[]>(`/shares/${id}/access-log`),
};

export const backupsApi = {
  list: () =>
    api.get<{ backups: Backup[]; lastSuccessfulAt: string | null; totalBytes: number }>('/backups'),
  settings: () => api.get<Record<string, unknown>>('/backups/settings'),
  create: (payload: string, checksum: string, itemCounts: Record<string, number>) =>
    api.post<Backup>('/backups', { payload, checksum, itemCounts }),
  restore: (id: string, strategy: 'merge' | 'replace') =>
    api.post<{ payload: string; checksum: string; notice: string }>(`/backups/${id}/restore`, {
      strategy,
    }),
  remove: (id: string) => api.delete<{ deleted: boolean }>(`/backups/${id}`),
};

export const subscriptionsApi = {
  me: () =>
    api.get<{
      plan: string;
      status: string;
      limits: PlanLimits;
      usage: Record<string, number>;
      currentPeriodEnd: string | null;
    }>('/subscriptions/me'),
  plans: () => api.get<{ plans: PlanLimits[] }>('/subscriptions/plans'),
  verifyApple: (receipt: string) => api.post('/subscriptions/verify/apple', { receipt }),
  verifyGoogle: (purchaseToken: string, productId: string) =>
    api.post('/subscriptions/verify/google', { purchaseToken, productId }),
};

export const syncApi = {
  pull: (since?: string) => api.get<Record<string, unknown>>('/sync/pull', { since }),
  push: (mutations: unknown[]) =>
    api.post<{ applied: number; conflicts: unknown[]; cursor: string }>('/sync/push', { mutations }),
  status: () => api.get<Record<string, unknown>>('/sync/status'),
};
