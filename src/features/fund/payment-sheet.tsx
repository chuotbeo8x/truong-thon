import { zodResolver } from '@hookform/resolvers/zod';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceField, DateField, MoneyField } from '@/components/form';
import { Button, Sheet, Text, useToast } from '@/components/ui';
import { ChevronDown, ChevronUp } from '@/components/ui/icons';
import { paymentSchema } from '@/core';
import type { Collection, HouseholdRow, Payment } from '@/data';
import { useErrorText } from '@/hooks/use-error-text';
import { todayIso } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatDate, formatMoney, formatTime } from '@/lib/format';

import { useGroupId } from '../groups/use-group-id';
import { useCollection, useEditPayment, useRecordPayment, useRemovePayment, useSetExempt } from './fund';

type SheetProps = {
  collection: Collection;
  household: Pick<HouseholdRow, 'id' | 'houseNo' | 'name'>;
  payment?: Payment;
  defaultAmount?: number | null;
  onClose: () => void;
};

/** "Chị Hoa ghi lúc 19:05 ngày 02/12/2026", or that it was recorded on this phone and waits. */
export function recordedText(t: TFunction, payment: Payment): string {
  const when = { time: formatTime(payment.recordedAt), date: formatDate(payment.recordedAt) };
  return payment.pending
    ? t('collection.recordedOffline', when)
    : t('collection.recordedBy', { name: payment.recordedBy, ...when });
}

/**
 * Record that one household paid, or mark it as not collected from.
 * With `payment`, changes that payment instead; a new amount is kept in the payment's edits.
 * `defaultAmount` fills the amount for a collection worked out per house, such as one by meter reading.
 * When someone else recorded the house first, says who and when, and offers to change their payment.
 */
export function PaymentSheet(props: SheetProps) {
  const [payment, setPayment] = useState(props.payment);
  // A new key starts the form again with the other person's payment in it.
  return <PaymentForm key={payment?.id ?? 'new'} {...props} payment={payment} onEditExisting={setPayment} />;
}

function PaymentForm({
  collection,
  household,
  payment,
  defaultAmount,
  onClose,
  onEditExisting,
}: SheetProps & { onEditExisting: (payment: Payment) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const record = useRecordPayment(groupId, collection.id);
  const remove = useRemovePayment(groupId, collection.id);
  const exempt = useSetExempt(groupId, collection.id);
  const edit = useEditPayment(groupId, collection.id);
  const detail = useCollection(groupId, collection.id);
  const [showDate, setShowDate] = useState(() => !!payment && payment.paidOn !== todayIso());
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(paymentSchema),
    mode: 'onBlur',
    defaultValues: payment
      ? { amount: payment.amount, method: payment.method, paidOn: payment.paidOn }
      : {
          amount: (defaultAmount ?? collection.fixedAmount ?? undefined) as number,
          method: 'cash' as const,
          paidOn: todayIso(),
        },
  });
  const paidOn = useWatch({ control, name: 'paidOn' });
  const houseLabel = t('household.houseNo', { houseNo: household.houseNo });

  const submit = handleSubmit((input) =>
    payment
      ? edit.mutate(
          { paymentId: payment.id, input },
          {
            onSuccess: () => {
              onClose();
              toast(t('collection.edited', { houseNo: household.houseNo }));
            },
          },
        )
      : record.mutate(
          { householdId: household.id, houseNo: household.houseNo, input },
          {
            onSuccess: (paymentId) => {
              onClose();
              if (paymentId === null) {
                toast(t('offline.keptPayment', { houseNo: household.houseNo }));
                return;
              }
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

  const error = record.error ?? exempt.error ?? edit.error;
  const errorKey = error ? toAppError(error).key : null;
  // Someone else marked this house while the sheet was open: the list has their payment after the error.
  const existing =
    errorKey === 'alreadyRecorded'
      ? detail.data?.payments.find((p) => p.householdId === household.id && !p.pending)
      : undefined;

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
      <Button
        size="sm"
        variant="ghost"
        icon={showDate ? ChevronUp : ChevronDown}
        label={
          showDate
            ? t('collection.paidDateToggle', { date: formatDate(paidOn) })
            : t('collection.paidTodayToggle', { date: formatDate(paidOn) })
        }
        onPress={() => setShowDate((v) => !v)}
      />
      {showDate ? <DateField control={control} name="paidOn" label={t('collection.paidOn')} /> : null}
      {payment ? <Text variant="muted">{recordedText(t, payment)}</Text> : null}
      {existing ? (
        <View role="alert" className="gap-3 rounded-lg bg-warning/10 p-3">
          <Text>
            {t('collection.alreadyBy', {
              name: existing.recordedBy,
              time: formatTime(existing.recordedAt),
              date: formatDate(existing.recordedAt),
              amount: formatMoney(existing.amount),
            })}
          </Text>
          {collection.lockedAt ? null : (
            <Button label={t('collection.editPayment')} onPress={() => onEditExisting(existing)} />
          )}
        </View>
      ) : errorKey ? (
        <Text tone="danger" role="alert">
          {errorText(errorKey)}
        </Text>
      ) : null}
      {existing ? null : (
        <View className="gap-2">
          <Button
            label={payment ? t('actions.save') : t('collection.markPaid')}
            loading={record.isPending || edit.isPending}
            onPress={() => void submit()}
          />
          {payment ? null : (
            <Button variant="secondary" label={t('collection.exempt')} loading={exempt.isPending} onPress={markExempt} />
          )}
        </View>
      )}
    </Sheet>
  );
}
