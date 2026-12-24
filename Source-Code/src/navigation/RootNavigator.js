/**
 * Root navigation gate switching between loading, auth flow, and main app.
 *
 * @format
 */

import React from 'react';
import { LoadingIndicator } from '../components';
import { useAuth } from '../context/AuthContext';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';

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
    return <MainNavigator user={user} onSignOut={signOut} />;
  }

  return <AuthNavigator />;
}
