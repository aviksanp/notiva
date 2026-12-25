/**
 * Issue reporting screen for community residents.
 *
 * @format
 */

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { reportIssue } from '../api';
import { AppButton, AppTextInput } from '../components';
import { useTheme } from '../theme';

const PRIORITIES = ['low', 'medium', 'high'];

export function ReportIssueScreen({ communityId, onBack, onCreated }) {
  const { colors, radii, spacing, typography } = useTheme();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) {
      return;
    }
    const nextErrors = {};
    if (!title.trim()) {
      nextErrors.title = 'Title is required.';
    }
    if (!description.trim()) {
      nextErrors.description = 'Description is required.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFeedback({
        type: 'error',
        message: 'Please fill in the required fields.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await reportIssue(communityId, {
        title: title.trim(),
        description: description.trim(),
        category: category.trim() || null,
        priority,
      });
      if (onCreated) {
        onCreated(created);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to submit issue.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View testID="module-issues">
      <AppButton
        testID="report-issue-back-btn"
        title="Back to Issues"
        variant="ghost"
        size="sm"
        onPress={onBack}
        style={styles.backBtn}
      />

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
          Report an Issue
        </Text>

        {feedback ? (
          <View
            testID="report-issue-feedback"
            style={[
              styles.feedbackBox,
              {
                borderRadius: radii.md,
                padding: spacing.md,
                marginBottom: spacing.md,
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.danger,
              },
            ]}>
            <Text style={[typography.bodyMedium, { color: colors.danger }]}>
              {feedback.message}
            </Text>
          </View>
        ) : null}

        <AppTextInput
          testID="issue-title-input"
          label="Title"
          value={title}
          onChangeText={text => {
            setTitle(text);
            if (errors.title) {
              setErrors(prev => ({ ...prev, title: null }));
            }
          }}
          placeholder="Short summary of the issue"
          error={errors.title}
          style={{ marginBottom: spacing.md }}
        />

        <AppTextInput
          testID="issue-category-input"
          label="Category (optional)"
          value={category}
          onChangeText={setCategory}
          placeholder="Maintenance, Security, Plumbing..."
          style={{ marginBottom: spacing.md }}
        />

        <Text
          style={[
            typography.label,
            { color: colors.textPrimary, marginBottom: spacing.xs },
          ]}>
          Priority
        </Text>
        <View style={[styles.priorityRow, { marginBottom: spacing.md }]}>
          {PRIORITIES.map(level => (
            <AppButton
              key={level}
              testID={`priority-${level}`}
              title={level.toUpperCase()}
              size="sm"
              variant={priority === level ? 'primary' : 'outline'}
              onPress={() => setPriority(level)}
              style={{ marginRight: spacing.sm }}
            />
          ))}
        </View>

        <AppTextInput
          testID="issue-description-input"
          label="Description"
          value={description}
          onChangeText={text => {
            setDescription(text);
            if (errors.description) {
              setErrors(prev => ({ ...prev, description: null }));
            }
          }}
          placeholder="Describe the issue and location"
          multiline
          error={errors.description}
          style={{ marginBottom: spacing.lg }}
        />

        <AppButton
          testID="issue-submit-btn"
          title="Submit Issue"
          onPress={handleSubmit}
          loading={submitting}
          fullWidth
        />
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
  priorityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
