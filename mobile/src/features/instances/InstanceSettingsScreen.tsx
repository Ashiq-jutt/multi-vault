import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/design-system/theme';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Icon,
  Input,
  ListRow,
  LoadingState,
  ServiceAvatar,
  Screen,
  Switch,
  Text,
} from '@/design-system/components';
import { useInstance, useSpaces, useUpdateInstance, queryKeys } from '@/hooks/queries';
import { instancesApi } from '@/services/api/endpoints/instances.api';
import { partitions } from '@/runtime/partition';
import { haptics } from '@/services/haptics';
import type { RootStackParamList } from '@/navigation/types';

export function InstanceSettingsScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const queryClient = useQueryClient();
  const route = useRoute<RouteProp<RootStackParamList, 'InstanceSettings'>>();
  const { instanceId } = route.params;

  const { data: instance, isLoading } = useInstance(instanceId);
  const { data: spaces = [] } = useSpaces();
  const updateInstance = useUpdateInstance();

  const [label, setLabel] = useState('');
  const [accountLabel, setAccountLabel] = useState('');
  const [storageBytes, setStorageBytes] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!instance) return;
    setLabel(instance.label);
    setAccountLabel(instance.accountLabel ?? '');
    void partitions.getStorageSize(instance.partitionKey).then(setStorageBytes);
  }, [instance]);

  if (isLoading || !instance) return <LoadingState label="Loading instance" />;

  const settings = instance.settings;

  const patchSettings = async (patch: Record<string, unknown>) => {
    await instancesApi.updateSettings(instance.id, patch as never);
    void queryClient.invalidateQueries({ queryKey: queryKeys.instance(instance.id) });
  };

  const saveIdentity = () => {
    updateInstance.mutate({
      id: instance.id,
      patch: { label: label.trim(), accountLabel: accountLabel.trim() || null },
    });
    haptics.success();
  };

  const clearSession = async () => {
    setClearing(true);
    try {
      // Wipe the local partition first — that is the part MultiVault actually
      // controls — then drop the server-side encrypted backup, if any.
      await partitions.clear(instance.partitionKey);
      await instancesApi.clearSessionBackup(instance.id);
      setStorageBytes(0);
      haptics.success();
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  };

  return (
    <Screen scrollable={false} padded={false}>
      <View style={[styles.header, { padding: theme.spacing.base }]}>
        <Button
          label="Back"
          variant="ghost"
          size="sm"
          icon={<Icon name="arrow-left" size={16} color={theme.colors.primary} />}
          onPress={() => navigation.goBack()}
        />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.base, paddingBottom: theme.spacing.xxxl }}
        keyboardShouldPersistTaps="handled">
        <Card style={styles.identity}>
          <ServiceAvatar
            iconKey={instance.iconKey}
            color={instance.accentColor}
            label={instance.label}
            size={56}
          />
          <View style={{ marginLeft: theme.spacing.base, flex: 1 }}>
            <Text variant="heading" numberOfLines={1}>
              {instance.label}
            </Text>
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {instance.service?.name ?? instance.customUrl ?? 'Custom web service'}
            </Text>
            {instance.service?.isolationLevel && instance.service.isolationLevel !== 'FULL' ? (
              <Badge
                label={instance.service.isolationLevel === 'LIMITED' ? 'Limited isolation' : 'Hand-off only'}
                tone="warning"
                style={{ marginTop: 6 }}
              />
            ) : (
              <Badge label="Full isolation" tone="success" style={{ marginTop: 6 }} />
            )}
          </View>
        </Card>

        {instance.service?.limitationNote ? (
          <View
            style={[
              styles.note,
              {
                backgroundColor: theme.colors.warningMuted,
                borderRadius: theme.radius.md,
                padding: theme.spacing.md,
                marginTop: theme.spacing.md,
              },
            ]}>
            <Icon name="alert-triangle" size={16} color={theme.colors.warning} />
            <Text variant="caption" color="textSecondary" style={{ flex: 1, marginLeft: 8 }}>
              {instance.service.limitationNote}
            </Text>
          </View>
        ) : null}

        <Section title="Identity">
          <Input label="Instance name" value={label} onChangeText={setLabel} maxLength={80} />
          <Input
            label="Account label"
            value={accountLabel}
            onChangeText={setAccountLabel}
            placeholder="Optional note"
            autoCapitalize="none"
            maxLength={80}
            hint="A reminder for you. Never a password."
            containerStyle={{ marginTop: theme.spacing.md }}
          />
          <Button
            label="Save changes"
            onPress={saveIdentity}
            loading={updateInstance.isPending}
            disabled={
              label.trim() === instance.label &&
              accountLabel.trim() === (instance.accountLabel ?? '')
            }
            style={{ marginTop: theme.spacing.md }}
          />
        </Section>

        <Section title="Privacy">
          <Card padded={false}>
            <ListRow
              title="Require biometrics"
              subtitle="Verify before this instance opens"
              icon="fingerprint"
              right={
                <Switch
                  value={instance.requiresBiometric}
                  onValueChange={(value) =>
                    updateInstance.mutate({ id: instance.id, patch: { requiresBiometric: value } })
                  }
                />
              }
            />
            <ListRow
              title="Private instance"
              subtitle="Enables screenshot protection while open"
              icon="eye-off"
              right={
                <Switch
                  value={instance.isPrivate}
                  onValueChange={(value) =>
                    updateInstance.mutate({ id: instance.id, patch: { isPrivate: value } })
                  }
                />
              }
            />
            <ListRow
              title="Hide from dashboard"
              subtitle="Still reachable from search and the quick switcher"
              icon="eye"
              right={
                <Switch
                  value={instance.isHidden}
                  onValueChange={(value) =>
                    updateInstance.mutate({ id: instance.id, patch: { isHidden: value } })
                  }
                />
              }
            />
            <ListRow
              title="Clear session on exit"
              subtitle="Wipes cookies and storage each time you close it"
              icon="refresh"
              right={
                <Switch
                  value={settings?.clearOnExit ?? false}
                  onValueChange={(value) => void patchSettings({ clearOnExit: value })}
                />
              }
            />
          </Card>
        </Section>

        <Section title="Browsing">
          <Card padded={false}>
            <ListRow
              title="Desktop mode"
              subtitle="Request the desktop version of the site"
              icon="monitor"
              right={
                <Switch
                  value={settings?.desktopMode ?? false}
                  onValueChange={(value) => void patchSettings({ desktopMode: value })}
                />
              }
            />
            <ListRow
              title="Block third-party cookies"
              subtitle="Reduces cross-site tracking inside this instance"
              icon="shield"
              right={
                <Switch
                  value={settings?.blockThirdPartyCookies ?? false}
                  onValueChange={(value) => void patchSettings({ blockThirdPartyCookies: value })}
                />
              }
            />
            <ListRow
              title="Autoplay media"
              icon="play"
              right={
                <Switch
                  value={settings?.mediaAutoplay ?? false}
                  onValueChange={(value) => void patchSettings({ mediaAutoplay: value })}
                />
              }
            />
            <ListRow
              title="Keep warm"
              subtitle="Faster switching, slightly more memory"
              icon="zap"
              right={
                <Switch
                  value={settings?.keepWarm ?? false}
                  onValueChange={(value) => void patchSettings({ keepWarm: value })}
                />
              }
            />
          </Card>
        </Section>

        <Section title="Storage">
          <Card>
            <View style={styles.storageRow}>
              <Text variant="body">Session data on this device</Text>
              <Text variant="body" color="textSecondary">
                {storageBytes === null
                  ? '—'
                  : storageBytes > 1024
                    ? `${(storageBytes / 1024 / 1024).toFixed(1)} MB`
                    : `${storageBytes} items`}
              </Text>
            </View>
            <Text variant="caption" color="textTertiary" style={{ marginTop: theme.spacing.sm }}>
              Cookies, local storage and cache for this instance only. Nothing here is
              shared with any other instance.
            </Text>
            <Button
              label="Clear session data"
              variant="secondary"
              onPress={() => setConfirmClear(true)}
              style={{ marginTop: theme.spacing.md }}
            />
          </Card>
        </Section>
      </ScrollView>

      <ConfirmDialog
        visible={confirmClear}
        icon="refresh"
        destructive
        title="Clear session data?"
        message="You will be signed out of this instance on this device and will need to sign in again."
        details={[
          'Removed here: cookies, local storage, cache, saved login',
          'Removed from MultiVault: the encrypted session backup, if you had one',
          'Not affected: your account with the service itself, and any session it holds server-side — end that from the service’s own security settings',
        ]}
        confirmLabel="Clear data"
        loading={clearing}
        onConfirm={() => void clearSession()}
        onCancel={() => setConfirmClear(false)}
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
  header: { paddingBottom: 0 },
  identity: { flexDirection: 'row', alignItems: 'center' },
  note: { flexDirection: 'row', alignItems: 'flex-start' },
  storageRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
