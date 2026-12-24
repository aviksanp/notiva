/**
 * Community-scoped resident directory screen with search and privacy-filtered fields.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fetchCommunityResidents } from '../api';
import { AppButton, AppTextInput, LoadingIndicator } from '../components';
import { useTheme } from '../theme';

export function DirectoryScreen({ communityId, onSelectResident }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [query, setQuery] = useState('');
  const [residents, setResidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadResidents = useCallback(
    async (searchTerm = '') => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchCommunityResidents(communityId, {
          q: searchTerm,
        });
        setResidents(Array.isArray(data?.items) ? data.items : []);
      } catch (err) {
        setError(err?.message || 'Unable to load resident directory.');
      } finally {
        setLoading(false);
      }
    },
    [communityId],
  );

  useEffect(() => {
    loadResidents('');
  }, [loadResidents]);

  return (
    <View testID="module-members">
      <View style={[styles.searchRow, { marginBottom: spacing.md }]}>
        <AppTextInput
          testID="directory-search-input"
          value={query}
          onChangeText={setQuery}
          placeholder="Search residents by name or username"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.searchInput}
        />
        <AppButton
          testID="directory-search-btn"
          title="Search"
          size="md"
          onPress={() => loadResidents(query)}
          style={{ marginLeft: spacing.sm }}
        />
      </View>

      {loading ? (
        <LoadingIndicator
          size="small"
          message="Loading residents..."
          testID="directory-loading"
        />
      ) : error ? (
        <View
          testID="directory-error"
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
            testID="directory-retry-btn"
            title="Retry"
            variant="secondary"
            onPress={() => loadResidents(query)}
          />
        </View>
      ) : residents.length === 0 ? (
        <View
          testID="directory-empty"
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
            No residents found
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textMuted, marginTop: spacing.xs },
            ]}>
            Try a different name or username.
          </Text>
        </View>
      ) : (
        residents.map(item => (
          <Pressable
            key={item.user_id}
            testID={`resident-card-${item.user_id}`}
            accessibilityRole="button"
            onPress={() => onSelectResident(item)}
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
                {item.full_name || item.username}
              </Text>
              <Text style={[typography.label, { color: colors.primary }]}>
                {item.role ? item.role.toUpperCase() : 'MEMBER'}
              </Text>
            </View>
            <Text
              style={[
                typography.caption,
                { color: colors.textSecondary, marginTop: spacing.xs },
              ]}>
              @{item.username}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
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
