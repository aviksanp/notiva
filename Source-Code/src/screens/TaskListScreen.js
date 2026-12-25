/**
 * Community-scoped task list screen.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fetchCommunityTasks } from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function TaskListScreen({ communityId, onSelectTask }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCommunityTasks(communityId);
      setTasks(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  if (loading) {
    return (
      <View testID="module-tasks">
        <LoadingIndicator
          size="small"
          message="Loading tasks..."
          testID="tasks-loading"
        />
      </View>
    );
  }

  if (error) {
    return (
      <View
        testID="module-tasks"
        style={[
          styles.stateCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
          },
        ]}>
        <View testID="tasks-error">
          <Text
            style={[
              typography.body,
              { color: colors.danger, marginBottom: spacing.md },
            ]}>
            {error}
          </Text>
          <AppButton
            testID="tasks-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadTasks}
          />
        </View>
      </View>
    );
  }

  if (tasks.length === 0) {
    return (
      <View
        testID="module-tasks"
        style={[
          styles.stateCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
          },
        ]}>
        <View testID="tasks-empty">
          <Text style={[typography.h3, { color: colors.textPrimary }]}>
            No tasks available
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textMuted, marginTop: spacing.xs },
            ]}>
            Tasks assigned to you or managed by organizers will appear here.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View testID="module-tasks">
      {tasks.map(item => (
        <Pressable
          key={item.id}
          testID={`task-card-${item.id}`}
          accessibilityRole="button"
          onPress={() => onSelectTask(item)}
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
            <Text style={[typography.label, { color: colors.primary }]}>
              {item.status ? item.status.toUpperCase() : 'TODO'}
            </Text>
          </View>
          <Text
            style={[
              typography.caption,
              { color: colors.textSecondary, marginTop: spacing.xs },
            ]}>
            Priority: {item.priority}
            {item.assignee?.username
              ? ` • Assigned to @${item.assignee.username}`
              : ' • Unassigned'}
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
