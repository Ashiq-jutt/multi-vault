import { ApiError, ApiErrorCode } from './errors';
import { secureStore } from '../security/secure-store';
import { deviceInfo } from '../device/device-info';
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '@/config/env';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Skips the Authorization header (registration, login, refresh). */
  anonymous?: boolean;
  signal?: AbortSignal;
  idempotencyKey?: string;
  timeoutMs?: number;
};

type RefreshSubscriber = (token: string | null) => void;

/**
 * Typed HTTP client.
 *
 * Handles token attachment, single-flight refresh (so ten parallel 401s cause one
 * refresh, not ten), timeouts, and translation of every failure into an ApiError
 * the UI can branch on.
 */
class ApiClient {
  private refreshing = false;
  private refreshQueue: RefreshSubscriber[] = [];
  private onUnauthenticated?: () => void;

  /** Registered by the auth store so a dead session can drop the user to sign-in. */
  setUnauthenticatedHandler(handler: () => void) {
    this.onUnauthenticated = handler;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.send(path, options);

    if (response.status === 401 && !options.anonymous) {
      const refreshed = await this.refreshAccessToken();
      if (!refreshed) {
        this.onUnauthenticated?.();
        throw await this.toError(response);
      }
      const retry = await this.send(path, options);
      if (!retry.ok) throw await this.toError(retry);
      return this.parse<T>(retry);
    }

    if (!response.ok) throw await this.toError(response);
    return this.parse<T>(response);
  }

  get<T>(path: string, query?: RequestOptions['query'], options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'GET', query });
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  patch<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  /** DELETE may carry a body — account deletion requires a password and MFA code. */
  delete<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'DELETE', body });
  }

  // ---- internals ----------------------------------------------------------

  private async send(path: string, options: RequestOptions): Promise<Response> {
    const url = this.buildUrl(path, options.query);
    const headers = await this.buildHeaders(options);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);

    // Forward an externally-provided signal so React Query can still cancel.
    options.signal?.addEventListener('abort', () => controller.abort());

    try {
      return await fetch(url, {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      const aborted = (error as Error).name === 'AbortError';
      throw new ApiError(
        aborted ? ApiErrorCode.TIMEOUT : ApiErrorCode.NETWORK_ERROR,
        aborted ? 'The request timed out.' : 'Could not reach MultiVault.',
        0,
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private buildUrl(path: string, query?: RequestOptions['query']): string {
    const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
    if (!query) return url;

    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, String(value));
      }
    }
    const serialized = params.toString();
    return serialized ? `${url}?${serialized}` : url;
  }

  private async buildHeaders(options: RequestOptions): Promise<Record<string, string>> {
    const context = await deviceInfo.getRequestContext();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Device-Id': context.installationId,
      'X-App-Version': context.appVersion,
      'X-Platform': context.platform,
    };

    if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

    if (!options.anonymous) {
      const token = await secureStore.getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    return headers;
  }

  private async parse<T>(response: Response): Promise<T> {
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  private async toError(response: Response): Promise<ApiError> {
    let payload: Record<string, unknown> = {};
    try {
      payload = (await response.json()) as Record<string, unknown>;
    } catch {
      // A non-JSON body means an infrastructure error, not an application one.
    }

    return new ApiError(
      (payload.error as string) ?? ApiErrorCode.INTERNAL_ERROR,
      (payload.message as string) ?? 'Something went wrong.',
      response.status,
      payload.details as Record<string, unknown> | undefined,
      payload.requestId as string | undefined,
    );
  }

  /**
   * Refreshes the access token exactly once even under concurrent 401s.
   *
   * This matters more than usual here: the API revokes an entire token family if
   * a rotated refresh token is presented twice, so a naive per-request refresh
   * would sign the user out.
   */
  private async refreshAccessToken(): Promise<boolean> {
    if (this.refreshing) {
      return new Promise<boolean>((resolve) => {
        this.refreshQueue.push((token) => resolve(Boolean(token)));
      });
    }

    this.refreshing = true;
    try {
      const refreshToken = await secureStore.getRefreshToken();
      if (!refreshToken) {
        this.flushQueue(null);
        return false;
      }

      const response = await this.send('/auth/refresh', {
        method: 'POST',
        body: { refreshToken },
        anonymous: true,
      });

      if (!response.ok) {
        await secureStore.clearTokens();
        this.flushQueue(null);
        return false;
      }

      const { tokens } = (await response.json()) as {
        tokens: { accessToken: string; refreshToken: string };
      };
      await secureStore.setTokens(tokens.accessToken, tokens.refreshToken);
      this.flushQueue(tokens.accessToken);
      return true;
    } catch {
      this.flushQueue(null);
      return false;
    } finally {
      this.refreshing = false;
    }
  }

  private flushQueue(token: string | null) {
    const subscribers = this.refreshQueue;
    this.refreshQueue = [];
    subscribers.forEach((subscriber) => subscriber(token));
  }
}

export const api = new ApiClient();
