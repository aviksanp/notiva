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

const MOCK_EVENT_UNREGISTERED = {
  id: 201,
  community_id: 5,
  title: 'Architecture Workshop',
  location: 'Room 4B',
  description: 'Deep dive into mobile architecture.',
  capacity: 20,
  registered_count: 5,
  is_cancelled: false,
  registration_status: null,
};

const MOCK_EVENT_REGISTERED = {
  ...MOCK_EVENT_UNREGISTERED,
  registered_count: 6,
  registration_status: 'registered',
};

const MOCK_EVENT_CANCELLED = {
  ...MOCK_EVENT_UNREGISTERED,
  registered_count: 5,
  registration_status: 'cancelled',
};

afterEach(() => {
  jest.restoreAllMocks();
});

test('members browse events, register, and cancel registration with feedback', async () => {
  let currentEvent = MOCK_EVENT_UNREGISTERED;

  jest.spyOn(apiClient, 'get').mockImplementation(url => {
    if (url === '/users/me/memberships') {
      return Promise.resolve({ data: MOCK_MEMBERSHIPS });
    }
    if (url === '/communities/5/announcements') {
      return Promise.resolve({ data: [] });
    }
    if (url === '/communities/5/events') {
      return Promise.resolve({ data: [currentEvent] });
    }
    if (url === '/communities/5/events/201') {
      return Promise.resolve({ data: currentEvent });
    }
    return Promise.reject(new ApiError(`Unexpected GET ${url}`));
  });

  const postSpy = jest.spyOn(apiClient, 'post').mockImplementation(async () => {
    currentEvent = MOCK_EVENT_REGISTERED;
    return { data: { id: 1, event_id: 201, user_id: 1, status: 'registered' } };
  });

  const deleteSpy = jest
    .spyOn(apiClient, 'delete')
    .mockImplementation(async () => {
      currentEvent = MOCK_EVENT_CANCELLED;
      return { data: { id: 1, event_id: 201, user_id: 1, status: 'cancelled' } };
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

  // Switch to Events tab
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'tab-events' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'event-card-201' })).toBeDefined();

  // Open Event detail
  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({ testID: 'event-card-201' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'event-detail-view' })).toBeDefined();

  // Register for Event
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'event-register-btn' })
      .props.onPress();
  });
  expect(postSpy).toHaveBeenCalledWith('/communities/5/events/201/register');
  expect(tree.root.findByProps({ testID: 'event-action-feedback' })).toBeDefined();
  expect(tree.root.findByProps({ testID: 'event-cancel-reg-btn' })).toBeDefined();

  // Cancel Registration
  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'event-cancel-reg-btn' })
      .props.onPress();
  });
  expect(deleteSpy).toHaveBeenCalledWith('/communities/5/events/201/register');
  expect(tree.root.findByProps({ testID: 'event-action-feedback' })).toBeDefined();
  expect(tree.root.findByProps({ testID: 'event-register-btn' })).toBeDefined();
});
