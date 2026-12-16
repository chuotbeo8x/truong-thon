import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Badge,
  Button,
  ChoiceGroup,
  ListGroup,
  ListItem,
  QueryState,
  Screen,
  Section,
  Separator,
  Sheet,
  Text,
  useToast,
} from '@/components/ui';
import { can, sortByHouseNumber } from '@/core';
import type { HouseholdRow, PollDetail, PollVote } from '@/data';
import { PollResults } from '@/features/community/cards';
import { useDeletePoll, usePoll, useRecordVoteInPerson, useSetPollClosed } from '@/features/community/polls';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { ShareButton } from '@/features/share/share-button';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { formatDate, formatTime } from '@/lib/format';
import { pollPageUrl } from '@/lib/links';

type Filter = 'waiting' | 'answered';

export default function PollScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const { pollId } = useLocalSearchParams<{ pollId: string }>();
  const poll = usePoll(groupId, pollId);
  const households = useHouseholds(groupId);
  const group = useGroup(groupId);
  const role = group.data?.role ?? null;
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <Screen
      title={t('poll.title')}
      back
      backTo={`/g/${groupId}/community`}
      footer={
        poll.data && can(role, 'poll.manage') ? <OpenCloseButton groupId={groupId} detail={poll.data} /> : null
      }
    >
      <QueryState query={poll}>
        {(detail) => (
          <>
            <View className="gap-3">
              <View className="flex-row items-start gap-3">
                <Text variant="title" className="flex-1">
                  {detail.poll.question}
                </Text>
                <Badge
                  label={detail.poll.open ? t('poll.open') : t('poll.closed')}
                  tone={detail.poll.open ? 'success' : 'neutral'}
                />
              </View>
              <Text variant="caption">
                {t('poll.postedOn', { date: formatDate(detail.poll.createdAt) })}
                {' · '}
                {detail.poll.open
                  ? detail.poll.closesOn
                    ? t('poll.closesOn', { date: formatDate(detail.poll.closesOn) })
                    : t('poll.noEnd')
                  : t('poll.closedLine')}
              </Text>
              {detail.poll.note ? <Text>{detail.poll.note}</Text> : null}
              <Text variant="muted">
                {detail.poll.showResults ? t('poll.resultsShown') : t('poll.resultsHidden')}
              </Text>
              {group.data && detail.poll.open ? (
                <ShareButton url={pollPageUrl(group.data.slug, detail.poll.id)} text={detail.poll.question} />
              ) : null}
            </View>
            <Results detail={detail} />
            <QueryState query={households}>
              {(rows) => <Houses detail={detail} households={rows} mayRecord={can(role, 'poll.manage')} />}
            </QueryState>
            {can(role, 'poll.delete') ? (
              <Button variant="ghost" label={t('poll.delete')} onPress={() => setConfirmDelete(true)} />
            ) : null}
            <DeleteSheet
              groupId={groupId}
              pollId={detail.poll.id}
              open={confirmDelete}
              onClose={() => setConfirmDelete(false)}
            />
          </>
        )}
      </QueryState>
    </Screen>
  );
}

function Results({ detail }: { detail: PollDetail }) {
  const { t } = useTranslation();
  const { poll } = detail;
  return (
    <Section title={t('poll.results')}>
      <Text variant="muted">{t('poll.answered', { count: poll.voteCount, total: poll.householdCount })}</Text>
      <PollResults options={poll.options} counts={poll.counts} total={poll.voteCount} />
    </Section>
  );
}

function Houses({
  detail,
  households,
  mayRecord,
}: {
  detail: PollDetail;
  households: HouseholdRow[];
  mayRecord: boolean;
}) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>('waiting');
  const [recording, setRecording] = useState<HouseholdRow | null>(null);
  const { answered, waiting } = useMemo(() => {
    const byId = new Map(detail.votes.filter((v) => v.householdId).map((v) => [v.householdId!, v]));
    const sorted = sortByHouseNumber(households);
    return {
      answered: sorted.filter((h) => byId.has(h.id)).map((h) => ({ household: h, vote: byId.get(h.id)! })),
      waiting: sorted.filter((h) => !byId.has(h.id)),
    };
  }, [detail.votes, households]);
  const mayChange = mayRecord && detail.poll.open;

  return (
    <Section title={t('poll.houses')}>
      <Text variant="muted">{t('poll.secretHint')}</Text>
      <ChoiceGroup
        label={t('poll.houses')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'waiting', label: t('poll.waitingCount', { count: waiting.length }) },
          { value: 'answered', label: t('poll.answeredCount', { count: answered.length }) },
        ]}
      />
      {filter === 'waiting' ? (
        waiting.length === 0 ? (
          <Text variant="muted">{t('poll.allAnswered')}</Text>
        ) : (
          <ListGroup>
            {waiting.map((h, index) => (
              <View key={h.id}>
                {index > 0 ? <Separator /> : null}
                <ListItem
                  house={h.houseNo}
                  title={h.name || t('household.houseNo', { houseNo: h.houseNo })}
                  right={
                    mayChange ? (
                      <Button size="sm" variant="secondary" label={t('poll.recordInPerson')} onPress={() => setRecording(h)} />
                    ) : null
                  }
                />
              </View>
            ))}
          </ListGroup>
        )
      ) : (
        <ListGroup>
          {answered.map(({ household: h, vote }, index) => (
            <View key={h.id}>
              {index > 0 ? <Separator /> : null}
              <ListItem
                house={h.houseNo}
                title={h.name || t('household.houseNo', { houseNo: h.houseNo })}
                subtitle={`${detail.poll.options[vote.option] ?? ''} · ${vote.inPerson ? t('poll.viaInPerson') : t('poll.viaSelf', { time: formatTime(vote.at), date: formatDate(vote.at) })}`}
                onPress={mayChange && vote.inPerson ? () => setRecording(h) : undefined}
              />
            </View>
          ))}
        </ListGroup>
      )}
      <RecordSheet
        detail={detail}
        household={recording}
        current={recording ? (detail.votes.find((v) => v.householdId === recording.id) ?? null) : null}
        onClose={() => setRecording(null)}
      />
    </Section>
  );
}

/** The leader writes down a house's answer given in person, or takes it back. */
function RecordSheet({
  detail,
  household,
  current,
  onClose,
}: {
  detail: PollDetail;
  household: HouseholdRow | null;
  current: PollVote | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const record = useRecordVoteInPerson(groupId, detail.poll.id);
  const save = (option: number | null) =>
    household &&
    record.mutate(
      { householdId: household.id, option },
      {
        onSuccess: () => {
          onClose();
          toast(option === null ? t('poll.voteRemoved') : t('poll.voteRecorded', { houseNo: household.houseNo }));
        },
      },
    );
  return (
    <Sheet
      open={!!household}
      onClose={onClose}
      title={household ? t('poll.recordFor', { houseNo: household.houseNo }) : ''}
    >
      <Text variant="muted">{t('poll.recordHint')}</Text>
      {detail.poll.options.map((option, index) => (
        <Button
          key={index}
          variant={current?.option === index ? 'primary' : 'secondary'}
          label={option}
          loading={record.isPending && record.variables?.option === index}
          onPress={() => save(index)}
        />
      ))}
      {current ? <Button variant="ghost" label={t('poll.removeVote')} onPress={() => save(null)} /> : null}
      {record.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(record.error).key)}
        </Text>
      ) : null}
    </Sheet>
  );
}

function OpenCloseButton({ groupId, detail }: { groupId: string; detail: PollDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const setClosed = useSetPollClosed(groupId, detail.poll.id);
  const open = detail.poll.open;
  return (
    <Button
      variant={open ? 'primary' : 'secondary'}
      label={open ? t('poll.close') : t('poll.reopen')}
      loading={setClosed.isPending}
      onPress={() =>
        setClosed.mutate(open, {
          onSuccess: () =>
            toast(open ? t('poll.closedToast') : t('poll.reopenedToast'), {
              action: { label: t('actions.undo'), onPress: () => setClosed.mutate(!open) },
            }),
        })
      }
    />
  );
}

/** Deleting a poll takes its answers with it, so it is asked once, in words. */
function DeleteSheet({ groupId, pollId, open, onClose }: { groupId: string; pollId: string; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const remove = useDeletePoll(groupId);
  return (
    <Sheet open={open} onClose={onClose} title={t('poll.deleteTitle')}>
      <Text>{t('poll.deleteBody')}</Text>
      <Button
        variant="destructive"
        label={t('poll.deleteForever')}
        loading={remove.isPending}
        onPress={() =>
          remove.mutate(pollId, {
            onSuccess: () => {
              onClose();
              toast(t('poll.deleted'));
              router.replace({ pathname: '/g/[groupId]/community', params: { groupId } });
            },
          })
        }
      />
      <Button variant="secondary" label={t('actions.cancel')} onPress={onClose} />
    </Sheet>
  );
}
