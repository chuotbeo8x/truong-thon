import { router } from 'expo-router';
import { BookHeart, BrushCleaning, Flower2, PartyPopper, Plus, Vote } from '@/components/ui/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  EmptyState,
  ListGroup,
  ListItem,
  QueryState,
  Section,
  Separator,
  Sheet,
  Text,
  useToast,
} from '@/components/ui';
import { can } from '@/core';
import type { DutyRoster, FamilyEvent, HouseholdRow } from '@/data';
import { PollCard, RosterCard } from '@/features/community/cards';
import { turnOrder, useDutySchedule, useRosters } from '@/features/community/duty';
import { useDeleteFamilyEvent, useFamilyEvents, useRestoreFamilyEvent } from '@/features/community/family';
import { usePolls } from '@/features/community/polls';
import { GroupTabScreen } from '@/features/groups/group-screen';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { formatDate, formatMoney } from '@/lib/format';

/** "Việc chung": questions for every house, duty turns and the book of hiếu hỉ (docs/features/viec-chung.md). */
export default function CommunityTab() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const role = group.data?.role ?? null;
  const polls = usePolls(groupId);
  const rosters = useRosters(groupId);
  const events = useFamilyEvents(groupId);
  const households = useHouseholds(groupId);
  const [openEvent, setOpenEvent] = useState<FamilyEvent | null>(null);

  const newPoll = () => router.push({ pathname: '/g/[groupId]/poll/new', params: { groupId } });
  const newRoster = () => router.push({ pathname: '/g/[groupId]/duty/new', params: { groupId } });
  const newEvent = () => router.push({ pathname: '/g/[groupId]/family/new', params: { groupId } });

  return (
    <GroupTabScreen title={t('tabs.community')}>
      <Section
        title={t('poll.listTitle')}
        right={
          can(role, 'poll.create') && polls.data?.length ? <AddButton label={t('poll.new')} onPress={newPoll} /> : null
        }
      >
        <QueryState query={polls}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                icon={Vote}
                kind="poll"
                message={t('poll.empty')}
                actions={can(role, 'poll.create') ? [{ label: t('poll.new'), onPress: newPoll }] : []}
              />
            ) : (
              <View className="gap-3">
                {list.map((p) => (
                  <PollCard
                    key={p.id}
                    poll={p}
                    onPress={() => router.push({ pathname: '/g/[groupId]/poll/[pollId]', params: { groupId, pollId: p.id } })}
                  />
                ))}
              </View>
            )
          }
        </QueryState>
      </Section>

      <Section
        title={t('duty.listTitle')}
        right={
          can(role, 'duty.manage') && rosters.data?.length ? (
            <AddButton label={t('duty.new')} onPress={newRoster} />
          ) : null
        }
      >
        <QueryState query={rosters}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                icon={BrushCleaning}
                kind="duty"
                message={t('duty.empty')}
                actions={can(role, 'duty.manage') ? [{ label: t('duty.new'), onPress: newRoster }] : []}
              />
            ) : (
              <View className="gap-3">
                {list.map((r) => (
                  <RosterWithNextTurn
                    key={r.id}
                    roster={r}
                    households={households.data ?? []}
                    onPress={() =>
                      router.push({ pathname: '/g/[groupId]/duty/[rosterId]', params: { groupId, rosterId: r.id } })
                    }
                  />
                ))}
              </View>
            )
          }
        </QueryState>
      </Section>

      <Section
        title={t('family.listTitle')}
        right={
          can(role, 'family.record') && events.data?.length ? (
            <AddButton label={t('family.new')} onPress={newEvent} />
          ) : null
        }
      >
        <QueryState query={events}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                icon={BookHeart}
                kind="family"
                message={t('family.empty')}
                actions={can(role, 'family.record') ? [{ label: t('family.new'), onPress: newEvent }] : []}
              />
            ) : (
              <>
                <Text variant="muted">{t('family.privateHint')}</Text>
                <ListGroup>
                  {list.map((e, index) => (
                    <View key={e.id}>
                      {index > 0 ? <Separator /> : null}
                      <FamilyRow event={e} onPress={() => setOpenEvent(e)} />
                    </View>
                  ))}
                </ListGroup>
              </>
            )
          }
        </QueryState>
      </Section>

      <FamilySheet groupId={groupId} event={openEvent} mayDelete={can(role, 'family.delete')} onClose={() => setOpenEvent(null)} />
    </GroupTabScreen>
  );
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return <Button size="sm" variant="ghost" icon={Plus} label={label} onPress={onPress} />;
}

function RosterWithNextTurn({
  roster,
  households,
  onPress,
}: {
  roster: DutyRoster;
  households: HouseholdRow[];
  onPress: () => void;
}) {
  const order = useMemo(() => turnOrder(households, roster.skipIds), [households, roster.skipIds]);
  const { upcoming } = useDutySchedule(roster, order, { past: 0, upcoming: 1 });
  const next = upcoming[0];
  const houseNo = (id: string) => households.find((h) => h.id === id)?.houseNo;
  return (
    <RosterCard
      roster={roster}
      next={
        next && households.length
          ? { on: next.on, houseNos: next.householdIds.map(houseNo).filter((n): n is string => !!n) }
          : null
      }
      onPress={onPress}
    />
  );
}

function FamilyRow({ event, onPress }: { event: FamilyEvent; onPress: () => void }) {
  const { t } = useTranslation();
  const parts = [formatDate(event.happenedOn)];
  if (event.amount !== null) parts.push(formatMoney(event.amount));
  return (
    <ListItem
      house={event.houseNo}
      title={event.note || t(`family.kind.${event.kind}`)}
      subtitle={`${t(`family.kind.${event.kind}`)} · ${parts.join(' · ')}`}
      onPress={onPress}
    />
  );
}

function FamilySheet({
  groupId,
  event,
  mayDelete,
  onClose,
}: {
  groupId: string;
  event: FamilyEvent | null;
  mayDelete: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const remove = useDeleteFamilyEvent(groupId);
  const restore = useRestoreFamilyEvent(groupId);
  const doDelete = (e: FamilyEvent) =>
    remove.mutate(e.id, {
      onSuccess: (removed) => {
        onClose();
        toast(t('family.deleted'), { action: { label: t('actions.undo'), onPress: () => restore.mutate(removed) } });
      },
    });
  return (
    <Sheet open={!!event} onClose={onClose} title={event ? t(`family.kind.${event.kind}`) : ''}>
      {event ? (
        <>
          <ListItem
            house={event.houseNo}
            icon={event.kind === 'mourning' ? Flower2 : PartyPopper}
            title={t('family.houseLine', { houseNo: event.houseNo })}
            subtitle={formatDate(event.happenedOn)}
          />
          {event.note ? <Text>{event.note}</Text> : null}
          {event.amount !== null ? (
            <Text className="font-semibold">
              {t(event.expenseId ? 'family.amountFromFund' : 'family.amountGiven', { amount: formatMoney(event.amount) })}
            </Text>
          ) : null}
          {mayDelete ? (
            <Button
              variant="secondary"
              label={event.expenseId ? t('family.deleteWithExpense') : t('family.delete')}
              loading={remove.isPending}
              onPress={() => doDelete(event)}
            />
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}
