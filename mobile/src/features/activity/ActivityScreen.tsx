import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useTheme } from '@/design-system/theme';
import {
  Card,
  EmptyState,
  Icon,
  IconName,
  Screen,
  Skeleton,
  Text,
} from '@/design-system/components';
import { useActivity, useActivitySummary } from '@/hooks/queries';
import { haptics } from '@/services/haptics';
import type { ActivityEvent } from '@/types/domain';

const CATEGORY_FILTERS = [
  { value: undefined, label: 'All' },
  { value: 'SECURITY', label: 'Security' },
  { value: 'INSTANCE', label: 'Instances' },
  { value: 'AUTH', label: 'Sign-ins' },
  { value: 'DEVICE', label: 'Devices' },
  { value: 'SHARING', label: 'Sharing' },
  { value: 'SYNC', label: 'Sync' },
  { value: 'BACKUP', label: 'Backup' },
] as const;

const CATEGORY_ICONS: Record<string, IconName> = {
  AUTH: 'key',
  INSTANCE: 'layers',
  SPACE: 'folder',
  SECURITY: 'shield',
  SYNC: 'cloud',
  BACKUP: 'archive',
  SHARING: 'share',
  SUBSCRIPTION: 'credit-card',
  DEVICE: 'smartphone',
  SYSTEM: 'info',
};

function groupByDay(events: ActivityEvent[]) {
  const groups = new Map<string, ActivityEvent[]>();
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86_400_000).toDateString();

  events.forEach((event) => {
    const date = new Date(event.createdAt).toDateString();
    const label =
      date === today
        ? 'Today'
        : date === yesterday
          ? 'Yesterday'
          : new Date(event.createdAt).toLocaleDateString(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            });
    const bucket = groups.get(label) ?? [];
    bucket.push(event);
    groups.set(label, bucket);
  });

  // Flattened into a single list so FlashList can virtualise headers and rows together.
  return [...groups.entries()].flatMap(([label, items]) => [
    { type: 'header' as const, label },
    ...items.map((event) => ({ type: 'event' as const, event })),
  ]);
}

export function ActivityScreen() {
  const theme = useTheme();
  const [category, setCategory] = useState<string | undefined>(undefined);

  const { data, isLoading, isError, refetch, isRefetching } = useActivity({ category, limit: 60 });
  const { data: summary } = useActivitySummary(30);

  const rows = useMemo(() => groupByDay(data?.items ?? []), [data]);

  const severityColor = (severity: ActivityEvent['severity']) =>
    severity === 'CRITICAL'
      ? theme.colors.danger
      : severity === 'WARNING'
        ? theme.colors.warning
        : theme.colors.textSecondary;

  const header = (
    <View style={{ paddingTop: theme.spacing.sm }}>
      <Text variant="display">Activity</Text>
      <Text variant="bodySmall" color="textSecondary" style={{ marginTop: 2 }}>
        Everything that happened to your MultiVault account.
      </Text>

      {summary ? (
        <Card style={{ marginTop: theme.spacing.base }}>
          <View style={styles.summaryRow}>
            <SummaryStat label="Events" value={summary.total} color={theme.colors.text} />
            <SummaryStat
              label="Warnings"
              value={summary.bySeverity.WARNING ?? 0}
              color={theme.colors.warning}
            />
            <SummaryStat
              label="Critical"
              value={summary.bySeverity.CRITICAL ?? 0}
              color={theme.colors.danger}
            />
          </View>
          <Text variant="caption" color="textTertiary" style={{ marginTop: theme.spacing.sm }}>
            Last 30 days. MultiVault records its own events only — never what you do
            inside an instance.
          </Text>
        </Card>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.filters, { marginTop: theme.spacing.base }]}>
        {CATEGORY_FILTERS.map((filter) => {
          const selected = category === filter.value;
          return (
            <Pressable
              key={filter.label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={filter.label}
              onPress={() => {
                haptics.selection();
                setCategory(filter.value);
              }}
              style={[
                styles.filterChip,
                {
                  backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
                  borderColor: selected ? theme.colors.primary : theme.colors.border,
                  borderRadius: theme.radius.pill,
                },
              ]}>
              <Text variant="caption" color={selected ? theme.colors.onPrimary : 'textSecondary'}>
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  if (isError) {
    return (
      <Screen>
        {header}
        <EmptyState
          icon="alert-circle"
          title="Could not load your activity"
          actionLabel="Try again"
          onAction={() => void refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: theme.spacing.base }}>{header}</View>

      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.md }}>
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} height={64} radius={theme.radius.md} />
          ))}
        </View>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="pulse"
          title="Nothing here yet"
          description="Sign-ins, new devices, instance changes and security events will appear here."
        />
      ) : (
        <FlashList
          data={rows}
          estimatedItemSize={72}
          keyExtractor={(item, index) =>
            item.type === 'header' ? `h-${item.label}` : `e-${item.event.id}-${index}`
          }
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          contentContainerStyle={{ paddingHorizontal: theme.spacing.base, paddingBottom: 96 }}
          renderItem={({ item }) =>
            item.type === 'header' ? (
              <Text
                variant="overline"
                color="textTertiary"
                style={{ marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm }}>
                {item.label}
              </Text>
            ) : (
              <View style={[styles.eventRow, { paddingVertical: theme.spacing.sm }]}>
                <View
                  style={[
                    styles.eventIcon,
                    {
                      backgroundColor:
                        item.event.severity === 'CRITICAL'
                          ? theme.colors.dangerMuted
                          : item.event.severity === 'WARNING'
                            ? theme.colors.warningMuted
                            : theme.colors.surfaceSunken,
                      borderRadius: theme.radius.sm,
                    },
                  ]}>
                  <Icon
                    name={CATEGORY_ICONS[item.event.category] ?? 'info'}
                    size={16}
                    color={severityColor(item.event.severity)}
                  />
                </View>

                <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                  <Text variant="body" numberOfLines={1}>
                    {item.event.title}
                  </Text>
                  {item.event.description ? (
                    <Text variant="caption" color="textSecondary" numberOfLines={2}>
                      {item.event.description}
                    </Text>
                  ) : null}
                  <Text variant="caption" color="textTertiary" style={{ marginTop: 2 }}>
                    {new Date(item.event.createdAt).toLocaleTimeString(undefined, {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              </View>
            )
          }
        />
      )}
    </Screen>
  );
}

function SummaryStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="title" color={color}>
        {value}
      </Text>
      <Text variant="caption" color="textTertiary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryRow: { flexDirection: 'row', justifyContent: 'space-around' },
  stat: { alignItems: 'center' },
  filters: { gap: 8, paddingRight: 16 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: StyleSheet.hairlineWidth },
  eventRow: { flexDirection: 'row', alignItems: 'flex-start' },
  eventIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
