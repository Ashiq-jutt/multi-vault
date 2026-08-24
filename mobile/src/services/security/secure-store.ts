import * as Keychain from 'react-native-keychain';
import type { GetOptions, SetOptions } from 'react-native-keychain';
import { Platform } from 'react-native';

/**
 * Hardware-backed secret storage.
 *
 * Everything here goes to the iOS Keychain (Secure Enclave where available) or
 * the Android Keystore — never to MMKV, AsyncStorage, logs or crash reports.
 *
 * Accessibility is `WHEN_UNLOCKED_THIS_DEVICE_ONLY`: secrets are unreadable while
 * the device is locked and are deliberately excluded from iCloud/backup sync, so
 * restoring a backup onto a new phone cannot carry a live session with it.
 */

const SERVICES = {
  ACCESS_TOKEN: 'app.multivault.accessToken',
  REFRESH_TOKEN: 'app.multivault.refreshToken',
  APP_PIN: 'app.multivault.appPin',
  VAULT_KEY: 'app.multivault.vaultKey',
  INSTALLATION_ID: 'app.multivault.installationId',
} as const;

const BASE_OPTIONS: SetOptions = {
  accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  ...(Platform.OS === 'android'
    ? { storage: Keychain.STORAGE_TYPE.AES_GCM, securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE }
    : {}),
};

async function write(service: string, value: string, options: Partial<SetOptions> = {}) {
  await Keychain.setGenericPassword('multivault', value, {
    service,
    ...BASE_OPTIONS,
    ...options,
  });
}

async function read(service: string, options: Partial<GetOptions> = {}): Promise<string | null> {
  try {
    const result = await Keychain.getGenericPassword({ service, ...options });
    return result ? result.password : null;
  } catch {
    // A throw here means the user cancelled a biometric prompt or the key was
    // invalidated (e.g. biometrics re-enrolled). Both are "no value", not a crash.
    return null;
  }
}

async function remove(service: string) {
  try {
    await Keychain.resetGenericPassword({ service });
  } catch {
    // Nothing stored — already in the desired state.
  }
}

export const secureStore = {
  // ---- session tokens -----------------------------------------------------

  async setTokens(accessToken: string, refreshToken: string) {
    await Promise.all([
      write(SERVICES.ACCESS_TOKEN, accessToken),
      write(SERVICES.REFRESH_TOKEN, refreshToken),
    ]);
  },

  getAccessToken: () => read(SERVICES.ACCESS_TOKEN),
  getRefreshToken: () => read(SERVICES.REFRESH_TOKEN),

  async clearTokens() {
    await Promise.all([remove(SERVICES.ACCESS_TOKEN), remove(SERVICES.REFRESH_TOKEN)]);
  },

  // ---- app PIN ------------------------------------------------------------

  /**
   * Stores the PIN's hash, never the PIN. The salt is stored alongside it; the
   * whole record lives in hardware-backed storage, so an attacker needs the
   * device unlocked before they can even begin an offline guess.
   */
  async setAppPin(pinHash: string) {
    await write(SERVICES.APP_PIN, pinHash);
  },

  getAppPinHash: () => read(SERVICES.APP_PIN),
  clearAppPin: () => remove(SERVICES.APP_PIN),

  // ---- E2EE vault key -----------------------------------------------------

  /**
   * The session-vault key, gated behind biometrics.
   *
   * This key never reaches the MultiVault backend. If the user loses it, the
   * encrypted session backup is unrecoverable — that is the guarantee, and the
   * UI says so plainly rather than implying we could help.
   */
  async setVaultKey(key: string) {
    await write(SERVICES.VAULT_KEY, key, {
      accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET,
    });
  },

  async getVaultKey(promptMessage = 'Unlock your MultiVault session vault') {
    return read(SERVICES.VAULT_KEY, {
      authenticationPrompt: { title: promptMessage },
    });
  },

  clearVaultKey: () => remove(SERVICES.VAULT_KEY),

  // ---- installation id ----------------------------------------------------

  /**
   * Stable per-install identifier. Kept in the keychain rather than MMKV so it
   * survives a cache clear, which keeps the user's device list from filling up
   * with duplicates of the same phone.
   */
  async getOrCreateInstallationId(generate: () => string): Promise<string> {
    const existing = await read(SERVICES.INSTALLATION_ID);
    if (existing) return existing;
    const created = generate();
    await write(SERVICES.INSTALLATION_ID, created);
    return created;
  },

  // ---- teardown -----------------------------------------------------------

  /** Full sign-out. Leaves the installation id so the device is still recognised. */
  async clearSession() {
    await Promise.all([
      remove(SERVICES.ACCESS_TOKEN),
      remove(SERVICES.REFRESH_TOKEN),
      remove(SERVICES.APP_PIN),
      remove(SERVICES.VAULT_KEY),
    ]);
  },

  async isBiometricAvailable(): Promise<Keychain.BIOMETRY_TYPE | null> {
    try {
      return await Keychain.getSupportedBiometryType();
    } catch {
      return null;
    }
  },
};
