import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { AnimatedView } from './AnimatedView';

export type PressScaleProps = {
  scale: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Applies a shared-value scale to its children.
 *
 * The animated view carries the transform only, and the caller's surface style
 * sits on a plain View inside it. Feeding a ViewStyle-typed variable through
 * Animated.View's generic style prop exhausts TypeScript's inference budget
 * against RN 0.87's generated style types (TS2589); keeping the animated style a
 * literal avoids that, and scaling the wrapper scales the styled child anyway.
 */
export function PressScale({ scale, style, children }: PressScaleProps) {
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedView style={animatedStyle}>
      <View style={style}>{children}</View>
    </AnimatedView>
  );
}
