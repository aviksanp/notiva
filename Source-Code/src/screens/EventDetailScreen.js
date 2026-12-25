/**
 * Community-scoped event detail screen with register and cancel actions.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  cancelEventRegistration,
  fetchEventDetail,
  registerForEvent,
} from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function EventDetailScreen({ communityId, eventId, onBack }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEventDetail(communityId, eventId);
      setEvent(data);
    } catch (err) {
      setError(err?.message || 'Unable to load event details.');
    } finally {
      setLoading(false);
    }
  }, [communityId, eventId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleRegister = async () => {
    if (actionBusy) {
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      const reg = await registerForEvent(communityId, eventId);
      const updated = await fetchEventDetail(communityId, eventId);
      setEvent(updated);
      setFeedback({
        type: 'success',
        message:
          reg.status === 'waitlisted'
            ? 'Event is full — you have been added to the waitlist.'
            : 'You are registered for this event.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to register for this event.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelRegistration = async () => {
    if (actionBusy) {
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      await cancelEventRegistration(communityId, eventId);
      const updated = await fetchEventDetail(communityId, eventId);
      setEvent(updated);
      setFeedback({
        type: 'success',
        message: 'Your registration has been cancelled.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to cancel registration.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const isRegisteredOrWaitlisted =
    event?.registration_status === 'registered' ||
    event?.registration_status === 'waitlisted';

  return (
    <View testID="module-events">
      <AppButton
        testID="event-detail-back-btn"
        title="Back to Events"
        variant="ghost"
        size="sm"
        onPress={onBack}
        style={styles.backBtn}
      />

      {loading ? (
        <LoadingIndicator
          size="small"
          message="Loading event details..."
          testID="event-detail-loading"
        />
      ) : error ? (
        <View
          testID="event-detail-error"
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
            testID="event-detail-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadDetail}
          />
        </View>
      ) : event ? (
        <View
          testID="event-detail-view"
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
              padding: spacing.lg,
            },
          ]}>
          <Text style={[typography.h1, { color: colors.textPrimary }]}>
            {event.title}
          </Text>

          {event.location ? (
            <Text
              style={[
                typography.bodyMedium,
                { color: colors.textSecondary, marginTop: spacing.xs },
              ]}>
              Location: {event.location}
            </Text>
          ) : null}

          <Text
            style={[
              typography.caption,
              { color: colors.textMuted, marginTop: spacing.xs },
            ]}>
            {event.registered_count || 0} registered
            {event.capacity ? ` / ${event.capacity} capacity` : ''}
          </Text>

          {event.description ? (
            <Text
              style={[
                typography.body,
                { color: colors.textPrimary, marginTop: spacing.md },
              ]}>
              {event.description}
            </Text>
          ) : null}

          {feedback ? (
            <View
              testID="event-action-feedback"
              style={[
                styles.feedbackBox,
                {
                  borderRadius: radii.md,
                  padding: spacing.md,
                  marginTop: spacing.md,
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

          <View style={{ marginTop: spacing.lg }}>
            {event.is_cancelled ? (
              <Text style={[typography.bodyMedium, { color: colors.danger }]}>
                This event has been cancelled.
              </Text>
            ) : isRegisteredOrWaitlisted ? (
              <AppButton
                testID="event-cancel-reg-btn"
                title="Cancel Registration"
                variant="danger"
                loading={actionBusy}
                onPress={handleCancelRegistration}
                fullWidth
              />
            ) : (
              <AppButton
                testID="event-register-btn"
                title="Register for Event"
                variant="primary"
                loading={actionBusy}
                onPress={handleRegister}
                fullWidth
              />
            )}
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
});
