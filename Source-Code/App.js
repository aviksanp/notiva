/**
 * Notiva — React Native CLI Foundation
 *
 * @format
 */

import React from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from './src/theme';

function WelcomeScreen() {
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.card, { paddingHorizontal: spacing.xl }]}>
        <Text
          style={[
            typography.label,
            styles.badge,
            {
              backgroundColor: colors.surfaceElevated,
              color: colors.textSecondary,
              borderRadius: radii.pill,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs + 2,
              marginBottom: spacing.lg,
            },
          ]}>
          NOTIVA
        </Text>
        <Text
          style={[
            typography.h1,
            styles.title,
            { color: colors.textPrimary, marginBottom: spacing.sm },
          ]}>
          Welcome to Notiva
        </Text>
        <Text
          style={[
            typography.body,
            styles.subtitle,
            { color: colors.textSecondary },
          ]}>
          Your cross-platform React Native CLI foundation is ready for Android
          and iOS.
        </Text>
      </View>
    </SafeAreaView>
  );
}

function App() {
  const { isDark } = useTheme();

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <WelcomeScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    alignItems: 'center',
    maxWidth: 360,
  },
  badge: {
    letterSpacing: 2,
    overflow: 'hidden',
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
  },
});

export default App;
