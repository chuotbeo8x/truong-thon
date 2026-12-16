import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { DateField, MoneyField, TextField } from '@/components/form';
import { Button, Screen, Section, Text, useToast } from '@/components/ui';
import { LIMITS, expenseSchema } from '@/core';
import { useCreateExpense } from '@/features/fund/fund';
import { ReceiptPhotoPicker } from '@/features/fund/receipt-photos';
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
  const [photos, setPhotos] = useState<string[]>([]);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(expenseSchema),
    mode: 'onBlur',
    defaultValues: { amount: undefined as unknown as number, note: '', spentOn: todayIso() },
  });

  const submit = handleSubmit((value) =>
    create.mutate(
      { input: value, photos },
      {
        onSuccess: ({ waiting, failed }) => {
          toast(
            failed > 0
              ? t('expense.savedPhotosFailed', { count: failed })
              : waiting > 0
                ? t('expense.savedPhotosWaiting', { count: waiting })
                : t('expense.saved'),
          );
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: '/g/[groupId]/fund', params: { groupId } });
        },
      },
    ),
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
        <ReceiptPhotoPicker value={photos} onChange={setPhotos} />
      </Section>
      {create.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(create.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
