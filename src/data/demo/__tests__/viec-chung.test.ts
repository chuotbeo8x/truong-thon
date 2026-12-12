import { addDays } from '@/core';
import { todayIso } from '@/lib/dates';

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

async function setUp() {
  const data = createDemoSource();
  await data.signIn();
  const households = await data.listHouseholds('g1');
  const withPhone = households.find((h) => h.phone)!;
  return { data, households, withPhone, lastFour: withPhone.phone!.slice(-4) };
}

describe('polls (sample data)', () => {
  it('takes one answer per house, a new answer replaces the old one, and totals stay secret', async () => {
    const { data, withPhone, lastFour } = await setUp();
    const pollId = await data.createPoll('g1', {
      question: 'Sơn lại cổng?',
      note: '',
      options: ['Đồng ý', 'Không đồng ý'],
      closesOn: null,
      showResults: false,
    });

    expect(await data.votePoll('tnxk', pollId, withPhone.id, 0, '0000', true)).toEqual({ status: 'wrong' });
    expect(await data.votePoll('tnxk', pollId, withPhone.id, 0, lastFour, true)).toMatchObject({ status: 'ok' });
    expect(await data.votePoll('tnxk', pollId, withPhone.id, 1, lastFour, true)).toMatchObject({ status: 'ok' });

    const detail = await data.getPoll('g1', pollId);
    expect(detail.poll.counts).toEqual([0, 1]);
    expect(detail.votes).toHaveLength(1);

    const page = await data.getPublicPage('tnxk');
    const shown = page.polls.find((p) => p.id === pollId)!;
    expect(shown.counts).toBeNull();
    expect(shown.voteCount).toBe(1);
    expect(JSON.stringify(shown)).not.toContain(withPhone.id);
  });

  it('refuses answers once closed, shows totals, and lets the leader write one down in person', async () => {
    const { data, households, withPhone, lastFour } = await setUp();
    const pollId = await data.createPoll('g1', {
      question: 'Họp tổ tối thứ 7?',
      note: '',
      options: ['Được', 'Không được'],
      closesOn: null,
      showResults: false,
    });
    await data.recordVoteInPerson('g1', pollId, households[0]!.id, 0);
    await data.setPollClosed('g1', pollId, true);
    expect(await data.votePoll('tnxk', pollId, withPhone.id, 0, lastFour, true)).toEqual({ status: 'closed' });

    const page = await data.getPublicPage('tnxk');
    expect(page.polls.find((p) => p.id === pollId)?.counts).toEqual([1, 0]);

    await data.setPollClosed('g1', pollId, false);
    expect((await data.getPoll('g1', pollId)).poll.open).toBe(true);
    await data.deletePoll('g1', pollId);
    expect((await data.listPolls('g1')).some((p) => p.id === pollId)).toBe(false);
  });
});

describe('duty rosters (sample data)', () => {
  it('saves a roster, changes one turn, marks it done, and puts it back after delete', async () => {
    const { data, households } = await setUp();
    const start = todayIso();
    const rosterId = await data.saveRoster('g1', null, {
      name: 'Quét ngõ',
      startOn: start,
      everyWeeks: 1,
      housesPerTurn: 2,
      skipIds: [households[0]!.id],
    });
    await data.changeDutyTurn('g1', rosterId, start, [households[0]!.id]);
    await data.setDutyDone('g1', rosterId, start, [households[0]!.id]);
    let roster = (await data.listRosters('g1')).find((r) => r.id === rosterId)!;
    expect(roster.changes).toEqual([{ on: start, householdIds: [households[0]!.id] }]);
    expect(roster.done).toHaveLength(1);

    await expect(data.changeDutyTurn('g1', rosterId, addDays(start, 7), [])).rejects.toThrow('invalid_input');
    await data.changeDutyTurn('g1', rosterId, start, null);
    roster = (await data.listRosters('g1')).find((r) => r.id === rosterId)!;
    expect(roster.changes).toEqual([]);

    const page = await data.getPublicPage('tnxk');
    const shown = page.rosters.find((r) => r.id === rosterId)!;
    expect(shown.order.some((h) => h.id === households[0]!.id)).toBe(false);
    expect(JSON.stringify(shown)).not.toContain(households[0]!.name);

    await data.deleteRoster('g1', rosterId);
    expect((await data.listRosters('g1')).some((r) => r.id === rosterId)).toBe(false);
    await data.restoreRoster('g1', roster);
    expect((await data.listRosters('g1')).some((r) => r.id === rosterId)).toBe(true);
  });
});

describe('book of funerals and celebrations (sample data)', () => {
  it('writes a fund expense with the entry, and delete and undo take both together', async () => {
    const { data, households } = await setUp();
    const house = households[2]!;
    const before = (await data.listExpenses('g1')).length;
    await data.createFamilyEvent(
      'g1',
      { kind: 'mourning', householdId: house.id, happenedOn: todayIso(), note: '', amount: 500000, fromFund: true },
      `Viếng nhà số ${house.houseNo}`,
    );
    const event = (await data.listFamilyEvents('g1'))[0]!;
    expect(event.expenseId).not.toBeNull();
    const expenses = await data.listExpenses('g1');
    expect(expenses).toHaveLength(before + 1);
    expect(expenses.find((e) => e.id === event.expenseId)?.note).toBe(`Viếng nhà số ${house.houseNo}`);

    const removed = await data.deleteFamilyEvent('g1', event.id);
    expect(await data.listExpenses('g1')).toHaveLength(before);
    await data.restoreFamilyEvent('g1', removed);
    expect(await data.listExpenses('g1')).toHaveLength(before + 1);
    expect((await data.listFamilyEvents('g1')).some((e) => e.id === event.id)).toBe(true);
  });

  it('keeps the book off the public page', async () => {
    const { data } = await setUp();
    const page = await data.getPublicPage('tnxk');
    expect(JSON.stringify(page)).not.toContain('familyEvents');
  });
});
