import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  EmptyState,
  ListGroup,
  ListItem,
  QueryState,
  Screen,
  Section,
  Separator,
  Text,
  useToast,
} from '@/components/ui';
import { UserPlus } from '@/components/ui/icons';
import { LIMITS } from '@/core';
import { IS_DEMO, REMOVED_SAMPLE_ID } from '@/data';
import { useHelpers, useInviteLink, useRemoveHelper, useRestoreHelper } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { ShareButton } from '@/features/share/share-button';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { inviteUrl } from '@/lib/links';

/** People who help the leader: they can add households, record payments and post notices. */
export default function HelpersScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const helpers = useHelpers(groupId);
  const invite = useInviteLink(groupId);
  const remove = useRemoveHelper(groupId);
  const restore = useRestoreHelper(groupId);

  return (
    <Screen title={t('helpers.title')} back backTo={`/g/${groupId}/settings`}>
      <Text variant="muted">{t('helpers.hint', { max: LIMITS.helpersPerGroup })}</Text>
      <QueryState query={helpers}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState icon={UserPlus} kind="group" message={t('helpers.empty')} />
          ) : (
            <ListGroup>
              {list.map((h, index) => (
                <View key={h.id}>
                  {index > 0 ? <Separator /> : null}
                  <ListItem
                    title={h.name}
                    right={
                      <Button
                        size="sm"
                        variant="ghost"
                        label={t('helpers.remove')}
                        onPress={() =>
                          remove.mutate(h.id, {
                            onSuccess: () =>
                              toast(t('helpers.removed', { name: h.name }), {
                                action: { label: t('actions.undo'), onPress: () => restore.mutate(h) },
                              }),
                          })
                        }
                      />
                    }
                  />
                </View>
              ))}
            </ListGroup>
          )
        }
      </QueryState>
      {IS_DEMO ? (
        <Button
          variant="ghost"
          label={t('groups.demoRemoved')}
          onPress={() => router.push({ pathname: '/g/[groupId]/notices', params: { groupId: REMOVED_SAMPLE_ID } })}
        />
      ) : null}
      <Section title={t('helpers.inviteTitle')}>
        {invite.data ? (
          <>
            <Card>
              <Text variant="muted">{t('helpers.linkHint')}</Text>
              <Text selectable className="text-primary">
                {inviteUrl(invite.data)}
              </Text>
              <ShareButton url={inviteUrl(invite.data)} text={t('helpers.shareText')} />
            </Card>
            {IS_DEMO ? (
              <Card className="bg-warning/10">
                <Text variant="muted">{t('helpers.demoNote')}</Text>
                <Button
                  variant="secondary"
                  label={t('helpers.demoOpen')}
                  onPress={() => router.push({ pathname: '/moi/[token]', params: { token: invite.data } })}
                />
              </Card>
            ) : null}
          </>
        ) : (
          <Button label={t('helpers.invite')} loading={invite.isPending} onPress={() => invite.mutate()} />
        )}
        {invite.error ? (
          <Text tone="danger" role="alert">
            {errorText(toAppError(invite.error).key)}
          </Text>
        ) : null}
      </Section>
    </Screen>
  );
}
