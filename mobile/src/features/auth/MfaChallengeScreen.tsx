import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

type TextInputHandle = React.ComponentRef<typeof TextInput>;
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@/design-system/theme';
import { Button, Icon, Screen, Text } from '@/design-system/components';
import { useAuthStore } from '@/stores/auth.store';
import { haptics } from '@/services/haptics';

const CODE_LENGTH = 6;

export function MfaChallengeScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { submitMfaCode, cancelMfa, busy, error } = useAuthStore();

  const inputRef = useRef<TextInputHandle>(null);
  const [code, setCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  const submit = async (value: string) => {
    try {
      await submitMfaCode(value);
      haptics.success();
    } catch {
      haptics.error();
      setCode('');
    }
  };

  const handleChange = (value: string) => {
    const cleaned = useRecoveryCode
      ? value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 9)
      : value.replace(/\D/g, '').slice(0, CODE_LENGTH);

    setCode(cleaned);
    // Auto-submit a full TOTP code; recovery codes need an explicit confirm.
    if (!useRecoveryCode && cleaned.length === CODE_LENGTH) void submit(cleaned);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Button
          label="Cancel"
          variant="ghost"
          size="sm"
          onPress={() => {
            cancelMfa();
            navigation.goBack();
          }}
        />
      </View>

      <View style={styles.body}>
        <View
          style={[
            styles.badge,
            { backgroundColor: theme.colors.primaryMuted, borderRadius: theme.radius.xxl },
          ]}>
          <Icon name="shield-check" size={32} color={theme.colors.primary} />
        </View>

        <Text variant="title" align="center" style={{ marginTop: theme.spacing.lg }}>
          Two-factor verification
        </Text>
        <Text
          variant="bodySmall"
          color="textSecondary"
          align="center"
          style={{ marginTop: theme.spacing.sm, maxWidth: 320 }}>
          {useRecoveryCode
            ? 'Enter one of the recovery codes you saved when you set up 2FA.'
            : 'Enter the 6-digit code from your authenticator app.'}
        </Text>

        {/* A single hidden input drives the visible boxes, so paste and the OS
            SMS/keychain autofill both keep working. */}
        <TextInput
          ref={inputRef}
          value={code}
          onChangeText={handleChange}
          keyboardType={useRecoveryCode ? 'default' : 'number-pad'}
          autoComplete={useRecoveryCode ? 'off' : 'one-time-code'}
          textContentType={useRecoveryCode ? 'none' : 'oneTimeCode'}
          autoFocus
          maxLength={useRecoveryCode ? 9 : CODE_LENGTH}
          style={styles.hiddenInput}
          accessibilityLabel="Verification code"
        />

        {useRecoveryCode ? (
          <View
            style={[
              styles.recoveryBox,
              {
                borderColor: theme.colors.border,
                borderRadius: theme.radius.md,
                marginTop: theme.spacing.xl,
              },
            ]}>
            <Text variant="mono" align="center">
              {code || 'XXXX-XXXX'}
            </Text>
          </View>
        ) : (
          <View style={[styles.boxes, { marginTop: theme.spacing.xl }]}>
            {Array.from({ length: CODE_LENGTH }).map((_, index) => (
              <View
                key={index}
                style={[
                  styles.box,
                  {
                    borderColor:
                      index === code.length
                        ? theme.colors.primary
                        : error
                          ? theme.colors.danger
                          : theme.colors.border,
                    borderRadius: theme.radius.md,
                    backgroundColor: theme.colors.surface,
                  },
                ]}>
                <Text variant="title">{code[index] ?? ''}</Text>
              </View>
            ))}
          </View>
        )}

        {error ? (
          <Text
            variant="caption"
            color="danger"
            align="center"
            accessibilityLiveRegion="assertive"
            style={{ marginTop: theme.spacing.md }}>
            {error}
          </Text>
        ) : null}

        {useRecoveryCode ? (
          <Button
            label="Verify"
            size="lg"
            fullWidth
            loading={busy}
            disabled={code.length < 8 || busy}
            onPress={() => void submit(code)}
            style={{ marginTop: theme.spacing.lg }}
          />
        ) : null}

        <Button
          label={useRecoveryCode ? 'Use authenticator code' : 'Use a recovery code'}
          variant="ghost"
          onPress={() => {
            setUseRecoveryCode((value) => !value);
            setCode('');
            inputRef.current?.focus();
          }}
          style={{ marginTop: theme.spacing.base }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'flex-start' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  boxes: { flexDirection: 'row', gap: 8 },
  box: { width: 46, height: 56, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  recoveryBox: { paddingVertical: 16, paddingHorizontal: 24, borderWidth: 1.5, minWidth: 200 },
});
