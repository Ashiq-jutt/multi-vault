import React from 'react';
import { Text as RNText, TextProps as RNTextProps, TextStyle } from 'react-native';
import { useTheme } from '../theme';
import { TypographyVariant } from '../tokens/typography';
import { ColorScheme } from '../tokens/colors';

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  color?: keyof ColorScheme | (string & {});
  align?: TextStyle['textAlign'];
  /** Caps how far Dynamic Type can scale this text before layout breaks. */
  maxScale?: number;
};

/**
 * The only text primitive in the app. Screens pick a variant rather than a
 * fontSize, so the type scale stays consistent and Dynamic Type keeps working.
 */
export function Text({
  variant = 'body',
  color = 'text',
  align,
  maxScale = 1.6,
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const resolved = (theme.colors as Record<string, string>)[color as string] ?? color;

  return (
    <RNText
      maxFontSizeMultiplier={maxScale}
      style={[theme.typography[variant] as TextStyle, { color: resolved, textAlign: align }, style]}
      {...rest}
    />
  );
}
