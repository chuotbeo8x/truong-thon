import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { TextField } from '@/components/form';
import { Button, Screen, Section, Text, useToast } from '@/components/ui';
import { LIMITS, householdSchema } from '@/core';
import type { HouseholdRow } from '@/data';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

import { useGroupId } from '../groups/use-group-id';
import { useSaveHousehold } from './households';

/** Add or edit one household. Phone numbers are what the household uses to tap "Đã biết". */
export function HouseholdForm({ household, extra }: { household: HouseholdRow | null; extra?: ReactNode }) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const save = useSaveHousehold(groupId, household?.id ?? null);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(householdSchema),
    mode: 'onBlur',
    defaultValues: {
      houseNo: household?.houseNo ?? '',
      name: household?.name ?? '',
      phone: household?.phone ?? '',
      proxyPhone: household?.proxyPhone ?? '',
      note: household?.note ?? '',
    },
  });

  const submit = handleSubmit((value) =>
    save.mutate({ ...value, phone: value.phone ?? '', proxyPhone: value.proxyPhone ?? '' }, {
      onSuccess: () => {
        toast(t('household.saved'));
        router.back();
      },
    }),
  );

  return (
    <Screen
      title={household ? t('household.houseNo', { houseNo: household.houseNo }) : t('household.add')}
      back
      backTo={`/g/${groupId}/households`}
      footer={<Button label={t('actions.save')} loading={save.isPending} onPress={() => void submit()} />}
    >
      <Section>
        <TextField
          control={control}
          name="houseNo"
          label={t('household.houseNoLabel')}
          placeholder={t('household.houseNoExample')}
          maxLength={LIMITS.houseNoMax}
        />
        <TextField control={control} name="name" label={t('household.name')} optional maxLength={LIMITS.nameMax} />
        <TextField
          control={control}
          name="phone"
          label={t('household.phone')}
          optional
          hint={t('household.phoneHint')}
          keyboardType="phone-pad"
        />
        <TextField
          control={control}
          name="proxyPhone"
          label={t('household.proxyPhone')}
          optional
          hint={t('household.proxyPhoneHint')}
          keyboardType="phone-pad"
        />
        <TextField
          control={control}
          name="note"
          label={t('household.note')}
          optional
          hint={t('household.noteHint')}
          maxLength={LIMITS.householdNoteMax}
        />
      </Section>
      {save.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(save.error).key)}
        </Text>
      ) : null}
      {extra}
    </Screen>
  );
}
