import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design-system/theme';
import {
  Button,
  EmptyState,
  Icon,
  LoadingState,
  ServiceAvatar,
  Text,
} from '@/design-system/components';
import { useInstance } from '@/hooks/queries';
import { InstanceRuntime } from '@/runtime/InstanceRuntime';
import { InstanceWebView, type InstanceWebViewHandle } from '@/runtime/InstanceWebView';
import { resolveHandoffTarget, resolveInstanceUrl, resolveLaunchMode } from '@/runtime/partition';
import { biometrics } from '@/services/security/biometrics';
import { screenSecurity } from '@/services/security/screen-security';
import { haptics } from '@/services/haptics';
import { QuickSwitchSheet } from '../dashboard/components/QuickSwitchSheet';
import type { RootStackParamList } from '@/navigation/types';

export function InstanceRuntimeScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const insets = useSafeAreaInsets();
  const route = useRoute<RouteProp<RootStackParamList, 'InstanceRuntime'>>();
  const { instanceId } = route.params;

  const webViewRef = useRef<InstanceWebViewHandle>(null);
  const { data: instance, isLoading, isError } = useInstance(instanceId);

  const [unlocked, setUnlocked] = useState(false);
  const [unlockFailed, setUnlockFailed] = useState<string | null>(null);
  const [navState, setNavState] = useState({ canGoBack: false, canGoForward: false, loading: true });
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const requiresBiometric = instance?.requiresBiometric ?? false;
  const isPrivate = instance?.isPrivate ?? false;

  // Per-instance biometric gate, evaluated before the WebView is ever mounted.
  useEffect(() => {
    if (!instance) return;
    if (!requiresBiometric) {
      setUnlocked(true);
      return;
    }

    let cancelled = false;
    void biometrics.authenticate(`Unlock ${instance.label}`).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setUnlocked(true);
        haptics.success();
      } else {
        setUnlockFailed(result.message);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [instance, requiresBiometric]);

  // Private instances get screenshot protection for as long as they are on screen.
  useEffect(() => {
    if (!isPrivate) return;
    void screenSecurity.setEnabled(true);
    return () => void screenSecurity.setEnabled(false);
  }, [isPrivate]);

  // Acquire a warm container, and release it (wiping first if the instance is
  // set to clear on exit) when the screen unmounts.
  useEffect(() => {
    if (!instance || !unlocked) return;
    void InstanceRuntime.acquire(instance);

    return () => {
      InstanceRuntime.release(instance.id, {
        clearOnExit: instance.settings?.clearOnExit ?? false,
        partitionKey: instance.partitionKey,
      });
    };
  }, [instance, unlocked]);

  // Android back navigates within the instance before it leaves the screen.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (navState.canGoBack) {
        webViewRef.current?.goBack();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [navState.canGoBack]);

  const url = instance ? resolveInstanceUrl(instance) : null;
  const launchMode = instance ? resolveLaunchMode(instance) : 'unavailable';

  const openExternally = useCallback(async () => {
    if (!instance) return;
    const target = resolveHandoffTarget(instance);
    if (!target) return;

    const appTarget = target.startsWith('package:') ? null : target;
    if (appTarget && (await Linking.canOpenURL(appTarget))) {
      await Linking.openURL(appTarget);
      return;
    }
    if (url) await Linking.openURL(url);
  }, [instance, url]);

  if (isLoading) return <LoadingState label="Opening instance" />;

  if (isError || !instance) {
    return (
      <EmptyState
        icon="alert-circle"
        title="Instance unavailable"
        description="This instance could not be opened. It may have been deleted on another device."
        actionLabel="Go back"
        onAction={() => navigation.goBack()}
      />
    );
  }

  if (requiresBiometric && !unlocked) {
    return (
      <View style={[styles.gate, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <ServiceAvatar
          iconKey={instance.iconKey}
          color={instance.accentColor}
          label={instance.label}
          size={64}
        />
        <Text variant="title" align="center" style={{ marginTop: theme.spacing.lg }}>
          {instance.label} is locked
        </Text>
        <Text
          variant="bodySmall"
          color="textSecondary"
          align="center"
          style={{ marginTop: theme.spacing.sm, maxWidth: 300 }}>
          {unlockFailed ?? 'Verify to open this instance.'}
        </Text>

        <Button
          label="Try again"
          onPress={() => {
            setUnlockFailed(null);
            void biometrics.authenticate(`Unlock ${instance.label}`).then((result) => {
              if (result.ok) setUnlocked(true);
              else setUnlockFailed(result.message);
            });
          }}
          style={{ marginTop: theme.spacing.xl }}
        />
        <Button label="Go back" variant="ghost" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  /**
   * Hand-off services get an explicit explanation instead of a broken WebView.
   * This is where the app refuses to fake capability it does not have.
   */
  if (launchMode === 'handoff' || !url) {
    return (
      <View style={[styles.gate, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <ServiceAvatar
          iconKey={instance.iconKey}
          color={instance.accentColor}
          label={instance.label}
          size={64}
        />
        <Text variant="title" align="center" style={{ marginTop: theme.spacing.lg }}>
          {instance.service?.name ?? instance.label} opens in its own app
        </Text>
        <Text
          variant="bodySmall"
          color="textSecondary"
          align="center"
          style={{ marginTop: theme.spacing.sm, maxWidth: 320 }}>
          {instance.service?.limitationNote ??
            'This service requires its native app, so MultiVault keeps your label and settings and hands off to the installed app. Sessions cannot be isolated here.'}
        </Text>

        <Button
          label="Open the app"
          icon={<Icon name="external-link" size={16} color={theme.colors.onPrimary} />}
          onPress={() => void openExternally()}
          style={{ marginTop: theme.spacing.xl }}
        />
        <Button label="Go back" variant="ghost" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Top bar */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + 6,
            paddingHorizontal: theme.spacing.md,
            backgroundColor: theme.colors.surface,
            borderBottomColor: theme.colors.border,
          },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close instance"
          hitSlop={theme.hitSlop}
          onPress={() => navigation.goBack()}>
          <Icon name="chevron-down" size={22} color={theme.colors.text} />
        </Pressable>

        <View style={styles.topBarTitle}>
          <ServiceAvatar
            iconKey={instance.iconKey}
            color={instance.accentColor}
            label={instance.label}
            size={26}
          />
          <View style={{ marginLeft: theme.spacing.sm, flex: 1 }}>
            <Text variant="label" numberOfLines={1}>
              {instance.label}
            </Text>
            <Text variant="caption" color="textTertiary" numberOfLines={1}>
              {navState.loading ? 'Loading…' : (instance.accountLabel ?? instance.service?.name ?? 'Isolated session')}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reload"
          hitSlop={theme.hitSlop}
          onPress={() => webViewRef.current?.reload()}>
          <Icon name="refresh" size={20} color={theme.colors.textSecondary} />
        </Pressable>
      </View>

      <InstanceWebView ref={webViewRef} instance={instance} url={url} onNavigationChange={setNavState} />

      {/* Bottom bar */}
      <View
        style={[
          styles.bottomBar,
          {
            paddingBottom: insets.bottom + 6,
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
          },
        ]}>
        <BarButton
          icon="chevron-left"
          label="Back"
          disabled={!navState.canGoBack}
          onPress={() => webViewRef.current?.goBack()}
        />
        <BarButton
          icon="chevron-right"
          label="Forward"
          disabled={!navState.canGoForward}
          onPress={() => webViewRef.current?.goForward()}
        />
        <BarButton icon="vault" label="Home" onPress={() => webViewRef.current?.goHome()} />
        <BarButton
          icon="zap"
          label="Switch"
          highlight
          onPress={() => {
            haptics.impactLight();
            setSwitcherOpen(true);
          }}
        />
        <BarButton
          icon="settings"
          label="Settings"
          onPress={() =>
            navigation.navigate('InstanceSettings', { instanceId: instance.id })
          }
        />
      </View>

      <QuickSwitchSheet
        visible={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        onSelect={(next) =>
          navigation.replace('InstanceRuntime', { instanceId: next.id })
        }
      />
    </View>
  );
}

function BarButton({
  icon,
  label,
  onPress,
  disabled = false,
  highlight = false,
}: {
  icon: 'chevron-left' | 'chevron-right' | 'vault' | 'zap' | 'settings';
  label: string;
  onPress: () => void;
  disabled?: boolean;
  highlight?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.barButton}>
      <Icon
        name={icon}
        size={20}
        color={
          disabled
            ? theme.colors.textTertiary
            : highlight
              ? theme.colors.primary
              : theme.colors.textSecondary
        }
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gate: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', marginHorizontal: 12 },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  barButton: { paddingHorizontal: 18, paddingVertical: 6 },
});
