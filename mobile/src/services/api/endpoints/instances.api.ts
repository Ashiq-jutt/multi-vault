import { api } from '../client';
import type { AppInstance, DeletionDisclosure, InstanceSettings, Paginated } from '@/types/domain';

export type InstanceQuery = {
  spaceId?: string;
  serviceId?: string;
  favorite?: boolean;
  archived?: boolean;
  includeHidden?: boolean;
  q?: string;
  sort?: 'recent' | 'name' | 'created' | 'manual';
  limit?: number;
  cursor?: string;
};

export type CreateInstanceInput = {
  serviceId?: string;
  customUrl?: string;
  label: string;
  accountLabel?: string;
  iconKey?: string;
  accentColor?: string;
  spaceId?: string;
  isFavorite?: boolean;
  isPrivate?: boolean;
  requiresBiometric?: boolean;
  settings?: Partial<InstanceSettings>;
};

export const instancesApi = {
  list: (query: InstanceQuery = {}) =>
    api.get<Paginated<AppInstance>>('/instances', query as Record<string, string | number | boolean | undefined>),

  get: (id: string) => api.get<AppInstance>(`/instances/${id}`),

  recent: (limit = 8) => api.get<AppInstance[]>('/instances/recent', { limit }),

  favorites: () => api.get<AppInstance[]>('/instances/favorites'),

  create: (input: CreateInstanceInput, idempotencyKey?: string) =>
    api.post<AppInstance>('/instances', input, { idempotencyKey }),

  update: (id: string, patch: Partial<AppInstance>) =>
    api.patch<AppInstance>(`/instances/${id}`, patch),

  updateSettings: (id: string, patch: Partial<InstanceSettings>) =>
    api.patch<InstanceSettings>(`/instances/${id}/settings`, patch),

  duplicate: (id: string, label: string, spaceId?: string) =>
    api.post<AppInstance & { notice: string }>(`/instances/${id}/duplicate`, { label, spaceId }),

  archive: (id: string) => api.post<AppInstance>(`/instances/${id}/archive`),
  unarchive: (id: string) => api.post<AppInstance>(`/instances/${id}/unarchive`),

  remove: (id: string) =>
    api.delete<{ deleted: boolean; partitionKey: string; dataRemoved: DeletionDisclosure }>(
      `/instances/${id}`,
    ),

  clearSessionBackup: (id: string) =>
    api.post<{ clearedServerBackup: boolean; partitionKey: string; note: string }>(
      `/instances/${id}/clear-session`,
    ),

  /** Batched so a burst of fast switches costs one request, and works offline. */
  recordLaunches: (instanceIds: string[]) =>
    api.post<{ recorded: number }>('/instances/launches', { instanceIds }),

  reorder: (orderedIds: string[]) =>
    api.post<{ reordered: number }>('/instances/reorder', { orderedIds }),
};
