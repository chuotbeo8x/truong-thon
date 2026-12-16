import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { data } from '@/data';
import { STORAGE_KEYS, storage } from '@/lib/storage';

import { keys } from '../keys';

export function usePublicPage(slug: string) {
  return useQuery({ queryKey: keys.publicPage(slug), queryFn: () => data.getPublicPage(slug) });
}

export function usePublicHouses(slug: string) {
  return useQuery({ queryKey: keys.publicHouses(slug), queryFn: () => data.listPublicHouses(slug) });
}

export function usePublicCollection(slug: string, collectionId: string) {
  return useQuery({
    queryKey: keys.publicCollection(slug, collectionId),
    queryFn: () => data.getPublicCollection(slug, collectionId),
  });
}

export function useAckNotice(slug: string, noticeId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { householdId: string; lastFour: string; consent: boolean }) =>
      data.ackNotice(slug, noticeId, input.householdId, input.lastFour, input.consent),
    onSuccess: (result) => {
      if (result.status === 'ok') void client.invalidateQueries();
    },
  });
}

/** The house this phone picked last time on this group's page, so next time is one tap shorter. */
export function useRememberedHouse(slug: string) {
  const client = useQueryClient();
  const key = ['remembered-house', slug];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      try {
        return await storage.get<string>(STORAGE_KEYS.rememberedHouse(slug));
      } catch {
        return null;
      }
    },
    staleTime: Infinity,
  });
  const remember = (householdId: string) => {
    client.setQueryData(key, householdId);
    storage.set(STORAGE_KEYS.rememberedHouse(slug), householdId).catch(() => {});
  };
  return { householdId: query.data ?? null, remember };
}
