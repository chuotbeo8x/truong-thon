import {
  contributedHouseNumbers,
  sortByHouseNumber,
  type DutyTurnRecord,
  type EveryWeeks,
  type MeterCharge,
  type MeterReadingRow,
  type PaymentMethod,
  type Role,
} from '@/core';

import type {
  Collection,
  DutyRoster,
  Expense,
  FamilyEvent,
  Group,
  HouseholdRow,
  MeterTemplate,
  Notice,
  Payment,
  PaymentEdit,
  Poll,
  PublicCollection,
  PublicPage,
  PublicPoll,
  PublicRoster,
} from '../types';

/**
 * Table rows as the database sends them (supabase/migrations), and the turning of those rows into
 * the shapes the screens use (src/data/types.ts). Pure functions, so they are tested without a database.
 */

/** Display names of a group's people, by account id. Someone no longer in the group has none. */
export type Names = ReadonlyMap<string, string>;

export interface GroupRow {
  id: string;
  slug: string;
  name: string;
  area: string;
  code: string;
  bank_bin: string | null;
  account_no: string | null;
  account_name: string | null;
  household_notice_at: string | null;
  household_notice_by: string | null;
}

export const GROUP_COLUMNS =
  'id, slug, name, area, code, bank_bin, account_no, account_name, household_notice_at, household_notice_by';

export function toGroup(row: GroupRow, role: Role, householdCount: number, names: Names): Group {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    area: row.area,
    code: row.code,
    bankBin: row.bank_bin ?? '',
    accountNo: row.account_no ?? '',
    accountName: row.account_name ?? '',
    role,
    householdCount,
    householdNotice: row.household_notice_at
      ? { at: row.household_notice_at, byName: names.get(row.household_notice_by ?? '') ?? '' }
      : null,
  };
}

export interface HouseholdDbRow {
  id: string;
  house_no: string;
  name: string;
  phone: string | null;
  proxy_phone: string | null;
  note: string;
}

export const HOUSEHOLD_COLUMNS = 'id, house_no, name, phone, proxy_phone, note';

export function toHousehold(row: HouseholdDbRow): HouseholdRow {
  return {
    id: row.id,
    houseNo: row.house_no,
    name: row.name,
    phone: row.phone,
    proxyPhone: row.proxy_phone,
    note: row.note,
  };
}

export interface CollectionRow {
  id: string;
  name: string;
  kind: Collection['kind'];
  fixed_amount: number | null;
  due_on: string | null;
  show_amounts: boolean;
  locked_at: string | null;
  created_at: string;
  template_id: string | null;
  unit: string | null;
  charges: MeterCharge[] | null;
  bill_amount: number | null;
  other_bills: number | null;
}

export const COLLECTION_COLUMNS =
  'id, name, kind, fixed_amount, due_on, show_amounts, locked_at, created_at, template_id, unit, charges, bill_amount, other_bills';

export interface ReadingRow {
  id: string;
  collection_id: string;
  household_id: string | null;
  house_no: string;
  prev: number | null;
  curr: number | null;
}

export const READING_COLUMNS = 'id, collection_id, household_id, house_no, prev, curr';

export function toReading(row: Pick<ReadingRow, 'household_id' | 'house_no' | 'prev' | 'curr'>): MeterReadingRow {
  return { householdId: row.household_id, houseNo: row.house_no, prev: row.prev, curr: row.curr };
}

/** Readings come back in no set order; screens expect street order. */
export function toCollection(row: CollectionRow, readings: readonly ReadingRow[]): Collection {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    fixedAmount: row.fixed_amount,
    dueOn: row.due_on,
    showAmounts: row.show_amounts,
    lockedAt: row.locked_at,
    createdAt: row.created_at,
    meter:
      row.kind === 'meter'
        ? {
            templateId: row.template_id ?? '',
            unit: row.unit ?? '',
            charges: row.charges ?? [],
            billAmount: row.bill_amount,
            otherBills: row.other_bills,
            readings: sortByHouseNumber(readings.filter((r) => r.collection_id === row.id).map(toReading)),
          }
        : null,
  };
}

export interface TemplateRow {
  id: string;
  name: string;
  unit: string;
  charges: MeterCharge[];
  created_at: string;
}

export function toTemplate(row: TemplateRow): MeterTemplate {
  return { id: row.id, name: row.name, unit: row.unit, charges: row.charges, createdAt: row.created_at };
}

export interface PaymentRow {
  id: string;
  household_id: string | null;
  house_no: string;
  amount: number;
  method: PaymentMethod;
  paid_on: string;
  recorded_by: string | null;
  created_at: string;
}

export const PAYMENT_COLUMNS = 'id, household_id, house_no, amount, method, paid_on, recorded_by, created_at';

/** A line of the money trail (audit_log) for a payment that was changed. */
export interface AuditRow {
  entity_id: string;
  actor: string | null;
  created_at: string;
  old_value: { amount?: number } | null;
  new_value: { amount?: number } | null;
}

/** Only changes of amount are shown, oldest first, as the sample data keeps them. */
export function paymentEdits(paymentId: string, audit: readonly AuditRow[], names: Names): PaymentEdit[] {
  return audit
    .filter((a) => a.entity_id === paymentId)
    .filter((a) => typeof a.old_value?.amount === 'number' && typeof a.new_value?.amount === 'number')
    .filter((a) => a.old_value!.amount !== a.new_value!.amount)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((a) => ({
      at: a.created_at,
      by: names.get(a.actor ?? '') ?? '',
      fromAmount: a.old_value!.amount!,
      toAmount: a.new_value!.amount!,
    }));
}

export function toPayment(row: PaymentRow, audit: readonly AuditRow[], names: Names): Payment {
  return {
    id: row.id,
    householdId: row.household_id,
    houseNo: row.house_no,
    amount: row.amount,
    method: row.method,
    paidOn: row.paid_on,
    edits: paymentEdits(row.id, audit, names),
    recordedBy: names.get(row.recorded_by ?? '') ?? '',
    recordedAt: row.created_at,
  };
}

export interface ExpenseRow {
  id: string;
  amount: number;
  note: string;
  spent_on: string;
  photo_paths: string[];
}

export const EXPENSE_COLUMNS = 'id, amount, note, spent_on, photo_paths';

export function toExpense(row: ExpenseRow, photoUrl: (path: string) => string): Expense {
  return {
    id: row.id,
    amount: row.amount,
    note: row.note,
    spentOn: row.spent_on,
    photos: row.photo_paths.map(photoUrl),
  };
}

export interface NoticeRow {
  id: string;
  title: string;
  body: string;
  meeting_at: string | null;
  needs_ack: boolean;
  created_at: string;
  edited_at: string | null;
}

export const NOTICE_COLUMNS = 'id, title, body, meeting_at, needs_ack, created_at, edited_at';

/** The database keeps when a notice was last changed, not how many times: an edited notice counts one. */
export function toNotice(row: NoticeRow): Notice {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    meetingAt: row.meeting_at,
    needsAck: row.needs_ack,
    createdAt: row.created_at,
    editCount: row.edited_at ? 1 : 0,
    editedAt: row.edited_at,
  };
}

export interface PollRow {
  id: string;
  question: string;
  note: string;
  options: string[];
  closes_on: string | null;
  closed_at: string | null;
  show_results: boolean;
  created_at: string;
}

export const POLL_COLUMNS = 'id, question, note, options, closes_on, closed_at, show_results, created_at';

export function toPoll(row: PollRow): Poll {
  return {
    id: row.id,
    question: row.question,
    note: row.note,
    options: row.options,
    closesOn: row.closes_on,
    closedAt: row.closed_at,
    showResults: row.show_results,
    createdAt: row.created_at,
  };
}

export interface RosterRow {
  id: string;
  name: string;
  start_on: string;
  every_weeks: EveryWeeks;
  houses_per_turn: number;
  skip_ids: string[];
  changes: DutyTurnRecord[];
  done: DutyTurnRecord[];
  created_at: string;
}

export const ROSTER_COLUMNS = 'id, name, start_on, every_weeks, houses_per_turn, skip_ids, changes, done, created_at';

export function toRoster(row: RosterRow): DutyRoster {
  return {
    id: row.id,
    name: row.name,
    startOn: row.start_on,
    everyWeeks: row.every_weeks,
    housesPerTurn: row.houses_per_turn,
    skipIds: row.skip_ids,
    changes: row.changes,
    done: row.done,
    createdAt: row.created_at,
  };
}

export interface FamilyEventRow {
  id: string;
  kind: FamilyEvent['kind'];
  household_id: string | null;
  house_no: string;
  happened_on: string;
  note: string;
  amount: number | null;
  expense_id: string | null;
  created_at: string;
}

export const FAMILY_EVENT_COLUMNS = 'id, kind, household_id, house_no, happened_on, note, amount, expense_id, created_at';

export function toFamilyEvent(row: FamilyEventRow): FamilyEvent {
  return {
    id: row.id,
    kind: row.kind,
    householdId: row.household_id,
    houseNo: row.house_no,
    happenedOn: row.happened_on,
    note: row.note,
    amount: row.amount,
    expenseId: row.expense_id,
    createdAt: row.created_at,
  };
}

// ---------------------------------------------------------------------------
// The public page, as public_group() sends it (supabase/migrations/20261213000000_fit_app.sql)
// ---------------------------------------------------------------------------

export interface PublicGroupJson {
  id: string;
  name: string;
  area: string;
  code: string;
  bankBin: string | null;
  accountNo: string | null;
  accountName: string | null;
  households: { id: string; houseNo: string; canAck: boolean }[];
  notices: {
    id: string;
    title: string;
    body: string;
    meetingAt: string | null;
    needsAck: boolean;
    createdAt: string;
    editedAt: string | null;
    ackCount: number;
    householdCount: number;
  }[];
  collections: {
    id: string;
    name: string;
    kind: Collection['kind'];
    fixedAmount: number | null;
    dueOn: string | null;
    lockedAt: string | null;
    createdAt: string;
    showAmounts: boolean;
    meter: {
      templateId: string | null;
      unit: string;
      charges: MeterCharge[];
      billAmount: number | null;
      otherBills: number | null;
      readings: MeterReadingRow[];
    } | null;
    collected: number;
    contributions: { householdId: string | null; houseNo: string; amount: number | null; editCount: number }[];
  }[];
  expenses: { id: string; amount: number; note: string; spentOn: string; photoPaths: string[]; editCount: number }[];
  polls: (Omit<PublicPoll, 'counts'> & { counts: number[] | null })[];
  rosters: (Omit<PublicRoster, 'order'> & { order: { id: string; houseNo: string }[] })[];
}

function toPublicCollection(c: PublicGroupJson['collections'][number]): PublicCollection {
  // One line per house, in street order. A house that paid in parts shows its total.
  const totals = new Map<string, { houseNo: string; amount: number | null; edited: boolean }>();
  for (const p of c.contributions) {
    const key = p.householdId ?? `left:${p.houseNo}`;
    const current = totals.get(key);
    totals.set(key, {
      houseNo: p.houseNo,
      amount: p.amount === null ? null : (current?.amount ?? 0) + p.amount,
      edited: (current?.edited ?? false) || p.editCount > 0,
    });
  }
  const order = contributedHouseNumbers(c.contributions.map((p) => ({ ...p, amount: p.amount ?? 0 })));
  const contributions = order.map((houseNo) => {
    const total = [...totals.values()].find((t) => t.houseNo === houseNo);
    return { houseNo, amount: total?.amount ?? null, edited: total?.edited ?? false };
  });
  return {
    id: c.id,
    name: c.name,
    kind: c.kind,
    fixedAmount: c.fixedAmount,
    dueOn: c.dueOn,
    showAmounts: c.showAmounts,
    lockedAt: c.lockedAt,
    createdAt: c.createdAt,
    meter: c.meter
      ? {
          templateId: c.meter.templateId ?? '',
          unit: c.meter.unit,
          charges: c.meter.charges,
          billAmount: c.meter.billAmount,
          otherBills: c.meter.otherBills,
          readings: sortByHouseNumber(c.meter.readings),
        }
      : null,
    contributions,
    collected: c.collected,
  };
}

export function toPublicPage(slug: string, json: PublicGroupJson, photoUrl: (path: string) => string): PublicPage {
  const collections = json.collections.map(toPublicCollection);
  const expenses = json.expenses.map((e) => ({
    id: e.id,
    amount: e.amount,
    note: e.note,
    spentOn: e.spentOn,
    photos: e.photoPaths.map(photoUrl),
  }));
  const collected = collections.reduce((sum, c) => sum + c.collected, 0);
  const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
  return {
    group: {
      slug,
      name: json.name,
      area: json.area,
      code: json.code,
      bankBin: json.bankBin ?? '',
      accountNo: json.accountNo ?? '',
      accountName: json.accountName ?? '',
    },
    notices: json.notices.map((n) => ({ ...n, editCount: n.editedAt ? 1 : 0 })),
    collections,
    expenses,
    fund: { collected, spent, balance: collected - spent, overspent: collected - spent < 0 },
    polls: json.polls,
    rosters: json.rosters.map((r) => ({ ...r, order: sortByHouseNumber(r.order) })),
  };
}

export function publicHouses(json: PublicGroupJson) {
  return sortByHouseNumber(json.households).map(({ id, houseNo }) => ({ id, houseNo }));
}

export function publicCollection(json: PublicGroupJson, collectionId: string): PublicCollection | null {
  const c = json.collections.find((x) => x.id === collectionId);
  return c ? toPublicCollection(c) : null;
}
