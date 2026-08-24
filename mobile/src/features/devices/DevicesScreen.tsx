import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Icon,
  LoadingState,
  Screen,
  Text,
} from '@/design-system/components';
import { useDevices, useRevokeDevice } from '@/hooks/queries';
import { devicesApi } from '@/services/api/endpoints/workspace.api';
import { useAuthStore } from '@/stores/auth.store';
import { haptics } from '@/services/haptics';
import type { Device } from '@/types/domain';

function relativeTime(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 2) return 'Active now';
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

export function DevicesScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();

  const { data: devices, isLoading, isError, refetch, isRefetching } = useDevices();
  const revokeDevice = useRevokeDevice();
  const logout = useAuthStore((state) => state.logout);

  const [revokeTarget, setRevokeTarget] = useState<Device | null>(null);
  const [revokeOthers, setRevokeOthers] = useState(false);
  const [busy, setBusy] = useState(false);

  if (isLoading) return <LoadingState label="Loading devices" />;

  if (isError) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle"
          title="Could not load devices"
          actionLabel="Try again"
          onAction={() => void refetch()}
        />
      </Screen>
    );
  }

  const others = devices?.filter((device) => !device.isCurrent) ?? [];

  return (
    <Screen scrollable refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={{ paddingTop: theme.spacing.sm }}>
        <Button
          label="Back"
          variant="ghost"
          size="sm"
          icon={<Icon name="arrow-left" size={16} color={theme.colors.primary} />}
          onPress={() => navigation.goBack()}
        />
        <Text variant="display" style={{ marginTop: theme.spacing.md }}>
          Devices
        </Text>
        <Text variant="bodySmall" color="textSecondary" style={{ marginTop: 2 }}>
          Every device signed in to your MultiVault account.
        </Text>
      </View>

      {/* This distinction matters, and the app states it rather than blurring it. */}
      <Card style={{ marginTop: theme.spacing.base }}>
        <View style={styles.noteRow}>
          <Icon name="info" size={16} color={theme.colors.info} />
          <Text variant="caption" color="textSecondary" style={{ flex: 1, marginLeft: 8 }}>
            This list covers MultiVault only. To see devices signed in to Instagram,
            Google or any other service, use that service's own security settings —
            MultiVault has no visibility into them and will not invent a list.
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: theme.spacing.lg }}>
        {devices?.map((device) => (
          <Card key={device.id} style={{ marginBottom: theme.spacing.sm }}>
            <View style={styles.deviceRow}>
              <View
                style={[
                  styles.deviceIcon,
                  {
                    backgroundColor: device.isCurrent
                      ? theme.colors.successMuted
                      : theme.colors.surfaceSunken,
                    borderRadius: theme.radius.md,
                  },
                ]}>
                <Icon
                  name="smartphone"
                  size={20}
                  color={device.isCurrent ? theme.colors.success : theme.colors.textSecondary}
                />
              </View>

              <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                <View style={styles.nameRow}>
                  <Text variant="subheading" numberOfLines={1} style={styles.flex}>
                    {device.name}
                  </Text>
                  {device.isCurrent ? <Badge label="This device" tone="success" /> : null}
                </View>

                <Text variant="caption" color="textSecondary" numberOfLines={1}>
                  {[device.model, device.platform, device.osVersion && `iOS/Android ${device.osVersion}`]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Text variant="caption" color="textTertiary" style={{ marginTop: 2 }}>
                  {relativeTime(device.lastActiveAt)}
                  {device.lastIp ? ` · ${device.lastIp}` : ''}
                  {` · ${device.activeSessions} active session${device.activeSessions === 1 ? '' : 's'}`}
                </Text>
              </View>
            </View>

            {!device.isCurrent ? (
              <Button
                label="Sign out this device"
                variant="secondary"
                size="sm"
                onPress={() => setRevokeTarget(device)}
                style={{ marginTop: theme.spacing.md }}
              />
            ) : null}
          </Card>
        ))}
      </View>

      {others.length > 0 ? (
        <Button
          label={`Sign out all ${others.length} other device${others.length === 1 ? '' : 's'}`}
          variant="danger"
          fullWidth
          onPress={() => setRevokeOthers(true)}
          style={{ marginTop: theme.spacing.base }}
        />
      ) : null}

      <ConfirmDialog
        visible={revokeTarget !== null}
        icon="lock"
        destructive
        title={`Sign out “${revokeTarget?.name}”?`}
        message="That device will need to sign in again with your password."
        details={[
          'Its sessions are revoked immediately, not at the next token expiry',
          'Instances already open on that device close on the next action',
          'Nothing about your third-party accounts changes',
        ]}
        confirmLabel="Sign out"
        loading={revokeDevice.isPending}
        onConfirm={async () => {
          if (!revokeTarget) return;
          await revokeDevice.mutateAsync(revokeTarget.id);
          setRevokeTarget(null);
          haptics.success();
        }}
        onCancel={() => setRevokeTarget(null)}
      />

      <ConfirmDialog
        visible={revokeOthers}
        icon="shield"
        destructive
        title="Sign out every other device?"
        message="Use this if you think someone else has access to your account."
        details={[
          `${others.length} device${others.length === 1 ? '' : 's'} will be signed out immediately`,
          'This device stays signed in',
          'Consider changing your password afterwards',
        ]}
        confirmLabel="Sign out others"
        loading={busy}
        onConfirm={async () => {
          setBusy(true);
          try {
            await devicesApi.revokeOthers();
            await refetch();
            haptics.success();
          } finally {
            setBusy(false);
            setRevokeOthers(false);
          }
        }}
        onCancel={() => setRevokeOthers(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  noteRow: { flexDirection: 'row', alignItems: 'flex-start' },
  deviceRow: { flexDirection: 'row', alignItems: 'flex-start' },
  deviceIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1 },
});
