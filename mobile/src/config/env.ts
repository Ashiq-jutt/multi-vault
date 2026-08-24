import { Platform } from 'react-native';

/**
 * Build-time configuration.
 *
 * Only non-secret values live here. Anything sensitive stays server-side —
 * see docs/05-security.md §"Never expose backend secrets to React Native".
 */

const DEV_HOST = Platform.select({
  // The Android emulator reaches the host machine through 10.0.2.2, not localhost.
  android: 'http://10.0.2.2:3000',
  default: 'http://localhost:3000',
});

export const IS_DEV = __DEV__;

export const API_BASE_URL = IS_DEV ? `${DEV_HOST}/v1` : 'https://api.multivault.app/v1';

export const REALTIME_URL = IS_DEV
  ? `${DEV_HOST}/realtime`
  : 'wss://api.multivault.app/realtime';

export const REQUEST_TIMEOUT_MS = 20_000;

/** Deep-link scheme registered in AndroidManifest.xml and Info.plist. */
export const DEEP_LINK_SCHEME = 'multivault';

export const SUPPORT_URL = 'https://multivault.app/help';
export const PRIVACY_URL = 'https://multivault.app/privacy';
export const TERMS_URL = 'https://multivault.app/terms';

/**
 * Maximum warm instance containers kept in memory. Beyond this the least
 * recently used container is torn down so memory stays flat with 100+ instances.
 */
export const MAX_WARM_INSTANCES = 3;

/** Certificate pins for production. Empty in dev, where TLS is not used. */
export const CERTIFICATE_PINS: string[] = IS_DEV
  ? []
  : [
      // Replace with the real leaf and backup pins before release, and follow
      // the rotation runbook in docs/runbooks/ when they change.
      'sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      'sha256/BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=',
    ];
