/**
 * In-app notification and device token API methods.
 *
 * @format
 */

import { apiClient } from './client';

export async function registerDeviceToken({ token, platform }) {
  const response = await apiClient.post('/notifications/device-tokens', {
    token,
    platform,
  });
  return response.data;
}

export async function unregisterDeviceToken(token) {
  await apiClient.delete(
    `/notifications/device-tokens/${encodeURIComponent(token)}`,
  );
}

export async function fetchNotifications({ unreadOnly = false } = {}) {
  const config = unreadOnly ? { params: { unread_only: true } } : undefined;
  const response = await apiClient.get('/notifications', config);
  return response.data;
}

export async function markNotificationRead(notificationId) {
  const response = await apiClient.post(
    `/notifications/${notificationId}/read`,
  );
  return response.data;
}

export async function markAllNotificationsRead() {
  const response = await apiClient.post('/notifications/read-all');
  return response.data;
}

export async function fetchNotificationPreferences() {
  const response = await apiClient.get('/users/me/notification-preferences');
  return response.data;
}

export async function updateNotificationPreferences(preferences) {
  const response = await apiClient.put(
    '/users/me/notification-preferences',
    preferences,
  );
  return response.data;
}
