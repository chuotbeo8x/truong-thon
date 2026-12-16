import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { CollectionInput, ExpenseInput, MeterReadingsInput, MeterTemplateInput, PaymentInput } from '@/core';
import { data, type CollectionDetail, type Expense } from '@/data';
import { withPendingCollection } from '@/data/outbox';

import { keys } from '../keys';
import { newClientId, sendOrKeep, useOutbox } from '../offline/offline';
import { useGroupMutation } from '../use-group-mutation';

export function useCollections(groupId: string) {
  return useQuery({ queryKey: keys.collections(groupId), queryFn: () => data.listCollections(groupId) });
}

/** One collection, with payments made offline on this phone shown as not sent yet. */
export function useCollection(groupId: string, collectionId: string) {
  const pending = useOutbox();
  const select = useCallback((detail: CollectionDetail) => withPendingCollection(detail, pending), [pending]);
  return useQuery({
    queryKey: keys.collection(groupId, collectionId),
    queryFn: () => data.getCollection(groupId, collectionId),
    select,
  });
}

export function useExpenses(groupId: string) {
  return useQuery({ queryKey: keys.expenses(groupId), queryFn: () => data.listExpenses(groupId) });
}

export function useCreateCollection(groupId: string) {
  return useGroupMutation(groupId, (input: CollectionInput) => data.createCollection(groupId, input));
}

export function useDeleteCollection(groupId: string) {
  return useGroupMutation(groupId, (collectionId: string) => data.deleteCollection(groupId, collectionId));
}

export function useMeterTemplates(groupId: string) {
  return useQuery({ queryKey: keys.meterTemplates(groupId), queryFn: () => data.listMeterTemplates(groupId) });
}

export function useSaveMeterTemplate(groupId: string, templateId: string | null) {
  return useGroupMutation(groupId, (input: MeterTemplateInput) => data.saveMeterTemplate(groupId, templateId, input));
}

/** A new month from a saved template. Returns the new collection's id. */
export function useCreateMeterMonth(groupId: string) {
  return useGroupMutation(groupId, ({ templateId, name }: { templateId: string; name: string }) =>
    data.createMeterMonth(groupId, templateId, name),
  );
}

/** Saves a new template and makes its first month in one go. Returns the new collection's id. */
export function useCreateMeterTemplate(groupId: string) {
  return useGroupMutation(groupId, async ({ input, monthName }: { input: MeterTemplateInput; monthName: string }) => {
    const templateId = await data.saveMeterTemplate(groupId, null, input);
    return data.createMeterMonth(groupId, templateId, monthName);
  });
}

export function useSaveMeterReadings(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, (input: MeterReadingsInput) =>
    sendOrKeep(
      { kind: 'meterReadings', clientId: newClientId(), groupId, collectionId, input, at: new Date().toISOString() },
      () => data.saveMeterReadings(groupId, collectionId, input).then(() => true),
    ),
  );
}

export function useAddCollectionBillPhoto(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, (dataUrl: string) => {
    const clientId = newClientId();
    return sendOrKeep(
      { kind: 'billPhoto', clientId, groupId, collectionId, dataUrl, at: new Date().toISOString() },
      () => data.addCollectionBillPhoto(groupId, collectionId, dataUrl, clientId).then(() => true),
    );
  });
}

export function useRemoveCollectionBillPhoto(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, (photoUrl: string) =>
    data.removeCollectionBillPhoto(groupId, collectionId, photoUrl),
  );
}

export function useLockCollection(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, (locked: boolean) => data.setCollectionLocked(groupId, collectionId, locked));
}

export function useRecordPayment(groupId: string, collectionId: string) {
  return useGroupMutation(
    groupId,
    ({ householdId, houseNo, input }: { householdId: string; houseNo: string; input: PaymentInput }) => {
      const clientId = newClientId();
      // Returns the new payment's id, or null when it waits on this phone for the network.
      return sendOrKeep(
        { kind: 'payment', clientId, groupId, collectionId, householdId, houseNo, input, at: new Date().toISOString() },
        () => data.recordPayment(groupId, collectionId, householdId, input, clientId),
      );
    },
  );
}

export function useEditPayment(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, ({ paymentId, input }: { paymentId: string; input: PaymentInput }) =>
    data.editPayment(groupId, collectionId, paymentId, input),
  );
}

export function useRemovePayment(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, (paymentId: string) => data.removePayment(groupId, collectionId, paymentId));
}

export function useSetExempt(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, ({ householdId, exempt }: { householdId: string; exempt: boolean }) =>
    sendOrKeep(
      {
        kind: 'exempt',
        clientId: newClientId(),
        groupId,
        collectionId,
        householdId,
        exempt,
        at: new Date().toISOString(),
      },
      () => data.setExempt(groupId, collectionId, householdId, exempt),
    ),
  );
}

/**
 * Saves the expense first, then sends its receipt photos one by one. A photo that can't go for lack
 * of network waits on the phone and goes later; the expense is saved either way.
 */
export async function createExpenseWithPhotos(groupId: string, input: ExpenseInput, photos: string[]) {
  const expenseId = await data.createExpense(groupId, input);
  let waiting = 0;
  let failed = 0;
  for (const dataUrl of photos) {
    const clientId = newClientId();
    try {
      const sent = await sendOrKeep(
        { kind: 'photo', clientId, groupId, expenseId, dataUrl, at: new Date().toISOString() },
        () => data.addExpensePhoto(groupId, expenseId, dataUrl, clientId).then(() => true),
      );
      if (sent === null) waiting += 1;
    } catch {
      failed += 1;
    }
  }
  return { expenseId, waiting, failed };
}

export function useCreateExpense(groupId: string) {
  return useGroupMutation(groupId, ({ input, photos }: { input: ExpenseInput; photos: string[] }) =>
    createExpenseWithPhotos(groupId, input, photos),
  );
}

export function useEditExpense(groupId: string) {
  return useGroupMutation(groupId, ({ expenseId, input }: { expenseId: string; input: ExpenseInput }) =>
    data.editExpense(groupId, expenseId, input),
  );
}

export function useDeleteExpense(groupId: string) {
  return useGroupMutation(groupId, (expenseId: string) => data.deleteExpense(groupId, expenseId));
}

export function useRestoreExpense(groupId: string) {
  return useGroupMutation(groupId, (expense: Expense) => data.restoreExpense(groupId, expense));
}
