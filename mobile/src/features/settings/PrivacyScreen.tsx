import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import { Button, Card, Icon, ListRow, Screen, Switch, Text } from '@/design-system/components';
import { usePreferences, useUpdatePreferences } from '@/hooks/queries';
import { screenSecurity } from '@/services/security/screen-security';
import { usersApi } from '@/services/api/endpoints/workspace.api';
import { haptics } from '@/services/haptics';

/**
 * Privacy settings, plus a plain statement of what MultiVault does and does not
 * hold. The commitments listed here are the ones enforced in code — see
 * docs/05-security.md §6.
 */
export function PrivacyScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();

  const { data: preferences } = usePreferences();
  const updatePreferences = useUpdatePreferences();

  const [enforceable, setEnforceable] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);

  useEffect(() => {
    void screenSecurity.isEnforceable().then(setEnforceable);
  }, []);

  const commitments = [
    {
      icon: 'key' as const,
      title: 'No third-party passwords',
      body: 'There is no field anywhere in MultiVault that can accept a password for another service. You sign in on each service’s own page, inside its isolated session.',
    },
    {
      icon: 'shield' as const,
      title: 'Your MFA is never touched',
      body: 'MultiVault does not intercept, proxy, autofill or bypass another service’s two-factor prompts.',
    },
    {
      icon: 'smartphone' as const,
      title: 'Sessions stay on your device',
      body: 'Cookies and local storage never leave this phone unless you switch on encrypted sync — and then they leave as ciphertext MultiVault cannot read.',
    },
    {
      icon: 'eye-off' as const,
      title: 'We do not watch what you do',
      body: 'No URLs, page titles, or anything from inside an instance is logged, analysed, or sent anywhere. MultiVault records that an instance was opened, never what was in it.',
    },
    {
      icon: 'info' as const,
      title: 'No invented data',
      body: 'Device and session lists for other services are shown only when that service’s official API provides them. If it does not, we link you to their security page rather than making a list up.',
    },
  ];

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
          Privacy
        </Text>
      </View>

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.xl }}>
        On this device
      </Text>

      <Card padded={false} style={{ marginTop: theme.spacing.sm }}>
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
          title="Anonymous usage analytics"
          subtitle="Event names and counts only. Never URLs, labels or content."
          icon="pulse"
          right={
            <Switch
              value={!(preferences?.analyticsOptOut ?? false)}
              onValueChange={(value) => updatePreferences.mutate({ analyticsOptOut: !value })}
            />
          }
        />
      </Card>

      {!enforceable ? (
        <View
          style={[
            styles.note,
            {
              backgroundColor: theme.colors.infoMuted,
              borderRadius: theme.radius.md,
              padding: theme.spacing.md,
              marginTop: theme.spacing.sm,
            },
          ]}>
          <Icon name="info" size={16} color={theme.colors.info} />
          <Text variant="caption" color="textSecondary" style={{ flex: 1, marginLeft: 8 }}>
            iOS gives no app the ability to block screenshots. MultiVault hides your
            content in the app switcher, which reduces exposure but does not prevent
            a deliberate capture.
          </Text>
        </View>
      ) : null}

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.xl }}>
        Our commitments
      </Text>

      {commitments.map((item) => (
        <Card key={item.title} style={{ marginTop: theme.spacing.sm }}>
          <View style={styles.commitment}>
            <Icon name={item.icon} size={18} color={theme.colors.primary} />
            <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
              <Text variant="subheading">{item.title}</Text>
              <Text variant="caption" color="textSecondary" style={{ marginTop: 4 }}>
                {item.body}
              </Text>
            </View>
          </View>
        </Card>
      ))}

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.xl }}>
        Your data
      </Text>

      <Card style={{ marginTop: theme.spacing.sm }}>
        <Text variant="subheading">Export everything we hold</Text>
        <Text variant="caption" color="textSecondary" style={{ marginTop: 4 }}>
          Your profile, spaces, instance configuration, devices and activity. Session
          data is not included because it is ciphertext we cannot decrypt.
        </Text>
        <Button
          label={exported ? 'Export ready' : 'Request export'}
          variant="secondary"
          loading={exporting}
          onPress={async () => {
            setExporting(true);
            try {
              await usersApi.exportData();
              setExported(true);
              haptics.success();
            } finally {
              setExporting(false);
            }
          }}
          style={{ marginTop: theme.spacing.md }}
        />
      </Card>

      <Card style={{ marginTop: theme.spacing.sm }}>
        <Text variant="subheading" color="danger">
          Delete your account
        </Text>
        <Text variant="caption" color="textSecondary" style={{ marginTop: 4 }}>
          Scheduled with a 30-day grace period — sign in again during that window to
          cancel. Your accounts with other services are unaffected; close those with
          each service directly.
        </Text>
        <Button
          label="Delete account"
          variant="secondary"
          onPress={() => navigation.navigate('Profile')}
          style={{ marginTop: theme.spacing.md }}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', alignItems: 'flex-start' },
  commitment: { flexDirection: 'row', alignItems: 'flex-start' },
});
