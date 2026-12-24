/**
 * Notiva color tokens for light and dark themes.
 *
 * @format
 */

export const lightColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F5F9',
  border: '#CBD5E1',
  borderFocus: '#2563EB',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primary: '#2563EB',
  primaryPressed: '#1D4ED8',
  onPrimary: '#FFFFFF',
  secondary: '#E2E8F0',
  onSecondary: '#0F172A',
  danger: '#DC2626',
  onDanger: '#FFFFFF',
  success: '#16A34A',
  warning: '#D97706',
  inputBackground: '#FFFFFF',
  placeholder: '#94A3B8',
};

export const darkColors = {
  background: '#0F172A',
  surface: '#1E293B',
  surfaceElevated: '#334155',
  border: '#334155',
  borderFocus: '#60A5FA',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  primary: '#3B82F6',
  primaryPressed: '#2563EB',
  onPrimary: '#FFFFFF',
  secondary: '#334155',
  onSecondary: '#F8FAFC',
  danger: '#EF4444',
  onDanger: '#FFFFFF',
  success: '#22C55E',
  warning: '#F59E0B',
  inputBackground: '#1E293B',
  placeholder: '#64748B',
};

export function getColors(colorScheme) {
  return colorScheme === 'dark' ? darkColors : lightColors;
}
