# API Contracts — `/v1`

Base URL: `https://api.multivault.app/v1`
All requests: `Content-Type: application/json`, `Authorization: Bearer <accessToken>`
(except the public auth endpoints). Interactive OpenAPI lives at `/docs` in
non-production environments.

## Conventions

**Envelope** — success responses return the resource or a list envelope directly.
Errors always use this shape:

```json
{
  "statusCode": 409,
  "error": "PLAN_LIMIT_REACHED",
  "message": "Your plan allows 5 instances. Upgrade to Pro for unlimited.",
  "details": { "limit": 5, "current": 5, "plan": "FREE" },
  "requestId": "01J8Z…",
  "timestamp": "2026-08-24T10:12:00.000Z"
}
```

**Pagination** — cursor based:
`GET /resource?limit=25&cursor=<opaque>` → `{ "items": [...], "nextCursor": "…" | null, "hasMore": true }`

**Idempotency** — every `POST` that creates something accepts `Idempotency-Key`.
Replaying a key within 24h returns the original response.

**Rate limits** — headers `X-RateLimit-Limit`, `X-RateLimit-Remaining`,
`X-RateLimit-Reset` on every response. Auth endpoints are stricter (see §Security).

**Required headers on authenticated calls**
`X-Device-Id` (installation UUID), `X-App-Version`, `X-Platform` (`ios`|`android`).

---

## Auth — `/auth`

| Method | Path | Body | Returns |
| ------ | ---- | ---- | ------- |
| POST | `/auth/register` | `{ email, password, displayName, device }` | `{ user, tokens, device }` |
| POST | `/auth/login` | `{ email, password, device, mfaCode? }` | `{ user, tokens, device }` or `{ mfaRequired: true, mfaToken }` |
| POST | `/auth/mfa/verify` | `{ mfaToken, code }` | `{ user, tokens, device }` |
| POST | `/auth/refresh` | `{ refreshToken }` | `{ tokens }` |
| POST | `/auth/logout` | `{ refreshToken }` | `204` |
| POST | `/auth/logout-all` | — | `{ revokedCount }` |
| POST | `/auth/password/forgot` | `{ email }` | `202` (always, no enumeration) |
| POST | `/auth/password/reset` | `{ token, password }` | `204` |
| POST | `/auth/password/change` | `{ currentPassword, newPassword }` | `204` (revokes other sessions) |
| POST | `/auth/mfa/enroll` | — | `{ secret, otpauthUrl, qrSvg }` |
| POST | `/auth/mfa/activate` | `{ code }` | `{ recoveryCodes: string[] }` |
| POST | `/auth/mfa/disable` | `{ password, code }` | `204` |
| GET  | `/auth/me` | — | `{ user, subscription, limits }` |

`tokens` = `{ accessToken, refreshToken, accessExpiresIn, refreshExpiresIn }`.
Access TTL 15 min, refresh TTL 30 days, rotating, family-tracked.

## Devices — `/devices`

| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/devices` | List with `isCurrent` flag |
| PATCH | `/devices/:id` | Rename, set `trusted` |
| POST | `/devices/:id/revoke` | Revokes all sessions for that device |
| POST | `/devices/revoke-others` | Keeps the calling device only |
| POST | `/devices/push-token` | `{ token, provider: "fcm"\|"apns" }` |

## Sessions — `/sessions`

`GET /sessions` · `POST /sessions/:id/revoke` · `GET /sessions/recent?limit=`

## Services — `/services`

| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/services` | Catalog with `isolationStrategy`, `isolationLevel`, `limitationNote`, per-platform support. Cached 1h in Redis, `ETag` supported. |
| GET | `/services/:slug` | Single service + capability detail |

## Spaces — `/spaces`

`GET /spaces` · `POST /spaces` `{ name, iconKey, color }` · `PATCH /spaces/:id` ·
`DELETE /spaces/:id?reassignTo=<spaceId>` · `POST /spaces/reorder` `{ orderedIds }`

## Instances — `/instances`

| Method | Path | Body / notes |
| ------ | ---- | ------------ |
| GET | `/instances` | `?spaceId=&serviceId=&favorite=&archived=&q=&sort=recent\|name\|created\|manual&limit=&cursor=` |
| GET | `/instances/:id` | Includes `settings` and resolved `service` |
| POST | `/instances` | `{ serviceId? , customUrl?, label, iconKey, accentColor, spaceId, settings? }` |
| PATCH | `/instances/:id` | Partial: label, iconKey, accentColor, spaceId, isFavorite, isPrivate, requiresBiometric |
| POST | `/instances/:id/duplicate` | `{ label }` — copies config, **never** session data |
| POST | `/instances/:id/archive` · `/unarchive` | |
| DELETE | `/instances/:id` | Soft delete + tombstone |
| POST | `/instances/:id/launch` | Records `lastUsedAt`, increments `launchCount`, emits activity. Batched & offline-queued by the client. |
| PATCH | `/instances/:id/settings` | Instance settings patch |
| POST | `/instances/reorder` | `{ orderedIds }` |
| GET | `/instances/recent?limit=8` | Fast-switcher rail |
| GET | `/instances/favorites` | Fast-switcher rail |

## Search — `/search`

`GET /search?q=&types=instance,space,service&limit=` →
`{ instances: [...], spaces: [...], services: [...], took: 12 }`
Trigram + prefix match, results ranked: exact label → prefix → contains → service name.

## Sync — `/sync`

| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/sync/pull?since=<cursor>` | `{ spaces: {upserted, deleted}, instances: {...}, settings: {...}, preferences, cursor, serverTime }` |
| POST | `/sync/push` | `{ mutations: [{ entity, op, id, baseVersion, payload }] }` → `{ applied, conflicts: [{ id, entity, resolution, serverValue }], cursor }` |
| GET | `/sync/status` | Last sync per device, pending conflicts |
| POST | `/sync/session-blob` | Opt-in E2EE: `{ instanceId, ciphertext, nonce, algorithm, keyDerivation }` |
| GET | `/sync/session-blob/:instanceId` | Returns ciphertext only |

WebSocket `wss://api.multivault.app/realtime` emits `sync.invalidate`,
`session.revoked`, `share.received`, `share.revoked`.

## Sharing — `/shares`

| Method | Path | Notes |
| ------ | ---- | ----- |
| POST | `/shares` | `{ instanceId, recipientEmail?, permission, expiresInHours, maxUses?, includeSession? }` → `{ share, inviteToken }` |
| GET | `/shares/sent` · `/shares/received` | |
| POST | `/shares/redeem` | `{ inviteToken }` |
| POST | `/shares/:id/revoke` | |
| GET | `/shares/:id/access-log` | |

Permissions: `VIEW` (see config), `USE` (launch), `MANAGE` (edit config).
`includeSession` requires Team plan on both sides and E2EE re-wrap; refused otherwise
with `SHARE_SESSION_NOT_PERMITTED`.

## Backups — `/backups`

`GET /backups` · `POST /backups` `{ type, passphraseHint? }` ·
`GET /backups/:id` · `POST /backups/:id/restore` `{ strategy: "merge"|"replace" }` ·
`DELETE /backups/:id` · `GET /backups/settings` · `PATCH /backups/settings`
`{ autoBackupEnabled, frequency, retentionDays }`

Backup blobs are encrypted client-side before upload; the server stores ciphertext
and a checksum. A restore validates the checksum before the transactional swap.

## Activity — `/activity`

`GET /activity?category=&type=&severity=&from=&to=&q=&cursor=&limit=`
`GET /activity/summary?days=30` → counts by category for the timeline header.

## Notifications — `/notifications`

`GET /notifications` · `POST /notifications/:id/read` · `POST /notifications/read-all`
· `GET /notifications/preferences` · `PATCH /notifications/preferences`
· `GET /notifications/unread-count`

## Subscriptions — `/subscriptions`

| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/subscriptions/me` | Current plan, status, period end |
| GET | `/subscriptions/plans` | Server-driven plan + limit matrix |
| POST | `/subscriptions/verify/apple` | `{ receipt }` — verified against Apple |
| POST | `/subscriptions/verify/google` | `{ purchaseToken, productId }` |
| POST | `/subscriptions/webhooks/apple` | Signed (App Store Server Notifications v2) |
| POST | `/subscriptions/webhooks/google` | Pub/Sub push, signature verified |

Entitlements are always resolved server-side from `plan_limits`; the client treats
its cached copy as a hint and the API as the authority.

## Users — `/users`

`GET /users/me` · `PATCH /users/me` `{ displayName, avatarKey, locale, theme }` ·
`GET /users/me/preferences` · `PATCH /users/me/preferences` ·
`POST /users/me/export` (GDPR data export job) ·
`DELETE /users/me` `{ password, mfaCode? }` (30-day grace, then hard cascade)

## Health

`GET /health` (liveness) · `GET /health/ready` (db + redis) · `GET /health/version`

---

## Error codes

| Code | HTTP | Meaning |
| ---- | ---- | ------- |
| `VALIDATION_FAILED` | 400 | DTO validation, `details.fields` lists each issue |
| `INVALID_CREDENTIALS` | 401 | Login failed (deliberately generic) |
| `TOKEN_EXPIRED` | 401 | Access token expired — client should refresh |
| `TOKEN_REUSE_DETECTED` | 401 | Refresh family revoked, force re-login |
| `MFA_REQUIRED` | 401 | Present `mfaToken` flow |
| `FORBIDDEN` | 403 | Not the owner / insufficient share permission |
| `NOT_FOUND` | 404 | |
| `CONFLICT` | 409 | Unique constraint (e.g. duplicate space name) |
| `PLAN_LIMIT_REACHED` | 409 | `details` carries `{ limit, current, plan }` |
| `SYNC_CONFLICT` | 409 | Push rejected, `details.conflicts` returned |
| `SHARE_EXPIRED` / `SHARE_REVOKED` | 410 | |
| `RATE_LIMITED` | 429 | `Retry-After` header set |
| `SERVICE_UNAVAILABLE` | 503 | Dependency down; client shows offline state |
