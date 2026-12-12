import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Landmark, Repeat, Trash2, UserPlus } from '@/components/ui/icons';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TextField } from '@/components/form';
import { Button, ListItem, QueryState, Screen, Section, Separator, Text, useToast } from '@/components/ui';
import { can, findBank, groupSchema } from '@/core';
import type { Group } from '@/data';
import { useGroup, useUpdateGroup } from '@/features/groups/groups';
import { PublicLinkCard } from '@/features/groups/public-link-card';
import { useGroupId } from '@/features/groups/use-group-id';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

export default function GroupSettingsScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  return (
    <Screen title={t('settings.title')} back backTo={`/g/${groupId}/notices`}>
      <QueryState query={group}>{(g) => <SettingsBody group={g} />}</QueryState>
    </Screen>
  );
}

function SettingsBody({ group }: { group: Group }) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const update = useUpdateGroup(group.id);
  const editable = can(group.role, 'group.edit');
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(groupSchema),
    mode: 'onBlur',
    defaultValues: { name: group.name, area: group.area, code: group.code },
  });
  const submit = handleSubmit((value) =>
    update.mutate(value, { onSuccess: () => toast(t('household.saved')) }),
  );
  const go = (pathname: '/g/[groupId]/settings/fund-account' | '/g/[groupId]/settings/helpers' | '/g/[groupId]/settings/delete') =>
    router.push({ pathname, params: { groupId: group.id } });

  return (
    <>
      <Section title={t('settings.info')}>
        <TextField control={control} name="name" label={t('groupForm.name')} editable={editable} />
        <TextField control={control} name="area" label={t('groupForm.area')} optional editable={editable} />
        <TextField
          control={control}
          name="code"
          label={t('groupForm.code')}
          hint={t('settings.codeHint')}
          autoCapitalize="characters"
          maxLength={6}
          editable={editable}
        />
        {update.error ? (
          <Text tone="danger" role="alert">
            {errorText(toAppError(update.error).key)}
          </Text>
        ) : null}
        {editable ? (
          <Button
            variant="secondary"
            label={t('actions.save')}
            disabled={!formState.isDirty}
            loading={update.isPending}
            onPress={() => void submit()}
          />
        ) : null}
      </Section>

      <PublicLinkCard slug={group.slug} />

      <View className="rounded-lg border border-border">
        {editable ? (
          <>
            <ListItem
              icon={Landmark}
              title={t('groupForm.fundAccount')}
              subtitle={`${findBank(group.bankBin)?.shortName ?? ''} · ${group.accountNo}`}
              onPress={() => go('/g/[groupId]/settings/fund-account')}
            />
            <Separator />
          </>
        ) : null}
        {can(group.role, 'helper.invite') ? (
          <>
            <ListItem icon={UserPlus} title={t('helpers.title')} onPress={() => go('/g/[groupId]/settings/helpers')} />
            <Separator />
          </>
        ) : null}
        <ListItem icon={Repeat} title={t('settings.switchGroup')} onPress={() => router.push('/groups')} />
        {can(group.role, 'group.delete') ? (
          <>
            <Separator />
            <ListItem icon={Trash2} title={t('settings.delete')} onPress={() => go('/g/[groupId]/settings/delete')} />
          </>
        ) : null}
      </View>
    </>
  );
}
