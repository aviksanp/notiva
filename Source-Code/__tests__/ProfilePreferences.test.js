/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { apiClient } from '../src/api';
import { MainNavigator } from '../src/navigation/MainNavigator';

const MOCK_USER = {
  id: 1,
  email: 'alice@notiva.app',
  username: 'alice',
  full_name: 'Alice',
};

const MOCK_MEMBERSHIPS = [
  {
    id: 10,
    community_id: 5,
    role: 'member',
    community: { id: 5, name: 'Engineering', slug: 'engineering' },
  },
];

afterEach(() => {
  jest.restoreAllMocks();
});

test('user updates permitted profile info and notification preferences', async () => {
  jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: MOCK_MEMBERSHIPS });
    }
    if (url === '/users/me/notification-preferences') {
      return Promise.resolve({
        data: {
          push_enabled: true,
          announcements_enabled: true,
          events_enabled: true,
          issues_enabled: true,
          tasks_enabled: true,
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  const patchSpy = jest.spyOn(apiClient, 'patch').mockResolvedValue({
    data: {
      ...MOCK_USER,
      username: 'alice_new',
      full_name: 'Alice Updated',
    },
  });

  const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({
    data: {
      push_enabled: false,
      announcements_enabled: true,
      events_enabled: false,
      issues_enabled: true,
      tasks_enabled: true,
    },
  });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <MainNavigator user={MOCK_USER} onSignOut={jest.fn()} />,
    );
  });

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-settings' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'module-settings' })).toBeDefined();

  // Edit profile and save
  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'profile-username-input' })
      .props.onChangeText('alice_new');
    tree.root
      .findByProps({ testID: 'profile-fullname-input' })
      .props.onChangeText('Alice Updated');
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'profile-save-btn' }).props.onPress();
  });

  expect(patchSpy).toHaveBeenCalledWith('/users/me', {
    username: 'alice_new',
    full_name: 'Alice Updated',
  });
  expect(tree.root.findByProps({ testID: 'profile-feedback' })).toBeDefined();

  // Toggle preferences and save
  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'pref-toggle-push' })
      .props.onValueChange(false);
    tree.root
      .findByProps({ testID: 'pref-toggle-events' })
      .props.onValueChange(false);
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'prefs-save-btn' }).props.onPress();
  });

  expect(putSpy).toHaveBeenCalledWith('/users/me/notification-preferences', {
    push_enabled: false,
    announcements_enabled: true,
    events_enabled: false,
    issues_enabled: true,
    tasks_enabled: true,
  });
  expect(tree.root.findByProps({ testID: 'prefs-feedback' })).toBeDefined();
});
