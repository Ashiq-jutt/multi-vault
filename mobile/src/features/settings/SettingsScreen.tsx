import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import {
  Badge,
  Card,
  ConfirmDialog,
  Icon,
  ListRow,
  Screen,
  ServiceAvatar,
  Text,
} from '@/design-system/components';
import { useAuthStore } from '@/stores/auth.store';
import { useSecurityScore, useSubscription, useUnreadNotificationCount } from '@/hooks/queries';
import { PRIVACY_URL, SUPPORT_URL, TERMS_URL } from '@/config/env';
import { haptics } from '@/services/haptics';

export function SettingsScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { data: subscription } = useSubscription();
  const { data: score } = useSecurityScore();
  const { data: unread } = useUnreadNotificationCount();

  const [confirmLogout, setConfirmLogout] = useState(false);

  const planTone =
    subscription?.plan === 'TEAM' ? 'primary' : subscription?.plan === 'PRO' ? 'success' : 'neutral';

  return (
    <Screen scrollable>
      <View style={{ paddingTop: theme.spacing.sm }}>
        <Text variant="display">Settings</Text>
      </View>

      {/* Profile */}
      <Card
        onPress={() => navigation.navigate('Profile')}
        style={[styles.profile, { marginTop: theme.spacing.lg }]}>
        <ServiceAvatar iconKey="user" color={theme.colors.primary} label={user?.displayName} size={52} />
        <View style={{ flex: 1, marginLeft: theme.spacing.base }}>
          <Text variant="heading" numberOfLines={1}>
            {user?.displayName ?? 'Your account'}
          </Text>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {user?.email}
          </Text>
          <Badge
            label={`${subscription?.plan ?? 'FREE'} plan`}
            tone={planTone}
            style={{ marginTop: 6 }}
          />
        </View>
        <Icon name="chevron-right" size={18} color={theme.colors.textTertiary} />
      </Card>

      {/* Security summary */}
      <Card
        onPress={() => navigation.navigate('SecurityCenter')}
        style={{ marginTop: theme.spacing.sm }}>
        <View style={styles.securityRow}>
          <View
            style={[
              styles.scoreBadge,
              {
                backgroundColor:
                  (score?.score ?? 0) >= 70 ? theme.colors.successMuted : theme.colors.warningMuted,
                borderRadius: theme.radius.md,
              },
            ]}>
            <Text
              variant="heading"
              color={(score?.score ?? 0) >= 70 ? theme.colors.success : theme.colors.warning}>
              {score?.score ?? '—'}
            </Text>
          </View>
          <View style={{ flex: 1, marginLeft: theme.spacing.base }}>
            <Text variant="subheading">Security Center</Text>
            <Text variant="caption" color="textSecondary" numberOfLines={2}>
              {score?.recommendations[0] ?? 'Your account protection looks solid.'}
            </Text>
          </View>
          <Icon name="chevron-right" size={18} color={theme.colors.textTertiary} />
        </View>
      </Card>

      <Section title="Account">
        <Card padded={false}>
          <ListRow
            title="Devices"
            icon="smartphone"
            showChevron
            onPress={() => navigation.navigate('Devices')}
          />
          <ListRow
            title="Notifications"
            icon="bell"
            right={
              unread && unread.count > 0 ? (
                <Badge label={String(unread.count)} tone="danger" />
              ) : undefined
            }
            showChevron
            onPress={() => navigation.navigate('NotificationSettings')}
          />
          <ListRow
            title="Subscription"
            subtitle={`${subscription?.plan ?? 'FREE'} · ${subscription?.usage?.instances ?? 0} instances`}
            icon="credit-card"
            showChevron
            onPress={() => navigation.navigate('Subscription')}
          />
        </Card>
      </Section>

      <Section title="Data">
        <Card padded={false}>
          <ListRow
            title="Sync"
            subtitle="Keep names, icons and spaces in step across devices"
            icon="cloud"
            showChevron
            onPress={() => navigation.navigate('SyncSettings')}
          />
          <ListRow
            title="Backup and restore"
            icon="archive"
            showChevron
            onPress={() => navigation.navigate('BackupRestore')}
          />
          <ListRow
            title="Shared instances"
            icon="share"
            showChevron
            onPress={() => navigation.navigate('Sharing')}
          />
          <ListRow
            title="Storage"
            subtitle="See what each instance keeps on this device"
            icon="layers"
            showChevron
            onPress={() => navigation.navigate('StorageSettings')}
          />
        </Card>
      </Section>

      <Section title="App">
        <Card padded={false}>
          <ListRow
            title="Appearance"
            icon="eye"
            showChevron
            onPress={() => navigation.navigate('Appearance')}
          />
          <ListRow
            title="Privacy"
            icon="shield"
            showChevron
            onPress={() => navigation.navigate('Privacy')}
          />
        </Card>
      </Section>

      <Section title="Support">
        <Card padded={false}>
          <ListRow
            title="Help"
            icon="info"
            showChevron
            onPress={() => void Linking.openURL(SUPPORT_URL)}
          />
          <ListRow
            title="Terms of Service"
            icon="book-open"
            showChevron
            onPress={() => void Linking.openURL(TERMS_URL)}
          />
          <ListRow
            title="Privacy Policy"
            icon="lock"
            showChevron
            onPress={() => void Linking.openURL(PRIVACY_URL)}
          />
          <ListRow
            title="About MultiVault"
            icon="vault"
            showChevron
            onPress={() => navigation.navigate('About')}
          />
        </Card>
      </Section>

      <Card padded={false} style={{ marginTop: theme.spacing.xl }}>
        <ListRow title="Sign out" icon="key" destructive onPress={() => setConfirmLogout(true)} />
      </Card>

      <Text
        variant="caption"
        color="textTertiary"
        align="center"
        style={{ marginTop: theme.spacing.lg }}>
        MultiVault never stores passwords for other services.
      </Text>

      <ConfirmDialog
        visible={confirmLogout}
        icon="lock"
        destructive
        title="Sign out of MultiVault?"
        message="Your instances and their sessions stay on this device."
        details={[
          'This device is signed out of your MultiVault account',
          'Instance session data on this device is kept, unless you clear it',
          'Nothing about your third-party accounts changes',
        ]}
        confirmLabel="Sign out"
        onConfirm={() => {
          haptics.warning();
          setConfirmLogout(false);
          void logout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />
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
  profile: { flexDirection: 'row', alignItems: 'center' },
  securityRow: { flexDirection: 'row', alignItems: 'center' },
  scoreBadge: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
});
