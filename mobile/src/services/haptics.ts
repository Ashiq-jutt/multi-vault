import { Platform, Vibration } from 'react-native';
import { storage, StorageKeys } from './storage/mmkv';

/**
 * Haptic feedback with a user-controlled kill switch.
 *
 * React Native has no cross-platform haptics API, so this uses the Vibration
 * module with short, distinct patterns. On a device with a Taptic Engine an
 * app would swap in a native haptics library; the call sites stay the same.
 */
type Pattern = 'selection' | 'impactLight' | 'impactMedium' | 'success' | 'warning' | 'error';

const PATTERNS: Record<Pattern, number | number[]> = {
  selection: 8,
  impactLight: 12,
  impactMedium: 20,
  success: [0, 12, 60, 12],
  warning: [0, 20, 80, 20],
  error: [0, 30, 90, 30, 90, 30],
};

function enabled(): boolean {
  return storage.getBoolean(StorageKeys.HAPTICS) ?? true;
}

function fire(pattern: Pattern) {
  if (!enabled()) return;
  const value = PATTERNS[pattern];
  // Android honours arrays as on/off timings; iOS ignores the pattern length.
  if (Array.isArray(value)) {
    Vibration.vibrate(Platform.OS === 'android' ? value : value[1]);
  } else {
    Vibration.vibrate(value);
  }
}

export const haptics = {
  selection: () => fire('selection'),
  impactLight: () => fire('impactLight'),
  impactMedium: () => fire('impactMedium'),
  success: () => fire('success'),
  warning: () => fire('warning'),
  error: () => fire('error'),
  setEnabled: (value: boolean) => storage.set(StorageKeys.HAPTICS, value),
  isEnabled: enabled,
};
