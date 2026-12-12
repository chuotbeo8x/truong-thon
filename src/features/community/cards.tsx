import { BrushCleaning, Vote } from '@/components/ui/icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Badge, Card, HousePlate, IconTile, PressableCard, Progress, Text } from '@/components/ui';
import type { EveryWeeks } from '@/core';
import { formatDate, formatWeekdayDate } from '@/lib/format';

/** One poll in a list, on the group's screens and on the public page. */
export function PollCard({
  poll,
  onPress,
}: {
  poll: { question: string; open: boolean; closesOn: string | null; voteCount: number; householdCount: number };
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <PressableCard accessibilityLabel={poll.question} onPress={onPress}>
      <View className="flex-row items-start gap-3">
        <IconTile icon={Vote} kind="poll" />
        <View className="flex-1 gap-0.5">
          <Text variant="subheading">{poll.question}</Text>
          <Text variant="caption">
            {poll.open
              ? poll.closesOn
                ? t('poll.closesOn', { date: formatDate(poll.closesOn) })
                : t('poll.noEnd')
              : t('poll.closedLine')}
          </Text>
        </View>
        <Badge label={poll.open ? t('poll.open') : t('poll.closed')} tone={poll.open ? 'success' : 'neutral'} />
      </View>
      <View className="gap-2">
        <Text variant="muted">{t('poll.answered', { count: poll.voteCount, total: poll.householdCount })}</Text>
        <Progress value={poll.voteCount} max={poll.householdCount} />
      </View>
    </PressableCard>
  );
}

/** How often a roster comes round, in words: "Mỗi tuần, 2 nhà một lượt". */
export function useRosterLine() {
  const { t } = useTranslation();
  return (roster: { everyWeeks: EveryWeeks; housesPerTurn: number }) =>
    t('duty.line', { every: t(`duty.every.${roster.everyWeeks}`), count: roster.housesPerTurn });
}

/** House numbers of one turn, as plates. */
export function TurnHouses({ houseNos, size = 'sm' }: { houseNos: string[]; size?: 'sm' | 'md' }) {
  const { t } = useTranslation();
  if (houseNos.length === 0) return <Text variant="muted">{t('duty.noHouses')}</Text>;
  return (
    <View className="flex-row flex-wrap gap-2">
      {houseNos.map((houseNo) => (
        <HousePlate key={houseNo} houseNo={houseNo} size={size} />
      ))}
    </View>
  );
}

/** One roster with its next turn, on the group's screens and on the public page. */
export function RosterCard({
  roster,
  next,
  later = [],
  onPress,
}: {
  roster: { name: string; everyWeeks: EveryWeeks; housesPerTurn: number };
  next: { on: string; houseNos: string[] } | null;
  /** Turns after the next one, shown as short lines (the public page shows three turns). */
  later?: { on: string; houseNos: string[] }[];
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const line = useRosterLine();
  const body = (
    <>
      <View className="flex-row items-start gap-3">
        <IconTile icon={BrushCleaning} kind="duty" />
        <View className="flex-1 gap-0.5">
          <Text variant="subheading">{roster.name}</Text>
          <Text variant="caption">{line(roster)}</Text>
        </View>
      </View>
      {next ? (
        <View className="gap-2">
          <Text variant="muted">{t('duty.nextTurn', { date: formatWeekdayDate(next.on) })}</Text>
          <TurnHouses houseNos={next.houseNos} />
        </View>
      ) : null}
      {later.map((turn) => (
        <Text key={turn.on} variant="muted">
          {t('duty.laterTurn', { date: formatWeekdayDate(turn.on), houses: turn.houseNos.join(', ') })}
        </Text>
      ))}
    </>
  );
  if (!onPress) return <Card>{body}</Card>;
  return (
    <PressableCard accessibilityLabel={roster.name} onPress={onPress}>
      {body}
    </PressableCard>
  );
}

/** Totals for each choice, as a count and a bar. */
export function PollResults({ options, counts, total }: { options: string[]; counts: number[]; total: number }) {
  const { t } = useTranslation();
  const top = Math.max(...counts);
  return (
    <Card>
      {options.map((option, index) => {
        const count = counts[index] ?? 0;
        const share = total ? Math.round((count / total) * 100) : 0;
        return (
          <View key={index} className="gap-1.5">
            <View className="flex-row items-baseline justify-between gap-3">
              <Text className={count === top && count > 0 ? 'flex-1 font-semibold' : 'flex-1'}>{option}</Text>
              <Text variant="caption">{t('poll.countLine', { count, share })}</Text>
            </View>
            <Progress value={count} max={total || 1} />
          </View>
        );
      })}
    </Card>
  );
}
