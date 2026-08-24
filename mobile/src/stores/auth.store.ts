import { create } from 'zustand';
import { authApi } from '@/services/api/endpoints/auth.api';
import { api } from '@/services/api/client';
import { secureStore } from '@/services/security/secure-store';
import { ApiError } from '@/services/api/errors';
import type { PlanLimits, User } from '@/types/domain';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated' | 'mfa-required';

type AuthState = {
  status: AuthStatus;
  user: User | null;
  limits: PlanLimits | null;
  /** Short-lived challenge token from a two-step sign-in. */
  mfaToken: string | null;
  error: string | null;
  busy: boolean;

  bootstrap: () => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  submitMfaCode: (code: string) => Promise<void>;
  cancelMfa: () => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  clearError: () => void;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'initializing',
  user: null,
  limits: null,
  mfaToken: null,
  error: null,
  busy: false,

  /**
   * Restores the session on cold start. A stored refresh token is not enough —
   * it may have been revoked from another device — so /auth/me is the source of
   * truth, and the API client transparently refreshes if the access token aged out.
   */
  async bootstrap() {
    const refreshToken = await secureStore.getRefreshToken();
    if (!refreshToken) {
      set({ status: 'unauthenticated' });
      return;
    }

    try {
      const { user, limits } = await authApi.me();
      set({ status: 'authenticated', user, limits, error: null });
    } catch (error) {
      if (error instanceof ApiError && error.isOffline) {
        // Offline at launch is not a sign-out. Trust the stored session and let
        // the first successful request confirm or reject it.
        set({ status: 'authenticated' });
        return;
      }
      await secureStore.clearSession();
      set({ status: 'unauthenticated', user: null, limits: null });
    }
  },

  async register(email, password, displayName) {
    set({ busy: true, error: null });
    try {
      const result = await authApi.register(email, password, displayName);
      await secureStore.setTokens(result.tokens.accessToken, result.tokens.refreshToken);
      const { limits } = await authApi.me();
      set({ status: 'authenticated', user: result.user, limits, busy: false });
    } catch (error) {
      set({ busy: false, error: toMessage(error) });
      throw error;
    }
  },

  async login(email, password) {
    set({ busy: true, error: null });
    try {
      const result = await authApi.login(email, password);

      if ('mfaRequired' in result) {
        set({ status: 'mfa-required', mfaToken: result.mfaToken, busy: false });
        return;
      }

      await secureStore.setTokens(result.tokens.accessToken, result.tokens.refreshToken);
      const { limits } = await authApi.me();
      set({ status: 'authenticated', user: result.user, limits, mfaToken: null, busy: false });
    } catch (error) {
      set({ busy: false, error: toMessage(error) });
      throw error;
    }
  },

  async submitMfaCode(code) {
    const { mfaToken } = get();
    if (!mfaToken) {
      set({ status: 'unauthenticated', error: 'That sign-in step expired. Please try again.' });
      return;
    }

    set({ busy: true, error: null });
    try {
      const result = await authApi.verifyMfa(mfaToken, code);
      await secureStore.setTokens(result.tokens.accessToken, result.tokens.refreshToken);
      const { limits } = await authApi.me();
      set({ status: 'authenticated', user: result.user, limits, mfaToken: null, busy: false });
    } catch (error) {
      set({ busy: false, error: toMessage(error) });
      throw error;
    }
  },

  cancelMfa() {
    set({ status: 'unauthenticated', mfaToken: null, error: null });
  },

  async logout() {
    const refreshToken = await secureStore.getRefreshToken();
    try {
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {
      // A failed server-side logout must not strand the user in a signed-in UI;
      // clearing local credentials is what actually matters here.
    }
    await secureStore.clearSession();
    set({ status: 'unauthenticated', user: null, limits: null, mfaToken: null });
  },

  async refreshUser() {
    try {
      const { user, limits } = await authApi.me();
      set({ user, limits });
    } catch {
      // Leave the cached user in place; the next request surfaces a real failure.
    }
  },

  clearError() {
    set({ error: null });
  },
}));

function toMessage(error: unknown): string {
  if (error instanceof ApiError) return error.userMessage;
  return 'Something went wrong. Please try again.';
}

// A revoked session anywhere in the app drops straight back to sign-in.
api.setUnauthenticatedHandler(() => {
  void secureStore.clearSession();
  useAuthStore.setState({ status: 'unauthenticated', user: null, limits: null });
});
