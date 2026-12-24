/**
 * Community-scoped resident directory API methods.
 *
 * @format
 */

import { apiClient } from './client';

export async function fetchCommunityResidents(
  communityId,
  { q, limit, offset } = {},
) {
  const params = {};
  if (typeof q === 'string' && q.trim()) {
    params.q = q.trim();
  }
  if (typeof limit === 'number') {
    params.limit = limit;
  }
  if (typeof offset === 'number') {
    params.offset = offset;
  }

  const config = Object.keys(params).length > 0 ? { params } : undefined;
  const response = await apiClient.get(
    `/communities/${communityId}/residents`,
    config,
  );
  return response.data;
}
