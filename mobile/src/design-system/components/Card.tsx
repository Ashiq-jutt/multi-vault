import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { haptics } from '@/services/haptics';
import { PressScale } from './PressScale';

export type CardProps = Omit<ViewProps, 'style'> & {
  onPress?: () => void;
  onLongPress?: () => void;
  elevation?: 0 | 1 | 2 | 3 | 4;
  padded?: boolean;
  style?: ViewStyle | (ViewStyle | false | null | undefined)[];
};

/**
 * Surface container used for every card in the app.
 *
 * Like Button, the press animation lives on an inner Animated.View rather than
 * an animated Pressable — that keeps TypeScript from recursing through
 * Reanimated's generic style union (TS2589).
 */
export function Card({
  children,
  onPress,
  onLongPress,
  elevation = 1,
  padded = true,
  style,
  ...rest
}: CardProps) {
  const theme = useTheme();
  const scale = useSharedValue(1);

  const surfaceStyle = useMemo<ViewStyle>(
    () =>
      StyleSheet.flatten([
        {
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.colors.border,
          ...(padded ? { padding: theme.spacing.base } : {}),
        },
        theme.elevation(elevation),
        style,
      ]) as ViewStyle,
    [theme, padded, elevation, style],
  );

  if (!onPress && !onLongPress) {
    return (
      <View style={surfaceStyle} {...rest}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={
        onLongPress
          ? () => {
              haptics.impactMedium();
              onLongPress();
            }
          : undefined
      }
      onPressIn={() => {
        if (!theme.reduceMotion) scale.value = withSpring(0.98, theme.springs.snappy);
      }}
      onPressOut={() => {
        if (!theme.reduceMotion) scale.value = withSpring(1, theme.springs.snappy);
      }}
      {...rest}>
      <PressScale scale={scale} style={surfaceStyle}>
        {children}
      </PressScale>
    </Pressable>
  );
}
