/**
 * Root navigation gate switching between loading, auth flow, and main app.
 *
 * @format
 */

import React from 'react';
import { LoadingIndicator } from '../components';
import { useAuth } from '../context/AuthContext';
import { HomeScreen } from '../screens/HomeScreen';
import { AuthNavigator } from './AuthNavigator';

export function RootNavigator() {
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
    return <HomeScreen user={user} onSignOut={signOut} />;
  }

  return <AuthNavigator />;
}
