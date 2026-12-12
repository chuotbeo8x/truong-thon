import { CalendarClock } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon, PressableCard, Progress, Text } from '@/components/ui';
import type { NoticeSummary } from '@/data';
import { formatDate, formatTime } from '@/lib/format';

/** One notice in a list, on the group's screens and on the public page. */
export function NoticeCard({ notice, onPress, showAcks }: { notice: NoticeSummary; onPress: () => void; showAcks: boolean }) {
  const { t } = useTranslation();
  return (
    <PressableCard accessibilityLabel={notice.title} onPress={onPress}>
      <View className="gap-1">
        <Text variant="subheading">{notice.title}</Text>
        <Text variant="caption">{t('notice.postedOn', { date: formatDate(notice.createdAt) })}</Text>
      </View>
      {notice.meetingAt ? <MeetingLine at={notice.meetingAt} /> : null}
      {showAcks && notice.needsAck ? (
        <View className="gap-2">
          <Text variant="muted">
            {t('notice.ackCount', { acked: notice.ackCount, total: notice.householdCount })}
          </Text>
          <Progress value={notice.ackCount} max={notice.householdCount} />
        </View>
      ) : null}
    </PressableCard>
  );
}

export function MeetingLine({ at }: { at: string }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center gap-2">
      <Icon as={CalendarClock} tone="primary" size={20} />
      <Text className="flex-1 font-medium">{t('notice.meetingAt', { time: formatTime(at), date: formatDate(at) })}</Text>
    </View>
  );
}
