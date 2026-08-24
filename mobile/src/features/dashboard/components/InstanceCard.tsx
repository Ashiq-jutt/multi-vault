import React, { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/design-system/theme';
import { Badge, Card, Icon, ServiceAvatar, Text } from '@/design-system/components';
import { haptics } from '@/services/haptics';
import type { AppInstance } from '@/types/domain';

export type InstanceCardProps = {
  instance: AppInstance;
  layout: 'grid' | 'list';
  onPress: () => void;
  onLongPress: () => void;
  onToggleFavorite: () => void;
  isWarm?: boolean;
};

/** "3 minutes ago" / "Yesterday" without pulling in a date library. */
function formatRelative(iso: string | null): string {
  if (!iso) return 'Never opened';
  const elapsed = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(elapsed / 60_000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const InstanceCard = memo(function InstanceCard({
  instance,
  layout,
  onPress,
  onLongPress,
  onToggleFavorite,
  isWarm = false,
}: InstanceCardProps) {
  const theme = useTheme();

  const serviceName = instance.service?.name ?? 'Custom web service';

  // Surfaces the honest capability badge straight from the catalog, so a limited
  // service never looks identical to a fully isolated one.
  const limitation = useMemo(() => {
    const level = instance.service?.isolationLevel;
    if (!level || level === 'FULL') return null;
    return level === 'LIMITED'
      ? { label: 'Limited', tone: 'warning' as const }
      : { label: 'Hand-off', tone: 'neutral' as const };
  }, [instance.service?.isolationLevel]);

  const accessibilityLabel = [
    instance.label,
    serviceName,
    instance.accountLabel,
    instance.isFavorite ? 'Favourite' : null,
    instance.requiresBiometric ? 'Locked' : null,
    formatRelative(instance.lastUsedAt),
  ]
    .filter(Boolean)
    .join(', ');

  const favoriteButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={instance.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
      hitSlop={theme.hitSlop}
      onPress={() => {
        haptics.selection();
        onToggleFavorite();
      }}>
      <Icon
        name="star"
        size={18}
        filled={instance.isFavorite}
        color={instance.isFavorite ? theme.colors.accent : theme.colors.textTertiary}
      />
    </Pressable>
  );

  const statusRow = (
    <View style={styles.statusRow}>
      {instance.requiresBiometric || instance.isPrivate ? (
        <Icon
          name="lock"
          size={12}
          color={theme.colors.textTertiary}
          strokeWidth={1.8}
        />
      ) : null}
      {isWarm ? (
        <View style={[styles.warmDot, { backgroundColor: theme.colors.success }]} />
      ) : null}
      <Text variant="caption" color="textTertiary" numberOfLines={1}>
        {formatRelative(instance.lastUsedAt)}
      </Text>
    </View>
  );

  if (layout === 'list') {
    return (
      <Card
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityLabel={accessibilityLabel}
        style={styles.listCard}>
        <ServiceAvatar
          iconKey={instance.iconKey}
          color={instance.accentColor}
          label={instance.label}
          size={40}
        />

        <View style={[styles.listBody, { marginLeft: theme.spacing.md }]}>
          <View style={styles.titleRow}>
            <Text variant="subheading" numberOfLines={1} style={styles.flex}>
              {instance.label}
            </Text>
            {limitation ? <Badge label={limitation.label} tone={limitation.tone} /> : null}
          </View>

          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {serviceName}
            {instance.accountLabel ? ` · ${instance.accountLabel}` : ''}
          </Text>

          {statusRow}
        </View>

        {favoriteButton}
      </Card>
    );
  }

  return (
    <Card
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityLabel={accessibilityLabel}
      style={styles.gridCard}>
      <View style={styles.gridHeader}>
        <ServiceAvatar
          iconKey={instance.iconKey}
          color={instance.accentColor}
          label={instance.label}
          size={44}
        />
        {favoriteButton}
      </View>

      <Text
        variant="subheading"
        numberOfLines={1}
        style={{ marginTop: theme.spacing.md }}>
        {instance.label}
      </Text>

      <Text variant="caption" color="textSecondary" numberOfLines={1} style={{ marginTop: 2 }}>
        {instance.accountLabel ?? serviceName}
      </Text>

      <View style={[styles.gridFooter, { marginTop: theme.spacing.sm }]}>
        {statusRow}
        {limitation ? <Badge label={limitation.label} tone={limitation.tone} /> : null}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  gridCard: { flex: 1, minHeight: 148 },
  gridHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  gridFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listCard: { flexDirection: 'row', alignItems: 'center' },
  listBody: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  warmDot: { width: 6, height: 6, borderRadius: 3 },
  flex: { flex: 1 },
});
