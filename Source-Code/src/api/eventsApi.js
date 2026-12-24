/**
 * Community-scoped event and registration API methods.
 *
 * @format
 */

import { apiClient } from './client';

export async function fetchCommunityEvents(communityId) {
  const response = await apiClient.get(`/communities/${communityId}/events`);
  return response.data;
}

export async function fetchEventDetail(communityId, eventId) {
  const response = await apiClient.get(
    `/communities/${communityId}/events/${eventId}`,
  );
  return response.data;
}

export async function registerForEvent(communityId, eventId) {
  const response = await apiClient.post(
    `/communities/${communityId}/events/${eventId}/register`,
  );
  return response.data;
}

export async function cancelEventRegistration(communityId, eventId) {
  const response = await apiClient.delete(
    `/communities/${communityId}/events/${eventId}/register`,
  );
  return response.data;
}
