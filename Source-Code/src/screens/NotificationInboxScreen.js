/**
 * In-app notification inbox with read-state updates and tap routing.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function NotificationInboxScreen({
  onBack,
  onOpenNotification,
  routingError,
}) {
  const { colors, radii, spacing, typography } = useTheme();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyAll, setBusyAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNotifications();
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    if (busyAll) {
      return;
    }
    setBusyAll(true);
    try {
      await markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (err) {
      setError(err?.message || 'Unable to mark notifications as read.');
    } finally {
      setBusyAll(false);
    }
  };

  const handleTap = async item => {
    if (!item.is_read) {
      try {
        const updated = await markNotificationRead(item.id);
        setNotifications(prev =>
          prev.map(n => (n.id === item.id ? updated : n)),
        );
      } catch {
        // Still attempt navigation even if mark-read fails transiently
      }
    }
    if (onOpenNotification) {
      onOpenNotification(item);
    }
  };

  const hasUnread = notifications.some(n => !n.is_read);

  return (
    <ScrollView
      testID="notification-inbox"
      contentContainerStyle={[
        styles.container,
        { backgroundColor: colors.background, padding: spacing.xl },
      ]}>
      <View style={[styles.topRow, { marginBottom: spacing.lg }]}>
        <AppButton
          testID="inbox-back-btn"
          title="Back"
          variant="ghost"
          size="sm"
          onPress={onBack}
        />
        {hasUnread ? (
          <AppButton
            testID="notifications-read-all-btn"
            title="Mark All Read"
            variant="outline"
            size="sm"
            loading={busyAll}
            onPress={handleMarkAllRead}
          />
        ) : null}
      </View>

      <Text
        style={[
          typography.h1,
          { color: colors.textPrimary, marginBottom: spacing.md },
        ]}>
        Notifications
      </Text>

      {routingError ? (
        <View
          testID="inbox-routing-error"
          style={[
            styles.stateCard,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.danger,
              borderRadius: radii.md,
              padding: spacing.md,
              marginBottom: spacing.md,
            },
          ]}>
          <Text style={[typography.bodyMedium, { color: colors.danger }]}>
            {routingError}
          </Text>
        </View>
      ) : null}

      {loading ? (
        <LoadingIndicator
          size="small"
          message="Loading notifications..."
          testID="notifications-loading"
        />
      ) : error ? (
        <View
          testID="notifications-error"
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
            testID="notifications-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={loadNotifications}
          />
        </View>
      ) : notifications.length === 0 ? (
        <View
          testID="notifications-empty"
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
            You are all caught up
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textMuted, marginTop: spacing.xs },
            ]}>
            New community updates will appear here.
          </Text>
        </View>
      ) : (
        notifications.map(item => (
          <Pressable
            key={item.id}
            testID={`notification-card-${item.id}`}
            accessibilityRole="button"
            onPress={() => handleTap(item)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: item.is_read
                  ? colors.surface
                  : colors.surfaceElevated,
                borderColor: item.is_read ? colors.border : colors.primary,
                borderRadius: radii.lg,
                padding: spacing.lg,
                marginBottom: spacing.md,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <View style={styles.cardHeader}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {item.type ? item.type.toUpperCase() : 'GENERAL'}
              </Text>
              {!item.is_read ? (
                <Text
                  testID={`notification-unread-${item.id}`}
                  style={[typography.label, { color: colors.primary }]}>
                  UNREAD
                </Text>
              ) : null}
            </View>
            <Text
              style={[
                typography.h3,
                { color: colors.textPrimary, marginTop: spacing.xs },
              ]}>
              {item.title}
            </Text>
            <Text
              style={[
                typography.body,
                { color: colors.textSecondary, marginTop: spacing.xs },
              ]}>
              {item.body}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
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
