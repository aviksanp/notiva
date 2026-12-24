/**
 * Community-scoped notice feed connected to the announcements list API.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fetchCommunityAnnouncements } from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function NoticeFeedScreen({ communityId, onSelectNotice }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCommunityAnnouncements(communityId);
      setNotices(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load notices.');
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  if (loading) {
    return (
      <View testID="module-notes">
        <LoadingIndicator
          size="small"
          message="Loading notices..."
          testID="notices-loading"
        />
      </View>
    );
  }

  if (error) {
    return (
      <View
        testID="module-notes"
        style={[
          styles.stateCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
          },
        ]}>
        <View testID="notices-error">
          <Text
            style={[
              typography.body,
              { color: colors.danger, marginBottom: spacing.md },
            ]}>
            {error}
          </Text>
          <AppButton
            testID="notices-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadNotices}
          />
        </View>
      </View>
    );
  }

  if (notices.length === 0) {
    return (
      <View
        testID="module-notes"
        style={[
          styles.stateCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
          },
        ]}>
        <View testID="notices-empty">
          <Text style={[typography.h3, { color: colors.textPrimary }]}>
            No notices yet
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textMuted, marginTop: spacing.xs },
            ]}>
            Announcements posted in this community will appear here.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View testID="module-notes">
      {notices.map(item => (
        <Pressable
          key={item.id}
          testID={`notice-card-${item.id}`}
          accessibilityRole="button"
          onPress={() => onSelectNotice(item)}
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
            {item.is_pinned ? (
              <Text
                style={[
                  typography.caption,
                  styles.pinnedLabel,
                  { color: colors.primary, marginRight: spacing.sm },
                ]}>
                PINNED
              </Text>
            ) : null}
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {item.author?.username ? `By ${item.author.username}` : 'Notice'}
            </Text>
          </View>
          <Text
            style={[
              typography.h3,
              { color: colors.textPrimary, marginTop: spacing.xs },
            ]}>
            {item.title}
          </Text>
          <Text
            numberOfLines={2}
            style={[
              typography.body,
              { color: colors.textSecondary, marginTop: spacing.xs },
            ]}>
            {item.body}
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
    alignItems: 'center',
  },
  pinnedLabel: {
    fontWeight: '700',
    letterSpacing: 1,
  },
});
