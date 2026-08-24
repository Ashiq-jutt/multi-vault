import { Platform } from 'react-native';

/** 4pt spacing grid. Every margin and padding in the app resolves to one of these. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  huge: 56,
} as const;

export const radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const;

/**
 * Elevation. iOS uses layered shadows; Android uses the native elevation prop,
 * so both are emitted and the platform picks up what it understands.
 */
export const elevation = (level: 0 | 1 | 2 | 3 | 4, shadowColor: string) => {
  if (level === 0) return {};
  const config = {
    1: { height: 1, radius: 3, opacity: 0.9 },
    2: { height: 2, radius: 6, opacity: 1 },
    3: { height: 6, radius: 14, opacity: 1.1 },
    4: { height: 12, radius: 28, opacity: 1.2 },
  }[level];

  return Platform.select({
    ios: {
      shadowColor,
      shadowOffset: { width: 0, height: config.height },
      shadowOpacity: config.opacity,
      shadowRadius: config.radius,
    },
    android: { elevation: level * 2, shadowColor },
    default: {},
  });
};

/** Minimum 44pt touch targets, per both platforms' accessibility guidance. */
export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 };
export const MIN_TOUCH_TARGET = 44;

export const durations = {
  instant: 100,
  fast: 180,
  normal: 250,
  slow: 400,
} as const;

/** Reanimated spring presets, so motion feels consistent across the app. */
export const springs = {
  gentle: { damping: 20, stiffness: 180, mass: 1 },
  snappy: { damping: 18, stiffness: 320, mass: 0.8 },
  bouncy: { damping: 12, stiffness: 260, mass: 0.9 },
} as const;
