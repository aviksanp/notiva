/**
 * Notiva theme hook and token exports.
 *
 * @format
 */

import { useColorScheme } from 'react-native';
import { darkColors, getColors, lightColors } from './colors';
import { radii, spacing } from './spacing';
import { typography } from './typography';

export function useTheme() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';

  return {
    isDark,
    colors: getColors(scheme),
    spacing,
    radii,
    typography,
  };
}

export { darkColors, getColors, lightColors, radii, spacing, typography };
