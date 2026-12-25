/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { apiClient, ApiError } from '../src/api';
import { SignInScreen } from '../src/screens/SignInScreen';
import { ProfileSettingsScreen } from '../src/screens/ProfileSettingsScreen';
import { CommunityWorkspaceScreen } from '../src/screens/CommunityWorkspaceScreen';

afterEach(() => {
  jest.restoreAllMocks();
});

test('SignInScreen prevents duplicate submissions while in flight', async () => {
  let resolveSignIn;
  const onSignIn = jest.fn(
    () =>
      new Promise(resolve => {
        resolveSignIn = resolve;
      }),
  );

  let tree;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<SignInScreen onSignIn={onSignIn} />);
  });

  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'signin-email' })
      .props.onChangeText('alice@notiva.app');
    tree.root
      .findByProps({ testID: 'signin-password' })
      .props.onChangeText('StrongPassword123!');
  });

  const submitBtn = tree.root.findByProps({ testID: 'signin-submit' });
  await ReactTestRenderer.act(async () => {
    submitBtn.props.onPress();
    submitBtn.props.onPress();
  });

  expect(onSignIn).toHaveBeenCalledTimes(1);

  await ReactTestRenderer.act(async () => {
    resolveSignIn();
  });
});

test('ProfileSettingsScreen shows retry state when preferences fail to load', async () => {
  const getSpy = jest
    .spyOn(apiClient, 'get')
    .mockRejectedValueOnce(new ApiError('Server unavailable'))
    .mockResolvedValueOnce({
      data: {
        push_enabled: true,
        announcements_enabled: true,
        events_enabled: true,
        issues_enabled: true,
        tasks_enabled: true,
      },
    });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <ProfileSettingsScreen
        user={{ id: 1, email: 'alice@notiva.app', username: 'alice' }}
      />,
    );
  });

  expect(tree.root.findByProps({ testID: 'prefs-error' })).toBeDefined();

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'prefs-retry-btn' }).props.onPress();
  });

  expect(getSpy).toHaveBeenCalledTimes(2);
  expect(tree.root.findByProps({ testID: 'pref-toggle-push' })).toBeDefined();
});

test('CommunityWorkspaceScreen resets subview when switching tabs', async () => {
  jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/communities/5/announcements') {
      return Promise.resolve({
        data: [
          {
            id: 101,
            title: 'Notice 1',
            body: 'Body 1',
            is_pinned: false,
          },
        ],
      });
    }
    if (url === '/communities/5/announcements/101') {
      return Promise.resolve({
        data: {
          id: 101,
          title: 'Notice 1',
          body: 'Body 1',
          status: 'published',
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <CommunityWorkspaceScreen
        membership={{
          community_id: 5,
          role: 'member',
          community: { id: 5, name: 'Engineering' },
        }}
        user={{ id: 1, username: 'alice' }}
        onSwitchCommunity={jest.fn()}
        onSignOut={jest.fn()}
      />,
    );
  });

  // Open notice detail
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'notice-card-101' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notice-detail-view' })).toBeDefined();

  // Switch to Events and back to Notices -> should reset to Notice feed, not stale detail
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-events' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-notes' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notice-card-101' })).toBeDefined();
});
