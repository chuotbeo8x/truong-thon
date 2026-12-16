import { paymentEdits, publicCollection, publicHouses, toPublicPage, type PublicGroupJson } from '../supabase/rows';

const names = new Map([['u1', 'Lan']]);

function page(overrides: Partial<PublicGroupJson> = {}): PublicGroupJson {
  return {
    id: 'g1',
    name: 'Tổ 5',
    area: '',
    code: 'TNXK',
    bankBin: null,
    accountNo: null,
    accountName: null,
    households: [
      { id: 'h10', houseNo: '10', canAck: true },
      { id: 'h2', houseNo: '2', canAck: false },
    ],
    notices: [],
    collections: [
      {
        id: 'c1',
        name: 'Quỹ Tết',
        kind: 'voluntary',
        fixedAmount: null,
        dueOn: null,
        lockedAt: null,
        createdAt: '2026-12-01T00:00:00Z',
        showAmounts: true,
        meter: null,
        collected: 350000,
        contributions: [
          { householdId: 'h10', houseNo: '10', amount: 100000, editCount: 0 },
          { householdId: 'h2', houseNo: '2', amount: 200000, editCount: 1 },
          { householdId: 'h10', houseNo: '10', amount: 50000, editCount: 0 },
        ],
      },
    ],
    expenses: [{ id: 'e1', amount: 500000, note: 'Hoa', spentOn: '2026-12-02', photoPaths: ['g1/e1/a.jpg'], editCount: 0 }],
    polls: [],
    rosters: [],
    ...overrides,
  };
}

describe('public page from the server', () => {
  it('adds up a house that paid in parts and keeps street order', () => {
    const c = publicCollection(page(), 'c1');
    expect(c?.contributions).toEqual([
      { houseNo: '2', amount: 200000, edited: true },
      { houseNo: '10', amount: 150000, edited: false },
    ]);
  });

  it('works out the fund from collections and group expenses', () => {
    const result = toPublicPage('tnxk', page(), (path) => `https://x/${path}`);
    expect(result.fund).toEqual({ collected: 350000, spent: 500000, balance: -150000, overspent: true });
    expect(result.expenses[0]?.photos).toEqual(['https://x/g1/e1/a.jpg']);
    expect(result.group.bankBin).toBe('');
  });

  it('hides amounts the group keeps private', () => {
    const json = page();
    json.collections[0]!.contributions = json.collections[0]!.contributions.map((p) => ({ ...p, amount: null }));
    expect(publicCollection(json, 'c1')?.contributions.map((c) => c.amount)).toEqual([null, null]);
  });

  it('lists houses in street order without whether they can answer', () => {
    expect(publicHouses(page())).toEqual([
      { id: 'h2', houseNo: '2' },
      { id: 'h10', houseNo: '10' },
    ]);
  });

  it('returns null for a collection that is not there', () => {
    expect(publicCollection(page(), 'nope')).toBeNull();
  });

  it('keeps departed and current households sharing houseNo separate', () => {
    const json = page();
    json.collections[0]!.contributions.push({ householdId: null, houseNo: '10', amount: 100000, editCount: 0 });
    expect(publicCollection(json, 'c1')?.contributions).toEqual([
      { houseNo: '2', amount: 200000, edited: true },
      { houseNo: '10', amount: 150000, edited: false },
      { houseNo: '10', amount: 100000, edited: false },
    ]);
  });

  it('works cleanly when PublicGroupJson omits internal id', () => {
    const json = page();
    delete json.id;
    expect(publicCollection(json, 'c1')?.id).toBe('c1');
    expect(toPublicPage('tnxk', json, (path) => path).group.slug).toBe('tnxk');
  });
});

describe('payment edits from the money trail', () => {
  it('keeps only changed amounts, oldest first, with who made them', () => {
    const edits = paymentEdits(
      'p1',
      [
        { entity_id: 'p1', actor: 'u1', created_at: '2026-12-03', old_value: { amount: 120000 }, new_value: { amount: 150000 } },
        { entity_id: 'p1', actor: 'u1', created_at: '2026-12-02', old_value: { amount: 100000 }, new_value: { amount: 120000 } },
        { entity_id: 'p1', actor: 'u1', created_at: '2026-12-04', old_value: { amount: 150000 }, new_value: { amount: 150000 } },
        { entity_id: 'p2', actor: 'u1', created_at: '2026-12-04', old_value: { amount: 1000 }, new_value: { amount: 2000 } },
      ],
      names,
    );
    expect(edits).toEqual([
      { at: '2026-12-02', by: 'Lan', fromAmount: 100000, toAmount: 120000 },
      { at: '2026-12-03', by: 'Lan', fromAmount: 120000, toAmount: 150000 },
    ]);
  });
});
