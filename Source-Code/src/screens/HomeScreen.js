/**
 * Authenticated home screen displaying user profile, memberships, and sign-out.
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchMyMemberships } from '../api';
import { AppButton, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function HomeScreen({ user, onSignOut }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [memberships, setMemberships] = useState([]);
  const [loadingMemberships, setLoadingMemberships] = useState(true);
  const [membershipError, setMembershipError] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadMemberships() {
      try {
        const data = await fetchMyMemberships();
        if (active) {
          setMemberships(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (active) {
          setMembershipError(
            err?.message || 'Unable to load community memberships.',
          );
        }
      } finally {
        if (active) {
          setLoadingMemberships(false);
        }
      }
    }

    loadMemberships();
    return () => {
      active = false;
    };
  }, []);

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
          Welcome, {user.full_name || user.username}
        </Text>
        <Text
          style={[
            typography.body,
            { color: colors.textSecondary, marginTop: spacing.xs },
          ]}>
          {user.email}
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
        <Text
          style={[
            typography.h3,
            { color: colors.textPrimary, marginBottom: spacing.md },
          ]}>
          Your Communities
        </Text>

        {loadingMemberships ? (
          <LoadingIndicator
            size="small"
            message="Loading communities..."
            testID="memberships-loading"
          />
        ) : membershipError ? (
          <Text style={[typography.body, { color: colors.danger }]}>
            {membershipError}
          </Text>
        ) : memberships.length === 0 ? (
          <Text style={[typography.body, { color: colors.textMuted }]}>
            You have not joined any communities yet.
          </Text>
        ) : (
          memberships.map(item => (
            <View
              key={item.id}
              testID={`membership-item-${item.id}`}
              style={[
                styles.membershipRow,
                {
                  borderColor: colors.border,
                  borderRadius: radii.md,
                  padding: spacing.md,
                  marginBottom: spacing.sm,
                },
              ]}>
              <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
                {item.community?.name || `Community #${item.community_id}`}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Role: {item.role}
              </Text>
            </View>
          ))
        )}
      </View>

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
  membershipRow: {
    borderWidth: 1,
  },
});
