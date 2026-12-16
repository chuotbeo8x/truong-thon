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

const house = { houseNo: '1', name: 'Bà Lan', phone: '0901234567', proxyPhone: '', note: '' };

describe('telling households before adding them (sample data)', () => {
  it('a new group takes no households until the leader confirms, and the first confirmation is kept', async () => {
    const data = createDemoSource();
    await data.signIn();
    const group = await data.createGroup({
      name: 'Tổ mới',
      area: '',
      code: 'TM',
      bankBin: '970436',
      accountNo: '1234567',
      accountName: 'TO MOI',
    });
    expect(group.householdNotice).toBeNull();

    await expect(data.saveHousehold(group.id, null, house)).rejects.toThrow('household_notice_needed');
    await expect(
      data.importHouseholds(group.id, [{ houseNo: '2', name: 'Ông Ba', phone: '', proxyPhone: '' }]),
    ).rejects.toThrow('household_notice_needed');

    await data.confirmHouseholdNotice(group.id);
    const first = (await data.getGroup(group.id)).householdNotice;
    expect(first).toMatchObject({ byName: expect.any(String) });

    await data.confirmHouseholdNotice(group.id);
    expect((await data.getGroup(group.id)).householdNotice).toEqual(first);
    await expect(data.saveHousehold(group.id, null, house)).resolves.toMatchObject({ houseNo: '1' });
  });

  it('the sample group was already told', async () => {
    const data = createDemoSource();
    expect((await data.getGroup('g1')).householdNotice).not.toBeNull();
  });
});
