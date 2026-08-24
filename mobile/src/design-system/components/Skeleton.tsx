import { AnimatedView } from './AnimatedView';
import React, { useEffect } from 'react';
import { DimensionValue, StyleSheet, View, ViewStyle } from 'react-native';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: ViewStyle;
};

/** Shimmering placeholder. Respects reduce-motion by falling back to a flat block. */
export function Skeleton({ width = '100%', height = 16, radius, style }: SkeletonProps) {
  const theme = useTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (theme.reduceMotion) return;
    progress.value = withRepeat(
      withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [progress, theme.reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: theme.reduceMotion ? 1 : 0.5 + progress.value * 0.5,
  }));

  return (
    <AnimatedView
      accessibilityLabel="Loading"
      style={[
        {
          width,
          height,
          backgroundColor: theme.colors.skeleton,
          borderRadius: radius ?? theme.radius.sm,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

/** Matches the dashboard card layout so the transition to real data doesn't jump. */
export function InstanceCardSkeleton() {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.base,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.colors.border,
        },
      ]}>
      <Skeleton width={44} height={44} radius={theme.radius.md} />
      <Skeleton width="70%" height={16} style={{ marginTop: theme.spacing.md }} />
      <Skeleton width="45%" height={12} style={{ marginTop: theme.spacing.xs }} />
    </View>
  );
}

const styles = StyleSheet.create({ card: { flex: 1 } });
