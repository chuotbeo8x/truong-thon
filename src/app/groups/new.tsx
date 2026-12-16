import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { BankField, TextField } from '@/components/form';
import { Button, Screen, Section, Text, useToast } from '@/components/ui';
import { ChevronDown, ChevronUp } from '@/components/ui/icons';
import { createGroupSchema, suggestGroupCode } from '@/core';
import { useCreateGroup } from '@/features/groups/groups';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

export default function NewGroupScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const create = useCreateGroup();
  const [showExtra, setShowExtra] = useState(false);
  const [showBank, setShowBank] = useState(false);
  const [codeTouched, setCodeTouched] = useState(false);

  const { control, handleSubmit, setValue } = useForm({
    resolver: zodResolver(createGroupSchema),
    mode: 'onBlur',
    defaultValues: { name: '', area: '', code: '', bankBin: '', accountNo: '', accountName: '' },
  });
  const groupName = useWatch({ control, name: 'name' });

  useEffect(() => {
    if (codeTouched) return;
    setValue('code', suggestGroupCode(groupName ?? ''), { shouldValidate: false });
  }, [codeTouched, groupName, setValue]);

  const toggleBank = () => {
    const next = !showBank;
    setShowBank(next);
    if (!next) {
      setValue('bankBin', '', { shouldValidate: false });
      setValue('accountNo', '', { shouldValidate: false });
      setValue('accountName', '', { shouldValidate: false });
    }
  };

  const submit = handleSubmit(
    (values) =>
      create.mutate(values, {
        onSuccess: (group) => {
          toast(t('groupForm.created'));
          router.replace({ pathname: '/g/[groupId]/notices', params: { groupId: group.id } });
        },
      }),
    (fieldErrors) => {
      if (fieldErrors.code || fieldErrors.area) setShowExtra(true);
      if (fieldErrors.bankBin || fieldErrors.accountNo || fieldErrors.accountName) setShowBank(true);
    },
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
        <Button
          variant="ghost"
          size="sm"
          icon={showExtra ? ChevronUp : ChevronDown}
          label={t('groupForm.extraToggle')}
          onPress={() => setShowExtra((v) => !v)}
        />
        {!showExtra ? <Text variant="caption">{t('groupForm.extraHint')}</Text> : null}
        {showExtra ? (
          <>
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
              onFocus={() => setCodeTouched(true)}
            />
          </>
        ) : null}
      </Section>
      <Section>
        <Button
          variant="ghost"
          size="sm"
          icon={showBank ? ChevronUp : ChevronDown}
          label={showBank ? t('groupForm.hideBankToggle') : t('groupForm.addBankToggle')}
          onPress={toggleBank}
        />
        {showBank ? (
          <>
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
          </>
        ) : null}
      </Section>
      {create.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(create.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
