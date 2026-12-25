/**
 * Mobile integration tests for navigation, validation, real Axios error normalization,
 * and primary resident and staff workflows.
 *
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import App from '../App';
import { apiClient, clearAuthToken } from '../src/api';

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

function makeAxiosResponse(config, status, data) {
  return {
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
  };
}

function makeAxiosHttpError(config, status, data) {
  const err = new Error(`Request failed with status code ${status}`);
  err.config = config;
  err.response = { status, data, headers: {}, config };
  return err;
}

const originalAdapter = apiClient.defaults.adapter;

beforeEach(async () => {
  await Keychain.resetGenericPassword();
  clearAuthToken();
  apiClient.defaults.adapter = originalAdapter;
  jest.clearAllMocks();
});

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

test('resident workflow: validation, real Axios error normalization, auth, notices, events, directory, issues, inbox, and sign-out', async () => {
  let registered = false;
  let issueCreated = false;
  let notificationRead = false;

  apiClient.defaults.adapter = async config => {
    const method = (config.method || 'get').toLowerCase();
    const url = config.url;

    if (method === 'post' && url === '/auth/login') {
      const body = JSON.parse(config.data);
      if (body.password === 'WrongPass!') {
        throw makeAxiosHttpError(config, 401, {
          detail: 'Invalid email or password',
        });
      }
      return makeAxiosResponse(config, 200, {
        access_token: 'resident-jwt',
        token_type: 'bearer',
        expires_in: 1800,
      });
    }

    if (method === 'get' && url === '/users/me') {
      return makeAxiosResponse(config, 200, {
        id: 1,
        email: 'alice@notiva.app',
        username: 'alice',
        full_name: 'Alice',
      });
    }

    if (method === 'get' && url === '/users/me/memberships') {
      return makeAxiosResponse(config, 200, [
        {
          id: 10,
          community_id: 5,
          role: 'member',
          community: { id: 5, name: 'Engineering', slug: 'engineering' },
        },
      ]);
    }

    if (method === 'get' && url === '/communities/5/announcements') {
      return makeAxiosResponse(config, 200, [
        {
          id: 11,
          title: 'Welcome Notice',
          body: 'Read carefully.',
          is_pinned: true,
        },
      ]);
    }

    if (method === 'get' && url === '/communities/5/announcements/11') {
      return makeAxiosResponse(config, 200, {
        id: 11,
        title: 'Welcome Notice',
        body: 'Read carefully.',
        status: 'published',
        is_pinned: true,
      });
    }

    if (method === 'get' && url === '/communities/5/events') {
      return makeAxiosResponse(config, 200, [
        {
          id: 21,
          title: 'Town Hall',
          registered_count: registered ? 1 : 0,
          registration_status: registered ? 'registered' : null,
          is_cancelled: false,
        },
      ]);
    }

    if (method === 'get' && url === '/communities/5/events/21') {
      return makeAxiosResponse(config, 200, {
        id: 21,
        title: 'Town Hall',
        registered_count: registered ? 1 : 0,
        registration_status: registered ? 'registered' : null,
        is_cancelled: false,
      });
    }

    if (method === 'post' && url === '/communities/5/events/21/register') {
      registered = true;
      return makeAxiosResponse(config, 200, { status: 'registered' });
    }

    if (method === 'get' && url === '/communities/5/residents') {
      return makeAxiosResponse(config, 200, {
        items: [{ user_id: 2, username: 'bob', full_name: 'Bob', role: 'admin' }],
        total: 1,
      });
    }

    if (method === 'get' && url === '/communities/5/issues') {
      return makeAxiosResponse(
        config,
        200,
        issueCreated
          ? [
              {
                id: 31,
                title: 'Broken lock',
                description: 'Main door lock.',
                status: 'open',
                priority: 'high',
                reporter_id: 1,
                status_history: [{ id: 1, to_status: 'open', note: 'Issue reported' }],
              },
            ]
          : [],
      );
    }

    if (method === 'post' && url === '/communities/5/issues') {
      issueCreated = true;
      return makeAxiosResponse(config, 201, {
        id: 31,
        title: 'Broken lock',
        description: 'Main door lock.',
        status: 'open',
        priority: 'high',
        reporter_id: 1,
        status_history: [{ id: 1, to_status: 'open', note: 'Issue reported' }],
      });
    }

    if (method === 'get' && url === '/communities/5/issues/31') {
      return makeAxiosResponse(config, 200, {
        id: 31,
        title: 'Broken lock',
        description: 'Main door lock.',
        status: 'open',
        priority: 'high',
        reporter_id: 1,
        status_history: [{ id: 1, to_status: 'open', note: 'Issue reported' }],
      });
    }

    if (method === 'get' && url === '/notifications') {
      return makeAxiosResponse(config, 200, [
        {
          id: 91,
          community_id: 5,
          type: 'announcement',
          title: 'New Announcement',
          body: 'Check notices.',
          is_read: notificationRead,
        },
      ]);
    }

    if (method === 'post' && url === '/notifications/91/read') {
      notificationRead = true;
      return makeAxiosResponse(config, 200, {
        id: 91,
        community_id: 5,
        type: 'announcement',
        title: 'New Announcement',
        body: 'Check notices.',
        is_read: true,
      });
    }

    if (method === 'post' && url === '/notifications/device-tokens') {
      return makeAxiosResponse(config, 201, { id: 1 });
    }

    if (method === 'delete' && url.startsWith('/notifications/device-tokens/')) {
      return makeAxiosResponse(config, 204, null);
    }

    throw makeAxiosHttpError(config, 404, { detail: `Not found: ${method} ${url}` });
  };

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  // 1. Client-side validation rejects empty submit
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'signin-submit' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'signin-feedback' })).toBeDefined();

  // 2. Real Axios 401 error normalized cleanly on SignInScreen
  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'signin-email' })
      .props.onChangeText('alice@notiva.app');
    tree.root
      .findByProps({ testID: 'signin-password' })
      .props.onChangeText('WrongPass!');
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'signin-submit' }).props.onPress();
  });
  const feedbackTexts = tree.root
    .findByProps({ testID: 'signin-feedback' })
    .findAllByType('Text')
    .map(n => n.props.children);
  expect(feedbackTexts).toContain('Invalid email or password');

  // 3. Valid sign-in enters community selection
  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'signin-password' })
      .props.onChangeText('StrongPassword123!');
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'signin-submit' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });

  // 4. Notices -> Detail
  expect(tree.root.findByProps({ testID: 'notice-card-11' })).toBeDefined();
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'notice-card-11' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'notice-detail-view' })).toBeDefined();

  // 5. Events -> Detail -> Register
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-events' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'event-card-21' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'event-register-btn' })
      .props.onPress();
  });
  expect(registered).toBe(true);

  // 6. Directory
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-members' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'resident-card-2' })).toBeDefined();

  // 7. Report Issue
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-issues' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'report-issue-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root
      .findByProps({ testID: 'issue-title-input' })
      .props.onChangeText('Broken lock');
    tree.root
      .findByProps({ testID: 'issue-description-input' })
      .props.onChangeText('Main door lock.');
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'issue-submit-btn' }).props.onPress();
  });
  expect(issueCreated).toBe(true);
  expect(tree.root.findByProps({ testID: 'issue-detail-view' })).toBeDefined();

  // 8. Notification Inbox -> mark read -> route to Notices
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'open-inbox-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'notification-card-91' })
      .props.onPress();
  });
  expect(notificationRead).toBe(true);
  expect(tree.root.findByProps({ testID: 'module-notes' })).toBeDefined();

  // 9. Sign Out returns to SignInScreen
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'signout-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'signin-submit' })).toBeDefined();
});

test('staff workflow: assign task and update issue status via real Axios adapter', async () => {
  let taskAssigned = false;
  let issueStatus = 'open';

  await Keychain.setGenericPassword(
    'notiva_session',
    JSON.stringify({
      accessToken: 'staff-jwt',
      user: { id: 2, email: 'admin@notiva.app', username: 'admin' },
    }),
  );

  apiClient.defaults.adapter = async config => {
    const method = (config.method || 'get').toLowerCase();
    const url = config.url;

    if (method === 'get' && url === '/users/me') {
      return makeAxiosResponse(config, 200, {
        id: 2,
        email: 'admin@notiva.app',
        username: 'admin',
        full_name: 'Admin',
      });
    }
    if (method === 'get' && url === '/users/me/memberships') {
      return makeAxiosResponse(config, 200, [
        {
          id: 12,
          community_id: 5,
          role: 'admin',
          community: { id: 5, name: 'Engineering', slug: 'engineering' },
        },
      ]);
    }
    if (method === 'get' && url === '/communities/5/announcements') {
      return makeAxiosResponse(config, 200, []);
    }
    if (method === 'get' && url === '/communities/5/tasks') {
      return makeAxiosResponse(config, 200, [
        { id: 401, title: 'Fix gate', status: 'todo', priority: 'high' },
      ]);
    }
    if (method === 'get' && url === '/communities/5/tasks/401') {
      return makeAxiosResponse(config, 200, {
        id: 401,
        title: 'Fix gate',
        status: 'todo',
        priority: 'high',
        assigned_to_id: taskAssigned ? 1 : null,
        assignee: taskAssigned ? { id: 1, username: 'alice' } : null,
      });
    }
    if (method === 'get' && url === '/communities/5/residents') {
      return makeAxiosResponse(config, 200, {
        items: [{ user_id: 1, username: 'alice', full_name: 'Alice', role: 'member' }],
        total: 1,
      });
    }
    if (method === 'patch' && url === '/communities/5/tasks/401/assign') {
      taskAssigned = true;
      return makeAxiosResponse(config, 200, {
        id: 401,
        title: 'Fix gate',
        status: 'todo',
        priority: 'high',
        assigned_to_id: 1,
        assignee: { id: 1, username: 'alice' },
      });
    }
    if (method === 'get' && url === '/communities/5/issues') {
      return makeAxiosResponse(config, 200, [
        {
          id: 301,
          title: 'Gate stuck',
          description: 'North gate',
          status: issueStatus,
          priority: 'high',
        },
      ]);
    }
    if (method === 'get' && url === '/communities/5/issues/301') {
      return makeAxiosResponse(config, 200, {
        id: 301,
        title: 'Gate stuck',
        description: 'North gate',
        status: issueStatus,
        priority: 'high',
        status_history: [{ id: 1, to_status: 'open', note: 'Issue reported' }],
      });
    }
    if (method === 'patch' && url === '/communities/5/issues/301/status') {
      issueStatus = 'resolved';
      return makeAxiosResponse(config, 200, {
        id: 301,
        title: 'Gate stuck',
        description: 'North gate',
        status: 'resolved',
        priority: 'high',
        status_history: [
          { id: 1, to_status: 'open', note: 'Issue reported' },
          { id: 2, from_status: 'open', to_status: 'resolved', note: 'Fixed' },
        ],
      });
    }
    if (method === 'post' && url === '/notifications/device-tokens') {
      return makeAxiosResponse(config, 201, { id: 1 });
    }
    throw makeAxiosHttpError(config, 404, { detail: `Not found: ${method} ${url}` });
  };

  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'select-community-5' }).props.onPress();
  });

  // Assign task
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-tasks' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'task-card-401' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'task-assign-resident-1' })
      .props.onPress();
  });
  expect(taskAssigned).toBe(true);

  // Update issue status
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-issues' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'issue-card-301' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'issue-status-btn-resolved' })
      .props.onPress();
  });
  expect(issueStatus).toBe('resolved');
  expect(
    tree.root.findByProps({ testID: 'issue-history-item-2' }),
  ).toBeDefined();
});
