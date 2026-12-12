import { useTranslation } from 'react-i18next';

import type { Collection } from '@/data';
import { formatDate, formatMoney } from '@/lib/format';

/** "Mỗi hộ nộp 200.000 đ · Hạn 20/01/2027" or "Tuỳ tâm". */
export function useCollectionLine() {
  const { t } = useTranslation();
  return (c: Collection) =>
    [
      c.kind === 'fixed' && c.fixedAmount ? `${t('collection.fixed')} ${formatMoney(c.fixedAmount)}` : t('collection.voluntary'),
      c.dueOn ? t('collection.dueOn', { date: formatDate(c.dueOn) }) : null,
    ]
      .filter(Boolean)
      .join(' · ');
}
