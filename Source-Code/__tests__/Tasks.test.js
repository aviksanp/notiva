/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { apiClient } from '../src/api';
import { MainNavigator } from '../src/navigation/MainNavigator';

const ADMIN_USER = {
  id: 1,
  email: 'admin@notiva.app',
  username: 'admin',
  full_name: 'Admin',
};

const ASSIGNEE_USER = {
  id: 2,
  email: 'm1@notiva.app',
  username: 'm1',
  full_name: 'Member One',
};

const OTHER_USER = {
  id: 3,
  email: 'm2@notiva.app',
  username: 'm2',
  full_name: 'Member Two',
};

const ADMIN_MEMBERSHIPS = [
  {
    id: 10,
    community_id: 5,
    role: 'admin',
    community: { id: 5, name: 'Engineering', slug: 'engineering' },
  },
];

const MEMBER_MEMBERSHIPS = [
  {
    id: 11,
    community_id: 5,
    role: 'member',
    community: { id: 5, name: 'Engineering', slug: 'engineering' },
  },
];

const TASK_UNASSIGNED = {
  id: 401,
  community_id: 5,
  title: 'Inspect fire exits',
  description: 'Check floors 1-3.',
  status: 'todo',
  priority: 'high',
  assigned_to_id: null,
  assignee: null,
};

const TASK_ASSIGNED = {
  ...TASK_UNASSIGNED,
  assigned_to_id: 2,
  assignee: { id: 2, username: 'm1', full_name: 'Member One' },
};

const TASK_DONE = {
  ...TASK_ASSIGNED,
  status: 'done',
};

afterEach(() => {
  jest.restoreAllMocks();
});

test('organizer assigns task and assignee updates task status', async () => {
  jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: ADMIN_MEMBERSHIPS });
    }
    if (url === '/communities/5/tasks') {
      return Promise.resolve({ data: [TASK_UNASSIGNED] });
    }
    if (url === '/communities/5/tasks/401') {
      return Promise.resolve({ data: TASK_UNASSIGNED });
    }
    if (url === '/communities/5/residents') {
      return Promise.resolve({
        data: {
          items: [{ user_id: 2, username: 'm1', full_name: 'Member One' }],
          total: 1,
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  const patchSpy = jest
    .spyOn(apiClient, 'patch')
    .mockResolvedValue({ data: TASK_ASSIGNED });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <MainNavigator user={ADMIN_USER} onSignOut={jest.fn()} />,
    );
  });

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-tasks' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'task-card-401' })).toBeDefined();

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'task-card-401' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'task-assign-controls' })).toBeDefined();

  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'task-assign-resident-2' })
      .props.onPress();
  });
  expect(patchSpy).toHaveBeenCalledWith('/communities/5/tasks/401/assign', {
    assigned_to_id: 2,
  });
  expect(tree.root.findByProps({ testID: 'task-action-feedback' })).toBeDefined();
});

test('assignee can update status without assignment controls; non-assignee sees neither', async () => {
  jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: MEMBER_MEMBERSHIPS });
    }
    if (url === '/communities/5/tasks') {
      return Promise.resolve({ data: [TASK_ASSIGNED] });
    }
    if (url === '/communities/5/tasks/401') {
      return Promise.resolve({ data: TASK_ASSIGNED });
    }
    return Promise.resolve({ data: [] });
  });

  const patchSpy = jest
    .spyOn(apiClient, 'patch')
    .mockResolvedValue({ data: TASK_DONE });

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <MainNavigator user={ASSIGNEE_USER} onSignOut={jest.fn()} />,
    );
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-tasks' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'task-card-401' }).props.onPress();
  });

  expect(
    tree.root.findAllByProps({ testID: 'task-assign-controls' }),
  ).toHaveLength(0);
  expect(tree.root.findByProps({ testID: 'task-status-controls' })).toBeDefined();

  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'task-status-btn-done' })
      .props.onPress();
  });
  expect(patchSpy).toHaveBeenCalledWith('/communities/5/tasks/401/status', {
    status: 'done',
  });

  // Non-assignee member sees neither assign nor status controls
  let otherTree;
  await ReactTestRenderer.act(async () => {
    otherTree = ReactTestRenderer.create(
      <MainNavigator user={OTHER_USER} onSignOut={jest.fn()} />,
    );
  });
  await ReactTestRenderer.act(async () => {
    otherTree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    otherTree.root.findByProps({ testID: 'tab-tasks' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    otherTree.root.findByProps({ testID: 'task-card-401' }).props.onPress();
  });
  expect(
    otherTree.root.findAllByProps({ testID: 'task-assign-controls' }),
  ).toHaveLength(0);
  expect(
    otherTree.root.findAllByProps({ testID: 'task-status-controls' }),
  ).toHaveLength(0);
});
