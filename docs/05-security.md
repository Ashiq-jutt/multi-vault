# Security Architecture

## 1. Threat model

| Adversary | Capability assumed | Primary mitigation |
| --------- | ------------------ | ------------------ |
| Device thief | Physical device, unlocked screen | App PIN + biometric, auto-lock, per-instance lock, `FLAG_SECURE` |
| Malicious app on device | Same-device, no root | OS sandbox, hardware keystore, no exported components, no world-readable files |
| Network attacker | Full MITM position | TLS 1.2+, certificate pinning, HSTS, no cleartext traffic |
| Backend compromise | Read access to DB + S3 | Zero third-party credentials stored; session vault is E2EE; passwords Argon2id; MFA secrets encrypted with a KMS-held key |
| Malicious MultiVault user | Valid account | Per-row ownership checks, share permission model, rate limits, audit log |
| Insider / operator | Prod DB access | E2EE blobs are unreadable; audit log is hash-chained; PII access is logged |

**Explicitly out of scope (and stated in the app):** a rooted/jailbroken device, a
compromised OS, and anything the third-party service itself does with the session.

## 2. Authentication

* **Passwords** — Argon2id (`m=64MiB, t=3, p=4`), per-user salt, pepper from Secrets
  Manager. Minimum 10 chars, checked against a compromised-password list (k-anonymity
  range query, prefix only — the full hash never leaves the backend).
* **Access token** — JWT, RS256, 15-minute TTL, claims `sub`, `sid`, `did`, `plan`,
  `jti`. Verified against a Redis deny-list for instant revocation.
* **Refresh token** — 256-bit random, stored only as SHA-256, 30-day TTL, **rotated
  on every use**, grouped into a `familyId`. Reuse of a rotated token revokes the
  entire family, kills every session on that device, raises a `CRITICAL` activity
  event and sends a push. This defeats stolen-refresh-token replay.
* **MFA** — TOTP (RFC 6238, 30s, ±1 window, replay-guarded per user in Redis),
  10 single-use Argon2id-hashed recovery codes. MFA is required again for:
  disabling MFA, changing password, deleting the account, revoking all devices.
* **Login throttling** — 5 attempts / 15 min per email **and** per IP, exponential
  backoff, generic error to prevent account enumeration. Registration and password
  reset always return the same response regardless of whether the email exists.

## 3. Cryptography

| Purpose | Algorithm | Key location |
| ------- | --------- | ------------ |
| Passwords | Argon2id | n/a (one-way) |
| MFA secrets at rest | AES-256-GCM | AWS KMS data key, envelope-encrypted |
| Session vault (device) | XChaCha20-Poly1305 | Android Keystore / iOS Secure Enclave, non-exportable |
| Session vault (E2EE sync) | XChaCha20-Poly1305, key = Argon2id(passphrase, userSalt) | **Device only.** Never transmitted. |
| Backup blobs | AES-256-GCM client-side, then SSE-KMS at rest | Device key + AWS KMS |
| Share re-wrap | X25519 sealed box to recipient's device public key | Recipient device |
| Transport | TLS 1.2+ with pinned leaf/intermediate | — |
| Audit chain | SHA-256 `hash = H(prevHash ‖ canonicalRow)` | — |

**The recovery trade-off is stated honestly in the UI:** if the user forgets the
vault passphrase, MultiVault cannot recover encrypted session data. That is the point
of end-to-end encryption. Metadata (names, icons, spaces) is recoverable because it is
not encrypted with that key.

## 4. Mobile hardening

* Secrets in `Keychain` (`WhenUnlockedThisDeviceOnly`, no iCloud sync) /
  `EncryptedSharedPreferences` backed by `AndroidKeyStore` with StrongBox when present.
* No secret is ever written to MMKV, AsyncStorage, logs, or crash reports.
* Certificate pinning with a backup pin and a documented rotation runbook.
* Jailbreak/root detection is **advisory** — it warns and disables the encrypted
  session vault, but never bricks the app (detection is defeatable; pretending
  otherwise would be security theatre).
* `FLAG_SECURE` (Android) and an obscuring overlay on `resignActive` (iOS) for the
  Security Center, vault screens and any instance flagged private.
* Auto-lock: configurable immediate / 1 / 5 / 15 / 30 min, plus lock-on-background
  and lock-after-restart. The lock state lives in a Zustand store that is *not*
  persisted, and the lock screen is mounted above the navigator so no protected
  screen can render behind it.
* Clipboard: sensitive copies auto-clear after 60s (Android
  `ClipDescription.EXTRA_IS_SENSITIVE` set).
* Deep links are validated against an allow-list before navigation.
* React Native release builds ship with Hermes bytecode, no source maps in the
  bundle, and Proguard/R8 enabled.

## 5. Backend hardening

* Helmet, strict CORS allow-list, `X-Frame-Options: DENY`, CSP on the docs route.
* Global `ValidationPipe` with `whitelist: true`, `forbidNonWhitelisted: true`,
  `transform: true` — unknown fields are rejected, not silently dropped.
* All queries via Prisma (parameterised); no string-built SQL. The two raw queries
  (trigram search, hash-chain verification) use `$queryRaw` tagged templates.
* Ownership is enforced in the service layer *and* by a `@ResourceOwner()` guard, so
  a missed check in one place is caught by the other.
* Rate limiting in Redis (sliding window): global 100 rpm/IP, auth 10 rpm/IP,
  login 5 per 15 min/email, share redemption 10/hour/user.
* Idempotency keys on all creating POSTs to prevent double-charge/double-create.
* Webhooks (Apple/Google) verify signatures before any state change, and are
  replay-protected by notification UUID.
* Audit log is append-only at the DB level (revoked UPDATE/DELETE for the app role)
  and hash-chained; `GET /health/audit-chain` re-verifies the chain nightly.
* Secrets exclusively from environment/Secrets Manager. A startup assertion fails the
  boot if any required secret is missing or is a known default.
* Structured JSON logs with a `requestId`; a redaction serializer strips
  `password`, `token`, `refreshToken`, `secret`, `ciphertext`, `authorization`,
  `cookie` and `pushToken` from every log line.

## 6. Privacy commitments enforced by code

1. No third-party password is ever requested, transmitted, or stored. There is no
   API field, DB column, or UI control that could accept one.
2. MFA of a third-party service is never intercepted or bypassed.
3. Session data does not leave the device unless the user turns on encrypted sync,
   and then only as ciphertext.
4. Third-party device/session lists are shown only from official APIs. Otherwise the
   UI links to the service's own security page.
5. Private-instance teardown lists exactly what is deleted and what is not.
6. Analytics is event-name + coarse-count only. No URLs, no page titles, no instance
   labels, no WebView content ever leaves the device.

## 7. Incident response

* `POST /auth/logout-all` + `revoke-others` give the user a self-serve kill switch.
* Operators can revoke a session family, a device, or every session for a user
  through an admin task; each action writes an audit entry.
* A JWT signing-key rotation invalidates all access tokens within 15 minutes
  (natural TTL) or immediately via the Redis deny-list.
* Breach playbook, key rotation runbook and on-call escalation live in
  `docs/runbooks/` (to be completed before production launch).
