# Tech stack — and why

## Mobile

| Choice | Why |
|---|---|
| **React Native CLI** (not Expo) | Needs native modules Expo Go can't provide: partitioned WebViews, keychain/keystore access, screenshot flags, biometric prompts. |
| **TypeScript**, strict | No implicit `any`. The service capability model is only useful if the types enforce it. |
| **React Navigation** (stack + bottom tabs) | Native stack for real platform transitions; a centre FAB overlays the tab bar for the create flow. |
| **TanStack Query** + AsyncStorage persister | Server cache with a persisted layer, so a cold start with no network still renders the vault. |
| **Zustand** | Small client-only state — auth, lock policy, UI preferences, the offline outbox. Kept deliberately separate from server state. |
| **Reanimated** | Runs animations on the UI thread; press-scale and sheet gestures stay smooth while lists render. Every animation checks reduce-motion. |
| **FlashList** | Recycling list. The dashboard has to stay at 60fps past 100 instances. |
| **MMKV** | Synchronous key-value storage — the lock gate has to read policy before first paint. |
| **react-native-keychain** | Secrets go to the iOS keychain and the Android keystore, never to MMKV or AsyncStorage. |
| **react-native-webview** | The instance runtime. One partition per instance is what makes isolation real. |
| **react-native-svg** | All 66 icons are path data in the codebase — no icon font, no third-party asset. |
| **Firebase Cloud Messaging** | Push for security events (new device, revoked session). |

## Backend

| Choice | Why |
|---|---|
| **NestJS** | Module boundaries by default. 17 domain modules stay genuinely separate instead of drifting into one service file. |
| **PostgreSQL + Prisma** | Relational data with real constraints — instances belong to spaces belong to users, shares carry permissions and expiry. Migrations and seeds are versioned with the code. |
| **Redis** | Cache, rate limiting and the BullMQ backend. |
| **BullMQ** | Retention purges, push notifications and backup jobs run off the request path. |
| **WebSockets** | Rename an instance on one device, see it on the others without a poll. |
| **Argon2** | Password hashing with sensible defaults, not a hand-rolled PBKDF2. |
| **Idempotency keys** | Every mutation. An offline outbox retries; without them a retry after a timeout duplicates the record. |

## Infrastructure

- Docker Compose for local Postgres and Redis; the API runs on the host for fast reload.
- A production Dockerfile, health probes and structured logging.
- Nightly backups with a documented restore path.
- Secrets stay server-side. The mobile `env.ts` holds nothing sensitive by design.

## Security model at a glance

| Layer | Measure |
|---|---|
| Account | Argon2 hashing · MFA with recovery codes · password-reset tokens |
| Session | Rotating refresh tokens bound to a device record · per-device revoke · sign out everywhere |
| Transport | HTTPS everywhere · certificate pinning in release builds · strict CORS |
| Device | App PIN · Face ID / fingerprint · lock on background, after restart and on idle · screenshot protection where the platform supports it |
| Instance | Optional per-instance biometric gate, evaluated before the WebView mounts · private mode · clear-session-on-exit |
| Data | Session blobs encrypted on-device; the server stores ciphertext it cannot read |
| API | Per-route throttling · idempotency keys · immutable audit log alongside the user-facing activity feed |
| Boundaries | No third-party passwords stored · no app repackaging · no root · no sandbox or MFA bypass |

## Testing & quality

- Jest + React Native Testing Library on the instance runtime, deep-link handling and
  URL validation.
- ESLint and `tsc --noEmit` clean.
- Skeleton, empty, error and offline states designed for every list rather than added
  later.
- Accessibility: 44pt minimum touch targets, accessibility labels and roles throughout,
  reduce-motion respected.
