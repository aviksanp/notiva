/**
 * Notiva — React Native CLI Foundation
 *
 * @format
 */

import React from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <SafeAreaView
        style={[
          styles.container,
          isDarkMode ? styles.containerDark : styles.containerLight,
        ]}>
        <View style={styles.card}>
          <Text
            style={[
              styles.badge,
              isDarkMode ? styles.badgeDark : styles.badgeLight,
            ]}>
            NOTIVA
          </Text>
          <Text
            style={[
              styles.title,
              isDarkMode ? styles.textDark : styles.textLight,
            ]}>
            Welcome to Notiva
          </Text>
          <Text
            style={[
              styles.subtitle,
              isDarkMode ? styles.subtitleDark : styles.subtitleLight,
            ]}>
            Your cross-platform React Native CLI foundation is ready for
            Android and iOS.
          </Text>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  containerLight: {
    backgroundColor: '#F8FAFC',
  },
  containerDark: {
    backgroundColor: '#0F172A',
  },
  card: {
    alignItems: 'center',
    maxWidth: 360,
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 16,
  },
  badgeLight: {
    backgroundColor: '#E2E8F0',
    color: '#1E293B',
  },
  badgeDark: {
    backgroundColor: '#1E293B',
    color: '#94A3B8',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
  },
  textLight: {
    color: '#0F172A',
  },
  textDark: {
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  subtitleLight: {
    color: '#475569',
  },
  subtitleDark: {
    color: '#94A3B8',
  },
});

export default App;
