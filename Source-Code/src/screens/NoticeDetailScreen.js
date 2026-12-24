/**
 * Community-scoped notice detail screen connected to the announcement detail API.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fetchAnnouncementDetail } from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function NoticeDetailScreen({ communityId, noticeId, onBack }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAnnouncementDetail(communityId, noticeId);
      setNotice(data);
    } catch (err) {
      setError(err?.message || 'Unable to load notice details.');
    } finally {
      setLoading(false);
    }
  }, [communityId, noticeId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  return (
    <View testID="module-notes">
      <AppButton
        testID="notice-detail-back-btn"
        title="Back to Notices"
        variant="ghost"
        size="sm"
        onPress={onBack}
        style={styles.backBtn}
      />

      {loading ? (
        <LoadingIndicator
          size="small"
          message="Loading notice details..."
          testID="notice-detail-loading"
        />
      ) : error ? (
        <View
          testID="notice-detail-error"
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
            testID="notice-detail-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadDetail}
          />
        </View>
      ) : notice ? (
        <View
          testID="notice-detail-view"
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
              padding: spacing.lg,
            },
          ]}>
          <View style={styles.metaRow}>
            {notice.is_pinned ? (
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
              {notice.status ? notice.status.toUpperCase() : 'NOTICE'}
            </Text>
          </View>
          <Text
            style={[
              typography.h1,
              { color: colors.textPrimary, marginTop: spacing.xs },
            ]}>
            {notice.title}
          </Text>
          <Text
            style={[
              typography.caption,
              { color: colors.textSecondary, marginTop: spacing.xs },
            ]}>
            {notice.author?.full_name || notice.author?.username || 'Admin'}
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textPrimary, marginTop: spacing.lg },
            ]}>
            {notice.body}
          </Text>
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pinnedLabel: {
    fontWeight: '700',
    letterSpacing: 1,
  },
});
