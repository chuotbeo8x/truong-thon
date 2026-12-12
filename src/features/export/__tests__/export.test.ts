import type { CollectionDetail, Expense, Group, HouseholdRow } from '@/data';

import { groupSheets } from '../export';

jest.mock('@/data', () => ({ data: {} }));

const t = (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key);

const group = {
  id: 'g',
  slug: 's',
  name: 'Tổ 5',
  area: '',
  code: '',
  bankBin: '',
  accountNo: '',
  accountName: '',
  role: 'leader',
  householdCount: 3,
} as Group;
const households: HouseholdRow[] = [
  { id: 'h2', houseNo: '10', name: 'Bà Lan', phone: null, proxyPhone: null, note: '' },
  { id: 'h1', houseNo: '2', name: 'Ông Ba', phone: '0901234567', proxyPhone: null, note: '' },
  { id: 'h3', houseNo: '5', name: 'Cô Mai', phone: null, proxyPhone: null, note: '' },
];
const collection: CollectionDetail = {
  collection: {
    id: 'c',
    name: 'Quỹ Tết',
    kind: 'fixed',
    fixedAmount: 100_000,
    dueOn: null,
    showAmounts: true,
    lockedAt: null,
    createdAt: '2026-12-01',
  },
  payments: [
    { id: 'p1', householdId: 'h1', houseNo: '2', amount: 100_000, method: 'cash', paidOn: '2026-12-02', edits: [] },
    { id: 'p2', householdId: null, houseNo: '7', amount: 50_000, method: 'transfer', paidOn: '2026-12-03', edits: [] },
  ],
  exemptIds: ['h3'],
};
const expenses: Expense[] = [{ id: 'e', amount: 30_000, note: 'In thông báo', spentOn: '2026-12-04', photos: ['x'] }];

describe('groupSheets', () => {
  const sheets = groupSheets(t, { group, households, collections: [collection], expenses });

  it('has the fund, households, each collection and the expenses', () => {
    expect(sheets.map((s) => s.name)).toEqual([
      'export.sheetSummary',
      'export.sheetHouseholds',
      'Quỹ Tết',
      'export.sheetExpenses',
    ]);
  });

  it('adds up the fund', () => {
    const summary = sheets[0].rows;
    expect(summary).toContainEqual(['fund.collected', 150_000]);
    expect(summary).toContainEqual(['fund.spent', 30_000]);
    expect(summary).toContainEqual(['fund.balance', 120_000]);
  });

  it('lists every household in street order with its status, and households that left', () => {
    const rows = sheets[2].rows.slice(1);
    expect(rows.map((r) => [r[0], r[2], r[3]])).toEqual([
      ['2', 'export.statusPaid', 100_000],
      ['5', 'export.statusExempt', null],
      ['10', 'export.statusUnpaid', null],
      ['7', 'export.statusPaid', 50_000],
    ]);
  });
});
