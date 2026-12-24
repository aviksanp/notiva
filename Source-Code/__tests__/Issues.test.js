/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { apiClient } from '../src/api';
import { MainNavigator } from '../src/navigation/MainNavigator';

const RESIDENT_USER = {
  id: 1,
  email: 'alice@notiva.app',
  username: 'alice',
  full_name: 'Alice',
};

const STAFF_USER = {
  id: 2,
  email: 'staff@notiva.app',
  username: 'staff',
  full_name: 'Staff Member',
};

const RESIDENT_MEMBERSHIPS = [
  {
    id: 10,
    community_id: 5,
    role: 'member',
    community: { id: 5, name: 'Engineering', slug: 'engineering' },
  },
];

const STAFF_MEMBERSHIPS = [
  {
    id: 11,
    community_id: 5,
    role: 'admin',
    community: { id: 5, name: 'Engineering', slug: 'engineering' },
  },
];

const CREATED_ISSUE = {
  id: 301,
  community_id: 5,
  reporter_id: 1,
  assigned_to_id: 2,
  title: 'Hallway light out',
  description: '3rd floor east hallway light is out.',
  category: 'Maintenance',
  priority: 'high',
  status: 'open',
  created_at: '2026-12-25T00:45:00Z',
  status_history: [
    {
      id: 1,
      from_status: null,
      to_status: 'open',
      note: 'Issue reported',
    },
  ],
};

const UPDATED_ISSUE = {
  ...CREATED_ISSUE,
  status: 'in_progress',
  status_history: [
    ...CREATED_ISSUE.status_history,
    {
      id: 2,
      from_status: 'open',
      to_status: 'in_progress',
      note: 'Bulb ordered',
    },
  ],
};

afterEach(() => {
  jest.restoreAllMocks();
});

test('resident reports an issue and tracks it in detail view', async () => {
  jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: RESIDENT_MEMBERSHIPS });
    }
    if (url === '/communities/5/issues') {
      return Promise.resolve({ data: [] });
    }
    if (url === '/communities/5/issues/301') {
      return Promise.resolve({ data: CREATED_ISSUE });
    }
    return Promise.resolve({ data: [] });
  });

  const postSpy = jest
    .spyOn(apiClient, 'post')
    .mockResolvedValue({ data: CREATED_ISSUE });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <MainNavigator user={RESIDENT_USER} onSignOut={jest.fn()} />,
    );
  });

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-issues' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'issues-empty' })).toBeDefined();

  // Open Report Issue form
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'report-issue-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'issue-title-input' })
      .props.onChangeText('Hallway light out');
    tree.root
      .findByProps({ testID: 'issue-description-input' })
      .props.onChangeText('3rd floor east hallway light is out.');
    tree.root.findByProps({ testID: 'priority-high' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'issue-submit-btn' }).props.onPress();
  });

  expect(postSpy).toHaveBeenCalledWith('/communities/5/issues', {
    title: 'Hallway light out',
    description: '3rd floor east hallway light is out.',
    category: null,
    priority: 'high',
  });
  expect(tree.root.findByProps({ testID: 'issue-detail-view' })).toBeDefined();
  expect(tree.root.findByProps({ testID: 'issue-history-list' })).toBeDefined();
  // Resident does not see staff-only in_progress button
  expect(
    tree.root.findAllByProps({ testID: 'issue-status-btn-in_progress' }),
  ).toHaveLength(0);
});

test('assigned staff updates issue status and sees updated history', async () => {
  jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: STAFF_MEMBERSHIPS });
    }
    if (url === '/communities/5/issues') {
      return Promise.resolve({ data: [CREATED_ISSUE] });
    }
    if (url === '/communities/5/issues/301') {
      return Promise.resolve({ data: CREATED_ISSUE });
    }
    return Promise.resolve({ data: [] });
  });

  const patchSpy = jest
    .spyOn(apiClient, 'patch')
    .mockResolvedValue({ data: UPDATED_ISSUE });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <MainNavigator user={STAFF_USER} onSignOut={jest.fn()} />,
    );
  });

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-issues' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'issue-card-301' }).props.onPress();
  });

  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'issue-status-note-input' })
      .props.onChangeText('Bulb ordered');
  });
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'issue-status-btn-in_progress' })
      .props.onPress();
  });

  expect(patchSpy).toHaveBeenCalledWith('/communities/5/issues/301/status', {
    status: 'in_progress',
    note: 'Bulb ordered',
  });
  expect(
    tree.root.findByProps({ testID: 'issue-status-feedback' }),
  ).toBeDefined();
  expect(
    tree.root.findByProps({ testID: 'issue-history-item-2' }),
  ).toBeDefined();
});
