import { useQuery } from '@tanstack/react-query';

import type { FamilyEventInput } from '@/core';
import { data, type RemovedFamilyEvent } from '@/data';

import { keys } from '../keys';
import { useGroupMutation } from '../use-group-mutation';

export function useFamilyEvents(groupId: string) {
  return useQuery({ queryKey: keys.familyEvents(groupId), queryFn: () => data.listFamilyEvents(groupId) });
}

export function useCreateFamilyEvent(groupId: string) {
  return useGroupMutation(groupId, (input: { value: FamilyEventInput; expenseNote: string }) =>
    data.createFamilyEvent(groupId, input.value, input.expenseNote),
  );
}

export function useDeleteFamilyEvent(groupId: string) {
  return useGroupMutation(groupId, (eventId: string) => data.deleteFamilyEvent(groupId, eventId));
}

export function useRestoreFamilyEvent(groupId: string) {
  return useGroupMutation(groupId, (removed: RemovedFamilyEvent) => data.restoreFamilyEvent(groupId, removed));
}
