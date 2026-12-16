import { router, useLocalSearchParams } from 'expo-router';
import { HandCoins, Megaphone, Receipt, ShieldCheck } from '@/components/ui/icons';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  EmptyState,
  IconTile,
  ListGroup,
  ListItem,
  PressableCard,
  QueryState,
  Screen,
  Section,
  Separator,
  Text,
} from '@/components/ui';
import { sortByHouseNumber } from '@/core';
import type { PublicPage, PublicRoster } from '@/data';
import { PollCard, RosterCard } from '@/features/community/cards';
import { useDutySchedule } from '@/features/community/duty';
import { CollectionLineText } from '@/features/public/collection-line-text';
import { FundSummary } from '@/features/fund/fund-summary';
import { ReceiptPhotos } from '@/features/fund/receipt-photos';
import { NoticeCard } from '@/features/notices/notice-card';
import { DemoBanner } from '@/features/public/demo-banner';
import { usePublicHouses, usePublicPage, useRememberVisitedGroup } from '@/features/public/public';
import { PublicPushCard } from '@/features/public/push-card';
import { formatDate, formatMoney } from '@/lib/format';

/** What every household sees, with no sign-in: notices first, then where the group's money went. */
export default function PublicGroupScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const page = usePublicPage(slug);
  return <QueryState query={page}>{(p) => <PublicBody page={p} />}</QueryState>;
}

function PublicBody({ page }: { page: PublicPage }) {
  const { t } = useTranslation();
  const { group, notices, collections, expenses, fund, polls, rosters } = page;
  const rememberVisited = useRememberVisitedGroup();
  useEffect(() => {
    rememberVisited({ slug: group.slug, name: group.name, area: group.area });
  }, [group.area, group.name, group.slug, rememberVisited]);
  const nothing =
    notices.length === 0 && collections.length === 0 && expenses.length === 0 && polls.length === 0 && rosters.length === 0;
  return (
    <Screen brand title={group.name} eyebrow={group.area || undefined}>
      <DemoBanner />
      {nothing ? <EmptyState icon={Megaphone} kind="notice" message={t('public.empty')} /> : null}

      {notices.length > 0 ? (
        <Section title={t('public.notices')}>
          {notices.map((n) => (
            <NoticeCard
              key={n.id}
              notice={n}
              showAcks={false}
              onPress={() =>
                router.push({ pathname: '/t/[slug]/n/[noticeId]', params: { slug: group.slug, noticeId: n.id } })
              }
            />
          ))}
        </Section>
      ) : null}

      {polls.length > 0 ? (
        <Section title={t('public.polls')}>
          {polls.map((p) => (
            <PollCard
              key={p.id}
              poll={p}
              onPress={() => router.push({ pathname: '/t/[slug]/p/[pollId]', params: { slug: group.slug, pollId: p.id } })}
            />
          ))}
        </Section>
      ) : null}

      {rosters.length > 0 ? (
        <Section title={t('public.rosters')}>
          {rosters.map((r) => (
            <PublicRosterCard key={r.id} slug={group.slug} roster={r} />
          ))}
        </Section>
      ) : null}

      {collections.length > 0 || expenses.length > 0 ? (
        <Section title={t('public.fund')}>
          <FundSummary collected={fund.collected} spent={fund.spent} />
          {collections.map((c) => (
            <PressableCard
              key={c.id}
              accessibilityLabel={c.name}
              onPress={() =>
                router.push({
                  pathname: '/t/[slug]/c/[collectionId]',
                  params: { slug: group.slug, collectionId: c.id },
                })
              }
            >
              <View className="flex-row items-start gap-3">
                <IconTile icon={HandCoins} kind="income" />
                <View className="flex-1 gap-0.5">
                  <Text variant="subheading">{c.name}</Text>
                  <CollectionLineText collection={c} />
                </View>
              </View>
              <Text className="font-semibold">
                {t('public.contributed', { count: c.contributions.length, amount: formatMoney(c.collected) })}
              </Text>
            </PressableCard>
          ))}
        </Section>
      ) : null}

      {expenses.length > 0 ? (
        <Section title={t('fund.expenses')}>
          <ListGroup>
            {expenses.map((e, index) => (
              <View key={e.id}>
                {index > 0 ? <Separator /> : null}
                <ListItem
                  icon={Receipt}
                  kind="expense"
                  title={e.note}
                  subtitle={formatDate(e.spentOn)}
                  right={<Text className="font-semibold tabular-nums">{formatMoney(e.amount)}</Text>}
                />
                {e.photos.length > 0 ? (
                  <View className="px-4 pb-3">
                    <ReceiptPhotos photos={e.photos} />
                  </View>
                ) : null}
              </View>
            ))}
          </ListGroup>
        </Section>
      ) : null}

      <PublicPushCard slug={group.slug} groupName={group.name} />

      <ListGroup>
        <ListItem
          icon={ShieldCheck}
          title={t('privacy.title')}
          subtitle={t('privacy.link')}
          onPress={() => router.push({ pathname: '/t/[slug]/du-lieu', params: { slug: group.slug } })}
        />
      </ListGroup>
    </Screen>
  );
}

/** A roster as households see it: the next turn, then two more. */
function PublicRosterCard({ slug, roster }: { slug: string; roster: PublicRoster }) {
  // A changed turn can name a house left out of the rota, so look numbers up among all houses.
  const houses = usePublicHouses(slug);
  const order = useMemo(() => sortByHouseNumber(roster.order).map((h) => h.id), [roster.order]);
  const { upcoming } = useDutySchedule(roster, order, { past: 0, upcoming: 3 });
  const houseNos = (ids: readonly string[]) =>
    ids.map((id) => (houses.data ?? roster.order).find((h) => h.id === id)?.houseNo).filter((n): n is string => !!n);
  const [next, ...later] = upcoming.map((turn) => ({ on: turn.on, houseNos: houseNos(turn.householdIds) }));
  return <RosterCard roster={roster} next={next ?? null} later={later} />;
}
