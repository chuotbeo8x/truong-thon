import type { DutyTurnRecord, EveryWeeks, MergeChoice, MeterCharge, MeterReadingRow, PaymentMethod, Role } from '@/core';

/** Shapes the screens work with. Both the sample data and the real server return these. */

export interface User {
  id: string;
  name: string;
}

export interface Group {
  id: string;
  slug: string;
  name: string;
  area: string;
  code: string;
  bankBin: string;
  accountNo: string;
  accountName: string;
  role: Role;
  householdCount: number;
  /** When the leader confirmed they told the households what the group keeps. Needed before adding households. */
  householdNotice: HouseholdNotice | null;
}

export interface HouseholdNotice {
  at: string;
  byName: string;
}

/** A group the leader deleted. It can be brought back until `purgeOn`. */
export interface DeletedGroup {
  id: string;
  name: string;
  deletedAt: string;
  purgeOn: string;
}

export interface HouseholdRow {
  id: string;
  houseNo: string;
  name: string;
  phone: string | null;
  proxyPhone: string | null;
  note: string;
}

export interface Collection {
  id: string;
  name: string;
  kind: 'fixed' | 'voluntary' | 'meter';
  fixedAmount: number | null;
  dueOn: string | null;
  showAmounts: boolean;
  lockedAt: string | null;
  createdAt: string;
  /** Only for kind 'meter': what each house owes is worked out from these (src/core/meter.ts). */
  meter: MeterSetup | null;
}

/** A saved way of counting, such as "Tiền nước". Each month's collection copies it when made. */
export interface MeterTemplate {
  id: string;
  name: string;
  unit: string;
  charges: MeterCharge[];
  initialReadings: Record<string, number>;
  createdAt: string;
}

export interface MeterSetup {
  templateId: string;
  unit: string;
  charges: MeterCharge[];
  billAmount: number | null;
  otherBills: number | null;
  readings: MeterReadingRow[];
  /** Optional photos of the utility company's summary bill, at most LIMITS.photosPerExpense. */
  billPhotos?: string[];
}

export interface RecentGroup {
  slug: string;
  name: string;
  area: string;
  visitedAt: string;
}

export type PushSubscriptionTarget =
  | { scope: 'public'; slug: string; token: string }
  | { scope: 'member'; groupId: string; token: string };

export interface CollectionSummary extends Collection {
  paidCount: number;
  exemptCount: number;
  householdCount: number;
  collected: number;
}

/** One change to a payment's amount: kept so the group can see who changed what. */
export interface PaymentEdit {
  at: string;
  by: string;
  fromAmount: number;
  toAmount: number;
}

export interface Payment {
  id: string;
  householdId: string | null;
  houseNo: string;
  amount: number;
  method: PaymentMethod;
  paidOn: string;
  edits: PaymentEdit[];
  /** Who first marked the house as paid, and when. */
  recordedBy: string;
  recordedAt: string;
  /** Recorded while offline and not sent yet. Only set on the phone that recorded it. */
  pending?: boolean;
}

export interface CollectionDetail {
  collection: Collection;
  payments: Payment[];
  exemptIds: string[];
}

export interface Expense {
  id: string;
  amount: number;
  note: string;
  spentOn: string;
  /** Receipt photo addresses, at most LIMITS.photosPerExpense. */
  photos: string[];
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  meetingAt: string | null;
  needsAck: boolean;
  createdAt: string;
  editCount: number;
  editedAt: string | null;
}

export interface NoticeSummary extends Notice {
  ackCount: number;
  householdCount: number;
}

export interface Ack {
  householdId: string;
  at: string;
  inPerson: boolean;
  /** Recorded while offline and not sent yet. */
  pending?: boolean;
}

export interface NoticeDetail {
  notice: Notice;
  acks: Ack[];
}

export interface Helper {
  id: string;
  name: string;
}

/** A leader hand-over waiting for the chosen helper to press "Nhận". */
export interface LeadershipOffer {
  token: string;
  helper: Helper;
  createdAt: string;
}

/** What the person who opens a hand-over link sees. */
export interface LeadershipInvite {
  token: string;
  groupId: string;
  groupName: string;
  helperName: string;
}

/** What someone sees when they open a leader's link to join as a helper. */
export interface HelperInvite {
  token: string;
  groupName: string;
  leaderName: string;
}

export interface PublicGroup {
  slug: string;
  name: string;
  area: string;
  code: string;
  bankBin: string;
  accountNo: string;
  accountName: string;
}

export interface PublicCollection extends Collection {
  /** House numbers that have paid, in street order; amounts only when the group chose to show them. */
  contributions: { houseNo: string; amount: number | null; edited: boolean }[];
  collected: number;
}

export interface PublicPage {
  group: PublicGroup;
  notices: NoticeSummary[];
  collections: PublicCollection[];
  expenses: Expense[];
  fund: { collected: number; spent: number; balance: number; overspent: boolean };
  polls: PublicPoll[];
  rosters: PublicRoster[];
}

/** House numbers only: the public page never shows names or phone numbers. */
export interface PublicHouse {
  id: string;
  houseNo: string;
}

export type AckResult =
  | { status: 'ok'; houseNo: string }
  | { status: 'needsConsent' }
  | { status: 'wrong' }
  | { status: 'noPhone' }
  | { status: 'locked'; until: string };

export interface ImportItem {
  houseNo: string;
  name: string;
  phone: string | null;
  proxyPhone: string | null;
  /** Only for rows whose house number is already in the group. */
  choice?: MergeChoice;
}

// Việc chung (docs/features/viec-chung.md)

/** A question every house can answer once ("Lấy ý kiến"). */
export interface Poll {
  id: string;
  question: string;
  note: string;
  options: string[];
  /** Last day to answer, or null for no end date. */
  closesOn: string | null;
  /** Set when closed by hand. */
  closedAt: string | null;
  /** Households see results before the poll closes. */
  showResults: boolean;
  createdAt: string;
}

export interface PollVote {
  /** Null once the house is deleted; the vote still counts. */
  householdId: string | null;
  houseNo: string;
  option: number;
  at: string;
  /** Recorded by the leader for a house that answered in person. */
  inPerson: boolean;
}

export interface PollSummary extends Poll {
  open: boolean;
  counts: number[];
  voteCount: number;
  householdCount: number;
}

export interface PollDetail {
  poll: PollSummary;
  votes: PollVote[];
}

/** What households see: totals only, never which house chose what. `counts` is null while hidden. */
export interface PublicPoll extends Poll {
  open: boolean;
  counts: number[] | null;
  voteCount: number;
  householdCount: number;
}

export type VoteResult = AckResult | { status: 'closed' };

/** Houses take turns ("Lịch trực"). Turns are worked out on the phone by src/core/duty.ts. */
export interface DutyRoster {
  id: string;
  name: string;
  startOn: string;
  everyWeeks: EveryWeeks;
  housesPerTurn: number;
  /** Houses left out of the turns. */
  skipIds: string[];
  changes: DutyTurnRecord[];
  done: DutyTurnRecord[];
  createdAt: string;
}

/** A roster as households see it: house numbers only, already in turn order. */
export interface PublicRoster {
  id: string;
  name: string;
  startOn: string;
  everyWeeks: EveryWeeks;
  housesPerTurn: number;
  /** Houses in turn order, skipped houses left out. */
  order: PublicHouse[];
  changes: DutyTurnRecord[];
  done: DutyTurnRecord[];
}

export type FamilyEventKind = 'mourning' | 'celebration';

/** One entry in the book of funerals and celebrations ("Sổ hiếu hỉ"). Only the leader and helpers see it. */
export interface FamilyEvent {
  id: string;
  kind: FamilyEventKind;
  householdId: string | null;
  houseNo: string;
  happenedOn: string;
  note: string;
  amount: number | null;
  /** The fund expense written with it, when the gift came from the group's fund. */
  expenseId: string | null;
  createdAt: string;
}

/** What deleting an entry took away, so Undo can put both back. */
export interface RemovedFamilyEvent {
  event: FamilyEvent;
  expense: Expense | null;
}
