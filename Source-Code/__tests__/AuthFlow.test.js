/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AuthNavigator } from '../src/navigation/AuthNavigator';

test('navigates between SignIn and Register screens', async () => {
  let tree;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<AuthNavigator />);
  });

  // Starts on SignInScreen
  expect(tree.root.findByProps({ testID: 'signin-submit' })).toBeDefined();

  // Navigate to RegisterScreen
  const goToRegister = tree.root.findByProps({ testID: 'go-to-register-btn' });
  await ReactTestRenderer.act(() => {
    goToRegister.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'register-submit' })).toBeDefined();

  // Navigate back to SignInScreen
  const goToSignIn = tree.root.findByProps({ testID: 'go-to-signin-btn' });
  await ReactTestRenderer.act(() => {
    goToSignIn.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'signin-submit' })).toBeDefined();
});

test('SignInScreen validates inputs and submits valid credentials', async () => {
  const onSignIn = jest.fn().mockResolvedValue(undefined);
  let tree;

  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<AuthNavigator onSignIn={onSignIn} />);
  });

  // Invalid submit shows validation feedback and does not call onSignIn
  const submit = tree.root.findByProps({ testID: 'signin-submit' });
  await ReactTestRenderer.act(async () => {
    await submit.props.onPress();
  });
  expect(onSignIn).not.toHaveBeenCalled();
  expect(tree.root.findByProps({ testID: 'signin-feedback' })).toBeDefined();

  // Valid input calls onSignIn
  const emailInput = tree.root.findByProps({ testID: 'signin-email' });
  const passwordInput = tree.root.findByProps({ testID: 'signin-password' });
  await ReactTestRenderer.act(() => {
    emailInput.props.onChangeText('Alice@Notiva.app');
    passwordInput.props.onChangeText('StrongPassword123!');
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'signin-submit' }).props.onPress();
  });

  expect(onSignIn).toHaveBeenCalledWith({
    email: 'alice@notiva.app',
    password: 'StrongPassword123!',
  });
});

test('RegisterScreen validates inputs and submits valid registration', async () => {
  const onRegister = jest.fn().mockResolvedValue(undefined);
  let tree;

  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <AuthNavigator initialRoute="register" onRegister={onRegister} />,
    );
  });

  // Mismatched passwords / empty fields rejected
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'register-submit' }).props.onPress();
  });
  expect(onRegister).not.toHaveBeenCalled();
  expect(tree.root.findByProps({ testID: 'register-feedback' })).toBeDefined();

  // Fill valid registration fields
  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'register-fullname' })
      .props.onChangeText('Alice Dev');
    tree.root
      .findByProps({ testID: 'register-username' })
      .props.onChangeText('alice_dev');
    tree.root
      .findByProps({ testID: 'register-email' })
      .props.onChangeText('alice@notiva.app');
    tree.root
      .findByProps({ testID: 'register-password' })
      .props.onChangeText('StrongPassword123!');
    tree.root
      .findByProps({ testID: 'register-confirm-password' })
      .props.onChangeText('StrongPassword123!');
  });

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'register-submit' }).props.onPress();
  });

  expect(onRegister).toHaveBeenCalledWith({
    email: 'alice@notiva.app',
    username: 'alice_dev',
    fullName: 'Alice Dev',
    password: 'StrongPassword123!',
  });
});
