import type { MergeChoice, MeterCharge, MeterReadingRow, PaymentMethod, Role } from '@/core';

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
  createdAt: string;
}

export interface MeterSetup {
  templateId: string;
  unit: string;
  charges: MeterCharge[];
  billAmount: number | null;
  otherBills: number | null;
  readings: MeterReadingRow[];
}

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
