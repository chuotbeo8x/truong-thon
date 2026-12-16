import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { data } from '@/data';

import { keys } from '../keys';
import { outbox } from '../offline/offline';
import { clearReturnTo } from './return-to';

export function useCurrentUser() {
  return useQuery({ queryKey: keys.me, queryFn: () => data.currentUser(), staleTime: Infinity });
}

/** Keeps TanStack Query auth and group caches synced with Supabase OAuth callbacks & session expiry. */
export function useAuthSync() {
  const client = useQueryClient();
  useEffect(() => {
    return data.subscribeAuth?.(() => {
      void data.currentUser().then((user) => {
        if (!user) {
          client.clear();
          client.setQueryData(keys.me, null);
        } else {
          client.setQueryData(keys.me, user);
          void client.invalidateQueries({ queryKey: keys.groups });
        }
      });
    });
  }, [client]);
}

export function useSignIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => data.signIn(),
    onSuccess: (user) => client.setQueryData(keys.me, user),
  });
}

export function useSignOut() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await outbox.clear();
      await clearReturnTo();
      await data.signOut();
    },
    onSuccess: () => {
      client.clear();
      client.setQueryData(keys.me, null);
    },
  });
}
