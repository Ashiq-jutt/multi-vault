import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import {
  Badge,
  Button,
  Card,
  Icon,
  LoadingState,
  Screen,
  Text,
} from '@/design-system/components';
import { useSubscription } from '@/hooks/queries';
import type { PlanLimits } from '@/types/domain';

const PLAN_COPY: Record<string, { tagline: string; highlights: string[] }> = {
  FREE: {
    tagline: 'Everything you need to try MultiVault.',
    highlights: ['Up to 5 instances', '3 spaces', 'Local-only storage', 'App lock and biometrics'],
  },
  PRO: {
    tagline: 'For anyone juggling more than a couple of accounts.',
    highlights: [
      'Unlimited instances and spaces',
      'Custom web services',
      'Cross-device sync',
      'Encrypted backup and restore',
      'End-to-end encrypted session sync',
    ],
  },
  TEAM: {
    tagline: 'Shared workspaces for people who work together.',
    highlights: [
      'Everything in Pro',
      'Share instances with permissions and expiry',
      'Up to 15 devices',
      'Access history for every share',
      'Priority support',
    ],
  },
};

function formatLimit(value: number): string {
  return value === -1 ? 'Unlimited' : String(value);
}

export function SubscriptionScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const { data, isLoading } = useSubscription();

  if (isLoading || !data) return <LoadingState label="Loading your plan" />;

  const usageRows: Array<{ label: string; used: number; limit: number }> = [
    { label: 'Instances', used: data.usage.instances ?? 0, limit: data.limits.maxInstances },
    { label: 'Spaces', used: data.usage.spaces ?? 0, limit: data.limits.maxSpaces },
    { label: 'Devices', used: data.usage.devices ?? 0, limit: data.limits.maxDevices },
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
          Subscription
        </Text>
      </View>

      <Card style={{ marginTop: theme.spacing.lg }}>
        <View style={styles.planHeader}>
          <View style={styles.flex}>
            <Text variant="overline" color="textTertiary">
              Current plan
            </Text>
            <Text variant="title" style={{ marginTop: 2 }}>
              {data.plan}
            </Text>
          </View>
          <Badge
            label={data.status === 'ACTIVE' ? 'Active' : data.status}
            tone={data.status === 'ACTIVE' ? 'success' : 'warning'}
          />
        </View>

        <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing.sm }}>
          {PLAN_COPY[data.plan]?.tagline}
        </Text>

        {data.currentPeriodEnd ? (
          <Text variant="caption" color="textTertiary" style={{ marginTop: theme.spacing.xs }}>
            Renews {new Date(data.currentPeriodEnd).toLocaleDateString()}
          </Text>
        ) : null}
      </Card>

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.xl }}>
        Usage
      </Text>

      <Card style={{ marginTop: theme.spacing.sm }}>
        {usageRows.map((row, index) => {
          const unlimited = row.limit === -1;
          const ratio = unlimited ? 0 : Math.min(1, row.used / Math.max(row.limit, 1));
          const nearLimit = !unlimited && ratio >= 0.8;

          return (
            <View key={row.label} style={{ marginTop: index === 0 ? 0 : theme.spacing.base }}>
              <View style={styles.usageRow}>
                <Text variant="body">{row.label}</Text>
                <Text variant="body" color={nearLimit ? 'warning' : 'textSecondary'}>
                  {row.used} / {formatLimit(row.limit)}
                </Text>
              </View>
              {!unlimited ? (
                <View
                  style={[
                    styles.track,
                    { backgroundColor: theme.colors.surfaceSunken, marginTop: theme.spacing.xs },
                  ]}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${ratio * 100}%`,
                        backgroundColor: nearLimit ? theme.colors.warning : theme.colors.primary,
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </Card>

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.xl }}>
        Plans
      </Text>

      {(['FREE', 'PRO', 'TEAM'] as const).map((plan) => {
        const current = data.plan === plan;
        return (
          <Card
            key={plan}
            style={[
              styles.planCard,
              {
                marginTop: theme.spacing.sm,
                borderColor: current ? theme.colors.primary : theme.colors.border,
                borderWidth: current ? 2 : StyleSheet.hairlineWidth,
              },
            ]}>
            <View style={styles.planHeader}>
              <Text variant="heading">{plan}</Text>
              {current ? <Badge label="Your plan" tone="primary" /> : null}
            </View>

            <Text variant="caption" color="textSecondary" style={{ marginTop: 4 }}>
              {PLAN_COPY[plan].tagline}
            </Text>

            <View style={{ marginTop: theme.spacing.md }}>
              {PLAN_COPY[plan].highlights.map((highlight) => (
                <View key={highlight} style={styles.highlight}>
                  <Icon name="check" size={14} color={theme.colors.success} />
                  <Text variant="caption" color="textSecondary" style={{ flex: 1, marginLeft: 8 }}>
                    {highlight}
                  </Text>
                </View>
              ))}
            </View>

            {!current ? (
              <Button
                label={`Upgrade to ${plan}`}
                fullWidth
                onPress={() => {
                  // Purchases go through the platform store; the receipt is then
                  // verified server-side before any entitlement is granted.
                }}
                style={{ marginTop: theme.spacing.md }}
              />
            ) : null}
          </Card>
        );
      })}

      <Text
        variant="caption"
        color="textTertiary"
        align="center"
        style={{ marginTop: theme.spacing.lg }}>
        Purchases are handled by the App Store or Google Play and verified with them
        before any feature unlocks. Manage or cancel from your store account.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  planHeader: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  usageRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  planCard: {},
  highlight: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
});
