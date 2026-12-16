import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { NoticeInput } from '@/core';
import { data, type NoticeDetail } from '@/data';
import { withPendingNotice } from '@/data/outbox';

import { keys } from '../keys';
import { newClientId, sendOrKeep, useOutbox } from '../offline/offline';
import { useGroupMutation } from '../use-group-mutation';

export function useNotices(groupId: string) {
  return useQuery({ queryKey: keys.notices(groupId), queryFn: () => data.listNotices(groupId) });
}

/** One notice, with "told in person" marks made offline on this phone shown as not sent yet. */
export function useNotice(groupId: string, noticeId: string) {
  const pending = useOutbox();
  const select = useCallback((detail: NoticeDetail) => withPendingNotice(detail, pending), [pending]);
  return useQuery({
    queryKey: keys.notice(groupId, noticeId),
    queryFn: () => data.getNotice(groupId, noticeId),
    select,
  });
}

export function useCreateNotice(groupId: string) {
  return useGroupMutation(groupId, (input: NoticeInput) => data.createNotice(groupId, input));
}

export function useUpdateNotice(groupId: string, noticeId: string) {
  return useGroupMutation(groupId, (input: NoticeInput) => data.updateNotice(groupId, noticeId, input));
}

export function useDeleteNotice(groupId: string) {
  return useGroupMutation(groupId, (noticeId: string) => data.deleteNotice(groupId, noticeId));
}

export function useToldInPerson(groupId: string, noticeId: string) {
  return useGroupMutation(groupId, ({ householdId, told }: { householdId: string; told: boolean }) =>
    sendOrKeep(
      { kind: 'told', clientId: newClientId(), groupId, noticeId, householdId, told, at: new Date().toISOString() },
      () => data.setToldInPerson(groupId, noticeId, householdId, told),
    ),
  );
}
