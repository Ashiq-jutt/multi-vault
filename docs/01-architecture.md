# MultiVault — System Architecture

MultiVault is a mobile-first multi-account workspace. It lets a person keep several
independent, isolated sessions for the same service (Personal / Work / Client) and
launch them from one place.

> MultiVault is an original product. It does not clone, repackage, decompile, or
> reproduce any third-party application, its branding, or its assets. It isolates
> **web sessions that the user creates themselves** and links out to natively
> installed apps through public, documented OS mechanisms.

---

## 1. High-level topology

```
┌──────────────────────────────────────────────────────────────────────┐
│                          MOBILE (React Native CLI)                   │
│                                                                      │
│  UI layer          features/* screens · design-system components     │
│  State             Zustand (client state) · TanStack Query (server)  │
│  Runtime isolation InstanceRuntime → native WebView container        │
│                    Android: per-instance data dir + CookieManager    │
│                    iOS:     per-instance WKWebsiteDataStore          │
│  Storage           MMKV (prefs, cache)  ·  Keychain/Keystore (keys)  │
│  Crypto            libsodium/AES-GCM envelope, keys never leave device│
└───────────────┬──────────────────────────────────────────────────────┘
                │ HTTPS (TLS 1.2+) REST + WSS
┌───────────────▼──────────────────────────────────────────────────────┐
│                        BACKEND (NestJS + TypeScript)                 │
│                                                                      │
│  Edge         Helmet · CORS · global rate limit · request-id         │
│  Auth         Argon2id passwords · JWT access (15m) + rotating       │
│               refresh (30d, per-device, reuse-detecting) · TOTP MFA  │
│  Modules      users devices sessions services spaces instances       │
│               sync sharing backups activity notifications            │
│               subscriptions audit health                             │
│  Jobs         BullMQ workers: notifications, backups, retention,     │
│               share-expiry, activity fan-out                         │
│  Realtime     Socket.IO gateway: sync.push, session.revoked          │
└──────┬─────────────────────────────┬──────────────────────┬──────────┘
       │                             │                      │
┌──────▼───────┐            ┌────────▼────────┐    ┌────────▼─────────┐
│  PostgreSQL  │            │      Redis      │    │  FCM / APNs      │
│  source of   │            │  cache, queues, │    │  push delivery   │
│  truth       │            │  rate limiting  │    │                  │
└──────────────┘            └─────────────────┘    └──────────────────┘
```

## 2. Repository layout

```
multi-vault/
├── backend/          NestJS API, Prisma schema, workers
├── mobile/           React Native CLI app
├── docs/             architecture, schema, API, security, platform limits
└── project-detal.txt original brief
```

## 3. What lives where — the isolation boundary

This is the single most important architectural decision in the product.

| Data class                                   | Device | Backend | Notes                                        |
| -------------------------------------------- | :----: | :-----: | -------------------------------------------- |
| Instance metadata (name, icon, space, order)  |   ✅   |   ✅    | Synced in cleartext — it is the user's own label data |
| Instance settings (UA, notifications, flags)  |   ✅   |   ✅    | Synced                                       |
| Cookies / localStorage / cache of a session   |   ✅   |   ❌    | **Never leaves the device by default**       |
| Encrypted session vault (opt-in Pro feature)  |   ✅   |  🔒 blob | E2EE: server stores ciphertext it cannot read |
| Third-party passwords                         |   ❌   |   ❌    | **Never collected, never stored, anywhere**  |
| MultiVault password                           |   ❌   |  hash   | Argon2id, never reversible                   |

The backend is a **metadata and coordination plane**. It is deliberately incapable of
reading a user's third-party sessions. Even in the opt-in encrypted-sync path, the
key is derived on-device from the user's passphrase and never transmitted.

## 4. Backend module map

```
src/
├── main.ts                  bootstrap, helmet, validation, versioning
├── app.module.ts
├── common/                  cross-cutting: guards, filters, interceptors,
│                            decorators, crypto, pagination, dto primitives
├── config/                  typed, validated env configuration
├── infra/
│   ├── prisma/              PrismaService + transaction helpers
│   ├── redis/               ioredis client, cache service, distributed lock
│   └── queue/               BullMQ registration + producers
├── modules/
│   ├── auth/                register, login, refresh rotation, MFA, logout
│   ├── users/               profile, preferences, account deletion
│   ├── devices/             registration, trust, revoke-one, revoke-others
│   ├── sessions/            refresh-token session records
│   ├── services/            catalog of supported services + capabilities
│   ├── spaces/              organisation system
│   ├── instances/           CRUD, duplicate, archive, favourite, reorder
│   ├── sync/                delta pull/push, conflict resolution (LWW+vector)
│   ├── sharing/             time-boxed, permissioned, revocable shares
│   ├── backups/             encrypted config backup + restore
│   ├── activity/            MultiVault event timeline
│   ├── notifications/       FCM fan-out + per-channel preferences
│   ├── subscriptions/       plan state, server-driven entitlement limits
│   └── audit/               tamper-evident audit log
└── workers/                 queue processors run in the same or separate proc
```

## 5. Mobile module map

```
src/
├── app/                  App root, providers, navigation containers
├── design-system/        tokens, theme, primitives (Button, Card, Sheet…)
├── navigation/           typed stacks/tabs, deep links, guards
├── features/
│   ├── auth/  onboarding/  dashboard/  instances/  spaces/  search/
│   ├── security/  devices/  activity/  sharing/  sync/  backup/
│   └── notifications/  subscription/  settings/
├── runtime/              InstanceRuntime — the isolated WebView container
├── services/             api client, secure storage, biometrics, crypto,
│                         analytics, push, connectivity
├── stores/               Zustand slices (session, ui, lock, instances-local)
├── hooks/                shared hooks
└── types/                shared domain types (mirrors backend contracts)
```

## 6. Data flow — launching an instance

```
Dashboard card tap
   └─ guard: app locked? → BiometricGate
      └─ guard: instance locked/private? → per-instance BiometricGate
         └─ InstanceRuntime.acquire(instanceId)
            ├─ resolve partition key  (mv_<instanceId>)
            ├─ Android: WebView with per-instance data directory suffix
            │           + CookieManager scoped to that WebView process
            ├─ iOS:     WKWebView with a non-persistent-per-instance
            │           WKWebsiteDataStore keyed by instanceId
            ├─ apply instance settings (UA, desktop mode, JS, media)
            └─ emit activity event `instance.launched` (queued, offline-safe)
```

`InstanceRuntime` keeps at most **N warm containers** (default 3, configurable) in an
LRU. Anything beyond N is torn down so memory stays flat with 100+ instances.

## 7. Sync model

* Every syncable row carries `version` (monotonic int) and `updatedAt`.
* Client pulls with `?since=<cursor>`; server returns a delta plus a new cursor.
* Client pushes a batch of mutations with the base version it observed.
* Conflict = server version > client base version.
  * Metadata fields → **last-writer-wins per field**, with the loser recorded in
    `sync_records` so the UI can surface "resolved conflict".
  * Deletions win over edits (tombstones are respected).
* Tombstones are retained for 90 days, then reaped by the retention worker.

## 8. Offline behaviour

The mobile app is offline-first for everything the user owns:

* TanStack Query cache is persisted to MMKV, so the dashboard renders instantly.
* Mutations queue into an outbox (`stores/outbox`) and replay on reconnect.
* Instance launch works fully offline for any service already authenticated.
* An `OfflineBanner` shows queued-mutation count and a manual retry.

## 9. Infrastructure (AWS reference deployment)

| Concern        | Choice                                                              |
| -------------- | ------------------------------------------------------------------- |
| Compute        | ECS Fargate, 2+ tasks behind an ALB, rolling deploys                |
| Database       | RDS PostgreSQL 16 Multi-AZ, PITR on, 30-day automated backups       |
| Cache/queues   | ElastiCache Redis 7 (cluster mode off, replica for failover)        |
| Secrets        | AWS Secrets Manager, injected as task env, rotated quarterly        |
| TLS            | ACM cert on ALB, TLS 1.2 minimum, HSTS on                           |
| Object storage | S3 for encrypted backup blobs, SSE-KMS, versioning + lifecycle      |
| Observability  | CloudWatch logs (JSON), OpenTelemetry traces, Sentry for errors     |
| CI/CD          | GitHub Actions → lint, typecheck, test, migrate, deploy             |

See `docs/05-security.md` for the security architecture and
`docs/02-platform-capabilities.md` for what each mobile OS actually permits.
