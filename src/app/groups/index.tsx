import { router } from 'expo-router';
import { LogOut, Users } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LIMITS } from '@/core';
import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  IconTile,
  PressableCard,
  QueryState,
  Screen,
  Text,
} from '@/components/ui';
import { useMyGroups } from '@/features/groups/groups';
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
    </Screen>
  );
}
