import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '@/design-system/theme';
import { BottomSheet, Input, ServiceAvatar, Text, Icon } from '@/design-system/components';
import { useFavoriteInstances, useRecentInstances } from '@/hooks/queries';
import type { AppInstance } from '@/types/domain';

export type QuickSwitchSheetProps = {
  visible: boolean;
  onClose: () => void;
  onSelect: (instance: AppInstance) => void;
};

/**
 * The fast switcher: recents, favourites and live filtering in one sheet.
 *
 * Filtering runs on already-cached lists rather than hitting the search API, so
 * results appear as the user types even with no connectivity.
 */
export function QuickSwitchSheet({ visible, onClose, onSelect }: QuickSwitchSheetProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');

  const { data: recents = [] } = useRecentInstances(12);
  const { data: favorites = [] } = useFavoriteInstances();

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const merged = [...favorites, ...recents];

    const unique = new Map<string, AppInstance>();
    merged.forEach((instance) => unique.set(instance.id, instance));
    const all = [...unique.values()];

    if (!term) return null;
    return all.filter(
      (instance) =>
        instance.label.toLowerCase().includes(term) ||
        instance.accountLabel?.toLowerCase().includes(term) ||
        instance.service?.name.toLowerCase().includes(term),
    );
  }, [query, recents, favorites]);

  const pick = (instance: AppInstance) => {
    setQuery('');
    onClose();
    setTimeout(() => onSelect(instance), 140);
  };

  const renderRow = (instance: AppInstance) => (
    <Pressable
      key={instance.id}
      accessibilityRole="button"
      accessibilityLabel={`Open ${instance.label}`}
      onPress={() => pick(instance)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? theme.colors.surfaceSunken : 'transparent',
          borderRadius: theme.radius.md,
          padding: theme.spacing.sm,
        },
      ]}>
      <ServiceAvatar
        iconKey={instance.iconKey}
        color={instance.accentColor}
        label={instance.label}
        size={36}
      />
      <View style={{ marginLeft: theme.spacing.md, flex: 1 }}>
        <Text variant="body" numberOfLines={1}>
          {instance.label}
        </Text>
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          {instance.accountLabel ?? instance.service?.name ?? 'Custom web service'}
        </Text>
      </View>
      {instance.isFavorite ? (
        <Icon name="star" size={14} filled color={theme.colors.accent} />
      ) : null}
    </Pressable>
  );

  const renderRail = (title: string, items: AppInstance[]) => {
    if (items.length === 0) return null;
    return (
      <View style={{ marginBottom: theme.spacing.base }}>
        <Text variant="overline" color="textTertiary" style={{ marginBottom: theme.spacing.sm }}>
          {title}
        </Text>
        {items.map(renderRow)}
      </View>
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Quick switch"
      subtitle="Jump straight to any account"
      maxHeightRatio={0.8}>
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Filter your instances"
        autoCorrect={false}
        autoCapitalize="none"
        leftAccessory={<Icon name="search" size={18} color={theme.colors.textTertiary} />}
        containerStyle={{ marginBottom: theme.spacing.base }}
      />

      <ScrollView keyboardShouldPersistTaps="handled" style={styles.list}>
        {filtered ? (
          filtered.length > 0 ? (
            filtered.map(renderRow)
          ) : (
            <Text
              variant="bodySmall"
              color="textSecondary"
              align="center"
              style={{ paddingVertical: theme.spacing.xl }}>
              Nothing matches “{query}”.
            </Text>
          )
        ) : (
          <>
            {renderRail('Favourites', favorites.slice(0, 6))}
            {renderRail('Recent', recents.slice(0, 8))}
          </>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  list: { maxHeight: 420 },
});
