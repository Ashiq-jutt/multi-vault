import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { ColorScheme, darkColors, lightColors } from './tokens/colors';
import { durations, elevation, hitSlop, radius, spacing, springs } from './tokens/layout';
import { typography } from './tokens/typography';
import { storage, StorageKeys } from '@/services/storage/mmkv';

export type ThemePreference = 'system' | 'light' | 'dark';

export type Theme = {
  colors: ColorScheme;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  durations: typeof durations;
  springs: typeof springs;
  hitSlop: typeof hitSlop;
  elevation: (level: 0 | 1 | 2 | 3 | 4) => object;
  isDark: boolean;
};

type ThemeContextValue = Theme & {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  reduceMotion: boolean;
  setReduceMotion: (value: boolean) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function buildTheme(isDark: boolean): Theme {
  const colors = isDark ? darkColors : lightColors;
  return {
    colors,
    spacing,
    radius,
    typography,
    durations,
    springs,
    hitSlop,
    elevation: (level) => elevation(level, colors.shadow) ?? {},
    isDark,
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();

  const [preference, setPreferenceState] = useState<ThemePreference>(
    () => (storage.getString(StorageKeys.THEME) as ThemePreference) ?? 'system',
  );
  const [reduceMotion, setReduceMotionState] = useState<boolean>(
    () => storage.getBoolean(StorageKeys.REDUCE_MOTION) ?? false,
  );

  // The preference is read synchronously from MMKV on first render, so the app
  // never flashes the wrong theme while an async store hydrates.
  useEffect(() => {
    storage.set(StorageKeys.THEME, preference);
  }, [preference]);

  useEffect(() => {
    storage.set(StorageKeys.REDUCE_MOTION, reduceMotion);
  }, [reduceMotion]);

  const isDark = preference === 'system' ? systemScheme === 'dark' : preference === 'dark';

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...buildTheme(isDark),
      preference,
      setPreference: setPreferenceState,
      reduceMotion,
      setReduceMotion: setReduceMotionState,
    }),
    [isDark, preference, reduceMotion],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>');
  return context;
}

/**
 * Builds themed styles without re-creating the StyleSheet on every render.
 *
 *   const styles = useThemedStyles(({ colors, spacing }) => ({
 *     card: { backgroundColor: colors.surface, padding: spacing.base },
 *   }));
 */
export function useThemedStyles<T extends Record<string, unknown>>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [theme, factory]);
}
