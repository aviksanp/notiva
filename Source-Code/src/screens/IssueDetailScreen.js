/**
 * Issue detail screen with status history and permitted status update controls.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fetchIssueDetail, updateIssueStatus } from '../api';
import { AppButton, AppTextInput, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

const STAFF_TRANSITIONS = [
  { status: 'in_progress', label: 'In Progress' },
  { status: 'resolved', label: 'Resolve' },
  { status: 'closed', label: 'Close' },
];

export function IssueDetailScreen({
  communityId,
  issueId,
  membership,
  user,
  onBack,
}) {
  const { colors, radii, spacing, typography } = useTheme();
  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [note, setNote] = useState('');
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchIssueDetail(communityId, issueId);
      setIssue(data);
    } catch (err) {
      setError(err?.message || 'Unable to load issue details.');
    } finally {
      setLoading(false);
    }
  }, [communityId, issueId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStatusUpdate = async nextStatus => {
    if (updating) {
      return;
    }
    setUpdating(true);
    setFeedback(null);
    try {
      const updated = await updateIssueStatus(communityId, issueId, {
        status: nextStatus,
        note: note.trim() || null,
      });
      setIssue(updated);
      setNote('');
      setFeedback({
        type: 'success',
        message: `Status updated to ${nextStatus}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to update issue status.',
      });
    } finally {
      setUpdating(false);
    }
  };

  const isStaffOrAssignee =
    membership?.role === 'owner' ||
    membership?.role === 'admin' ||
    (issue && user && issue.assigned_to_id === user.id);

  const isReporter = Boolean(issue && user && issue.reporter_id === user.id);

  return (
    <View testID="module-issues">
      <AppButton
        testID="issue-detail-back-btn"
        title="Back to Issues"
        variant="ghost"
        size="sm"
        onPress={onBack}
        style={styles.backBtn}
      />

      {loading ? (
        <LoadingIndicator
          size="small"
          message="Loading issue details..."
          testID="issue-detail-loading"
        />
      ) : error ? (
        <View
          testID="issue-detail-error"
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
            testID="issue-detail-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadDetail}
          />
        </View>
      ) : issue ? (
        <View testID="issue-detail-view">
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
              {issue.status ? issue.status.toUpperCase() : 'OPEN'} •{' '}
              {issue.priority ? issue.priority.toUpperCase() : 'MEDIUM'}
            </Text>
            <Text
              style={[
                typography.h1,
                { color: colors.textPrimary, marginTop: spacing.xs },
              ]}>
              {issue.title}
            </Text>
            <Text
              style={[
                typography.caption,
                { color: colors.textMuted, marginTop: spacing.xs },
              ]}>
              Reported{' '}
              {issue.created_at ? String(issue.created_at).slice(0, 10) : ''}
              {issue.assignee?.username
                ? ` • Assigned to @${issue.assignee.username}`
                : ''}
            </Text>
            <Text
              style={[
                typography.body,
                { color: colors.textPrimary, marginTop: spacing.md },
              ]}>
              {issue.description}
            </Text>
          </View>

          {isStaffOrAssignee || (isReporter && issue.status !== 'closed') ? (
            <View
              testID="issue-status-controls"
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
                Update Status
              </Text>

              {feedback ? (
                <View
                  testID="issue-status-feedback"
                  style={[
                    styles.feedbackBox,
                    {
                      borderRadius: radii.md,
                      padding: spacing.md,
                      marginBottom: spacing.md,
                      backgroundColor: colors.surfaceElevated,
                      borderColor:
                        feedback.type === 'error'
                          ? colors.danger
                          : colors.success,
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

              <AppTextInput
                testID="issue-status-note-input"
                label="Status Note (optional)"
                value={note}
                onChangeText={setNote}
                placeholder="Add an update note"
                style={{ marginBottom: spacing.md }}
              />

              <View style={styles.actionsRow}>
                {isStaffOrAssignee ? (
                  STAFF_TRANSITIONS.map(action => (
                    <AppButton
                      key={action.status}
                      testID={`issue-status-btn-${action.status}`}
                      title={action.label}
                      size="sm"
                      variant={
                        issue.status === action.status ? 'secondary' : 'primary'
                      }
                      loading={updating}
                      onPress={() => handleStatusUpdate(action.status)}
                      style={{ marginRight: spacing.sm }}
                    />
                  ))
                ) : (
                  <AppButton
                    testID="issue-status-btn-closed"
                    title="Close Issue"
                    size="sm"
                    variant="outline"
                    loading={updating}
                    onPress={() => handleStatusUpdate('closed')}
                  />
                )}
              </View>
            </View>
          ) : null}

          <View
            testID="issue-history-list"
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
              Status History
            </Text>
            {(issue.status_history || []).map(entry => (
              <View
                key={entry.id}
                testID={`issue-history-item-${entry.id}`}
                style={{ marginBottom: spacing.sm }}>
                <Text
                  style={[typography.bodyMedium, { color: colors.textPrimary }]}>
                  {entry.from_status
                    ? `${entry.from_status} → ${entry.to_status}`
                    : entry.to_status}
                </Text>
                {entry.note ? (
                  <Text
                    style={[
                      typography.caption,
                      { color: colors.textSecondary },
                    ]}>
                    {entry.note}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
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
