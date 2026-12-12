import { useQuery } from '@tanstack/react-query';

import type { NoticeInput } from '@/core';
import { data } from '@/data';

import { keys } from '../keys';
import { useGroupMutation } from '../use-group-mutation';

export function useNotices(groupId: string) {
  return useQuery({ queryKey: keys.notices(groupId), queryFn: () => data.listNotices(groupId) });
}

export function useNotice(groupId: string, noticeId: string) {
  return useQuery({ queryKey: keys.notice(groupId, noticeId), queryFn: () => data.getNotice(groupId, noticeId) });
}

export function useCreateNotice(groupId: string) {
  return useGroupMutation(groupId, (input: NoticeInput) => data.createNotice(groupId, input));
}

export function useToldInPerson(groupId: string, noticeId: string) {
  return useGroupMutation(groupId, ({ householdId, told }: { householdId: string; told: boolean }) =>
    data.setToldInPerson(groupId, noticeId, householdId, told),
  );
}
