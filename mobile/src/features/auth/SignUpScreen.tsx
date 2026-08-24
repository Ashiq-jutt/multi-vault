import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@/design-system/theme';
import { Button, Icon, Input, Screen, Text } from '@/design-system/components';
import { useAuthStore } from '@/stores/auth.store';

const MIN_PASSWORD_LENGTH = 10;

/**
 * Password strength scored on length first.
 *
 * A 16-character passphrase is far stronger than `P@ssw0rd!`, so length carries
 * the most weight and the hint encourages a phrase rather than symbol soup.
 */
function scorePassword(password: string): { score: 0 | 1 | 2 | 3 | 4; label: string; hint: string } {
  if (password.length === 0) return { score: 0, label: '', hint: 'At least 10 characters.' };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      score: 1,
      label: 'Too short',
      hint: `${MIN_PASSWORD_LENGTH - password.length} more character${
        MIN_PASSWORD_LENGTH - password.length === 1 ? '' : 's'
      } needed.`,
    };
  }

  let score = 1;
  if (password.length >= 14) score++;
  if (password.length >= 20) score++;
  if (/\s/.test(password.trim())) score++; // a passphrase
  if (/[^a-zA-Z0-9\s]/.test(password) && password.length >= 12) score++;

  const capped = Math.min(score, 4) as 1 | 2 | 3 | 4;
  return {
    score: capped,
    label: ['', 'Weak', 'Fair', 'Strong', 'Excellent'][capped],
    hint:
      capped >= 3
        ? 'Good. Store this in a password manager.'
        : 'A few unrelated words make a strong, memorable password.',
  };
}

export function SignUpScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { register, busy, error } = useAuthStore();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);

  const strength = useMemo(() => scorePassword(password), [password]);

  const emailError =
    touched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address' : undefined;
  const nameError = touched && displayName.trim().length < 2 ? 'Enter your name' : undefined;

  const canSubmit =
    displayName.trim().length >= 2 &&
    !emailError &&
    email.length > 0 &&
    password.length >= MIN_PASSWORD_LENGTH &&
    !busy;

  const submit = async () => {
    setTouched(true);
    if (!canSubmit) return;
    try {
      await register(email.trim(), password, displayName.trim());
    } catch {
      // Message is surfaced from the store.
    }
  };

  const strengthColors = [
    theme.colors.border,
    theme.colors.danger,
    theme.colors.warning,
    theme.colors.success,
    theme.colors.success,
  ];

  return (
    <Screen padded={false} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { padding: theme.spacing.lg }]}
          keyboardShouldPersistTaps="handled">
          <Button
            label="Back"
            variant="ghost"
            size="sm"
            icon={<Icon name="arrow-left" size={16} color={theme.colors.primary} />}
            onPress={() => navigation.goBack()}
          />

          <Text variant="display" style={{ marginTop: theme.spacing.xl }}>
            Create your vault
          </Text>
          <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing.xs }}>
            This password protects MultiVault itself. You will still sign in to each
            service separately, in its own isolated session.
          </Text>

          <View style={{ marginTop: theme.spacing.xl, gap: theme.spacing.base }}>
            <Input
              label="Your name"
              value={displayName}
              onChangeText={setDisplayName}
              onBlur={() => setTouched(true)}
              error={nameError}
              autoComplete="name"
              placeholder="Priya Raman"
            />

            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              onBlur={() => setTouched(true)}
              error={emailError}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="you@example.com"
            />

            <View>
              <Input
                label="MultiVault password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="new-password"
                placeholder="At least 10 characters"
                hint={strength.hint}
              />

              <View style={[styles.meter, { marginTop: theme.spacing.sm }]}>
                {[1, 2, 3, 4].map((segment) => (
                  <View
                    key={segment}
                    style={[
                      styles.meterSegment,
                      {
                        backgroundColor:
                          strength.score >= segment
                            ? strengthColors[strength.score]
                            : theme.colors.border,
                      },
                    ]}
                  />
                ))}
              </View>
              {strength.label ? (
                <Text
                  variant="caption"
                  color={strength.score >= 3 ? 'success' : 'textSecondary'}
                  style={{ marginTop: 4 }}>
                  {strength.label}
                </Text>
              ) : null}
            </View>
          </View>

          {error ? (
            <View
              style={[
                styles.error,
                {
                  backgroundColor: theme.colors.dangerMuted,
                  borderRadius: theme.radius.md,
                  padding: theme.spacing.md,
                  marginTop: theme.spacing.base,
                },
              ]}>
              <Icon name="alert-circle" size={16} color={theme.colors.danger} />
              <Text variant="bodySmall" color="danger" style={styles.errorText}>
                {error}
              </Text>
            </View>
          ) : null}

          <Button
            label="Create account"
            size="lg"
            fullWidth
            loading={busy}
            disabled={!canSubmit}
            onPress={submit}
            style={{ marginTop: theme.spacing.lg }}
          />

          <Text
            variant="caption"
            color="textTertiary"
            align="center"
            style={{ marginTop: theme.spacing.base }}>
            By continuing you agree to the Terms and Privacy Policy.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  meter: { flexDirection: 'row', gap: 4 },
  meterSegment: { flex: 1, height: 4, borderRadius: 2 },
  error: { flexDirection: 'row', alignItems: 'flex-start' },
  errorText: { flex: 1, marginLeft: 8 },
});
