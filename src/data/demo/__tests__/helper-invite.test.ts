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

describe('helper invite links (sample data)', () => {
  it('shows the group, adds the helper once, then the link is used up', async () => {
    const data = createDemoSource();
    await data.signIn();
    const before = await data.listHelpers('g1');
    const token = await data.createInviteLink('g1');

    const invite = await data.getHelperInvite(token);
    expect(invite.groupName).toBe('Tập thể Thanh Niên Xung Kích');

    await expect(data.acceptHelperInvite(token, '   ')).rejects.toThrow();
    expect(await data.acceptHelperInvite(token, ' Anh Nam ')).toBe('g1');
    const after = await data.listHelpers('g1');
    expect(after).toHaveLength(before.length + 1);
    expect(after.at(-1)?.name).toBe('Anh Nam');

    await expect(data.getHelperInvite(token)).rejects.toThrow('invitation_invalid');
    await expect(data.acceptHelperInvite(token, 'Anh Nam')).rejects.toThrow('invitation_invalid');
  });

  it('refuses a link that was never made', async () => {
    const data = createDemoSource();
    await expect(data.getHelperInvite('nope')).rejects.toThrow('invitation_invalid');
  });
});
