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

describe('notice, expense, and collection edits and deletes (sample data)', () => {
  it('updates a notice with edit count and deletes it', async () => {
    const data = createDemoSource();
    await data.signIn();
    const nId = await data.createNotice('g1', { title: 'Họp tổ', body: 'Nội dung', meetingAt: null, needsAck: true });
    await data.updateNotice('g1', nId, {
      title: 'Họp tổ cuối năm',
      body: 'Nội dung mới',
      meetingAt: '2026-12-20T19:30:00+07:00',
      needsAck: false,
    });
    const updated = await data.getNotice('g1', nId);
    expect(updated.notice).toMatchObject({
      title: 'Họp tổ cuối năm',
      body: 'Nội dung mới',
      needsAck: false,
      editCount: 1,
    });
    expect(typeof updated.notice.editedAt).toBe('string');

    await data.deleteNotice('g1', nId);
    await expect(data.getNotice('g1', nId)).rejects.toThrow('not_found');
  });

  it('edits an existing expense', async () => {
    const data = createDemoSource();
    await data.signIn();
    const eId = await data.createExpense('g1', { amount: 50_000, note: 'Chổi', spentOn: '2026-12-12' });
    await data.editExpense('g1', eId, { amount: 75_000, note: 'Chổi và hốt rác', spentOn: '2026-12-13' });
    const saved = (await data.listExpenses('g1')).find((e) => e.id === eId);
    expect(saved).toMatchObject({ amount: 75_000, note: 'Chổi và hốt rác', spentOn: '2026-12-13' });
  });

  it('refuses deleting a locked collection and deletes an unlocked collection', async () => {
    const data = createDemoSource();
    await data.signIn();
    const cId = await data.createCollection('g1', {
      name: 'Quỹ thử',
      kind: 'voluntary',
      fixedAmount: null,
      dueOn: null,
      showAmounts: true,
    });
    await data.setCollectionLocked('g1', cId, true);
    await expect(data.deleteCollection('g1', cId)).rejects.toThrow('collection_locked');

    await data.setCollectionLocked('g1', cId, false);
    await data.deleteCollection('g1', cId);
    expect((await data.listCollections('g1')).some((c) => c.id === cId)).toBe(false);
  });
});
