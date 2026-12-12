import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Badge, ChoiceGroup, EmptyState, FormField, QueryState, Screen, Section, Text } from '@/components/ui';
import type { PublicPoll } from '@/data';
import { PollResults } from '@/features/community/cards';
import { useVotePoll } from '@/features/community/polls';
import { DemoBanner } from '@/features/public/demo-banner';
import { HouseCheck } from '@/features/public/house-check';
import { usePublicPage } from '@/features/public/public';
import { formatDate } from '@/lib/format';

/** One poll as households see it: the question, then pick an answer and confirm the house. */
export default function PublicPollScreen() {
  const { t } = useTranslation();
  const { slug, pollId } = useLocalSearchParams<{ slug: string; pollId: string }>();
  const page = usePublicPage(slug);
  return (
    <Screen title={t('poll.title')} back backTo={`/t/${slug}`}>
      <QueryState query={page}>
        {(p) => {
          const poll = p.polls.find((x) => x.id === pollId);
          if (!poll) return <EmptyState message={t('notFound', { ns: 'errors' })} />;
          return (
            <>
              <DemoBanner />
              <View className="gap-3">
                <View className="flex-row items-start gap-3">
                  <Text variant="title" className="flex-1">
                    {poll.question}
                  </Text>
                  <Badge label={poll.open ? t('poll.open') : t('poll.closed')} tone={poll.open ? 'success' : 'neutral'} />
                </View>
                <Text variant="caption">
                  {poll.open
                    ? poll.closesOn
                      ? t('poll.closesOn', { date: formatDate(poll.closesOn) })
                      : t('poll.noEnd')
                    : t('poll.closedLine')}
                </Text>
                {poll.note ? (
                  <Text selectable className="leading-6">
                    {poll.note}
                  </Text>
                ) : null}
              </View>
              {poll.open ? <VoteBox slug={slug} poll={poll} /> : null}
              <PublicResults poll={poll} />
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

function VoteBox({ slug, poll }: { slug: string; poll: PublicPoll }) {
  const { t } = useTranslation();
  const vote = useVotePoll(slug, poll.id);
  const [option, setOption] = useState<string | null>(null);
  const picked = option === null ? null : Number(option);
  return (
    <HouseCheck
      slug={slug}
      title={t('poll.yourAnswer')}
      hint={t('poll.voteHint')}
      buttonLabel={t('poll.sendAnswer')}
      send={(input) => vote.mutateAsync({ ...input, option: picked ?? 0 })}
      pending={vote.isPending}
      error={vote.error}
      blocked={picked === null ? t('poll.pickOptionFirst') : undefined}
      before={
        <FormField label={t('poll.pickOption')}>
          <ChoiceGroup
            label={t('poll.pickOption')}
            value={option ?? ''}
            onChange={setOption}
            options={poll.options.map((label, index) => ({ value: String(index), label }))}
          />
        </FormField>
      }
      done={(houseNo, again) => (
        <View className="gap-1">
          <Text className="font-semibold">
            {t('poll.thanks', { houseNo, option: picked === null ? '' : (poll.options[picked] ?? '') })}
          </Text>
          <Text variant="muted" role="link" onPress={again} className="text-primary underline">
            {t('poll.changeAnswer')}
          </Text>
        </View>
      )}
    />
  );
}

function PublicResults({ poll }: { poll: PublicPoll }) {
  const { t } = useTranslation();
  return (
    <Section title={t('poll.results')}>
      <Text variant="muted">{t('poll.answered', { count: poll.voteCount, total: poll.householdCount })}</Text>
      {poll.counts ? (
        <PollResults options={poll.options} counts={poll.counts} total={poll.voteCount} />
      ) : (
        <Text variant="muted">{t('poll.resultsLater')}</Text>
      )}
    </Section>
  );
}
