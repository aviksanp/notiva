/**
 * Community selection screen for signed-in users.
 *
 * @format
 */

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function CommunitySelectScreen({
  user,
  memberships,
  loading,
  error,
  onRetry,
  onSelectMembership,
  onOpenInbox,
  onSignOut,
}) {
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <ScrollView
      testID="authenticated-home"
      contentContainerStyle={[
        styles.container,
        { backgroundColor: colors.background, padding: spacing.xl },
      ]}>
      <View style={styles.header}>
        <Text
          style={[
            typography.label,
            styles.brand,
            { color: colors.primary, marginBottom: spacing.xs },
          ]}>
          NOTIVA
        </Text>
        <Text style={[typography.h1, { color: colors.textPrimary }]}>
          Select a Community
        </Text>
        <Text
          style={[
            typography.body,
            { color: colors.textSecondary, marginTop: spacing.xs },
          ]}>
          Signed in as {user.full_name || user.username} ({user.email})
        </Text>
      </View>

      <View
        style={[
          styles.section,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
            marginBottom: spacing.xl,
          },
        ]}>
        {loading ? (
          <LoadingIndicator
            size="small"
            message="Loading your communities..."
            testID="memberships-loading"
          />
        ) : error ? (
          <View>
            <Text
              style={[
                typography.body,
                { color: colors.danger, marginBottom: spacing.md },
              ]}>
              {error}
            </Text>
            <AppButton
              testID="retry-memberships-btn"
              title="Retry"
              variant="secondary"
              onPress={onRetry}
            />
          </View>
        ) : memberships.length === 0 ? (
          <Text style={[typography.body, { color: colors.textMuted }]}>
            No authorized communities found for your account.
          </Text>
        ) : (
          memberships.map(item => (
            <Pressable
              key={item.id}
              testID={`select-community-${item.community_id}`}
              accessibilityRole="button"
              onPress={() => onSelectMembership(item)}
              style={({ pressed }) => [
                styles.communityCard,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  borderRadius: radii.md,
                  padding: spacing.md,
                  marginBottom: spacing.sm,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <View style={styles.cardHeader}>
                <Text
                  style={[typography.h3, { color: colors.textPrimary }]}>
                  {item.community?.name || `Community #${item.community_id}`}
                </Text>
                <Text
                  style={[
                    typography.label,
                    styles.roleLabel,
                    { color: colors.primary },
                  ]}>
                  {item.role}
                </Text>
              </View>
              {item.community?.description ? (
                <Text
                  style={[
                    typography.caption,
                    { color: colors.textSecondary, marginTop: spacing.xs },
                  ]}>
                  {item.community.description}
                </Text>
              ) : null}
            </Pressable>
          ))
        )}
      </View>

      {onOpenInbox ? (
        <AppButton
          testID="open-inbox-btn"
          title="Notification Inbox"
          variant="secondary"
          onPress={onOpenInbox}
          fullWidth
          style={{ marginBottom: spacing.md }}
        />
      ) : null}

      <AppButton
        testID="signout-btn"
        title="Sign Out"
        variant="outline"
        onPress={onSignOut}
        fullWidth
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  header: {
    marginBottom: 24,
  },
  brand: {
    letterSpacing: 2,
  },
  section: {
    borderWidth: 1,
  },
  communityCard: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roleLabel: {
    textTransform: 'uppercase',
  },
});
