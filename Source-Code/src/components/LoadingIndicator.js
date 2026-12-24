/**
 * Reusable themed loading indicator component.
 *
 * @format
 */

import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export function LoadingIndicator({
  size = 'large',
  message,
  fullScreen = false,
  color,
  style,
  testID,
}) {
  const { colors, spacing, typography } = useTheme();
  const indicatorColor = color || colors.primary;

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      style={[
        styles.container,
        fullScreen && [
          styles.fullScreen,
          { backgroundColor: colors.background },
        ],
        style,
      ]}>
      <ActivityIndicator size={size} color={indicatorColor} />
      {message ? (
        <Text
          style={[
            typography.body,
            { color: colors.textSecondary, marginTop: spacing.md },
          ]}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  fullScreen: {
    flex: 1,
  },
});
