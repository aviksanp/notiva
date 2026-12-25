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

const MOCK_NOTIFICATIONS = [
  {
    id: 1,
    user_id: 1,
    community_id: 5,
    type: 'task_assigned',
    title: 'Task Assigned: Inspect HVAC',
    body: 'Assigned to you.',
    is_read: false,
  },
  {
    id: 2,
    user_id: 1,
    community_id: 999,
    type: 'announcement',
    title: 'Unauthorized Community',
    body: 'No membership for 999.',
    is_read: true,
  },
];

afterEach(() => {
  jest.restoreAllMocks();
});

test('user reads notifications, marks read, and routes to authorized community module', async () => {
  jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: MOCK_MEMBERSHIPS });
    }
    if (url === '/notifications') {
      return Promise.resolve({ data: MOCK_NOTIFICATIONS });
    }
    return Promise.resolve({ data: [] });
  });

  const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({
    data: { ...MOCK_NOTIFICATIONS[0], is_read: true },
  });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <MainNavigator user={MOCK_USER} onSignOut={jest.fn()} />,
    );
  });

  // Open Notification Inbox
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'open-inbox-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notification-inbox' })).toBeDefined();
  expect(
    tree.root.findByProps({ testID: 'notification-unread-1' }),
  ).toBeDefined();

  // Tapping notification for unauthorized community 999 shows routing error
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'notification-card-2' })
      .props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'inbox-routing-error' })).toBeDefined();

  // Tapping unread task notification for authorized community 5 marks read & routes to Tasks
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'notification-card-1' })
      .props.onPress();
  });
  expect(postSpy).toHaveBeenCalledWith('/notifications/1/read');
  expect(tree.root.findByProps({ testID: 'community-workspace' })).toBeDefined();
  expect(tree.root.findByProps({ testID: 'module-tasks' })).toBeDefined();
});
