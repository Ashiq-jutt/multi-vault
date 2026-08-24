import React, { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { MIN_TOUCH_TARGET } from '../tokens/layout';
import { haptics } from '@/services/haptics';
import { Text } from './Text';
import { PressScale } from './PressScale';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = Omit<PressableProps, 'style'> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  style?: ViewStyle;
};

/**
 * The app's only button.
 *
 * A plain Pressable wraps an Animated.View rather than using an animated
 * Pressable: Reanimated's generic style prop on a Pressable makes TypeScript
 * recurse through the full RN style union until it gives up (TS2589), and this
 * structure avoids that entirely while behaving identically.
 */
export function Button({
  label,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  icon,
  iconPosition = 'left',
  onPress,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const scale = useSharedValue(1);
  const isDisabled = disabled || loading;

  const handlePressIn = useCallback(() => {
    if (isDisabled || theme.reduceMotion) return;
    scale.value = withSpring(0.97, theme.springs.snappy);
  }, [isDisabled, scale, theme.reduceMotion, theme.springs.snappy]);

  const handlePressOut = useCallback(() => {
    if (theme.reduceMotion) return;
    scale.value = withSpring(1, theme.springs.snappy);
  }, [scale, theme.reduceMotion, theme.springs.snappy]);

  const handlePress = useCallback<NonNullable<PressableProps['onPress']>>(
    (event) => {
      if (isDisabled) return;
      haptics.selection();
      onPress?.(event);
    },
    [isDisabled, onPress],
  );

  const surfaceStyle = useMemo<ViewStyle>(() => {
    const sizing = {
      sm: { paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.base, minHeight: 36 },
      md: {
        paddingVertical: theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
        minHeight: MIN_TOUCH_TARGET,
      },
      lg: { paddingVertical: theme.spacing.base, paddingHorizontal: theme.spacing.xl, minHeight: 52 },
    }[size];

    const palette: Record<ButtonVariant, { background: string; border?: string }> = {
      primary: { background: theme.colors.primary },
      secondary: { background: theme.colors.surfaceSunken, border: theme.colors.border },
      ghost: { background: 'transparent' },
      danger: { background: theme.colors.danger },
    };
    const tone = palette[variant];

    return StyleSheet.flatten([
      styles.surface,
      sizing,
      {
        backgroundColor: tone.background,
        borderRadius: theme.radius.md,
        borderWidth: tone.border ? StyleSheet.hairlineWidth : 0,
        borderColor: tone.border,
        opacity: isDisabled ? 0.5 : 1,
      },
      variant === 'primary' ? theme.elevation(1) : null,
      style,
    ]) as ViewStyle;
  }, [theme, size, variant, isDisabled, style]);

  const textColor =
    variant === 'primary'
      ? theme.colors.onPrimary
      : variant === 'danger'
        ? theme.colors.textInverse
        : variant === 'ghost'
          ? theme.colors.primary
          : theme.colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      accessibilityLabel={label}
      disabled={isDisabled}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={fullWidth ? styles.stretch : styles.shrink}
      {...rest}>
      <PressScale scale={scale} style={surfaceStyle}>
        <View style={styles.fill}>
          {loading ? (
            <ActivityIndicator color={textColor} size="small" />
          ) : (
            <View style={styles.content}>
              {icon && iconPosition === 'left' ? <View style={styles.iconLeft}>{icon}</View> : null}
              <Text variant="button" color={textColor} numberOfLines={1}>
                {label}
              </Text>
              {icon && iconPosition === 'right' ? (
                <View style={styles.iconRight}>{icon}</View>
              ) : null}
            </View>
          )}
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  surface: { alignItems: 'center', justifyContent: 'center' },
  fill: { alignItems: 'center', justifyContent: 'center' },
  stretch: { alignSelf: 'stretch' },
  shrink: { alignSelf: 'flex-start' },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  iconLeft: { marginRight: 8 },
  iconRight: { marginLeft: 8 },
});
