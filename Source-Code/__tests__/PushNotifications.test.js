/**
 * @format
 */

import messaging from '@react-native-firebase/messaging';
import { apiClient } from '../src/api';
import {
  subscribeTokenRefresh,
  syncDevicePushToken,
  unregisterCurrentDeviceToken,
} from '../src/services/pushNotifications';

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('syncDevicePushToken requests permission and registers FCM token via API', async () => {
  const postSpy = jest
    .spyOn(apiClient, 'post')
    .mockResolvedValue({ data: { id: 1, token: 'mock-fcm-token' } });

  const token = await syncDevicePushToken();

  expect(token).toBe('mock-fcm-token');
  expect(messaging().requestPermission).toHaveBeenCalledTimes(1);
  expect(messaging().getToken).toHaveBeenCalledTimes(1);
  expect(postSpy).toHaveBeenCalledWith('/notifications/device-tokens', {
    token: 'mock-fcm-token',
    platform: expect.stringMatching(/^(android|ios)$/),
  });
});

test('subscribeTokenRefresh updates backend when FCM rotates token', async () => {
  const postSpy = jest
    .spyOn(apiClient, 'post')
    .mockResolvedValue({ data: { id: 1, token: 'rotated-token' } });

  let refreshCallback;
  messaging().onTokenRefresh.mockImplementationOnce(cb => {
    refreshCallback = cb;
    return jest.fn();
  });

  subscribeTokenRefresh();
  await refreshCallback('rotated-token');

  expect(postSpy).toHaveBeenCalledWith('/notifications/device-tokens', {
    token: 'rotated-token',
    platform: expect.stringMatching(/^(android|ios)$/),
  });
});

test('unregisterCurrentDeviceToken deletes current token on sign out', async () => {
  const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValue({});

  await unregisterCurrentDeviceToken();

  expect(deleteSpy).toHaveBeenCalledWith(
    '/notifications/device-tokens/mock-fcm-token',
  );
});
