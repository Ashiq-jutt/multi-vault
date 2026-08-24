import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';
import { ICON_PATHS, IconName } from './paths';

export type { IconName };

export type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
};

/**
 * Renders an icon from the MultiVault set. Strokes scale with size so a 32px
 * icon does not look heavier than a 16px one.
 */
export function Icon({ name, size = 20, color, strokeWidth, filled = false }: IconProps) {
  const theme = useTheme();
  const stroke = color ?? theme.colors.text;
  const paths = ICON_PATHS[name];

  // Keep the visual stroke weight constant across sizes rather than letting the
  // viewBox scale a fixed 2px stroke into a heavy or hairline line.
  const width = strokeWidth ?? Math.max(1.4, (2 * size) / 24);

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {paths.map((d, index) => (
        <Path
          key={`${name}-${index}`}
          d={d}
          stroke={stroke}
          strokeWidth={width}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={filled ? stroke : 'none'}
          opacity={filled ? 0.15 : 1}
        />
      ))}
      {filled
        ? paths.map((d, index) => (
            <Path
              key={`${name}-outline-${index}`}
              d={d}
              stroke={stroke}
              strokeWidth={width}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))
        : null}
    </Svg>
  );
}

/** Maps a backend `iconKey` to an icon, with a sensible fallback. */
export function resolveIconName(iconKey: string | undefined | null): IconName {
  if (iconKey && iconKey in ICON_PATHS) return iconKey as IconName;
  return 'globe';
}
