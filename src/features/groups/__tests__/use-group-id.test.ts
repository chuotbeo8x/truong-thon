import { useGroupId } from '../use-group-id';

const params = { local: {} as Record<string, string>, global: {} as Record<string, string> };

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => params.local,
  useGlobalSearchParams: () => params.global,
}));

describe('useGroupId', () => {
  it('uses the screen params when present', () => {
    params.local = { groupId: 'g1' };
    params.global = { groupId: 'g2' };
    expect(useGroupId()).toBe('g1');
  });

  it('falls back to the address when a tab opens without params', () => {
    params.local = {};
    params.global = { groupId: 'g1' };
    expect(useGroupId()).toBe('g1');
  });
});
