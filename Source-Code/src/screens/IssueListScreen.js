/**
 * Community-scoped issue list screen for residents and staff.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fetchCommunityIssues } from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function IssueListScreen({
  communityId,
  onSelectIssue,
  onOpenReport,
}) {
  const { colors, radii, spacing, typography } = useTheme();
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCommunityIssues(communityId);
      setIssues(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load issues.');
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  return (
    <View testID="module-issues">
      <AppButton
        testID="report-issue-btn"
        title="Report Issue"
        onPress={onOpenReport}
        fullWidth
        style={{ marginBottom: spacing.md }}
      />

      {loading ? (
        <LoadingIndicator
          size="small"
          message="Loading issues..."
          testID="issues-loading"
        />
      ) : error ? (
        <View
          testID="issues-error"
          style={[
            styles.stateCard,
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
            testID="issues-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadIssues}
          />
        </View>
      ) : issues.length === 0 ? (
        <View
          testID="issues-empty"
          style={[
            styles.stateCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
              padding: spacing.lg,
            },
          ]}>
          <Text style={[typography.h3, { color: colors.textPrimary }]}>
            No issues reported
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textMuted, marginTop: spacing.xs },
            ]}>
            Report a maintenance or community issue to track its progress.
          </Text>
        </View>
      ) : (
        issues.map(item => (
          <Pressable
            key={item.id}
            testID={`issue-card-${item.id}`}
            accessibilityRole="button"
            onPress={() => onSelectIssue(item)}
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
                {item.status ? item.status.toUpperCase() : 'OPEN'}
              </Text>
            </View>
            <Text
              style={[
                typography.caption,
                { color: colors.textSecondary, marginTop: spacing.xs },
              ]}>
              Priority: {item.priority}
              {item.category ? ` • ${item.category}` : ''}
              {item.created_at
                ? ` • ${String(item.created_at).slice(0, 10)}`
                : ''}
            </Text>
          </Pressable>
        ))
      )}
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
