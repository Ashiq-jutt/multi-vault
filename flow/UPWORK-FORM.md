# Upwork portfolio — fill-in guide

One file, one section per field on the form. Copy the block under each **Paste this**
heading exactly as it is. Character counts are measured, not estimated.

**The single most important thing:** the left-hand *Project description* box is capped
at 600 characters — that is why you ran out of room. It is a teaser, not the write-up.
The real content goes in the **content blocks on the right**, which have no practical
limit. Sections 6 and 7 below cover those.

---

## 1. Project title  *(required · 70 characters)*

**Paste this** — 62 characters:

```
MultiVault — Multi-Account Manager App (React Native + NestJS)
```

If you would rather lead with the outcome than the stack, both of these also fit:

| Alternative | Chars |
|---|---|
| `MultiVault — Run Every Account From One App, Fully Isolated` | 58 |
| `MultiVault — Secure Multi-Account Workspace for iOS & Android` | 60 |

Keep the em dash. Upwork search matches on words, and "React Native" plus "NestJS" in
the title is what makes this project surface for the clients you want.

---

## 2. Your role  *(optional · 100 characters)*

Fill it in. It is the fastest way to tell a client you did the whole thing, not one slice.

**Paste this** — 80 characters:

```
Full-stack mobile engineer & product designer — React Native, NestJS, PostgreSQL
```

---

## 3. Project description  *(required · 600 characters)*

Three short paragraphs: what it is, what you built, and the one thing that sets it apart.
Leave the blank lines in — they render as paragraph breaks and make it scannable.

**Paste this** — 574 characters:

```
MultiVault lets one person run several accounts on the same service — personal, work, client — each in its own isolated session, one tap apart. No app cloning, no root, no third-party passwords stored.

I built it end to end: UX and design system, a 21-screen React Native app, and a NestJS API with 85 endpoints over PostgreSQL, Redis and BullMQ. Every instance gets its own storage partition; biometrics, policy-driven auto-lock and end-to-end encrypted sync protect the vault.

Where a platform genuinely cannot isolate a service, the app says so before the user commits.
```

---

## 4. Skills and deliverables  *(required · 5 maximum)*

Type each one and pick the matching suggestion from Upwork's list — a skill that does not
match their taxonomy will not filter you into search results.

Add these five, in this order:

1. `React Native`
2. `Mobile App Development`
3. `NestJS`
4. `PostgreSQL`
5. `TypeScript`

That covers the two things clients search for (React Native, mobile app development) and
the three that prove the back end is yours too.

**Swap only if you are targeting a different kind of job:**

- chasing design work → replace `TypeScript` with `UI/UX Design`
- chasing back-end work → replace `React Native` with `Node.js`
- chasing security work → replace `PostgreSQL` with `Application Security`

---

## 5. Related Upwork job  *(optional)*

Leave it empty unless MultiVault came out of a contract on your Upwork history. Linking a
real job attaches the client's feedback to the portfolio item, which is worth a lot — but
only link the job this project actually came from.

---

## 6. The content area on the right — how it works

The right-hand panel is the actual portfolio page. The green box you have selected is one
**content block**: a *Heading* line and a *body text* line. `+ Add content` adds another
block below it, and the ↑ ↓ buttons reorder them.

**Switch the toggle from `Plain text` to `Markdown` before you start.** In Plain text your
bullet lists come out as a single run-on paragraph. In Markdown, `- ` at the start of a
line becomes a real bullet.

Build the page in this order:

| Order | Block | What goes in it |
|---|---|---|
| 1 | Video | `+ Add content` → upload `video/multivault-demo-720p.mp4` (see section 8) |
| 2 | Text block | Heading `The problem` |
| 3 | Text block | Heading `What I built` |
| 4 | Text block | Heading `How it's engineered` |
| 5 | Text block | Heading `The part most people get wrong` |
| 6 | Text block | Heading `Delivered` |

The video first is deliberate — it is the thing that holds attention, and everything below
it is there for the client who is already interested.

---

## 7. Content blocks — paste-ready

Each block below gives you the **Heading** field and the **Enter your text** field.
Markdown mode assumed.

### Block 2 — Heading

```
The problem
```

### Block 2 — Text

```
Plenty of people run more than one account on the same service. A freelancer has their own Instagram and three clients'. An agency has six Gmail logins. The platforms offer no help: one account per install, and signing in to a second signs you out of the first.

The usual workarounds are a second phone, a second browser, or a "cloner" app that repackages someone else's binary and breaks on every update.

MultiVault is the legitimate version of that product.
```

### Block 3 — Heading

```
What I built
```

### Block 3 — Text

```
- **A vault of instances.** One dashboard for every account, in grid or list, organised into Spaces, with favourites, custom ordering and instant global search. Virtualised so it stays at 60fps past 100 instances.
- **One-tap switching.** A quick-switch sheet reachable from the dashboard and from inside a running instance.
- **True session isolation.** Each instance runs in its own storage partition — independent cookies, localStorage, sessionStorage and cache. An LRU pool keeps three containers warm so switching is instant while memory stays flat.
- **A five-step create flow.** Service, name, space, privacy, review — with per-instance biometric locks, private mode and clear-session-on-exit.
- **A real Security Center.** Scored, with actionable checks: app PIN, Face ID, lock on background, lock after restart, idle auto-lock, screenshot protection.
- **Account control.** Device and session management with one-tap revoke, a 90-day activity log, and plan limits enforced server-side.
- **Offline-first.** Cached instances open with no network; every edit queues in an outbox and syncs on reconnect.
```

### Block 4 — Heading

```
How it's engineered
```

### Block 4 — Text

```
**Mobile** — React Native CLI and TypeScript, React Navigation, TanStack Query with a persisted cache, Zustand, Reanimated, MMKV, Keychain/Keystore, FlashList. A design system of 16 primitives, 66 hand-drawn icons and one token set: no component hardcodes a colour, so light and dark are the same components rather than two implementations.

**Backend** — NestJS, 85 REST endpoints across 17 domain modules, PostgreSQL via Prisma with 23 models, Redis for cache and rate limiting, BullMQ workers for retention and notifications, and a WebSocket gateway for cross-device updates.

**Security** — Argon2 hashing, MFA, rotating refresh tokens bound to a device session, per-route throttling, TLS pinning, idempotency keys on every mutation, and an immutable audit log. Session blobs sync end-to-end encrypted: the server stores ciphertext it cannot read.
```

### Block 5 — Heading

```
The part most people get wrong
```

### Block 5 — Text

```
Multi-account tooling lives right next to a line it must not cross. This build stays on the right side of it, deliberately:

- no repackaging or cloning of third-party apps
- no root, no sandbox bypass, no MFA bypass
- no third-party passwords stored — users sign in on the service's own page
- and where a platform genuinely cannot isolate a service, the app says so in the UI **before** the user commits, then hands off to the official app instead of faking it

That honesty is in the data model, not the marketing copy. Every service carries a capability record, and the UI surfaces it as an "Isolated", "Limited" or "Hand-off" badge on the service picker, on every instance card, and again on the review screen. iOS onboarding copy differs from Android's, because the platforms genuinely differ.
```

### Block 6 — Heading

```
Delivered
```

### Block 6 — Text

```
21 screens · 85 REST endpoints · 23 data models · ~21,600 lines of strict-mode TypeScript · a full design system · a Docker Compose development stack and a deploy-ready image.

Product architecture, UX, design system, mobile app, API, database and security model — delivered as one coherent codebase.
```

---

## 8. The video

Two encodes are in `upwork/video/`. Both are the same 48-second film.

| File | Size | Use |
|---|---|---|
| `multivault-demo-720p.mp4` | 13 MB | **Upload this one.** 1280×720, safest against upload limits |
| `multivault-demo-1080p.mp4` | 20 MB | 1920×1080, for LinkedIn, your own site, or a Vimeo/YouTube link |

It runs 48 seconds — under the one-minute mark — and covers the whole flow in 17 beats:
onboarding, app lock, the vault in both themes, quick switch, search, spaces, the create
flow, the review step, the isolated runtime, deletion disclosure, Security Center,
activity, devices, plans, and a closing card with the stack.

No audio track, which is correct for this context: portfolio videos autoplay muted, and
every point is on screen as text.

**If Upwork rejects the upload,** put the 1080p file on YouTube as *unlisted*, then add a
link block pointing at it. Unlisted still plays inline for anyone with the link and keeps
it off your public channel.

---

## 9. Before you hit publish

- [ ] Title is under 70 characters and names both React Native and NestJS
- [ ] Role field filled in — do not skip it
- [ ] Description pasted whole, blank lines intact, no red character warning
- [ ] Exactly 5 skills, each picked from Upwork's suggestions rather than typed free-hand
- [ ] Toggle set to **Markdown** before pasting any block with `-` bullets
- [ ] Video is the first content block
- [ ] Five text blocks in the order in section 6
- [ ] Preview it once on a phone — most clients open Upwork on mobile

## 10. What is where

```
upwork/
├─ UPWORK-FORM.md   ← this file
├─ video/           ← the two encodes
├─ slides/          ← 10 portfolio images, if you ever want stills as well
├─ screenshots/     ← 16 individual app screens
└─ _render/         ← the generator for all of the above
```
