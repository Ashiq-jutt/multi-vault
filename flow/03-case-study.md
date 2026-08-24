# MultiVault — case study

**Multi-account workspace for iOS and Android**
React Native · NestJS · PostgreSQL · Redis

---

## The problem

Plenty of people run more than one account on the same service. A freelancer has their
own Instagram and three clients'. A support lead has a personal WhatsApp and a work one.
An agency has six Gmail logins. The platforms themselves offer almost no help: one
account per app install, and signing in to a second one signs you out of the first.

The workarounds are all bad. Second phone. Second browser profile. Signing in and out
twenty times a day. Or — most commonly — a "cloner" app from a shady corner of the store
that repackages someone else's binary, asks for permissions it has no business having,
and quietly breaks every time the target app updates.

The brief was to build the legitimate version of that product: a real multi-account
workspace that does not clone apps, does not root the device, does not ask for anyone's
password, and does not pretend to capabilities the operating system will not grant.

## The constraint that shaped everything

The hard part is not the dashboard. It's that **the honest answer differs per service
and per platform**, and most products in this space paper over that.

- Android and iOS both sandbox apps. Neither lets one app run a second copy of another.
- WhatsApp binds one account per install, and WhatsApp Web permits one linked session
  per browser storage area. You can hold separate web workspaces; you cannot run two
  copies of the app.
- Some services can be fully isolated in an independent web session. Some can be
  partially isolated. Some can only be handed off to their own installed app.

So capability became a first-class part of the data model rather than a marketing
footnote. Every service in the catalogue carries an `isolationStrategy`, an
`isolationLevel` (`FULL` / `LIMITED` / `HANDOFF_ONLY`) and, where relevant, a plain-English
`limitationNote`. The UI reads it and surfaces it as a badge — **Isolated**, **Limited**,
**Hand-off** — on the service picker, on every instance card, and once more on the review
screen before the user commits. Onboarding copy is written twice, once for each platform,
because the platforms genuinely differ.

That single decision is what separates this from the category it sits next to.

## What I built

### The vault

One dashboard for every instance the user owns. Grid or list, filtered by Space, sorted
by recency, name or a custom order, with favourites and instant global search across
instance names, account labels, spaces and the service catalogue. FlashList keeps
scrolling smooth well past a hundred instances; the sort and view preferences persist in
MMKV and sync across devices.

### The runtime

Each instance runs inside its own storage partition — independent cookies, localStorage,
sessionStorage and cache. The runtime keeps an LRU pool of up to three warm containers so
switching between the accounts someone actually uses is instant, and tears down the least
recently used one beyond that, which is what keeps memory flat as the instance count
grows. Instances marked *clear on exit* wipe their partition on teardown; instances marked
*private* get screenshot protection for as long as they're on screen.

### Security

An app-lock gate sits above the navigator, not inside a screen, so no route can be reached
around it. It enforces a policy the user controls: lock on background, lock after restart,
idle auto-lock with a configurable window, PIN, and Face ID / fingerprint through the OS
keystore. Individual instances can require biometrics of their own, evaluated *before* the
WebView is ever mounted.

The Security Center scores the account out of 100 and lists the specific things that would
raise it — a checklist, not a grade. On the server: Argon2 hashing, MFA with recovery
codes, refresh tokens rotated and bound to a device session, per-route throttling, TLS
pinning in release builds, and an immutable audit log alongside the user-facing activity
feed.

Session sync is end-to-end encrypted. Blobs are encrypted on the device; the server
stores ciphertext it cannot read, and the UI says exactly that rather than implying more.

### Offline-first

Every mutation is optimistic locally and queued in an outbox in MMKV. Cached instances
open with no network at all. When connectivity returns the queue drains with backoff, and
because every mutation carries an idempotency key, a retry after a timeout can never
create a duplicate.

### The backend

NestJS split into 17 domain modules — auth, users, devices, sessions, instances, spaces,
services, sharing, sync, backups, subscriptions, notifications, activity, audit, realtime,
health — over a 23-model Prisma schema. 85 REST endpoints across 15 controllers, a
WebSocket gateway for cross-device instance updates, Redis for caching and rate limiting,
and BullMQ workers for anything that must not block a request: activity retention, push
notifications, backup jobs.

Plan limits (instances, spaces, devices) live in a `PlanLimit` table and are enforced
server-side, so the client can never talk itself into more than it's entitled to.

### The design system

One token set — colour, type, spacing on a 4pt grid, radius, five elevation levels, three
spring presets — defined once and consumed through a themed provider. No component
hardcodes a hex value, which is why light and dark mode are the same components rather
than two implementations. 16 primitives and 66 icons drawn from scratch on a 24×24 grid;
no third-party icon assets. Motion respects reduce-motion, touch targets meet the 44pt
minimum, and every list has a designed skeleton, empty, error and offline state.

## Decisions worth calling out

**Capability metadata in the schema, not the copy.** A limited service can never
accidentally look like a fully isolated one, because the badge is derived from the
service record rather than written by hand per screen.

**The limitation warning appears before the user commits.** On the picker, not in a
support article after the instance exists.

**Destructive actions disclose precisely.** Deleting an instance lists what was erased on
the device, what was removed from MultiVault's servers, and — explicitly — that the user's
account with the service itself is untouched. The post-deletion dialog renders the API's
own disclosure rather than a locally invented promise.

**Device management covers MultiVault only, and says so.** The app will not invent a list
of devices signed in to Instagram or Google; it points at those services' own security
settings instead.

**The lock gate wraps the navigator.** Cheaper and safer than remembering to guard each
screen.

## Result

A complete, coherent product: 21 screens, 85 endpoints, 23 models, ~21,600 lines of
strict-mode TypeScript, a full design system, a Docker Compose development stack and a
deploy-ready image — with a security and honesty model that would survive both an app
review and a security audit.

---

*Product architecture, UX, design system, mobile app, API, database and security model
delivered as a single codebase.*
