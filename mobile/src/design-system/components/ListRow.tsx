import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { Icon, IconName } from '../icons/Icon';
import { Text } from './Text';
import { MIN_TOUCH_TARGET } from '../tokens/layout';

export type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconColor?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  showChevron?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

/** The settings/menu row used across Settings, Security Center and action sheets. */
export function ListRow({
  title,
  subtitle,
  icon,
  iconColor,
  right,
  onPress,
  destructive = false,
  showChevron = false,
  disabled = false,
  style,
}: ListRowProps) {
  const theme = useTheme();
  const tint = destructive ? theme.colors.danger : (iconColor ?? theme.colors.textSecondary);

  const content = (
    <View
      style={[
        styles.row,
        {
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.base,
          minHeight: MIN_TOUCH_TARGET,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}>
      {icon ? (
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: theme.colors.surfaceSunken,
              borderRadius: theme.radius.sm,
              marginRight: theme.spacing.md,
            },
          ]}>
          <Icon name={icon} size={18} color={tint} />
        </View>
      ) : null}

      <View style={styles.textWrap}>
        <Text variant="body" color={destructive ? 'danger' : 'text'} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textSecondary" numberOfLines={2} style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right}
      {showChevron ? (
        <Icon name="chevron-right" size={18} color={theme.colors.textTertiary} />
      ) : null}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.colors.surfaceSunken }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  iconWrap: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  textWrap: { flex: 1 },
});
