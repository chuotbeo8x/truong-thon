import { toAppError } from '@/lib/errors';

import { createDemoSource } from '../demo-source';
import { REMOVED_SAMPLE_ID } from '../seed';

jest.mock('@/lib/storage', () => {
  const kept = new Map<string, unknown>();
  return {
    storage: {
      get: async (key: string) => kept.get(key) ?? null,
      set: async (key: string, value: unknown) => void kept.set(key, value),
      remove: async (key: string) => void kept.delete(key),
    },
    STORAGE_KEYS: {},
  };
});

const cash = { amount: 200_000, method: 'cash' as const, paidOn: '2026-12-12' };

describe('two people recording the same house (sample data)', () => {
  it('the second one is told the house is recorded, and the payment says who recorded it and when', async () => {
    const data = createDemoSource();
    await data.signIn();
    await data.recordPayment('g1', 'c1', 'h4', cash);
    const second = data.recordPayment('g1', 'c1', 'h4', { ...cash, amount: 100_000 });
    await expect(second).rejects.toThrow('payments_one_per_household');
    expect(toAppError(await second.catch((e: unknown) => e)).key).toBe('alreadyRecorded');

    const { payments } = await data.getCollection('g1', 'c1');
    const recorded = payments.filter((p) => p.householdId === 'h4');
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ amount: 200_000, recordedBy: expect.any(String) });
    expect(Number.isNaN(Date.parse(recorded[0].recordedAt))).toBe(false);
  });
});

describe('a helper taken off a group (sample data)', () => {
  it('cannot open the group any more and is told why, and it is gone from their list', async () => {
    const data = createDemoSource();
    await data.signIn();
    const opening = data.getGroup(REMOVED_SAMPLE_ID);
    await expect(opening).rejects.toThrow('removed_from_group');
    expect(toAppError(await opening.catch((e: unknown) => e)).key).toBe('removedFromGroup');
    expect((await data.listMyGroups()).map((g) => g.id)).not.toContain(REMOVED_SAMPLE_ID);
  });
});

describe('receipt photos sent after the expense (sample data)', () => {
  it('saves the expense without photos, then adds each photo once', async () => {
    const data = createDemoSource();
    await data.signIn();
    const id = await data.createExpense('g1', { amount: 50_000, note: 'Mua bóng đèn', spentOn: '2026-12-12' });
    const photo = 'data:image/jpeg;base64,AAAA';
    await data.addExpensePhoto('g1', id, photo, 'x1');
    await data.addExpensePhoto('g1', id, photo, 'x1');
    const saved = (await data.listExpenses('g1')).find((e) => e.id === id);
    expect(saved?.photos).toEqual([photo]);
  });

  it('a photo for an expense deleted meanwhile is refused, not kept forever', async () => {
    const data = createDemoSource();
    await data.signIn();
    const id = await data.createExpense('g1', { amount: 50_000, note: 'Mua chổi', spentOn: '2026-12-12' });
    await data.deleteExpense('g1', id);
    await expect(data.addExpensePhoto('g1', id, 'data:image/jpeg;base64,BBBB', 'x2')).rejects.toThrow('not_found');
  });
});
