import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { CollectionInput, ExpenseInput, PaymentInput } from '@/core';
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

export function useCreateExpense(groupId: string) {
  return useGroupMutation(groupId, ({ input, photos }: { input: ExpenseInput; photos: string[] }) =>
    data.createExpense(groupId, input, photos),
  );
}

export function useDeleteExpense(groupId: string) {
  return useGroupMutation(groupId, (expenseId: string) => data.deleteExpense(groupId, expenseId));
}

export function useRestoreExpense(groupId: string) {
  return useGroupMutation(groupId, (expense: Expense) => data.restoreExpense(groupId, expense));
}
