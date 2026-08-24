import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { Icon, resolveIconName } from '../icons/Icon';
import { Text } from './Text';

export type ServiceAvatarProps = {
  iconKey?: string | null;
  color?: string;
  size?: number;
  /** Falls back to initials when no icon matches, e.g. a custom web service. */
  label?: string;
  badge?: React.ReactNode;
  style?: ViewStyle;
};

/** Rounded-square avatar with a tinted background derived from the accent colour. */
export function ServiceAvatar({
  iconKey,
  color,
  size = 44,
  label,
  badge,
  style,
}: ServiceAvatarProps) {
  const theme = useTheme();
  const tint = color ?? theme.colors.primary;
  const iconName = resolveIconName(iconKey);
  const useInitials = !iconKey && Boolean(label);

  return (
    <View style={[{ width: size, height: size }, style]}>
      <View
        style={[
          styles.avatar,
          {
            width: size,
            height: size,
            borderRadius: size * 0.3,
            backgroundColor: withAlpha(tint, theme.isDark ? 0.22 : 0.12),
            borderColor: withAlpha(tint, theme.isDark ? 0.35 : 0.2),
          },
        ]}>
        {useInitials ? (
          <Text variant="label" color={tint}>
            {initialsFrom(label!)}
          </Text>
        ) : (
          <Icon name={iconName} size={size * 0.5} color={tint} />
        )}
      </View>
      {badge ? <View style={styles.badge}>{badge}</View> : null}
    </View>
  );
}

function initialsFrom(label: string): string {
  const words = label.trim().split(/\s+/).slice(0, 2);
  return words.map((word) => word.charAt(0).toUpperCase()).join('') || '?';
}

/** Applies alpha to a #RRGGBB colour without pulling in a colour library. */
function withAlpha(hex: string, alpha: number): string {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!match) return hex;
  const [, r, g, b] = match;
  return `rgba(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)}, ${alpha})`;
}

export { withAlpha };

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  badge: { position: 'absolute', right: -3, bottom: -3 },
});
