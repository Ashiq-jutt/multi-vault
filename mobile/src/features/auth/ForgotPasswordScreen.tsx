import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@/design-system/theme';
import { Button, Icon, Input, Screen, Text } from '@/design-system/components';
import { authApi } from '@/services/api/endpoints/auth.api';

export function ForgotPasswordScreen() {
  const theme = useTheme();
  const navigation = useNavigation();

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await authApi.forgotPassword(email.trim());
    } catch {
      // The API responds identically whether or not the address is registered,
      // and so does this screen — anything else would leak who has an account.
    } finally {
      setBusy(false);
      setSent(true);
    }
  };

  if (sent) {
    return (
      <Screen edges={['top', 'bottom']}>
        <View style={styles.center}>
          <View
            style={[
              styles.badge,
              { backgroundColor: theme.colors.successMuted, borderRadius: theme.radius.xxl },
            ]}>
            <Icon name="mail" size={32} color={theme.colors.success} />
          </View>

          <Text variant="title" align="center" style={{ marginTop: theme.spacing.lg }}>
            Check your email
          </Text>
          <Text
            variant="bodySmall"
            color="textSecondary"
            align="center"
            style={{ marginTop: theme.spacing.sm, maxWidth: 320 }}>
            If an account exists for {email}, we have sent a reset link. It expires in
            30 minutes, and using it signs out every device.
          </Text>

          <Button
            label="Back to sign in"
            size="lg"
            onPress={() => navigation.navigate('SignIn' as never)}
            style={{ marginTop: theme.spacing.xl }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <Button
        label="Back"
        variant="ghost"
        size="sm"
        icon={<Icon name="arrow-left" size={16} color={theme.colors.primary} />}
        onPress={() => navigation.goBack()}
      />

      <Text variant="display" style={{ marginTop: theme.spacing.xl }}>
        Reset your password
      </Text>
      <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing.xs }}>
        We will email you a link to set a new MultiVault password.
      </Text>

      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        placeholder="you@example.com"
        containerStyle={{ marginTop: theme.spacing.xl }}
      />

      <Button
        label="Send reset link"
        size="lg"
        fullWidth
        loading={busy}
        disabled={!valid || busy}
        onPress={submit}
        style={{ marginTop: theme.spacing.lg }}
      />

      <Text variant="caption" color="textTertiary" style={{ marginTop: theme.spacing.base }}>
        Resetting your MultiVault password does not affect any account you use inside
        an instance — those stay exactly as they are.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
});
