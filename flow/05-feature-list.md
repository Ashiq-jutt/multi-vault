# Feature inventory

## Onboarding & authentication

- Splash with session restore
- Three-slide onboarding, written separately for iOS and Android because the platform
  capabilities genuinely differ
- Sign up, sign in, forgot password
- MFA challenge with recovery codes
- Device registration on first sign-in

## The vault (dashboard)

- Grid and list views, toggled and remembered
- Space filter rail with live instance counts
- Sort: custom order, most recent, A–Z
- Favourites, with a one-tap star on every card
- Per-instance status: last used, warm-container indicator, lock indicator, capability badge
- Long-press action sheet: launch, favourite, lock, hide, archive, rename, change icon,
  move space, settings, delete
- Pull to refresh
- Offline banner and a pending-sync banner
- Skeleton, empty and error states

## Instances

- Five-step create flow: service → name → space → privacy → review
- Service catalogue of 15 services, each with capability metadata; plus custom web
  services by URL (https only)
- 12 icon choices and 10 accent colours
- Account label — a note for the user; never a credential
- Duplicate, rename, change icon, move to another space, favourite, archive, delete
- Confirmation with a precise disclosure before every destructive action
- Post-deletion disclosure rendered from the API's own response

## The runtime

- One storage partition per instance: cookies, localStorage, sessionStorage, cache
- LRU pool of up to three warm containers
- Per-instance biometric gate, evaluated before the WebView mounts
- Clear-session-on-exit
- Private mode with screenshot protection
- Desktop-mode user agent
- In-runtime navigation bar: back, forward, home, quick-switch, settings
- Android hardware-back navigates within the instance before leaving it
- Graceful hand-off for services that cannot legitimately be isolated

## Switching & search

- Quick-switch sheet from the dashboard and from inside a running instance
- Recents and favourites sections, plus a filter field
- Global search across instances, account labels, spaces and the service catalogue
- Recent searches

## Spaces

- Create, rename, recolour, change icon, reorder, delete
- Move instances between spaces
- Default space
- Instance counts served by the API

## Security

- Security Center with a 0–100 score and actionable checks
- App PIN with attempt limiting and cooldown
- Face ID / fingerprint unlock
- Lock on background · lock after restart · idle auto-lock with a configurable window
- Screenshot protection where the platform supports it
- Secure logout

## Account & devices

- Device list: name, model, platform, OS version, app version, first seen, last active,
  current-session marker, IP information
- Revoke a session · sign out all other devices
- Explicit note that the list covers MultiVault only, with a pointer to each service's
  own security settings
- Activity log with severity summary, category filters and 90-day retention
- Notifications with unread counts

## Data

- Cross-device sync of names, icons and spaces
- End-to-end encrypted session sync
- Encrypted backup and restore
- Instance sharing with permissions, expiry and an access log

## Subscription

- FREE / PRO / TEAM tiers
- Usage meters for instances, spaces and devices
- Limits enforced server-side from a `PlanLimit` table
- Plain statement of who handles billing and what cancelling does

## Settings

- Profile and plan summary
- Security summary card linking to the Security Center
- Appearance: theme, reduce motion
- Privacy controls
- Sync, backup and restore, shared instances

## Cross-cutting

- Offline-first with an outbox, retry and conflict resolution
- Optimistic updates via TanStack Query
- Idempotency keys on every mutation
- Deep links (`multivault://`)
- Push notifications for security events
- Haptics on every meaningful interaction
- Light and dark themes from one token set
- Reduce-motion and screen-reader support throughout
