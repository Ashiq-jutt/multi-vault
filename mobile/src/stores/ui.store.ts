import { create } from 'zustand';
import { readJson, storage, StorageKeys, writeJson } from '@/services/storage/mmkv';

export type ViewMode = 'grid' | 'list';
export type SortMode = 'recent' | 'name' | 'created' | 'manual';

type UiState = {
  viewMode: ViewMode;
  sort: SortMode;
  activeSpaceId: string | null;
  showArchived: boolean;
  recentSearches: string[];

  setViewMode: (mode: ViewMode) => void;
  setSort: (sort: SortMode) => void;
  setActiveSpace: (spaceId: string | null) => void;
  setShowArchived: (value: boolean) => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
};

const MAX_RECENT_SEARCHES = 8;

/**
 * Dashboard presentation state. Persisted synchronously to MMKV so the app opens
 * in the same view the user left it in, with no hydration flash.
 */
export const useUiStore = create<UiState>((set, get) => ({
  viewMode: (storage.getString(StorageKeys.VIEW_MODE) as ViewMode) ?? 'grid',
  sort: (storage.getString(StorageKeys.SORT) as SortMode) ?? 'manual',
  activeSpaceId: storage.getString(StorageKeys.ACTIVE_SPACE) ?? null,
  showArchived: false,
  recentSearches: readJson<string[]>(StorageKeys.RECENT_SEARCHES, []),

  setViewMode(mode) {
    storage.set(StorageKeys.VIEW_MODE, mode);
    set({ viewMode: mode });
  },

  setSort(sort) {
    storage.set(StorageKeys.SORT, sort);
    set({ sort });
  },

  setActiveSpace(spaceId) {
    if (spaceId) storage.set(StorageKeys.ACTIVE_SPACE, spaceId);
    else storage.delete(StorageKeys.ACTIVE_SPACE);
    set({ activeSpaceId: spaceId });
  },

  setShowArchived(value) {
    set({ showArchived: value });
  },

  addRecentSearch(query) {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    // Most recent first, de-duplicated case-insensitively.
    const next = [
      trimmed,
      ...get().recentSearches.filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
    ].slice(0, MAX_RECENT_SEARCHES);

    writeJson(StorageKeys.RECENT_SEARCHES, next);
    set({ recentSearches: next });
  },

  clearRecentSearches() {
    writeJson(StorageKeys.RECENT_SEARCHES, []);
    set({ recentSearches: [] });
  },
}));
