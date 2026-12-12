import type {
  CollectionInput,
  ExpenseInput,
  FundAccountInput,
  GroupInput,
  HouseholdInput,
  NoticeInput,
  PaymentInput,
} from '@/core';

import type {
  AckResult,
  CollectionDetail,
  CollectionSummary,
  Expense,
  Group,
  Helper,
  HouseholdRow,
  ImportItem,
  NoticeDetail,
  NoticeSummary,
  PublicCollection,
  PublicHouse,
  PublicPage,
  User,
} from './types';

/**
 * Everything the screens can read or change. Screens never talk to storage directly:
 * they use src/features/* hooks, which call the one active source from src/data/index.ts.
 */
export interface DataSource {
  readonly kind: 'demo' | 'server';

  // Sign-in
  currentUser(): Promise<User | null>;
  signIn(): Promise<User>;
  signOut(): Promise<void>;

  // Groups
  listMyGroups(): Promise<Group[]>;
  getGroup(groupId: string): Promise<Group>;
  createGroup(input: GroupInput & FundAccountInput): Promise<Group>;
  updateGroup(groupId: string, input: GroupInput): Promise<void>;
  updateFundAccount(groupId: string, input: FundAccountInput): Promise<void>;
  deleteGroup(groupId: string, typedName: string): Promise<void>;
  listHelpers(groupId: string): Promise<Helper[]>;
  createInviteLink(groupId: string): Promise<string>;
  removeHelper(groupId: string, helperId: string): Promise<void>;
  restoreHelper(groupId: string, helper: Helper): Promise<void>;

  // Households
  listHouseholds(groupId: string): Promise<HouseholdRow[]>;
  saveHousehold(groupId: string, householdId: string | null, input: HouseholdInput): Promise<HouseholdRow>;
  deleteHousehold(groupId: string, householdId: string): Promise<void>;
  restoreHousehold(groupId: string, household: HouseholdRow): Promise<void>;
  importHouseholds(groupId: string, items: ImportItem[]): Promise<number>;

  // Fund
  listCollections(groupId: string): Promise<CollectionSummary[]>;
  getCollection(groupId: string, collectionId: string): Promise<CollectionDetail>;
  createCollection(groupId: string, input: CollectionInput): Promise<string>;
  setCollectionLocked(groupId: string, collectionId: string, locked: boolean): Promise<void>;
  recordPayment(groupId: string, collectionId: string, householdId: string, input: PaymentInput): Promise<string>;
  removePayment(groupId: string, collectionId: string, paymentId: string): Promise<void>;
  setExempt(groupId: string, collectionId: string, householdId: string, exempt: boolean): Promise<void>;
  listExpenses(groupId: string): Promise<Expense[]>;
  createExpense(groupId: string, input: ExpenseInput): Promise<string>;
  deleteExpense(groupId: string, expenseId: string): Promise<void>;
  restoreExpense(groupId: string, expense: Expense): Promise<void>;

  // Notices
  listNotices(groupId: string): Promise<NoticeSummary[]>;
  getNotice(groupId: string, noticeId: string): Promise<NoticeDetail>;
  createNotice(groupId: string, input: NoticeInput): Promise<string>;
  setToldInPerson(groupId: string, noticeId: string, householdId: string, told: boolean): Promise<void>;

  // Public page (no sign-in)
  getPublicPage(slug: string): Promise<PublicPage>;
  listPublicHouses(slug: string): Promise<PublicHouse[]>;
  getPublicCollection(slug: string, collectionId: string): Promise<PublicCollection>;
  ackNotice(slug: string, noticeId: string, householdId: string, lastFour: string, consent: boolean): Promise<AckResult>;
}
