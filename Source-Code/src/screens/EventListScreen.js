/**
 * Community-scoped event list screen connected to the events API.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fetchCommunityEvents } from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function EventListScreen({ communityId, onSelectEvent }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCommunityEvents(communityId);
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  if (loading) {
    return (
      <View testID="module-events">
        <LoadingIndicator
          size="small"
          message="Loading events..."
          testID="events-loading"
        />
      </View>
    );
  }

  if (error) {
    return (
      <View
        testID="module-events"
        style={[
          styles.stateCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
          },
        ]}>
        <View testID="events-error">
          <Text
            style={[
              typography.body,
              { color: colors.danger, marginBottom: spacing.md },
            ]}>
            {error}
          </Text>
          <AppButton
            testID="events-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadEvents}
          />
        </View>
      </View>
    );
  }

  if (events.length === 0) {
    return (
      <View
        testID="module-events"
        style={[
          styles.stateCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
          },
        ]}>
        <View testID="events-empty">
          <Text style={[typography.h3, { color: colors.textPrimary }]}>
            No upcoming events
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textMuted, marginTop: spacing.xs },
            ]}>
            Community events will appear here once scheduled.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View testID="module-events">
      {events.map(item => (
        <Pressable
          key={item.id}
          testID={`event-card-${item.id}`}
          accessibilityRole="button"
          onPress={() => onSelectEvent(item)}
          style={({ pressed }) => [
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
              padding: spacing.lg,
              marginBottom: spacing.md,
              opacity: pressed ? 0.85 : 1,
            },
          ]}>
          <View style={styles.cardHeader}>
            <Text style={[typography.h3, { color: colors.textPrimary }]}>
              {item.title}
            </Text>
            {item.is_cancelled ? (
              <Text style={[typography.label, { color: colors.danger }]}>
                CANCELLED
              </Text>
            ) : item.registration_status ? (
              <Text style={[typography.label, { color: colors.primary }]}>
                {item.registration_status.toUpperCase()}
              </Text>
            ) : null}
          </View>
          {item.location ? (
            <Text
              style={[
                typography.caption,
                { color: colors.textSecondary, marginTop: spacing.xs },
              ]}>
              {item.location}
            </Text>
          ) : null}
          <Text
            style={[
              typography.caption,
              { color: colors.textMuted, marginTop: spacing.xs },
            ]}>
            {item.registered_count || 0} registered
            {item.capacity ? ` / ${item.capacity} capacity` : ''}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stateCard: {
    borderWidth: 1,
  },
  card: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
