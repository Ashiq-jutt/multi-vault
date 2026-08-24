/**
 * Domain types mirroring the backend contracts in docs/04-api-contracts.md.
 * Kept hand-written (rather than generated) so the app compiles without a
 * running API, and reviewed whenever a contract changes.
 */

export type Platform = 'IOS' | 'ANDROID';

export type IsolationStrategy = 'WEBVIEW' | 'OAUTH_API' | 'NATIVE_HANDOFF';
export type IsolationLevel = 'FULL' | 'LIMITED' | 'HANDOFF_ONLY';
export type UserAgentMode = 'DEFAULT' | 'MOBILE' | 'DESKTOP' | 'CUSTOM';
export type SubscriptionPlan = 'FREE' | 'PRO' | 'TEAM';
export type SharePermission = 'VIEW' | 'USE' | 'MANAGE';
export type ThemePreference = 'SYSTEM' | 'LIGHT' | 'DARK';

export type Service = {
  id: string;
  slug: string;
  name: string;
  category: string;
  iconKey: string;
  brandColor: string;
  baseUrl: string | null;
  isolationStrategy: IsolationStrategy;
  isolationLevel: IsolationLevel;
  /** Required whenever isolationLevel !== 'FULL'. Shown verbatim to the user. */
  limitationNote: string | null;
  defaultUserAgent: UserAgentMode;
  capabilities: Record<string, unknown>;
  officialApiDocs: string | null;
  androidPackage: string | null;
  iosScheme: string | null;
  supportedOnPlatform: boolean;
  badge: { label: string; tone: 'success' | 'warning' | 'neutral' };
  requiresInAppLogin: boolean;
  handoffOnly: boolean;
};

export type Space = {
  id: string;
  name: string;
  iconKey: string;
  color: string;
  position: number;
  isDefault: boolean;
  isFavorite: boolean;
  instanceCount?: number;
  version: number;
  updatedAt: string;
};

export type InstanceSettings = {
  id: string;
  instanceId: string;
  userAgentMode: UserAgentMode;
  customUserAgent: string | null;
  desktopMode: boolean;
  javascriptEnabled: boolean;
  mediaAutoplay: boolean;
  blockThirdPartyCookies: boolean;
  notificationsEnabled: boolean;
  clearOnExit: boolean;
  autoDeleteAfterDays: number | null;
  keepWarm: boolean;
  zoomLevel: number;
  version: number;
};

export type AppInstance = {
  id: string;
  serviceId: string | null;
  customUrl: string | null;
  spaceId: string | null;
  label: string;
  accountLabel: string | null;
  iconKey: string;
  accentColor: string;
  /** Opaque on-device storage partition key. Never reused between instances. */
  partitionKey: string;
  isFavorite: boolean;
  isArchived: boolean;
  isPrivate: boolean;
  isHidden: boolean;
  requiresBiometric: boolean;
  position: number;
  launchCount: number;
  lastUsedAt: string | null;
  expiresAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  settings?: InstanceSettings | null;
  service?: Pick<
    Service,
    | 'id'
    | 'slug'
    | 'name'
    | 'iconKey'
    | 'brandColor'
    | 'baseUrl'
    | 'isolationStrategy'
    | 'isolationLevel'
    | 'limitationNote'
    | 'androidPackage'
    | 'iosScheme'
  > | null;
  space?: Pick<Space, 'id' | 'name' | 'iconKey' | 'color'> | null;
};

export type Device = {
  id: string;
  name: string;
  model: string | null;
  platform: Platform;
  osVersion: string | null;
  appVersion: string | null;
  trusted: boolean;
  firstSeenAt: string;
  lastActiveAt: string;
  lastIp: string | null;
  activeSessions: number;
  isCurrent: boolean;
};

export type SessionRecord = {
  id: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt?: string;
  revokedAt?: string | null;
  revokedReason?: string | null;
  ip: string | null;
  isCurrent?: boolean;
  device: { id?: string; name: string; platform: Platform; model: string | null };
};

export type ActivityEvent = {
  id: string;
  category: string;
  type: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title: string;
  description: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  instance?: { id: string; label: string; iconKey: string; accentColor: string } | null;
  device?: { id: string; name: string; platform: Platform } | null;
};

export type NotificationItem = {
  id: string;
  category: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string>;
  deepLink: string | null;
  readAt: string | null;
  createdAt: string;
};

export type PlanLimits = {
  plan: SubscriptionPlan;
  maxInstances: number;
  maxSpaces: number;
  maxDevices: number;
  maxBackups: number;
  maxShares: number;
  syncEnabled: boolean;
  sharingEnabled: boolean;
  backupEnabled: boolean;
  customServicesEnabled: boolean;
  encryptedSessionSyncEnabled: boolean;
  prioritySupport: boolean;
};

export type UserPreferences = {
  theme: ThemePreference;
  accentColor: string;
  defaultViewMode: 'grid' | 'list';
  defaultSort: 'recent' | 'name' | 'created' | 'manual';
  hapticsEnabled: boolean;
  reduceMotion: boolean;
  analyticsOptOut: boolean;
  screenshotProtect: boolean;
  autoLockSeconds: number;
  lockOnBackground: boolean;
  lockAfterRestart: boolean;
  biometricUnlock: boolean;
  encryptedSyncOptIn: boolean;
  version: number;
};

export type User = {
  id: string;
  email: string;
  displayName: string;
  avatarKey: string | null;
  locale: string;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  /** Public by design — useless without the passphrase, needed for key derivation. */
  vaultSalt: string | null;
  vaultConfiguredAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  preferences: UserPreferences | null;
  recoveryCodesRemaining?: number;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
  refreshExpiresIn: number;
};

export type LoginResult =
  | { mfaRequired: true; mfaToken: string }
  | { user: User; tokens: AuthTokens; device: Device };

export type SecurityScore = {
  score: number;
  grade: 'excellent' | 'good' | 'fair' | 'weak';
  checks: Array<{
    id: string;
    label: string;
    passed: boolean;
    action: string;
    deepLink: string;
  }>;
  recommendations: string[];
};

export type Share = {
  id: string;
  instanceId: string;
  instance?: { id: string; label: string; iconKey: string; accentColor: string };
  permission: SharePermission;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'EXHAUSTED';
  expiresAt: string;
  redeemedAt: string | null;
  revokedAt: string | null;
  maxUses: number | null;
  useCount: number;
  includesSession: boolean;
  message: string | null;
  createdAt: string;
  owner?: { id: string; displayName: string };
  recipient?: { id?: string; displayName?: string; email?: string };
  accessCount?: number;
};

export type Backup = {
  id: string;
  type: 'MANUAL' | 'AUTOMATIC';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
  sizeBytes: number;
  itemCounts: Record<string, number>;
  appVersion: string | null;
  checksum: string | null;
  createdAt: string;
  completedAt: string | null;
  restoredAt: string | null;
  expiresAt: string | null;
  error: string | null;
};

export type Paginated<T> = {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type SearchResults = {
  query: string;
  instances: Array<{
    id: string;
    label: string;
    accountLabel: string | null;
    iconKey: string;
    accentColor: string;
    spaceName: string | null;
    serviceName: string | null;
    serviceSlug: string | null;
    lastUsedAt: string | null;
    isFavorite: boolean;
    rank: number;
  }>;
  spaces: Array<{ id: string; name: string; iconKey: string; color: string }>;
  services: Array<{
    id: string;
    slug: string;
    name: string;
    iconKey: string;
    brandColor: string;
    isolationLevel: IsolationLevel;
    limitationNote: string | null;
  }>;
  took: number;
};

/** Exactly what a delete removes — mirrored from the API, never invented locally. */
export type DeletionDisclosure = {
  onThisDevice: string[];
  onMultiVaultServers: string[];
  notRemoved: string;
};
