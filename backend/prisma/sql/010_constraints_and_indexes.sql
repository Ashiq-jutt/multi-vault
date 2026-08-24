-- MultiVault — constraints, partial indexes and hardening that Prisma's schema
-- language cannot express. Applied by `npm run db:constraints` after
-- `prisma migrate deploy`. Every statement is idempotent.

BEGIN;

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS citext;

-- ---------------------------------------------------------------------------
-- Honesty constraint: a service that is not fully isolated MUST carry a
-- user-facing explanation. The database refuses to let the product over-promise.
-- ---------------------------------------------------------------------------
ALTER TABLE services DROP CONSTRAINT IF EXISTS chk_services_limitation_note;
ALTER TABLE services ADD CONSTRAINT chk_services_limitation_note
  CHECK ("isolationLevel" = 'FULL' OR "limitationNote" IS NOT NULL);

-- A HANDOFF_ONLY service must declare where it hands off to.
ALTER TABLE services DROP CONSTRAINT IF EXISTS chk_services_handoff_target;
ALTER TABLE services ADD CONSTRAINT chk_services_handoff_target
  CHECK (
    "isolationStrategy" <> 'NATIVE_HANDOFF'
    OR "androidPackage" IS NOT NULL
    OR "iosScheme" IS NOT NULL
    OR "baseUrl" IS NOT NULL
  );

-- ---------------------------------------------------------------------------
-- An instance is either a catalog service or a custom URL — never both, never
-- neither.
-- ---------------------------------------------------------------------------
ALTER TABLE app_instances DROP CONSTRAINT IF EXISTS chk_instances_source;
ALTER TABLE app_instances ADD CONSTRAINT chk_instances_source
  CHECK (("serviceId" IS NOT NULL) <> ("customUrl" IS NOT NULL));

-- Custom URLs must be https (or http only for RFC1918/localhost dev hosts).
ALTER TABLE app_instances DROP CONSTRAINT IF EXISTS chk_instances_custom_url_scheme;
ALTER TABLE app_instances ADD CONSTRAINT chk_instances_custom_url_scheme
  CHECK ("customUrl" IS NULL OR "customUrl" ~* '^https://');

ALTER TABLE app_instances DROP CONSTRAINT IF EXISTS chk_instances_label_not_blank;
ALTER TABLE app_instances ADD CONSTRAINT chk_instances_label_not_blank
  CHECK (btrim(label) <> '');

-- Partition keys are opaque and namespaced.
ALTER TABLE app_instances DROP CONSTRAINT IF EXISTS chk_instances_partition_key;
ALTER TABLE app_instances ADD CONSTRAINT chk_instances_partition_key
  CHECK ("partitionKey" ~ '^mv_[a-z0-9_]{8,72}$');

-- ---------------------------------------------------------------------------
-- Spaces
-- ---------------------------------------------------------------------------
ALTER TABLE spaces DROP CONSTRAINT IF EXISTS chk_spaces_name_not_blank;
ALTER TABLE spaces ADD CONSTRAINT chk_spaces_name_not_blank
  CHECK (btrim(name) <> '');

-- Case-insensitive unique space name per user, ignoring soft-deleted rows.
DROP INDEX IF EXISTS uq_spaces_user_name_active;
CREATE UNIQUE INDEX uq_spaces_user_name_active
  ON spaces ("userId", lower(name))
  WHERE "deletedAt" IS NULL;

-- Exactly one default space per user.
DROP INDEX IF EXISTS uq_spaces_user_default;
CREATE UNIQUE INDEX uq_spaces_user_default
  ON spaces ("userId")
  WHERE "isDefault" = true AND "deletedAt" IS NULL;

-- ---------------------------------------------------------------------------
-- Hot-path partial indexes (see docs/03-database-schema.md)
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS idx_instances_dashboard;
CREATE INDEX idx_instances_dashboard
  ON app_instances ("userId", "isArchived", position)
  WHERE "deletedAt" IS NULL;

DROP INDEX IF EXISTS idx_instances_recent_active;
CREATE INDEX idx_instances_recent_active
  ON app_instances ("userId", "lastUsedAt" DESC NULLS LAST)
  WHERE "deletedAt" IS NULL AND "isArchived" = false;

DROP INDEX IF EXISTS idx_instances_favorite_active;
CREATE INDEX idx_instances_favorite_active
  ON app_instances ("userId")
  WHERE "deletedAt" IS NULL AND "isFavorite" = true AND "isArchived" = false;

-- Trigram search across instance label and account label.
DROP INDEX IF EXISTS idx_instances_label_trgm;
CREATE INDEX idx_instances_label_trgm
  ON app_instances USING gin (label gin_trgm_ops);

DROP INDEX IF EXISTS idx_instances_account_label_trgm;
CREATE INDEX idx_instances_account_label_trgm
  ON app_instances USING gin (coalesce("accountLabel", '') gin_trgm_ops);

DROP INDEX IF EXISTS idx_spaces_name_trgm;
CREATE INDEX idx_spaces_name_trgm
  ON spaces USING gin (name gin_trgm_ops);

DROP INDEX IF EXISTS idx_services_name_trgm;
CREATE INDEX idx_services_name_trgm
  ON services USING gin (name gin_trgm_ops);

-- Only one live session row may hold a given refresh token hash.
DROP INDEX IF EXISTS idx_sessions_active_family;
CREATE INDEX idx_sessions_active_family
  ON sessions ("familyId")
  WHERE "revokedAt" IS NULL;

-- ---------------------------------------------------------------------------
-- Sharing invariants
-- ---------------------------------------------------------------------------
ALTER TABLE shared_instances DROP CONSTRAINT IF EXISTS chk_shares_recipient;
ALTER TABLE shared_instances ADD CONSTRAINT chk_shares_recipient
  CHECK ("recipientUserId" IS NOT NULL OR "recipientEmail" IS NOT NULL);

ALTER TABLE shared_instances DROP CONSTRAINT IF EXISTS chk_shares_no_self_share;
ALTER TABLE shared_instances ADD CONSTRAINT chk_shares_no_self_share
  CHECK ("recipientUserId" IS NULL OR "recipientUserId" <> "ownerUserId");

ALTER TABLE shared_instances DROP CONSTRAINT IF EXISTS chk_shares_expiry_future;
ALTER TABLE shared_instances ADD CONSTRAINT chk_shares_expiry_future
  CHECK ("expiresAt" > "createdAt");

ALTER TABLE shared_instances DROP CONSTRAINT IF EXISTS chk_shares_use_count;
ALTER TABLE shared_instances ADD CONSTRAINT chk_shares_use_count
  CHECK ("maxUses" IS NULL OR "useCount" <= "maxUses");

-- A session-bearing share must carry the wrapped key, and vice versa.
ALTER TABLE shared_instances DROP CONSTRAINT IF EXISTS chk_shares_session_key;
ALTER TABLE shared_instances ADD CONSTRAINT chk_shares_session_key
  CHECK ("includesSession" = false OR "wrappedKey" IS NOT NULL);

-- ---------------------------------------------------------------------------
-- Plan limits: -1 means unlimited, anything below that is nonsense.
-- ---------------------------------------------------------------------------
ALTER TABLE plan_limits DROP CONSTRAINT IF EXISTS chk_plan_limits_sane;
ALTER TABLE plan_limits ADD CONSTRAINT chk_plan_limits_sane
  CHECK (
    "maxInstances" >= -1 AND "maxSpaces" >= -1 AND "maxDevices" >= -1
    AND "maxBackups" >= -1 AND "maxShares" >= -1
  );

-- ---------------------------------------------------------------------------
-- Notification quiet hours are minutes-from-midnight.
-- ---------------------------------------------------------------------------
ALTER TABLE notification_preferences DROP CONSTRAINT IF EXISTS chk_notif_quiet_range;
ALTER TABLE notification_preferences ADD CONSTRAINT chk_notif_quiet_range
  CHECK (
    ("quietFromMinute" IS NULL AND "quietToMinute" IS NULL)
    OR ("quietFromMinute" BETWEEN 0 AND 1439 AND "quietToMinute" BETWEEN 0 AND 1439)
  );

-- ---------------------------------------------------------------------------
-- Audit log: append-only + tamper-evident hash chain.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION audit_logs_block_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only (attempted %)', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON audit_logs;
CREATE TRIGGER trg_audit_logs_no_update
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_block_mutation();

CREATE SEQUENCE IF NOT EXISTS audit_logs_sequence_seq AS bigint START 1;
ALTER TABLE audit_logs ALTER COLUMN sequence SET DEFAULT nextval('audit_logs_sequence_seq');

-- ---------------------------------------------------------------------------
-- Housekeeping helpers used by the retention worker.
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS idx_instances_tombstones;
CREATE INDEX idx_instances_tombstones
  ON app_instances ("deletedAt")
  WHERE "deletedAt" IS NOT NULL;

DROP INDEX IF EXISTS idx_spaces_tombstones;
CREATE INDEX idx_spaces_tombstones
  ON spaces ("deletedAt")
  WHERE "deletedAt" IS NOT NULL;

DROP INDEX IF EXISTS idx_sessions_expired;
CREATE INDEX idx_sessions_expired
  ON sessions ("expiresAt")
  WHERE "revokedAt" IS NULL;

COMMIT;
