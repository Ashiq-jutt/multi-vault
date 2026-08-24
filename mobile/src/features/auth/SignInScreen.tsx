import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@/design-system/theme';
import { Button, Icon, Input, Screen, Text } from '@/design-system/components';
import { useAuthStore } from '@/stores/auth.store';

export function SignInScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { login, busy, error, clearError, status } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);

  // A two-step sign-in redirects into the MFA challenge rather than failing.
  useEffect(() => {
    if (status === 'mfa-required') navigation.navigate('MfaChallenge' as never);
  }, [status, navigation]);

  useEffect(() => clearError, [clearError]);

  const emailError =
    touched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address' : undefined;

  const canSubmit = email.length > 0 && password.length > 0 && !emailError && !busy;

  const submit = async () => {
    setTouched(true);
    if (!canSubmit) return;
    try {
      await login(email.trim(), password);
    } catch {
      // The store surfaces the message; nothing further to do here.
    }
  };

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
            Welcome back
          </Text>
          <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing.xs }}>
            Sign in to your MultiVault account.
          </Text>

          <View style={{ marginTop: theme.spacing.xxl, gap: theme.spacing.base }}>
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              onBlur={() => setTouched(true)}
              error={emailError}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              placeholder="you@example.com"
            />

            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              placeholder="Your MultiVault password"
            />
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
            label="Sign in"
            size="lg"
            fullWidth
            loading={busy}
            disabled={!canSubmit}
            onPress={submit}
            style={{ marginTop: theme.spacing.lg }}
          />

          <Button
            label="Forgot your password?"
            variant="ghost"
            fullWidth
            onPress={() => navigation.navigate('ForgotPassword' as never)}
            style={{ marginTop: theme.spacing.xs }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  error: { flexDirection: 'row', alignItems: 'flex-start' },
  errorText: { flex: 1, marginLeft: 8 },
});
