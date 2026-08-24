import React, { useEffect, useMemo } from 'react';
import { QueryClient, QueryCache, MutationCache } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { mmkvPersistAdapter } from '@/services/storage/mmkv';
import { ApiError } from '@/services/api/errors';
import { connectivity } from '@/services/device/connectivity';
import { useOutboxStore } from '@/stores/outbox.store';

/**
 * Server-state layer.
 *
 * The cache is persisted to MMKV so the dashboard paints instantly on cold start
 * — an app whose whole purpose is fast account switching cannot open on a spinner.
 */
function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 24 * 60 * 60 * 1000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry: (failureCount, error) => {
          // Never retry a deliberate rejection — a plan limit or a 403 will not
          // resolve itself, and retrying only delays the message to the user.
          if (error instanceof ApiError && !error.isRetryable) return false;
          return failureCount < 3;
        },
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 15_000),
      },
      mutations: {
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.isOffline) return false;
          return failureCount < 2;
        },
      },
    },
    queryCache: new QueryCache({
      onError: (error) => {
        if (error instanceof ApiError && error.isOffline) connectivity.reportFailure();
      },
    }),
    mutationCache: new MutationCache({
      onSuccess: () => connectivity.reportSuccess(),
      onError: (error) => {
        if (error instanceof ApiError && error.isOffline) connectivity.reportFailure();
      },
    }),
  });
}

export const queryClient = createQueryClient();

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const persister = useMemo(
    () =>
      createAsyncStoragePersister({
        storage: mmkvPersistAdapter,
        key: 'multivault.query-cache',
        throttleTime: 2000,
      }),
    [],
  );

  useEffect(() => {
    connectivity.start();
    const unsubscribe = connectivity.subscribe(() => {
      if (connectivity.isOnline()) {
        void useOutboxStore.getState().flush();
        void queryClient.invalidateQueries();
      }
    });
    return () => {
      unsubscribe();
      connectivity.stop();
    };
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 24 * 60 * 60 * 1000,
        // Auth responses are never persisted: a cached /auth/me would let a
        // signed-out app render a stale identity.
        dehydrateOptions: {
          shouldDehydrateQuery: (query) => {
            const key = String(query.queryKey[0] ?? '');
            return !['auth', 'session', 'security-score'].includes(key);
          },
        },
      }}>
      {children}
    </PersistQueryClientProvider>
  );
}
