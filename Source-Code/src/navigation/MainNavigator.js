/**
 * Main authenticated navigator: community selection and community-scoped workspace.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { fetchMyMemberships } from '../api';
import { CommunitySelectScreen } from '../screens/CommunitySelectScreen';
import { CommunityWorkspaceScreen } from '../screens/CommunityWorkspaceScreen';

export function MainNavigator({ user, onSignOut }) {
  const [memberships, setMemberships] = useState([]);
  const [selectedMembership, setSelectedMembership] = useState(null);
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

  if (selectedMembership) {
    return (
      <CommunityWorkspaceScreen
        membership={selectedMembership}
        user={user}
        onSwitchCommunity={() => setSelectedMembership(null)}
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
      onSelectMembership={setSelectedMembership}
      onSignOut={onSignOut}
    />
  );
}
