# Upwork portfolio listing — ready to paste

---

## Project title

> **MultiVault — Multi-Account Manager App (React Native + NestJS)**

Alternatives, if you want a different emphasis:

- MultiVault — Secure Multi-Account Workspace for iOS & Android
- Multi-Account Manager: React Native App + NestJS API + PostgreSQL
- MultiVault — Run Every Account From One App, Fully Isolated

---

## Project description

*(Paste the block below into Upwork's description field. It reads top-down: what it is,
what I built, how it's engineered, and what made it hard.)*

**MultiVault is a production-grade mobile app for people who run several accounts on the
same service — a personal and a work WhatsApp, three Instagram accounts, a client's
Gmail — and are tired of signing out, juggling browsers, or carrying a second phone.**

Every account lives in its own isolated instance with its own cookies, storage and login
session. Signing in to one never signs you in to another. Switching between them takes
one tap.

I delivered the whole product: architecture, UX, design system, the React Native app,
the NestJS API, the PostgreSQL schema and the security model.

**What the app does**

- **A vault of instances.** One dashboard for every account, in grid or list view,
  organised into Spaces (Personal, Work, Clients…), with favourites, recents, custom
  ordering and instant global search. Virtualised so it stays at 60fps past 100
  instances.
- **One-tap switching.** A quick-switch sheet reachable from the dashboard and from
  inside a running instance — no navigating back through settings.
- **True session isolation.** Each instance runs in its own storage partition:
  independent cookies, localStorage, sessionStorage and cache. An LRU pool keeps up to
  three containers warm so switching feels instant while memory stays flat.
- **A five-step create flow.** Service → name → space → privacy → review, with
  per-instance biometric locks, private mode, clear-session-on-exit and desktop mode.
- **A real Security Center.** Scored, with actionable checks: app PIN, Face ID /
  fingerprint, lock-on-background, lock-after-restart, idle auto-lock, and screenshot
  protection where the platform genuinely supports it.
- **Account control.** Device and session management with one-tap revoke, a 90-day
  activity log, and subscription limits enforced server-side.
- **Offline-first.** Cached instances still open with no network; every edit queues in
  an outbox and syncs on reconnect.

**How it's built**

- **Mobile** — React Native CLI + TypeScript, React Navigation, TanStack Query with a
  persisted cache, Zustand, Reanimated, MMKV, Keychain/Keystore, FlashList,
  react-native-svg. A design system of 16 primitives, 66 hand-drawn icons and a single
  token set — no component hardcodes a colour, and light and dark are the same
  components.
- **Backend** — NestJS + TypeScript, 85 REST endpoints across 17 domain modules,
  PostgreSQL via Prisma (23 models, migrations and seeds), Redis for cache and rate
  limiting, BullMQ workers for retention and notifications, and a WebSocket gateway for
  cross-device updates.
- **Security** — Argon2 password hashing, MFA, rotating refresh tokens bound to a
  device session, per-route throttling, TLS pinning, idempotency keys on every mutation,
  and an immutable audit log. Session blobs sync end-to-end encrypted: the server stores
  ciphertext it cannot read.

**The part most people get wrong**

Multi-account tooling lives right next to a line it must not cross. This build stays on
the right side of it, deliberately:

- no repackaging or cloning of third-party apps
- no root, no sandbox bypass, no MFA bypass
- no third-party passwords stored — users sign in on the service's own page
- and where a platform genuinely can't isolate a service, the app **says so in the UI
  before the user commits**, then hands off to the official app instead of faking it

That honesty is built into the data model: every service carries a capability record,
and the interface surfaces it as an "Isolated", "Limited" or "Hand-off" badge on the
service picker, on every instance card, and again on the review screen. iOS onboarding
copy differs from Android's, because the platforms genuinely differ.

**Delivered:** 21 screens · 85 REST endpoints · 23 data models · ~21k lines of
TypeScript · full design system · Docker Compose dev stack and a deploy-ready image.

---

## Skills / tags to attach

`React Native` · `TypeScript` · `NestJS` · `Node.js` · `PostgreSQL` · `Prisma` ·
`Redis` · `Mobile App Development` · `iOS Development` · `Android` · `REST API` ·
`UI/UX Design` · `Design Systems` · `Application Security` · `WebSockets` · `Docker`

## Suggested Upwork category

Mobile Development → Mobile App Development (cross-platform)
