import { useQuery } from '@tanstack/react-query';

import type { HouseholdInput } from '@/core';
import { data, type HouseholdRow, type ImportItem } from '@/data';

import { keys } from '../keys';
import { useGroupMutation } from '../use-group-mutation';

export function useHouseholds(groupId: string) {
  return useQuery({ queryKey: keys.households(groupId), queryFn: () => data.listHouseholds(groupId) });
}

export function useSaveHousehold(groupId: string, householdId: string | null) {
  return useGroupMutation(groupId, (input: HouseholdInput) => data.saveHousehold(groupId, householdId, input));
}

export function useDeleteHousehold(groupId: string) {
  return useGroupMutation(groupId, (householdId: string) => data.deleteHousehold(groupId, householdId));
}

export function useRestoreHousehold(groupId: string) {
  return useGroupMutation(groupId, (household: HouseholdRow) => data.restoreHousehold(groupId, household));
}

export function useImportHouseholds(groupId: string) {
  return useGroupMutation(groupId, (items: ImportItem[]) => data.importHouseholds(groupId, items));
}
