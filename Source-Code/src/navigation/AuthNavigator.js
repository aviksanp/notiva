/**
 * Authentication navigation flow between Sign-In and Registration screens.
 *
 * @format
 */

import React, { useState } from 'react';
import { RegisterScreen } from '../screens/RegisterScreen';
import { SignInScreen } from '../screens/SignInScreen';

export function AuthNavigator({
  initialRoute = 'signIn',
  onSignIn,
  onRegister,
}) {
  const [route, setRoute] = useState(initialRoute);

  if (route === 'register') {
    return (
      <RegisterScreen
        onNavigateToSignIn={() => setRoute('signIn')}
        onRegister={onRegister}
      />
    );
  }

  return (
    <SignInScreen
      onNavigateToRegister={() => setRoute('register')}
      onSignIn={onSignIn}
    />
  );
}
