import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ChoiceField, DateField, MoneyField, SwitchField, TextField } from '@/components/form';
import { Button, Screen, Section, Text, useToast } from '@/components/ui';
import { LIMITS, collectionSchema } from '@/core';
import { useCreateCollection } from '@/features/fund/fund';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

export default function NewCollectionScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const create = useCreateCollection(groupId);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(collectionSchema),
    mode: 'onBlur',
    defaultValues: { name: '', kind: 'fixed' as const, fixedAmount: null, dueOn: null, showAmounts: false },
  });
  const kind = useWatch({ control, name: 'kind' });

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
      footer={<Button label={t('collection.create')} loading={create.isPending} onPress={() => void submit()} />}
    >
      <Section>
        <TextField
          control={control}
          name="name"
          label={t('collection.name')}
          placeholder={t('collection.nameExample')}
          maxLength={LIMITS.collectionNameMax}
        />
        <ChoiceField
          control={control}
          name="kind"
          label={t('collection.kind')}
          options={[
            { value: 'fixed', label: t('collection.fixed') },
            { value: 'voluntary', label: t('collection.voluntary') },
          ]}
        />
        {kind === 'fixed' ? <MoneyField control={control} name="fixedAmount" label={t('collection.amountEach')} /> : null}
        <DateField control={control} name="dueOn" label={t('collection.due')} optional />
        <SwitchField
          control={control}
          name="showAmounts"
          label={t('collection.showAmounts')}
          hint={t('collection.showAmountsHint')}
        />
      </Section>
      {create.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(create.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
