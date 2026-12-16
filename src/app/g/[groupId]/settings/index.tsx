import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import {
  BellOff,
  Crown,
  FileSpreadsheet,
  Landmark,
  Repeat,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from '@/components/ui/icons';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TextField } from '@/components/form';
import {
  Button,
  Card,
  Icon,
  ListGroup,
  ListItem,
  QueryState,
  Screen,
  Section,
  Separator,
  Switch,
  Text,
  useToast,
} from '@/components/ui';
import { can, findBank, groupSchema } from '@/core';
import { IS_DEMO, type Group } from '@/data';
import { useExportExcel } from '@/features/export/export';
import { useGroup, useResetSample, useRotatePublicSlug, useUpdateGroup } from '@/features/groups/groups';
import { PublicLinkCard } from '@/features/groups/public-link-card';
import { useGroupId } from '@/features/groups/use-group-id';
import { usePushSubscription } from '@/features/public/public';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { formatDate } from '@/lib/format';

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
  const rotate = useRotatePublicSlug(group.id);
  const push = usePushSubscription({ scope: 'member', groupId: group.id });
  const exportExcel = useExportExcel(group.id);
  const reset = useResetSample();
  const editable = can(group.role, 'group.edit');
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(groupSchema),
    mode: 'onBlur',
    defaultValues: { name: group.name, area: group.area, code: group.code },
  });
  const submit = handleSubmit((value) => update.mutate(value, { onSuccess: () => toast(t('household.saved')) }));
  const go = (
    pathname:
      | '/g/[groupId]/settings/fund-account'
      | '/g/[groupId]/settings/helpers'
      | '/g/[groupId]/settings/transfer'
      | '/g/[groupId]/settings/privacy'
      | '/g/[groupId]/settings/delete',
  ) => router.push({ pathname, params: { groupId: group.id } });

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

      <PublicLinkCard
        slug={group.slug}
        surface="card"
        onRotate={editable ? () => rotate.mutate(undefined, { onSuccess: () => toast(t('share.rotated')) }) : undefined}
        rotating={rotate.isPending}
      />

      {push.support !== 'unsupported' ? (
        <Card>
          {push.support === 'supported' ? (
            <Switch
              value={push.enabled}
              onChange={(next) => {
                if (push.loading) return;
                if (!next) {
                  void push.disable().then(() => toast(t('push.memberDisabled')));
                  return;
                }
                void push.enable().then((result) => {
                  if (result === 'enabled') toast(t('push.memberEnabled'));
                  else if (result === 'denied') toast(t('push.deniedHint'));
                  else toast(t('push.enableFailed'));
                });
              }}
              label={t('push.memberTitle')}
              hint={t('push.memberHint')}
            />
          ) : (
            <View className="flex-row items-start gap-3">
              <Icon as={BellOff} tone="muted" size={20} />
              <View className="flex-1 gap-1">
                <Text className="font-medium">{t('push.memberTitle')}</Text>
                <Text variant="muted">
                  {push.support === 'ios-needs-pwa' ? t('push.iosHint') : t('push.deniedHint')}
                </Text>
              </View>
            </View>
          )}
        </Card>
      ) : null}

      <ListGroup>
        {editable ? (
          <>
            <ListItem
              icon={Landmark}
              kind="income"
              title={t('groupForm.fundAccount')}
              subtitle={
                group.accountNo
                  ? `${findBank(group.bankBin)?.shortName ?? ''} · ${group.accountNo}`
                  : t('public.noBankAccount')
              }
              onPress={() => go('/g/[groupId]/settings/fund-account')}
            />
            <Separator />
          </>
        ) : null}
        {can(group.role, 'helper.invite') ? (
          <>
            <ListItem
              icon={UserPlus}
              kind="group"
              title={t('helpers.title')}
              onPress={() => go('/g/[groupId]/settings/helpers')}
            />
            <Separator />
          </>
        ) : null}
        <ListItem
          icon={ShieldCheck}
          title={t('privacy.title')}
          subtitle={
            group.householdNotice
              ? t('householdNotice.doneShort', { date: formatDate(group.householdNotice.at) })
              : t('householdNotice.notYet')
          }
          onPress={() => go('/g/[groupId]/settings/privacy')}
        />
        <Separator />
        {can(group.role, 'export.excel') ? (
          <>
            <ListItem
              icon={FileSpreadsheet}
              kind="income"
              title={t('export.menu')}
              subtitle={exportExcel.isPending ? t('export.working') : t('export.menuHint')}
              onPress={() =>
                exportExcel.isPending
                  ? undefined
                  : exportExcel.mutate(undefined, {
                      onSuccess: () => toast(t('export.done')),
                      onError: () => toast(t('export.failed')),
                    })
              }
            />
            <Separator />
          </>
        ) : null}
        {can(group.role, 'group.transfer') ? (
          <>
            <ListItem
              icon={Crown}
              kind="group"
              title={t('leadership.menu')}
              onPress={() => go('/g/[groupId]/settings/transfer')}
            />
            <Separator />
          </>
        ) : null}
        <ListItem icon={Repeat} title={t('settings.switchGroup')} onPress={() => router.push('/groups')} />
        {can(group.role, 'group.delete') ? (
          <>
            <Separator />
            <ListItem
              icon={Trash2}
              kind="danger"
              title={t('settings.delete')}
              onPress={() => go('/g/[groupId]/settings/delete')}
            />
          </>
        ) : null}
      </ListGroup>

      {IS_DEMO ? (
        <Section title={t('demo.resetTitle')}>
          <Text variant="muted">{t('demo.resetHint')}</Text>
          <Button
            variant="secondary"
            icon={RotateCcw}
            label={t('demo.reset')}
            loading={reset.isPending}
            onPress={() =>
              reset.mutate(undefined, {
                onSuccess: () => {
                  toast(t('demo.resetDone'));
                  router.replace('/groups');
                },
              })
            }
          />
        </Section>
      ) : null}
    </>
  );
}
