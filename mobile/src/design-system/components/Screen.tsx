import React from 'react';
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View, ViewStyle } from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

export type ScreenProps = {
  children: React.ReactNode;
  scrollable?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  padded?: boolean;
  edges?: readonly Edge[];
  contentContainerStyle?: ViewStyle;
  style?: ViewStyle;
  /** Renders behind the safe area, e.g. for a full-bleed WebView. */
  fullBleed?: boolean;
};

/**
 * Standard screen shell: safe areas, themed background, correct status-bar
 * style, and pull-to-refresh wiring in one place so no screen re-does it.
 */
export function Screen({
  children,
  scrollable = false,
  refreshing = false,
  onRefresh,
  padded = true,
  edges = ['top', 'left', 'right'],
  contentContainerStyle,
  style,
  fullBleed = false,
}: ScreenProps) {
  const theme = useTheme();

  const background = { backgroundColor: theme.colors.background };
  const padding = padded ? { paddingHorizontal: theme.spacing.base } : undefined;

  const body = scrollable ? (
    <ScrollView
      style={[styles.flex, background]}
      contentContainerStyle={[padding, { paddingBottom: theme.spacing.xxxl }, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
            progressBackgroundColor={theme.colors.surface}
          />
        ) : undefined
      }>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, background, padding, contentContainerStyle]}>{children}</View>
  );

  return (
    <>
      {/* backgroundColor was Android-only and is gone from RN 0.87's StatusBar
          types; the themed SafeAreaView below paints that area instead. */}
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      {fullBleed ? (
        <View style={[styles.flex, background, style]}>{body}</View>
      ) : (
        <SafeAreaView edges={edges} style={[styles.flex, background, style]}>
          {body}
        </SafeAreaView>
      )}
    </>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
