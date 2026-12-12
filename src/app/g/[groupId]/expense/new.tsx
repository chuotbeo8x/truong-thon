import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { DateField, MoneyField, TextField } from '@/components/form';
import { Button, Screen, Section, Text, useToast } from '@/components/ui';
import { LIMITS, expenseSchema } from '@/core';
import { useCreateExpense } from '@/features/fund/fund';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { todayIso } from '@/lib/dates';
import { toAppError } from '@/lib/errors';

export default function NewExpenseScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const create = useCreateExpense(groupId);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(expenseSchema),
    mode: 'onBlur',
    defaultValues: { amount: undefined as unknown as number, note: '', spentOn: todayIso() },
  });

  const submit = handleSubmit((value) =>
    create.mutate(value, {
      onSuccess: () => {
        toast(t('expense.saved'));
        router.back();
      },
    }),
  );

  return (
    <Screen
      title={t('expense.new')}
      back
      backTo={`/g/${groupId}/fund`}
      footer={<Button label={t('actions.save')} loading={create.isPending} onPress={() => void submit()} />}
    >
      <Section>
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
      </Section>
      {create.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(create.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
