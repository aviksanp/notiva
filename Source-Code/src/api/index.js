/**
 * Shared API client, error utilities, and service exports.
 *
 * @format
 */

export {
  apiClient,
  clearAuthToken,
  configureApiClient,
  setAuthToken,
} from './client';
export { ApiError, normalizeApiError } from './errors';
export {
  fetchCurrentUser,
  fetchMyMemberships,
  loginAccount,
  registerAccount,
} from './authApi';
export {
  fetchAnnouncementDetail,
  fetchCommunityAnnouncements,
} from './announcementsApi';
export {
  cancelEventRegistration,
  fetchCommunityEvents,
  fetchEventDetail,
  registerForEvent,
} from './eventsApi';
export { fetchCommunityResidents } from './directoryApi';
export {
  fetchCommunityIssues,
  fetchIssueDetail,
  reportIssue,
  updateIssueStatus,
} from './issuesApi';
export {
  assignCommunityTask,
  fetchCommunityTasks,
  fetchTaskDetail,
  updateCommunityTaskStatus,
} from './tasksApi';
export {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerDeviceToken,
  unregisterDeviceToken,
} from './notificationsApi';
