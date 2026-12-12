import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, Card, IconTile, QueryState, Screen, Text, useToast } from '@/components/ui';
import { Crown } from '@/components/ui/icons';
import { IS_DEMO } from '@/data';
import { useAcceptLeadership, useLeadershipInvite } from '@/features/groups/groups';
import { RequireSignIn } from '@/features/session/require-sign-in';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';

/** Opened by the helper from the leader's link: pressing "Nhận" makes them the leader. */
export default function AcceptLeadershipScreen() {
  return (
    <RequireSignIn>
      <AcceptLeadership />
    </RequireSignIn>
  );
}

function AcceptLeadership() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const { token } = useLocalSearchParams<{ token: string }>();
  const invite = useLeadershipInvite(token);
  const accept = useAcceptLeadership();
  return (
    <Screen title={t('leadership.acceptTitle')} back backTo="/groups">
      <QueryState query={invite}>
        {(it) => (
          <>
            <Card className="items-center gap-3 py-6">
              <IconTile icon={Crown} kind="group" size="lg" />
              <Text variant="heading" className="text-center">
                {it.groupName}
              </Text>
              <Text className="text-center">{t('leadership.acceptBody', { name: it.helperName })}</Text>
              <Text variant="muted" className="text-center">
                {t('leadership.acceptAfter')}
              </Text>
            </Card>
            {IS_DEMO ? (
              <Text variant="muted" tone="warning">
                {t('leadership.demoAccept', { name: it.helperName })}
              </Text>
            ) : null}
            <Button
              label={t('leadership.accept')}
              loading={accept.isPending}
              onPress={() =>
                accept.mutate(it.token, {
                  onSuccess: (groupId) => {
                    toast(IS_DEMO ? t('leadership.acceptedDemo', { name: it.helperName }) : t('leadership.accepted'));
                    router.replace({ pathname: '/g/[groupId]/notices', params: { groupId } });
                  },
                })
              }
            />
            {accept.error ? (
              <Text tone="danger" role="alert">
                {errorText(toAppError(accept.error).key)}
              </Text>
            ) : null}
          </>
        )}
      </QueryState>
    </Screen>
  );
}
