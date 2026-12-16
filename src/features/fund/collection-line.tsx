import { useTranslation } from 'react-i18next';

import { computeMeterBill } from '@/core';
import type { Collection } from '@/data';
import { formatDate, formatMoney } from '@/lib/format';

/** "Mỗi hộ nộp 200.000 đ · Hạn 20/01/2027", "Tuỳ tâm" or "Theo chỉ số · 9.800 đ mỗi khối". */
export function useCollectionLine() {
  const { t } = useTranslation();
  const kindLine = (c: Collection) => {
    if (c.meter) {
      const price = computeMeterBill(c.meter).unitPrice;
      return price
        ? t('meter.line', { price: formatMoney(price), unit: c.meter.unit })
        : t('meter.lineNoPrice', { unit: c.meter.unit });
    }
    return c.kind === 'fixed' && c.fixedAmount
      ? `${t('collection.fixed')} ${formatMoney(c.fixedAmount)}`
      : t('collection.voluntary');
  };
  return (c: Collection) =>
    [kindLine(c), c.dueOn ? t('collection.dueOn', { date: formatDate(c.dueOn) }) : null].filter(Boolean).join(' · ');
}
