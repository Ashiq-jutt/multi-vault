/**
 * MultiVault palette.
 *
 * Original to the product: a deep indigo "vault" primary with a warm amber
 * accent, chosen to read as security-software rather than social-media. Every
 * colour is defined once here and consumed through the theme — no component ever
 * hardcodes a hex value.
 */

const palette = {
  // Primary — indigo
  indigo50: '#EEEEFB',
  indigo100: '#D8D8F6',
  indigo200: '#B4B4EC',
  indigo300: '#8F8FE1',
  indigo400: '#7070D9',
  indigo500: '#5B5BD6',
  indigo600: '#4747B8',
  indigo700: '#383894',
  indigo800: '#2A2A70',
  indigo900: '#1D1D4D',
  indigo950: '#12122E',

  // Accent — amber
  amber400: '#FBBF24',
  amber500: '#F59E0B',
  amber600: '#D97706',

  // Neutrals — very slightly blue-tinted so they sit with the indigo
  white: '#FFFFFF',
  gray25: '#FCFCFD',
  gray50: '#F8F9FC',
  gray100: '#F1F2F7',
  gray200: '#E3E5EE',
  gray300: '#CBCEDD',
  gray400: '#9DA2B8',
  gray500: '#717892',
  gray600: '#545A72',
  gray700: '#3D4257',
  gray800: '#282C3D',
  gray900: '#191C2A',
  gray950: '#0E101A',
  black: '#000000',

  // Semantic
  green400: '#34D399',
  green500: '#10B981',
  green600: '#059669',
  red400: '#F87171',
  red500: '#EF4444',
  red600: '#DC2626',
  orange400: '#FB923C',
  orange500: '#F97316',
  blue400: '#60A5FA',
  blue500: '#3B82F6',
} as const;

export type ColorScheme = {
  // Surfaces, back to front
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  overlay: string;

  // Content
  text: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;

  // Lines
  border: string;
  borderStrong: string;
  divider: string;

  // Brand
  primary: string;
  primaryHover: string;
  primaryMuted: string;
  onPrimary: string;
  accent: string;
  accentMuted: string;

  // Status
  success: string;
  successMuted: string;
  warning: string;
  warningMuted: string;
  danger: string;
  dangerMuted: string;
  info: string;
  infoMuted: string;

  // Utility
  skeleton: string;
  skeletonHighlight: string;
  scrim: string;
  shadow: string;
};

export const lightColors: ColorScheme = {
  background: palette.gray50,
  surface: palette.white,
  surfaceRaised: palette.white,
  surfaceSunken: palette.gray100,
  overlay: palette.white,

  text: palette.gray900,
  textSecondary: palette.gray600,
  textTertiary: palette.gray400,
  textInverse: palette.white,

  border: palette.gray200,
  borderStrong: palette.gray300,
  divider: palette.gray100,

  primary: palette.indigo500,
  primaryHover: palette.indigo600,
  primaryMuted: palette.indigo50,
  onPrimary: palette.white,
  accent: palette.amber500,
  accentMuted: '#FEF3C7',

  success: palette.green600,
  successMuted: '#D1FAE5',
  warning: palette.orange500,
  warningMuted: '#FFEDD5',
  danger: palette.red600,
  dangerMuted: '#FEE2E2',
  info: palette.blue500,
  infoMuted: '#DBEAFE',

  skeleton: palette.gray200,
  skeletonHighlight: palette.gray100,
  scrim: 'rgba(14, 16, 26, 0.45)',
  shadow: 'rgba(25, 28, 42, 0.12)',
};

export const darkColors: ColorScheme = {
  background: palette.gray950,
  surface: palette.gray900,
  surfaceRaised: palette.gray800,
  surfaceSunken: '#0A0C14',
  overlay: palette.gray800,

  text: palette.gray50,
  textSecondary: palette.gray400,
  textTertiary: palette.gray500,
  textInverse: palette.gray950,

  border: '#2E3245',
  borderStrong: '#3D4257',
  divider: '#222534',

  primary: palette.indigo400,
  primaryHover: palette.indigo300,
  primaryMuted: 'rgba(112, 112, 217, 0.16)',
  onPrimary: palette.white,
  accent: palette.amber400,
  accentMuted: 'rgba(251, 191, 36, 0.16)',

  success: palette.green400,
  successMuted: 'rgba(52, 211, 153, 0.16)',
  warning: palette.orange400,
  warningMuted: 'rgba(251, 146, 60, 0.16)',
  danger: palette.red400,
  dangerMuted: 'rgba(248, 113, 113, 0.16)',
  info: palette.blue400,
  infoMuted: 'rgba(96, 165, 250, 0.16)',

  skeleton: '#222534',
  skeletonHighlight: '#2E3245',
  scrim: 'rgba(0, 0, 0, 0.6)',
  shadow: 'rgba(0, 0, 0, 0.4)',
};

/** Accent colours a user can pick for a space or instance. */
export const ACCENT_SWATCHES = [
  '#5B5BD6',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#EF4444',
  '#14B8A6',
  '#F97316',
  '#6366F1',
] as const;

export { palette };
