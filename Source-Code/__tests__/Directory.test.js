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

const MOCK_RESIDENTS = [
  {
    user_id: 2,
    username: 'bob',
    full_name: 'Bob Builder',
    role: 'member',
    joined_at: '2026-12-20T10:00:00Z',
    email: 'hidden@private.local',
  },
];

afterEach(() => {
  jest.restoreAllMocks();
});

test('members search residents and view only permitted directory fields', async () => {
  const getSpy = jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: MOCK_MEMBERSHIPS });
    }
    if (url === '/communities/5/announcements') {
      return Promise.resolve({ data: [] });
    }
    if (url === '/communities/5/residents') {
      return Promise.resolve({
        data: { items: MOCK_RESIDENTS, total: 1, limit: 20, offset: 0 },
      });
    }
    return Promise.resolve({ data: [] });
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

  // Switch to Directory tab
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-members' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'resident-card-2' })).toBeDefined();

  // Search residents
  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'directory-search-input' })
      .props.onChangeText('bob');
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'directory-search-btn' }).props.onPress();
  });
  expect(getSpy).toHaveBeenCalledWith('/communities/5/residents', {
    params: { q: 'bob' },
  });

  // Open Resident Profile and verify only permitted fields are rendered
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'resident-card-2' }).props.onPress();
  });
  const profileView = tree.root.findByProps({
    testID: 'resident-profile-view',
  });
  expect(profileView).toBeDefined();

  const renderedText = JSON.stringify(
    profileView.findAllByType('Text').map(node => node.props.children),
  );
  expect(renderedText).toContain('Bob Builder');
  expect(renderedText).toContain('bob');
  expect(renderedText).not.toContain('hidden@private.local');

  // Back to directory
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'resident-back-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'resident-card-2' })).toBeDefined();
});
