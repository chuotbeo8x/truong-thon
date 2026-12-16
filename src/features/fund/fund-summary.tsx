import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Badge, Card, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';

/**
 * What is left, then collected and spent. Spending more than collected is said in words, not colour alone.
 * `onBand` draws it in white on the blue band at the top of the fund tab; elsewhere it sits on a card.
 */
export function FundSummary({ collected, spent, onBand }: { collected: number; spent: number; onBand?: boolean }) {
  const { t } = useTranslation();
  const balance = collected - spent;
  const overspent = balance < 0;
  const content = (
    <>
      <View className="gap-1">
        <Text variant="muted" className={cn(onBand && 'font-medium text-brand-foreground/80')}>
          {t('fund.balance')}
        </Text>
        <Text
          className={cn('font-bold text-2xl tabular-nums', onBand && 'text-brand-foreground')}
          tone={overspent && !onBand ? 'danger' : 'default'}
        >
          {formatMoney(balance)}
        </Text>
        {overspent ? (
          <Badge tone="danger" label={t('collection.overspent')} className={cn(onBand && 'bg-brand-foreground')} />
        ) : null}
      </View>
      <View className={cn('flex-row gap-3', onBand ? 'pt-1' : 'border-t border-border pt-3')}>
        <Figure label={t('fund.collected')} value={formatMoney(collected)} onBand={onBand} />
        <Figure label={t('fund.spent')} value={formatMoney(spent)} onBand={onBand} />
      </View>
    </>
  );
  return onBand ? <View className="gap-4">{content}</View> : <Card>{content}</Card>;
}

function Figure({ label, value, onBand }: { label: string; value: string; onBand?: boolean }) {
  return (
    <View className={cn('min-w-24 flex-1 gap-0.5', onBand && 'rounded-lg bg-brand-foreground/10 px-3 py-2')}>
      <Text variant="muted" className={cn(onBand && 'text-brand-foreground/80')}>
        {label}
      </Text>
      <Text className={cn('font-semibold tabular-nums', onBand && 'text-brand-foreground')}>{value}</Text>
    </View>
  );
}
