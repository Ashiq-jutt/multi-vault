import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly prefix: string;
  readonly client: Redis;

  constructor(private readonly config: ConfigService) {
    this.prefix = config.get<string>('redis.keyPrefix') ?? 'mv:';
    this.client = new Redis(config.getOrThrow<string>('redis.url'), {
      keyPrefix: this.prefix,
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 200, 3000),
      ...(config.get<boolean>('redis.tls') ? { tls: {} } : {}),
    });
  }

  async onModuleInit() {
    this.client.on('error', (error) => this.logger.error(`Redis error: ${error.message}`));
    await this.client.connect();
    this.logger.log('Redis connected');
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  // ---- cache ---------------------------------------------------------------

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const payload = JSON.stringify(value);
    if (ttlSeconds) {
      await this.client.set(key, payload, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, payload);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length) await this.client.del(...keys);
  }

  /** Cache-aside helper: returns the cached value or computes, stores and returns it. */
  async remember<T>(key: string, ttlSeconds: number, factory: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;
    const value = await factory();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  /** Deletes every key matching a pattern without blocking Redis (SCAN, not KEYS). */
  async invalidatePattern(pattern: string): Promise<number> {
    let cursor = '0';
    let removed = 0;
    const match = `${this.prefix}${pattern}`;
    do {
      const [next, keys] = await this.client.scan(cursor, 'MATCH', match, 'COUNT', 200);
      cursor = next;
      if (keys.length) {
        // scan returns fully-prefixed keys; strip the prefix before del re-adds it.
        const stripped = keys.map((k) => k.slice(this.prefix.length));
        removed += await this.client.del(...stripped);
      }
    } while (cursor !== '0');
    return removed;
  }

  // ---- counters / rate limiting -------------------------------------------

  /** Sliding-window counter. Returns the count within the window after increment. */
  async incrementWindow(key: string, windowSeconds: number): Promise<number> {
    const results = await this.client.multi().incr(key).expire(key, windowSeconds, 'NX').exec();
    const count = results?.[0]?.[1];
    return typeof count === 'number' ? count : 0;
  }

  async ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }

  // ---- distributed lock ----------------------------------------------------

  /**
   * Best-effort mutual exclusion for critical sections such as refresh-token
   * rotation, where two concurrent refreshes would otherwise both rotate.
   */
  async withLock<T>(
    lockKey: string,
    ttlMs: number,
    fn: () => Promise<T>,
  ): Promise<T | null> {
    const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const acquired = await this.client.set(lockKey, token, 'PX', ttlMs, 'NX');
    if (!acquired) return null;
    try {
      return await fn();
    } finally {
      // Only release the lock if we still hold it.
      await this.client.eval(
        `if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end`,
        1,
        `${this.prefix}${lockKey}`,
        token,
      );
    }
  }

  async isHealthy(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }
}
