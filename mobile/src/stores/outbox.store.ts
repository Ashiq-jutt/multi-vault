import { create } from 'zustand';
import { readJson, StorageKeys, writeJson } from '@/services/storage/mmkv';
import { instancesApi } from '@/services/api/endpoints/instances.api';
import { connectivity } from '@/services/device/connectivity';

export type OutboxItem =
  | { kind: 'launch'; instanceId: string; at: number }
  | { kind: 'favorite'; instanceId: string; value: boolean; at: number }
  | { kind: 'reorder'; orderedIds: string[]; at: number };

type OutboxState = {
  items: OutboxItem[];
  flushing: boolean;

  enqueue: (item: OutboxItem) => void;
  flush: () => Promise<void>;
  clear: () => void;
  pendingCount: () => number;
};

/**
 * Offline mutation queue.
 *
 * Launching an instance must work with no connectivity — it is the app's core
 * job — so launches and lightweight edits queue here and replay on reconnect.
 * Items are collapsed before sending so a hundred offline switches become one
 * batched request rather than a hundred.
 */
export const useOutboxStore = create<OutboxState>((set, get) => ({
  items: readJson<OutboxItem[]>(StorageKeys.OUTBOX, []),
  flushing: false,

  enqueue(item) {
    const items = [...get().items, item];
    writeJson(StorageKeys.OUTBOX, items);
    set({ items });

    // Opportunistic flush; failures simply leave the item queued.
    if (connectivity.isOnline()) void get().flush();
  },

  async flush() {
    if (get().flushing || get().items.length === 0) return;
    set({ flushing: true });

    const pending = get().items;

    try {
      const launchIds = [
        ...new Set(
          pending.filter((item): item is Extract<OutboxItem, { kind: 'launch' }> => item.kind === 'launch')
            .map((item) => item.instanceId),
        ),
      ];
      if (launchIds.length) await instancesApi.recordLaunches(launchIds);

      // Only the last favourite value per instance matters.
      const favorites = new Map<string, boolean>();
      pending.forEach((item) => {
        if (item.kind === 'favorite') favorites.set(item.instanceId, item.value);
      });
      for (const [instanceId, value] of favorites) {
        await instancesApi.update(instanceId, { isFavorite: value });
      }

      // Likewise, only the final ordering is meaningful.
      const lastReorder = [...pending]
        .reverse()
        .find((item): item is Extract<OutboxItem, { kind: 'reorder' }> => item.kind === 'reorder');
      if (lastReorder) await instancesApi.reorder(lastReorder.orderedIds);

      writeJson(StorageKeys.OUTBOX, []);
      set({ items: [], flushing: false });
    } catch {
      // Keep everything queued and retry on the next reconnect rather than
      // dropping the user's actions.
      set({ flushing: false });
    }
  },

  clear() {
    writeJson(StorageKeys.OUTBOX, []);
    set({ items: [] });
  },

  pendingCount() {
    return get().items.length;
  },
}));

/** Flushes the outbox whenever connectivity is restored. */
export function registerOutboxFlushOnReconnect() {
  return connectivity.subscribe(() => {
    if (connectivity.isOnline()) void useOutboxStore.getState().flush();
  });
}
