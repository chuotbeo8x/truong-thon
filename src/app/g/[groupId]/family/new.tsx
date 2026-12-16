import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useController, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ChoiceField, DateField, MoneyField, SwitchField, TextField } from '@/components/form';
import { Button, FormField, QueryState, Screen, Section, Text, useToast } from '@/components/ui';
import { LIMITS, familyEventSchema, sortByHouseNumber, type FamilyEventInput } from '@/core';
import type { FamilyEventKind } from '@/data';
import { useCreateFamilyEvent, useFamilyEvents } from '@/features/community/family';
import { HouseGrid } from '@/features/community/house-grid';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { useErrorText } from '@/hooks/use-error-text';
import { todayIso } from '@/lib/dates';
import { toAppError } from '@/lib/errors';

export default function NewFamilyEventScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const households = useHouseholds(groupId);
  const events = useFamilyEvents(groupId);
  const create = useCreateFamilyEvent(groupId);
  const { control, handleSubmit, setValue, getFieldState } = useForm({
    resolver: zodResolver(familyEventSchema),
    mode: 'onBlur',
    defaultValues: {
      kind: 'mourning',
      householdId: '',
      happenedOn: todayIso(),
      note: '',
      amount: null,
      fromFund: false,
    } satisfies FamilyEventInput as FamilyEventInput,
  });
  const kind = useWatch({ control, name: 'kind' });

  // The same kind usually gets the same amount: fill in the last one until the leader types their own.
  const typed = useRef(false);
  useEffect(() => {
    if (typed.current || getFieldState('amount').isDirty) {
      typed.current = true;
      return;
    }
    const last = events.data?.find((e) => e.kind === kind && e.amount !== null);
    setValue('amount', last?.amount ?? null);
  }, [kind, events.data, setValue, getFieldState]);

  const submit = handleSubmit((value) => {
    const houseNo = households.data?.find((h) => h.id === value.householdId)?.houseNo ?? '';
    create.mutate(
      {
        value,
        expenseNote: t(value.kind === 'mourning' ? 'family.expenseMourning' : 'family.expenseCelebration', { houseNo }),
      },
      {
        onSuccess: () => {
          toast(value.fromFund ? t('family.savedWithExpense') : t('family.saved'));
          router.back();
        },
      },
    );
  });

  return (
    <Screen
      title={t('family.new')}
      back
      backTo={`/g/${groupId}/community`}
      footer={<Button label={t('actions.save')} loading={create.isPending} onPress={() => void submit()} />}
    >
      <Section>
        <ChoiceField<FamilyEventInput, FamilyEventKind>
          control={control}
          name="kind"
          label={t('family.kindLabel')}
          options={[
            { value: 'mourning', label: t('family.kind.mourning') },
            { value: 'celebration', label: t('family.kind.celebration') },
          ]}
        />
        <QueryState query={households}>
          {(rows) => <HouseField control={control} houses={sortByHouseNumber(rows)} />}
        </QueryState>
        <DateField control={control} name="happenedOn" label={t('family.happenedOn')} />
        <TextField
          control={control}
          name="note"
          label={t('family.note')}
          placeholder={t(kind === 'mourning' ? 'family.noteExampleMourning' : 'family.noteExampleCelebration')}
          hint={t('family.noteHint')}
          maxLength={LIMITS.familyNoteMax}
          optional
        />
        <MoneyField control={control} name="amount" label={t('family.amount')} optional />
        <SwitchField control={control} name="fromFund" label={t('family.fromFund')} hint={t('family.fromFundHint')} />
      </Section>
      {create.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(create.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}

function HouseField({
  control,
  houses,
}: {
  control: Control<FamilyEventInput, unknown, unknown>;
  houses: { id: string; houseNo: string }[];
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { field, fieldState } = useController({ control, name: 'householdId' });
  const value = field.value as string;
  return (
    <FormField label={t('family.house')} error={errorText(fieldState.error?.message)}>
      <HouseGrid
        label={t('family.house')}
        houses={houses}
        selected={value ? [value] : []}
        onToggle={(id) => field.onChange(id === value ? '' : id)}
      />
    </FormField>
  );
}
