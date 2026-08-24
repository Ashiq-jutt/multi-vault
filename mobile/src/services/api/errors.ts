/** Stable error codes from the API. Client logic switches on these, not on text. */
export const ApiErrorCode = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  EMAIL_IN_USE: 'EMAIL_IN_USE',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  TOKEN_REUSE_DETECTED: 'TOKEN_REUSE_DETECTED',
  SESSION_REVOKED: 'SESSION_REVOKED',
  MFA_REQUIRED: 'MFA_REQUIRED',
  MFA_INVALID: 'MFA_INVALID',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  PLAN_LIMIT_REACHED: 'PLAN_LIMIT_REACHED',
  FEATURE_NOT_IN_PLAN: 'FEATURE_NOT_IN_PLAN',
  SYNC_CONFLICT: 'SYNC_CONFLICT',
  SHARE_EXPIRED: 'SHARE_EXPIRED',
  SHARE_REVOKED: 'SHARE_REVOKED',
  SHARE_EXHAUSTED: 'SHARE_EXHAUSTED',
  SHARE_SESSION_NOT_PERMITTED: 'SHARE_SESSION_NOT_PERMITTED',
  BACKUP_CHECKSUM_MISMATCH: 'BACKUP_CHECKSUM_MISMATCH',
  BACKUP_TOO_LARGE: 'BACKUP_TOO_LARGE',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  /** Client-side only: the request never reached the server. */
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
} as const;

export type ApiErrorCodeValue = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCodeValue | string,
    message: string,
    readonly status: number,
    readonly details?: Record<string, unknown>,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** True when retrying the same request could plausibly succeed. */
  get isRetryable(): boolean {
    return (
      this.code === ApiErrorCode.NETWORK_ERROR ||
      this.code === ApiErrorCode.TIMEOUT ||
      this.code === ApiErrorCode.SERVICE_UNAVAILABLE ||
      this.status >= 500
    );
  }

  get isOffline(): boolean {
    return this.code === ApiErrorCode.NETWORK_ERROR;
  }

  /** True when the user must sign in again. */
  get requiresReauth(): boolean {
    return (
      this.code === ApiErrorCode.TOKEN_REUSE_DETECTED ||
      this.code === ApiErrorCode.SESSION_REVOKED ||
      this.code === ApiErrorCode.ACCOUNT_SUSPENDED
    );
  }

  get isPlanLimit(): boolean {
    return (
      this.code === ApiErrorCode.PLAN_LIMIT_REACHED ||
      this.code === ApiErrorCode.FEATURE_NOT_IN_PLAN
    );
  }

  /**
   * A message safe and useful to show a user. The API already writes
   * human-readable copy, so this only substitutes for the cases it cannot cover.
   */
  get userMessage(): string {
    if (this.code === ApiErrorCode.NETWORK_ERROR) {
      return 'You appear to be offline. Your changes are saved and will sync when you reconnect.';
    }
    if (this.code === ApiErrorCode.TIMEOUT) {
      return 'That took too long. Check your connection and try again.';
    }
    if (this.status >= 500) {
      return 'MultiVault is having trouble right now. Please try again shortly.';
    }
    return this.message;
  }
}
