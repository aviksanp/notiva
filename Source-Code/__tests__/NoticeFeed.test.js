/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { apiClient, ApiError } from '../src/api';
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

const MOCK_NOTICES = [
  {
    id: 101,
    community_id: 5,
    title: 'Deploy Freeze',
    body: 'No deploys after 5pm Friday.',
    status: 'published',
    is_pinned: true,
    author: { id: 2, username: 'admin', full_name: 'Admin User' },
  },
];

afterEach(() => {
  jest.restoreAllMocks();
});

test('shows loading, empty, error/retry states, and opens notice detail', async () => {
  let resolveNotices;
  const pendingNotices = new Promise(resolve => {
    resolveNotices = resolve;
  });

  const getSpy = jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: MOCK_MEMBERSHIPS });
    }
    if (url === '/communities/5/announcements') {
      return pendingNotices;
    }
    if (url === '/communities/5/announcements/101') {
      return Promise.resolve({ data: MOCK_NOTICES[0] });
    }
    return Promise.reject(new Error(`Unexpected URL ${url}`));
  });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <MainNavigator user={MOCK_USER} onSignOut={jest.fn()} />,
    );
  });

  // Select community -> loading state shown while notices are pending
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notices-loading' })).toBeDefined();

  // Resolve with empty list -> empty state
  await ReactTestRenderer.act(async () => {
    resolveNotices({ data: [] });
  });
  expect(tree.root.findByProps({ testID: 'notices-empty' })).toBeDefined();

  // Switch mock to error on next load, then retry
  getSpy.mockImplementation(url => {
    if (url === '/communities/5/announcements') {
      return Promise.reject(
        new ApiError('Unable to reach the Notiva server.', {
          code: 'NETWORK_ERROR',
        }),
      );
    }
    return Promise.resolve({ data: MOCK_NOTICES[0] });
  });

  // Re-mount feed directly via switching out and back
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'switch-community-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notices-error' })).toBeDefined();

  // Retry succeeds with MOCK_NOTICES
  getSpy.mockImplementation(url => {
    if (url === '/communities/5/announcements') {
      return Promise.resolve({ data: MOCK_NOTICES });
    }
    if (url === '/communities/5/announcements/101') {
      return Promise.resolve({ data: MOCK_NOTICES[0] });
    }
    return Promise.resolve({ data: MOCK_MEMBERSHIPS });
  });

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'notices-retry-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notice-card-101' })).toBeDefined();

  // Open detail and return to feed
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'notice-card-101' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notice-detail-view' })).toBeDefined();

  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'notice-detail-back-btn' })
      .props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notice-card-101' })).toBeDefined();
});
