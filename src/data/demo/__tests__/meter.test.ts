import { computeMeterBill } from '@/core';

import { createDemoSource } from '../demo-source';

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

describe('collections by meter reading (sample data)', () => {
  it('makes a month from the saved water collection, starting from last month’s readings', async () => {
    const data = createDemoSource();
    await data.signIn();
    const [water] = await data.listMeterTemplates('g1');
    expect(water?.name).toBe('Tiền nước');

    const before = await data.getCollection('g1', 'cw2');
    const id = await data.createMeterMonth('g1', water!.id, 'Tiền nước tháng 1/2027');
    const { collection } = await data.getCollection('g1', id);
    expect(collection.kind).toBe('meter');
    expect(collection.meter?.unit).toBe('khối');
    const lastCurr = before.collection.meter!.readings.find((r) => r.curr !== null)!;
    const row = collection.meter!.readings.find((r) => r.householdId === lastCurr.householdId);
    expect(row?.prev).toBe(lastCurr.curr);
    expect(row?.curr).toBeNull();
  });

  it('saves readings and the bill, and refuses a new reading below the old one', async () => {
    const data = createDemoSource();
    await data.signIn();
    const [water] = await data.listMeterTemplates('g1');
    const id = await data.createMeterMonth('g1', water!.id, 'Tiền nước tháng 2/2027');
    const { collection } = await data.getCollection('g1', id);
    const readings = collection.meter!.readings.map((r) => ({
      householdId: r.householdId!,
      houseNo: r.houseNo,
      prev: r.prev,
      curr: r.prev === null ? null : r.prev + 10,
    }));
    await data.saveMeterReadings('g1', id, { billAmount: 1_000_000, otherBills: 50_000, readings });
    const saved = (await data.getCollection('g1', id)).collection.meter!;
    const bill = computeMeterBill(saved);
    expect(bill.totalUnits).toBe(10 * readings.filter((r) => r.curr !== null).length);
    expect(bill.surplus).not.toBeNull();

    const wrong = readings.map((r, i) => (i === 0 && r.prev !== null ? { ...r, curr: r.prev - 1 } : r));
    await expect(
      data.saveMeterReadings('g1', id, { billAmount: null, otherBills: null, readings: wrong }),
    ).rejects.toThrow();
  });

  it('lets the leader change the saved collection', async () => {
    const data = createDemoSource();
    await data.signIn();
    const [water] = await data.listMeterTemplates('g1');
    await data.saveMeterTemplate('g1', water!.id, { name: 'Tiền nước', unit: 'm³', charges: [] });
    expect((await data.listMeterTemplates('g1'))[0]?.unit).toBe('m³');
  });
});
