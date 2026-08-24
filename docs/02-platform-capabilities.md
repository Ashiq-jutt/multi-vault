# Platform Capabilities & Honest Limitations

The brief is explicit: *"Do not assume that every platform can technically be cloned
or isolated"* and *"Do not fake unsupported platform functionality."* This document is
the contract between what MultiVault claims in its UI and what the operating systems
and third-party services actually permit. **The `services` table in the database
mirrors this document field-for-field, and the UI renders capability badges directly
from it — so the app can never over-promise.**

---

## 1. The three legitimate isolation strategies

MultiVault ships exactly three mechanisms. There is no fourth, and no private-API
fallback.

### A. Isolated WebView instance (`WEBVIEW`)
The core mechanism. MultiVault creates a browser container the user logs into
themselves, with storage that is not shared with any other instance.

* **Android** — `WebView.setDataDirectorySuffix()` (API 28+) gives a process a
  private WebView data directory. MultiVault runs each instance in a dedicated
  WebView service process with the suffix `mv_<instanceId>`, so cookies,
  localStorage, IndexedDB, Service Worker registrations and HTTP cache are
  physically separate directories under the app's own sandbox.
* **iOS** — `WKWebsiteDataStore` per instance. iOS only ships one *persistent*
  data store (`.default()`), so MultiVault keys each instance to its own
  non-persistent store and, on suspend, exports that store's cookies into the
  app's Keychain-protected encrypted vault, re-importing them on next launch.
  This is documented, App-Store-safe API usage.
* Both platforms: no root, no exploits, no sandbox escape, no access to any other
  installed app's data.

### B. Official OAuth/API integration (`OAUTH_API`)
Where a service publishes an OAuth 2.0 / OIDC API (Google, LinkedIn, X, Meta Graph),
MultiVault can hold **multiple independent authorizations** — one per instance —
using the platform's own consent screen. MultiVault never sees the password, the
authorization happens in a system browser (`ASWebAuthenticationSession` /
Chrome Custom Tabs), and only scoped tokens are stored, encrypted, on the device.

### C. Native app hand-off (`NATIVE_HANDOFF`)
For apps where the OS provides no supported multi-instance mechanism, MultiVault
does **not** pretend. It stores the label and metadata, and the launch action opens
the natively installed app via its public deep link / URL scheme, or opens the OS's
own multi-user feature where one exists (see §3).

---

## 2. Per-service reality check

| Service      | Strategy        | Multi-instance? | Honest note surfaced in the UI                                        |
| ------------ | --------------- | :-------------: | --------------------------------------------------------------------- |
| **WhatsApp** | NATIVE_HANDOFF  | ⚠️ Limited      | WhatsApp binds one account per device install and its Web client permits one linked session per browser storage. MultiVault isolates WhatsApp **Web** sessions where the service allows it, and otherwise hands off to the installed app. Cloning the WhatsApp APK is prohibited by its ToS and is not implemented. |
| **Instagram**| WEBVIEW         | ✅ Yes          | instagram.com sessions isolate cleanly per storage partition.          |
| **Facebook** | WEBVIEW + OAUTH | ✅ Yes          | m.facebook.com per-partition; Graph API for official integrations.     |
| **TikTok**   | WEBVIEW         | ✅ Yes          | Web sessions isolate; may prompt for app-open — suppressed politely.   |
| **Gmail / Google** | OAUTH_API + WEBVIEW | ✅ Yes | Google natively supports multi-account. OAuth per instance is the first-class path. |
| **YouTube**  | WEBVIEW + OAUTH | ✅ Yes          | Follows the Google account attached to the partition.                  |
| **X**        | WEBVIEW + OAUTH | ✅ Yes          | Web isolates; API v2 available for official integrations.              |
| **LinkedIn** | WEBVIEW + OAUTH | ✅ Yes          | Web isolates; official API is heavily scope-limited.                   |
| **Custom web service** | WEBVIEW | ✅ Yes         | Any URL the user adds. Full isolation.                                 |

Capability data is served from `GET /v1/services`, and each card in the app shows a
badge: **Full isolation** · **Limited** · **Hand-off only**, with a tappable
explanation. `limitationNote` is required (non-null) for anything not `FULL`.

---

## 3. Android

**What we use**
* `WebView.setDataDirectorySuffix()` — per-process WebView storage (API 28+).
* Dedicated `:instance` service processes, so a crashing WebView cannot take the
  app down and memory is reclaimed on teardown.
* `CookieManager` scoped to the instance process.
* `AndroidKeyStore` (StrongBox where available) for the vault key; keys are
  hardware-backed and non-exportable.
* `BiometricPrompt` (androidx.biometric) for app and per-instance locks.
* `FLAG_SECURE` for screenshot/recorder protection on sensitive screens.
* Shortcut API (`ShortcutManager`) for home-screen instance shortcuts.
* Optional, user-initiated: deep link into **Android's own** Work Profile / Dual
  Messenger / Multiple Users features where the OEM provides them. MultiVault does
  not automate these, it just points the user at them.

**What we deliberately do not do**
* No root, no Magisk, no `su`, no exploits.
* No reading another app's `/data/data` directory.
* No APK repackaging, patching, virtualisation containers, or DEX injection.
* No accessibility-service automation of third-party apps.
* No bypassing SafetyNet / Play Integrity.

**Minimum API level:** 28 (Android 9). Below that, `setDataDirectorySuffix` does not
exist and honest isolation is impossible, so the app requires 28+.

---

## 4. iOS

**What we use**
* `WKWebView` + per-instance `WKWebsiteDataStore` for cookie/storage isolation.
* Keychain (`kSecAttrAccessibleWhenUnlockedThisDeviceOnly`) + Secure Enclave for
  the vault key.
* `LAContext` (Face ID / Touch ID) for app and per-instance locks.
* `ASWebAuthenticationSession` for OAuth — the system browser, never an embedded
  form that could capture a password.
* `SFSafariViewController` where a service refuses embedded WebViews.
* Home-screen shortcuts via a user-installed configuration profile or Shortcuts
  app integration — offered, never silently installed.
* Screenshot protection via a secure overlay on `willResignActive` (iOS provides no
  true `FLAG_SECURE` equivalent, and the UI says so).

**What is impossible on iOS, stated plainly**
* iOS **cannot** clone, sandbox, or run two copies of another vendor's installed
  app. There is no public API, and no private one that survives App Review.
* iOS has exactly one persistent website data store; anything beyond that is
  MultiVault re-hydrating its own encrypted vault (see §1.A).
* MultiVault cannot read another app's keychain, container, or cookies.
* True `FLAG_SECURE` screenshot blocking does not exist; we mitigate, not prevent.

The iOS build therefore markets **isolated web workspaces**, not "app cloning", and
the onboarding copy differs per platform (`features/onboarding/content.ts`).

---

## 5. Hard rules enforced in code

These are not guidelines; they are enforced by lint rules, code review and tests.

1. MultiVault never renders a password field for a third-party service. Login always
   happens inside the isolated WebView on the service's own page, or in the system
   browser via OAuth.
2. MultiVault never intercepts, reads, logs, or transmits credentials typed into an
   instance WebView. JavaScript injection is limited to a documented allow-list
   (dark-mode CSS, "open in app" banner suppression, viewport fixes) and is
   inspectable at `mobile/src/runtime/injection/`.
3. MFA is never bypassed, proxied, or auto-filled.
4. No third-party session data is uploaded unless the user explicitly enables
   encrypted session sync, and then only as ciphertext the server cannot decrypt.
5. Device/session lists for third-party services are only ever shown when that
   service's official API returns them. If it does not, the UI shows a
   "Manage on <service>" deep link to the service's own security page — never a
   fabricated list.
6. The app never claims data was deleted when the OS or the third-party service
   controls it. Private-instance teardown enumerates exactly what is removed
   (local partition, cookies, cache, vault entry) and states what is not
   (server-side session on the service, their audit logs).
