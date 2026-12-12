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
  householdNotice: null,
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
    meter: null,
  },
  payments: [
    { id: 'p1', householdId: 'h1', houseNo: '2', amount: 100_000, method: 'cash', paidOn: '2026-12-02', edits: [], recordedBy: 'A', recordedAt: '2026-12-02T12:00:00Z' },
    { id: 'p2', householdId: null, houseNo: '7', amount: 50_000, method: 'transfer', paidOn: '2026-12-03', edits: [], recordedBy: 'A', recordedAt: '2026-12-02T12:00:00Z' },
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

describe('groupSheets with a collection by meter reading', () => {
  const water: CollectionDetail = {
    collection: {
      ...collection.collection,
      id: 'w',
      name: 'Tiền nước tháng 12/2026',
      kind: 'meter',
      fixedAmount: null,
      meter: {
        templateId: 't',
        unit: 'khối',
        charges: [{ name: 'Điện bơm', amount: 1000, basis: 'perUnit', fee: false }],
        billAmount: 100_000,
        otherBills: 5_000,
        readings: [
          { householdId: 'h1', houseNo: '2', prev: 100, curr: 110 },
          { householdId: 'h2', houseNo: '10', prev: 50, curr: 60 },
          { householdId: 'h3', houseNo: '5', prev: 20, curr: null },
        ],
      },
    },
    payments: [
      { id: 'p1', householdId: 'h1', houseNo: '2', amount: 60_000, method: 'cash', paidOn: '2026-12-02', edits: [], recordedBy: 'A', recordedAt: '2026-12-02T12:00:00Z' },
    ],
    exemptIds: [],
  };
  const sheet = groupSheets(t, { group, households, collections: [water], expenses: [] })[2]!;

  it('lists readings and what each house owes beside the payment', () => {
    // 20 units share 100.000 đ: 5.000 đ a unit, so 10 units owe 50.000 đ + 10.000 đ pump.
    expect(sheet.rows[1]).toEqual([
      '2',
      'Ông Ba',
      100,
      110,
      10,
      60_000,
      'export.statusPaid',
      60_000,
      'collection.cash',
      expect.any(String),
    ]);
    expect(sheet.rows[2]).toEqual(['5', 'Cô Mai', 20, null, null, null, 'meter.notRead', null, null, null]);
    expect(sheet.rows[3]?.slice(0, 7)).toEqual(['10', 'Bà Lan', 50, 60, 10, 60_000, 'export.statusUnpaid']);
  });

  it('ends with the month totals', () => {
    // Kept 120.000 đ against 100.000 đ water and 5.000 đ other bills.
    expect(sheet.rows).toContainEqual(['meter.surplus', 15_000]);
    expect(sheet.rows).toContainEqual(['meter.totalDue', 120_000]);
  });
});
