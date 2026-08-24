import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/design-system/theme';
import { Button, Icon, Text } from '@/design-system/components';
import { useLockStore } from '@/stores/lock.store';
import { absoluteFill } from '@/design-system/tokens/absolute-fill';
import { useAuthStore } from '@/stores/auth.store';
import { biometrics } from '@/services/security/biometrics';
import { haptics } from '@/services/haptics';

const PIN_LENGTH = 6;

/**
 * Renders the lock screen above everything else while the app is locked.
 *
 * Mounting it as a sibling overlay — rather than a route — means no protected
 * screen ever mounts behind it, so nothing sensitive can flash during a
 * navigation transition.
 */
export function AppLockGate({ children }: { children: React.ReactNode }) {
  const isLocked = useLockStore((state) => state.isLocked);
  const policy = useLockStore((state) => state.policy);

  if (!isLocked || !policy.enabled) return <>{children}</>;

  return (
    <View style={styles.root}>
      <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden>
        {children}
      </View>
      <LockScreen />
    </View>
  );
}

function LockScreen() {
  const theme = useTheme();
  const { policy, unlockWithBiometrics, unlockWithPin, failedAttempts, lockedOutUntil } =
    useLockStore();
  const logout = useAuthStore((state) => state.logout);

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [biometricLabel, setBiometricLabel] = useState('Biometrics');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    void biometrics.getLabel().then(setBiometricLabel);
  }, []);

  const tryBiometrics = useCallback(async () => {
    if (!policy.biometricUnlock || checking) return;
    setChecking(true);
    const unlocked = await unlockWithBiometrics();
    setChecking(false);
    if (unlocked) haptics.success();
  }, [policy.biometricUnlock, unlockWithBiometrics, checking]);

  // Offer biometrics immediately — asking the user to tap a button first is a
  // needless step on every single app open.
  useEffect(() => {
    void tryBiometrics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lockedOut = lockedOutUntil !== null && Date.now() < lockedOutUntil;

  const handleDigit = useCallback(
    async (digit: string) => {
      if (lockedOut) return;
      haptics.selection();

      const next = pin + digit;
      setPin(next);
      setError(null);

      if (next.length === PIN_LENGTH) {
        const unlocked = await unlockWithPin(next);
        if (unlocked) {
          haptics.success();
          setPin('');
        } else {
          haptics.error();
          setPin('');
          setError(
            failedAttempts + 1 >= 5
              ? 'Too many attempts. Wait a minute before trying again.'
              : 'That PIN is not correct.',
          );
        }
      }
    },
    [pin, unlockWithPin, failedAttempts, lockedOut],
  );

  return (
    <View style={[styles.lock, { backgroundColor: theme.colors.background }]}>
      <View style={styles.brand}>
        <View
          style={[
            styles.badge,
            { backgroundColor: theme.colors.primaryMuted, borderRadius: theme.radius.xxl },
          ]}>
          <Icon name="vault" size={32} color={theme.colors.primary} />
        </View>
        <Text variant="title" style={{ marginTop: theme.spacing.base }}>
          MultiVault is locked
        </Text>
        <Text variant="bodySmall" color="textSecondary" align="center" style={{ marginTop: 6 }}>
          {policy.biometricUnlock
            ? `Use ${biometricLabel} or enter your PIN`
            : 'Enter your PIN to continue'}
        </Text>
      </View>

      <View style={styles.dots}>
        {Array.from({ length: PIN_LENGTH }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              {
                borderColor: error ? theme.colors.danger : theme.colors.borderStrong,
                backgroundColor: index < pin.length ? theme.colors.primary : 'transparent',
              },
            ]}
          />
        ))}
      </View>

      {error ? (
        <Text variant="caption" color="danger" align="center" accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : null}

      <View style={styles.keypad}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'].map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={
              key === 'del' ? 'Delete' : key === 'bio' ? `Unlock with ${biometricLabel}` : key
            }
            disabled={lockedOut || (key === 'bio' && !policy.biometricUnlock)}
            onPress={() => {
              if (key === 'del') {
                haptics.selection();
                setPin((value) => value.slice(0, -1));
              } else if (key === 'bio') {
                void tryBiometrics();
              } else {
                void handleDigit(key);
              }
            }}
            style={({ pressed }) => [
              styles.key,
              {
                backgroundColor: pressed ? theme.colors.surfaceSunken : 'transparent',
                borderRadius: theme.radius.pill,
                opacity: key === 'bio' && !policy.biometricUnlock ? 0 : 1,
              },
            ]}>
            {key === 'del' ? (
              <Icon name="close" size={22} color={theme.colors.textSecondary} />
            ) : key === 'bio' ? (
              <Icon name="fingerprint" size={26} color={theme.colors.primary} />
            ) : (
              <Text variant="title">{key}</Text>
            )}
          </Pressable>
        ))}
      </View>

      <Button
        label="Sign out instead"
        variant="ghost"
        onPress={() => void logout()}
        style={{ marginTop: theme.spacing.base }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hidden: { ...absoluteFill, opacity: 0 },
  lock: { ...absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24 },
  brand: { alignItems: 'center' },
  badge: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 14, marginVertical: 28 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  keypad: {
    width: 280,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 12,
  },
  key: { width: 76, height: 68, alignItems: 'center', justifyContent: 'center', margin: 4 },
});
