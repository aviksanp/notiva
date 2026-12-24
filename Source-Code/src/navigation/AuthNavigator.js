/**
 * Authentication navigation flow between Sign-In and Registration screens.
 *
 * @format
 */

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { RegisterScreen } from '../screens/RegisterScreen';
import { SignInScreen } from '../screens/SignInScreen';

export function AuthNavigator({
  initialRoute = 'signIn',
  onSignIn,
  onRegister,
}) {
  const [route, setRoute] = useState(initialRoute);
  const auth = useAuth();

  const handleSignIn = onSignIn || auth?.signIn;
  const handleRegister = onRegister || auth?.register;

  if (route === 'register') {
    return (
      <RegisterScreen
        onNavigateToSignIn={() => setRoute('signIn')}
        onRegister={handleRegister}
      />
    );
  }

  return (
    <SignInScreen
      onNavigateToRegister={() => setRoute('register')}
      onSignIn={handleSignIn}
    />
  );
}
