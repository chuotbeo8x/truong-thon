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
    mutationFn: (input: GroupInput & Partial<FundAccountInput>) => data.createGroup(input),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.groups }),
  });
}

export function useUpdateGroup(groupId: string) {
  return useGroupMutation(groupId, (input: GroupInput) => data.updateGroup(groupId, input));
}

export function useConfirmHouseholdNotice(groupId: string) {
  return useGroupMutation(groupId, () => data.confirmHouseholdNotice(groupId));
}

export function useUpdateFundAccount(groupId: string) {
  return useGroupMutation(groupId, (input: FundAccountInput) => data.updateFundAccount(groupId, input));
}

export function useRotatePublicSlug(groupId: string) {
  return useGroupMutation(groupId, () => data.rotatePublicSlug(groupId));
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

export function useDeletedGroups() {
  return useQuery({ queryKey: keys.deletedGroups, queryFn: () => data.listDeletedGroups() });
}

export function useRestoreGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (groupId: string) => data.restoreGroup(groupId),
    onSettled: () => client.invalidateQueries({ queryKey: keys.groups }),
  });
}

export function useHelperInvite(token: string) {
  return useQuery({ queryKey: keys.helperInvite(token), queryFn: () => data.getHelperInvite(token), retry: false });
}

export function useAcceptHelperInvite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ token, displayName }: { token: string; displayName: string }) =>
      data.acceptHelperInvite(token, displayName),
    onSettled: () => client.invalidateQueries(),
  });
}

export function useLeadershipOffer(groupId: string) {
  return useQuery({ queryKey: keys.leadershipOffer(groupId), queryFn: () => data.getLeadershipOffer(groupId) });
}

export function useOfferLeadership(groupId: string) {
  return useGroupMutation(groupId, (helperId: string) => data.offerLeadership(groupId, helperId));
}

export function useCancelLeadershipOffer(groupId: string) {
  return useGroupMutation(groupId, () => data.cancelLeadershipOffer(groupId));
}

export function useLeadershipInvite(token: string) {
  return useQuery({
    queryKey: keys.leadershipInvite(token),
    queryFn: () => data.getLeadershipInvite(token),
    retry: false,
  });
}

export function useAcceptLeadership() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => data.acceptLeadership(token),
    onSettled: () => client.invalidateQueries(),
  });
}

/** Sample data only: start over with the sample group as it was, you as its leader. */
export function useResetSample() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await data.resetSample?.();
    },
    onSettled: () => client.invalidateQueries(),
  });
}
