import { LIMITS } from './limits';
import { sortByHouseNumber } from './house-number';

export type PaymentMethod = 'cash' | 'transfer';

export interface PaymentRow {
  householdId: string | null; // null once the household has left the group
  houseNo: string;
  amount: number;
}

export interface ExpenseRow {
  amount: number;
}

export interface FundSummary {
  collected: number;
  spent: number;
  balance: number;
  overspent: boolean;
}

export function isValidAmount(amount: number): boolean {
  return Number.isInteger(amount) && amount >= LIMITS.amountMin && amount <= LIMITS.amountMax;
}

export function summarizeFund(payments: readonly PaymentRow[], expenses: readonly ExpenseRow[]): FundSummary {
  const collected = payments.reduce((sum, p) => sum + p.amount, 0);
  const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const balance = collected - spent;
  return { collected, spent, balance, overspent: balance < 0 };
}

/** House numbers shown as "Đã góp" on the public page: each once, in street order. */
export function contributedHouseNumbers(payments: readonly PaymentRow[]): string[] {
  const unique = new Map<string, { houseNo: string }>();
  for (const p of payments) unique.set(p.householdId ?? `left:${p.houseNo}`, { houseNo: p.houseNo });
  return sortByHouseNumber([...unique.values()]).map((h) => h.houseNo);
}

export interface HouseholdStatusInput {
  id: string;
  houseNo: string;
}

export type HouseholdCollectionStatus = 'paid' | 'exempt' | 'unpaid';

/** Splits households for one collection. A recorded payment wins over an exemption. */
export function householdStatuses(
  households: readonly HouseholdStatusInput[],
  paidIds: ReadonlySet<string>,
  exemptIds: ReadonlySet<string>,
): Record<HouseholdCollectionStatus, HouseholdStatusInput[]> {
  const result: Record<HouseholdCollectionStatus, HouseholdStatusInput[]> = { paid: [], exempt: [], unpaid: [] };
  for (const h of sortByHouseNumber(households)) {
    if (paidIds.has(h.id)) result.paid.push(h);
    else if (exemptIds.has(h.id)) result.exempt.push(h);
    else result.unpaid.push(h);
  }
  return result;
}

/** Unpaid house numbers in street order (for leader Zalo reminders; never includes exempt houses). */
export function unpaidHouseNumbers(unpaid: readonly { houseNo: string }[]): string[] {
  return sortByHouseNumber(unpaid).map((h) => h.houseNo);
}
