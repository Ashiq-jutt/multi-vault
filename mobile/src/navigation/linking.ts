import type { LinkingOptions } from '@react-navigation/native';
import { DEEP_LINK_SCHEME } from '@/config/env';
import type { RootStackParamList } from './types';

/**
 * Deep links.
 *
 * The path map is an allow-list: any URL that does not match one of these routes
 * is dropped rather than navigated to, so a malicious link cannot push the user
 * into an arbitrary screen with attacker-chosen params.
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [`${DEEP_LINK_SCHEME}://`, 'https://multivault.app'],
  config: {
    screens: {
      Main: {
        screens: {
          Vault: 'vault',
          Spaces: 'spaces',
          Activity: 'activity',
          Settings: 'settings',
        },
      },
      InstanceRuntime: 'instance/:instanceId',
      CreateInstance: 'create',
      Search: 'search',
      SecurityCenter: 'security',
      AppLockSetup: 'security/lock',
      MfaSetup: 'security/mfa',
      ChangePassword: 'security/password',
      VaultSetup: 'security/vault',
      Privacy: 'security/privacy',
      Devices: 'settings/devices',
      Sessions: 'settings/sessions',
      Sharing: 'shares/sent',
      RedeemShare: 'shares/redeem/:token?',
      BackupRestore: 'settings/backup',
      SyncSettings: 'settings/sync',
      Subscription: 'settings/subscription',
      NotificationSettings: 'settings/notifications',
    },
  },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Rejects a link whose params are not the shape the target screen expects. */
export function isTrustedDeepLink(url: string): boolean {
  try {
    const parsed = new URL(url);
    const allowedHosts = [`${DEEP_LINK_SCHEME}:`, 'https:'];
    if (!allowedHosts.includes(parsed.protocol)) return false;
    if (parsed.protocol === 'https:' && parsed.hostname !== 'multivault.app') return false;

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments[0] === 'instance') return Boolean(segments[1] && UUID.test(segments[1]));
    return true;
  } catch {
    return false;
  }
}
