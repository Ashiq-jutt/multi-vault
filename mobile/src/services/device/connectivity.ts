import { useSyncExternalStore } from 'react';
import { API_BASE_URL } from '@/config/env';

type Listener = () => void;

/**
 * Connectivity tracking without an extra native dependency.
 *
 * "Online" here means "the API answered", which is the question the app actually
 * cares about — a phone can hold a wifi association and still reach nothing.
 */
class ConnectivityMonitor {
  private online = true;
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setInterval> | null = null;

  start(intervalMs = 30_000) {
    if (this.timer) return;
    void this.check();
    this.timer = setInterval(() => void this.check(), intervalMs);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async check(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      this.setOnline(response.ok);
      return response.ok;
    } catch {
      this.setOnline(false);
      return false;
    }
  }

  /** Called by the API client so a failed request updates state immediately. */
  reportFailure() {
    this.setOnline(false);
  }

  reportSuccess() {
    this.setOnline(true);
  }

  isOnline() {
    return this.online;
  }

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private setOnline(value: boolean) {
    if (this.online === value) return;
    this.online = value;
    this.listeners.forEach((listener) => listener());
  }
}

export const connectivity = new ConnectivityMonitor();

/** Subscribes a component to connectivity without re-rendering on every check. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    connectivity.subscribe,
    () => connectivity.isOnline(),
    () => true,
  );
}
