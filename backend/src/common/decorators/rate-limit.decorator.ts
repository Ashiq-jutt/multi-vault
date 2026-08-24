import { SetMetadata } from '@nestjs/common';

export const RATE_LIMIT_KEY = 'rateLimit';

export type RateLimitOptions = {
  /** Maximum requests allowed inside the window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
  /** What the counter is bucketed by. `user` falls back to `ip` when anonymous. */
  by?: 'ip' | 'user' | 'email';
};

/**
 * Per-route sliding-window rate limit, backed by Redis so it holds across every
 * API instance (unlike in-memory throttling).
 */
export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);
