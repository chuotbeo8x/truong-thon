import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { computeMeterBill, meterUnits, sortByHouseNumber } from '@/core';
import { buildWorkbook, type Cell, type SheetData } from '@/core/xlsx';
import { data, type CollectionDetail, type Expense, type Group, type HouseholdRow } from '@/data';
import { todayIso } from '@/lib/dates';
import { formatDate, formatMoney } from '@/lib/format';
import { saveFile } from '@/lib/save-file';

type Translate = (key: string, options?: Record<string, unknown>) => string;

export interface ExportInput {
  group: Group;
  households: HouseholdRow[];
  collections: CollectionDetail[];
  expenses: Expense[];
}

/** The group's whole book as sheets: the fund, the households, one sheet per collection, the expenses. */
export function groupSheets(t: Translate, { group, households, collections, expenses }: ExportInput): SheetData[] {
  const sorted = sortByHouseNumber(households);
  const collected = collections.reduce((sum, c) => sum + c.payments.reduce((s, p) => s + p.amount, 0), 0);
  const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const method = (m: 'cash' | 'transfer') => (m === 'cash' ? t('collection.cash') : t('collection.transfer'));

  const summary: Cell[][] = [
    [group.name, null],
    [t('export.madeOn', { date: formatDate(new Date()) }), null],
    [null, null],
    [t('fund.collected'), collected],
    [t('fund.spent'), spent],
    [t('fund.balance'), collected - spent],
    [null, null],
    [
      t('export.collection'),
      t('export.kind'),
      t('export.dueOn'),
      t('export.paidCount'),
      t('export.exemptCount'),
      t('fund.collected'),
    ],
    ...collections.map(({ collection: c, payments, exemptIds }) => [
      c.lockedAt ? `${c.name} (${t('export.locked')})` : c.name,
      c.meter
        ? t('collection.meter')
        : c.kind === 'fixed' && c.fixedAmount
          ? t('export.kindFixed', { amount: formatMoney(c.fixedAmount) })
          : t('export.kindVoluntary'),
      c.dueOn ? formatDate(c.dueOn) : null,
      payments.length,
      exemptIds.length,
      payments.reduce((s, p) => s + p.amount, 0),
    ]),
  ];

  const householdSheet: SheetData = {
    name: t('export.sheetHouseholds'),
    header: true,
    rows: [
      [t('export.houseNo'), t('export.name'), t('export.phone'), t('export.proxyPhone'), t('export.note')],
      ...sorted.map((h) => [h.houseNo, h.name, h.phone, h.proxyPhone, h.note]),
    ],
  };

  const collectionSheets: SheetData[] = collections.map((detail) => {
    if (detail.collection.meter) return meterSheet(t, detail, sorted);
    const { collection, payments, exemptIds } = detail;
    const byHousehold = new Map(payments.map((p) => [p.householdId, p]));
    const rows: Cell[][] = sorted.map((h) => {
      const p = byHousehold.get(h.id);
      if (p)
        return [
          h.houseNo,
          h.name,
          t('export.statusPaid'),
          p.amount,
          method(p.method),
          formatDate(p.paidOn),
          p.edits.length || null,
        ];
      const status = exemptIds.includes(h.id) ? t('export.statusExempt') : t('export.statusUnpaid');
      return [h.houseNo, h.name, status, null, null, null, null];
    });
    const left = payments
      .filter((p) => p.householdId === null)
      .map((p) => [
        p.houseNo,
        t('public.householdLeft'),
        t('export.statusPaid'),
        p.amount,
        method(p.method),
        formatDate(p.paidOn),
        p.edits.length || null,
      ]);
    return {
      name: collection.name,
      header: true,
      rows: [
        [
          t('export.houseNo'),
          t('export.name'),
          t('export.status'),
          t('export.amount'),
          t('export.method'),
          t('export.paidOn'),
          t('export.edits'),
        ],
        ...rows,
        ...left,
      ],
    };
  });

  const expenseSheet: SheetData = {
    name: t('export.sheetExpenses'),
    header: true,
    rows: [
      [t('export.spentOn'), t('export.what'), t('export.amount'), t('export.photos')],
      ...[...expenses]
        .sort((a, b) => a.spentOn.localeCompare(b.spentOn))
        .map((e) => [formatDate(e.spentOn), e.note, e.amount, e.photos.length || null]),
    ],
  };

  return [{ name: t('export.sheetSummary'), rows: summary }, householdSheet, ...collectionSheets, expenseSheet];
}

/** A collection by meter reading: each house's readings and what it owes beside whether it paid, then the month's totals. */
function meterSheet(
  t: Translate,
  { collection, payments, exemptIds }: CollectionDetail,
  sorted: HouseholdRow[],
): SheetData {
  const meter = collection.meter!;
  const bill = computeMeterBill(meter);
  const method = (m: 'cash' | 'transfer') => (m === 'cash' ? t('collection.cash') : t('collection.transfer'));
  const readingOf = new Map(meter.readings.map((r) => [r.householdId ?? `#${r.houseNo}`, r]));
  const dueOf = new Map(bill.dues.map((d) => [d.householdId ?? `#${d.houseNo}`, d.total]));
  const byHousehold = new Map(payments.map((p) => [p.householdId, p]));
  const line = (key: string, houseNo: string, name: string | null, paymentKey: string | null): Cell[] => {
    const r = readingOf.get(key);
    const used = r ? meterUnits(r) : null;
    const due = dueOf.get(key) ?? null;
    const p =
      paymentKey === null
        ? payments.find((x) => x.householdId === null && x.houseNo === houseNo)
        : byHousehold.get(paymentKey);
    const status = p
      ? t('export.statusPaid')
      : used === null
        ? t('meter.notRead')
        : paymentKey && exemptIds.includes(paymentKey)
          ? t('export.statusExempt')
          : t('export.statusUnpaid');
    return [
      houseNo,
      name,
      r?.prev ?? null,
      r?.curr ?? null,
      used,
      bill.unitPrice ? due : null,
      status,
      p?.amount ?? null,
      p ? method(p.method) : null,
      p ? formatDate(p.paidOn) : null,
    ];
  };
  const current = new Set(sorted.map((h) => h.id));
  const leftKeys = meter.readings.filter((r) => !r.householdId || !current.has(r.householdId));
  return {
    name: collection.name,
    header: true,
    rows: [
      [
        t('export.houseNo'),
        t('export.name'),
        t('meter.colPrev'),
        t('meter.colCurr'),
        t('meter.colUsed'),
        t('meter.colDue'),
        t('export.status'),
        t('export.amount'),
        t('export.method'),
        t('export.paidOn'),
      ],
      ...sorted.map((h) => line(h.id, h.houseNo, h.name, h.id)),
      ...leftKeys.map((r) => line(r.householdId ?? `#${r.houseNo}`, r.houseNo, t('public.householdLeft'), null)),
      [],
      [t('meter.billAmount'), meter.billAmount],
      [t('meter.otherBills'), meter.otherBills],
      [t('meter.totalUnits'), bill.totalUnits],
      [t('meter.unitPrice', { unit: meter.unit }), bill.unitPrice || null],
      [t('meter.totalDue'), bill.totalDue],
      [t('meter.surplus'), bill.surplus],
    ],
  };
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Reads the whole group fresh and hands over one Excel file. Leader only (checked on the screen and by the group). */
export function useExportExcel(groupId: string) {
  const { t } = useTranslation();
  return useMutation({
    mutationFn: async () => {
      const [group, households, summaries, expenses] = await Promise.all([
        data.getGroup(groupId),
        data.listHouseholds(groupId),
        data.listCollections(groupId),
        data.listExpenses(groupId),
      ]);
      const collections = await Promise.all(
        [...summaries]
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map((c) => data.getCollection(groupId, c.id)),
      );
      const translate: Translate = (key, options) => String(t(key as never, options as never));
      const bytes = buildWorkbook(groupSheets(translate, { group, households, collections, expenses }));
      const saved = await saveFile(`so-quy-${group.slug}-${todayIso()}.xlsx`, bytes, XLSX);
      if (!saved) throw new Error('save_failed');
    },
  });
}
