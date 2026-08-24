import { AnimatedView } from './AnimatedView';
import React, { useCallback, useEffect } from 'react';
import {
  BackHandler,
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { Text } from './Text';

const SCREEN_HEIGHT = Dimensions.get('window').height;
const DISMISS_THRESHOLD = 120;

export type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Fraction of screen height the sheet may occupy. */
  maxHeightRatio?: number;
  scrollable?: boolean;
};

/**
 * Swipe-to-dismiss bottom sheet used for context menus, the create-instance
 * wizard and the quick switcher.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  maxHeightRatio = 0.85,
  scrollable = true,
}: BottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(SCREEN_HEIGHT);
  const backdrop = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateY.value = theme.reduceMotion ? 0 : withSpring(0, theme.springs.gentle);
      backdrop.value = withTiming(1, { duration: theme.durations.fast });
    } else {
      translateY.value = withTiming(SCREEN_HEIGHT, { duration: theme.durations.fast });
      backdrop.value = withTiming(0, { duration: theme.durations.fast });
    }
  }, [visible, translateY, backdrop, theme]);

  // Android hardware back closes the sheet rather than the whole screen.
  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [visible, onClose]);

  const close = useCallback(() => onClose(), [onClose]);

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      // Only track downward drags; upward drags should not detach the sheet.
      translateY.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      if (event.translationY > DISMISS_THRESHOLD || event.velocityY > 800) {
        translateY.value = withTiming(SCREEN_HEIGHT, { duration: 180 }, () => {
          runOnJS(close)();
        });
      } else {
        translateY.value = withSpring(0, { damping: 20, stiffness: 200 });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  const Content = scrollable ? ScrollView : View;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
      <View style={StyleSheet.absoluteFill}>
        <AnimatedView style={[StyleSheet.absoluteFill, backdropStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrim }]}
            onPress={close}
          />
        </AnimatedView>

        <GestureDetector gesture={panGesture}>
          <AnimatedView
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.overlay,
                borderTopLeftRadius: theme.radius.xxl,
                borderTopRightRadius: theme.radius.xxl,
                paddingBottom: insets.bottom + theme.spacing.base,
                maxHeight: SCREEN_HEIGHT * maxHeightRatio,
              },
              sheetStyle,
            ]}>
            <View style={styles.handleArea}>
              <View style={[styles.handle, { backgroundColor: theme.colors.borderStrong }]} />
            </View>

            {title ? (
              <View style={{ paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md }}>
                <Text variant="title" accessibilityRole="header">
                  {title}
                </Text>
                {subtitle ? (
                  <Text variant="bodySmall" color="textSecondary" style={{ marginTop: 4 }}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <Content
              style={scrollable ? { flexGrow: 0 } : undefined}
              contentContainerStyle={
                scrollable ? { paddingHorizontal: theme.spacing.lg } : undefined
              }
              showsVerticalScrollIndicator={false}>
              {children}
            </Content>
          </AnimatedView>
        </GestureDetector>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  handleArea: { alignItems: 'center', paddingVertical: 10 },
  handle: { width: 40, height: 4, borderRadius: 2 },
});
