import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { FundAccountInput, GroupInput } from '@/core';
import { data, type Helper } from '@/data';

import { keys } from '../keys';
import { useGroupMutation } from '../use-group-mutation';

export function useMyGroups() {
  return useQuery({ queryKey: keys.groups, queryFn: () => data.listMyGroups() });
}

export function useGroup(groupId: string) {
  return useQuery({ queryKey: keys.group(groupId), queryFn: () => data.getGroup(groupId) });
}

export function useCreateGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: GroupInput & FundAccountInput) => data.createGroup(input),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.groups }),
  });
}

export function useUpdateGroup(groupId: string) {
  return useGroupMutation(groupId, (input: GroupInput) => data.updateGroup(groupId, input));
}

export function useUpdateFundAccount(groupId: string) {
  return useGroupMutation(groupId, (input: FundAccountInput) => data.updateFundAccount(groupId, input));
}

export function useDeleteGroup(groupId: string) {
  return useGroupMutation(groupId, (typedName: string) => data.deleteGroup(groupId, typedName));
}

export function useHelpers(groupId: string) {
  return useQuery({ queryKey: keys.helpers(groupId), queryFn: () => data.listHelpers(groupId) });
}

export function useInviteLink(groupId: string) {
  return useMutation({ mutationFn: () => data.createInviteLink(groupId) });
}

export function useRemoveHelper(groupId: string) {
  return useGroupMutation(groupId, (helperId: string) => data.removeHelper(groupId, helperId));
}

export function useRestoreHelper(groupId: string) {
  return useGroupMutation(groupId, (helper: Helper) => data.restoreHelper(groupId, helper));
}
