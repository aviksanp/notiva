/**
 * Community-scoped issue reporting, listing, and status update API methods.
 *
 * @format
 */

import { apiClient } from './client';

export async function fetchCommunityIssues(
  communityId,
  { mine, assignedToMe, status } = {},
) {
  const params = {};
  if (mine) {
    params.mine = true;
  }
  if (assignedToMe) {
    params.assigned_to_me = true;
  }
  if (status) {
    params.status = status;
  }

  const config = Object.keys(params).length > 0 ? { params } : undefined;
  const response = await apiClient.get(
    `/communities/${communityId}/issues`,
    config,
  );
  return response.data;
}

export async function fetchIssueDetail(communityId, issueId) {
  const response = await apiClient.get(
    `/communities/${communityId}/issues/${issueId}`,
  );
  return response.data;
}

export async function reportIssue(
  communityId,
  { title, description, category = null, priority = 'medium' },
) {
  const response = await apiClient.post(`/communities/${communityId}/issues`, {
    title,
    description,
    category,
    priority,
  });
  return response.data;
}

export async function updateIssueStatus(
  communityId,
  issueId,
  { status, note = null },
) {
  const response = await apiClient.patch(
    `/communities/${communityId}/issues/${issueId}/status`,
    { status, note },
  );
  return response.data;
}
