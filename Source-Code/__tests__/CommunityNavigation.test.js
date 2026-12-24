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
    role: 'owner',
    community: {
      id: 5,
      name: 'Engineering',
      slug: 'engineering',
      description: 'Engineering notes',
    },
  },
  {
    id: 11,
    community_id: 6,
    role: 'member',
    community: {
      id: 6,
      name: 'Design',
      slug: 'design',
      description: 'Design system',
    },
  },
];

afterEach(() => {
  jest.restoreAllMocks();
});

test('user selects an authorized community and navigates its main modules', async () => {
  jest.spyOn(apiClient, 'get').mockResolvedValue({ data: MOCK_MEMBERSHIPS });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <MainNavigator user={MOCK_USER} onSignOut={jest.fn()} />,
    );
  });

  // Select Engineering community
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });

  expect(tree.root.findByProps({ testID: 'community-workspace' })).toBeDefined();
  expect(tree.root.findByProps({ testID: 'module-notes' })).toBeDefined();

  // Navigate to Members tab
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'tab-members' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'module-members' })).toBeDefined();

  // Navigate to Settings tab
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'tab-settings' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'module-settings' })).toBeDefined();

  // Switch back to community selection and select Design
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'switch-community-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'select-community-6' })).toBeDefined();
});
