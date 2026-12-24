/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import App from '../App';
import { apiClient, clearAuthToken } from '../src/api';
import { loadAuthSession, saveAuthSession } from '../src/storage/authStorage';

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

test('signed-out user is gated to AuthNavigator', async () => {
  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  expect(tree.root.findByProps({ testID: 'signin-submit' })).toBeDefined();
  expect(
    tree.root.findAllByProps({ testID: 'authenticated-home' }),
  ).toHaveLength(0);
});

test('invalid stored session falls back cleanly to AuthNavigator', async () => {
  await saveAuthSession({
    accessToken: 'expired-jwt',
    user: { id: 1, email: 'alice@notiva.app', username: 'alice' },
  });
  jest.spyOn(apiClient, 'get').mockRejectedValue(new Error('Unauthorized'));

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  expect(apiClient.defaults.headers.common.Authorization).toBeUndefined();
  expect(await loadAuthSession()).toBeNull();
  expect(tree.root.findByProps({ testID: 'signin-submit' })).toBeDefined();
});

test('signed-in user reaches HomeScreen with communities and can sign out', async () => {
  await saveAuthSession({
    accessToken: 'valid-jwt',
    user: { id: 1, email: 'alice@notiva.app', username: 'alice' },
  });
  jest.spyOn(apiClient, 'get').mockImplementation(async url => {
    if (url === '/users/me') {
      return {
        data: {
          id: 1,
          email: 'alice@notiva.app',
          username: 'alice',
          full_name: 'Alice',
        },
      };
    }
    if (url === '/users/me/memberships') {
      return {
        data: [
          {
            id: 10,
            community_id: 5,
            role: 'owner',
            community: { id: 5, name: 'Engineering', slug: 'engineering' },
          },
        ],
      };
    }
    throw new Error(`Unexpected GET ${url}`);
  });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  expect(tree.root.findByProps({ testID: 'authenticated-home' })).toBeDefined();
  expect(tree.root.findByProps({ testID: 'select-community-5' })).toBeDefined();

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'signout-btn' }).props.onPress();
  });

  expect(tree.root.findByProps({ testID: 'signin-submit' })).toBeDefined();
});
