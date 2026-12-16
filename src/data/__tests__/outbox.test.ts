import type { CollectionDetail, NoticeDetail } from '../types';
import {
  createOutbox,
  hasPendingMeterReadings,
  pendingBillPhotoCounts,
  pendingPhotoCounts,
  withPendingCollection,
  withPendingNotice,
  type OutboxItem,
} from '../outbox';

function memoryStore(initial: OutboxItem[] | null = null) {
  let saved = initial;
  return {
    get: () => Promise.resolve(saved),
    set: (items: OutboxItem[]) => {
      saved = items;
      return Promise.resolve();
    },
    saved: () => saved,
  };
}

const payment = (clientId: string, householdId: string, amount = 100_000): OutboxItem => ({
  kind: 'payment',
  clientId,
  groupId: 'g1',
  collectionId: 'c1',
  householdId,
  houseNo: '1',
  input: { amount, method: 'cash', paidOn: '2026-12-12' },
  at: '2026-12-12T08:00:00.000Z',
});

const exempt = (clientId: string, householdId: string, flag = true): OutboxItem => ({
  kind: 'exempt',
  clientId,
  groupId: 'g1',
  collectionId: 'c1',
  householdId,
  exempt: flag,
  at: '2026-12-12T08:01:00.000Z',
});

describe('outbox', () => {
  it('keeps items it was given and loads saved ones', async () => {
    const store = memoryStore([payment('a', 'h1')]);
    const box = createOutbox(store);
    await box.add(payment('b', 'h2'));
    expect(box.items().map((i) => i.clientId)).toEqual(['a', 'b']);
    expect(store.saved()?.length).toBe(2);
  });

  it('replaces an older change to the same household', async () => {
    const box = createOutbox(memoryStore());
    await box.add(payment('a', 'h1', 100_000));
    await box.add(payment('b', 'h1', 200_000));
    expect(box.items().map((i) => i.clientId)).toEqual(['b']);
  });

  it('supersedes pending payment when exempt is added for the same household and vice versa', async () => {
    const box = createOutbox(memoryStore());
    await box.add(payment('p1', 'h1', 100_000));
    await box.add(exempt('e1', 'h1', true));
    expect(box.items().map((i) => ({ id: i.clientId, kind: i.kind }))).toEqual([{ id: 'e1', kind: 'exempt' }]);

    await box.add(payment('p2', 'h1', 150_000));
    expect(box.items().map((i) => ({ id: i.clientId, kind: i.kind }))).toEqual([{ id: 'p2', kind: 'payment' }]);
  });

  it('sends in order and empties', async () => {
    const box = createOutbox(memoryStore());
    await box.add(payment('a', 'h1'));
    await box.add(payment('b', 'h2'));
    const sent: string[] = [];
    const result = await box.flush(async (item) => {
      sent.push(item.clientId);
    });
    expect(sent).toEqual(['a', 'b']);
    expect(result).toEqual({ sent: 2, refused: 0, left: 0 });
    expect(box.items()).toEqual([]);
  });

  it('stops and keeps items on transient, auth, 503, and unknown errors', async () => {
    for (const err of [
      new Error('Failed to fetch'),
      new Error('not_signed_in'),
      new Error('503 Service Unavailable'),
      new Error('unexpected glitch'),
    ]) {
      const box = createOutbox(memoryStore());
      await box.add(payment('a', 'h1'));
      await box.add(payment('b', 'h2'));
      const result = await box.flush(() => Promise.reject(err));
      expect(result).toEqual({ sent: 0, refused: 0, left: 2 });
      expect(box.items().map((i) => i.clientId)).toEqual(['a', 'b']);
    }
  });

  it('drops changes the group permanently refuses and goes on', async () => {
    const box = createOutbox(memoryStore());
    await box.add(payment('a', 'h1'));
    await box.add(payment('b', 'h2'));
    await box.add(payment('c', 'h3'));
    await box.add(payment('d', 'h4'));
    const result = await box.flush((item) => {
      if (item.clientId === 'a') return Promise.reject(new Error('collection_locked'));
      if (item.clientId === 'b') return Promise.reject(new Error('not_found'));
      if (item.clientId === 'c') return Promise.reject(new Error('payments_one_per_household'));
      return Promise.resolve();
    });
    expect(result).toEqual({ sent: 1, refused: 3, left: 0 });
    expect(box.items()).toEqual([]);
  });

  it('clears all waiting items and persisted storage on clear()', async () => {
    const store = memoryStore([payment('a', 'h1')]);
    const box = createOutbox(store);
    await box.add(payment('b', 'h2'));
    await box.clear();
    expect(box.items()).toEqual([]);
    expect(store.saved()).toEqual([]);
  });

  it('tells listeners about changes', async () => {
    const box = createOutbox(memoryStore());
    const fn = jest.fn();
    const stop = box.subscribe(fn);
    await box.add(payment('a', 'h1'));
    stop();
    await box.add(payment('b', 'h2'));
    expect(fn).toHaveBeenCalled();
    const calls = fn.mock.calls.length;
    await box.add(payment('c', 'h3'));
    expect(fn.mock.calls.length).toBe(calls);
  });
});

describe('pending changes on screen', () => {
  const detail: CollectionDetail = {
    collection: {
      id: 'c1',
      name: 'Quỹ',
      kind: 'fixed',
      fixedAmount: 100_000,
      dueOn: null,
      showAmounts: true,
      lockedAt: null,
      createdAt: '2026-12-01',
      meter: null,
    },
    payments: [],
    exemptIds: ['h1'],
  };

  it('shows a payment not sent yet, marked pending, and drops the household from "not collected"', () => {
    const shown = withPendingCollection(detail, [payment('a', 'h1')]);
    expect(shown.payments).toEqual([expect.objectContaining({ householdId: 'h1', amount: 100_000, pending: true })]);
    expect(shown.exemptIds).toEqual([]);
  });

  it('clears pending payment when a pending exempt follows for the same household', () => {
    const shown = withPendingCollection(detail, [payment('a', 'h2'), exempt('e2', 'h2', true)]);
    expect(shown.payments).toEqual([]);
    expect(shown.exemptIds).toEqual(['h1', 'h2']);
  });

  it('leaves other collections alone', () => {
    expect(withPendingCollection(detail, [{ ...payment('a', 'h2'), collectionId: 'other' } as OutboxItem])).toBe(
      detail,
    );
  });

  it('shows "told in person" marks not sent yet, but never over a household that replied itself', () => {
    const notice: NoticeDetail = {
      notice: {
        id: 'n1',
        title: '',
        body: '',
        meetingAt: null,
        needsAck: true,
        createdAt: '',
        editCount: 0,
        editedAt: null,
      },
      acks: [{ householdId: 'h1', at: '2026-12-12T07:00:00.000Z', inPerson: false }],
    };
    const told = (householdId: string): OutboxItem => ({
      kind: 'told',
      clientId: householdId,
      groupId: 'g1',
      noticeId: 'n1',
      householdId,
      told: true,
      at: '2026-12-12T08:00:00.000Z',
    });
    const shown = withPendingNotice(notice, [told('h1'), told('h2')]);
    expect(shown.acks).toEqual([
      { householdId: 'h1', at: '2026-12-12T07:00:00.000Z', inPerson: false },
      expect.objectContaining({ householdId: 'h2', inPerson: true, pending: true }),
    ]);
  });

  it('keeps every receipt photo, even several for one expense, and counts them per expense', async () => {
    const photo = (clientId: string, expenseId: string): OutboxItem => ({
      kind: 'photo',
      clientId,
      groupId: 'g1',
      expenseId,
      dataUrl: `data:image/jpeg;base64,${clientId}`,
      at: '2026-12-12T08:00:00.000Z',
    });
    const box = createOutbox(memoryStore());
    await box.add(photo('a', 'e1'));
    await box.add(photo('b', 'e1'));
    await box.add(payment('c', 'h1'));
    await box.add(photo('d', 'e2'));
    expect(box.items().map((i) => i.clientId)).toEqual(['a', 'b', 'c', 'd']);
    expect(pendingPhotoCounts(box.items())).toEqual({ e1: 2, e2: 1 });
  });

  it('replaces older offline meterReadings for the same collection and overlays pending bill/readings', async () => {
    const box = createOutbox(memoryStore());
    await box.add({
      kind: 'meterReadings',
      clientId: 'm1',
      groupId: 'g1',
      collectionId: 'cm1',
      input: {
        billAmount: 100_000,
        otherBills: null,
        readings: [{ householdId: 'h1', houseNo: '1', prev: 10, curr: 20 }],
      },
      at: '2026-12-12T08:00:00.000Z',
    });
    await box.add({
      kind: 'meterReadings',
      clientId: 'm2',
      groupId: 'g1',
      collectionId: 'cm1',
      input: {
        billAmount: 150_000,
        otherBills: 10_000,
        readings: [{ householdId: 'h1', houseNo: '1', prev: 10, curr: 25 }],
      },
      at: '2026-12-12T08:02:00.000Z',
    });
    await box.add({
      kind: 'billPhoto',
      clientId: 'bp1',
      groupId: 'g1',
      collectionId: 'cm1',
      dataUrl: 'data:image/jpeg;base64,abc',
      at: '2026-12-12T08:03:00.000Z',
    });

    expect(box.items().map((i) => i.clientId)).toEqual(['m2', 'bp1']);
    expect(hasPendingMeterReadings(box.items(), 'cm1')).toBe(true);
    expect(pendingBillPhotoCounts(box.items())).toEqual({ cm1: 1 });

    const meterDetail: CollectionDetail = {
      collection: {
        ...detail.collection,
        id: 'cm1',
        kind: 'meter',
        fixedAmount: null,
        meter: {
          templateId: 't1',
          unit: 'khối',
          charges: [],
          billAmount: null,
          otherBills: null,
          readings: [{ householdId: 'h1', houseNo: '1', prev: 10, curr: null }],
        },
      },
      payments: [],
      exemptIds: [],
    };
    const overlaid = withPendingCollection(meterDetail, box.items());
    expect(overlaid.collection.meter?.billAmount).toBe(150_000);
    expect(overlaid.collection.meter?.readings[0]?.curr).toBe(25);
  });
});
