/** Centralised Redis key namespaces — never build key strings inline. */
export const REVOKED_TOKEN_PREFIX = 'revoked:session:';
export const LOGIN_ATTEMPT_PREFIX = 'login:attempts:';
export const RATE_LIMIT_PREFIX = 'ratelimit:';
export const MFA_CHALLENGE_PREFIX = 'mfa:challenge:';
export const MFA_REPLAY_PREFIX = 'mfa:replay:';
export const SERVICES_CATALOG_KEY = 'catalog:services';
export const PLAN_LIMITS_KEY = 'catalog:plan-limits';
export const USER_LIMITS_PREFIX = 'limits:user:';
export const REFRESH_LOCK_PREFIX = 'lock:refresh:';
export const DASHBOARD_CACHE_PREFIX = 'dashboard:';

export const CACHE_TTL = {
  SERVICES_CATALOG: 3600,
  PLAN_LIMITS: 3600,
  USER_LIMITS: 300,
  DASHBOARD: 30,
} as const;
