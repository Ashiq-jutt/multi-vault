import { MAX_WARM_INSTANCES } from '@/config/env';
import { partitions } from './partition';
import type { AppInstance } from '@/types/domain';

export type WarmContainer = {
  instanceId: string;
  partitionKey: string;
  /** Wall-clock of the last interaction; drives LRU eviction. */
  touchedAt: number;
  keepWarm: boolean;
};

type Listener = (containers: WarmContainer[]) => void;

/**
 * Keeps a bounded set of instance containers warm.
 *
 * A WebView is expensive: each one carries its own renderer process and cache.
 * Holding every instance in memory is what makes multi-account apps sluggish and
 * battery-hungry, so this evicts down to MAX_WARM_INSTANCES on an LRU basis and
 * tears the rest down. Instances the user pinned with `keepWarm` are exempt, but
 * only up to the cap — a user who pins everything still gets a bounded footprint.
 */
class InstanceRuntimeManager {
  private containers = new Map<string, WarmContainer>();
  private listeners = new Set<Listener>();

  /** Marks an instance active, preparing its partition and evicting if needed. */
  async acquire(instance: AppInstance): Promise<WarmContainer> {
    const existing = this.containers.get(instance.id);
    if (existing) {
      existing.touchedAt = Date.now();
      this.emit();
      return existing;
    }

    await partitions.prepare(instance.partitionKey);

    const container: WarmContainer = {
      instanceId: instance.id,
      partitionKey: instance.partitionKey,
      touchedAt: Date.now(),
      keepWarm: instance.settings?.keepWarm ?? false,
    };

    this.containers.set(instance.id, container);
    this.evictIfNeeded();
    this.emit();
    return container;
  }

  /** Called when the user leaves an instance screen. */
  release(instanceId: string, options: { clearOnExit?: boolean; partitionKey?: string } = {}) {
    const container = this.containers.get(instanceId);
    if (!container) return;

    container.touchedAt = Date.now();

    if (options.clearOnExit && options.partitionKey) {
      // A "temporary" instance means it: the partition is wiped on the way out.
      void partitions.clear(options.partitionKey);
      this.containers.delete(instanceId);
    } else if (!container.keepWarm) {
      this.evictIfNeeded();
    }

    this.emit();
  }

  /** Drops every warm container, e.g. on memory pressure or sign-out. */
  releaseAll() {
    this.containers.clear();
    this.emit();
  }

  isWarm(instanceId: string): boolean {
    return this.containers.has(instanceId);
  }

  getWarmContainers(): WarmContainer[] {
    return [...this.containers.values()].sort((a, b) => b.touchedAt - a.touchedAt);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Responds to an OS low-memory warning by dropping everything except the most
   * recently used container — better a slower switch than an OS kill.
   */
  handleMemoryWarning() {
    const sorted = this.getWarmContainers();
    sorted.slice(1).forEach((container) => this.containers.delete(container.instanceId));
    this.emit();
  }

  private evictIfNeeded() {
    if (this.containers.size <= MAX_WARM_INSTANCES) return;

    // Oldest first, but never evict the container the user is looking at (which
    // is always the most recently touched).
    const evictable = this.getWarmContainers().slice(1).reverse();

    for (const container of evictable) {
      if (this.containers.size <= MAX_WARM_INSTANCES) break;
      if (container.keepWarm && this.containers.size <= MAX_WARM_INSTANCES + 1) continue;
      this.containers.delete(container.instanceId);
    }
  }

  private emit() {
    const snapshot = this.getWarmContainers();
    this.listeners.forEach((listener) => listener(snapshot));
  }
}

export const InstanceRuntime = new InstanceRuntimeManager();
