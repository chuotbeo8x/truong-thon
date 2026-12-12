import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, QueryState, Screen, Text } from '@/components/ui';
import type { NoticeSummary } from '@/data';
import { MeetingLine } from '@/features/notices/notice-card';
import { DemoBanner } from '@/features/public/demo-banner';
import { HouseCheck } from '@/features/public/house-check';
import { useAckNotice, usePublicPage } from '@/features/public/public';
import { formatDate } from '@/lib/format';

/** One notice as households see it, with the "my house knows" step at the end. */
export default function PublicNoticeScreen() {
  const { t } = useTranslation();
  const { slug, noticeId } = useLocalSearchParams<{ slug: string; noticeId: string }>();
  const page = usePublicPage(slug);
  return (
    <Screen title={t('public.notice')} back backTo={`/t/${slug}`}>
      <QueryState query={page}>
        {(p) => {
          const notice = p.notices.find((n) => n.id === noticeId);
          if (!notice) return <EmptyState message={t('notFound', { ns: 'errors' })} />;
          return (
            <>
              <DemoBanner />
              <NoticeBody notice={notice} />
              {notice.needsAck ? <AckBox slug={slug} noticeId={notice.id} /> : null}
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

function NoticeBody({ notice }: { notice: NoticeSummary }) {
  const { t } = useTranslation();
  return (
    <View className="gap-3">
      <Text variant="title">{notice.title}</Text>
      <Text variant="caption">{t('notice.postedOn', { date: formatDate(notice.createdAt) })}</Text>
      {notice.meetingAt ? <MeetingLine at={notice.meetingAt} /> : null}
      <Text selectable className="leading-6">
        {notice.body}
      </Text>
      {notice.editCount > 0 && notice.editedAt ? (
        <Text variant="caption">
          {t('public.edited', { count: notice.editCount, date: formatDate(notice.editedAt) })}
        </Text>
      ) : null}
    </View>
  );
}

function AckBox({ slug, noticeId }: { slug: string; noticeId: string }) {
  const { t } = useTranslation();
  const ack = useAckNotice(slug, noticeId);
  return (
    <HouseCheck
      slug={slug}
      title={t('public.ackTitle')}
      hint={t('public.ackHint')}
      buttonLabel={t('public.ackButton')}
      send={(input) => ack.mutateAsync(input)}
      pending={ack.isPending}
      error={ack.error}
      done={(houseNo) => <Text className="font-semibold">{t('public.thanks', { houseNo })}</Text>}
    />
  );
}
