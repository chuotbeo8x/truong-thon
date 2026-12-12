import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { data } from '@/data';

import { keys } from '../keys';

export function useCurrentUser() {
  return useQuery({ queryKey: keys.me, queryFn: () => data.currentUser(), staleTime: Infinity });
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
    mutationFn: () => data.signOut(),
    onSuccess: () => {
      client.clear();
      client.setQueryData(keys.me, null);
    },
  });
}
