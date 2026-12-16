import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { DateField, MoneyField, SwitchField, TextField } from '@/components/form';
import { Button, ChoiceGroup, FormField, Screen, Section, Text, useToast } from '@/components/ui';
import { ChevronDown, ChevronUp } from '@/components/ui/icons';
import { LIMITS, collectionSchema } from '@/core';
import { useCreateCollection } from '@/features/fund/fund';
import { MeterTemplates } from '@/features/fund/meter-templates';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

type Mode = 'fixed' | 'voluntary' | 'meter';

export default function NewCollectionScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const create = useCreateCollection(groupId);
  const [mode, setMode] = useState<Mode>('fixed');
  const [showMore, setShowMore] = useState(false);
  const { control, handleSubmit, setValue } = useForm({
    resolver: zodResolver(collectionSchema),
    mode: 'onBlur',
    defaultValues: { name: '', kind: 'fixed' as const, fixedAmount: null, dueOn: null, showAmounts: false },
  });

  const choose = (next: Mode) => {
    setMode(next);
    if (next !== 'meter') setValue('kind', next);
  };

  const submit = handleSubmit((value) =>
    create.mutate(value, {
      onSuccess: (collectionId) => {
        toast(t('collection.created'));
        router.replace({ pathname: '/g/[groupId]/collection/[collectionId]', params: { groupId, collectionId } });
      },
    }),
  );

  return (
    <Screen
      title={t('collection.newTitle')}
      back
      backTo={`/g/${groupId}/fund`}
      footer={
        mode === 'meter' ? null : (
          <Button label={t('collection.create')} loading={create.isPending} onPress={() => void submit()} />
        )
      }
    >
      <Section>
        <FormField label={t('collection.kind')} hint={mode === 'meter' ? t('collection.meterHint') : undefined}>
          <ChoiceGroup
            label={t('collection.kind')}
            value={mode}
            onChange={choose}
            options={[
              { value: 'fixed', label: t('collection.fixed') },
              { value: 'voluntary', label: t('collection.voluntary') },
              { value: 'meter', label: t('collection.meter') },
            ]}
          />
        </FormField>
      </Section>
      {mode === 'meter' ? (
        <MeterTemplates groupId={groupId} role={group.data?.role ?? null} />
      ) : (
        <Section>
          <TextField
            control={control}
            name="name"
            label={t('collection.name')}
            placeholder={t('collection.nameExample')}
            maxLength={LIMITS.collectionNameMax}
          />
          {mode === 'fixed' ? (
            <MoneyField control={control} name="fixedAmount" label={t('collection.amountEach')} />
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            icon={showMore ? ChevronUp : ChevronDown}
            label={showMore ? t('collection.lessOptions') : t('collection.moreOptions')}
            onPress={() => setShowMore((v) => !v)}
          />
          {showMore ? (
            <>
              <DateField control={control} name="dueOn" label={t('collection.due')} optional />
              <SwitchField
                control={control}
                name="showAmounts"
                label={t('collection.showAmounts')}
                hint={t('collection.showAmountsHint')}
              />
            </>
          ) : null}
        </Section>
      )}
      {create.error && mode !== 'meter' ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(create.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
