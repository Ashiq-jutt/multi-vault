import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/design-system/theme';
import { QueryProvider } from './QueryProvider';
import { ErrorBoundary } from './ErrorBoundary';
import { AppLockGate } from './AppLockGate';
import { RootNavigator } from '@/navigation/RootNavigator';
import { useAuthStore } from '@/stores/auth.store';
import { registerLockAppStateListener } from '@/stores/lock.store';
import { registerOutboxFlushOnReconnect } from '@/stores/outbox.store';

export default function App() {
  const bootstrap = useAuthStore((state) => state.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const unregisterLock = registerLockAppStateListener();
    const unregisterOutbox = registerOutboxFlushOnReconnect();
    return () => {
      unregisterLock();
      unregisterOutbox();
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ErrorBoundary>
            <QueryProvider>
              {/* The lock gate mounts above the navigator, so no protected
                  screen can render behind the lock screen. */}
              <AppLockGate>
                <RootNavigator />
              </AppLockGate>
            </QueryProvider>
          </ErrorBoundary>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
