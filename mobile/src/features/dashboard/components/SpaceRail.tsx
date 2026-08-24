import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '@/design-system/theme';
import { Icon, resolveIconName, Text } from '@/design-system/components';
import { haptics } from '@/services/haptics';
import type { Space } from '@/types/domain';

export type SpaceRailProps = {
  spaces: Space[];
  activeSpaceId: string | null;
  totalCount: number;
  onSelect: (spaceId: string | null) => void;
};

/** Horizontal space filter above the dashboard grid. */
export function SpaceRail({ spaces, activeSpaceId, totalCount, onSelect }: SpaceRailProps) {
  const theme = useTheme();

  const renderChip = (
    key: string,
    label: string,
    count: number,
    color: string,
    iconKey: string,
    selected: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      key={key}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}, ${count} instance${count === 1 ? '' : 's'}`}
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? color : theme.colors.surface,
          borderColor: selected ? color : theme.colors.border,
          borderRadius: theme.radius.pill,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
        },
      ]}>
      <Icon
        name={resolveIconName(iconKey)}
        size={15}
        color={selected ? theme.colors.onPrimary : color}
      />
      <Text
        variant="label"
        color={selected ? theme.colors.onPrimary : 'text'}
        style={{ marginLeft: 6 }}
        numberOfLines={1}>
        {label}
      </Text>
      <View
        style={[
          styles.count,
          {
            backgroundColor: selected
              ? 'rgba(255,255,255,0.22)'
              : theme.colors.surfaceSunken,
            borderRadius: theme.radius.pill,
          },
        ]}>
        <Text variant="caption" color={selected ? theme.colors.onPrimary : 'textSecondary'}>
          {count}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.container, { gap: theme.spacing.sm }]}>
      {renderChip(
        'all',
        'All',
        totalCount,
        theme.colors.primary,
        'layers',
        activeSpaceId === null,
        () => onSelect(null),
      )}

      {spaces.map((space) =>
        renderChip(
          space.id,
          space.name,
          space.instanceCount ?? 0,
          space.color,
          space.iconKey,
          activeSpaceId === space.id,
          () => onSelect(space.id),
        ),
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 4, paddingRight: 16 },
  chip: { flexDirection: 'row', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth },
  count: { marginLeft: 6, paddingHorizontal: 6, minWidth: 20, alignItems: 'center' },
});
