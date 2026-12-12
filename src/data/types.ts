import type { MergeChoice, PaymentMethod, Role } from '@/core';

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
  kind: 'fixed' | 'voluntary';
  fixedAmount: number | null;
  dueOn: string | null;
  showAmounts: boolean;
  lockedAt: string | null;
  createdAt: string;
}

export interface CollectionSummary extends Collection {
  paidCount: number;
  exemptCount: number;
  householdCount: number;
  collected: number;
}

export interface Payment {
  id: string;
  householdId: string | null;
  houseNo: string;
  amount: number;
  method: PaymentMethod;
  paidOn: string;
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
}

export interface NoticeDetail {
  notice: Notice;
  acks: Ack[];
}

export interface Helper {
  id: string;
  name: string;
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
  contributions: { houseNo: string; amount: number | null }[];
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
