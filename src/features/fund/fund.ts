import { useQuery } from '@tanstack/react-query';

import type { CollectionInput, ExpenseInput, PaymentInput } from '@/core';
import { data, type Expense } from '@/data';

import { keys } from '../keys';
import { useGroupMutation } from '../use-group-mutation';

export function useCollections(groupId: string) {
  return useQuery({ queryKey: keys.collections(groupId), queryFn: () => data.listCollections(groupId) });
}

export function useCollection(groupId: string, collectionId: string) {
  return useQuery({
    queryKey: keys.collection(groupId, collectionId),
    queryFn: () => data.getCollection(groupId, collectionId),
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
  return useGroupMutation(groupId, ({ householdId, input }: { householdId: string; input: PaymentInput }) =>
    data.recordPayment(groupId, collectionId, householdId, input),
  );
}

export function useRemovePayment(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, (paymentId: string) => data.removePayment(groupId, collectionId, paymentId));
}

export function useSetExempt(groupId: string, collectionId: string) {
  return useGroupMutation(groupId, ({ householdId, exempt }: { householdId: string; exempt: boolean }) =>
    data.setExempt(groupId, collectionId, householdId, exempt),
  );
}

export function useCreateExpense(groupId: string) {
  return useGroupMutation(groupId, (input: ExpenseInput) => data.createExpense(groupId, input));
}

export function useDeleteExpense(groupId: string) {
  return useGroupMutation(groupId, (expenseId: string) => data.deleteExpense(groupId, expenseId));
}

export function useRestoreExpense(groupId: string) {
  return useGroupMutation(groupId, (expense: Expense) => data.restoreExpense(groupId, expense));
}
