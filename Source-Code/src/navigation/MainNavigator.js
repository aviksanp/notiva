/**
 * Main authenticated navigator: community selection, notification inbox, and workspace.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { fetchMyMemberships } from '../api';
import { CommunitySelectScreen } from '../screens/CommunitySelectScreen';
import { CommunityWorkspaceScreen } from '../screens/CommunityWorkspaceScreen';
import { NotificationInboxScreen } from '../screens/NotificationInboxScreen';

function resolveModuleForNotificationType(type) {
  switch (type) {
    case 'announcement':
      return 'notes';
    case 'event':
    case 'event_cancelled':
      return 'events';
    case 'issue_assigned':
    case 'issue_status':
      return 'issues';
    case 'task_assigned':
    case 'task_status':
      return 'tasks';
    default:
      return 'notes';
  }
}

export function MainNavigator({ user, onSignOut }) {
  const [memberships, setMemberships] = useState([]);
  const [selectedMembership, setSelectedMembership] = useState(null);
  const [initialModule, setInitialModule] = useState('notes');
  const [inboxOpen, setInboxOpen] = useState(false);
  const [routingError, setRoutingError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadMemberships = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyMemberships();
      setMemberships(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load community memberships.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMemberships();
  }, [loadMemberships]);

  const handleOpenNotification = item => {
    setRoutingError(null);
    const targetMembership = item.community_id
      ? memberships.find(m => m.community_id === item.community_id)
      : selectedMembership || memberships[0] || null;

    if (!targetMembership) {
      setRoutingError(
        'This notification references a community that is not available to your membership.',
      );
      return;
    }

    setSelectedMembership(targetMembership);
    setInitialModule(resolveModuleForNotificationType(item.type));
    setInboxOpen(false);
  };

  if (inboxOpen) {
    return (
      <NotificationInboxScreen
        routingError={routingError}
        onBack={() => {
          setRoutingError(null);
          setInboxOpen(false);
        }}
        onOpenNotification={handleOpenNotification}
      />
    );
  }

  if (selectedMembership) {
    return (
      <CommunityWorkspaceScreen
        key={`${selectedMembership.community_id}-${initialModule}`}
        membership={selectedMembership}
        user={user}
        initialModule={initialModule}
        onOpenInbox={() => setInboxOpen(true)}
        onSwitchCommunity={() => {
          setSelectedMembership(null);
          setInitialModule('notes');
        }}
        onSignOut={onSignOut}
      />
    );
  }

  return (
    <CommunitySelectScreen
      user={user}
      memberships={memberships}
      loading={loading}
      error={error}
      onRetry={loadMemberships}
      onOpenInbox={() => setInboxOpen(true)}
      onSelectMembership={item => {
        setInitialModule('notes');
        setSelectedMembership(item);
      }}
      onSignOut={onSignOut}
    />
  );
}
