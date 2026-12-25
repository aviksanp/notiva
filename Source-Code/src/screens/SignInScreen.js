/**
 * Sign-in screen with client-side validation and feedback.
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
import { validateSignInForm } from '../utils/validation';

export function SignInScreen({ onNavigateToRegister, onSignIn }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) {
      return;
    }
    const result = validateSignInForm({ email, password });
    setErrors(result.errors);
    if (!result.isValid) {
      setFeedback({
        type: 'error',
        message: 'Please fix the highlighted fields to sign in.',
      });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setFeedback(null);
    try {
      if (onSignIn) {
        await onSignIn({ email: email.trim().toLowerCase(), password });
      }
      setFeedback({
        type: 'success',
        message: 'Signed in successfully.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to sign in. Please try again.',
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
            Sign in
          </Text>
          <Text
            style={[
              typography.body,
              { color: colors.textSecondary, marginTop: spacing.xs },
            ]}>
            Access your communities and shared notes.
          </Text>
        </View>

        {feedback ? (
          <View
            testID="signin-feedback"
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
          testID="signin-email"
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
          testID="signin-password"
          label="Password"
          value={password}
          onChangeText={text => {
            setPassword(text);
            if (errors.password) {
              setErrors(prev => ({ ...prev, password: null }));
            }
          }}
          placeholder="Enter your password"
          secureTextEntry
          autoCapitalize="none"
          error={errors.password}
          style={{ marginBottom: spacing.lg }}
        />

        <AppButton
          testID="signin-submit"
          title="Sign In"
          onPress={handleSubmit}
          loading={submitting}
          fullWidth
          style={{ marginBottom: spacing.md }}
        />

        <AppButton
          testID="go-to-register-btn"
          title="Create an account"
          variant="ghost"
          onPress={onNavigateToRegister}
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
