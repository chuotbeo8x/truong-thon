import { useTranslation } from 'react-i18next';

import { computeMeterBill, meterHouseholdIds, type MeterBill } from '@/core';
import type { Collection } from '@/data';

/** The bill of a meter collection, or null for the other kinds. */
export function meterBillOf(collection: Collection): MeterBill | null {
  return collection.meter ? computeMeterBill(collection.meter) : null;
}

/**
 * Households that owe something in this collection: everyone for a fixed or voluntary one,
 * only houses with both readings for a meter one.
 */
export function owingHouseholds<T extends { id: string }>(collection: Collection, households: readonly T[]): T[] {
  if (!collection.meter) return [...households];
  const ids = meterHouseholdIds(collection.meter, new Set(households.map((h) => h.id)));
  return households.filter((h) => ids.has(h.id));
}

/** The surplus of every month of the same template up to and including this one. Null until a bill is typed. */
export function cumulativeSurplus(collection: Collection, all: readonly Collection[]): number | null {
  const templateId = collection.meter?.templateId;
  if (!templateId) return null;
  const months = all.filter((c) => c.meter?.templateId === templateId && c.createdAt <= collection.createdAt);
  const surpluses = months.map((c) => computeMeterBill(c.meter!).surplus).filter((s): s is number => s !== null);
  return surpluses.length ? surpluses.reduce((sum, s) => sum + s, 0) : null;
}

/** "Tiền nước tháng 12/2026": the name of a new month made from a template. */
export function useMeterMonthName() {
  const { t } = useTranslation();
  return (templateName: string, target: Date | { month: number; year: number } = new Date()) => {
    const { month, year } = target instanceof Date ? { month: target.getMonth() + 1, year: target.getFullYear() } : target;
    return t('meter.monthName', { name: templateName.trim(), month, year });
  };
}
