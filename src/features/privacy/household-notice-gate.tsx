import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, QueryState, Screen, Section, Text } from '@/components/ui';
import { can } from '@/core';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';

import { NoticeConfirm } from './notice-confirm';

/**
 * Before the first household goes in, the leader confirms the households were told what the group keeps.
 * Once confirmed, the screen inside shows as usual.
 */
export function HouseholdNoticeGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  return (
    <QueryState query={group}>
      {(g) =>
        g.householdNotice ? (
          children
        ) : (
          <Screen title={t('householdNotice.title')} back backTo={`/g/${groupId}/households`}>
            <Section>
              <Text>{t('householdNotice.body')}</Text>
              <Button
                variant="ghost"
                label={t('householdNotice.openPage')}
                onPress={() => router.push({ pathname: '/g/[groupId]/settings/privacy', params: { groupId } })}
              />
            </Section>
            <Section>
              {can(g.role, 'group.edit') ? (
                <NoticeConfirm groupId={groupId} label={t('householdNotice.continue')} />
              ) : (
                <Text variant="muted">{t('householdNotice.leaderNeeded')}</Text>
              )}
            </Section>
          </Screen>
        )
      }
    </QueryState>
  );
}
