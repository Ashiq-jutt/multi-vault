import type { ViewStyle } from 'react-native';

/**
 * Absolute-fill style object.
 *
 * React Native 0.87's generated types no longer expose
 * `StyleSheet.absoluteFillObject`, so this is declared once here rather than
 * re-spelled in every component that needs an overlay.
 */
export const absoluteFill: ViewStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};
