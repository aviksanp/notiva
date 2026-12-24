/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  AppButton,
  AppTextInput,
  LoadingIndicator,
} from '../src/components';
import {
  darkColors,
  lightColors,
  radii,
  spacing,
  typography,
} from '../src/theme';

test('theme tokens export colors, spacing, radii, and typography', () => {
  expect(lightColors.primary).toBeDefined();
  expect(darkColors.primary).toBeDefined();
  expect(spacing.md).toBeGreaterThan(0);
  expect(radii.md).toBeGreaterThan(0);
  expect(typography.h1.fontSize).toBeGreaterThan(typography.body.fontSize);
});

test('AppButton renders title, handles press, and shows spinner when loading', async () => {
  const onPress = jest.fn();
  let tree;

  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <AppButton title="Sign In" onPress={onPress} testID="login-btn" />,
    );
  });

  const button = tree.root.findByProps({ testID: 'login-btn' });
  await ReactTestRenderer.act(() => {
    button.props.onPress();
  });
  expect(onPress).toHaveBeenCalledTimes(1);

  await ReactTestRenderer.act(() => {
    tree.update(
      <AppButton
        title="Sign In"
        onPress={onPress}
        loading
        testID="login-btn"
      />,
    );
  });
  const spinner = tree.root.findByProps({ testID: 'login-btn-spinner' });
  expect(spinner).toBeDefined();
});

test('AppTextInput renders label and error message', async () => {
  let tree;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <AppTextInput
        label="Email"
        value=""
        onChangeText={() => {}}
        placeholder="you@notiva.app"
        error="Email is required"
        testID="email-input"
      />,
    );
  });

  const texts = tree.root.findAllByType('Text').map(node => node.props.children);
  expect(texts).toContain('Email');
  expect(texts).toContain('Email is required');
});

test('LoadingIndicator renders optional status message', async () => {
  let tree;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <LoadingIndicator message="Loading Notiva..." testID="loader" />,
    );
  });

  const loader = tree.root.findByProps({ testID: 'loader' });
  expect(loader).toBeDefined();
  const texts = tree.root.findAllByType('Text').map(node => node.props.children);
  expect(texts).toContain('Loading Notiva...');
});
