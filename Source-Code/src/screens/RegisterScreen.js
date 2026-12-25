/**
 * Account registration screen with client-side validation and feedback.
 *
 * @format
 */

import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppButton, AppTextInput } from '../components';
import { useTheme } from '../theme';
import { validateRegisterForm } from '../utils/validation';

export function RegisterScreen({ onNavigateToSignIn, onRegister }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) {
      return;
    }
    const result = validateRegisterForm({
      email,
      username,
      password,
      confirmPassword,
    });
    setErrors(result.errors);
    if (!result.isValid) {
      setFeedback({
        type: 'error',
        message: 'Please correct the errors below before continuing.',
      });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setFeedback(null);
    try {
      if (onRegister) {
        await onRegister({
          email: email.trim().toLowerCase(),
          username: username.trim(),
          fullName: fullName.trim() || null,
          password,
        });
      }
      setFeedback({
        type: 'success',
        message: 'Account created! You can now sign in.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Registration failed. Please try again.',
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { padding: spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text
            style={[
              typography.label,
              styles.brandBadge,
              {
                color: colors.primary,
                marginBottom: spacing.sm,
              },
            ]}>
            NOTIVA
          </Text>
          <Text style={[typography.h1, { color: colors.textPrimary }]}>
            Create account
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textSecondary, marginTop: spacing.xs },
            ]}>
            Join Notiva to collaborate with your communities.
          </Text>
        </View>

        {feedback ? (
          <View
            testID="register-feedback"
            style={[
              styles.feedbackBox,
              {
                borderRadius: radii.md,
                padding: spacing.md,
                marginBottom: spacing.lg,
                backgroundColor: colors.surfaceElevated,
                borderColor:
                  feedback.type === 'error' ? colors.danger : colors.success,
              },
            ]}>
            <Text
              style={[
                typography.bodyMedium,
                {
                  color:
                    feedback.type === 'error' ? colors.danger : colors.success,
                },
              ]}>
              {feedback.message}
            </Text>
          </View>
        ) : null}

        <AppTextInput
          testID="register-fullname"
          label="Full Name (optional)"
          value={fullName}
          onChangeText={setFullName}
          placeholder="Alice Developer"
          style={{ marginBottom: spacing.md }}
        />

        <AppTextInput
          testID="register-username"
          label="Username"
          value={username}
          onChangeText={text => {
            setUsername(text);
            if (errors.username) {
              setErrors(prev => ({ ...prev, username: null }));
            }
          }}
          placeholder="alice_dev"
          autoCapitalize="none"
          autoCorrect={false}
          error={errors.username}
          style={{ marginBottom: spacing.md }}
        />

        <AppTextInput
          testID="register-email"
          label="Email"
          value={email}
          onChangeText={text => {
            setEmail(text);
            if (errors.email) {
              setErrors(prev => ({ ...prev, email: null }));
            }
          }}
          placeholder="you@notiva.app"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          error={errors.email}
          style={{ marginBottom: spacing.md }}
        />

        <AppTextInput
          testID="register-password"
          label="Password"
          value={password}
          onChangeText={text => {
            setPassword(text);
            if (errors.password) {
              setErrors(prev => ({ ...prev, password: null }));
            }
          }}
          placeholder="At least 8 characters"
          secureTextEntry
          autoCapitalize="none"
          error={errors.password}
          style={{ marginBottom: spacing.md }}
        />

        <AppTextInput
          testID="register-confirm-password"
          label="Confirm Password"
          value={confirmPassword}
          onChangeText={text => {
            setConfirmPassword(text);
            if (errors.confirmPassword) {
              setErrors(prev => ({ ...prev, confirmPassword: null }));
            }
          }}
          placeholder="Re-enter your password"
          secureTextEntry
          autoCapitalize="none"
          error={errors.confirmPassword}
          style={{ marginBottom: spacing.lg }}
        />

        <AppButton
          testID="register-submit"
          title="Create Account"
          onPress={handleSubmit}
          loading={submitting}
          fullWidth
          style={{ marginBottom: spacing.md }}
        />

        <AppButton
          testID="go-to-signin-btn"
          title="Already have an account? Sign in"
          variant="ghost"
          onPress={onNavigateToSignIn}
          disabled={submitting}
          fullWidth
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  header: {
    marginBottom: 24,
  },
  brandBadge: {
    letterSpacing: 2,
  },
  feedbackBox: {
    borderWidth: 1,
  },
});
