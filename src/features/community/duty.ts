import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { dutySchedule, sortByHouseNumber, type DutyRule, type DutyTurn, type DutyTurnRecord, type RosterInput } from '@/core';
import { data, type DutyRoster, type HouseholdRow } from '@/data';
import { todayIso } from '@/lib/dates';

import { keys } from '../keys';
import { useGroupMutation } from '../use-group-mutation';

export function useRosters(groupId: string) {
  return useQuery({ queryKey: keys.rosters(groupId), queryFn: () => data.listRosters(groupId) });
}

export function useSaveRoster(groupId: string, rosterId: string | null) {
  return useGroupMutation(groupId, (input: RosterInput) => data.saveRoster(groupId, rosterId, input));
}

export function useChangeDutyTurn(groupId: string, rosterId: string) {
  return useGroupMutation(groupId, (input: { on: string; householdIds: string[] | null }) =>
    data.changeDutyTurn(groupId, rosterId, input.on, input.householdIds),
  );
}

export function useSetDutyDone(groupId: string, rosterId: string) {
  return useGroupMutation(groupId, (input: { on: string; householdIds: string[] | null }) =>
    data.setDutyDone(groupId, rosterId, input.on, input.householdIds),
  );
}

export function useDeleteRoster(groupId: string) {
  return useGroupMutation(groupId, (rosterId: string) => data.deleteRoster(groupId, rosterId));
}

export function useRestoreRoster(groupId: string) {
  return useGroupMutation(groupId, (roster: DutyRoster) => data.restoreRoster(groupId, roster));
}

/** House ids in turn order: house-number order, skipped houses left out. */
export function turnOrder(households: readonly HouseholdRow[], skipIds: readonly string[]): string[] {
  return sortByHouseNumber(households.filter((h) => !skipIds.includes(h.id))).map((h) => h.id);
}

/** Past and upcoming turns of one roster, worked out the same way for leaders and households. */
export function useDutySchedule(
  roster: (DutyRule & { changes: DutyTurnRecord[]; done: DutyTurnRecord[] }) | undefined,
  order: readonly string[],
  { past, upcoming }: { past: number; upcoming: number },
): { past: DutyTurn[]; upcoming: DutyTurn[] } {
  const today = todayIso();
  return useMemo(
    () => (roster ? dutySchedule(roster, order, today, roster, { past, upcoming }) : { past: [], upcoming: [] }),
    [roster, order, today, past, upcoming],
  );
}
