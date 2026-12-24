/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import App from '../App';
import { apiClient, clearAuthToken } from '../src/api';
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
} from '../src/storage/authStorage';

jest.mock('react-native-safe-area-context', () => {
  const ReactLocal = require('react');
  return {
    SafeAreaProvider: ({ children }) =>
      ReactLocal.createElement(ReactLocal.Fragment, null, children),
    SafeAreaView: ({ children, style }) =>
      ReactLocal.createElement('View', { style }, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

beforeEach(async () => {
  await Keychain.resetGenericPassword();
  clearAuthToken();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('authStorage saves, loads, and clears credentials in Keychain', async () => {
  const saved = await saveAuthSession({
    accessToken: 'jwt-123',
    user: { id: 1, email: 'alice@notiva.app', username: 'alice' },
  });
  expect(saved).toBe(true);
  expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);

  const loaded = await loadAuthSession();
  expect(loaded).toEqual({
    accessToken: 'jwt-123',
    user: { id: 1, email: 'alice@notiva.app', username: 'alice' },
  });

  await clearAuthSession();
  expect(await loadAuthSession()).toBeNull();
});

test('App restores persisted session across restarts and signs out cleanly', async () => {
  await saveAuthSession({
    accessToken: 'persisted-jwt',
    user: { id: 1, email: 'alice@notiva.app', username: 'alice' },
  });
  const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({
    data: {
      id: 1,
      email: 'alice@notiva.app',
      username: 'alice',
      full_name: 'Alice',
    },
  });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  expect(getSpy).toHaveBeenCalledWith('/users/me');
  expect(apiClient.defaults.headers.common.Authorization).toBe(
    'Bearer persisted-jwt',
  );
  expect(tree.root.findByProps({ testID: 'authenticated-home' })).toBeDefined();

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'signout-btn' }).props.onPress();
  });

  expect(apiClient.defaults.headers.common.Authorization).toBeUndefined();
  expect(await loadAuthSession()).toBeNull();
  expect(tree.root.findByProps({ testID: 'signin-submit' })).toBeDefined();
});

test('SignInScreen connects to login API and persists credentials', async () => {
  jest.spyOn(apiClient, 'post').mockResolvedValue({
    data: {
      access_token: 'fresh-jwt',
      token_type: 'bearer',
      expires_in: 1800,
    },
  });
  jest.spyOn(apiClient, 'get').mockResolvedValue({
    data: {
      id: 2,
      email: 'bob@notiva.app',
      username: 'bob',
      full_name: 'Bob',
    },
  });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'signin-email' })
      .props.onChangeText('bob@notiva.app');
    tree.root
      .findByProps({ testID: 'signin-password' })
      .props.onChangeText('StrongPassword123!');
  });

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'signin-submit' }).props.onPress();
  });

  expect(tree.root.findByProps({ testID: 'authenticated-home' })).toBeDefined();
  const stored = await loadAuthSession();
  expect(stored.accessToken).toBe('fresh-jwt');
  expect(stored.user.email).toBe('bob@notiva.app');
});
