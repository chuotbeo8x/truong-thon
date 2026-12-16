import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { BankField, TextField } from '@/components/form';
import { Button, QueryState, Screen, Section, Text, useToast } from '@/components/ui';
import { fundAccountSchema } from '@/core';
import type { Group } from '@/data';
import { useGroup, useUpdateFundAccount } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

export default function FundAccountScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  return (
    <QueryState query={group}>{(g) => <FundAccountForm group={g} />}</QueryState>
  );

  function FundAccountForm({ group: g }: { group: Group }) {
    const toast = useToast();
    const errorText = useErrorText();
    const update = useUpdateFundAccount(g.id);
    const { control, handleSubmit } = useForm({
      resolver: zodResolver(fundAccountSchema),
      mode: 'onBlur',
      defaultValues: { bankBin: g.bankBin, accountNo: g.accountNo, accountName: g.accountName },
    });
    const submit = handleSubmit((value) =>
      update.mutate(value, {
        onSuccess: () => {
          toast(t('household.saved'));
          router.back();
        },
      }),
    );
    return (
      <Screen
        title={t('groupForm.fundAccount')}
        back
        backTo={`/g/${groupId}/settings`}
        footer={<Button label={t('actions.save')} loading={update.isPending} onPress={() => void submit()} />}
      >
        <Text variant="muted">{t('group.fundAccountHint')}</Text>
        <Section>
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
        {update.error ? (
          <Text tone="danger" role="alert">
            {errorText(toAppError(update.error).key)}
          </Text>
        ) : null}
      </Screen>
    );
  }
}
