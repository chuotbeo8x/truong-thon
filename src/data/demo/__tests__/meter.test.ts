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

  it('uses template initialReadings for month 1 and carries forward subsequent months', async () => {
    const data = createDemoSource();
    await data.signIn();
    const [h0, h1, h2] = await data.listHouseholds('g1');
    const tplId = await data.saveMeterTemplate('g1', null, {
      name: 'Điện chung',
      unit: 'kWh',
      charges: [],
      initialReadings: { [h0!.id]: 100, [h1!.id]: 250 },
    });

    const m1Id = await data.createMeterMonth('g1', tplId, 'Điện chung tháng 1/2027');
    const m1 = (await data.getCollection('g1', m1Id)).collection.meter!;
    expect(m1.readings.find((r) => r.householdId === h0!.id)).toMatchObject({ prev: 100, curr: null });
    expect(m1.readings.find((r) => r.householdId === h1!.id)).toMatchObject({ prev: 250, curr: null });
    expect(m1.readings.find((r) => r.householdId === h2!.id)).toMatchObject({ prev: null, curr: null });

    await data.saveMeterReadings('g1', m1Id, {
      billAmount: null,
      otherBills: null,
      readings: m1.readings.map((r) => ({
        householdId: r.householdId!,
        houseNo: r.houseNo,
        prev: r.prev,
        curr: r.householdId === h0!.id ? 125 : null,
      })),
    });

    await data.saveMeterTemplate('g1', tplId, {
      name: 'Điện chung',
      unit: 'kWh',
      charges: [],
      initialReadings: { [h0!.id]: 100, [h1!.id]: 250, [h2!.id]: 75 },
    });

    const m2Id = await data.createMeterMonth('g1', tplId, 'Điện chung tháng 2/2027');
    const m2 = (await data.getCollection('g1', m2Id)).collection.meter!;
    expect(m2.readings.find((r) => r.householdId === h0!.id)).toMatchObject({ prev: 125, curr: null });
    expect(m2.readings.find((r) => r.householdId === h1!.id)).toMatchObject({ prev: 250, curr: null });
    expect(m2.readings.find((r) => r.householdId === h2!.id)).toMatchObject({ prev: 75, curr: null });
  });

  it('adds and removes utility bill photos on meter collections and rotates group slug', async () => {
    const data = createDemoSource();
    await data.signIn();
    const g = await data.createGroup({ name: 'Tổ 88', area: '', code: 'TO88' });
    expect(g.bankBin).toBe('');
    const newSlug = await data.rotatePublicSlug(g.id);
    expect(newSlug).not.toBe(g.slug);
    await expect(data.getPublicPage(g.slug)).rejects.toThrow('not_found');
    expect((await data.getPublicPage(newSlug)).group.name).toBe('Tổ 88');

    const [water] = await data.listMeterTemplates('g1');
    const id = await data.createMeterMonth('g1', water!.id, 'Tiền nước tháng 3/2027');
    await data.addCollectionBillPhoto('g1', id, 'data:image/jpeg;base64,bill1', 'b1');
    await data.addCollectionBillPhoto('g1', id, 'data:image/jpeg;base64,bill1', 'b1');
    expect((await data.getCollection('g1', id)).collection.meter?.billPhotos).toEqual([
      'data:image/jpeg;base64,bill1',
    ]);
    await data.removeCollectionBillPhoto('g1', id, 'data:image/jpeg;base64,bill1');
    expect((await data.getCollection('g1', id)).collection.meter?.billPhotos).toEqual([]);
  });
});
