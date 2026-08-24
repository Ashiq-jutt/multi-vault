-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "citext";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'PENDING_DELETION');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('IOS', 'ANDROID');

-- CreateEnum
CREATE TYPE "IsolationStrategy" AS ENUM ('WEBVIEW', 'OAUTH_API', 'NATIVE_HANDOFF');

-- CreateEnum
CREATE TYPE "IsolationLevel" AS ENUM ('FULL', 'LIMITED', 'HANDOFF_ONLY');

-- CreateEnum
CREATE TYPE "SessionRevokeReason" AS ENUM ('USER_LOGOUT', 'USER_REVOKED', 'ADMIN_REVOKED', 'PASSWORD_CHANGED', 'TOKEN_REUSE_DETECTED', 'EXPIRED', 'DEVICE_REMOVED');

-- CreateEnum
CREATE TYPE "SharePermission" AS ENUM ('VIEW', 'USE', 'MANAGE');

-- CreateEnum
CREATE TYPE "ShareStatus" AS ENUM ('PENDING', 'ACTIVE', 'EXPIRED', 'REVOKED', 'EXHAUSTED');

-- CreateEnum
CREATE TYPE "BackupType" AS ENUM ('MANUAL', 'AUTOMATIC');

-- CreateEnum
CREATE TYPE "BackupStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "SubscriptionPlan" AS ENUM ('FREE', 'PRO', 'TEAM');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'IN_GRACE_PERIOD', 'ON_HOLD', 'CANCELED', 'EXPIRED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PurchaseStore" AS ENUM ('APPLE', 'GOOGLE', 'MANUAL');

-- CreateEnum
CREATE TYPE "ActivityCategory" AS ENUM ('AUTH', 'INSTANCE', 'SPACE', 'SECURITY', 'SYNC', 'BACKUP', 'SHARING', 'SUBSCRIPTION', 'DEVICE', 'SYSTEM');

-- CreateEnum
CREATE TYPE "ActivitySeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "NotificationCategory" AS ENUM ('SECURITY', 'SHARING', 'SYNC', 'BACKUP', 'SUBSCRIPTION', 'PRODUCT');

-- CreateEnum
CREATE TYPE "UserAgentMode" AS ENUM ('DEFAULT', 'MOBILE', 'DESKTOP', 'CUSTOM');

-- CreateEnum
CREATE TYPE "ThemePreference" AS ENUM ('SYSTEM', 'LIGHT', 'DARK');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" CITEXT NOT NULL,
    "emailVerifiedAt" TIMESTAMP(3),
    "passwordHash" TEXT NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "avatarKey" VARCHAR(120),
    "locale" VARCHAR(10) NOT NULL DEFAULT 'en',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "mfaSecret" TEXT,
    "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "mfaEnrolledAt" TIMESTAMP(3),
    "vaultSalt" BYTEA,
    "vaultPublicKey" BYTEA,
    "vaultConfiguredAt" TIMESTAMP(3),
    "passwordChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMP(3),
    "deletionScheduledA" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preferences" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "theme" "ThemePreference" NOT NULL DEFAULT 'SYSTEM',
    "accentColor" VARCHAR(9) NOT NULL DEFAULT '#5B5BD6',
    "defaultViewMode" VARCHAR(10) NOT NULL DEFAULT 'grid',
    "defaultSort" VARCHAR(16) NOT NULL DEFAULT 'recent',
    "hapticsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "reduceMotion" BOOLEAN NOT NULL DEFAULT false,
    "analyticsOptOut" BOOLEAN NOT NULL DEFAULT false,
    "screenshotProtect" BOOLEAN NOT NULL DEFAULT true,
    "autoLockSeconds" INTEGER NOT NULL DEFAULT 300,
    "lockOnBackground" BOOLEAN NOT NULL DEFAULT true,
    "lockAfterRestart" BOOLEAN NOT NULL DEFAULT true,
    "biometricUnlock" BOOLEAN NOT NULL DEFAULT false,
    "encryptedSyncOptIn" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mfa_recovery_codes" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mfa_recovery_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "requestIp" INET,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devices" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "installationId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "model" VARCHAR(120),
    "platform" "Platform" NOT NULL,
    "osVersion" VARCHAR(40),
    "appVersion" VARCHAR(40),
    "pushToken" TEXT,
    "pushProvider" VARCHAR(10),
    "trusted" BOOLEAN NOT NULL DEFAULT false,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastIp" INET,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "deviceId" UUID NOT NULL,
    "refreshTokenHash" TEXT NOT NULL,
    "familyId" UUID NOT NULL,
    "rotatedFromId" UUID,
    "ip" INET,
    "userAgent" VARCHAR(400),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "revokedReason" "SessionRevokeReason",
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "services" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "category" VARCHAR(40) NOT NULL,
    "iconKey" VARCHAR(60) NOT NULL,
    "brandColor" VARCHAR(9) NOT NULL,
    "baseUrl" VARCHAR(500),
    "isolationStrategy" "IsolationStrategy" NOT NULL,
    "isolationLevel" "IsolationLevel" NOT NULL,
    "limitationNote" VARCHAR(600),
    "defaultUserAgent" "UserAgentMode" NOT NULL DEFAULT 'DEFAULT',
    "androidPackage" VARCHAR(160),
    "androidSupported" BOOLEAN NOT NULL DEFAULT true,
    "iosScheme" VARCHAR(80),
    "iosSupported" BOOLEAN NOT NULL DEFAULT true,
    "officialApiDocs" VARCHAR(500),
    "capabilities" JSONB NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spaces" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "iconKey" VARCHAR(60) NOT NULL DEFAULT 'folder',
    "color" VARCHAR(9) NOT NULL DEFAULT '#5B5BD6',
    "position" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "spaces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_instances" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "serviceId" UUID,
    "customUrl" VARCHAR(2000),
    "spaceId" UUID,
    "label" VARCHAR(80) NOT NULL,
    "accountLabel" VARCHAR(80),
    "iconKey" VARCHAR(60) NOT NULL DEFAULT 'globe',
    "accentColor" VARCHAR(9) NOT NULL DEFAULT '#5B5BD6',
    "partitionKey" VARCHAR(80) NOT NULL,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "requiresBiometric" BOOLEAN NOT NULL DEFAULT false,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "launchCount" INTEGER NOT NULL DEFAULT 0,
    "lastUsedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "app_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instance_settings" (
    "id" UUID NOT NULL,
    "instanceId" UUID NOT NULL,
    "userAgentMode" "UserAgentMode" NOT NULL DEFAULT 'DEFAULT',
    "customUserAgent" VARCHAR(500),
    "desktopMode" BOOLEAN NOT NULL DEFAULT false,
    "javascriptEnabled" BOOLEAN NOT NULL DEFAULT true,
    "mediaAutoplay" BOOLEAN NOT NULL DEFAULT false,
    "blockThirdPartyCookies" BOOLEAN NOT NULL DEFAULT false,
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "clearOnExit" BOOLEAN NOT NULL DEFAULT false,
    "autoDeleteAfterDays" INTEGER,
    "keepWarm" BOOLEAN NOT NULL DEFAULT false,
    "zoomLevel" INTEGER NOT NULL DEFAULT 100,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instance_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "encrypted_session_blobs" (
    "id" UUID NOT NULL,
    "instanceId" UUID NOT NULL,
    "ciphertext" BYTEA NOT NULL,
    "nonce" BYTEA NOT NULL,
    "algorithm" VARCHAR(40) NOT NULL DEFAULT 'xchacha20poly1305',
    "keyDerivation" JSONB NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "checksum" VARCHAR(64) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "encrypted_session_blobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shared_instances" (
    "id" UUID NOT NULL,
    "instanceId" UUID NOT NULL,
    "ownerUserId" UUID NOT NULL,
    "recipientUserId" UUID,
    "recipientEmail" CITEXT,
    "tokenHash" TEXT NOT NULL,
    "permission" "SharePermission" NOT NULL DEFAULT 'USE',
    "status" "ShareStatus" NOT NULL DEFAULT 'PENDING',
    "includesSession" BOOLEAN NOT NULL DEFAULT false,
    "wrappedKey" BYTEA,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "redeemedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "maxUses" INTEGER,
    "useCount" INTEGER NOT NULL DEFAULT 0,
    "message" VARCHAR(300),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "shared_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instance_permissions" (
    "id" UUID NOT NULL,
    "instanceId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "shareId" UUID,
    "permission" "SharePermission" NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instance_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "share_access_logs" (
    "id" UUID NOT NULL,
    "shareId" UUID NOT NULL,
    "actorUserId" UUID,
    "action" VARCHAR(40) NOT NULL,
    "ip" INET,
    "userAgent" VARCHAR(400),
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "share_access_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_records" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "deviceId" UUID NOT NULL,
    "cursor" TIMESTAMP(3) NOT NULL,
    "lastPullAt" TIMESTAMP(3),
    "lastPushAt" TIMESTAMP(3),
    "pendingConflicts" INTEGER NOT NULL DEFAULT 0,
    "conflictLedger" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sync_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backups" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "BackupType" NOT NULL DEFAULT 'MANUAL',
    "status" "BackupStatus" NOT NULL DEFAULT 'PENDING',
    "storageKey" VARCHAR(400),
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "checksum" VARCHAR(64),
    "encryptedWith" VARCHAR(40) NOT NULL DEFAULT 'aes-256-gcm',
    "itemCounts" JSONB NOT NULL DEFAULT '{}',
    "appVersion" VARCHAR(40),
    "deviceId" UUID,
    "error" VARCHAR(500),
    "completedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "restoredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "backups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "plan" "SubscriptionPlan" NOT NULL DEFAULT 'FREE',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "store" "PurchaseStore" NOT NULL DEFAULT 'MANUAL',
    "productId" VARCHAR(120),
    "originalTransactionId" VARCHAR(160),
    "latestReceiptHash" VARCHAR(64),
    "currentPeriodStart" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "trialEndsAt" TIMESTAMP(3),
    "gracePeriodEndsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_limits" (
    "id" UUID NOT NULL,
    "plan" "SubscriptionPlan" NOT NULL,
    "maxInstances" INTEGER NOT NULL,
    "maxSpaces" INTEGER NOT NULL,
    "maxDevices" INTEGER NOT NULL,
    "maxBackups" INTEGER NOT NULL,
    "maxShares" INTEGER NOT NULL,
    "syncEnabled" BOOLEAN NOT NULL DEFAULT false,
    "sharingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "backupEnabled" BOOLEAN NOT NULL DEFAULT false,
    "customServicesEnabled" BOOLEAN NOT NULL DEFAULT false,
    "encryptedSessionSyncEnabled" BOOLEAN NOT NULL DEFAULT false,
    "prioritySupport" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_limits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "type" VARCHAR(60) NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "body" VARCHAR(500) NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "deepLink" VARCHAR(300),
    "readAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "pushSentAt" TIMESTAMP(3),
    "pushError" VARCHAR(300),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "pushEnabled" BOOLEAN NOT NULL DEFAULT true,
    "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT false,
    "quietFromMinute" INTEGER,
    "quietToMinute" INTEGER,
    "timezone" VARCHAR(60) NOT NULL DEFAULT 'UTC',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_events" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "category" "ActivityCategory" NOT NULL,
    "type" VARCHAR(60) NOT NULL,
    "severity" "ActivitySeverity" NOT NULL DEFAULT 'INFO',
    "title" VARCHAR(160) NOT NULL,
    "description" VARCHAR(500),
    "instanceId" UUID,
    "deviceId" UUID,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "ip" INET,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actorUserId" UUID,
    "action" VARCHAR(80) NOT NULL,
    "resource" VARCHAR(60) NOT NULL,
    "resourceId" UUID,
    "ip" INET,
    "userAgent" VARCHAR(400),
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "hashPrev" VARCHAR(64),
    "hash" VARCHAR(64) NOT NULL,
    "sequence" BIGINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" UUID NOT NULL,
    "key" VARCHAR(120) NOT NULL,
    "userId" UUID NOT NULL,
    "endpoint" VARCHAR(160) NOT NULL,
    "requestHash" VARCHAR(64) NOT NULL,
    "statusCode" INTEGER NOT NULL,
    "responseBody" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_status_createdAt_idx" ON "users"("status", "createdAt");

-- CreateIndex
CREATE INDEX "users_deletionScheduledA_idx" ON "users"("deletionScheduledA");

-- CreateIndex
CREATE UNIQUE INDEX "user_preferences_userId_key" ON "user_preferences"("userId");

-- CreateIndex
CREATE INDEX "mfa_recovery_codes_userId_usedAt_idx" ON "mfa_recovery_codes"("userId", "usedAt");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_tokenHash_key" ON "password_reset_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_userId_expiresAt_idx" ON "password_reset_tokens"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "devices_userId_lastActiveAt_idx" ON "devices"("userId", "lastActiveAt" DESC);

-- CreateIndex
CREATE INDEX "devices_pushToken_idx" ON "devices"("pushToken");

-- CreateIndex
CREATE UNIQUE INDEX "devices_userId_installationId_key" ON "devices"("userId", "installationId");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_refreshTokenHash_key" ON "sessions"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_revokedAt_idx" ON "sessions"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "sessions_familyId_idx" ON "sessions"("familyId");

-- CreateIndex
CREATE INDEX "sessions_deviceId_revokedAt_idx" ON "sessions"("deviceId", "revokedAt");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "services_slug_key" ON "services"("slug");

-- CreateIndex
CREATE INDEX "services_enabled_sortOrder_idx" ON "services"("enabled", "sortOrder");

-- CreateIndex
CREATE INDEX "services_category_idx" ON "services"("category");

-- CreateIndex
CREATE INDEX "spaces_userId_position_idx" ON "spaces"("userId", "position");

-- CreateIndex
CREATE INDEX "spaces_userId_updatedAt_idx" ON "spaces"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "app_instances_partitionKey_key" ON "app_instances"("partitionKey");

-- CreateIndex
CREATE INDEX "app_instances_userId_isArchived_position_idx" ON "app_instances"("userId", "isArchived", "position");

-- CreateIndex
CREATE INDEX "app_instances_userId_lastUsedAt_idx" ON "app_instances"("userId", "lastUsedAt" DESC);

-- CreateIndex
CREATE INDEX "app_instances_userId_updatedAt_idx" ON "app_instances"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "app_instances_spaceId_idx" ON "app_instances"("spaceId");

-- CreateIndex
CREATE INDEX "app_instances_serviceId_idx" ON "app_instances"("serviceId");

-- CreateIndex
CREATE INDEX "app_instances_expiresAt_idx" ON "app_instances"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "instance_settings_instanceId_key" ON "instance_settings"("instanceId");

-- CreateIndex
CREATE UNIQUE INDEX "encrypted_session_blobs_instanceId_key" ON "encrypted_session_blobs"("instanceId");

-- CreateIndex
CREATE UNIQUE INDEX "shared_instances_tokenHash_key" ON "shared_instances"("tokenHash");

-- CreateIndex
CREATE INDEX "shared_instances_ownerUserId_status_idx" ON "shared_instances"("ownerUserId", "status");

-- CreateIndex
CREATE INDEX "shared_instances_recipientUserId_status_expiresAt_idx" ON "shared_instances"("recipientUserId", "status", "expiresAt");

-- CreateIndex
CREATE INDEX "shared_instances_recipientEmail_status_idx" ON "shared_instances"("recipientEmail", "status");

-- CreateIndex
CREATE INDEX "shared_instances_expiresAt_status_idx" ON "shared_instances"("expiresAt", "status");

-- CreateIndex
CREATE INDEX "instance_permissions_userId_expiresAt_idx" ON "instance_permissions"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "instance_permissions_instanceId_userId_key" ON "instance_permissions"("instanceId", "userId");

-- CreateIndex
CREATE INDEX "share_access_logs_shareId_createdAt_idx" ON "share_access_logs"("shareId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "sync_records_userId_updatedAt_idx" ON "sync_records"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "sync_records_userId_deviceId_key" ON "sync_records"("userId", "deviceId");

-- CreateIndex
CREATE INDEX "backups_userId_createdAt_idx" ON "backups"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "backups_status_expiresAt_idx" ON "backups"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_userId_key" ON "subscriptions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_originalTransactionId_key" ON "subscriptions"("originalTransactionId");

-- CreateIndex
CREATE INDEX "subscriptions_plan_status_idx" ON "subscriptions"("plan", "status");

-- CreateIndex
CREATE INDEX "subscriptions_currentPeriodEnd_idx" ON "subscriptions"("currentPeriodEnd");

-- CreateIndex
CREATE UNIQUE INDEX "plan_limits_plan_key" ON "plan_limits"("plan");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_createdAt_idx" ON "notifications"("userId", "readAt", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notifications_userId_category_idx" ON "notifications"("userId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_userId_category_key" ON "notification_preferences"("userId", "category");

-- CreateIndex
CREATE INDEX "activity_events_userId_createdAt_idx" ON "activity_events"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "activity_events_userId_category_createdAt_idx" ON "activity_events"("userId", "category", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "activity_events_userId_severity_createdAt_idx" ON "activity_events"("userId", "severity", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "activity_events_instanceId_idx" ON "activity_events"("instanceId");

-- CreateIndex
CREATE INDEX "audit_logs_actorUserId_createdAt_idx" ON "audit_logs"("actorUserId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_resource_resourceId_idx" ON "audit_logs"("resource", "resourceId");

-- CreateIndex
CREATE INDEX "audit_logs_action_createdAt_idx" ON "audit_logs"("action", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "audit_logs_sequence_key" ON "audit_logs"("sequence");

-- CreateIndex
CREATE INDEX "idempotency_keys_expiresAt_idx" ON "idempotency_keys"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_userId_key_endpoint_key" ON "idempotency_keys"("userId", "key", "endpoint");

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mfa_recovery_codes" ADD CONSTRAINT "mfa_recovery_codes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spaces" ADD CONSTRAINT "spaces_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_instances" ADD CONSTRAINT "app_instances_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_instances" ADD CONSTRAINT "app_instances_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_instances" ADD CONSTRAINT "app_instances_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "spaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instance_settings" ADD CONSTRAINT "instance_settings_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "app_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encrypted_session_blobs" ADD CONSTRAINT "encrypted_session_blobs_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "app_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shared_instances" ADD CONSTRAINT "shared_instances_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "app_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shared_instances" ADD CONSTRAINT "shared_instances_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shared_instances" ADD CONSTRAINT "shared_instances_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instance_permissions" ADD CONSTRAINT "instance_permissions_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "app_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instance_permissions" ADD CONSTRAINT "instance_permissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instance_permissions" ADD CONSTRAINT "instance_permissions_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "shared_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_access_logs" ADD CONSTRAINT "share_access_logs_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "shared_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_records" ADD CONSTRAINT "sync_records_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_records" ADD CONSTRAINT "sync_records_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backups" ADD CONSTRAINT "backups_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "app_instances"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
