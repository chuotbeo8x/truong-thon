/**
 * Duty rosters ("Lịch trực"): houses take turns in house-number order, a few at a time.
 * Pure date maths on "2026-12-14" day strings, so every time zone gives the same turns.
 */
export type EveryWeeks = 1 | 2 | 4;

export interface DutyRule {
  startOn: string;
  everyWeeks: EveryWeeks;
  housesPerTurn: number;
}

/** A turn someone changed by hand, or marked done (then its houses stay as they were). */
export interface DutyTurnRecord {
  on: string;
  householdIds: string[];
}

export interface DutyTurn {
  index: number;
  on: string;
  householdIds: string[];
  changed: boolean;
  done: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtc(day: string): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

export function addDays(day: string, days: number): string {
  return new Date(toUtc(day) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(day: string): number {
  return new Date(toUtc(day)).getUTCDay();
}

export function turnDate(rule: DutyRule, index: number): string {
  return addDays(rule.startOn, index * rule.everyWeeks * 7);
}

/** Index of the first turn on or after `day` (0 when `day` is before the first turn). */
export function turnIndexOnOrAfter(rule: DutyRule, day: string): number {
  const gap = daysBetween(rule.startOn, day);
  return gap <= 0 ? 0 : Math.ceil(gap / (rule.everyWeeks * 7));
}

/** The houses whose turn it is by plain rotation: `order` is the houses in house-number order, without skipped ones. */
export function rotationFor(order: readonly string[], index: number, housesPerTurn: number): string[] {
  if (order.length === 0) return [];
  const per = Math.min(housesPerTurn, order.length);
  const start = (index * per) % order.length;
  return Array.from({ length: per }, (_, i) => order[(start + i) % order.length]!);
}

/** `count` turns starting at turn `from`; a turn marked done or changed by hand keeps its own houses. */
export function dutyTurns(
  rule: DutyRule,
  order: readonly string[],
  from: number,
  count: number,
  records: { changes: readonly DutyTurnRecord[]; done: readonly DutyTurnRecord[] } = { changes: [], done: [] },
): DutyTurn[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => {
    const index = from + i;
    const on = turnDate(rule, index);
    const done = records.done.find((r) => r.on === on);
    const changed = records.changes.find((r) => r.on === on);
    return {
      index,
      on,
      householdIds: [...(done ?? changed)?.householdIds ?? rotationFor(order, index, rule.housesPerTurn)],
      changed: !!changed,
      done: !!done,
    };
  });
}

/** The last `past` turns before `today` and the next `upcoming` from `today` on. */
export function dutySchedule(
  rule: DutyRule,
  order: readonly string[],
  today: string,
  records: { changes: readonly DutyTurnRecord[]; done: readonly DutyTurnRecord[] },
  { past, upcoming }: { past: number; upcoming: number },
): { past: DutyTurn[]; upcoming: DutyTurn[] } {
  const next = turnIndexOnOrAfter(rule, today);
  const first = Math.max(0, next - past);
  return {
    past: dutyTurns(rule, order, first, next - first, records),
    upcoming: dutyTurns(rule, order, next, upcoming, records),
  };
}
