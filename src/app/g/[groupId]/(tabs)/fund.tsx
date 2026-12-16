import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Gauge, HandCoins, Receipt, Wallet } from '@/components/ui/icons';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { DateField, MoneyField, TextField } from '@/components/form';
import {
  Badge,
  Button,
  EmptyState,
  IconTile,
  ListGroup,
  ListItem,
  PressableCard,
  Progress,
  QueryState,
  Section,
  Separator,
  Sheet,
  Text,
  useToast,
} from '@/components/ui';
import { LIMITS, can, expenseSchema, type ExpenseInput } from '@/core';
import type { Expense } from '@/data';
import { pendingPhotoCounts } from '@/data/outbox';
import { useCollectionLine } from '@/features/fund/collection-line';
import {
  useCollections,
  useDeleteExpense,
  useEditExpense,
  useExpenses,
  useRestoreExpense,
} from '@/features/fund/fund';
import { ReceiptPhotos } from '@/features/fund/receipt-photos';
import { FundSummary } from '@/features/fund/fund-summary';
import { GroupTabScreen } from '@/features/groups/group-screen';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useOutbox } from '@/features/offline/offline';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { formatDate, formatMoney } from '@/lib/format';

export default function FundTab() {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const collections = useCollections(groupId);
  const expenses = useExpenses(groupId);
  const waitingPhotos = pendingPhotoCounts(useOutbox());
  const editExpense = useEditExpense(groupId);
  const removeExpense = useDeleteExpense(groupId);
  const restoreExpense = useRestoreExpense(groupId);
  const line = useCollectionLine();
  const [openExpense, setOpenExpense] = useState<Expense | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const role = group.data?.role ?? null;

  const newCollection = () => router.push({ pathname: '/g/[groupId]/collection/new', params: { groupId } });
  const newExpense = () => router.push({ pathname: '/g/[groupId]/expense/new', params: { groupId } });

  const collected = (collections.data ?? []).reduce((sum, c) => sum + c.collected, 0);
  const spent = (expenses.data ?? []).reduce((sum, e) => sum + e.amount, 0);

  const deleteExpense = (expense: Expense) =>
    removeExpense.mutate(expense.id, {
      onSuccess: () => {
        setOpenExpense(null);
        setEditingExpense(null);
        toast(t('expense.deleted'), {
          action: { label: t('actions.undo'), onPress: () => restoreExpense.mutate(expense) },
        });
      },
    });

  return (
    <GroupTabScreen
      title={t('tabs.fund')}
      hero={
        (collections.data?.length ?? 0) > 0 || (expenses.data?.length ?? 0) > 0 ? (
          <FundSummary collected={collected} spent={spent} onBand />
        ) : null
      }
      footer={
        collections.data !== undefined && (can(role, 'collection.create') || can(role, 'expense.record')) ? (
          <View className="flex-row gap-2">
            {can(role, 'collection.create') ? (
              <Button className="flex-1" label={t('collection.newTitle')} onPress={newCollection} />
            ) : null}
            {can(role, 'expense.record') ? (
              <Button className="flex-1" variant="secondary" label={t('expense.new')} onPress={newExpense} />
            ) : null}
          </View>
        ) : null
      }
    >
      <QueryState query={collections}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState
              icon={Wallet}
              kind="income"
              message={t('collection.empty')}
              actions={
                can(role, 'collection.create') ? [{ label: t('collection.newTitle'), onPress: newCollection }] : []
              }
            />
          ) : (
            <>
              <Section title={t('fund.collections')}>
                {list.map((c) => {
                  const due = c.householdCount - c.exemptCount;
                  return (
                    <PressableCard
                      key={c.id}
                      accessibilityLabel={c.name}
                      onPress={() =>
                        router.push({
                          pathname: '/g/[groupId]/collection/[collectionId]',
                          params: { groupId, collectionId: c.id },
                        })
                      }
                    >
                      <View className="flex-row items-start gap-3">
                        <IconTile icon={c.meter ? Gauge : HandCoins} kind="income" />
                        <View className="flex-1 gap-0.5">
                          <Text variant="subheading">{c.name}</Text>
                          <Text variant="muted">{line(c)}</Text>
                        </View>
                        {c.lockedAt ? <Badge label={t('collection.locked')} /> : null}
                      </View>
                      <View className="gap-2">
                        <View className="flex-row items-baseline justify-between gap-2">
                          <Text variant="muted">{t('collection.paidCount', { paid: c.paidCount, total: due })}</Text>
                          <Text className="font-bold tabular-nums">
                            {t('collection.collectedAmount', { amount: formatMoney(c.collected) })}
                          </Text>
                        </View>
                        <Progress value={c.paidCount} max={due} />
                      </View>
                    </PressableCard>
                  );
                })}
              </Section>
            </>
          )
        }
      </QueryState>
      <Section title={t('fund.expenses')}>
        <QueryState query={expenses}>
          {(list) =>
            list.length === 0 ? (
              <Text variant="muted">{t('expense.empty')}</Text>
            ) : (
              <ListGroup>
                {list.map((e, index) => (
                  <View key={e.id}>
                    {index > 0 ? <Separator /> : null}
                    <ListItem
                      icon={Receipt}
                      kind="expense"
                      title={e.note}
                      subtitle={
                        waitingPhotos[e.id]
                          ? `${formatDate(e.spentOn)} · ${t('expense.photosWaiting', { count: waitingPhotos[e.id] })}`
                          : formatDate(e.spentOn)
                      }
                      right={<Text className="font-semibold">{formatMoney(e.amount)}</Text>}
                      onPress={() => setOpenExpense(e)}
                    />
                  </View>
                ))}
              </ListGroup>
            )
          }
        </QueryState>
      </Section>
      <Sheet
        open={!!openExpense}
        onClose={() => {
          setOpenExpense(null);
          setEditingExpense(null);
        }}
        title={t('expense.title')}
      >
        {openExpense ? (
          editingExpense?.id === openExpense.id ? (
            <EditExpenseForm
              expense={editingExpense}
              pending={editExpense.isPending}
              error={editExpense.error}
              onCancel={() => setEditingExpense(null)}
              onSave={(input) =>
                editExpense.mutate(
                  { expenseId: editingExpense.id, input },
                  {
                    onSuccess: () => {
                      toast(t('expense.updated'));
                      setEditingExpense(null);
                      setOpenExpense(null);
                    },
                  },
                )
              }
            />
          ) : (
            <>
              <Text variant="money">{formatMoney(openExpense.amount)}</Text>
              <Text>{openExpense.note}</Text>
              <Text variant="muted">{formatDate(openExpense.spentOn)}</Text>
              <ReceiptPhotos photos={openExpense.photos} />
              {waitingPhotos[openExpense.id] ? (
                <Text variant="muted" tone="warning">
                  {t('expense.photosWaitingHint', { count: waitingPhotos[openExpense.id] })}
                </Text>
              ) : null}
              {can(role, 'expense.edit') || can(role, 'expense.delete') ? (
                <View className="flex-row gap-2">
                  {can(role, 'expense.edit') ? (
                    <Button
                      className="flex-1"
                      variant="secondary"
                      label={t('expense.edit')}
                      onPress={() => setEditingExpense(openExpense)}
                    />
                  ) : null}
                  {can(role, 'expense.delete') ? (
                    <Button
                      className="flex-1"
                      variant="secondary"
                      label={t('expense.delete')}
                      loading={removeExpense.isPending}
                      onPress={() => deleteExpense(openExpense)}
                    />
                  ) : null}
                </View>
              ) : null}
            </>
          )
        ) : null}
      </Sheet>
    </GroupTabScreen>
  );
}

function EditExpenseForm({
  expense,
  pending,
  error,
  onCancel,
  onSave,
}: {
  expense: Expense;
  pending: boolean;
  error: unknown;
  onCancel: () => void;
  onSave: (input: ExpenseInput) => void;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(expenseSchema),
    mode: 'onBlur',
    defaultValues: { amount: expense.amount, note: expense.note, spentOn: expense.spentOn },
  });
  const submit = handleSubmit((value) => onSave(value));
  return (
    <View className="gap-3">
      <MoneyField control={control} name="amount" label={t('expense.amount')} />
      <TextField
        control={control}
        name="note"
        label={t('expense.note')}
        placeholder={t('expense.noteExample')}
        maxLength={LIMITS.expenseNoteMax}
        multiline
      />
      <DateField control={control} name="spentOn" label={t('expense.spentOn')} />
      {error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(error).key)}
        </Text>
      ) : null}
      <View className="flex-row gap-2">
        <Button className="flex-1" variant="secondary" label={t('actions.cancel')} onPress={onCancel} />
        <Button className="flex-1" label={t('actions.save')} loading={pending} onPress={() => void submit()} />
      </View>
    </View>
  );
}
