import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { data } from '@/data';
import { createOutbox, type OutboxItem } from '@/data/outbox';
import { toAppError } from '@/lib/errors';
import { STORAGE_KEYS, storage } from '@/lib/storage';

/** The one list of changes waiting for the network on this phone. */
export const outbox = createOutbox({
  get: () => storage.get<OutboxItem[]>(STORAGE_KEYS.offlineQueue),
  set: (items) => storage.set(STORAGE_KEYS.offlineQueue, items),
});

const connected = (state: { isConnected: boolean | null }) => state.isConnected !== false;

// Lists pause and pick up again with the network instead of failing over and over.
onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(connected(state))));

export function newClientId(): string {
  return randomUUID();
}

export async function isOnline(): Promise<boolean> {
  return connected(await NetInfo.fetch());
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => NetInfo.addEventListener((state) => setOnline(connected(state))), []);
  return online;
}

export function useOutbox(): OutboxItem[] {
  return useSyncExternalStore(outbox.subscribe, outbox.items, outbox.items);
}

/** Sends one waiting change. A payment carries its clientId, so a second send records nothing new. */
export async function sendItem(item: OutboxItem): Promise<void> {
  switch (item.kind) {
    case 'payment':
      await data.recordPayment(item.groupId, item.collectionId, item.householdId, item.input, item.clientId);
      return;
    case 'exempt':
      await data.setExempt(item.groupId, item.collectionId, item.householdId, item.exempt);
      return;
    case 'told':
      await data.setToldInPerson(item.groupId, item.noticeId, item.householdId, item.told);
      return;
    case 'photo':
      await data.addExpensePhoto(item.groupId, item.expenseId, item.dataUrl, item.clientId);
      return;
    case 'meterReadings':
      await data.saveMeterReadings(item.groupId, item.collectionId, item.input);
      return;
    case 'billPhoto':
      await data.addCollectionBillPhoto(item.groupId, item.collectionId, item.dataUrl, item.clientId);
  }
}

/**
 * Runs `send` when there is network. Without network, or when the send fails for lack of it,
 * the change waits in the outbox and this returns null.
 */
export async function sendOrKeep<T>(item: OutboxItem, send: () => Promise<T>): Promise<T | null> {
  if (await isOnline()) {
    try {
      return await send();
    } catch (error) {
      if (toAppError(error).key !== 'network') throw error;
    }
  }
  await outbox.add(item);
  return null;
}
