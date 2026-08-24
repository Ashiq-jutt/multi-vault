import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import { Button, Card, Icon, Screen, Text } from '@/design-system/components';
import { useLockStore } from '@/stores/lock.store';
import { useUpdatePreferences } from '@/hooks/queries';
import { haptics } from '@/services/haptics';

const PIN_LENGTH = 6;

/** Trivial PINs undermine the whole lock, so they are refused with a reason. */
function weakPinReason(pin: string): string | null {
  if (/^(\d)\1+$/.test(pin)) return 'Avoid a PIN of repeated digits.';
  const ascending = '0123456789';
  const descending = '9876543210';
  if (ascending.includes(pin) || descending.includes(pin)) {
    return 'Avoid sequential digits like 123456.';
  }
  if (['000000', '111111', '123456', '654321', '121212'].includes(pin)) {
    return 'That is one of the most-guessed PINs. Choose another.';
  }
  return null;
}

export function AppLockSetupScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const { policy, setPin, clearPin, hasPin } = useLockStore();
  const updatePreferences = useUpdatePreferences();

  const [stage, setStage] = useState<'enter' | 'confirm'>('enter');
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPinValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [alreadySet, setAlreadySet] = useState(false);

  useEffect(() => {
    void hasPin().then(setAlreadySet);
  }, [hasPin]);

  const handleDigit = async (digit: string) => {
    haptics.selection();
    const next = pin + digit;
    setPinValue(next);
    setError(null);

    if (next.length < PIN_LENGTH) return;

    if (stage === 'enter') {
      const weak = weakPinReason(next);
      if (weak) {
        haptics.error();
        setError(weak);
        setPinValue('');
        return;
      }
      setFirstPin(next);
      setPinValue('');
      setStage('confirm');
      return;
    }

    if (next !== firstPin) {
      haptics.error();
      setError('Those PINs did not match. Start again.');
      setFirstPin('');
      setPinValue('');
      setStage('enter');
      return;
    }

    await setPin(next);
    updatePreferences.mutate({ autoLockSeconds: policy.autoLockSeconds });
    haptics.success();
    navigation.goBack();
  };

  const removePin = async () => {
    await clearPin();
    haptics.success();
    navigation.goBack();
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Button
        label="Back"
        variant="ghost"
        size="sm"
        icon={<Icon name="arrow-left" size={16} color={theme.colors.primary} />}
        onPress={() => navigation.goBack()}
      />

      <View style={styles.body}>
        <View
          style={[
            styles.badge,
            { backgroundColor: theme.colors.primaryMuted, borderRadius: theme.radius.xxl },
          ]}>
          <Icon name="key" size={30} color={theme.colors.primary} />
        </View>

        <Text variant="title" align="center" style={{ marginTop: theme.spacing.base }}>
          {stage === 'enter' ? 'Choose a PIN' : 'Confirm your PIN'}
        </Text>
        <Text
          variant="bodySmall"
          color="textSecondary"
          align="center"
          style={{ marginTop: theme.spacing.xs, maxWidth: 300 }}>
          {stage === 'enter'
            ? 'Six digits. This unlocks MultiVault itself — it is never used for any other service.'
            : 'Enter it once more to confirm.'}
        </Text>

        <View style={[styles.dots, { marginTop: theme.spacing.xl }]}>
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
          <Text
            variant="caption"
            color="danger"
            align="center"
            accessibilityLiveRegion="assertive"
            style={{ marginTop: theme.spacing.md, maxWidth: 300 }}>
            {error}
          </Text>
        ) : null}

        <View style={styles.keypad}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((key, index) => (
            <Pressable
              key={`${key}-${index}`}
              accessibilityRole="button"
              accessibilityLabel={key === 'del' ? 'Delete' : key}
              disabled={key === ''}
              onPress={() => {
                if (key === 'del') {
                  haptics.selection();
                  setPinValue((value) => value.slice(0, -1));
                } else if (key) {
                  void handleDigit(key);
                }
              }}
              style={({ pressed }) => [
                styles.key,
                {
                  backgroundColor: pressed ? theme.colors.surfaceSunken : 'transparent',
                  borderRadius: theme.radius.pill,
                  opacity: key === '' ? 0 : 1,
                },
              ]}>
              {key === 'del' ? (
                <Icon name="close" size={22} color={theme.colors.textSecondary} />
              ) : (
                <Text variant="title">{key}</Text>
              )}
            </Pressable>
          ))}
        </View>
      </View>

      {alreadySet ? (
        <Card style={{ marginBottom: theme.spacing.base }}>
          <Text variant="label">Remove your PIN</Text>
          <Text variant="caption" color="textSecondary" style={{ marginTop: 4 }}>
            MultiVault will open without a lock. Anyone holding an unlocked phone will
            be able to open every instance.
          </Text>
          <Button
            label="Remove PIN"
            variant="secondary"
            onPress={() => void removePin()}
            style={{ marginTop: theme.spacing.md }}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 14 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  keypad: {
    width: 280,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 24,
  },
  key: { width: 76, height: 66, alignItems: 'center', justifyContent: 'center', margin: 4 },
});
