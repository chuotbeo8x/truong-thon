import type {
  CollectionInput,
  ExpenseInput,
  FamilyEventInput,
  FundAccountInput,
  GroupInput,
  HouseholdInput,
  MeterReadingsInput,
  MeterTemplateInput,
  NoticeInput,
  PaymentInput,
  PollInput,
  RosterInput,
} from '@/core';

import type {
  AckResult,
  CollectionDetail,
  CollectionSummary,
  DeletedGroup,
  DutyRoster,
  Expense,
  FamilyEvent,
  Group,
  Helper,
  HelperInvite,
  HouseholdRow,
  ImportItem,
  LeadershipInvite,
  LeadershipOffer,
  MeterTemplate,
  NoticeDetail,
  NoticeSummary,
  PollDetail,
  PollSummary,
  PublicCollection,
  PublicHouse,
  PublicPage,
  PushSubscriptionTarget,
  RemovedFamilyEvent,
  User,
  VoteResult,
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
  subscribeAuth?(onChange: () => void): () => void;

  // Groups
  listMyGroups(): Promise<Group[]>;
  getGroup(groupId: string): Promise<Group>;
  createGroup(input: GroupInput & Partial<FundAccountInput>): Promise<Group>;
  updateGroup(groupId: string, input: GroupInput): Promise<void>;
  /** Leader confirms the households were told what the group keeps about them. Done once; households can be added after. */
  confirmHouseholdNotice(groupId: string): Promise<void>;
  updateFundAccount(groupId: string, input: FundAccountInput): Promise<void>;
  /** Generates a fresh random public link slug for this group and retires the old one immediately. */
  rotatePublicSlug(groupId: string): Promise<string>;
  deleteGroup(groupId: string, typedName: string): Promise<void>;
  /** Groups this leader deleted in the last 30 days, which can still be brought back. */
  listDeletedGroups(): Promise<DeletedGroup[]>;
  restoreGroup(groupId: string): Promise<void>;
  listHelpers(groupId: string): Promise<Helper[]>;
  /** Returns the token of a one-time link that stays open 7 days. */
  createInviteLink(groupId: string): Promise<string>;
  getHelperInvite(token: string): Promise<HelperInvite>;
  /** Joins as a helper under the given name. Returns the group's id. */
  acceptHelperInvite(token: string, displayName: string): Promise<string>;
  removeHelper(groupId: string, helperId: string): Promise<void>;
  restoreHelper(groupId: string, helper: Helper): Promise<void>;

  // Leader hand-over: the leader picks a helper, who must press "Nhận" before anything changes.
  getLeadershipOffer(groupId: string): Promise<LeadershipOffer | null>;
  offerLeadership(groupId: string, helperId: string): Promise<LeadershipOffer>;
  cancelLeadershipOffer(groupId: string): Promise<void>;
  getLeadershipInvite(token: string): Promise<LeadershipInvite>;
  /** Returns the group's id. */
  acceptLeadership(token: string): Promise<string>;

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
  deleteCollection(groupId: string, collectionId: string): Promise<void>;
  setCollectionLocked(groupId: string, collectionId: string, locked: boolean): Promise<void>;

  // Collections worked out from meter readings (docs/features/thu-theo-chi-so.md)
  listMeterTemplates(groupId: string): Promise<MeterTemplate[]>;
  /** Creates a template when `templateId` is null. Months already made keep their copy. Returns its id. */
  saveMeterTemplate(groupId: string, templateId: string | null, input: MeterTemplateInput): Promise<string>;
  /** A new month from a template: old readings come from the template's last month. Returns the collection's id. */
  createMeterMonth(groupId: string, templateId: string, name: string): Promise<string>;
  saveMeterReadings(groupId: string, collectionId: string, input: MeterReadingsInput): Promise<void>;
  /** Adds a photo of the total utility bill to a meter collection. Idempotent on `clientId`. */
  addCollectionBillPhoto(groupId: string, collectionId: string, dataUrl: string, clientId: string): Promise<void>;
  removeCollectionBillPhoto(groupId: string, collectionId: string, photoUrl: string): Promise<void>;
  /**
   * `clientId` is made on the phone. Sending the same one twice (after an offline retry)
   * saves the payment once and returns the same id.
   */
  recordPayment(
    groupId: string,
    collectionId: string,
    householdId: string,
    input: PaymentInput,
    clientId?: string,
  ): Promise<string>;
  /** Changes a recorded payment. A changed amount is kept in the payment's list of edits. */
  editPayment(groupId: string, collectionId: string, paymentId: string, input: PaymentInput): Promise<void>;
  removePayment(groupId: string, collectionId: string, paymentId: string): Promise<void>;
  setExempt(groupId: string, collectionId: string, householdId: string, exempt: boolean): Promise<void>;
  listExpenses(groupId: string): Promise<Expense[]>;
  /** `photos` are receipt pictures as data addresses (data:image/jpeg;base64,...). */
  createExpense(groupId: string, input: ExpenseInput): Promise<string>;
  editExpense(groupId: string, expenseId: string, input: ExpenseInput): Promise<void>;
  /** Adds one receipt photo (a data URL) to a saved expense. Sending the same clientId twice adds it once. */
  addExpensePhoto(groupId: string, expenseId: string, dataUrl: string, clientId: string): Promise<void>;
  deleteExpense(groupId: string, expenseId: string): Promise<void>;
  restoreExpense(groupId: string, expense: Expense): Promise<void>;

  // Notices
  listNotices(groupId: string): Promise<NoticeSummary[]>;
  getNotice(groupId: string, noticeId: string): Promise<NoticeDetail>;
  createNotice(groupId: string, input: NoticeInput): Promise<string>;
  updateNotice(groupId: string, noticeId: string, input: NoticeInput): Promise<void>;
  deleteNotice(groupId: string, noticeId: string): Promise<void>;
  setToldInPerson(groupId: string, noticeId: string, householdId: string, told: boolean): Promise<void>;

  // Public page (no sign-in)
  getPublicPage(slug: string): Promise<PublicPage>;
  listPublicHouses(slug: string): Promise<PublicHouse[]>;
  getPublicCollection(slug: string, collectionId: string): Promise<PublicCollection>;
  ackNotice(
    slug: string,
    noticeId: string,
    householdId: string,
    lastFour: string,
    consent: boolean,
  ): Promise<AckResult>;

  // Push notifications (FCM Web Push for residents and group members)
  registerPushToken(target: PushSubscriptionTarget): Promise<void>;
  unregisterPushToken(target: PushSubscriptionTarget): Promise<void>;

  // Việc chung (docs/features/viec-chung.md)
  listPolls(groupId: string): Promise<PollSummary[]>;
  getPoll(groupId: string, pollId: string): Promise<PollDetail>;
  createPoll(groupId: string, input: PollInput): Promise<string>;
  setPollClosed(groupId: string, pollId: string, closed: boolean): Promise<void>;
  /** A house that answered in person; `option` null takes its answer away. */
  recordVoteInPerson(groupId: string, pollId: string, householdId: string, option: number | null): Promise<void>;
  deletePoll(groupId: string, pollId: string): Promise<void>;
  /** A household answers on the public page, confirmed by the last 4 digits of its phone. Answering again replaces it. */
  votePoll(
    slug: string,
    pollId: string,
    householdId: string,
    option: number,
    lastFour: string,
    consent: boolean,
  ): Promise<VoteResult>;

  listRosters(groupId: string): Promise<DutyRoster[]>;
  /** Creates a roster when `rosterId` is null. Returns its id. */
  saveRoster(groupId: string, rosterId: string | null, input: RosterInput): Promise<string>;
  /** Puts other houses on one turn; null goes back to the plain rotation. */
  changeDutyTurn(groupId: string, rosterId: string, on: string, householdIds: string[] | null): Promise<void>;
  /** Marks a turn done with the houses that did it; null takes the mark away. */
  setDutyDone(groupId: string, rosterId: string, on: string, householdIds: string[] | null): Promise<void>;
  deleteRoster(groupId: string, rosterId: string): Promise<void>;
  restoreRoster(groupId: string, roster: DutyRoster): Promise<void>;

  listFamilyEvents(groupId: string): Promise<FamilyEvent[]>;
  /** With `fromFund`, also writes a fund expense whose note is `expenseNote`. Returns the entry's id. */
  createFamilyEvent(groupId: string, input: FamilyEventInput, expenseNote: string): Promise<string>;
  /** Also deletes the fund expense written with it. Returns both, for Undo. */
  deleteFamilyEvent(groupId: string, eventId: string): Promise<RemovedFamilyEvent>;
  restoreFamilyEvent(groupId: string, removed: RemovedFamilyEvent): Promise<void>;

  /** Sample data only: puts the sample group back the way it started. */
  resetSample?(): Promise<void>;
}
