import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { data, type PushSubscriptionTarget, type RecentGroup } from '@/data';
import { getFirebase } from '@/lib/firebase';
import { pushSupportStatus, subscribeWebPush, type PushSupportStatus } from '@/lib/push';
import { STORAGE_KEYS, storage } from '@/lib/storage';

import { keys } from '../keys';

const MAX_RECENT_GROUPS = 5;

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

/** Recent group pages opened on this device, ordered most-recent first. */
export function useRecentGroups() {
  return useQuery({
    queryKey: ['recent-groups'],
    queryFn: async () => {
      try {
        const list = await storage.get<RecentGroup[]>(STORAGE_KEYS.recentGroups);
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },
    staleTime: Infinity,
  });
}

export async function rememberVisitedGroup(
  client: QueryClient,
  group: Omit<RecentGroup, 'visitedAt'>,
): Promise<void> {
  try {
    const existing = (await storage.get<RecentGroup[]>(STORAGE_KEYS.recentGroups)) ?? [];
    const next: RecentGroup[] = [
      { ...group, visitedAt: new Date().toISOString() },
      ...existing.filter((item) => item.slug !== group.slug),
    ].slice(0, MAX_RECENT_GROUPS);
    client.setQueryData(['recent-groups'], next);
    await storage.set(STORAGE_KEYS.recentGroups, next);
  } catch {
    // Storage failures are non-fatal for recent history.
  }
}

export function useRememberVisitedGroup() {
  const client = useQueryClient();
  return useCallback(
    (group: Omit<RecentGroup, 'visitedAt'>) => {
      void rememberVisitedGroup(client, group);
    },
    [client],
  );
}

export type PushScope = { scope: 'public'; slug: string } | { scope: 'member'; groupId: string };

function pushScopeKey(target: PushScope): string {
  return target.scope === 'public' ? `public.${target.slug}` : `member.${target.groupId}`;
}

function toSubscriptionTarget(target: PushScope, token: string): PushSubscriptionTarget {
  return target.scope === 'public'
    ? { scope: 'public', slug: target.slug, token }
    : { scope: 'member', groupId: target.groupId, token };
}

/** Manages browser Web Push permission, FCM token registration, and local opt-in state. */
export function usePushSubscription(target: PushScope) {
  const client = useQueryClient();
  const scopeKey = pushScopeKey(target);
  const queryKey = useMemo(() => ['push-token', scopeKey], [scopeKey]);
  const [support, setSupport] = useState<PushSupportStatus>(() => pushSupportStatus());
  const [busy, setBusy] = useState(false);

  const tokenQuery = useQuery({
    queryKey,
    queryFn: async () => {
      try {
        return await storage.get<string>(STORAGE_KEYS.pushToken(scopeKey));
      } catch {
        return null;
      }
    },
    staleTime: Infinity,
  });

  const enable = useCallback(async (): Promise<'enabled' | 'denied' | 'failed'> => {
    setBusy(true);
    try {
      const firebase = getFirebase();
      let token: string | null = null;
      if (firebase) {
        token = await subscribeWebPush(firebase);
      } else if (data.kind === 'demo' && Platform.OS === 'web') {
        token = `demo-token-${scopeKey}`;
      }
      const nextSupport = pushSupportStatus();
      setSupport(nextSupport);
      if (nextSupport === 'denied') return 'denied';
      if (!token) return 'failed';
      await data.registerPushToken(toSubscriptionTarget(target, token));
      client.setQueryData(queryKey, token);
      await storage.set(STORAGE_KEYS.pushToken(scopeKey), token);
      return 'enabled';
    } finally {
      setBusy(false);
    }
  }, [client, queryKey, scopeKey, target]);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const token = tokenQuery.data ?? (await storage.get<string>(STORAGE_KEYS.pushToken(scopeKey)));
      if (token) {
        await data.unregisterPushToken(toSubscriptionTarget(target, token));
      }
      client.setQueryData(queryKey, null);
      await storage.remove(STORAGE_KEYS.pushToken(scopeKey));
    } finally {
      setBusy(false);
    }
  }, [client, queryKey, scopeKey, target, tokenQuery.data]);

  return {
    enabled: !!tokenQuery.data,
    loading: busy || tokenQuery.isPending,
    support,
    enable,
    disable,
  };
}
