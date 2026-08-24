import { NativeModules, Platform } from 'react-native';

type ScreenSecurityNativeModule = {
  setSecure(enabled: boolean): Promise<boolean>;
  isSupported(): Promise<boolean>;
  isBeingCaptured?(): Promise<boolean>;
};

const native = NativeModules.ScreenSecurity as ScreenSecurityNativeModule | undefined;

/**
 * Screenshot protection, with an honest capability signal.
 *
 * Android enforces this at the OS level with FLAG_SECURE. iOS cannot block
 * capture at all — it only hides content in the app switcher — so `isSupported`
 * is false there and the settings copy changes accordingly.
 */
export const screenSecurity = {
  async setEnabled(enabled: boolean): Promise<void> {
    if (!native) return;
    try {
      await native.setSecure(enabled);
    } catch {
      // A missing native module must not break the screen it protects.
    }
  },

  /** True only where the OS genuinely prevents screenshots. */
  async isEnforceable(): Promise<boolean> {
    if (!native) return false;
    try {
      return await native.isSupported();
    } catch {
      return false;
    }
  },

  async isBeingCaptured(): Promise<boolean> {
    if (!native?.isBeingCaptured) return false;
    try {
      return await native.isBeingCaptured();
    } catch {
      return false;
    }
  },

  /** The exact promise the UI is allowed to make on this platform. */
  describe(): string {
    return Platform.OS === 'android'
      ? 'Blocks screenshots and screen recording on sensitive screens.'
      : 'Hides MultiVault in the app switcher. iOS provides no way to block screenshots, so this reduces exposure rather than preventing capture.';
  },
};
