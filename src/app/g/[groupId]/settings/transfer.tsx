import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ListGroup,
  ListItem,
  QueryState,
  Screen,
  Separator,
  Text,
  useToast,
} from '@/components/ui';
import { Crown, UserPlus } from '@/components/ui/icons';
import { IS_DEMO, type LeadershipOffer } from '@/data';
import { useCancelLeadershipOffer, useHelpers, useLeadershipOffer, useOfferLeadership } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { ShareButton } from '@/features/share/share-button';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { leadershipUrl } from '@/lib/links';

/** Hand the group to a helper. Nothing changes until the helper opens the link and presses "Nhận". */
export default function TransferScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const offer = useLeadershipOffer(groupId);
  return (
    <Screen title={t('leadership.title')} back backTo={`/g/${groupId}/settings`}>
      <Text variant="muted">{t('leadership.hint')}</Text>
      <QueryState query={offer}>
        {(current) => (current ? <Waiting groupId={groupId} offer={current} /> : <ChooseHelper groupId={groupId} />)}
      </QueryState>
    </Screen>
  );
}

function ChooseHelper({ groupId }: { groupId: string }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const helpers = useHelpers(groupId);
  const make = useOfferLeadership(groupId);
  return (
    <QueryState query={helpers}>
      {(list) =>
        list.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            kind="group"
            message={t('leadership.noHelpers')}
            actions={[
              {
                label: t('helpers.inviteTitle'),
                onPress: () => router.push({ pathname: '/g/[groupId]/settings/helpers', params: { groupId } }),
              },
            ]}
          />
        ) : (
          <>
            <Text className="font-medium">{t('leadership.choose')}</Text>
            <ListGroup>
              {list.map((h, index) => (
                <View key={h.id}>
                  {index > 0 ? <Separator /> : null}
                  <ListItem
                    icon={Crown}
                    kind="group"
                    title={h.name}
                    right={
                      <Button
                        size="sm"
                        variant="secondary"
                        label={t('leadership.pick')}
                        loading={make.isPending && make.variables === h.id}
                        disabled={make.isPending}
                        onPress={() => make.mutate(h.id)}
                      />
                    }
                  />
                </View>
              ))}
            </ListGroup>
            {make.error ? (
              <Text tone="danger" role="alert">
                {errorText(toAppError(make.error).key)}
              </Text>
            ) : null}
          </>
        )
      }
    </QueryState>
  );
}

function Waiting({ groupId, offer }: { groupId: string; offer: LeadershipOffer }) {
  const { t } = useTranslation();
  const toast = useToast();
  const cancel = useCancelLeadershipOffer(groupId);
  const url = leadershipUrl(offer.token);
  return (
    <>
      <Card>
        <Text variant="heading">{t('leadership.waiting', { name: offer.helper.name })}</Text>
        <Text variant="muted">{t('leadership.linkHint', { name: offer.helper.name })}</Text>
        <Text selectable className="text-primary">
          {url}
        </Text>
        <ShareButton url={url} text={t('leadership.shareText')} />
      </Card>
      {IS_DEMO ? (
        <Card className="bg-warning/10">
          <Text variant="muted">{t('leadership.demoNote', { name: offer.helper.name })}</Text>
          <Button
            variant="secondary"
            label={t('leadership.demoOpen')}
            onPress={() => router.push({ pathname: '/nhan-quyen/[token]', params: { token: offer.token } })}
          />
        </Card>
      ) : null}
      <Button
        variant="ghost"
        label={t('leadership.cancel')}
        loading={cancel.isPending}
        onPress={() => cancel.mutate(undefined, { onSuccess: () => toast(t('leadership.cancelled')) })}
      />
    </>
  );
}
