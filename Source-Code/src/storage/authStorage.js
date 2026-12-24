/**
 * Secure credential and session storage backed by react-native-keychain.
 *
 * @format
 */

import * as Keychain from 'react-native-keychain';

const AUTH_SERVICE = 'com.notiva.auth';
const AUTH_USERNAME = 'notiva_session';

export async function saveAuthSession({ accessToken, user }) {
  if (!accessToken) {
    return false;
  }
  const payload = JSON.stringify({
    accessToken,
    user: user || null,
  });
  await Keychain.setGenericPassword(AUTH_USERNAME, payload, {
    service: AUTH_SERVICE,
  });
  return true;
}

export async function loadAuthSession() {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: AUTH_SERVICE,
    });
    if (!credentials || !credentials.password) {
      return null;
    }
    const parsed = JSON.parse(credentials.password);
    if (!parsed || typeof parsed.accessToken !== 'string') {
      return null;
    }
    return {
      accessToken: parsed.accessToken,
      user: parsed.user || null,
    };
  } catch {
    return null;
  }
}

export async function clearAuthSession() {
  try {
    await Keychain.resetGenericPassword({ service: AUTH_SERVICE });
  } catch {
    // Ignore cleanup errors if no entry exists
  }
}
