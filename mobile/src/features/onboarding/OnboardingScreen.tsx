import React, { useRef, useState } from 'react';
import { Dimensions, FlatList, StyleSheet, View } from 'react-native';

/** RN 0.87 stopped exporting ViewToken; only the index is read here. */
type ViewabilityInfo = { viewableItems: ReadonlyArray<{ index: number | null }> };
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import { Button, Icon, Screen, Text } from '@/design-system/components';
import { storage, StorageKeys } from '@/services/storage/mmkv';
import { haptics } from '@/services/haptics';
import { ONBOARDING_SLIDES, type OnboardingSlide } from './content';

const { width } = Dimensions.get('window');

export function OnboardingScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const [index, setIndex] = useState(0);

  const isLast = index === ONBOARDING_SLIDES.length - 1;

  const complete = () => {
    storage.set(StorageKeys.ONBOARDING_COMPLETE, true);
    navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
  };

  const advance = () => {
    haptics.selection();
    if (isLast) return complete();
    listRef.current?.scrollToIndex({ index: index + 1, animated: !theme.reduceMotion });
  };

  const onViewableItemsChanged = useRef((info: ViewabilityInfo) => {
    const first = info.viewableItems[0];
    if (typeof first?.index === 'number') setIndex(first.index);
  }).current;

  return (
    <Screen padded={false} edges={['top', 'bottom']}>
      <View style={styles.skipRow}>
        <Button label="Skip" variant="ghost" size="sm" onPress={complete} />
      </View>

      <FlatList
        ref={listRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(item) => item.title}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged as never}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width, paddingHorizontal: theme.spacing.xl }]}>
            <View
              style={[
                styles.icon,
                { backgroundColor: theme.colors.primaryMuted, borderRadius: theme.radius.xxl },
              ]}>
              <Icon name={item.icon} size={40} color={theme.colors.primary} />
            </View>

            <Text variant="display" align="center" style={{ marginTop: theme.spacing.xxl }}>
              {item.title}
            </Text>

            <Text
              variant="body"
              color="textSecondary"
              align="center"
              style={{ marginTop: theme.spacing.md, maxWidth: 340 }}>
              {item.body}
            </Text>

            {item.footnote ? (
              <View
                style={[
                  styles.footnote,
                  {
                    backgroundColor: theme.colors.surfaceSunken,
                    borderRadius: theme.radius.md,
                    padding: theme.spacing.md,
                    marginTop: theme.spacing.xl,
                  },
                ]}>
                <Text variant="caption" color="textSecondary" align="center">
                  {item.footnote}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      />

      <View style={[styles.footer, { paddingHorizontal: theme.spacing.xl }]}>
        <View style={styles.dots}>
          {ONBOARDING_SLIDES.map((slide, dotIndex) => (
            <View
              key={slide.title}
              style={[
                styles.dot,
                {
                  width: dotIndex === index ? 20 : 8,
                  backgroundColor:
                    dotIndex === index ? theme.colors.primary : theme.colors.borderStrong,
                },
              ]}
            />
          ))}
        </View>

        <Button
          label={isLast ? 'Get started' : 'Next'}
          onPress={advance}
          fullWidth
          size="lg"
          style={{ marginTop: theme.spacing.lg }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  skipRow: { alignItems: 'flex-end', paddingHorizontal: 8, paddingTop: 4 },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  footnote: { maxWidth: 360 },
  footer: { paddingBottom: 16 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
});
