import { NativeModules, Platform } from 'react-native';
import type { AppInstance } from '@/types/domain';

/**
 * Bridge to the native per-instance storage isolation.
 *
 * Android: each instance runs in a WebView process with its own data directory
 *          suffix (`WebView.setDataDirectorySuffix`, API 28+), so cookies,
 *          localStorage, IndexedDB, Service Workers and HTTP cache land in
 *          physically separate directories inside the app's own sandbox.
 * iOS:     each instance gets its own `WKWebsiteDataStore`, and its cookies are
 *          persisted into the app's Keychain-protected vault on suspend.
 *
 * Neither path touches another app's data, requires root, or works around the OS
 * sandbox. See docs/02-platform-capabilities.md.
 */
type InstanceIsolationNativeModule = {
  prepare(partitionKey: string): Promise<boolean>;
  clear(partitionKey: string): Promise<boolean>;
  clearAll(): Promise<number>;
  getStorageSize(partitionKey: string): Promise<number>;
  isSupported(): Promise<boolean>;
};

const native = NativeModules.InstanceIsolation as InstanceIsolationNativeModule | undefined;

export const partitions = {
  /**
   * True when the OS can genuinely isolate storage on this device. When false the
   * UI must say so rather than implying isolation it cannot deliver.
   */
  async isSupported(): Promise<boolean> {
    if (!native) return false;
    try {
      return await native.isSupported();
    } catch {
      return false;
    }
  },

  /** Readies a partition before its WebView mounts. Safe to call repeatedly. */
  async prepare(partitionKey: string): Promise<boolean> {
    if (!native) return false;
    try {
      return await native.prepare(partitionKey);
    } catch {
      return false;
    }
  },

  /**
   * Wipes everything MultiVault stored for this instance on THIS device.
   *
   * It cannot end the session the third-party service holds server-side — the UI
   * says exactly that instead of implying a complete erasure.
   */
  async clear(partitionKey: string): Promise<boolean> {
    if (!native) return false;
    try {
      return await native.clear(partitionKey);
    } catch {
      return false;
    }
  },

  async clearAll(): Promise<number> {
    if (!native) return 0;
    try {
      return await native.clearAll();
    } catch {
      return 0;
    }
  },

  async getStorageSize(partitionKey: string): Promise<number> {
    if (!native) return 0;
    try {
      return await native.getStorageSize(partitionKey);
    } catch {
      return 0;
    }
  },
};

/** The URL an instance opens: its custom address, or its service's base URL. */
export function resolveInstanceUrl(instance: AppInstance): string | null {
  return instance.customUrl ?? instance.service?.baseUrl ?? null;
}

/**
 * Whether this instance can be opened in an isolated container at all, or must
 * hand off to the installed app. Mirrors the server's `isolationStrategy`.
 */
export function resolveLaunchMode(instance: AppInstance): 'webview' | 'handoff' | 'unavailable' {
  const service = instance.service;
  if (!service) return instance.customUrl ? 'webview' : 'unavailable';
  if (service.isolationStrategy === 'NATIVE_HANDOFF' && service.isolationLevel === 'HANDOFF_ONLY') {
    return 'handoff';
  }
  return service.baseUrl ? 'webview' : 'handoff';
}

/** The deep link used for a hand-off launch on this platform. */
export function resolveHandoffTarget(instance: AppInstance): string | null {
  const service = instance.service;
  if (!service) return null;
  if (Platform.OS === 'ios') return service.iosScheme ?? service.baseUrl;
  return service.androidPackage ? `package:${service.androidPackage}` : service.baseUrl;
}
