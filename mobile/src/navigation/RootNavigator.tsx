import React from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer, Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '@/design-system/theme';
import { useAuthStore } from '@/stores/auth.store';
import { storage, StorageKeys } from '@/services/storage/mmkv';
import { linking } from './linking';
import { MainTabs } from './MainTabs';
import { AuthNavigator } from './AuthNavigator';
import type { RootStackParamList } from './types';

import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';
import { CreateInstanceScreen } from '@/features/instances/CreateInstanceScreen';
import { InstanceRuntimeScreen } from '@/features/instances/InstanceRuntimeScreen';
import { InstanceSettingsScreen } from '@/features/instances/InstanceSettingsScreen';
import { SearchScreen } from '@/features/search/SearchScreen';
import { SecurityCenterScreen } from '@/features/security/SecurityCenterScreen';
import { AppLockSetupScreen } from '@/features/security/AppLockSetupScreen';
import { DevicesScreen } from '@/features/devices/DevicesScreen';
import { SubscriptionScreen } from '@/features/subscription/SubscriptionScreen';
import { AppearanceScreen } from '@/features/settings/AppearanceScreen';
import { PrivacyScreen } from '@/features/settings/PrivacyScreen';
import { SplashScreen } from '@/features/onboarding/SplashScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const theme = useTheme();
  const status = useAuthStore((state) => state.status);
  const onboarded = storage.getBoolean(StorageKeys.ONBOARDING_COMPLETE) ?? false;

  const navigationTheme: Theme = {
    ...(theme.isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.isDark ? DarkTheme : DefaultTheme).colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.danger,
    },
  };

  if (status === 'initializing') return <SplashScreen />;

  return (
    <NavigationContainer theme={navigationTheme} linking={linking}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: theme.reduceMotion ? 'none' : 'slide_from_right',
        }}>
        {status !== 'authenticated' ? (
          <>
            {!onboarded ? <Stack.Screen name="Onboarding" component={OnboardingScreen} /> : null}
            <Stack.Screen name="Auth" component={AuthNavigator} />
          </>
        ) : (
          <>
            <Stack.Screen name="Main" component={MainTabs} />

            {/* Instance lifecycle */}
            <Stack.Screen
              name="CreateInstance"
              component={CreateInstanceScreen}
              options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="InstanceRuntime"
              component={InstanceRuntimeScreen}
              options={{ animation: 'fade', gestureEnabled: false }}
            />
            <Stack.Screen name="InstanceSettings" component={InstanceSettingsScreen} />

            <Stack.Screen
              name="Search"
              component={SearchScreen}
              options={{ animation: 'fade_from_bottom' }}
            />

            {/* Security */}
            <Stack.Screen name="SecurityCenter" component={SecurityCenterScreen} />
            <Stack.Screen name="AppLockSetup" component={AppLockSetupScreen} />
            <Stack.Screen name="Devices" component={DevicesScreen} />

            {/* Account */}
            <Stack.Screen name="Subscription" component={SubscriptionScreen} />
            <Stack.Screen name="Appearance" component={AppearanceScreen} />
            <Stack.Screen name="Privacy" component={PrivacyScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
