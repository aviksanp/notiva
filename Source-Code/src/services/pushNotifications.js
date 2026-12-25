/**
 * Firebase Cloud Messaging (FCM) device token registration and refresh service.
 *
 * @format
 */

import { Platform } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import { registerDeviceToken, unregisterDeviceToken } from '../api';

export function getDevicePlatform() {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

export async function requestPushPermission() {
  const authStatus = await messaging().requestPermission();
  return (
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL
  );
}

export async function syncDevicePushToken() {
  const granted = await requestPushPermission();
  if (!granted) {
    return null;
  }

  const token = await messaging().getToken();
  if (!token) {
    return null;
  }

  await registerDeviceToken({
    token,
    platform: getDevicePlatform(),
  });
  return token;
}

export function subscribeTokenRefresh() {
  return messaging().onTokenRefresh(async newToken => {
    if (!newToken) {
      return;
    }
    try {
      await registerDeviceToken({
        token: newToken,
        platform: getDevicePlatform(),
      });
    } catch {
      // Ignore transient network errors during background token refresh
    }
  });
}

export async function unregisterCurrentDeviceToken() {
  try {
    const token = await messaging().getToken();
    if (token) {
      await unregisterDeviceToken(token);
    }
  } catch {
    // Best-effort cleanup on sign-out
  }
}
