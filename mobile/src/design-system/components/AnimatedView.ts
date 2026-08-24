import type React from 'react';
import type { StyleProp, ViewProps, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

/**
 * Pre-typed `Animated.View`.
 *
 * Reanimated's generic style prop is extremely expensive to resolve against
 * React Native 0.87's generated style types. Any single use is fine, but the
 * cost is cumulative across a program, and past a certain number of animated
 * components TypeScript aborts with "Type instantiation is excessively deep"
 * (TS2589) at whichever file happens to tip it over.
 *
 * Collapsing the prop type once, here, keeps every animated surface in the app
 * cheap to check. The cast is type-only — the component and its runtime
 * behaviour are unchanged, and animated style objects are still accepted because
 * `style` admits an opaque object.
 */
export const AnimatedView = Animated.View as unknown as React.FC<
  Omit<ViewProps, 'style'> & {
    style?: StyleProp<ViewStyle> | object | ReadonlyArray<StyleProp<ViewStyle> | object>;
  }
>;
