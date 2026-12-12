import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Badge, Card, Text } from '@/components/ui';
import { formatMoney } from '@/lib/format';

/** Collected, spent and what is left. Spending more than collected shows in red with words, not colour alone. */
export function FundSummary({ collected, spent }: { collected: number; spent: number }) {
  const { t } = useTranslation();
  const balance = collected - spent;
  const overspent = balance < 0;
  return (
    <Card>
      <View className="flex-row flex-wrap gap-4">
        <Figure label={t('fund.collected')} value={formatMoney(collected)} />
        <Figure label={t('fund.spent')} value={formatMoney(spent)} />
        <Figure label={t('fund.balance')} value={formatMoney(balance)} danger={overspent} />
      </View>
      {overspent ? <Badge tone="danger" label={t('collection.overspent')} /> : null}
    </Card>
  );
}

function Figure({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <View className="min-w-24 flex-1 gap-1">
      <Text variant="muted">{label}</Text>
      <Text variant="money" tone={danger ? 'danger' : 'default'}>
        {value}
      </Text>
    </View>
  );
}
