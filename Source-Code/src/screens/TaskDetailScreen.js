/**
 * Task detail screen with role-gated assignment and status update controls.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  assignCommunityTask,
  fetchCommunityResidents,
  fetchTaskDetail,
  updateCommunityTaskStatus,
} from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

const TASK_STATUS_OPTIONS = [
  { status: 'todo', label: 'To Do' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'done', label: 'Done' },
  { status: 'cancelled', label: 'Cancelled' },
];

export function TaskDetailScreen({
  communityId,
  taskId,
  membership,
  user,
  onBack,
}) {
  const { colors, radii, spacing, typography } = useTheme();
  const [task, setTask] = useState(null);
  const [residents, setResidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const isOrganizer =
    membership?.role === 'owner' || membership?.role === 'admin';

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTaskDetail(communityId, taskId);
      setTask(data);
      if (isOrganizer) {
        const dir = await fetchCommunityResidents(communityId);
        setResidents(Array.isArray(dir?.items) ? dir.items : []);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load task details.');
    } finally {
      setLoading(false);
    }
  }, [communityId, isOrganizer, taskId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleAssign = async assignedToId => {
    if (actionBusy) {
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      const updated = await assignCommunityTask(
        communityId,
        taskId,
        assignedToId,
      );
      setTask(updated);
      setFeedback({
        type: 'success',
        message: assignedToId
          ? `Assigned to @${updated.assignee?.username || assignedToId}.`
          : 'Task unassigned.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to assign task.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleStatusChange = async nextStatus => {
    if (actionBusy) {
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      const updated = await updateCommunityTaskStatus(
        communityId,
        taskId,
        nextStatus,
      );
      setTask(updated);
      setFeedback({
        type: 'success',
        message: `Task status updated to ${nextStatus}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to update task status.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const canUpdateStatus =
    isOrganizer || Boolean(task && user && task.assigned_to_id === user.id);

  return (
    <View testID="module-tasks">
      <AppButton
        testID="task-detail-back-btn"
        title="Back to Tasks"
        variant="ghost"
        size="sm"
        onPress={onBack}
        style={styles.backBtn}
      />

      {loading ? (
        <LoadingIndicator
          size="small"
          message="Loading task details..."
          testID="task-detail-loading"
        />
      ) : error ? (
        <View
          testID="task-detail-error"
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
              padding: spacing.lg,
            },
          ]}>
          <Text
            style={[
              typography.body,
              { color: colors.danger, marginBottom: spacing.md },
            ]}>
            {error}
          </Text>
          <AppButton
            testID="task-detail-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadDetail}
          />
        </View>
      ) : task ? (
        <View testID="task-detail-view">
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.lg,
                padding: spacing.lg,
                marginBottom: spacing.md,
              },
            ]}>
            <Text style={[typography.label, { color: colors.primary }]}>
              {task.status ? task.status.toUpperCase() : 'TODO'} •{' '}
              {task.priority ? task.priority.toUpperCase() : 'MEDIUM'}
            </Text>
            <Text
              style={[
                typography.h1,
                { color: colors.textPrimary, marginTop: spacing.xs },
              ]}>
              {task.title}
            </Text>
            <Text
              style={[
                typography.caption,
                { color: colors.textSecondary, marginTop: spacing.xs },
              ]}>
              {task.assignee?.username
                ? `Assigned to @${task.assignee.username}`
                : 'Unassigned'}
            </Text>
            {task.description ? (
              <Text
                style={[
                  typography.body,
                  { color: colors.textPrimary, marginTop: spacing.md },
                ]}>
                {task.description}
              </Text>
            ) : null}
          </View>

          {feedback ? (
            <View
              testID="task-action-feedback"
              style={[
                styles.feedbackBox,
                {
                  borderRadius: radii.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                  backgroundColor: colors.surfaceElevated,
                  borderColor:
                    feedback.type === 'error' ? colors.danger : colors.success,
                },
              ]}>
              <Text
                style={[
                  typography.bodyMedium,
                  {
                    color:
                      feedback.type === 'error'
                        ? colors.danger
                        : colors.success,
                  },
                ]}>
                {feedback.message}
              </Text>
            </View>
          ) : null}

          {isOrganizer ? (
            <View
              testID="task-assign-controls"
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.lg,
                  padding: spacing.lg,
                  marginBottom: spacing.md,
                },
              ]}>
              <Text
                style={[
                  typography.h3,
                  { color: colors.textPrimary, marginBottom: spacing.sm },
                ]}>
                Assign Task
              </Text>
              <View style={styles.actionsRow}>
                {residents.map(resident => (
                  <AppButton
                    key={resident.user_id}
                    testID={`task-assign-resident-${resident.user_id}`}
                    title={`@${resident.username}`}
                    size="sm"
                    variant={
                      task.assigned_to_id === resident.user_id
                        ? 'primary'
                        : 'outline'
                    }
                    loading={actionBusy}
                    onPress={() => handleAssign(resident.user_id)}
                    style={{ marginRight: spacing.sm, marginBottom: spacing.sm }}
                  />
                ))}
                {task.assigned_to_id ? (
                  <AppButton
                    testID="task-unassign-btn"
                    title="Unassign"
                    size="sm"
                    variant="ghost"
                    loading={actionBusy}
                    onPress={() => handleAssign(null)}
                    style={{ marginBottom: spacing.sm }}
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          {canUpdateStatus ? (
            <View
              testID="task-status-controls"
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.lg,
                  padding: spacing.lg,
                },
              ]}>
              <Text
                style={[
                  typography.h3,
                  { color: colors.textPrimary, marginBottom: spacing.sm },
                ]}>
                Update Status
              </Text>
              <View style={styles.actionsRow}>
                {TASK_STATUS_OPTIONS.map(opt => (
                  <AppButton
                    key={opt.status}
                    testID={`task-status-btn-${opt.status}`}
                    title={opt.label}
                    size="sm"
                    variant={
                      task.status === opt.status ? 'secondary' : 'primary'
                    }
                    loading={actionBusy}
                    onPress={() => handleStatusChange(opt.status)}
                    style={{ marginRight: spacing.sm, marginBottom: spacing.sm }}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  card: {
    borderWidth: 1,
  },
  feedbackBox: {
    borderWidth: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
});
