import { router, useLocalSearchParams } from 'expo-router';
import { Megaphone } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, PressableCard, QueryState, Screen, Section, Separator, Text } from '@/components/ui';
import type { PublicPage } from '@/data';
import { CollectionLineText } from '@/features/public/collection-line-text';
import { FundSummary } from '@/features/fund/fund-summary';
import { NoticeCard } from '@/features/notices/notice-card';
import { DemoBanner } from '@/features/public/demo-banner';
import { usePublicPage } from '@/features/public/public';
import { formatDate, formatMoney } from '@/lib/format';

/** What every household sees, with no sign-in: notices first, then where the group's money went. */
export default function PublicGroupScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const page = usePublicPage(slug);
  return (
    <QueryState query={page}>{(p) => <PublicBody page={p} />}</QueryState>
  );
}

function PublicBody({ page }: { page: PublicPage }) {
  const { t } = useTranslation();
  const { group, notices, collections, expenses, fund } = page;
  const nothing = notices.length === 0 && collections.length === 0 && expenses.length === 0;
  return (
    <Screen title={group.name} eyebrow={group.area || undefined}>
      <DemoBanner />
      {nothing ? <EmptyState icon={Megaphone} message={t('public.empty')} /> : null}

      {notices.length > 0 ? (
        <Section title={t('public.notices')}>
          {notices.map((n) => (
            <NoticeCard
              key={n.id}
              notice={n}
              showAcks={false}
              onPress={() => router.push({ pathname: '/t/[slug]/n/[noticeId]', params: { slug: group.slug, noticeId: n.id } })}
            />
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
                router.push({ pathname: '/t/[slug]/c/[collectionId]', params: { slug: group.slug, collectionId: c.id } })
              }
            >
              <Text variant="subheading">{c.name}</Text>
              <CollectionLineText collection={c} />
              <Text variant="muted">
                {t('public.contributed', { count: c.contributions.length, amount: formatMoney(c.collected) })}
              </Text>
            </PressableCard>
          ))}
        </Section>
      ) : null}

      {expenses.length > 0 ? (
        <Section title={t('fund.expenses')}>
          <View className="rounded-lg border border-border">
            {expenses.map((e, index) => (
              <View key={e.id}>
                {index > 0 ? <Separator /> : null}
                <View className="min-h-12 flex-row items-center gap-3 px-4 py-3">
                  <View className="flex-1 gap-1">
                    <Text>{e.note}</Text>
                    <Text variant="caption">{formatDate(e.spentOn)}</Text>
                  </View>
                  <Text className="font-semibold">{formatMoney(e.amount)}</Text>
                </View>
              </View>
            ))}
          </View>
        </Section>
      ) : null}
    </Screen>
  );
}
