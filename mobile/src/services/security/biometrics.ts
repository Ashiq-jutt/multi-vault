import * as Keychain from 'react-native-keychain';
import { Platform } from 'react-native';
import { secureStore } from './secure-store';

export type BiometryKind = 'face' | 'fingerprint' | 'iris' | 'none';

export type BiometricResult =
  | { ok: true }
  | { ok: false; reason: 'cancelled' | 'unavailable' | 'lockout' | 'failed'; message: string };

/**
 * Biometric authentication for the app lock and per-instance locks.
 *
 * Uses a Keychain round-trip guarded by `BIOMETRY_CURRENT_SET`: the OS will only
 * return the sentinel value after a successful biometric check, and the entry is
 * invalidated automatically if the user enrols a new face or fingerprint. That is
 * stronger than a "did it succeed?" boolean, which a patched app could fake.
 */
const SENTINEL_SERVICE = 'app.multivault.biometricSentinel';
const SENTINEL_VALUE = 'multivault-biometric-ok';

export const biometrics = {
  async getKind(): Promise<BiometryKind> {
    const type = await secureStore.isBiometricAvailable();
    switch (type) {
      case Keychain.BIOMETRY_TYPE.FACE_ID:
      case Keychain.BIOMETRY_TYPE.FACE:
        return 'face';
      case Keychain.BIOMETRY_TYPE.TOUCH_ID:
      case Keychain.BIOMETRY_TYPE.FINGERPRINT:
        return 'fingerprint';
      case Keychain.BIOMETRY_TYPE.IRIS:
        return 'iris';
      default:
        return 'none';
    }
  },

  /** Human label for the device's biometric, used in prompts and settings copy. */
  async getLabel(): Promise<string> {
    const kind = await this.getKind();
    if (kind === 'face') return Platform.OS === 'ios' ? 'Face ID' : 'Face Unlock';
    if (kind === 'fingerprint') return Platform.OS === 'ios' ? 'Touch ID' : 'Fingerprint';
    if (kind === 'iris') return 'Iris Unlock';
    return 'Biometrics';
  },

  async isAvailable(): Promise<boolean> {
    return (await this.getKind()) !== 'none';
  },

  /** Creates the sentinel entry. Call once when the user enables biometric unlock. */
  async enroll(): Promise<BiometricResult> {
    if (!(await this.isAvailable())) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'This device has no biometrics enrolled. Set one up in system settings first.',
      };
    }

    try {
      await Keychain.setGenericPassword('multivault', SENTINEL_VALUE, {
        service: SENTINEL_SERVICE,
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET,
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: 'failed', message: (error as Error).message };
    }
  },

  async authenticate(prompt = 'Unlock MultiVault'): Promise<BiometricResult> {
    try {
      const result = await Keychain.getGenericPassword({
        service: SENTINEL_SERVICE,
        authenticationPrompt: { title: prompt },
      });

      if (!result) {
        return {
          ok: false,
          reason: 'unavailable',
          message: 'Biometric unlock is not set up. Use your PIN instead.',
        };
      }

      // A mismatch means the stored item is not ours — refuse rather than pass.
      if (result.password !== SENTINEL_VALUE) {
        return { ok: false, reason: 'failed', message: 'Biometric verification failed.' };
      }

      return { ok: true };
    } catch (error) {
      const message = String((error as Error)?.message ?? '').toLowerCase();

      if (message.includes('cancel') || message.includes('user_canceled')) {
        return { ok: false, reason: 'cancelled', message: 'Cancelled.' };
      }
      if (message.includes('lockout') || message.includes('too many')) {
        return {
          ok: false,
          reason: 'lockout',
          message: 'Too many failed attempts. Use your PIN to unlock.',
        };
      }
      return {
        ok: false,
        reason: 'failed',
        message: 'Could not verify. Use your PIN instead.',
      };
    }
  },

  async disable(): Promise<void> {
    try {
      await Keychain.resetGenericPassword({ service: SENTINEL_SERVICE });
    } catch {
      // Already absent.
    }
  },
};
