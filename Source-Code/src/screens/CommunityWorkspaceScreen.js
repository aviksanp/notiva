/**
 * Community-scoped main workspace with module tabs (Notes, Members, Settings).
 *
 * @format
 */

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../components';
import { useTheme } from '../theme';
import { NoticeDetailScreen } from './NoticeDetailScreen';
import { NoticeFeedScreen } from './NoticeFeedScreen';
import { EventDetailScreen } from './EventDetailScreen';
import { EventListScreen } from './EventListScreen';
import { DirectoryScreen } from './DirectoryScreen';
import { ResidentProfileScreen } from './ResidentProfileScreen';
import { IssueListScreen } from './IssueListScreen';
import { IssueDetailScreen } from './IssueDetailScreen';
import { ReportIssueScreen } from './ReportIssueScreen';
import { TaskDetailScreen } from './TaskDetailScreen';
import { TaskListScreen } from './TaskListScreen';

const MODULES = [
  { key: 'notes', label: 'Notices' },
  { key: 'events', label: 'Events' },
  { key: 'issues', label: 'Issues' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'members', label: 'Directory' },
  { key: 'settings', label: 'Settings' },
];

export function CommunityWorkspaceScreen({
  membership,
  user,
  initialModule = 'notes',
  onSwitchCommunity,
  onOpenInbox,
  onSignOut,
}) {
  const { colors, radii, spacing, typography } = useTheme();
  const [activeModule, setActiveModule] = useState(initialModule);
  const [selectedNoticeId, setSelectedNoticeId] = useState(null);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedResident, setSelectedResident] = useState(null);
  const [issueView, setIssueView] = useState('list');
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const communityName =
    membership.community?.name || `Community #${membership.community_id}`;
  const isAdminOrOwner =
    membership.role === 'owner' || membership.role === 'admin';

  return (
    <View
      testID="community-workspace"
      style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
          },
        ]}>
        <View style={styles.topBarText}>
          <Text
            style={[
              typography.label,
              { color: colors.primary, textTransform: 'uppercase' },
            ]}>
            {membership.role}
          </Text>
          <Text style={[typography.h2, { color: colors.textPrimary }]}>
            {communityName}
          </Text>
        </View>
        <View style={styles.topBarActions}>
          {onOpenInbox ? (
            <AppButton
              testID="open-inbox-btn"
              title="Inbox"
              variant="ghost"
              size="sm"
              onPress={onOpenInbox}
              style={{ marginRight: spacing.xs }}
            />
          ) : null}
          <AppButton
            testID="switch-community-btn"
            title="Switch"
            variant="outline"
            size="sm"
            onPress={onSwitchCommunity}
            style={{ marginRight: spacing.sm }}
          />
          <AppButton
            testID="signout-btn"
            title="Sign Out"
            variant="ghost"
            size="sm"
            onPress={onSignOut}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { padding: spacing.xl }]}>
        {activeModule === 'notes' ? (
          selectedNoticeId !== null ? (
            <NoticeDetailScreen
              communityId={membership.community_id}
              noticeId={selectedNoticeId}
              onBack={() => setSelectedNoticeId(null)}
            />
          ) : (
            <NoticeFeedScreen
              communityId={membership.community_id}
              onSelectNotice={item => setSelectedNoticeId(item.id)}
            />
          )
        ) : null}

        {activeModule === 'events' ? (
          selectedEventId !== null ? (
            <EventDetailScreen
              communityId={membership.community_id}
              eventId={selectedEventId}
              onBack={() => setSelectedEventId(null)}
            />
          ) : (
            <EventListScreen
              communityId={membership.community_id}
              onSelectEvent={item => setSelectedEventId(item.id)}
            />
          )
        ) : null}

        {activeModule === 'issues' ? (
          issueView === 'report' ? (
            <ReportIssueScreen
              communityId={membership.community_id}
              onBack={() => setIssueView('list')}
              onCreated={created => {
                setSelectedIssueId(created.id);
                setIssueView('detail');
              }}
            />
          ) : issueView === 'detail' && selectedIssueId !== null ? (
            <IssueDetailScreen
              communityId={membership.community_id}
              issueId={selectedIssueId}
              membership={membership}
              user={user}
              onBack={() => {
                setSelectedIssueId(null);
                setIssueView('list');
              }}
            />
          ) : (
            <IssueListScreen
              communityId={membership.community_id}
              onOpenReport={() => setIssueView('report')}
              onSelectIssue={item => {
                setSelectedIssueId(item.id);
                setIssueView('detail');
              }}
            />
          )
        ) : null}

        {activeModule === 'tasks' ? (
          selectedTaskId !== null ? (
            <TaskDetailScreen
              communityId={membership.community_id}
              taskId={selectedTaskId}
              membership={membership}
              user={user}
              onBack={() => setSelectedTaskId(null)}
            />
          ) : (
            <TaskListScreen
              communityId={membership.community_id}
              onSelectTask={item => setSelectedTaskId(item.id)}
            />
          )
        ) : null}

        {activeModule === 'members' ? (
          selectedResident ? (
            <ResidentProfileScreen
              resident={selectedResident}
              onBack={() => setSelectedResident(null)}
            />
          ) : (
            <DirectoryScreen
              communityId={membership.community_id}
              onSelectResident={item => setSelectedResident(item)}
            />
          )
        ) : null}

        {activeModule === 'settings' ? (
          <View
            testID="module-settings"
            style={[
              styles.moduleCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.lg,
                padding: spacing.lg,
              },
            ]}>
            <Text style={[typography.h2, { color: colors.textPrimary }]}>
              Community Settings
            </Text>
            <Text
              style={[
                typography.body,
                { color: colors.textSecondary, marginTop: spacing.sm },
              ]}>
              {isAdminOrOwner
                ? `You have ${membership.role} permissions to manage ${communityName}.`
                : `You have member access in ${communityName}.`}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingVertical: spacing.sm,
            paddingHorizontal: spacing.md,
          },
        ]}>
        {MODULES.map(mod => {
          const isActive = activeModule === mod.key;
          return (
            <Pressable
              key={mod.key}
              testID={`tab-${mod.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => setActiveModule(mod.key)}
              style={[
                styles.tabItem,
                {
                  backgroundColor: isActive
                    ? colors.surfaceElevated
                    : 'transparent',
                  borderRadius: radii.md,
                  paddingVertical: spacing.sm,
                },
              ]}>
              <Text
                style={[
                  typography.label,
                  {
                    color: isActive ? colors.primary : colors.textSecondary,
                  },
                ]}>
                {mod.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBarText: {
    flex: 1,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  body: {
    flexGrow: 1,
  },
  moduleCard: {
    borderWidth: 1,
  },
  tabBar: {
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
  },
});
