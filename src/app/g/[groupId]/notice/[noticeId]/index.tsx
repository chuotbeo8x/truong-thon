import { router, useLocalSearchParams } from 'expo-router';
import { CheckCheck } from '@/components/ui/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Card,
  ChoiceGroup,
  EmptyState,
  ListGroup,
  ListItem,
  Progress,
  QueryState,
  Screen,
  Section,
  Separator,
  Sheet,
  Text,
  useToast,
} from '@/components/ui';
import { can, sortByHouseNumber } from '@/core';
import type { HouseholdRow, NoticeDetail } from '@/data';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { MeetingLine } from '@/features/notices/notice-card';
import { useDeleteNotice, useNotice, useToldInPerson } from '@/features/notices/notices';
import { ShareButton } from '@/features/share/share-button';
import { noticePageUrl } from '@/lib/links';
import { formatDate, formatTime } from '@/lib/format';

type Filter = 'notAcked' | 'acked';

export default function NoticeDetailScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const { noticeId } = useLocalSearchParams<{ noticeId: string }>();
  const notice = useNotice(groupId, noticeId);
  const households = useHouseholds(groupId);
  const group = useGroup(groupId);
  const remove = useDeleteNotice(groupId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const role = group.data?.role ?? null;

  return (
    <Screen
      title={notice.data?.notice.title ?? t('tabs.notices')}
      back
      backTo={`/g/${groupId}/notices`}
      footer={
        notice.data?.notice.needsAck ? (
          <Button
            variant="secondary"
            label={t('notice.print')}
            onPress={() =>
              router.push({ pathname: '/g/[groupId]/notice/[noticeId]/print', params: { groupId, noticeId } })
            }
          />
        ) : null
      }
    >
      <QueryState query={notice}>
        {(detail) => (
          <>
            <View className="gap-3">
              <Text variant="caption">
                {t('notice.postedOn', { date: formatDate(detail.notice.createdAt) })}
                {detail.notice.editedAt
                  ? ` · ${t('public.edited', { count: detail.notice.editCount, date: formatDate(detail.notice.editedAt) })}`
                  : ''}
              </Text>
              {detail.notice.meetingAt ? <MeetingLine at={detail.notice.meetingAt} /> : null}
              {detail.notice.body ? <Text>{detail.notice.body}</Text> : null}
              {group.data ? (
                <ShareButton url={noticePageUrl(group.data.slug, detail.notice.id)} text={detail.notice.title} />
              ) : null}
              {can(role, 'notice.edit') || can(role, 'notice.delete') ? (
                <View className="flex-row gap-2">
                  {can(role, 'notice.edit') ? (
                    <Button
                      className="flex-1"
                      variant="secondary"
                      label={t('notice.edit')}
                      onPress={() =>
                        router.push({
                          pathname: '/g/[groupId]/notice/[noticeId]/edit',
                          params: { groupId, noticeId },
                        })
                      }
                    />
                  ) : null}
                  {can(role, 'notice.delete') ? (
                    <Button
                      className="flex-1"
                      variant="ghost"
                      label={t('notice.delete')}
                      onPress={() => setConfirmDelete(true)}
                    />
                  ) : null}
                </View>
              ) : null}
            </View>
            {detail.notice.needsAck ? (
              <QueryState query={households}>{(rows) => <AckSection detail={detail} households={rows} />}</QueryState>
            ) : (
              <Text variant="muted">{t('notice.noAckNeeded')}</Text>
            )}
          </>
        )}
      </QueryState>
      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t('notice.deleteTitle')}>
        <Text variant="muted">{t('notice.deleteBody')}</Text>
        <View className="flex-row gap-2">
          <Button
            className="flex-1"
            variant="secondary"
            label={t('actions.cancel')}
            onPress={() => setConfirmDelete(false)}
          />
          <Button
            className="flex-1"
            variant="destructive"
            label={t('notice.deleteForever')}
            loading={remove.isPending}
            onPress={() =>
              remove.mutate(noticeId, {
                onSuccess: () => {
                  setConfirmDelete(false);
                  toast(t('notice.deleted'));
                  router.replace({ pathname: '/g/[groupId]/notices', params: { groupId } });
                },
              })
            }
          />
        </View>
      </Sheet>
    </Screen>
  );
}

function AckSection({ detail, households }: { detail: NoticeDetail; households: HouseholdRow[] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const told = useToldInPerson(groupId, detail.notice.id);
  const [filter, setFilter] = useState<Filter>('notAcked');
  const mayMark = can(group.data?.role ?? null, 'notice.create');

  const { acked, notAcked } = useMemo(() => {
    const byId = new Map(detail.acks.map((a) => [a.householdId, a]));
    const sorted = sortByHouseNumber(households);
    return {
      acked: sorted.filter((h) => byId.has(h.id)).map((h) => ({ household: h, ack: byId.get(h.id)! })),
      notAcked: sorted.filter((h) => !byId.has(h.id)),
    };
  }, [detail.acks, households]);

  const markTold = (household: HouseholdRow) =>
    told.mutate(
      { householdId: household.id, told: true },
      {
        onSuccess: () =>
          toast(t('notice.toldToast', { houseNo: household.houseNo }), {
            action: {
              label: t('actions.undo'),
              onPress: () => told.mutate({ householdId: household.id, told: false }),
            },
          }),
      },
    );

  return (
    <Section title={t('notice.ackTitle')}>
      <Card>
        <Text variant="money">{t('notice.ackCount', { acked: acked.length, total: households.length })}</Text>
        <Progress value={acked.length} max={households.length} />
      </Card>
      <ChoiceGroup
        label={t('notice.ackTitle')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'notAcked', label: t('notice.notAckedCount', { count: notAcked.length }) },
          { value: 'acked', label: t('notice.ackedCount', { count: acked.length }) },
        ]}
      />
      {filter === 'notAcked' ? (
        notAcked.length === 0 ? (
          <EmptyState icon={CheckCheck} message={t('notice.allAcked')} />
        ) : (
          <ListGroup>
            {notAcked.map((h, index) => (
              <View key={h.id}>
                {index > 0 ? <Separator /> : null}
                <ListItem
                  house={h.houseNo}
                  title={h.name || t('household.houseNo', { houseNo: h.houseNo })}
                  right={
                    mayMark ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        label={t('notice.toldInPerson')}
                        onPress={() => markTold(h)}
                      />
                    ) : null
                  }
                />
              </View>
            ))}
          </ListGroup>
        )
      ) : (
        <ListGroup>
          {acked.map(({ household: h, ack }, index) => (
            <View key={h.id}>
              {index > 0 ? <Separator /> : null}
              <ListItem
                house={h.houseNo}
                title={h.name || t('household.houseNo', { houseNo: h.houseNo })}
                subtitle={
                  ack.pending
                    ? `${t('notice.viaInPerson')} · ${t('offline.notSent')}`
                    : ack.inPerson
                      ? t('notice.viaInPerson')
                      : t('notice.viaSelf', { time: formatTime(ack.at), date: formatDate(ack.at) })
                }
              />
            </View>
          ))}
        </ListGroup>
      )}
    </Section>
  );
}
