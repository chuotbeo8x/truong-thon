import { addDays, dutySchedule, dutyTurns, rotationFor, turnIndexOnOrAfter, weekdayOf, type DutyRule } from '../duty';

const rule: DutyRule = { startOn: '2026-12-13', everyWeeks: 1, housesPerTurn: 2 };
const order = ['a', 'b', 'c', 'd', 'e'];

describe('duty roster', () => {
  it('moves through day strings without time zone drift', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(weekdayOf('2026-12-13')).toBe(0);
  });

  it('rotates in house order and wraps round', () => {
    expect(rotationFor(order, 0, 2)).toEqual(['a', 'b']);
    expect(rotationFor(order, 2, 2)).toEqual(['e', 'a']);
    expect(rotationFor(order, 3, 2)).toEqual(['b', 'c']);
    expect(rotationFor(['a'], 4, 3)).toEqual(['a']);
    expect(rotationFor([], 1, 2)).toEqual([]);
  });

  it('finds the next turn from a day', () => {
    expect(turnIndexOnOrAfter(rule, '2026-12-01')).toBe(0);
    expect(turnIndexOnOrAfter(rule, '2026-12-13')).toBe(0);
    expect(turnIndexOnOrAfter(rule, '2026-12-14')).toBe(1);
    expect(turnIndexOnOrAfter({ ...rule, everyWeeks: 2 }, '2026-12-28')).toBe(2);
  });

  it('keeps changed and done turns as recorded', () => {
    const turns = dutyTurns(rule, order, 0, 3, {
      changes: [{ on: '2026-12-20', householdIds: ['e'] }],
      done: [{ on: '2026-12-13', householdIds: ['a', 'x'] }],
    });
    expect(turns.map((t) => [t.on, t.householdIds, t.done, t.changed])).toEqual([
      ['2026-12-13', ['a', 'x'], true, false],
      ['2026-12-20', ['e'], false, true],
      ['2026-12-27', ['e', 'a'], false, false],
    ]);
  });

  it('splits turns into past and upcoming around today', () => {
    const s = dutySchedule(rule, order, '2026-12-23', { changes: [], done: [] }, { past: 2, upcoming: 3 });
    expect(s.past.map((t) => t.on)).toEqual(['2026-12-13', '2026-12-20']);
    expect(s.upcoming.map((t) => t.on)).toEqual(['2026-12-27', '2027-01-03', '2027-01-10']);
  });
});
