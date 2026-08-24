import { AnimatedView } from '@/design-system/components/AnimatedView';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/design-system/theme';
import { Icon, Text } from '@/design-system/components';

/** Shown while the session is restored from the keychain on cold start. */
export function SplashScreen() {
  const theme = useTheme();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (theme.reduceMotion) return;
    pulse.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse, theme.reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.06 }],
    opacity: 0.85 + pulse.value * 0.15,
  }));

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <AnimatedView
        style={[
          styles.badge,
          { backgroundColor: theme.colors.primaryMuted, borderRadius: theme.radius.xxl },
          animatedStyle,
        ]}>
        <Icon name="vault" size={40} color={theme.colors.primary} />
      </AnimatedView>
      <Text variant="title" style={{ marginTop: theme.spacing.lg }}>
        MultiVault
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center' },
});
