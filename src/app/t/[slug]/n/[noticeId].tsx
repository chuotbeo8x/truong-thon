import { useLocalSearchParams } from 'expo-router';
import { CircleCheck } from '@/components/ui/icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, EmptyState, FormField, Icon, Input, QueryState, Screen, Section, Text } from '@/components/ui';
import { isLastFourInput } from '@/core';
import type { AckResult, NoticeSummary } from '@/data';
import { MeetingLine } from '@/features/notices/notice-card';
import { DemoBanner } from '@/features/public/demo-banner';
import { HousePicker } from '@/features/public/house-picker';
import { useAckNotice, usePublicPage, useRememberedHouse } from '@/features/public/public';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { formatDate, formatTime } from '@/lib/format';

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
  const errorText = useErrorText();
  const remembered = useRememberedHouse(slug);
  const ack = useAckNotice(slug, noticeId);
  const [picked, setPicked] = useState<string | null>(null);
  const [lastFour, setLastFour] = useState('');
  const [result, setResult] = useState<AckResult | null>(null);
  const [touched, setTouched] = useState(false);
  const householdId = picked ?? remembered.householdId;
  const digitsOk = isLastFourInput(lastFour);

  const send = (consent: boolean) => {
    setTouched(true);
    if (!householdId || !digitsOk) return;
    ack.mutate(
      { householdId, lastFour, consent },
      {
        onSuccess: (r) => {
          setResult(r);
          if (r.status === 'ok') remembered.remember(householdId);
        },
      },
    );
  };

  if (result?.status === 'ok') {
    return (
      <Card>
        <View className="flex-row items-center gap-3">
          <Icon as={CircleCheck} size={24} tone="success" />
          <Text className="flex-1 font-semibold">{t('public.thanks', { houseNo: result.houseNo })}</Text>
        </View>
      </Card>
    );
  }

  if (result?.status === 'needsConsent') {
    return (
      <Section title={t('public.consentTitle')}>
        <Text>{t('public.consent')}</Text>
        <Button label={t('public.consentAgree')} loading={ack.isPending} onPress={() => send(true)} />
      </Section>
    );
  }

  const problem =
    result?.status === 'wrong'
      ? t('ack.wrong', { ns: 'errors' })
      : result?.status === 'noPhone'
        ? t('ack.noPhone', { ns: 'errors' })
        : result?.status === 'locked'
          ? t('ack.locked', { ns: 'errors', time: formatTime(result.until) })
          : ack.error
            ? errorText(toAppError(ack.error).key)
            : undefined;

  return (
    <Section title={t('public.ackTitle')}>
      <Text variant="muted">{t('public.ackHint')}</Text>
      <HousePicker
        slug={slug}
        value={householdId}
        onChange={(h) => {
          setPicked(h.id);
          setResult(null);
        }}
      />
      {touched && !householdId ? (
        <Text tone="danger" role="alert">
          {t('public.pickHouseFirst')}
        </Text>
      ) : null}
      <FormField
        label={t('public.lastFour')}
        hint={t('public.lastFourHint')}
        error={touched && !digitsOk ? t('public.lastFourError') : undefined}
      >
        <Input
          value={lastFour}
          onChangeText={(v) => {
            setLastFour(v.replace(/\D/g, '').slice(0, 4));
            setResult(null);
          }}
          keyboardType="number-pad"
          maxLength={4}
          accessibilityLabel={t('public.lastFour')}
        />
      </FormField>
      {problem ? (
        <Text tone="danger" role="alert">
          {problem}
        </Text>
      ) : null}
      <Button label={t('public.ackButton')} loading={ack.isPending} onPress={() => send(false)} />
    </Section>
  );
}
