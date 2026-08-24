import { api } from '../client';
import { deviceInfo } from '../../device/device-info';
import type { AuthTokens, Device, LoginResult, PlanLimits, User } from '@/types/domain';

async function devicePayload() {
  const registration = await deviceInfo.getRegistration();
  return {
    installationId: registration.installationId,
    name: registration.name,
    platform: registration.platform,
    model: registration.model,
    osVersion: registration.osVersion,
    appVersion: registration.appVersion,
  };
}

export const authApi = {
  async register(email: string, password: string, displayName: string) {
    return api.post<{ user: User; tokens: AuthTokens; device: Device }>(
      '/auth/register',
      { email, password, displayName, device: await devicePayload() },
      { anonymous: true },
    );
  },

  async login(email: string, password: string, mfaCode?: string) {
    return api.post<LoginResult>(
      '/auth/login',
      { email, password, mfaCode, device: await devicePayload() },
      { anonymous: true },
    );
  },

  async verifyMfa(mfaToken: string, code: string) {
    return api.post<{ user: User; tokens: AuthTokens; device: Device }>(
      '/auth/mfa/verify',
      { mfaToken, code, device: await devicePayload() },
      { anonymous: true },
    );
  },

  logout: (refreshToken: string) => api.post<void>('/auth/logout', { refreshToken }),
  logoutAll: () => api.post<{ revokedCount: number }>('/auth/logout-all'),

  forgotPassword: (email: string) =>
    api.post<{ accepted: boolean }>('/auth/password/forgot', { email }, { anonymous: true }),

  resetPassword: (token: string, password: string) =>
    api.post<void>('/auth/password/reset', { token, password }, { anonymous: true }),

  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<{ revokedCount: number }>('/auth/password/change', { currentPassword, newPassword }),

  enrollMfa: () =>
    api.post<{ secret: string; otpauthUrl: string; qrSvg: string }>('/auth/mfa/enroll'),

  activateMfa: (code: string) =>
    api.post<{ recoveryCodes: string[] }>('/auth/mfa/activate', { code }),

  disableMfa: (password: string, code: string) =>
    api.post<void>('/auth/mfa/disable', { password, code }),

  regenerateRecoveryCodes: () =>
    api.post<{ recoveryCodes: string[] }>('/auth/mfa/recovery-codes'),

  me: () =>
    api.get<{ user: User; subscription: unknown; limits: PlanLimits }>('/auth/me'),
};
