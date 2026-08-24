/**
 * Seeds the service catalog and plan limits.
 *
 * The catalog is the single source of truth for what MultiVault claims each
 * service can do. It mirrors docs/02-platform-capabilities.md exactly, and the
 * database CHECK constraint refuses any non-FULL entry without a limitationNote.
 */
import {
  IsolationLevel,
  IsolationStrategy,
  Prisma,
  PrismaClient,
  SubscriptionPlan,
  UserAgentMode,
} from '@prisma/client';
import { uuidv7 } from 'uuidv7';

const prisma = new PrismaClient();

type ServiceSeed = {
  slug: string;
  name: string;
  category: string;
  iconKey: string;
  brandColor: string;
  baseUrl?: string;
  isolationStrategy: IsolationStrategy;
  isolationLevel: IsolationLevel;
  limitationNote?: string;
  defaultUserAgent?: UserAgentMode;
  androidPackage?: string;
  androidSupported?: boolean;
  iosScheme?: string;
  iosSupported?: boolean;
  officialApiDocs?: string;
  capabilities?: Record<string, unknown>;
  sortOrder: number;
};

const SERVICES: ServiceSeed[] = [
  {
    slug: 'whatsapp',
    name: 'WhatsApp',
    category: 'messaging',
    iconKey: 'message-circle',
    brandColor: '#25D366',
    baseUrl: 'https://web.whatsapp.com',
    isolationStrategy: IsolationStrategy.NATIVE_HANDOFF,
    isolationLevel: IsolationLevel.LIMITED,
    limitationNote:
      'WhatsApp binds one account per device install, and WhatsApp Web permits one linked session per browser storage area. MultiVault can hold separate WhatsApp Web workspaces, but it cannot run two copies of the WhatsApp app — repackaging it is prohibited by its terms. Instances beyond your linked account will hand off to the installed app.',
    androidPackage: 'com.whatsapp',
    iosScheme: 'whatsapp://',
    officialApiDocs: 'https://developers.facebook.com/docs/whatsapp',
    capabilities: { deviceListApi: false, notificationsApi: false, webIsolation: 'partial' },
    sortOrder: 10,
  },
  {
    slug: 'instagram',
    name: 'Instagram',
    category: 'social',
    iconKey: 'camera',
    brandColor: '#E1306C',
    baseUrl: 'https://www.instagram.com',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.instagram.android',
    iosScheme: 'instagram://',
    officialApiDocs: 'https://developers.facebook.com/docs/instagram-api',
    capabilities: { deviceListApi: false, notificationsApi: false, webIsolation: 'full' },
    sortOrder: 20,
  },
  {
    slug: 'facebook',
    name: 'Facebook',
    category: 'social',
    iconKey: 'users',
    brandColor: '#1877F2',
    baseUrl: 'https://m.facebook.com',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.facebook.katana',
    iosScheme: 'fb://',
    officialApiDocs: 'https://developers.facebook.com/docs/graph-api',
    capabilities: { deviceListApi: false, oauth: true, webIsolation: 'full' },
    sortOrder: 30,
  },
  {
    slug: 'tiktok',
    name: 'TikTok',
    category: 'social',
    iconKey: 'music',
    brandColor: '#010101',
    baseUrl: 'https://www.tiktok.com',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.zhiliaoapp.musically',
    iosScheme: 'tiktok://',
    officialApiDocs: 'https://developers.tiktok.com',
    capabilities: { deviceListApi: false, webIsolation: 'full' },
    sortOrder: 40,
  },
  {
    slug: 'gmail',
    name: 'Gmail',
    category: 'productivity',
    iconKey: 'mail',
    brandColor: '#EA4335',
    baseUrl: 'https://mail.google.com',
    isolationStrategy: IsolationStrategy.OAUTH_API,
    isolationLevel: IsolationLevel.FULL,
    defaultUserAgent: UserAgentMode.DESKTOP,
    androidPackage: 'com.google.android.gm',
    iosScheme: 'googlegmail://',
    officialApiDocs: 'https://developers.google.com/gmail/api',
    capabilities: { deviceListApi: false, oauth: true, nativeMultiAccount: true, webIsolation: 'full' },
    sortOrder: 50,
  },
  {
    slug: 'google',
    name: 'Google Account',
    category: 'productivity',
    iconKey: 'globe',
    brandColor: '#4285F4',
    baseUrl: 'https://myaccount.google.com',
    isolationStrategy: IsolationStrategy.OAUTH_API,
    isolationLevel: IsolationLevel.FULL,
    officialApiDocs: 'https://developers.google.com/identity/protocols/oauth2',
    capabilities: { deviceListApi: true, oauth: true, nativeMultiAccount: true },
    sortOrder: 55,
  },
  {
    slug: 'youtube',
    name: 'YouTube',
    category: 'media',
    iconKey: 'play',
    brandColor: '#FF0000',
    baseUrl: 'https://m.youtube.com',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.google.android.youtube',
    iosScheme: 'youtube://',
    officialApiDocs: 'https://developers.google.com/youtube/v3',
    capabilities: { oauth: true, webIsolation: 'full' },
    sortOrder: 60,
  },
  {
    slug: 'x',
    name: 'X',
    category: 'social',
    iconKey: 'hash',
    brandColor: '#0F1419',
    baseUrl: 'https://x.com',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.twitter.android',
    iosScheme: 'twitter://',
    officialApiDocs: 'https://developer.x.com/en/docs',
    capabilities: { oauth: true, webIsolation: 'full' },
    sortOrder: 70,
  },
  {
    slug: 'linkedin',
    name: 'LinkedIn',
    category: 'professional',
    iconKey: 'briefcase',
    brandColor: '#0A66C2',
    baseUrl: 'https://www.linkedin.com',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.linkedin.android',
    iosScheme: 'linkedin://',
    officialApiDocs: 'https://learn.microsoft.com/en-us/linkedin/',
    capabilities: { oauth: true, webIsolation: 'full' },
    sortOrder: 80,
  },
  {
    slug: 'telegram',
    name: 'Telegram',
    category: 'messaging',
    iconKey: 'send',
    brandColor: '#26A5E4',
    baseUrl: 'https://web.telegram.org',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'org.telegram.messenger',
    iosScheme: 'tg://',
    officialApiDocs: 'https://core.telegram.org/api',
    capabilities: { deviceListApi: true, webIsolation: 'full' },
    sortOrder: 90,
  },
  {
    slug: 'discord',
    name: 'Discord',
    category: 'messaging',
    iconKey: 'message-square',
    brandColor: '#5865F2',
    baseUrl: 'https://discord.com/app',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.discord',
    iosScheme: 'discord://',
    capabilities: { oauth: true, webIsolation: 'full' },
    sortOrder: 100,
  },
  {
    slug: 'reddit',
    name: 'Reddit',
    category: 'social',
    iconKey: 'message-circle',
    brandColor: '#FF4500',
    baseUrl: 'https://www.reddit.com',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.reddit.frontpage',
    capabilities: { oauth: true, webIsolation: 'full' },
    sortOrder: 110,
  },
  {
    slug: 'pinterest',
    name: 'Pinterest',
    category: 'social',
    iconKey: 'bookmark',
    brandColor: '#E60023',
    baseUrl: 'https://www.pinterest.com',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    androidPackage: 'com.pinterest',
    capabilities: { webIsolation: 'full' },
    sortOrder: 120,
  },
  {
    slug: 'snapchat',
    name: 'Snapchat',
    category: 'social',
    iconKey: 'camera',
    brandColor: '#FFFC00',
    isolationStrategy: IsolationStrategy.NATIVE_HANDOFF,
    isolationLevel: IsolationLevel.HANDOFF_ONLY,
    limitationNote:
      'Snapchat requires its native app for core functionality and does not offer a usable web client or a multi-session API. MultiVault will keep your label and settings, and the launch action opens the installed Snapchat app. No isolation is possible, and MultiVault will not pretend otherwise.',
    androidPackage: 'com.snapchat.android',
    iosScheme: 'snapchat://',
    capabilities: { deviceListApi: false, webIsolation: 'none' },
    sortOrder: 130,
  },
  {
    slug: 'custom-web',
    name: 'Custom Website',
    category: 'custom',
    iconKey: 'globe',
    brandColor: '#5B5BD6',
    isolationStrategy: IsolationStrategy.WEBVIEW,
    isolationLevel: IsolationLevel.FULL,
    capabilities: { webIsolation: 'full', userProvidedUrl: true },
    sortOrder: 999,
  },
];

const PLAN_LIMITS = [
  {
    plan: SubscriptionPlan.FREE,
    maxInstances: 5,
    maxSpaces: 3,
    maxDevices: 2,
    maxBackups: 1,
    maxShares: 0,
    syncEnabled: false,
    sharingEnabled: false,
    backupEnabled: false,
    customServicesEnabled: false,
    encryptedSessionSyncEnabled: false,
    prioritySupport: false,
  },
  {
    plan: SubscriptionPlan.PRO,
    maxInstances: -1,
    maxSpaces: -1,
    maxDevices: 5,
    maxBackups: 20,
    maxShares: 10,
    syncEnabled: true,
    sharingEnabled: true,
    backupEnabled: true,
    customServicesEnabled: true,
    encryptedSessionSyncEnabled: true,
    prioritySupport: false,
  },
  {
    plan: SubscriptionPlan.TEAM,
    maxInstances: -1,
    maxSpaces: -1,
    maxDevices: 15,
    maxBackups: 100,
    maxShares: -1,
    syncEnabled: true,
    sharingEnabled: true,
    backupEnabled: true,
    customServicesEnabled: true,
    encryptedSessionSyncEnabled: true,
    prioritySupport: true,
  },
];

async function main() {
  console.log('Seeding plan limits…');
  for (const limit of PLAN_LIMITS) {
    await prisma.planLimit.upsert({
      where: { plan: limit.plan },
      create: { id: uuidv7(), ...limit },
      update: limit,
    });
  }

  console.log('Seeding service catalog…');
  for (const service of SERVICES) {
    const { slug, capabilities, ...rest } = service;
    const data = { ...rest, capabilities: (capabilities ?? {}) as Prisma.InputJsonValue };
    await prisma.service.upsert({
      where: { slug },
      create: { id: uuidv7(), slug, ...data },
      update: data,
    });
  }

  // Guardrail: assert the honesty invariant in code as well as in the DB.
  const dishonest = await prisma.service.findMany({
    where: { isolationLevel: { not: IsolationLevel.FULL }, limitationNote: null },
  });
  if (dishonest.length > 0) {
    throw new Error(
      `Services missing a limitationNote: ${dishonest.map((s) => s.slug).join(', ')}. ` +
        'Every partially-supported service must explain its limitation to the user.',
    );
  }

  console.log(`Seeded ${SERVICES.length} services and ${PLAN_LIMITS.length} plans.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
