import { Platform } from 'react-native';
import type { IconName } from '@/design-system/components';

export type OnboardingSlide = {
  icon: IconName;
  title: string;
  body: string;
  /** Shown in smaller type; states a real limitation rather than more marketing. */
  footnote?: string;
};

/**
 * Onboarding copy differs by platform because the platforms genuinely differ.
 *
 * The brief is explicit that iOS cannot clone installed apps and that the product
 * must not fake unsupported functionality — so the iOS deck says "isolated web
 * workspaces", never "app cloning". See docs/02-platform-capabilities.md §4.
 */
const SHARED: OnboardingSlide[] = [
  {
    icon: 'layers',
    title: 'One app, every account',
    body: 'Keep Personal, Work and Client accounts side by side and switch between them in a tap — no signing out, no juggling browsers.',
  },
  {
    icon: 'shield-check',
    title: 'Separate by design',
    body: 'Each instance gets its own cookies, storage and login session. Signing in to one never signs you in to another.',
  },
];

const ANDROID_SLIDES: OnboardingSlide[] = [
  ...SHARED,
  {
    icon: 'lock',
    title: 'Yours alone',
    body: 'Lock MultiVault with a PIN or your fingerprint, and lock individual instances separately. Sessions stay on your device unless you turn on encrypted sync.',
    footnote:
      'MultiVault isolates web sessions you create yourself. It does not copy or modify apps you have installed, and it never asks for a password to another service.',
  },
];

const IOS_SLIDES: OnboardingSlide[] = [
  ...SHARED,
  {
    icon: 'lock',
    title: 'Yours alone',
    body: 'Lock MultiVault with Face ID or a PIN, and lock individual instances separately. Sessions stay on your device unless you turn on encrypted sync.',
    footnote:
      'iOS does not allow any app to run a second copy of another app. MultiVault gives you isolated web workspaces instead, and always tells you which services are fully supported.',
  },
];

export const ONBOARDING_SLIDES: OnboardingSlide[] =
  Platform.OS === 'ios' ? IOS_SLIDES : ANDROID_SLIDES;
