import { useLocalSearchParams } from 'expo-router';
import { Printer } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { Platform, View, type ViewProps } from 'react-native';

import { Button, QueryState, Screen, Text } from '@/components/ui';
import { sortByHouseNumber } from '@/core';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { MeetingLine } from '@/features/notices/notice-card';
import { useNotice } from '@/features/notices/notices';

/** react-native-web turns dataSet into data-* attributes; global.css hides these when printing. */
const printHidden = { dataSet: { printHidden: true } } as unknown as ViewProps;

/** A4 sheet to carry door to door: every house in street order, a box to tick and a place to sign. */
export default function PrintNoticeScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const { noticeId } = useLocalSearchParams<{ noticeId: string }>();
  const group = useGroup(groupId);
  const notice = useNotice(groupId, noticeId);
  const households = useHouseholds(groupId);

  return (
    <Screen back backTo={`/g/${groupId}/notice/${noticeId}`} title={t('notice.print')}>
      {Platform.OS === 'web' ? (
        <View {...printHidden} className="gap-2">
          <Text variant="muted">{t('notice.printHint')}</Text>
          <Button icon={Printer} label={t('notice.printNow')} onPress={() => window.print()} />
        </View>
      ) : (
        <Text variant="muted">{t('notice.printOnComputer')}</Text>
      )}
      <QueryState query={notice}>
        {(detail) => (
          <QueryState query={households}>
            {(rows) => {
              const acked = new Map(detail.acks.map((a) => [a.householdId, a]));
              return (
                <View className="gap-4 bg-background">
                  <View className="gap-1">
                    <Text variant="caption">{group.data?.name}</Text>
                    <Text variant="heading">{detail.notice.title}</Text>
                    {detail.notice.meetingAt ? <MeetingLine at={detail.notice.meetingAt} /> : null}
                  </View>
                  <View className="border border-border">
                    <View className="flex-row border-b border-border bg-surface">
                      <Cell className="w-20 font-semibold">{t('print.houseNo')}</Cell>
                      <Cell className="flex-1 font-semibold">{t('print.name')}</Cell>
                      <Cell className="w-24 font-semibold">{t('print.acked')}</Cell>
                      <Cell className="w-28 font-semibold">{t('print.signature')}</Cell>
                    </View>
                    {sortByHouseNumber(rows).map((h) => (
                      <View key={h.id} className="min-h-11 flex-row border-b border-border">
                        <Cell className="w-20">{h.houseNo}</Cell>
                        <Cell className="flex-1">{h.name}</Cell>
                        <Cell className="w-24">{acked.has(h.id) ? t('print.yes') : ''}</Cell>
                        <Cell className="w-28"> </Cell>
                      </View>
                    ))}
                  </View>
                </View>
              );
            }}
          </QueryState>
        )}
      </QueryState>
    </Screen>
  );
}

function Cell({ className, children }: { className?: string; children: string }) {
  return <Text className={`border-r border-border px-2 py-2 text-sm ${className ?? ''}`}>{children}</Text>;
}
