import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme, type ThemePreference } from '@/design-system/theme';
import { Button, Card, Icon, ListRow, Screen, Switch, Text } from '@/design-system/components';
import { useUiStore } from '@/stores/ui.store';
import { haptics } from '@/services/haptics';
import { useUpdatePreferences } from '@/hooks/queries';

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string; description: string; icon: 'smartphone' | 'eye' | 'lock' }> = [
  { value: 'system', label: 'Match system', description: 'Follows your device setting', icon: 'smartphone' },
  { value: 'light', label: 'Light', description: 'Always light', icon: 'eye' },
  { value: 'dark', label: 'Dark', description: 'Always dark', icon: 'lock' },
];

export function AppearanceScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const { viewMode, setViewMode } = useUiStore();
  const updatePreferences = useUpdatePreferences();

  return (
    <Screen scrollable>
      <View style={{ paddingTop: theme.spacing.sm }}>
        <Button
          label="Back"
          variant="ghost"
          size="sm"
          icon={<Icon name="arrow-left" size={16} color={theme.colors.primary} />}
          onPress={() => navigation.goBack()}
        />
        <Text variant="display" style={{ marginTop: theme.spacing.md }}>
          Appearance
        </Text>
      </View>

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.xl }}>
        Theme
      </Text>

      <View style={{ marginTop: theme.spacing.sm }}>
        {THEME_OPTIONS.map((option) => {
          const selected = theme.preference === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={option.label}
              onPress={() => {
                haptics.selection();
                theme.setPreference(option.value);
                updatePreferences.mutate({
                  theme: option.value.toUpperCase() as 'SYSTEM' | 'LIGHT' | 'DARK',
                });
              }}>
              <Card
                style={[
                  styles.option,
                  {
                    marginBottom: theme.spacing.sm,
                    borderColor: selected ? theme.colors.primary : theme.colors.border,
                    borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                  },
                ]}>
                <Icon
                  name={option.icon}
                  size={20}
                  color={selected ? theme.colors.primary : theme.colors.textSecondary}
                />
                <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                  <Text variant="subheading">{option.label}</Text>
                  <Text variant="caption" color="textSecondary">
                    {option.description}
                  </Text>
                </View>
                {selected ? (
                  <Icon name="check-circle" size={20} color={theme.colors.primary} />
                ) : null}
              </Card>
            </Pressable>
          );
        })}
      </View>

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.lg }}>
        Dashboard
      </Text>

      <Card padded={false} style={{ marginTop: theme.spacing.sm }}>
        <ListRow
          title="Grid view"
          subtitle="Two columns of cards"
          icon="grid"
          right={
            <Switch
              value={viewMode === 'grid'}
              onValueChange={(value) => setViewMode(value ? 'grid' : 'list')}
            />
          }
        />
      </Card>

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.lg }}>
        Motion and feedback
      </Text>

      <Card padded={false} style={{ marginTop: theme.spacing.sm }}>
        <ListRow
          title="Reduce motion"
          subtitle="Turns off springs, shimmers and slide transitions"
          icon="zap"
          right={
            <Switch
              value={theme.reduceMotion}
              onValueChange={(value) => {
                theme.setReduceMotion(value);
                updatePreferences.mutate({ reduceMotion: value });
              }}
            />
          }
        />
        <ListRow
          title="Haptic feedback"
          icon="smartphone"
          right={
            <Switch
              value={haptics.isEnabled()}
              onValueChange={(value) => {
                haptics.setEnabled(value);
                updatePreferences.mutate({ hapticsEnabled: value });
              }}
            />
          }
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center' },
});
