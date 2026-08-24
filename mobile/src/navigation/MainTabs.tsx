import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design-system/theme';
import { Icon, IconName, Text } from '@/design-system/components';
import { haptics } from '@/services/haptics';
import { DashboardScreen } from '@/features/dashboard/DashboardScreen';
import { SpacesScreen } from '@/features/spaces/SpacesScreen';
import { ActivityScreen } from '@/features/activity/ActivityScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_ICONS: Record<keyof MainTabParamList, IconName> = {
  Vault: 'vault',
  Spaces: 'layers',
  Activity: 'pulse',
  Settings: 'settings',
};

/** Centre action that opens the create-instance flow from any tab. */
function CreateInstanceButton() {
  const theme = useTheme();
  const navigation = useNavigation();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Create a new instance"
      onPress={() => {
        haptics.impactMedium();
        navigation.navigate('CreateInstance');
      }}
      style={[
        styles.fab,
        { backgroundColor: theme.colors.primary, ...theme.elevation(3) },
      ]}>
      <Icon name="plus" size={26} color={theme.colors.onPrimary} />
    </Pressable>
  );
}

export function MainTabs() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.textTertiary,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
            height: 56 + insets.bottom,
            paddingBottom: insets.bottom,
            paddingTop: 6,
          },
          tabBarIcon: ({ color, focused }) => (
            <Icon name={TAB_ICONS[route.name]} size={22} color={color} filled={focused} />
          ),
          tabBarLabel: ({ color }) => (
            <Text variant="caption" color={color} style={styles.tabLabel}>
              {route.name}
            </Text>
          ),
          // The centre slot is occupied by the FAB, so the two right-hand tabs
          // are nudged clear of it.
          tabBarItemStyle:
            route.name === 'Activity' || route.name === 'Settings'
              ? { marginLeft: route.name === 'Activity' ? 36 : 0 }
              : route.name === 'Spaces'
                ? { marginRight: 36 }
                : undefined,
        })}
        screenListeners={{ tabPress: () => haptics.selection() }}>
        <Tab.Screen name="Vault" component={DashboardScreen} />
        <Tab.Screen name="Spaces" component={SpacesScreen} />
        <Tab.Screen name="Activity" component={ActivityScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>

      <View style={[styles.fabWrap, { bottom: insets.bottom + 14 }]} pointerEvents="box-none">
        <CreateInstanceButton />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabLabel: { marginTop: 2 },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fab: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
});
