/**
 * Privacy-filtered resident profile screen displaying only directory-permitted fields.
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../components';
import { useTheme } from '../theme';

export function ResidentProfileScreen({ resident, onBack }) {
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <View testID="module-members">
      <AppButton
        testID="resident-back-btn"
        title="Back to Directory"
        variant="ghost"
        size="sm"
        onPress={onBack}
        style={styles.backBtn}
      />

      <View
        testID="resident-profile-view"
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
          },
        ]}>
        <Text style={[typography.label, { color: colors.primary }]}>
          {resident.role ? resident.role.toUpperCase() : 'MEMBER'}
        </Text>
        <Text
          style={[
            typography.h1,
            { color: colors.textPrimary, marginTop: spacing.xs },
          ]}>
          {resident.full_name || resident.username}
        </Text>
        <Text
          style={[
            typography.body,
            { color: colors.textSecondary, marginTop: spacing.xs },
          ]}>
          @{resident.username}
        </Text>
        {resident.joined_at ? (
          <Text
            style={[
              typography.caption,
              { color: colors.textMuted, marginTop: spacing.md },
            ]}>
            Member since {String(resident.joined_at).slice(0, 10)}
          </Text>
        ) : null}
      </View>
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
});
