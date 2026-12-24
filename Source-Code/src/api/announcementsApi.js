/**
 * Community-scoped announcement API methods using the shared Axios client.
 *
 * @format
 */

import { apiClient } from './client';

export async function fetchCommunityAnnouncements(
  communityId,
  { status } = {},
) {
  const config = status ? { params: { status } } : undefined;
  const response = await apiClient.get(
    `/communities/${communityId}/announcements`,
    config,
  );
  return response.data;
}

export async function fetchAnnouncementDetail(communityId, announcementId) {
  const response = await apiClient.get(
    `/communities/${communityId}/announcements/${announcementId}`,
  );
  return response.data;
}
