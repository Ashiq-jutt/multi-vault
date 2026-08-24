import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import {
  Button,
  Card,
  Icon,
  ListRow,
  LoadingState,
  Screen,
  Switch,
  Text,
} from '@/design-system/components';
import { usePreferences, useSecurityScore, useUpdatePreferences } from '@/hooks/queries';
import { useAuthStore } from '@/stores/auth.store';
import { useLockStore } from '@/stores/lock.store';
import { biometrics } from '@/services/security/biometrics';
import { screenSecurity } from '@/services/security/screen-security';
import { haptics } from '@/services/haptics';

export function SecurityCenterScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();

  const user = useAuthStore((state) => state.user);
  const { data: score, isLoading } = useSecurityScore();
  const { data: preferences } = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const { policy, setPolicy } = useLockStore();

  const [biometricLabel, setBiometricLabel] = useState('Biometrics');
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [screenshotEnforceable, setScreenshotEnforceable] = useState(false);

  useEffect(() => {
    void biometrics.getLabel().then(setBiometricLabel);
    void biometrics.isAvailable().then(setBiometricAvailable);
    void screenSecurity.isEnforceable().then(setScreenshotEnforceable);
  }, []);

  // Keep the local lock policy aligned with the server-side preference record.
  useEffect(() => {
    if (!preferences) return;
    setPolicy({
      autoLockSeconds: preferences.autoLockSeconds,
      lockOnBackground: preferences.lockOnBackground,
      lockAfterRestart: preferences.lockAfterRestart,
      biometricUnlock: preferences.biometricUnlock,
    });
  }, [preferences, setPolicy]);

  if (isLoading || !score) return <LoadingState label="Checking your security" />;

  const scoreColor =
    score.score >= 90
      ? theme.colors.success
      : score.score >= 70
        ? theme.colors.info
        : score.score >= 50
          ? theme.colors.warning
          : theme.colors.danger;

  const toggleBiometricUnlock = async (value: boolean) => {
    if (value) {
      const result = await biometrics.enroll();
      if (!result.ok) {
        haptics.error();
        return;
      }
    } else {
      await biometrics.disable();
    }
    setPolicy({ biometricUnlock: value });
    updatePreferences.mutate({ biometricUnlock: value });
    haptics.success();
  };

  return (
    <Screen scrollable>
      <View style={{ paddingTop: theme.spacing.sm }}>
        <Button
          label="Back"
          variant="ghost"
          size="sm"
          icon={<Icon name="arrow-left" size={16} color={theme.colors.primary} />}
          onPress={() => navigation.goBack()}
        />
        <Text variant="display" style={{ marginTop: theme.spacing.md }}>
          Security Center
        </Text>
      </View>

      {/* Score */}
      <Card style={{ marginTop: theme.spacing.lg, alignItems: 'center' }}>
        <View style={styles.scoreRing}>
          <View
            style={[
              styles.scoreInner,
              { borderColor: scoreColor, backgroundColor: theme.colors.surface },
            ]}>
            <Text variant="displayLarge" color={scoreColor}>
              {score.score}
            </Text>
            <Text variant="caption" color="textTertiary">
              of 100
            </Text>
          </View>
        </View>

        <Text variant="heading" style={{ marginTop: theme.spacing.md, textTransform: 'capitalize' }}>
          {score.grade}
        </Text>

        {score.recommendations.length > 0 ? (
          <Text
            variant="bodySmall"
            color="textSecondary"
            align="center"
            style={{ marginTop: theme.spacing.xs }}>
            {score.recommendations.length} thing
            {score.recommendations.length === 1 ? '' : 's'} would make this stronger.
          </Text>
        ) : (
          <Text variant="bodySmall" color="success" align="center" style={{ marginTop: 4 }}>
            Everything we check is in place.
          </Text>
        )}
      </Card>

      {/* Actionable checks, not a vague grade */}
      {score.checks.filter((check) => !check.passed).length > 0 ? (
        <View style={{ marginTop: theme.spacing.lg }}>
          <Text variant="overline" color="textTertiary" style={{ marginBottom: theme.spacing.sm }}>
            Recommended
          </Text>
          {score.checks
            .filter((check) => !check.passed)
            .map((check) => (
              <Card key={check.id} style={{ marginBottom: theme.spacing.sm }}>
                <View style={styles.checkRow}>
                  <Icon name="alert-circle" size={18} color={theme.colors.warning} />
                  <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                    <Text variant="subheading">{check.label}</Text>
                    <Text variant="caption" color="textSecondary" style={{ marginTop: 2 }}>
                      {check.action}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
        </View>
      ) : null}

      {/* App lock */}
      <Section title="App lock">
        <Card padded={false}>
          <ListRow
            title="App PIN"
            subtitle={policy.enabled ? 'A PIN is set' : 'Not set up'}
            icon="key"
            showChevron
            onPress={() => navigation.navigate('AppLockSetup')}
          />
          <ListRow
            title={`Unlock with ${biometricLabel}`}
            subtitle={
              biometricAvailable
                ? 'Fastest way back into your vault'
                : 'No biometrics enrolled on this device'
            }
            icon="fingerprint"
            disabled={!biometricAvailable || !policy.enabled}
            right={
              <Switch
                value={policy.biometricUnlock}
                disabled={!biometricAvailable || !policy.enabled}
                onValueChange={(value) => void toggleBiometricUnlock(value)}
              />
            }
          />
          <ListRow
            title="Lock when backgrounded"
            icon="lock"
            disabled={!policy.enabled}
            right={
              <Switch
                value={policy.lockOnBackground}
                disabled={!policy.enabled}
                onValueChange={(value) => {
                  setPolicy({ lockOnBackground: value });
                  updatePreferences.mutate({ lockOnBackground: value });
                }}
              />
            }
          />
          <ListRow
            title="Lock after restart"
            icon="refresh"
            disabled={!policy.enabled}
            right={
              <Switch
                value={policy.lockAfterRestart}
                disabled={!policy.enabled}
                onValueChange={(value) => {
                  setPolicy({ lockAfterRestart: value });
                  updatePreferences.mutate({ lockAfterRestart: value });
                }}
              />
            }
          />
        </Card>

        {policy.enabled ? (
          <Card style={{ marginTop: theme.spacing.sm }}>
            <Text variant="label" color="textSecondary">
              Lock automatically after
            </Text>
            <View style={[styles.chips, { marginTop: theme.spacing.sm }]}>
              {[
                { value: 0, label: 'Immediately' },
                { value: 60, label: '1 min' },
                { value: 300, label: '5 min' },
                { value: 900, label: '15 min' },
                { value: 1800, label: '30 min' },
              ].map((option) => {
                const selected = policy.autoLockSeconds === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={option.label}
                    onPress={() => {
                      haptics.selection();
                      setPolicy({ autoLockSeconds: option.value });
                      updatePreferences.mutate({ autoLockSeconds: option.value });
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceSunken,
                        borderRadius: theme.radius.pill,
                      },
                    ]}>
                    <Text variant="caption" color={selected ? theme.colors.onPrimary : 'textSecondary'}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        ) : null}
      </Section>

      {/* Account */}
      <Section title="MultiVault account">
        <Card padded={false}>
          <ListRow
            title="Two-factor authentication"
            subtitle={
              user?.mfaEnabled
                ? `On · ${user.recoveryCodesRemaining ?? 0} recovery codes left`
                : 'Off — strongly recommended'
            }
            icon="shield-check"
            iconColor={user?.mfaEnabled ? theme.colors.success : theme.colors.warning}
            showChevron
            onPress={() => navigation.navigate('MfaSetup')}
          />
          <ListRow
            title="Change password"
            subtitle="Signs out every other device"
            icon="key"
            showChevron
            onPress={() => navigation.navigate('ChangePassword')}
          />
          <ListRow
            title="Devices"
            subtitle="See and sign out every device"
            icon="smartphone"
            showChevron
            onPress={() => navigation.navigate('Devices')}
          />
          <ListRow
            title="Recent sign-ins"
            icon="clock"
            showChevron
            onPress={() => navigation.navigate('Sessions')}
          />
        </Card>
      </Section>

      {/* Privacy */}
      <Section title="Privacy">
        <Card padded={false}>
          <ListRow
            title="Screenshot protection"
            subtitle={screenSecurity.describe()}
            icon="eye-off"
            right={
              <Switch
                value={preferences?.screenshotProtect ?? true}
                onValueChange={(value) => {
                  void screenSecurity.setEnabled(value);
                  updatePreferences.mutate({ screenshotProtect: value });
                }}
              />
            }
          />
          <ListRow
            title="Encrypted session sync"
            subtitle="End-to-end encrypted. If you lose the passphrase, not even we can recover it."
            icon="cloud"
            showChevron
            onPress={() => navigation.navigate('VaultSetup')}
          />
        </Card>

        {/* The one thing this product must never be vague about. */}
        <Card style={{ marginTop: theme.spacing.sm }}>
          <View style={styles.checkRow}>
            <Icon name="info" size={18} color={theme.colors.info} />
            <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
              <Text variant="label">What MultiVault never stores</Text>
              <Text variant="caption" color="textSecondary" style={{ marginTop: 4 }}>
                Passwords for other services — you sign in to each one yourself, on its own page.
                Your instance sessions stay on this device unless you turn on encrypted sync, and
                even then they are ciphertext we cannot read.
              </Text>
            </View>
          </View>
        </Card>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ marginTop: theme.spacing.xl }}>
      <Text variant="overline" color="textTertiary" style={{ marginBottom: theme.spacing.sm }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scoreRing: { alignItems: 'center', justifyContent: 'center' },
  scoreInner: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7 },
});
