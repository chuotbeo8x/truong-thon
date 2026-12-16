/**
 * Collections worked out from meter readings (water, shared electricity).
 * The way of counting comes from the TNXK group's water sheets: see docs/features/thu-theo-chi-so.md.
 */

export type ChargeBasis = 'perUnit' | 'perHouse';

/** An extra line added to every house's bill, such as the pump's electricity or the stairs light. */
export interface MeterCharge {
  name: string;
  amount: number;
  basis: ChargeBasis;
  /** Pay for the person who reads the meters and collects: not counted in the surplus. */
  fee: boolean;
}

export interface MeterReadingRow {
  householdId: string | null;
  houseNo: string;
  /** Null until it is typed in (the first month) or taken from last month. */
  prev: number | null;
  /** Null until this month's reading is typed in. */
  curr: number | null;
}

export interface MeterInput {
  charges: readonly MeterCharge[];
  /** The bill the readings share out, such as the water bill. */
  billAmount: number | null;
  /** Other bills paid from the charges, such as the electricity for the pump and the stairs. */
  otherBills: number | null;
  readings: readonly MeterReadingRow[];
}

export interface MeterHouseDue {
  householdId: string | null;
  houseNo: string;
  units: number;
  /** Units × unit price, rounded up to a thousand đồng. */
  main: number;
  charges: number[];
  total: number;
}

export interface MeterBill {
  totalUnits: number;
  unitPrice: number;
  /** Houses with both readings, in the order given. */
  dues: MeterHouseDue[];
  totalDue: number;
  /** Null until the bill amount is typed in. */
  surplus: number | null;
}

/** Bill shared out per unit, rounded to the nearest ten đồng. */
export function meterUnitPrice(billAmount: number | null, totalUnits: number): number {
  if (!billAmount || totalUnits <= 0) return 0;
  return Math.round(billAmount / totalUnits / 10) * 10;
}

export function meterUnits(row: Pick<MeterReadingRow, 'prev' | 'curr'>): number | null {
  if (row.prev === null || row.curr === null || row.curr < row.prev) return null;
  return row.curr - row.prev;
}

export function computeMeterBill({ charges, billAmount, otherBills, readings }: MeterInput): MeterBill {
  const read = readings.flatMap((r) => {
    const units = meterUnits(r);
    return units === null ? [] : [{ row: r, units }];
  });
  const totalUnits = read.reduce((sum, r) => sum + r.units, 0);
  const unitPrice = meterUnitPrice(billAmount, totalUnits);
  let kept = 0;
  const dues = read.map(({ row, units }) => {
    const main = Math.ceil((units * unitPrice) / 1000) * 1000;
    const lines = charges.map((c) => (c.basis === 'perUnit' ? c.amount * units : c.amount));
    kept += main + lines.reduce((sum, amount, i) => sum + (charges[i]!.fee ? 0 : amount), 0);
    const total = main + lines.reduce((sum, amount) => sum + amount, 0);
    return { householdId: row.householdId, houseNo: row.houseNo, units, main, charges: lines, total };
  });
  return {
    totalUnits,
    unitPrice,
    dues,
    totalDue: dues.reduce((sum, d) => sum + d.total, 0),
    surplus: billAmount ? kept - billAmount - (otherBills ?? 0) : null,
  };
}

/**
 * Households that already have both old and new meter readings (curr >= prev).
 * Pass the ids of households still in the group to leave out those that left.
 */
export function meterReadHouseholdIds(
  input: { readings: readonly MeterReadingRow[] },
  current?: ReadonlySet<string>,
): Set<string> {
  const ids = new Set<string>();
  for (const r of input.readings) {
    if (r.householdId && meterUnits(r) !== null && (!current || current.has(r.householdId))) ids.add(r.householdId);
  }
  return ids;
}

/**
 * Households that owe something in a meter collection: those with both readings,
 * excluding 0-unit houses when no per-house charge applies (since 0 đ cannot be recorded).
 */
export function meterHouseholdIds(
  input: { readings: readonly MeterReadingRow[]; charges?: readonly MeterCharge[] },
  current?: ReadonlySet<string>,
): Set<string> {
  const hasPerHouse = input.charges?.some((c) => c.basis === 'perHouse') ?? false;
  const ids = new Set<string>();
  for (const r of input.readings) {
    if (!r.householdId || (current && !current.has(r.householdId))) continue;
    const units = meterUnits(r);
    if (units === null) continue;
    if (input.charges && units === 0 && !hasPerHouse) continue;
    ids.add(r.householdId);
  }
  return ids;
}

/**
 * Flags readings whose consumption looks abnormally high compared to the sheet's typical house
 * (e.g. an extra digit typed by mistake). Keyed by householdId (or houseNo when unlinked).
 */
export function findAnomalousReadings(readings: readonly MeterReadingRow[]): Set<string> {
  const positive: { key: string; units: number }[] = [];
  for (const r of readings) {
    const units = meterUnits(r);
    if (units === null || units <= 0) continue;
    const key = r.householdId || r.houseNo;
    if (key) positive.push({ key, units });
  }
  const flagged = new Set<string>();
  const sorted = positive.map((p) => p.units).sort((a, b) => a - b);
  const median = sorted.length >= 3 ? sorted[Math.floor(sorted.length / 2)]! : null;
  for (const { key, units } of positive) {
    if (units >= 500 || (median !== null && units >= 10 && units > Math.max(median * 4, 50))) {
      flagged.add(key);
    }
  }
  return flagged;
}

/** What one house owes in this collection, or null when it has no reading yet. */
export function meterDueFor(bill: MeterBill, householdId: string): number | null {
  return bill.dues.find((d) => d.householdId === householdId)?.total ?? null;
}

/** "Tháng 12/2026" style suffix data for a new month's collection. */
export function meterMonth(now: Date = new Date()): { month: number; year: number } {
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

/** Picks the next unused month/year for a template: current month if free, otherwise after the latest one. */
export function nextMeterMonth(
  existingNames: readonly string[],
  now: Date = new Date(),
): { month: number; year: number } {
  const existing = new Set<number>();
  for (const name of existingNames) {
    const match = /(?:^|[^\d])(1[0-2]|0?[1-9])\/(20\d{2})(?:[^\d]|$)/.exec(name);
    if (!match) continue;
    const month = Number(match[1]);
    const year = Number(match[2]);
    existing.add(year * 12 + (month - 1));
  }
  const cur = now.getFullYear() * 12 + now.getMonth();
  if (!existing.has(cur)) return { month: now.getMonth() + 1, year: now.getFullYear() };
  const next = Math.max(cur, ...existing) + 1;
  return { month: (next % 12) + 1, year: Math.floor(next / 12) };
}
