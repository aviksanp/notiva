/**
 * Community-scoped task listing, detail, assignment, and status update APIs.
 *
 * @format
 */

import { apiClient } from './client';

export async function fetchCommunityTasks(
  communityId,
  { assignedToMe, status } = {},
) {
  const params = {};
  if (assignedToMe) {
    params.assigned_to_me = true;
  }
  if (status) {
    params.status = status;
  }
  const config = Object.keys(params).length > 0 ? { params } : undefined;
  const response = await apiClient.get(
    `/communities/${communityId}/tasks`,
    config,
  );
  return response.data;
}

export async function fetchTaskDetail(communityId, taskId) {
  const response = await apiClient.get(
    `/communities/${communityId}/tasks/${taskId}`,
  );
  return response.data;
}

export async function assignCommunityTask(communityId, taskId, assignedToId) {
  const response = await apiClient.patch(
    `/communities/${communityId}/tasks/${taskId}/assign`,
    { assigned_to_id: assignedToId },
  );
  return response.data;
}

export async function updateCommunityTaskStatus(communityId, taskId, status) {
  const response = await apiClient.patch(
    `/communities/${communityId}/tasks/${taskId}/status`,
    { status },
  );
  return response.data;
}
