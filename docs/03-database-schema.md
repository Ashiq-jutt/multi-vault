# Database Schema (PostgreSQL 16)

The authoritative definition is `backend/prisma/schema.prisma`. This document
explains the intent, the invariants and the indexing strategy.

## Conventions

* **Primary keys** — UUID v7 (time-ordered) generated in the app layer, so indexes
  stay locality-friendly without leaking sequential counts.
* **Timestamps** — `timestamptz`, always UTC, `createdAt` / `updatedAt` on every row.
* **Soft deletion** — `deletedAt timestamptz NULL` on user-owned, syncable rows
  (spaces, instances, shares). Deleted rows become sync tombstones and are reaped
  after 90 days. Non-syncable operational rows (sessions, activity) hard-delete.
* **Optimistic concurrency** — `version int NOT NULL DEFAULT 1`, bumped on every
  write; sync uses it for conflict detection.
* **Ownership** — every user-owned table has `userId` with
  `ON DELETE CASCADE`, so account deletion is a single transactional cascade.
* **No third-party secrets** — there is no column anywhere in this schema that can
  hold a third-party password. Session material lives only in
  `encrypted_session_blobs` as opaque ciphertext with a server-unreadable key.

## Tables

### Identity
| Table | Purpose | Key columns / invariants |
| ----- | ------- | ------------------------ |
| `users` | MultiVault account | `email` citext UNIQUE, `passwordHash` (Argon2id), `mfaSecret` (AES-GCM encrypted at rest), `mfaEnabled`, `status`, `emailVerifiedAt` |
| `mfa_recovery_codes` | One-time MFA fallback | `codeHash` (Argon2id), `usedAt`; 10 per user, regenerated as a set |
| `devices` | A physical install of the app | UNIQUE `(userId, installationId)`, `platform`, `model`, `osVersion`, `appVersion`, `pushToken`, `firstSeenAt`, `lastActiveAt`, `trusted` |
| `sessions` | One refresh-token lineage per device | `refreshTokenHash` (SHA-256), `familyId`, `rotatedFrom`, `expiresAt`, `revokedAt`, `revokedReason`, `ip`, `userAgent` |

**Refresh-token reuse detection:** each rotation writes a new row pointing at
`rotatedFrom`. Presenting an already-rotated token revokes the whole `familyId` and
raises a `security.token_reuse` activity event.

### Catalog
| Table | Purpose |
| ----- | ------- |
| `services` | Server-driven catalog: slug, name, brand colour, icon key, `isolationStrategy` (`WEBVIEW` \| `OAUTH_API` \| `NATIVE_HANDOFF`), `isolationLevel` (`FULL` \| `LIMITED` \| `HANDOFF_ONLY`), `limitationNote`, `baseUrl`, `defaultUserAgent`, `androidPackage`, `iosScheme`, `capabilities` jsonb, `enabled`, `sortOrder` |

`CHECK (isolationLevel = 'FULL' OR limitationNote IS NOT NULL)` — the database
itself refuses to store a non-full-isolation service without an honest explanation.

### Workspace
| Table | Purpose | Notes |
| ----- | ------- | ----- |
| `spaces` | Personal / Work / Clients / … | UNIQUE `(userId, lower(name))` where not deleted; `position` for manual ordering; `isDefault` |
| `app_instances` | One isolated account instance | `serviceId` (nullable for custom web), `customUrl`, `label`, `iconKey`, `accentColor`, `spaceId`, `isFavorite`, `isArchived`, `isPrivate`, `requiresBiometric`, `lastUsedAt`, `launchCount`, `position`, `partitionKey` (UNIQUE, the on-device storage key) |
| `instance_settings` | 1:1 with instance | `userAgentMode`, `desktopMode`, `javascriptEnabled`, `mediaAutoplay`, `blockThirdPartyCookies`, `notificationsEnabled`, `clearOnExit`, `autoDeleteAfterDays`, `proxyLabel` |
| `encrypted_session_blobs` | Opt-in E2EE session vault | `instanceId`, `ciphertext` bytea, `nonce`, `keyDerivation` jsonb, `algorithm`, `sizeBytes`. Server can never decrypt. |

`CHECK ((serviceId IS NOT NULL) <> (customUrl IS NOT NULL))` — an instance is either
a catalog service or a custom URL, never both, never neither.

### Sharing
| Table | Purpose |
| ----- | ------- |
| `shared_instances` | A time-boxed grant from owner → recipient. `tokenHash`, `permission`, `expiresAt`, `revokedAt`, `maxUses`, `useCount`, `status` |
| `instance_permissions` | Effective permission rows resolved from a share: `VIEW` \| `USE` \| `MANAGE` |
| `share_access_logs` | Every redemption/use: who, when, from where |

Shares never carry credentials. A `USE` share transmits **configuration**
(URL, user-agent, settings) plus, only if the owner explicitly opts in and the
recipient is on a Team plan, an E2EE session blob re-wrapped to the recipient's
public key. The owner can revoke at any time, which invalidates the grant server-side
and pushes `share.revoked` to the recipient's devices.

### Operations
| Table | Purpose |
| ----- | ------- |
| `sync_records` | Per-device sync cursor + conflict ledger |
| `backups` | Backup manifest: `type` (`MANUAL` \| `AUTOMATIC`), `status`, `sizeBytes`, `itemCounts` jsonb, `storageKey` (S3), `checksum`, `encryptedWith`, `expiresAt` |
| `subscriptions` | `plan` (`FREE` \| `PRO` \| `TEAM`), `status`, `store` (`APPLE` \| `GOOGLE` \| `MANUAL`), `originalTransactionId`, `currentPeriodEnd`, `cancelAtPeriodEnd` |
| `plan_limits` | Server-driven entitlements, editable without an app release: `plan`, `maxInstances`, `maxSpaces`, `maxDevices`, `syncEnabled`, `sharingEnabled`, `backupEnabled`, `customServicesEnabled`, `encryptedSessionSyncEnabled` |
| `notifications` | In-app inbox + delivery record: `channel`, `title`, `body`, `data` jsonb, `readAt`, `deliveredAt` |
| `notification_preferences` | Per-user, per-category toggles + quiet hours |
| `activity_events` | User-facing timeline: `type`, `category`, `severity`, `instanceId?`, `deviceId?`, `metadata` jsonb |
| `audit_logs` | Append-only security record: `actorUserId`, `action`, `resource`, `resourceId`, `ip`, `userAgent`, `metadata`, `hashPrev`, `hash` (hash chain, tamper-evident) |
| `idempotency_keys` | Dedupe for mutating endpoints: `key`, `userId`, `endpoint`, `responseHash`, `expiresAt` |

## Index strategy

```sql
-- Dashboard: the hottest query in the product
CREATE INDEX idx_instances_dashboard
  ON app_instances (user_id, is_archived, position)
  WHERE deleted_at IS NULL;

-- "Recent" rail
CREATE INDEX idx_instances_recent
  ON app_instances (user_id, last_used_at DESC NULLS LAST)
  WHERE deleted_at IS NULL AND is_archived = false;

-- Favourites rail
CREATE INDEX idx_instances_favorite
  ON app_instances (user_id, is_favorite)
  WHERE deleted_at IS NULL AND is_favorite = true;

-- Sync delta pull
CREATE INDEX idx_instances_sync ON app_instances (user_id, updated_at);
CREATE INDEX idx_spaces_sync    ON spaces        (user_id, updated_at);

-- Trigram search over label + service name
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_instances_label_trgm
  ON app_instances USING gin (label gin_trgm_ops);

-- Activity timeline paging
CREATE INDEX idx_activity_timeline
  ON activity_events (user_id, created_at DESC);
CREATE INDEX idx_activity_type
  ON activity_events (user_id, type, created_at DESC);

-- Session lookup on refresh
CREATE UNIQUE INDEX idx_sessions_token ON sessions (refresh_token_hash);
CREATE INDEX idx_sessions_family ON sessions (family_id) WHERE revoked_at IS NULL;

-- Share resolution
CREATE UNIQUE INDEX idx_shares_token ON shared_instances (token_hash);
CREATE INDEX idx_shares_recipient
  ON shared_instances (recipient_user_id, status, expires_at);
```

## Transactional invariants

1. **Instance creation** — create instance + settings + activity event in one
   transaction; the plan-limit count is read `FOR UPDATE` on the user row so two
   concurrent creates cannot both slip past `maxInstances`.
2. **Space deletion** — reassigns instances to the default space and soft-deletes
   the space atomically; deleting the last space is rejected.
3. **Refresh rotation** — old session revoked and new session inserted in one
   transaction, guarded by a Redis lock on the family id.
4. **Restore** — backup restore replays into a temp set, validates the manifest
   checksum, then swaps in one transaction; a partial restore never lands.
