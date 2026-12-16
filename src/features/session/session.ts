import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { data } from '@/data';

import { keys } from '../keys';
import { outbox } from '../offline/offline';
import { clearReturnTo } from './return-to';

/** Queries kept intact across auth changes (`me` updates in place; public & device-local queries are auth-independent). */
const PRESERVED_ON_AUTH_CHANGE = new Set(['me', 'public', 'remembered-house']);

function clearPrivateQueries(client: QueryClient) {
  client.removeQueries({
    predicate: (query) => {
      const root = query.queryKey[0];
      return typeof root !== 'string' || !PRESERVED_ON_AUTH_CHANGE.has(root);
    },
  });
}

export function useCurrentUser() {
  return useQuery({ queryKey: keys.me, queryFn: () => data.currentUser(), staleTime: Infinity });
}

/** Keeps TanStack Query auth and group caches synced with Supabase OAuth callbacks & session expiry. */
export function useAuthSync() {
  const client = useQueryClient();
  useEffect(() => {
    let active = true;
    let seq = 0;
    let prevUserId: string | null | undefined;
    const unsubscribe = data.subscribeAuth?.(() => {
      const run = ++seq;
      void data.currentUser().then(
        (user) => {
          if (!active || run !== seq) return;
          if (!user) {
            client.setQueryData(keys.me, null);
            clearPrivateQueries(client);
            prevUserId = null;
          } else {
            if (prevUserId && prevUserId !== user.id) {
              clearPrivateQueries(client);
            }
            client.setQueryData(keys.me, user);
            if (prevUserId !== user.id) {
              void client.invalidateQueries({ queryKey: keys.groups });
            }
            prevUserId = user.id;
          }
        },
        () => {
          // Ignore transient auth check failures; the next auth event or explicit sign-in will resync.
        },
      );
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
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
      client.setQueryData(keys.me, null);
      clearPrivateQueries(client);
    },
  });
}
