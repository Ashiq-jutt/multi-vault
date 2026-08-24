import { MMKV } from 'react-native-mmkv';

/**
 * Fast synchronous key-value storage for non-sensitive state: theme, view mode,
 * cached query data, onboarding flags.
 *
 * SECURITY: nothing secret goes in here. Tokens, PINs, vault keys and session
 * material live in the Keychain/Keystore via services/security/secure-store.ts.
 * MMKV is readable by anything that can read the app sandbox on a compromised
 * device, so treat it as "convenient", never "safe".
 */
export const storage = new MMKV({ id: 'multivault.preferences' });

/** Separate instance so clearing the query cache never touches user preferences. */
export const queryStorage = new MMKV({ id: 'multivault.query-cache' });

export const StorageKeys = {
  THEME: 'theme',
  REDUCE_MOTION: 'reduceMotion',
  HAPTICS: 'haptics',
  VIEW_MODE: 'dashboard.viewMode',
  SORT: 'dashboard.sort',
  ACTIVE_SPACE: 'dashboard.activeSpace',
  ONBOARDING_COMPLETE: 'onboarding.complete',
  RECENT_SEARCHES: 'search.recent',
  LAST_SYNC_CURSOR: 'sync.cursor',
  OUTBOX: 'sync.outbox',
  LAUNCH_QUEUE: 'instances.launchQueue',
  INSTALLATION_ID: 'device.installationId',
  LAST_ACTIVE_AT: 'lock.lastActiveAt',
} as const;

/** AsyncStorage-compatible adapter so TanStack Query can persist into MMKV. */
export const mmkvPersistAdapter = {
  getItem: (key: string) => Promise.resolve(queryStorage.getString(key) ?? null),
  setItem: (key: string, value: string) => {
    queryStorage.set(key, value);
    return Promise.resolve();
  },
  removeItem: (key: string) => {
    queryStorage.delete(key);
    return Promise.resolve();
  },
};

export function readJson<T>(key: string, fallback: T): T {
  const raw = storage.getString(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  storage.set(key, JSON.stringify(value));
}
