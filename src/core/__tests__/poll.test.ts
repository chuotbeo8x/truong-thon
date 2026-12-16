import { pollIsOpen, pollResultsPublic, tallyVotes } from '../poll';
import { pollSchema } from '../schemas';

describe('poll', () => {
  it('is open through its last day and closes by hand', () => {
    expect(pollIsOpen({ closesOn: '2026-12-20', closedAt: null }, '2026-12-20')).toBe(true);
    expect(pollIsOpen({ closesOn: '2026-12-20', closedAt: null }, '2026-12-21')).toBe(false);
    expect(pollIsOpen({ closesOn: null, closedAt: '2026-12-12T10:00:00Z' }, '2026-12-12')).toBe(false);
  });

  it('counts votes per option', () => {
    expect(tallyVotes(3, [{ option: 0 }, { option: 2 }, { option: 0 }, { option: 7 }])).toEqual([2, 0, 1]);
  });

  it('shows results to households only when allowed', () => {
    const open = { closesOn: null, closedAt: null };
    expect(pollResultsPublic({ ...open, showResults: false }, '2026-12-12')).toBe(false);
    expect(pollResultsPublic({ ...open, showResults: true }, '2026-12-12')).toBe(true);
    expect(pollResultsPublic({ closesOn: '2026-12-01', closedAt: null, showResults: false }, '2026-12-12')).toBe(true);
  });

  it('wants two to six different options', () => {
    const base = { question: 'Lắp camera?', closesOn: null };
    expect(pollSchema.safeParse({ ...base, options: ['Đồng ý'] }).success).toBe(false);
    expect(pollSchema.safeParse({ ...base, options: ['Đồng ý', 'đồng ý'] }).success).toBe(false);
    expect(pollSchema.safeParse({ ...base, options: ['Đồng ý', 'Không đồng ý'] }).success).toBe(true);
  });
});
