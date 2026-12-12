import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { BankField, TextField } from '@/components/form';
import { Button, Screen, Section, Text, useToast } from '@/components/ui';
import { fundAccountSchema, groupSchema } from '@/core';
import { useCreateGroup } from '@/features/groups/groups';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

const schema = groupSchema.extend(fundAccountSchema.shape);

export default function NewGroupScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const create = useCreateGroup();
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: { name: '', area: '', code: '', bankBin: '', accountNo: '', accountName: '' },
  });

  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: (group) => {
        toast(t('groupForm.created'));
        router.replace({ pathname: '/g/[groupId]/notices', params: { groupId: group.id } });
      },
    }),
  );

  return (
    <Screen
      title={t('groupForm.title')}
      back
      backTo="/groups"
      footer={<Button label={t('groupForm.submit')} loading={create.isPending} onPress={() => void submit()} />}
    >
      <Section>
        <TextField control={control} name="name" label={t('groupForm.name')} placeholder={t('groupForm.nameExample')} />
        <TextField
          control={control}
          name="area"
          label={t('groupForm.area')}
          optional
          placeholder={t('groupForm.areaExample')}
        />
        <TextField
          control={control}
          name="code"
          label={t('groupForm.code')}
          hint={t('groupForm.codeHint')}
          autoCapitalize="characters"
          maxLength={6}
        />
      </Section>
      <Section title={t('groupForm.fundAccount')}>
        <Text variant="muted">{t('group.fundAccountHint')}</Text>
        <BankField control={control} name="bankBin" label={t('groupForm.bank')} />
        <TextField control={control} name="accountNo" label={t('groupForm.accountNo')} keyboardType="number-pad" />
        <TextField
          control={control}
          name="accountName"
          label={t('groupForm.accountName')}
          hint={t('groupForm.accountNameHint')}
          autoCapitalize="characters"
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
