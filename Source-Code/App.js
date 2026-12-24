/**
 * Notiva — React Native CLI Foundation
 *
 * @format
 */

import React from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, LoadingIndicator } from './src/components';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AuthNavigator } from './src/navigation/AuthNavigator';
import { useTheme } from './src/theme';

function RootContent() {
  const { colors, spacing, typography } = useTheme();
  const { user, restoring, isAuthenticated, signOut } = useAuth();

  if (restoring) {
    return (
      <LoadingIndicator
        fullScreen
        message="Restoring your session..."
        testID="session-restoring"
      />
    );
  }

  if (isAuthenticated && user) {
    return (
      <View
        testID="authenticated-home"
        style={[
          styles.homeContainer,
          { backgroundColor: colors.background, padding: spacing.xl },
        ]}>
        <Text
          style={[
            typography.label,
            styles.brand,
            { color: colors.primary, marginBottom: spacing.sm },
          ]}>
          NOTIVA
        </Text>
        <Text style={[typography.h1, { color: colors.textPrimary }]}>
          Welcome, {user.full_name || user.username}
        </Text>
        <Text
          style={[
            typography.body,
            {
              color: colors.textSecondary,
              marginTop: spacing.xs,
              marginBottom: spacing.xl,
            },
          ]}>
          {user.email}
        </Text>
        <AppButton
          testID="signout-btn"
          title="Sign Out"
          variant="outline"
          onPress={signOut}
          fullWidth
        />
      </View>
    );
  }

  return <AuthNavigator />;
}

function App() {
  const { colors, isDark } = useTheme();

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}>
        <AuthProvider>
          <RootContent />
        </AuthProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  homeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brand: {
    letterSpacing: 2,
  },
});

export default App;
