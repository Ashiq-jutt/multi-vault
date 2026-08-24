import { create } from 'zustand';
import { AppState, AppStateStatus } from 'react-native';
import { storage, StorageKeys } from '@/services/storage/mmkv';
import { secureStore } from '@/services/security/secure-store';
import { biometrics } from '@/services/security/biometrics';

export type LockPolicy = {
  enabled: boolean;
  /** 0 locks the moment the app is backgrounded. */
  autoLockSeconds: number;
  lockOnBackground: boolean;
  lockAfterRestart: boolean;
  biometricUnlock: boolean;
};

type LockState = {
  /** Deliberately not persisted — a fresh process always starts locked. */
  isLocked: boolean;
  policy: LockPolicy;
  failedAttempts: number;
  /** Set after too many failed PIN attempts. */
  lockedOutUntil: number | null;

  setPolicy: (policy: Partial<LockPolicy>) => void;
  lock: () => void;
  unlockWithBiometrics: () => Promise<boolean>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  setPin: (pin: string) => Promise<void>;
  clearPin: () => Promise<void>;
  hasPin: () => Promise<boolean>;
  handleAppStateChange: (state: AppStateStatus) => void;
  evaluateOnResume: () => void;
};

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

/**
 * App-lock state.
 *
 * `isLocked` lives only in memory: if the process was killed, the app must come
 * back locked, and a persisted `false` would defeat that.
 */
export const useLockStore = create<LockState>((set, get) => ({
  isLocked: false,
  policy: {
    enabled: false,
    autoLockSeconds: 300,
    lockOnBackground: true,
    lockAfterRestart: true,
    biometricUnlock: false,
  },
  failedAttempts: 0,
  lockedOutUntil: null,

  setPolicy(patch) {
    set((state) => ({ policy: { ...state.policy, ...patch } }));
  },

  lock() {
    if (!get().policy.enabled) return;
    set({ isLocked: true });
  },

  async unlockWithBiometrics() {
    const result = await biometrics.authenticate('Unlock MultiVault');
    if (result.ok) {
      set({ isLocked: false, failedAttempts: 0, lockedOutUntil: null });
      return true;
    }
    return false;
  },

  async unlockWithPin(pin) {
    const state = get();

    if (state.lockedOutUntil && Date.now() < state.lockedOutUntil) return false;

    const storedHash = await secureStore.getAppPinHash();
    if (!storedHash) return false;

    const matches = await verifyPin(pin, storedHash);
    if (matches) {
      set({ isLocked: false, failedAttempts: 0, lockedOutUntil: null });
      return true;
    }

    const attempts = state.failedAttempts + 1;
    set({
      failedAttempts: attempts,
      // Back off rather than lock the user out of their own data permanently.
      lockedOutUntil: attempts >= MAX_PIN_ATTEMPTS ? Date.now() + LOCKOUT_MS : null,
    });
    return false;
  },

  async setPin(pin) {
    await secureStore.setAppPin(await hashPin(pin));
    set((state) => ({ policy: { ...state.policy, enabled: true } }));
  },

  async clearPin() {
    await secureStore.clearAppPin();
    set((state) => ({ policy: { ...state.policy, enabled: false }, isLocked: false }));
  },

  async hasPin() {
    return (await secureStore.getAppPinHash()) !== null;
  },

  handleAppStateChange(nextState) {
    const { policy } = get();
    if (!policy.enabled) return;

    if (nextState === 'background' || nextState === 'inactive') {
      storage.set(StorageKeys.LAST_ACTIVE_AT, Date.now());
      if (policy.lockOnBackground && policy.autoLockSeconds === 0) {
        set({ isLocked: true });
      }
      return;
    }

    if (nextState === 'active') get().evaluateOnResume();
  },

  /** Locks if more than `autoLockSeconds` elapsed while the app was away. */
  evaluateOnResume() {
    const { policy } = get();
    if (!policy.enabled) return;

    const lastActive = storage.getNumber(StorageKeys.LAST_ACTIVE_AT);
    if (!lastActive) {
      if (policy.lockAfterRestart) set({ isLocked: true });
      return;
    }

    const elapsedSeconds = (Date.now() - lastActive) / 1000;
    if (policy.autoLockSeconds === 0 || elapsedSeconds >= policy.autoLockSeconds) {
      set({ isLocked: true });
    }
  },
}));

/** Subscribes the lock store to foreground/background transitions. */
export function registerLockAppStateListener() {
  const subscription = AppState.addEventListener('change', (state) => {
    useLockStore.getState().handleAppStateChange(state);
  });
  return () => subscription.remove();
}

// ---- PIN hashing -----------------------------------------------------------

/**
 * PBKDF2-SHA256 over the PIN with a random salt, stored as `salt:iterations:hash`.
 *
 * A PIN is only ~10^6 of entropy, so the real protection is that the hash lives in
 * hardware-backed storage and the OS rate-limits access — the KDF raises the cost
 * of an offline guess if that storage is ever extracted.
 */
const PIN_ITERATIONS = 150_000;

async function hashPin(pin: string): Promise<string> {
  const crypto = require('react-native-quick-crypto');
  const salt = crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(pin, salt, PIN_ITERATIONS, 32, 'sha256');
  return `${salt.toString('hex')}:${PIN_ITERATIONS}:${derived.toString('hex')}`;
}

async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const crypto = require('react-native-quick-crypto');
  const [saltHex, iterationsRaw, expectedHex] = stored.split(':');
  if (!saltHex || !iterationsRaw || !expectedHex) return false;

  // quick-crypto ships its own Buffer; React Native has no global one.
  const { Buffer: QuickBuffer } = require('@craftzdog/react-native-buffer');
  const derived: Uint8Array = crypto.pbkdf2Sync(
    pin,
    QuickBuffer.from(saltHex, 'hex'),
    Number(iterationsRaw),
    32,
    'sha256',
  );

  // Constant-time compare so a timing signal cannot leak the correct prefix.
  const expected: Uint8Array = QuickBuffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < derived.length; i++) diff |= derived[i] ^ expected[i];
  return diff === 0;
}
