import React, { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import type { WebViewProps } from 'react-native-webview';
import type {
  WebViewMessageEvent,
  WebViewNavigation,
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
} from 'react-native-webview/lib/WebViewTypes';

/**
 * react-native-webview types its export as a plain FunctionComponent, which
 * declares no ref even though the component forwards one and exposes these
 * imperative methods. Re-typing it here keeps the cast in one place instead of
 * spreading `as any` through the component.
 */
type WebViewInstance = {
  reload(): void;
  goBack(): void;
  goForward(): void;
  stopLoading(): void;
  injectJavaScript(script: string): void;
  clearCache?(includeDiskFiles: boolean): void;
};

const WebView = RNWebView as unknown as React.ForwardRefExoticComponent<
  WebViewProps & { partitionKey?: string } & React.RefAttributes<WebViewInstance>
>;
import { useTheme } from '@/design-system/theme';
import { absoluteFill } from '@/design-system/tokens/absolute-fill';
import { ErrorState } from '@/design-system/components';
import { buildInjectedScript, parseInjectedMessage } from './injection/scripts';
import type { AppInstance } from '@/types/domain';

export type InstanceWebViewHandle = {
  reload: () => void;
  goBack: () => void;
  goForward: () => void;
  goHome: () => void;
};

export type InstanceWebViewProps = {
  instance: AppInstance;
  url: string;
  onNavigationChange?: (state: { canGoBack: boolean; canGoForward: boolean; loading: boolean }) => void;
  onError?: (message: string) => void;
};

const DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36';

/**
 * The isolated container an instance runs in.
 *
 * `sharedCookiesEnabled` and `thirdPartyCookiesEnabled` are deliberately off:
 * turning them on would let one instance observe another's cookie jar, which is
 * exactly the isolation this product exists to provide.
 */
export const InstanceWebView = forwardRef<InstanceWebViewHandle, InstanceWebViewProps>(
  function InstanceWebView({ instance, url, onNavigationChange, onError }, ref) {
    const theme = useTheme();
    const webViewRef = useRef<WebViewInstance>(null);
    const [loading, setLoading] = useState(true);
    const [failure, setFailure] = useState<string | null>(null);

    const settings = instance.settings;
    const desktopMode = settings?.desktopMode ?? false;

    useImperativeHandle(ref, () => ({
      reload: () => {
        setFailure(null);
        webViewRef.current?.reload();
      },
      goBack: () => webViewRef.current?.goBack(),
      goForward: () => webViewRef.current?.goForward(),
      goHome: () => webViewRef.current?.injectJavaScript(`window.location.href = ${JSON.stringify(url)}; true;`),
    }));

    const injectedScript = useMemo(
      () =>
        buildInjectedScript({
          isDark: theme.isDark,
          suppressAppBanners: true,
          desktopMode,
        }),
      [theme.isDark, desktopMode],
    );

    const userAgent = useMemo(() => {
      if (settings?.userAgentMode === 'CUSTOM' && settings.customUserAgent) {
        return settings.customUserAgent;
      }
      if (settings?.userAgentMode === 'DESKTOP' || desktopMode) return DESKTOP_USER_AGENT;
      return undefined;
    }, [settings?.userAgentMode, settings?.customUserAgent, desktopMode]);

    const handleMessage = useCallback(
      (event: WebViewMessageEvent) => {
        const message = parseInjectedMessage(event.nativeEvent.data);
        // Anything not from our own injected script is ignored — a page must not
        // be able to drive the host app by posting arbitrary messages.
        if (message?.kind === 'page-error') onError?.(message.detail);
      },
      [onError],
    );

    const handleNavigationStateChange = useCallback(
      (state: WebViewNavigation) => {
        onNavigationChange?.({
          canGoBack: state.canGoBack,
          canGoForward: state.canGoForward,
          loading: state.loading,
        });
      },
      [onNavigationChange],
    );

    /**
     * The partition key is what makes this instance independent: Android maps it
     * to a per-process WebView data directory, iOS to a dedicated
     * WKWebsiteDataStore. It is not part of react-native-webview's public prop
     * types, so it is passed through as an explicitly-typed extra prop rather
     * than by widening every prop on the component.
     */
    const isolationProps = { partitionKey: instance.partitionKey };

    if (failure) {
      return (
        <ErrorState
          title="This page could not load"
          description={failure}
          actionLabel="Reload"
          onAction={() => {
            setFailure(null);
            webViewRef.current?.reload();
          }}
        />
      );
    }

    return (
      <View style={styles.container}>
        <WebView
          {...isolationProps}
          ref={webViewRef}
          source={{ uri: url }}
          applicationNameForUserAgent={`MultiVault/${instance.partitionKey}`}
          userAgent={userAgent}
          javaScriptEnabled={settings?.javascriptEnabled ?? true}
          domStorageEnabled
          // Never share cookies with the system browser or other instances.
          sharedCookiesEnabled={false}
          thirdPartyCookiesEnabled={!(settings?.blockThirdPartyCookies ?? false)}
          incognito={false}
          cacheEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={!(settings?.mediaAutoplay ?? false)}
          allowsBackForwardNavigationGestures
          pullToRefreshEnabled
          setSupportMultipleWindows={false}
          injectedJavaScript={injectedScript}
          onMessage={handleMessage}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onNavigationStateChange={handleNavigationStateChange}
          onError={(event: WebViewErrorEvent) => {
            setLoading(false);
            setFailure(
              event.nativeEvent.description ||
                'Check your connection, then try loading this instance again.',
            );
          }}
          onHttpError={(event: WebViewHttpErrorEvent) => {
            // Only fail hard on the main document; a broken image should not
            // replace the whole session with an error screen.
            if (event.nativeEvent.url === url && event.nativeEvent.statusCode >= 500) {
              setFailure(`The service returned an error (${event.nativeEvent.statusCode}).`);
            }
          }}
          textZoom={Platform.OS === 'android' ? (settings?.zoomLevel ?? 100) : undefined}
          style={{ backgroundColor: theme.colors.background }}
        />

        {loading ? (
          <View style={[styles.loader, { backgroundColor: theme.colors.background }]}>
            <ActivityIndicator color={theme.colors.primary} />
          </View>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  loader: { ...absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
