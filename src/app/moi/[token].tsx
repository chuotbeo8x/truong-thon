import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { TextField } from '@/components/form';
import { Button, Card, IconTile, QueryState, Screen, Text, useToast } from '@/components/ui';
import { UserPlus } from '@/components/ui/icons';
import { memberNameSchema } from '@/core';
import { IS_DEMO, type HelperInvite } from '@/data';
import { useAcceptHelperInvite, useHelperInvite } from '@/features/groups/groups';
import { RequireSignIn } from '@/features/session/require-sign-in';
import { useCurrentUser } from '@/features/session/session';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** Opened from the leader's invite link: the person types the name the group will see, then joins as a helper. */
export default function AcceptInviteScreen() {
  return (
    <RequireSignIn>
      <AcceptInvite />
    </RequireSignIn>
  );
}

function AcceptInvite() {
  const { t } = useTranslation();
  const { token } = useLocalSearchParams<{ token: string }>();
  const invite = useHelperInvite(token);
  return (
    <Screen title={t('invite.title')} back backTo="/groups">
      <QueryState query={invite}>{(it) => <JoinForm invite={it} />}</QueryState>
    </Screen>
  );
}

function JoinForm({ invite }: { invite: HelperInvite }) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const me = useCurrentUser();
  const accept = useAcceptHelperInvite();
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(memberNameSchema),
    mode: 'onBlur',
    defaultValues: { displayName: IS_DEMO ? '' : (me.data?.name ?? '') },
  });

  const submit = handleSubmit(({ displayName }) =>
    accept.mutate(
      { token: invite.token, displayName },
      {
        onSuccess: (groupId) => {
          toast(
            IS_DEMO
              ? t('invite.joinedDemo', { name: displayName })
              : t('invite.joined', { group: invite.groupName }),
          );
          router.replace({ pathname: '/g/[groupId]/notices', params: { groupId } });
        },
      },
    ),
  );

  return (
    <>
      <Card className="items-center gap-3 py-6">
        <IconTile icon={UserPlus} kind="group" size="lg" />
        <Text variant="heading" className="text-center">
          {invite.groupName}
        </Text>
        <Text className="text-center">{t('invite.body', { name: invite.leaderName })}</Text>
        <Text variant="muted" className="text-center">
          {t('invite.canDo')}
        </Text>
      </Card>
      <TextField
        control={control}
        name="displayName"
        label={t('invite.name')}
        hint={t('invite.nameHint')}
        placeholder={t('invite.nameExample')}
        autoCapitalize="words"
      />
      {IS_DEMO ? (
        <Text variant="muted" tone="warning">
          {t('invite.demoNote')}
        </Text>
      ) : null}
      <Button label={t('invite.join')} loading={accept.isPending} onPress={() => void submit()} />
      {accept.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(accept.error).key)}
        </Text>
      ) : null}
    </>
  );
}
