import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './Text';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary';

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  icon?: React.ReactNode;
  style?: ViewStyle;
};

/**
 * Used for the service isolation badges ("Full isolation" / "Limited" /
 * "Hand-off only"), plan labels and connection status.
 */
export function Badge({ label, tone = 'neutral', icon, style }: BadgeProps) {
  const theme = useTheme();

  const tones: Record<BadgeTone, { background: string; text: string }> = {
    neutral: { background: theme.colors.surfaceSunken, text: theme.colors.textSecondary },
    success: { background: theme.colors.successMuted, text: theme.colors.success },
    warning: { background: theme.colors.warningMuted, text: theme.colors.warning },
    danger: { background: theme.colors.dangerMuted, text: theme.colors.danger },
    info: { background: theme.colors.infoMuted, text: theme.colors.info },
    primary: { background: theme.colors.primaryMuted, text: theme.colors.primary },
  };
  const palette = tones[tone];

  return (
    <View
      accessibilityRole="text"
      style={[
        styles.badge,
        {
          backgroundColor: palette.background,
          borderRadius: theme.radius.pill,
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: theme.spacing.xxs + 2,
        },
        style,
      ]}>
      {icon ? <View style={{ marginRight: 4 }}>{icon}</View> : null}
      <Text variant="caption" color={palette.text} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
});
