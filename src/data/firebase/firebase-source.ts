import { onAuthStateChanged, signOut as firebaseSignOut, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';

import {
  meterHouseholdIds,
  pollIsOpen,
  sortByHouseNumber,
  tallyVotes,
  type EveryWeeks,
  type MeterCharge,
  type PaymentMethod,
  type Role,
} from '@/core';
import { todayIso } from '@/lib/dates';
import type { FirebaseClient } from '@/lib/firebase';

import type { DataSource } from '../source';
import type {
  AckResult,
  Collection,
  CollectionDetail,
  DeletedGroup,
  DutyRoster,
  Expense,
  FamilyEvent,
  FamilyEventKind,
  Group,
  Helper,
  HelperInvite,
  HouseholdNotice,
  HouseholdRow,
  LeadershipInvite,
  LeadershipOffer,
  MeterSetup,
  MeterTemplate,
  NoticeDetail,
  NoticeSummary,
  Payment,
  PaymentEdit,
  PollDetail,
  PollSummary,
  PublicCollection,
  PublicHouse,
  PublicPage,
  RemovedFamilyEvent,
  User,
  VoteResult,
} from '../types';
import { settleGoogleRedirect, signInWithGoogle } from './sign-in';

function fail(code: string): never {
  throw new Error(code);
}

function nameOf(user: FirebaseUser): string {
  const display = user.displayName?.trim();
  if (display) return display;
  const email = user.email?.trim();
  if (email && email.includes('@')) return email.split('@')[0]!;
  return '';
}

function toGroup(
  id: string,
  g: DocumentData,
  role: Role,
  householdCount: number,
): Group {
  return {
    id,
    slug: String(g.slug ?? ''),
    name: String(g.name ?? ''),
    area: String(g.area ?? ''),
    code: String(g.code ?? ''),
    bankBin: String(g.bankBin ?? ''),
    accountNo: String(g.accountNo ?? ''),
    accountName: String(g.accountName ?? ''),
    role,
    householdCount,
    householdNotice: (g.householdNotice as HouseholdNotice | null) ?? null,
  };
}

function toCollection(id: string, d: DocumentData): Collection {
  return {
    id,
    name: String(d.name ?? ''),
    kind: d.kind as 'fixed' | 'voluntary' | 'meter',
    fixedAmount: (d.fixedAmount as number | null) ?? null,
    dueOn: (d.dueOn as string | null) ?? null,
    showAmounts: Boolean(d.showAmounts),
    lockedAt: (d.lockedAt as string | null) ?? null,
    createdAt: String(d.createdAt ?? ''),
    meter: (d.meter as MeterSetup | null) ?? null,
  };
}

function toPayment(id: string, d: DocumentData): Payment {
  return {
    id,
    householdId: (d.householdId as string | null) ?? null,
    houseNo: String(d.houseNo ?? ''),
    amount: Number(d.amount ?? 0),
    method: (d.method as PaymentMethod) ?? 'cash',
    paidOn: String(d.paidOn ?? ''),
    edits: Array.isArray(d.edits) ? (d.edits as PaymentEdit[]) : [],
    recordedBy: String(d.recordedByName ?? ''),
    recordedAt: String(d.recordedAt ?? ''),
  };
}

/** Firebase backend adapter implementing DataSource over Firestore, Functions v2, Auth, and Storage. */
export function createFirebaseSource(client: FirebaseClient): DataSource {
  const { auth, db, functions, storage } = client;

  function groupCol(groupId: string, name: string) {
    return collection(db, 'groups', groupId, name);
  }

  async function myUid(): Promise<string> {
    await auth.authStateReady();
    const u = auth.currentUser;
    if (!u) fail('not_signed_in');
    return u.uid;
  }

  async function call<T = unknown>(
    api: 'publicApi' | 'groupApi' | 'householdApi' | 'fundApi' | 'communityApi',
    op: string,
    payload: Record<string, unknown> = {},
  ): Promise<T> {
    const fn = httpsCallable<Record<string, unknown>, T>(functions, api);
    const res = await fn({ op, ...payload });
    return res.data;
  }

  async function uploadReceipt(groupId: string, prefix: string, clientId: string, dataUrl: string) {
    if (/^https?:\/\//i.test(dataUrl)) {
      return { photoUrl: dataUrl, storagePath: null as string | null };
    }
    const storagePath = `receipts/${groupId}/${prefix}_${clientId}.jpg`;
    const objRef = ref(storage, storagePath);
    await uploadString(objRef, dataUrl, 'data_url', { contentType: 'image/jpeg' });
    const photoUrl = await getDownloadURL(objRef);
    return { photoUrl, storagePath };
  }

  async function readPublicSnapshot(slug: string): Promise<{ page: PublicPage; houses: PublicHouse[] }> {
    const clean = slug?.trim().toLowerCase();
    if (!clean) fail('not_found');
    const snap = await getDoc(doc(db, 'publicPages', clean));
    if (!snap.exists()) fail('not_found');
    const data = snap.data();
    return {
      page: data.page as PublicPage,
      houses: Array.isArray(data.houses) ? (data.houses as PublicHouse[]) : [],
    };
  }

  const source: DataSource = {
    kind: 'server',

    async currentUser(): Promise<User | null> {
      await settleGoogleRedirect(auth);
      await auth.authStateReady();
      const u = auth.currentUser;
      return u ? { id: u.uid, name: nameOf(u) } : null;
    },
    async signIn(): Promise<User> {
      await signInWithGoogle(auth);
      const u = await source.currentUser();
      if (!u) fail('not_signed_in');
      return u;
    },
    async signOut(): Promise<void> {
      await firebaseSignOut(auth);
    },
    subscribeAuth(onChange) {
      return onAuthStateChanged(auth, () => onChange());
    },

    async listMyGroups() {
      const uid = await myUid();
      const q = query(
        collection(db, 'groups'),
        where('memberIds', 'array-contains', uid),
        where('deletedAt', '==', null),
        orderBy('createdAt'),
      );
      const snap = await getDocs(q);
      return Promise.all(
        snap.docs.map(async (gDoc) => {
          const [mSnap, hSnap] = await Promise.all([
            getDoc(doc(db, 'groups', gDoc.id, 'members', uid)),
            getDocs(groupCol(gDoc.id, 'households')),
          ]);
          const role = (mSnap.data()?.role as Role | undefined) ?? 'helper';
          return toGroup(gDoc.id, gDoc.data(), role, hSnap.size);
        }),
      );
    },

    async getGroup(groupId) {
      const uid = await myUid();
      try {
        const [gSnap, mSnap, hSnap] = await Promise.all([
          getDoc(doc(db, 'groups', groupId)),
          getDoc(doc(db, 'groups', groupId, 'members', uid)),
          getDocs(groupCol(groupId, 'households')),
        ]);
        if (!gSnap.exists() || gSnap.data()?.deletedAt || !mSnap.exists()) {
          const st = await call<{ status: 'member' | 'removed' | 'not_found' }>('groupApi', 'getGroupStatus', {
            groupId,
          });
          if (st.status === 'removed') fail('removed_from_group');
          fail('not_found');
        }
        return toGroup(gSnap.id, gSnap.data(), (mSnap.data()?.role as Role) ?? 'helper', hSnap.size);
      } catch (error) {
        const msg = error instanceof Error ? error.message : '';
        if (msg === 'removed_from_group' || msg === 'not_found' || msg === 'not_signed_in') throw error;
        const st = await call<{ status: 'member' | 'removed' | 'not_found' }>('groupApi', 'getGroupStatus', {
          groupId,
        });
        if (st.status === 'removed') fail('removed_from_group');
        fail('not_found');
      }
    },

    async createGroup(input) {
      const user = await source.currentUser();
      if (!user) fail('not_signed_in');
      return call<Group>('groupApi', 'createGroup', { ...input, displayName: user.name });
    },
    async updateGroup(groupId, input) {
      await call('groupApi', 'updateGroup', { groupId, ...input });
    },
    async confirmHouseholdNotice(groupId) {
      await call('groupApi', 'confirmHouseholdNotice', { groupId });
    },
    async updateFundAccount(groupId, input) {
      await call('groupApi', 'updateFundAccount', { groupId, ...input });
    },
    async rotatePublicSlug(groupId) {
      const res = await call<{ slug: string }>('groupApi', 'rotatePublicSlug', { groupId });
      return res.slug;
    },
    async deleteGroup(groupId, typedName) {
      await call('groupApi', 'deleteGroup', { groupId, typedName });
    },
    async listDeletedGroups() {
      return call<DeletedGroup[]>('groupApi', 'listDeletedGroups');
    },
    async restoreGroup(groupId) {
      await call('groupApi', 'restoreGroup', { groupId });
    },
    async listHelpers(groupId) {
      const snap = await getDocs(groupCol(groupId, 'members'));
      return snap.docs
        .filter((d) => d.data().role === 'helper')
        .map((d): Helper => ({ id: d.id, name: String(d.data().displayName ?? '') }))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    },
    async createInviteLink(groupId) {
      const res = await call<{ token: string }>('groupApi', 'createInviteLink', { groupId });
      return res.token;
    },
    async getHelperInvite(token) {
      return call<HelperInvite>('publicApi', 'getInvitationPreview', { token });
    },
    async acceptHelperInvite(token, displayName) {
      const res = await call<{ groupId: string }>('groupApi', 'acceptHelperInvite', { token, displayName });
      return res.groupId;
    },
    async removeHelper(groupId, helperId) {
      await call('groupApi', 'removeHelper', { groupId, helperId });
    },
    async restoreHelper(groupId, helper) {
      await call('groupApi', 'restoreHelper', { groupId, helper });
    },

    async getLeadershipOffer(groupId) {
      return call<LeadershipOffer | null>('groupApi', 'getLeadershipOffer', { groupId });
    },
    async offerLeadership(groupId, helperId) {
      return call<LeadershipOffer>('groupApi', 'offerLeadership', { groupId, helperId });
    },
    async cancelLeadershipOffer(groupId) {
      await call('groupApi', 'cancelLeadershipOffer', { groupId });
    },
    async getLeadershipInvite(token) {
      return call<LeadershipInvite>('publicApi', 'getLeadershipPreview', { token });
    },
    async acceptLeadership(token) {
      const res = await call<{ groupId: string }>('groupApi', 'acceptLeadership', { token });
      return res.groupId;
    },

    async listHouseholds(groupId) {
      const snap = await getDocs(groupCol(groupId, 'households'));
      const rows: HouseholdRow[] = snap.docs.map((d) => {
        const h = d.data();
        return {
          id: d.id,
          houseNo: String(h.houseNo ?? ''),
          name: String(h.name ?? ''),
          phone: (h.phone as string | null) ?? null,
          proxyPhone: (h.proxyPhone as string | null) ?? null,
          note: String(h.note ?? ''),
        };
      });
      return sortByHouseNumber(rows);
    },
    async saveHousehold(groupId, householdId, input) {
      return call<HouseholdRow>('householdApi', 'saveHousehold', { groupId, householdId, input });
    },
    async deleteHousehold(groupId, householdId) {
      await call('householdApi', 'deleteHousehold', { groupId, householdId });
    },
    async restoreHousehold(groupId, household) {
      await call('householdApi', 'restoreHousehold', { groupId, household });
    },
    async importHouseholds(groupId, items) {
      const res = await call<{ added: number }>('householdApi', 'importHouseholds', { groupId, items });
      return res.added;
    },

    async listCollections(groupId) {
      const [colSnap, paySnap, exSnap, houseSnap] = await Promise.all([
        getDocs(groupCol(groupId, 'collections')),
        getDocs(groupCol(groupId, 'payments')),
        getDocs(groupCol(groupId, 'exemptions')),
        getDocs(groupCol(groupId, 'households')),
      ]);
      const houses = new Set(houseSnap.docs.map((d) => d.id));
      const payments = paySnap.docs.map((d) => ({
        collectionId: String(d.data().collectionId ?? ''),
        householdId: (d.data().householdId as string | null) ?? null,
        amount: Number(d.data().amount ?? 0),
      }));
      const exemptions = exSnap.docs.map((d) => ({
        collectionId: String(d.data().collectionId ?? ''),
        householdId: String(d.data().householdId ?? ''),
      }));

      return colSnap.docs
        .map((d) => toCollection(d.id, d.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((c) => {
          const own = payments.filter((p) => p.collectionId === c.id);
          const target = c.meter ? meterHouseholdIds(c.meter, houses) : houses;
          const paidSet = new Set(own.map((p) => p.householdId).filter((id): id is string => !!id && target.has(id)));
          const exemptSet = new Set(
            exemptions
              .filter((e) => e.collectionId === c.id && target.has(e.householdId) && !paidSet.has(e.householdId))
              .map((e) => e.householdId),
          );
          return {
            ...c,
            paidCount: paidSet.size,
            exemptCount: exemptSet.size,
            householdCount: target.size,
            collected: own.reduce((sum, p) => sum + p.amount, 0),
          };
        });
    },

    async getCollection(groupId, collectionId): Promise<CollectionDetail> {
      const [colSnap, paySnap, exSnap] = await Promise.all([
        getDoc(doc(db, 'groups', groupId, 'collections', collectionId)),
        getDocs(query(groupCol(groupId, 'payments'), where('collectionId', '==', collectionId))),
        getDocs(query(groupCol(groupId, 'exemptions'), where('collectionId', '==', collectionId))),
      ]);
      if (!colSnap.exists()) fail('not_found');
      const payments = paySnap.docs
        .map((d) => toPayment(d.id, d.data()))
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
      return {
        collection: toCollection(colSnap.id, colSnap.data()),
        payments,
        exemptIds: exSnap.docs.map((d) => String(d.data().householdId ?? '')),
      };
    },

    async createCollection(groupId, input) {
      const res = await call<{ id: string }>('fundApi', 'createCollection', { groupId, input });
      return res.id;
    },
    async deleteCollection(groupId, collectionId) {
      await call('fundApi', 'deleteCollection', { groupId, collectionId });
    },
    async setCollectionLocked(groupId, collectionId, locked) {
      await call('fundApi', 'setCollectionLocked', { groupId, collectionId, locked });
    },

    async listMeterTemplates(groupId) {
      const snap = await getDocs(groupCol(groupId, 'meterTemplates'));
      return snap.docs
        .map((d): MeterTemplate => {
          const v = d.data();
          return {
            id: d.id,
            name: String(v.name ?? ''),
            unit: String(v.unit ?? ''),
            charges: Array.isArray(v.charges) ? (v.charges as MeterCharge[]) : [],
            initialReadings: (v.initialReadings as Record<string, number> | undefined) ?? {},
            createdAt: String(v.createdAt ?? ''),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    },
    async saveMeterTemplate(groupId, templateId, input) {
      const res = await call<{ id: string }>('fundApi', 'saveMeterTemplate', { groupId, templateId, input });
      return res.id;
    },
    async createMeterMonth(groupId, templateId, name) {
      const res = await call<{ id: string }>('fundApi', 'createMeterMonth', { groupId, templateId, name });
      return res.id;
    },
    async saveMeterReadings(groupId, collectionId, input) {
      await call('fundApi', 'saveMeterReadings', { groupId, collectionId, input });
    },
    async addCollectionBillPhoto(groupId, collectionId, dataUrl, clientId) {
      const { photoUrl, storagePath } = await uploadReceipt(groupId, `bill_${collectionId}`, clientId, dataUrl);
      await call('fundApi', 'addCollectionBillPhoto', { groupId, collectionId, photoUrl, storagePath, clientId });
    },
    async removeCollectionBillPhoto(groupId, collectionId, photoUrl) {
      await call('fundApi', 'removeCollectionBillPhoto', { groupId, collectionId, photoUrl });
    },
    async recordPayment(groupId, collectionId, householdId, input, clientId) {
      const res = await call<{ id: string }>('fundApi', 'recordPayment', {
        groupId,
        collectionId,
        householdId,
        input,
        clientId,
      });
      return res.id;
    },
    async editPayment(groupId, collectionId, paymentId, input) {
      await call('fundApi', 'editPayment', { groupId, collectionId, paymentId, input });
    },
    async removePayment(groupId, collectionId, paymentId) {
      await call('fundApi', 'removePayment', { groupId, collectionId, paymentId });
    },
    async setExempt(groupId, collectionId, householdId, exempt) {
      await call('fundApi', 'setExempt', { groupId, collectionId, householdId, exempt });
    },

    async listExpenses(groupId) {
      const snap = await getDocs(groupCol(groupId, 'expenses'));
      return snap.docs
        .map((d): Expense => {
          const e = d.data();
          return {
            id: d.id,
            amount: Number(e.amount ?? 0),
            note: String(e.note ?? ''),
            spentOn: String(e.spentOn ?? ''),
            photos: Array.isArray(e.photos) ? (e.photos as string[]) : [],
          };
        })
        .sort((a, b) => b.spentOn.localeCompare(a.spentOn));
    },
    async createExpense(groupId, input) {
      const res = await call<{ id: string }>('fundApi', 'createExpense', { groupId, input });
      return res.id;
    },
    async editExpense(groupId, expenseId, input) {
      await call('fundApi', 'editExpense', { groupId, expenseId, input });
    },
    async addExpensePhoto(groupId, expenseId, dataUrl, clientId) {
      const { photoUrl, storagePath } = await uploadReceipt(groupId, `exp_${expenseId}`, clientId, dataUrl);
      await call('fundApi', 'addExpensePhoto', { groupId, expenseId, photoUrl, storagePath, clientId });
    },
    async deleteExpense(groupId, expenseId) {
      await call('fundApi', 'deleteExpense', { groupId, expenseId });
    },
    async restoreExpense(groupId, expense) {
      await call('fundApi', 'restoreExpense', { groupId, expense });
    },

    async listNotices(groupId) {
      const [nSnap, aSnap, hSnap] = await Promise.all([
        getDocs(groupCol(groupId, 'notices')),
        getDocs(groupCol(groupId, 'acks')),
        getDocs(groupCol(groupId, 'households')),
      ]);
      const ackCounts = new Map<string, number>();
      for (const a of aSnap.docs) {
        const nid = String(a.data().noticeId ?? '');
        ackCounts.set(nid, (ackCounts.get(nid) ?? 0) + 1);
      }
      return nSnap.docs
        .map((d): NoticeSummary => {
          const n = d.data();
          return {
            id: d.id,
            title: String(n.title ?? ''),
            body: String(n.body ?? ''),
            meetingAt: (n.meetingAt as string | null) ?? null,
            needsAck: Boolean(n.needsAck),
            createdAt: String(n.createdAt ?? ''),
            editCount: Number(n.editCount ?? 0),
            editedAt: (n.editedAt as string | null) ?? null,
            ackCount: ackCounts.get(d.id) ?? 0,
            householdCount: hSnap.size,
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getNotice(groupId, noticeId): Promise<NoticeDetail> {
      const [nSnap, aSnap] = await Promise.all([
        getDoc(doc(db, 'groups', groupId, 'notices', noticeId)),
        getDocs(query(groupCol(groupId, 'acks'), where('noticeId', '==', noticeId))),
      ]);
      if (!nSnap.exists()) fail('not_found');
      const n = nSnap.data();
      return {
        notice: {
          id: nSnap.id,
          title: String(n.title ?? ''),
          body: String(n.body ?? ''),
          meetingAt: (n.meetingAt as string | null) ?? null,
          needsAck: Boolean(n.needsAck),
          createdAt: String(n.createdAt ?? ''),
          editCount: Number(n.editCount ?? 0),
          editedAt: (n.editedAt as string | null) ?? null,
        },
        acks: aSnap.docs.map((d) => ({
          householdId: String(d.data().householdId ?? ''),
          at: String(d.data().at ?? ''),
          inPerson: Boolean(d.data().inPerson),
        })),
      };
    },
    async createNotice(groupId, input) {
      const res = await call<{ id: string }>('communityApi', 'createNotice', { groupId, input });
      return res.id;
    },
    async updateNotice(groupId, noticeId, input) {
      await call('communityApi', 'updateNotice', { groupId, noticeId, input });
    },
    async deleteNotice(groupId, noticeId) {
      await call('communityApi', 'deleteNotice', { groupId, noticeId });
    },
    async setToldInPerson(groupId, noticeId, householdId, told) {
      await call('communityApi', 'setToldInPerson', { groupId, noticeId, householdId, told });
    },

    async getPublicPage(slug) {
      return (await readPublicSnapshot(slug)).page;
    },
    async listPublicHouses(slug) {
      return (await readPublicSnapshot(slug)).houses;
    },
    async getPublicCollection(slug, collectionId): Promise<PublicCollection> {
      const { page } = await readPublicSnapshot(slug);
      return page.collections.find((c) => c.id === collectionId) ?? fail('not_found');
    },
    async ackNotice(slug, noticeId, householdId, lastFour, consent) {
      return call<AckResult>('publicApi', 'ackNotice', { slug, noticeId, householdId, lastFour, consent });
    },

    async registerPushToken(target) {
      if (target.scope === 'public') {
        await call('publicApi', 'registerPublicPushToken', { slug: target.slug, token: target.token });
      } else {
        await call('groupApi', 'registerMemberPushToken', { groupId: target.groupId, token: target.token });
      }
    },
    async unregisterPushToken(target) {
      if (target.scope === 'public') {
        await call('publicApi', 'unregisterPublicPushToken', { slug: target.slug, token: target.token });
      } else {
        await call('groupApi', 'unregisterMemberPushToken', { groupId: target.groupId, token: target.token });
      }
    },

    async listPolls(groupId) {
      const [pSnap, vSnap, hSnap] = await Promise.all([
        getDocs(groupCol(groupId, 'polls')),
        getDocs(groupCol(groupId, 'votes')),
        getDocs(groupCol(groupId, 'households')),
      ]);
      const today = todayIso();
      const votesByPoll = new Map<string, { option: number }[]>();
      for (const v of vSnap.docs) {
        const pid = String(v.data().pollId ?? '');
        const list = votesByPoll.get(pid) ?? [];
        list.push({ option: Number(v.data().option ?? -1) });
        votesByPoll.set(pid, list);
      }
      return pSnap.docs
        .map((d): PollSummary => {
          const p = d.data();
          const options = Array.isArray(p.options) ? (p.options as string[]) : [];
          const votes = votesByPoll.get(d.id) ?? [];
          const closesOn = (p.closesOn as string | null) ?? null;
          const closedAt = (p.closedAt as string | null) ?? null;
          return {
            id: d.id,
            question: String(p.question ?? ''),
            note: String(p.note ?? ''),
            options,
            closesOn,
            closedAt,
            showResults: Boolean(p.showResults),
            createdAt: String(p.createdAt ?? ''),
            open: pollIsOpen({ closesOn, closedAt }, today),
            counts: tallyVotes(options.length, votes),
            voteCount: votes.length,
            householdCount: hSnap.size,
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getPoll(groupId, pollId): Promise<PollDetail> {
      const [pSnap, vSnap, hSnap] = await Promise.all([
        getDoc(doc(db, 'groups', groupId, 'polls', pollId)),
        getDocs(query(groupCol(groupId, 'votes'), where('pollId', '==', pollId))),
        getDocs(groupCol(groupId, 'households')),
      ]);
      if (!pSnap.exists()) fail('not_found');
      const p = pSnap.data();
      const options = Array.isArray(p.options) ? (p.options as string[]) : [];
      const votes = vSnap.docs.map((d) => {
        const v = d.data();
        return {
          householdId: (v.householdId as string | null) ?? null,
          houseNo: String(v.houseNo ?? ''),
          option: Number(v.option ?? 0),
          at: String(v.at ?? ''),
          inPerson: Boolean(v.inPerson),
        };
      });
      const closesOn = (p.closesOn as string | null) ?? null;
      const closedAt = (p.closedAt as string | null) ?? null;
      return {
        poll: {
          id: pSnap.id,
          question: String(p.question ?? ''),
          note: String(p.note ?? ''),
          options,
          closesOn,
          closedAt,
          showResults: Boolean(p.showResults),
          createdAt: String(p.createdAt ?? ''),
          open: pollIsOpen({ closesOn, closedAt }, todayIso()),
          counts: tallyVotes(options.length, votes),
          voteCount: votes.length,
          householdCount: hSnap.size,
        },
        votes,
      };
    },
    async createPoll(groupId, input) {
      const res = await call<{ id: string }>('communityApi', 'createPoll', { groupId, input });
      return res.id;
    },
    async setPollClosed(groupId, pollId, closed) {
      await call('communityApi', 'setPollClosed', { groupId, pollId, closed });
    },
    async recordVoteInPerson(groupId, pollId, householdId, option) {
      await call('communityApi', 'recordVoteInPerson', { groupId, pollId, householdId, option });
    },
    async deletePoll(groupId, pollId) {
      await call('communityApi', 'deletePoll', { groupId, pollId });
    },
    async votePoll(slug, pollId, householdId, option, lastFour, consent) {
      return call<VoteResult>('publicApi', 'votePoll', { slug, pollId, householdId, option, lastFour, consent });
    },

    async listRosters(groupId) {
      const snap = await getDocs(groupCol(groupId, 'rosters'));
      return snap.docs
        .map((d): DutyRoster => {
          const r = d.data();
          return {
            id: d.id,
            name: String(r.name ?? ''),
            startOn: String(r.startOn ?? ''),
            everyWeeks: (r.everyWeeks as EveryWeeks) ?? 1,
            housesPerTurn: Number(r.housesPerTurn ?? 1),
            skipIds: Array.isArray(r.skipIds) ? (r.skipIds as string[]) : [],
            changes: Array.isArray(r.changes) ? r.changes : [],
            done: Array.isArray(r.done) ? r.done : [],
            createdAt: String(r.createdAt ?? ''),
          };
        })
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async saveRoster(groupId, rosterId, input) {
      const res = await call<{ id: string }>('communityApi', 'saveRoster', { groupId, rosterId, input });
      return res.id;
    },
    async changeDutyTurn(groupId, rosterId, on, householdIds) {
      await call('communityApi', 'changeDutyTurn', { groupId, rosterId, on, householdIds });
    },
    async setDutyDone(groupId, rosterId, on, householdIds) {
      await call('communityApi', 'setDutyDone', { groupId, rosterId, on, householdIds });
    },
    async deleteRoster(groupId, rosterId) {
      await call('communityApi', 'deleteRoster', { groupId, rosterId });
    },
    async restoreRoster(groupId, roster) {
      await call('communityApi', 'restoreRoster', { groupId, roster });
    },

    async listFamilyEvents(groupId) {
      const snap = await getDocs(groupCol(groupId, 'familyEvents'));
      return snap.docs
        .map((d): FamilyEvent => {
          const f = d.data();
          return {
            id: d.id,
            kind: (f.kind as FamilyEventKind) ?? 'mourning',
            householdId: (f.householdId as string | null) ?? null,
            houseNo: String(f.houseNo ?? ''),
            happenedOn: String(f.happenedOn ?? ''),
            note: String(f.note ?? ''),
            amount: (f.amount as number | null) ?? null,
            expenseId: (f.expenseId as string | null) ?? null,
            createdAt: String(f.createdAt ?? ''),
          };
        })
        .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn) || b.createdAt.localeCompare(a.createdAt));
    },
    async createFamilyEvent(groupId, input, expenseNote) {
      const res = await call<{ id: string }>('communityApi', 'createFamilyEvent', { groupId, input, expenseNote });
      return res.id;
    },
    async deleteFamilyEvent(groupId, eventId) {
      return call<RemovedFamilyEvent>('communityApi', 'deleteFamilyEvent', { groupId, eventId });
    },
    async restoreFamilyEvent(groupId, removed) {
      await call('communityApi', 'restoreFamilyEvent', { groupId, removed });
    },
  };

  return source;
}
