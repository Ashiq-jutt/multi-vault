import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  env: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  apiPrefix: process.env.API_PREFIX ?? 'v1',
  corsOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  publicUrl: process.env.PUBLIC_URL ?? 'http://localhost:3000',
  appName: 'MultiVault',
  version: process.env.APP_VERSION ?? '1.0.0',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  enableSwagger: process.env.ENABLE_SWAGGER === 'true',
  requestTimeoutMs: parseInt(process.env.REQUEST_TIMEOUT_MS ?? '20000', 10),
}));

export const databaseConfig = registerAs('database', () => ({
  url: process.env.DATABASE_URL as string,
  logQueries: process.env.DB_LOG_QUERIES === 'true',
  slowQueryMs: parseInt(process.env.DB_SLOW_QUERY_MS ?? '200', 10),
}));

export const redisConfig = registerAs('redis', () => ({
  url: process.env.REDIS_URL as string,
  keyPrefix: process.env.REDIS_KEY_PREFIX ?? 'mv:',
  tls: process.env.REDIS_TLS === 'true',
}));

export const authConfig = registerAs('auth', () => ({
  jwtPrivateKey: (process.env.JWT_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
  jwtPublicKey: (process.env.JWT_PUBLIC_KEY ?? '').replace(/\\n/g, '\n'),
  jwtIssuer: process.env.JWT_ISSUER ?? 'multivault',
  jwtAudience: process.env.JWT_AUDIENCE ?? 'multivault-app',
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL ?? '15m',
  accessTokenTtlSeconds: parseInt(process.env.ACCESS_TOKEN_TTL_SECONDS ?? '900', 10),
  refreshTokenTtlDays: parseInt(process.env.REFRESH_TOKEN_TTL_DAYS ?? '30', 10),
  passwordPepper: process.env.PASSWORD_PEPPER as string,
  mfaIssuer: process.env.MFA_ISSUER ?? 'MultiVault',
  passwordResetTtlMinutes: parseInt(process.env.PASSWORD_RESET_TTL_MINUTES ?? '30', 10),
  maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS ?? '5', 10),
  loginLockoutMinutes: parseInt(process.env.LOGIN_LOCKOUT_MINUTES ?? '15', 10),
}));

export const cryptoConfig = registerAs('crypto', () => ({
  /** 32-byte hex key used to envelope-encrypt MFA secrets at rest. In production
   *  this is a KMS-issued data key loaded from Secrets Manager. */
  dataEncryptionKey: process.env.DATA_ENCRYPTION_KEY as string,
}));

export const storageConfig = registerAs('storage', () => ({
  provider: process.env.STORAGE_PROVIDER ?? 'local',
  bucket: process.env.S3_BUCKET ?? 'multivault-backups',
  region: process.env.AWS_REGION ?? 'eu-west-1',
  localPath: process.env.LOCAL_STORAGE_PATH ?? './uploads',
  maxBackupBytes: parseInt(process.env.MAX_BACKUP_BYTES ?? '10485760', 10),
  signedUrlTtlSeconds: parseInt(process.env.SIGNED_URL_TTL_SECONDS ?? '900', 10),
}));

export const pushConfig = registerAs('push', () => ({
  enabled: process.env.FCM_ENABLED === 'true',
  projectId: process.env.FCM_PROJECT_ID,
  clientEmail: process.env.FCM_CLIENT_EMAIL,
  privateKey: (process.env.FCM_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
}));

export const billingConfig = registerAs('billing', () => ({
  appleSharedSecret: process.env.APPLE_SHARED_SECRET,
  appleBundleId: process.env.APPLE_BUNDLE_ID ?? 'app.multivault',
  appleVerifyUrl:
    process.env.APPLE_VERIFY_URL ?? 'https://buy.itunes.apple.com/verifyReceipt',
  googlePackageName: process.env.GOOGLE_PACKAGE_NAME ?? 'app.multivault',
  googleServiceAccountJson: process.env.GOOGLE_SERVICE_ACCOUNT_JSON,
}));

export const rateLimitConfig = registerAs('rateLimit', () => ({
  globalPerMinute: parseInt(process.env.RATE_LIMIT_GLOBAL ?? '100', 10),
  authPerMinute: parseInt(process.env.RATE_LIMIT_AUTH ?? '10', 10),
  searchPerMinute: parseInt(process.env.RATE_LIMIT_SEARCH ?? '60', 10),
}));

export const configurations = [
  appConfig,
  databaseConfig,
  redisConfig,
  authConfig,
  cryptoConfig,
  storageConfig,
  pushConfig,
  billingConfig,
  rateLimitConfig,
];
