import { router } from 'expo-router';
import { ArchiveRestore, LogOut, Users } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LIMITS } from '@/core';
import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  IconTile,
  ListGroup,
  ListItem,
  PressableCard,
  QueryState,
  Screen,
  Section,
  Separator,
  Text,
  useToast,
} from '@/components/ui';
import type { DeletedGroup } from '@/data';
import { useDeletedGroups, useMyGroups, useRestoreGroup } from '@/features/groups/groups';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { useSignOut } from '@/features/session/session';

export default function MyGroupsScreen() {
  const { t } = useTranslation();
  const groups = useMyGroups();
  const signOut = useSignOut();
  const full = (groups.data?.length ?? 0) >= LIMITS.groupsPerUser;
  const create = () => router.push('/groups/new');

  return (
    <Screen
      title={t('groups.title')}
      brand
      right={
        <IconButton
          icon={LogOut}
          tone="onBrand"
          label={t('actions.signOut')}
          onPress={() => signOut.mutate(undefined, { onSuccess: () => router.replace('/') })}
        />
      }
      footer={
        groups.data && groups.data.length > 0 ? (
          <>
            {full ? <Text variant="muted">{t('limitGroups', { ns: 'errors' })}</Text> : null}
            <Button label={t('groups.new')} disabled={full} onPress={create} />
          </>
        ) : null
      }
    >
      <QueryState query={groups}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState
              icon={Users}
              kind="group"
              message={t('groups.empty')}
              actions={[{ label: t('groups.new'), onPress: create }]}
            />
          ) : (
            <View className="gap-3">
              {list.map((group) => (
                <PressableCard
                  key={group.id}
                  accessibilityLabel={group.name}
                  onPress={() => router.push({ pathname: '/g/[groupId]/notices', params: { groupId: group.id } })}
                >
                  <View className="flex-row items-start gap-3">
                    <IconTile icon={Users} kind="group" />
                    <View className="flex-1 gap-0.5">
                      <Text variant="heading">{group.name}</Text>
                      <Text variant="muted">
                        {[group.area, t('household.count', { count: group.householdCount })]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <Badge
                      label={group.role === 'leader' ? t('roles.leader') : t('roles.helper')}
                      tone={group.role === 'leader' ? 'primary' : 'neutral'}
                    />
                  </View>
                </PressableCard>
              ))}
            </View>
          )
        }
      </QueryState>
      <DeletedGroups />
    </Screen>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysLeft(group: DeletedGroup, now = Date.now()): number {
  return Math.max(1, Math.ceil((new Date(group.purgeOn).getTime() - now) / DAY_MS));
}

/** Groups the leader deleted in the last 30 days, each with a way to bring it back. */
function DeletedGroups() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const deleted = useDeletedGroups();
  const restore = useRestoreGroup();
  if (!deleted.data || deleted.data.length === 0) return null;
  return (
    <Section title={t('groups.deletedTitle')}>
      <ListGroup>
        {deleted.data.map((g, index) => (
          <View key={g.id}>
            {index > 0 ? <Separator /> : null}
            <ListItem
              icon={ArchiveRestore}
              title={g.name}
              subtitle={t('groups.daysLeft', { count: daysLeft(g) })}
              right={
                <Button
                  size="sm"
                  variant="secondary"
                  label={t('groups.restore')}
                  loading={restore.isPending && restore.variables === g.id}
                  disabled={restore.isPending}
                  onPress={() =>
                    restore.mutate(g.id, { onSuccess: () => toast(t('groups.restored', { name: g.name })) })
                  }
                />
              }
            />
          </View>
        ))}
      </ListGroup>
      {restore.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(restore.error).key)}
        </Text>
      ) : null}
    </Section>
  );
}
