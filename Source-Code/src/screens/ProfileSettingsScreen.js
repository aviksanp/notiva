/**
 * Profile editing and notification preferences screen.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import {
  fetchNotificationPreferences,
  updateMyProfile,
  updateNotificationPreferences,
} from '../api';
import { AppButton, AppTextInput, LoadingIndicator } from '../components';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme';
import { validateUsername } from '../utils/validation';

const PREF_ITEMS = [
  { key: 'push_enabled', testID: 'pref-toggle-push', label: 'Push Notifications' },
  {
    key: 'announcements_enabled',
    testID: 'pref-toggle-announcements',
    label: 'Announcements',
  },
  { key: 'events_enabled', testID: 'pref-toggle-events', label: 'Events' },
  { key: 'issues_enabled', testID: 'pref-toggle-issues', label: 'Issues' },
  { key: 'tasks_enabled', testID: 'pref-toggle-tasks', label: 'Tasks' },
];

export function ProfileSettingsScreen({ user, onBack }) {
  const { colors, radii, spacing, typography } = useTheme();
  const auth = useAuth();

  const [username, setUsername] = useState(user?.username || '');
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [usernameError, setUsernameError] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState(null);

  const [prefs, setPrefs] = useState({
    push_enabled: true,
    announcements_enabled: true,
    events_enabled: true,
    issues_enabled: true,
    tasks_enabled: true,
  });
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [prefsLoadError, setPrefsLoadError] = useState(null);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsFeedback, setPrefsFeedback] = useState(null);

  const loadPrefs = useCallback(async () => {
    setLoadingPrefs(true);
    setPrefsLoadError(null);
    try {
      const data = await fetchNotificationPreferences();
      if (data) {
        setPrefs({
          push_enabled: Boolean(data.push_enabled),
          announcements_enabled: Boolean(data.announcements_enabled),
          events_enabled: Boolean(data.events_enabled),
          issues_enabled: Boolean(data.issues_enabled),
          tasks_enabled: Boolean(data.tasks_enabled),
        });
      }
    } catch (err) {
      setPrefsLoadError(
        err?.message || 'Unable to load notification preferences.',
      );
    } finally {
      setLoadingPrefs(false);
    }
  }, []);

  useEffect(() => {
    loadPrefs();
  }, [loadPrefs]);

  const handleSaveProfile = async () => {
    if (savingProfile) {
      return;
    }
    const errMsg = validateUsername(username);
    setUsernameError(errMsg);
    if (errMsg) {
      setProfileFeedback({
        type: 'error',
        message: 'Please fix the username before saving.',
      });
      return;
    }

    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      const payload = {
        username: username.trim(),
        fullName: fullName.trim() || null,
      };
      if (auth?.updateProfile) {
        await auth.updateProfile(payload);
      } else {
        await updateMyProfile(payload);
      }
      setProfileFeedback({
        type: 'success',
        message: 'Profile updated.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err?.message || 'Unable to update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePrefs = async () => {
    if (savingPrefs) {
      return;
    }
    setSavingPrefs(true);
    setPrefsFeedback(null);
    try {
      const saved = await updateNotificationPreferences(prefs);
      setPrefs({
        push_enabled: Boolean(saved.push_enabled),
        announcements_enabled: Boolean(saved.announcements_enabled),
        events_enabled: Boolean(saved.events_enabled),
        issues_enabled: Boolean(saved.issues_enabled),
        tasks_enabled: Boolean(saved.tasks_enabled),
      });
      setPrefsFeedback({
        type: 'success',
        message: 'Notification preferences saved.',
      });
    } catch (err) {
      setPrefsFeedback({
        type: 'error',
        message: err?.message || 'Unable to save preferences.',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <View testID="module-settings">
      {onBack ? (
        <AppButton
          testID="profile-settings-back-btn"
          title="Back"
          variant="ghost"
          size="sm"
          onPress={onBack}
          style={styles.backBtn}
        />
      ) : null}

      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
            padding: spacing.lg,
            marginBottom: spacing.md,
          },
        ]}>
        <Text
          style={[
            typography.h2,
            { color: colors.textPrimary, marginBottom: spacing.xs },
          ]}>
          Profile
        </Text>
        <Text
          style={[
            typography.caption,
            { color: colors.textMuted, marginBottom: spacing.md },
          ]}>
          Email: {user?.email}
        </Text>

        {profileFeedback ? (
          <View
            testID="profile-feedback"
            style={[
              styles.feedbackBox,
              {
                borderRadius: radii.md,
                padding: spacing.md,
                marginBottom: spacing.md,
                backgroundColor: colors.surfaceElevated,
                borderColor:
                  profileFeedback.type === 'error'
                    ? colors.danger
                    : colors.success,
              },
            ]}>
            <Text
              style={[
                typography.bodyMedium,
                {
                  color:
                    profileFeedback.type === 'error'
                      ? colors.danger
                      : colors.success,
                },
              ]}>
              {profileFeedback.message}
            </Text>
          </View>
        ) : null}

        <AppTextInput
          testID="profile-username-input"
          label="Username"
          value={username}
          onChangeText={text => {
            setUsername(text);
            if (usernameError) {
              setUsernameError(null);
            }
          }}
          autoCapitalize="none"
          error={usernameError}
          style={{ marginBottom: spacing.md }}
        />

        <AppTextInput
          testID="profile-fullname-input"
          label="Full Name"
          value={fullName}
          onChangeText={setFullName}
          placeholder="Your display name"
          style={{ marginBottom: spacing.md }}
        />

        <AppButton
          testID="profile-save-btn"
          title="Save Profile"
          loading={savingProfile}
          onPress={handleSaveProfile}
          fullWidth
        />
      </View>

      <View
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
            typography.h2,
            { color: colors.textPrimary, marginBottom: spacing.md },
          ]}>
          Notification Preferences
        </Text>

        {prefsFeedback ? (
          <View
            testID="prefs-feedback"
            style={[
              styles.feedbackBox,
              {
                borderRadius: radii.md,
                padding: spacing.md,
                marginBottom: spacing.md,
                backgroundColor: colors.surfaceElevated,
                borderColor:
                  prefsFeedback.type === 'error'
                    ? colors.danger
                    : colors.success,
              },
            ]}>
            <Text
              style={[
                typography.bodyMedium,
                {
                  color:
                    prefsFeedback.type === 'error'
                      ? colors.danger
                      : colors.success,
                },
              ]}>
              {prefsFeedback.message}
            </Text>
          </View>
        ) : null}

        {loadingPrefs ? (
          <LoadingIndicator
            size="small"
            message="Loading preferences..."
            testID="prefs-loading"
          />
        ) : prefsLoadError ? (
          <View testID="prefs-error">
            <Text
              style={[
                typography.body,
                { color: colors.danger, marginBottom: spacing.md },
              ]}>
              {prefsLoadError}
            </Text>
            <AppButton
              testID="prefs-retry-btn"
              title="Retry"
              variant="secondary"
              onPress={loadPrefs}
            />
          </View>
        ) : (
          <View>
            {PREF_ITEMS.map(item => (
              <View
                key={item.key}
                style={[styles.prefRow, { marginBottom: spacing.md }]}>
                <Text style={[typography.body, { color: colors.textPrimary }]}>
                  {item.label}
                </Text>
                <Switch
                  testID={item.testID}
                  disabled={savingPrefs}
                  value={prefs[item.key]}
                  onValueChange={val =>
                    setPrefs(prev => ({ ...prev, [item.key]: val }))
                  }
                />
              </View>
            ))}

            <AppButton
              testID="prefs-save-btn"
              title="Save Preferences"
              variant="secondary"
              loading={savingPrefs}
              onPress={handleSavePrefs}
              fullWidth
            />
          </View>
        )}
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
  feedbackBox: {
    borderWidth: 1,
  },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
