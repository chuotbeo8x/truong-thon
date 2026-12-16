import { contributedHouseNumbers, householdStatuses, isValidAmount, summarizeFund, unpaidHouseNumbers } from '../fund';

describe('summarizeFund', () => {
  it('adds up and flags spending over collections', () => {
    const payments = [
      { householdId: 'a', houseNo: '1', amount: 100000 },
      { householdId: 'b', houseNo: '2', amount: 100000 },
    ];
    expect(summarizeFund(payments, [{ amount: 50000 }])).toEqual({
      collected: 200000,
      spent: 50000,
      balance: 150000,
      overspent: false,
    });
    expect(summarizeFund(payments, [{ amount: 250000 }]).overspent).toBe(true);
  });

  it('keeps payments of households that left', () => {
    const payments = [{ householdId: null, houseNo: '9', amount: 100000 }];
    expect(summarizeFund(payments, []).collected).toBe(100000);
  });
});

describe('contributedHouseNumbers', () => {
  it('lists each house once in street order', () => {
    const payments = [
      { householdId: 'c', houseNo: '10', amount: 1000 },
      { householdId: 'a', houseNo: '2', amount: 1000 },
      { householdId: 'a', houseNo: '2', amount: 1000 },
      { householdId: 'b', houseNo: '2A', amount: 1000 },
    ];
    expect(contributedHouseNumbers(payments)).toEqual(['2', '2A', '10']);
  });
});

describe('householdStatuses', () => {
  it('puts a paid household in paid even if marked exempt', () => {
    const result = householdStatuses(
      [
        { id: 'a', houseNo: '3' },
        { id: 'b', houseNo: '1' },
        { id: 'c', houseNo: '2' },
      ],
      new Set(['a']),
      new Set(['a', 'c']),
    );
    expect(result.paid.map((h) => h.id)).toEqual(['a']);
    expect(result.exempt.map((h) => h.id)).toEqual(['c']);
    expect(result.unpaid.map((h) => h.id)).toEqual(['b']);
  });
});

describe('isValidAmount', () => {
  it.each([
    [1000, true],
    [100_000_000, true],
    [999, false],
    [100_000_001, false],
    [1500.5, false],
  ])('%d -> %s', (amount, ok) => {
    expect(isValidAmount(amount)).toBe(ok);
  });
});

describe('unpaidHouseNumbers', () => {
  it('sorts unpaid houses in street order', () => {
    expect(unpaidHouseNumbers([{ houseNo: '10' }, { houseNo: '2A' }, { houseNo: '2' }])).toEqual(['2', '2A', '10']);
  });
});
