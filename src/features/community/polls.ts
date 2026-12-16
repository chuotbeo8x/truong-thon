import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { PollInput } from '@/core';
import { data } from '@/data';

import { keys } from '../keys';
import { useGroupMutation } from '../use-group-mutation';

export function usePolls(groupId: string) {
  return useQuery({ queryKey: keys.polls(groupId), queryFn: () => data.listPolls(groupId) });
}

export function usePoll(groupId: string, pollId: string) {
  return useQuery({ queryKey: keys.poll(groupId, pollId), queryFn: () => data.getPoll(groupId, pollId) });
}

export function useCreatePoll(groupId: string) {
  return useGroupMutation(groupId, (input: PollInput) => data.createPoll(groupId, input));
}

export function useSetPollClosed(groupId: string, pollId: string) {
  return useGroupMutation(groupId, (closed: boolean) => data.setPollClosed(groupId, pollId, closed));
}

export function useRecordVoteInPerson(groupId: string, pollId: string) {
  return useGroupMutation(groupId, (input: { householdId: string; option: number | null }) =>
    data.recordVoteInPerson(groupId, pollId, input.householdId, input.option),
  );
}

export function useDeletePoll(groupId: string) {
  return useGroupMutation(groupId, (pollId: string) => data.deletePoll(groupId, pollId));
}

/** A household's answer on the public page, confirmed by the last 4 digits of its phone. */
export function useVotePoll(slug: string, pollId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { householdId: string; option: number; lastFour: string; consent: boolean }) =>
      data.votePoll(slug, pollId, input.householdId, input.option, input.lastFour, input.consent),
    onSuccess: (result) => {
      if (result.status === 'ok') void client.invalidateQueries();
    },
  });
}
