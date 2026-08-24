import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { TextInputHandle } from '@/design-system/components/Input';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import {
  Badge,
  Icon,
  Input,
  Screen,
  ServiceAvatar,
  Skeleton,
  Text,
} from '@/design-system/components';
import { useRecordLaunch, useSearch } from '@/hooks/queries';
import { useUiStore } from '@/stores/ui.store';
import { haptics } from '@/services/haptics';

/** Debounce so a fast typist does not fire a request per keystroke. */
function useDebounced<T>(value: T, delay = 200): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function SearchScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const inputRef = useRef<TextInputHandle>(null);
  const recordLaunch = useRecordLaunch();

  const { recentSearches, addRecentSearch, clearRecentSearches, setActiveSpace } = useUiStore();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounced(query);
  const { data, isFetching } = useSearch(debouncedQuery);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(timer);
  }, []);

  const openInstance = useCallback(
    (id: string, label: string) => {
      addRecentSearch(query);
      haptics.impactLight();
      recordLaunch(id);
      navigation.navigate('InstanceRuntime', { instanceId: id });
    },
    [addRecentSearch, query, navigation, recordLaunch],
  );

  const showRecents = debouncedQuery.trim().length === 0;
  const hasResults =
    (data?.instances.length ?? 0) + (data?.spaces.length ?? 0) + (data?.services.length ?? 0) > 0;

  return (
    <Screen padded={false} edges={['top']}>
      <View style={[styles.searchBar, { padding: theme.spacing.base }]}>
        <Input
          ref={inputRef}
          value={query}
          onChangeText={setQuery}
          placeholder="Search instances, spaces and services"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          containerStyle={styles.flex}
          leftAccessory={<Icon name="search" size={18} color={theme.colors.textTertiary} />}
          rightAccessory={
            query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={theme.hitSlop}
                onPress={() => setQuery('')}>
                <Icon name="close" size={18} color={theme.colors.textTertiary} />
              </Pressable>
            ) : undefined
          }
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel search"
          onPress={() => navigation.goBack()}
          style={{ marginLeft: theme.spacing.md }}>
          <Text variant="label" color="primary">
            Cancel
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: theme.spacing.base, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled">
        {showRecents ? (
          recentSearches.length > 0 ? (
            <View>
              <View style={styles.sectionHeader}>
                <Text variant="overline" color="textTertiary">
                  Recent searches
                </Text>
                <Pressable accessibilityRole="button" onPress={clearRecentSearches}>
                  <Text variant="caption" color="primary">
                    Clear
                  </Text>
                </Pressable>
              </View>
              {recentSearches.map((item) => (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityLabel={`Search for ${item}`}
                  onPress={() => setQuery(item)}
                  style={[styles.row, { paddingVertical: theme.spacing.md }]}>
                  <Icon name="clock" size={16} color={theme.colors.textTertiary} />
                  <Text variant="body" style={{ marginLeft: theme.spacing.md }}>
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.hint}>
              <Text variant="bodySmall" color="textTertiary" align="center">
                Search across every instance, space and service. Partial words work —
                typing “wo” finds “Work”.
              </Text>
            </View>
          )
        ) : isFetching && !data ? (
          <View style={{ paddingTop: theme.spacing.base, gap: theme.spacing.md }}>
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} height={56} radius={theme.radius.md} />
            ))}
          </View>
        ) : !hasResults ? (
          <View style={styles.hint}>
            <Icon name="search" size={28} color={theme.colors.textTertiary} />
            <Text variant="subheading" align="center" style={{ marginTop: theme.spacing.md }}>
              Nothing matches “{debouncedQuery}”
            </Text>
            <Text
              variant="bodySmall"
              color="textSecondary"
              align="center"
              style={{ marginTop: theme.spacing.xs }}>
              Try a shorter word, or check a different space.
            </Text>
          </View>
        ) : (
          <View>
            {data!.instances.length > 0 ? (
              <View style={{ marginTop: theme.spacing.sm }}>
                <Text variant="overline" color="textTertiary" style={styles.sectionLabel}>
                  Instances
                </Text>
                {data!.instances.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${item.label}`}
                    onPress={() => openInstance(item.id, item.label)}
                    style={[styles.row, { paddingVertical: theme.spacing.sm }]}>
                    <ServiceAvatar
                      iconKey={item.iconKey}
                      color={item.accentColor}
                      label={item.label}
                      size={38}
                    />
                    <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                      <Text variant="body" numberOfLines={1}>
                        {item.label}
                      </Text>
                      <Text variant="caption" color="textSecondary" numberOfLines={1}>
                        {[item.serviceName, item.accountLabel, item.spaceName]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    {item.isFavorite ? (
                      <Icon name="star" size={14} filled color={theme.colors.accent} />
                    ) : null}
                  </Pressable>
                ))}
              </View>
            ) : null}

            {data!.spaces.length > 0 ? (
              <View style={{ marginTop: theme.spacing.lg }}>
                <Text variant="overline" color="textTertiary" style={styles.sectionLabel}>
                  Spaces
                </Text>
                {data!.spaces.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open space ${item.name}`}
                    onPress={() => {
                      setActiveSpace(item.id);
                      navigation.navigate('Main', { screen: 'Vault' });
                    }}
                    style={[styles.row, { paddingVertical: theme.spacing.sm }]}>
                    <ServiceAvatar iconKey={item.iconKey} color={item.color} size={38} />
                    <Text variant="body" style={{ marginLeft: theme.spacing.md }}>
                      {item.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {data!.services.length > 0 ? (
              <View style={{ marginTop: theme.spacing.lg }}>
                <Text variant="overline" color="textTertiary" style={styles.sectionLabel}>
                  Add a new instance
                </Text>
                {data!.services.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Create a ${item.name} instance`}
                    onPress={() =>
                      navigation.navigate('CreateInstance', { serviceId: item.id })
                    }
                    style={[styles.row, { paddingVertical: theme.spacing.sm }]}>
                    <ServiceAvatar iconKey={item.iconKey} color={item.brandColor} size={38} />
                    <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                      <Text variant="body">{item.name}</Text>
                      {item.limitationNote ? (
                        <Text variant="caption" color="warning" numberOfLines={1}>
                          Limited support — tap for details
                        </Text>
                      ) : null}
                    </View>
                    <Icon name="plus" size={18} color={theme.colors.primary} />
                  </Pressable>
                ))}
              </View>
            ) : null}

            {data?.took !== undefined ? (
              <Text
                variant="caption"
                color="textTertiary"
                align="center"
                style={{ marginTop: theme.spacing.xl }}>
                Found in {data.took}ms
              </Text>
            ) : null}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBar: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  sectionLabel: { marginBottom: 6 },
  hint: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 24 },
});
