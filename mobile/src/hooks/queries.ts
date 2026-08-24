import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { instancesApi, type CreateInstanceInput, type InstanceQuery } from '@/services/api/endpoints/instances.api';
import {
  activityApi,
  backupsApi,
  devicesApi,
  notificationsApi,
  searchApi,
  servicesApi,
  sessionsApi,
  sharingApi,
  spacesApi,
  subscriptionsApi,
  usersApi,
} from '@/services/api/endpoints/workspace.api';
import { deviceInfo } from '@/services/device/device-info';
import { useOutboxStore } from '@/stores/outbox.store';
import { connectivity } from '@/services/device/connectivity';
import type { AppInstance, Paginated, Space } from '@/types/domain';

/** Single source of query keys, so invalidation never misses a cache. */
export const queryKeys = {
  services: ['services'] as const,
  spaces: ['spaces'] as const,
  instances: (query?: InstanceQuery) => ['instances', query ?? {}] as const,
  instance: (id: string) => ['instance', id] as const,
  recentInstances: ['instances', 'recent'] as const,
  favoriteInstances: ['instances', 'favorites'] as const,
  search: (q: string) => ['search', q] as const,
  devices: ['devices'] as const,
  sessions: ['sessions'] as const,
  activity: (filters: Record<string, unknown>) => ['activity', filters] as const,
  activitySummary: ['activity', 'summary'] as const,
  notifications: ['notifications'] as const,
  unreadCount: ['notifications', 'unread'] as const,
  securityScore: ['security-score'] as const,
  preferences: ['preferences'] as const,
  subscription: ['subscription'] as const,
  sharesSent: ['shares', 'sent'] as const,
  sharesReceived: ['shares', 'received'] as const,
  backups: ['backups'] as const,
};

// ---- catalog ---------------------------------------------------------------

export function useServices() {
  return useQuery({
    queryKey: queryKeys.services,
    queryFn: async () => {
      const registration = await deviceInfo.getRegistration();
      return servicesApi.list(registration.platform);
    },
    // The catalog changes rarely and every create-instance flow needs it.
    staleTime: 60 * 60 * 1000,
  });
}

// ---- spaces ----------------------------------------------------------------

export function useSpaces() {
  return useQuery({ queryKey: queryKeys.spaces, queryFn: spacesApi.list });
}

export function useCreateSpace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: spacesApi.create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.spaces }),
  });
}

export function useUpdateSpace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Space> }) =>
      spacesApi.update(id, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.spaces }),
  });
}

export function useDeleteSpace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reassignTo }: { id: string; reassignTo?: string }) =>
      spacesApi.remove(id, reassignTo),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.spaces });
      void queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

// ---- instances -------------------------------------------------------------

export function useInstances(query: InstanceQuery = {}) {
  return useQuery({
    queryKey: queryKeys.instances(query),
    queryFn: () => instancesApi.list(query),
  });
}

export function useInstance(id: string) {
  return useQuery({
    queryKey: queryKeys.instance(id),
    queryFn: () => instancesApi.get(id),
    enabled: Boolean(id),
  });
}

export function useRecentInstances(limit = 8) {
  return useQuery({
    queryKey: queryKeys.recentInstances,
    queryFn: () => instancesApi.recent(limit),
  });
}

export function useFavoriteInstances() {
  return useQuery({
    queryKey: queryKeys.favoriteInstances,
    queryFn: instancesApi.favorites,
  });
}

export function useCreateInstance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInstanceInput) => instancesApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['instances'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.spaces });
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscription });
    },
  });
}

/**
 * Optimistic update: the card must respond to a favourite tap instantly, so the
 * cache is patched first and rolled back only if the server disagrees.
 */
export function useUpdateInstance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<AppInstance> }) =>
      instancesApi.update(id, patch),

    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: ['instances'] });
      const previous = queryClient.getQueriesData<Paginated<AppInstance>>({ queryKey: ['instances'] });

      queryClient.setQueriesData<Paginated<AppInstance>>({ queryKey: ['instances'] }, (old) => {
        if (!old?.items) return old;
        return {
          ...old,
          items: old.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        };
      });

      return { previous };
    },

    onError: (_error, _variables, context) => {
      context?.previous?.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useDeleteInstance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => instancesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['instances'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.spaces });
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscription });
    },
  });
}

export function useDuplicateInstance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, label, spaceId }: { id: string; label: string; spaceId?: string }) =>
      instancesApi.duplicate(id, label, spaceId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['instances'] }),
  });
}

export function useArchiveInstance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      archived ? instancesApi.archive(id) : instancesApi.unarchive(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['instances'] }),
  });
}

/**
 * Records a launch. Queues offline instead of failing, because opening an
 * instance is the one thing that must always work without a network.
 */
export function useRecordLaunch() {
  const queryClient = useQueryClient();
  const enqueue = useOutboxStore((state) => state.enqueue);

  return (instanceId: string) => {
    if (connectivity.isOnline()) {
      void instancesApi
        .recordLaunches([instanceId])
        .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.recentInstances }))
        .catch(() => enqueue({ kind: 'launch', instanceId, at: Date.now() }));
    } else {
      enqueue({ kind: 'launch', instanceId, at: Date.now() });
    }
  };
}

// ---- search ----------------------------------------------------------------

export function useSearch(query: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.search(query),
    queryFn: () => searchApi.query(query),
    enabled: enabled && query.trim().length >= 1,
    staleTime: 10_000,
  });
}

// ---- account ---------------------------------------------------------------

export function useDevices() {
  return useQuery({ queryKey: queryKeys.devices, queryFn: devicesApi.list });
}

export function useRevokeDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => devicesApi.revoke(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices });
      void queryClient.invalidateQueries({ queryKey: queryKeys.securityScore });
    },
  });
}

export function useSessions() {
  return useQuery({ queryKey: queryKeys.sessions, queryFn: sessionsApi.list });
}

export function useSecurityScore() {
  return useQuery({ queryKey: queryKeys.securityScore, queryFn: usersApi.securityScore });
}

export function usePreferences() {
  return useQuery({ queryKey: queryKeys.preferences, queryFn: usersApi.getPreferences });
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: usersApi.updatePreferences,
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.preferences, data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.securityScore });
    },
  });
}

export function useSubscription() {
  return useQuery({ queryKey: queryKeys.subscription, queryFn: subscriptionsApi.me });
}

export function useActivity(filters: Record<string, string | number | undefined> = {}) {
  return useQuery({
    queryKey: queryKeys.activity(filters),
    queryFn: () => activityApi.list(filters),
  });
}

export function useActivitySummary(days = 30) {
  return useQuery({
    queryKey: queryKeys.activitySummary,
    queryFn: () => activityApi.summary(days),
  });
}

export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: queryKeys.unreadCount,
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 60_000,
  });
}

export function useSharesSent() {
  return useQuery({ queryKey: queryKeys.sharesSent, queryFn: sharingApi.listSent });
}

export function useSharesReceived() {
  return useQuery({ queryKey: queryKeys.sharesReceived, queryFn: sharingApi.listReceived });
}

export function useBackups() {
  return useQuery({ queryKey: queryKeys.backups, queryFn: backupsApi.list });
}
