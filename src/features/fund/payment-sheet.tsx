import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceField, DateField, MoneyField } from '@/components/form';
import { Button, Sheet, Text, useToast } from '@/components/ui';
import { paymentSchema } from '@/core';
import type { Collection, HouseholdRow } from '@/data';
import { useErrorText } from '@/hooks/use-error-text';
import { todayIso } from '@/lib/dates';
import { toAppError } from '@/lib/errors';

import { useGroupId } from '../groups/use-group-id';
import { useRecordPayment, useRemovePayment, useSetExempt } from './fund';

/** Record that one household paid, or mark it as not collected from. */
export function PaymentSheet({
  collection,
  household,
  onClose,
}: {
  collection: Collection;
  household: HouseholdRow;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const record = useRecordPayment(groupId, collection.id);
  const remove = useRemovePayment(groupId, collection.id);
  const exempt = useSetExempt(groupId, collection.id);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(paymentSchema),
    mode: 'onBlur',
    defaultValues: {
      amount: (collection.fixedAmount ?? undefined) as number,
      method: 'cash' as const,
      paidOn: todayIso(),
    },
  });
  const houseLabel = t('household.houseNo', { houseNo: household.houseNo });

  const submit = handleSubmit((input) =>
    record.mutate(
      { householdId: household.id, input },
      {
        onSuccess: (paymentId) => {
          onClose();
          toast(t('collection.recorded', { houseNo: household.houseNo }), {
            action: { label: t('actions.undo'), onPress: () => remove.mutate(paymentId) },
          });
        },
      },
    ),
  );

  const markExempt = () =>
    exempt.mutate(
      { householdId: household.id, exempt: true },
      {
        onSuccess: () => {
          onClose();
          toast(t('collection.exempted', { houseNo: household.houseNo }), {
            action: {
              label: t('actions.undo'),
              onPress: () => exempt.mutate({ householdId: household.id, exempt: false }),
            },
          });
        },
      },
    );

  const error = record.error ?? exempt.error;

  return (
    <Sheet open onClose={onClose} title={household.name ? `${houseLabel} · ${household.name}` : houseLabel}>
      <MoneyField control={control} name="amount" label={t('collection.amount')} />
      <ChoiceField
        control={control}
        name="method"
        label={t('collection.method')}
        options={[
          { value: 'cash', label: t('collection.cash') },
          { value: 'transfer', label: t('collection.transfer') },
        ]}
      />
      <DateField control={control} name="paidOn" label={t('collection.paidOn')} />
      {error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(error).key)}
        </Text>
      ) : null}
      <View className="gap-2">
        <Button label={t('collection.markPaid')} loading={record.isPending} onPress={() => void submit()} />
        <Button variant="secondary" label={t('collection.exempt')} loading={exempt.isPending} onPress={markExempt} />
      </View>
    </Sheet>
  );
}
