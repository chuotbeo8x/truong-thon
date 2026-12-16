import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import {
  Badge,
  Button,
  EmptyState,
  ListGroup,
  QueryState,
  Screen,
  Section,
  Separator,
  Sheet,
  Text,
  useToast,
} from '@/components/ui';
import { LIMITS, can, sortByHouseNumber, type DutyTurn } from '@/core';
import type { DutyRoster, HouseholdRow } from '@/data';
import { TurnHouses, useRosterLine } from '@/features/community/cards';
import {
  turnOrder,
  useChangeDutyTurn,
  useDeleteRoster,
  useDutySchedule,
  useRestoreRoster,
  useRosters,
  useSetDutyDone,
} from '@/features/community/duty';
import { HouseGrid } from '@/features/community/house-grid';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { ShareButton } from '@/features/share/share-button';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { formatWeekdayDate } from '@/lib/format';
import { publicPageUrl } from '@/lib/links';

export default function RosterScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const { rosterId } = useLocalSearchParams<{ rosterId: string }>();
  const rosters = useRosters(groupId);
  const households = useHouseholds(groupId);
  const roster = rosters.data?.find((r) => r.id === rosterId);
  return (
    <Screen title={roster?.name ?? t('duty.title')} back backTo={`/g/${groupId}/community`}>
      <QueryState query={rosters}>
        {() =>
          roster ? (
            <QueryState query={households}>{(rows) => <RosterBody roster={roster} households={rows} />}</QueryState>
          ) : (
            <EmptyState message={t('notFound', { ns: 'errors' })} />
          )
        }
      </QueryState>
    </Screen>
  );
}

function RosterBody({ roster, households }: { roster: DutyRoster; households: HouseholdRow[] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const role = group.data?.role ?? null;
  const line = useRosterLine();
  const remove = useDeleteRoster(groupId);
  const restore = useRestoreRoster(groupId);
  const order = useMemo(() => turnOrder(households, roster.skipIds), [households, roster.skipIds]);
  const { past, upcoming } = useDutySchedule(roster, order, { past: 2, upcoming: 8 });
  const [openOn, setOpenOn] = useState<string | null>(null);
  const houseNo = useMemo(() => {
    const byId = new Map(households.map((h) => [h.id, h.houseNo]));
    return (ids: readonly string[]) => ids.map((id) => byId.get(id)).filter((n): n is string => !!n);
  }, [households]);
  const skipped = households.filter((h) => roster.skipIds.includes(h.id));
  const mayManage = can(role, 'duty.manage');
  const opened = [...past, ...upcoming].find((turn) => turn.on === openOn) ?? null;

  const shareText = [
    roster.name,
    ...upcoming.slice(0, 3).map((turn) => `${formatWeekdayDate(turn.on)}: ${houseNo(turn.householdIds).join(', ')}`),
  ].join('\n');

  const doDelete = () =>
    remove.mutate(roster.id, {
      onSuccess: () => {
        toast(t('duty.deleted'), { action: { label: t('actions.undo'), onPress: () => restore.mutate(roster) } });
        router.replace({ pathname: '/g/[groupId]/community', params: { groupId } });
      },
    });

  return (
    <>
      <View className="gap-3">
        <Text variant="caption">{line(roster)}</Text>
        <Text variant="muted">
          {skipped.length
            ? t('duty.skippedLine', { count: skipped.length, houses: sortByHouseNumber(skipped).map((h) => h.houseNo).join(', ') })
            : t('duty.everyHouse', { count: order.length })}
        </Text>
        {group.data && order.length ? (
          <ShareButton url={publicPageUrl(group.data.slug)} text={shareText} />
        ) : null}
        {mayManage ? (
          <Button
            variant="secondary"
            label={t('duty.edit')}
            onPress={() =>
              router.push({ pathname: '/g/[groupId]/duty/[rosterId]/edit', params: { groupId, rosterId: roster.id } })
            }
          />
        ) : null}
      </View>
      {order.length === 0 ? (
        <EmptyState message={t('duty.noOrder')} />
      ) : (
        <>
          <Section title={t('duty.upcoming')}>
            <TurnList turns={upcoming} houseNo={houseNo} onOpen={mayManage ? setOpenOn : undefined} />
          </Section>
          {past.length ? (
            <Section title={t('duty.past')}>
              <TurnList turns={past} houseNo={houseNo} onOpen={mayManage ? setOpenOn : undefined} />
            </Section>
          ) : null}
        </>
      )}
      {can(role, 'duty.delete') ? (
        <Button variant="ghost" label={t('duty.delete')} loading={remove.isPending} onPress={doDelete} />
      ) : null}
      <TurnSheet
        key={openOn ?? 'none'}
        roster={roster}
        turn={opened}
        households={households}
        houseNo={houseNo}
        onClose={() => setOpenOn(null)}
      />
    </>
  );
}

function TurnList({
  turns,
  houseNo,
  onOpen,
}: {
  turns: DutyTurn[];
  houseNo: (ids: readonly string[]) => string[];
  onOpen?: (on: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <ListGroup>
      {turns.map((turn, index) => (
        <View key={turn.on}>
          {index > 0 ? <Separator /> : null}
          <Pressable
            disabled={!onOpen}
            accessibilityRole={onOpen ? 'button' : undefined}
            accessibilityLabel={`${formatWeekdayDate(turn.on)}: ${houseNo(turn.householdIds).join(', ')}`}
            onPress={() => onOpen?.(turn.on)}
            className="min-h-14 gap-2 px-4 py-3 active:bg-primary/5"
          >
            <View className="flex-row items-center gap-2">
              <Text className="flex-1 font-semibold">{formatWeekdayDate(turn.on)}</Text>
              {turn.changed ? <Badge label={t('duty.changed')} tone="warning" /> : null}
              {turn.done ? <Badge label={t('duty.done')} tone="success" /> : null}
            </View>
            <TurnHouses houseNos={houseNo(turn.householdIds)} />
          </Pressable>
        </View>
      ))}
    </ListGroup>
  );
}

/** One turn: mark it done, or swap the houses on it (a house is away that week). */
function TurnSheet({
  roster,
  turn,
  households,
  houseNo,
  onClose,
}: {
  roster: DutyRoster;
  turn: DutyTurn | null;
  households: HouseholdRow[];
  houseNo: (ids: readonly string[]) => string[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const change = useChangeDutyTurn(groupId, roster.id);
  const setDone = useSetDutyDone(groupId, roster.id);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>(() => (turn ? [...turn.householdIds] : []));
  const sorted = useMemo(() => sortByHouseNumber(households), [households]);
  if (!turn) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const error = change.error ?? setDone.error;

  return (
    <Sheet open onClose={onClose} title={t('duty.turnOn', { date: formatWeekdayDate(turn.on) })}>
      {editing ? (
        <>
          <Text variant="muted">{t('duty.pickHouses', { count: roster.housesPerTurn })}</Text>
          <HouseGrid
            label={t('duty.changeHouses')}
            houses={sorted}
            selected={picked}
            onToggle={(id) => {
              if (picked.includes(id)) {
                setPicked(picked.filter((x) => x !== id));
                return;
              }
              if (picked.length >= LIMITS.housesPerTurnMax) {
                const message = errorText('validation.housesPerTurn');
                if (message) toast(message);
                return;
              }
              setPicked([...picked, id]);
            }}
          />
          <Button
            label={t('actions.save')}
            disabled={picked.length === 0}
            loading={change.isPending}
            onPress={() =>
              change.mutate(
                { on: turn.on, householdIds: picked },
                {
                  onSuccess: () => {
                    toast(t('duty.changedToast'));
                    onClose();
                  },
                },
              )
            }
          />
          <Button variant="ghost" label={t('actions.cancel')} onPress={() => setEditing(false)} />
        </>
      ) : (
        <>
          <TurnHouses houseNos={houseNo(turn.householdIds)} size="md" />
          {turn.done ? (
            <Button
              variant="secondary"
              label={t('duty.undoDone')}
              loading={setDone.isPending}
              onPress={() => setDone.mutate({ on: turn.on, householdIds: null }, { onSuccess: onClose })}
            />
          ) : (
            <Button
              label={t('duty.markDone')}
              loading={setDone.isPending}
              onPress={() =>
                setDone.mutate(
                  { on: turn.on, householdIds: turn.householdIds },
                  {
                    onSuccess: () => {
                      toast(t('duty.doneToast'), {
                        action: {
                          label: t('actions.undo'),
                          onPress: () => setDone.mutate({ on: turn.on, householdIds: null }),
                        },
                      });
                      onClose();
                    },
                  },
                )
              }
            />
          )}
          {!turn.done ? (
            <Button variant="secondary" label={t('duty.changeHouses')} onPress={() => setEditing(true)} />
          ) : null}
          {turn.changed && !turn.done ? (
            <Button
              variant="ghost"
              label={t('duty.resetChange')}
              loading={change.isPending}
              onPress={() => change.mutate({ on: turn.on, householdIds: null }, { onSuccess: onClose })}
            />
          ) : null}
        </>
      )}
      {error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(error).key)}
        </Text>
      ) : null}
    </Sheet>
  );
}
