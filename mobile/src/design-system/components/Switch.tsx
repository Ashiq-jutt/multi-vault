import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import { AnimatedView } from './AnimatedView';
import { useTheme } from '../theme';
import { haptics } from '@/services/haptics';
import { withAlpha } from './ServiceAvatar';

export type SwitchProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

const TRACK_WIDTH = 50;
const TRACK_HEIGHT = 30;
const THUMB = 24;

/** Themed toggle, so light and dark both get a correct on/off contrast. */
export function Switch({ value, onValueChange, disabled, accessibilityLabel }: SwitchProps) {
  const theme = useTheme();
  const progress = useDerivedValue(() =>
    theme.reduceMotion ? (value ? 1 : 0) : withSpring(value ? 1 : 0, theme.springs.snappy),
  );

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * (TRACK_WIDTH - THUMB - 6) }],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={theme.hitSlop}
      disabled={disabled}
      onPress={() => {
        haptics.selection();
        onValueChange(!value);
      }}
      style={[
        styles.track,
        {
          backgroundColor: value ? theme.colors.primary : theme.colors.borderStrong,
          borderRadius: TRACK_HEIGHT / 2,
          opacity: disabled ? 0.5 : 1,
        },
      ]}>
      <AnimatedView
        style={[
          styles.thumb,
          { shadowColor: withAlpha('#000000', 0.3) },
          thumbStyle,
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: TRACK_WIDTH, height: TRACK_HEIGHT, justifyContent: 'center', paddingHorizontal: 3 },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
  },
});
