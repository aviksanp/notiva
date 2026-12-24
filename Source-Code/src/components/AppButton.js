/**
 * Reusable themed button component.
 *
 * @format
 */

import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';
import { useTheme } from '../theme';

const SIZE_STYLES = {
  sm: { paddingVertical: 8, paddingHorizontal: 14, minHeight: 36 },
  md: { paddingVertical: 12, paddingHorizontal: 18, minHeight: 46 },
  lg: { paddingVertical: 15, paddingHorizontal: 22, minHeight: 52 },
};

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  textStyle,
  testID,
}) {
  const { colors, radii, typography } = useTheme();
  const isDisabled = disabled || loading;

  const variantPalette = {
    primary: {
      bg: colors.primary,
      border: colors.primary,
      text: colors.onPrimary,
    },
    secondary: {
      bg: colors.secondary,
      border: colors.secondary,
      text: colors.onSecondary,
    },
    outline: {
      bg: 'transparent',
      border: colors.border,
      text: colors.textPrimary,
    },
    ghost: {
      bg: 'transparent',
      border: 'transparent',
      text: colors.primary,
    },
    danger: {
      bg: colors.danger,
      border: colors.danger,
      text: colors.onDanger,
    },
  }[variant] || {
    bg: colors.primary,
    border: colors.primary,
    text: colors.onPrimary,
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        SIZE_STYLES[size] || SIZE_STYLES.md,
        {
          backgroundColor: variantPalette.bg,
          borderColor: variantPalette.border,
          borderRadius: radii.md,
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variantPalette.text}
          testID={testID ? `${testID}-spinner` : undefined}
        />
      ) : (
        <Text
          style={[
            typography.button,
            { color: variantPalette.text },
            textStyle,
          ]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },
});
