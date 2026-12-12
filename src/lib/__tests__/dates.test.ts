import { parseAmount, parseDayMonthYear, parseHourMinute, toDayMonthYear, todayIso } from '../dates';

describe('dates', () => {
  it('reads a typed day and refuses days that do not exist', () => {
    expect(parseDayMonthYear('20/12/2026')).toBe('2026-12-20');
    expect(parseDayMonthYear('1-2-2027')).toBe('2027-02-01');
    expect(parseDayMonthYear('31/02/2027')).toBeNull();
    expect(parseDayMonthYear('hôm nay')).toBeNull();
  });

  it('shows a day the way people type it', () => {
    expect(toDayMonthYear('2026-12-20')).toBe('20/12/2026');
    expect(todayIso(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('reads times and money', () => {
    expect(parseHourMinute('19:30')).toEqual([19, 30]);
    expect(parseHourMinute('7h05')).toEqual([7, 5]);
    expect(parseHourMinute('25:00')).toBeNull();
    expect(parseAmount('200.000')).toBe(200000);
    expect(parseAmount('')).toBeNull();
  });
});
