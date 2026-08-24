/**
 * The complete, auditable set of JavaScript MultiVault injects into an instance.
 *
 * HARD RULE (docs/02-platform-capabilities.md §5.2): injected script must never
 * read, log, or transmit anything the user types or views. Nothing here touches
 * form fields, cookies, storage, or page content. Every script below is either
 * cosmetic or suppresses an interstitial the user did not ask for.
 *
 * Anything added to this file changes the app's privacy posture and requires a
 * security review.
 */

/** Prevents pinch-zoom breakage on sites that ship a desktop viewport. */
export const VIEWPORT_FIX = `
(function () {
  var meta = document.querySelector('meta[name="viewport"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'viewport';
    document.head.appendChild(meta);
  }
  meta.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
})();
true;
`;

/**
 * Hides "Open in app" interstitials that would bounce the user out of their
 * isolated session and into the shared, single-account native app.
 *
 * Matches on structural hints only; it does not read page text into JS.
 */
export const SUPPRESS_APP_BANNER = `
(function () {
  var style = document.createElement('style');
  style.setAttribute('data-multivault', 'banner-suppression');
  style.textContent = [
    '[class*="smart-banner" i]',
    '[class*="app-banner" i]',
    '[id*="smart-banner" i]',
    '[data-testid*="app-banner" i]',
    'meta[name="apple-itunes-app"]'
  ].join(',') + '{display:none !important;}';
  document.documentElement.appendChild(style);
})();
true;
`;

/** Forces a dark canvas on sites with no dark theme, when the app is in dark mode. */
export const DARK_MODE_HINT = `
(function () {
  var meta = document.createElement('meta');
  meta.name = 'color-scheme';
  meta.content = 'dark light';
  document.head.appendChild(meta);
})();
true;
`;

/** Reports page-level errors so the runtime can show an honest error state. */
export const ERROR_REPORTER = `
(function () {
  function post(kind, detail) {
    if (!window.ReactNativeWebView) return;
    // Only the error kind and a truncated message are forwarded — never a URL,
    // page title, or any content from the page.
    window.ReactNativeWebView.postMessage(JSON.stringify({
      source: 'multivault',
      kind: kind,
      detail: String(detail || '').slice(0, 120)
    }));
  }
  window.addEventListener('error', function (event) { post('page-error', event.message); }, true);
  window.addEventListener('unhandledrejection', function () { post('page-error', 'promise'); });
})();
true;
`;

export type InjectionOptions = {
  isDark: boolean;
  suppressAppBanners: boolean;
  desktopMode: boolean;
};

/** Composes the scripts enabled for this instance. Order is deliberate. */
export function buildInjectedScript(options: InjectionOptions): string {
  const parts = [ERROR_REPORTER];
  if (!options.desktopMode) parts.push(VIEWPORT_FIX);
  if (options.suppressAppBanners) parts.push(SUPPRESS_APP_BANNER);
  if (options.isDark) parts.push(DARK_MODE_HINT);
  return parts.join('\n');
}

/** Messages the injected script may send. Anything else is ignored. */
export type InjectedMessage = { source: 'multivault'; kind: 'page-error'; detail: string };

export function parseInjectedMessage(raw: string): InjectedMessage | null {
  try {
    const parsed = JSON.parse(raw) as InjectedMessage;
    return parsed?.source === 'multivault' && parsed.kind === 'page-error' ? parsed : null;
  } catch {
    return null;
  }
}
