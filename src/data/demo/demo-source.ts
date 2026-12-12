import {
  LIMITS,
  ackLockedUntil,
  can,
  collectionSchema,
  contributedHouseNumbers,
  expenseSchema,
  fundAccountSchema,
  groupSchema,
  householdSchema,
  houseNumberKey,
  matchesLastFour,
  nextFreeHouseNo,
  noticeSchema,
  paymentSchema,
  sortByHouseNumber,
  summarizeFund,
  type Action,
} from '@/core';
import { inviteUrl } from '@/lib/links';
import { logger } from '@/lib/logger';
import { storage } from '@/lib/storage';

import type { DataSource } from '../source';
import type { Group, NoticeSummary, PublicCollection, PublicPage } from '../types';

import { DEMO_VERSION, createSeed, type DemoGroup, type DemoState } from './seed';

const STORAGE_KEY = 'tt.demo';
/** A short wait so loading states show the way they will with a real connection. */
const DELAY_MS = 250;

function fail(code: string): never {
  throw new Error(code);
}

/** Sample data kept on this phone or browser. Same contract as the real server. */
export function createDemoSource(): DataSource {
  let state: DemoState | null = null;

  async function load(): Promise<DemoState> {
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
    if (state) return state;
    try {
      const saved = await storage.get<DemoState>(STORAGE_KEY);
      state = saved && saved.version === DEMO_VERSION ? saved : createSeed();
    } catch (error) {
      // Some browsers block storage inside embedded pages; the sample then lives in memory only.
      logger.warn('demo.load_failed', { error });
      state = createSeed();
    }
    return state;
  }

  async function save(): Promise<void> {
    try {
      await storage.set(STORAGE_KEY, state);
    } catch (error) {
      logger.warn('demo.save_failed', { error });
    }
  }

  function newId(s: DemoState, prefix: string): string {
    s.nextId += 1;
    return `${prefix}${s.nextId}`;
  }

  function group(s: DemoState, groupId: string): DemoGroup {
    return s.groups.find((g) => g.id === groupId && !g.deleted) ?? fail('not_found');
  }

  function bySlug(s: DemoState, slug: string): DemoGroup {
    return s.groups.find((g) => g.slug === slug && !g.deleted) ?? fail('not_found');
  }

  function allow(g: DemoGroup, action: Action) {
    if (!can(g.role, action)) fail('leader_only');
  }

  function collection(g: DemoGroup, collectionId: string) {
    return g.collections.find((c) => c.id === collectionId) ?? fail('not_found');
  }

  function notice(g: DemoGroup, noticeId: string) {
    return g.notices.find((n) => n.id === noticeId) ?? fail('not_found');
  }

  function toGroup(g: DemoGroup): Group {
    const { id, slug, name, area, code, bankBin, accountNo, accountName, role } = g;
    return { id, slug, name, area, code, bankBin, accountNo, accountName, role, householdCount: g.households.length };
  }

  function noticeSummaries(g: DemoGroup): NoticeSummary[] {
    return [...g.notices]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ acks, ...n }) => ({ ...n, ackCount: acks.length, householdCount: g.households.length }));
  }

  function publicCollection(g: DemoGroup, c: DemoGroup['collections'][number]): PublicCollection {
    const { payments, exemptIds: _exempt, ...rest } = c;
    const totals = new Map<string, { houseNo: string; amount: number }>();
    for (const p of payments) {
      const key = p.householdId ?? `left:${p.houseNo}`;
      const current = totals.get(key);
      totals.set(key, { houseNo: p.houseNo, amount: (current?.amount ?? 0) + p.amount });
    }
    const order = contributedHouseNumbers(payments);
    const contributions = order.map((houseNo) => {
      const total = [...totals.values()].find((t) => t.houseNo === houseNo);
      return { houseNo, amount: c.showAmounts ? (total?.amount ?? null) : null };
    });
    return { ...rest, contributions, collected: payments.reduce((sum, p) => sum + p.amount, 0) };
  }

  const source: DataSource = {
    kind: 'demo',

    async currentUser() {
      const s = await load();
      return s.signedIn ? { id: 'u1', name: 'Tổ trưởng' } : null;
    },
    async signIn() {
      const s = await load();
      s.signedIn = true;
      await save();
      return { id: 'u1', name: 'Tổ trưởng' };
    },
    async signOut() {
      const s = await load();
      s.signedIn = false;
      await save();
    },

    async listMyGroups() {
      const s = await load();
      return s.groups.filter((g) => !g.deleted).map(toGroup);
    },
    async getGroup(groupId) {
      return toGroup(group(await load(), groupId));
    },
    async createGroup(input) {
      const s = await load();
      if (s.groups.filter((g) => !g.deleted).length >= LIMITS.groupsPerUser) fail('limit_groups');
      const info = groupSchema.parse(input);
      const account = fundAccountSchema.parse(input);
      const id = newId(s, 'g');
      const created: DemoGroup = {
        id,
        slug: `${info.code.toLowerCase()}-${s.nextId}`,
        ...info,
        ...account,
        role: 'leader',
        deleted: false,
        households: [],
        collections: [],
        expenses: [],
        notices: [],
        helpers: [],
      };
      s.groups.push(created);
      await save();
      return toGroup(created);
    },
    async updateGroup(groupId, input) {
      const g = group(await load(), groupId);
      allow(g, 'group.edit');
      Object.assign(g, groupSchema.parse(input));
      await save();
    },
    async updateFundAccount(groupId, input) {
      const g = group(await load(), groupId);
      allow(g, 'group.edit');
      Object.assign(g, fundAccountSchema.parse(input));
      await save();
    },
    async deleteGroup(groupId, typedName) {
      const g = group(await load(), groupId);
      allow(g, 'group.delete');
      if (typedName.trim() !== g.name) fail('confirm_name_mismatch');
      g.deleted = true;
      await save();
    },
    async listHelpers(groupId) {
      return [...group(await load(), groupId).helpers];
    },
    async createInviteLink(groupId) {
      const g = group(await load(), groupId);
      allow(g, 'helper.invite');
      if (g.helpers.length >= LIMITS.helpersPerGroup) fail('limit_helpers');
      return inviteUrl(`${g.slug}-${Date.now().toString(36)}`);
    },
    async removeHelper(groupId, helperId) {
      const g = group(await load(), groupId);
      allow(g, 'helper.remove');
      g.helpers = g.helpers.filter((h) => h.id !== helperId);
      await save();
    },
    async restoreHelper(groupId, helper) {
      const g = group(await load(), groupId);
      if (!g.helpers.some((h) => h.id === helper.id)) g.helpers.push(helper);
      await save();
    },

    async listHouseholds(groupId) {
      return sortByHouseNumber(group(await load(), groupId).households);
    },
    async saveHousehold(groupId, householdId, input) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, householdId ? 'household.update' : 'household.create');
      const value = householdSchema.parse(input);
      const key = houseNumberKey(value.houseNo);
      if (g.households.some((h) => h.id !== householdId && houseNumberKey(h.houseNo) === key)) {
        fail('households_house_no');
      }
      if (householdId) {
        const existing = g.households.find((h) => h.id === householdId) ?? fail('not_found');
        Object.assign(existing, value);
        await save();
        return { ...existing };
      }
      if (g.households.length >= LIMITS.householdsPerGroup) fail('limit_households');
      const created = { id: newId(s, 'h'), ...value };
      g.households.push(created);
      await save();
      return created;
    },
    async deleteHousehold(groupId, householdId) {
      const g = group(await load(), groupId);
      allow(g, 'household.delete');
      g.households = g.households.filter((h) => h.id !== householdId);
      // Payments stay in the fund history with the house number; the household id is cleared.
      for (const c of g.collections) {
        for (const p of c.payments) if (p.householdId === householdId) p.householdId = null;
        c.exemptIds = c.exemptIds.filter((id) => id !== householdId);
      }
      await save();
    },
    async restoreHousehold(groupId, household) {
      const g = group(await load(), groupId);
      if (!g.households.some((h) => h.id === household.id)) g.households.push(household);
      for (const c of g.collections) {
        for (const p of c.payments) if (p.householdId === null && p.houseNo === household.houseNo) p.householdId = household.id;
      }
      await save();
    },
    async importHouseholds(groupId, items) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'household.create');
      let added = 0;
      for (const item of items) {
        const existing = g.households.find((h) => houseNumberKey(h.houseNo) === houseNumberKey(item.houseNo));
        if (existing && item.choice === 'keepOld') continue;
        if (existing && item.choice === 'takeNew') {
          Object.assign(existing, { name: item.name, phone: item.phone, proxyPhone: item.proxyPhone });
          continue;
        }
        if (g.households.length >= LIMITS.householdsPerGroup) fail('limit_households');
        const houseNo = existing
          ? nextFreeHouseNo(item.houseNo, g.households.map((h) => h.houseNo))
          : item.houseNo;
        g.households.push({ id: newId(s, 'h'), houseNo, name: item.name, phone: item.phone, proxyPhone: item.proxyPhone, note: '' });
        added += 1;
      }
      await save();
      return added;
    },

    async listCollections(groupId) {
      const g = group(await load(), groupId);
      const ids = new Set(g.households.map((h) => h.id));
      return [...g.collections]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(({ payments, exemptIds, ...c }) => ({
          ...c,
          paidCount: new Set(payments.map((p) => p.householdId).filter((id) => id && ids.has(id))).size,
          exemptCount: exemptIds.length,
          householdCount: g.households.length,
          collected: payments.reduce((sum, p) => sum + p.amount, 0),
        }));
    },
    async getCollection(groupId, collectionId) {
      const { payments, exemptIds, ...c } = collection(group(await load(), groupId), collectionId);
      return { collection: c, payments: [...payments], exemptIds: [...exemptIds] };
    },
    async createCollection(groupId, input) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'collection.create');
      const value = collectionSchema.parse(input);
      const id = newId(s, 'c');
      g.collections.push({
        id,
        ...value,
        fixedAmount: value.kind === 'fixed' ? value.fixedAmount : null,
        lockedAt: null,
        createdAt: new Date().toISOString(),
        payments: [],
        exemptIds: [],
      });
      await save();
      return id;
    },
    async setCollectionLocked(groupId, collectionId, locked) {
      const g = group(await load(), groupId);
      allow(g, locked ? 'collection.lock' : 'collection.unlock');
      collection(g, collectionId).lockedAt = locked ? new Date().toISOString() : null;
      await save();
    },
    async recordPayment(groupId, collectionId, householdId, input) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'payment.record');
      const c = collection(g, collectionId);
      if (c.lockedAt) fail('collection_locked');
      if (c.payments.some((p) => p.householdId === householdId)) fail('payments_one_per_household');
      const value = paymentSchema.parse(input);
      const household = g.households.find((h) => h.id === householdId) ?? fail('not_found');
      const id = newId(s, 'p');
      c.payments.push({ id, householdId, houseNo: household.houseNo, ...value });
      c.exemptIds = c.exemptIds.filter((x) => x !== householdId);
      await save();
      return id;
    },
    async removePayment(groupId, collectionId, paymentId) {
      const g = group(await load(), groupId);
      allow(g, 'payment.record');
      const c = collection(g, collectionId);
      if (c.lockedAt) fail('collection_locked');
      c.payments = c.payments.filter((p) => p.id !== paymentId);
      await save();
    },
    async setExempt(groupId, collectionId, householdId, exempt) {
      const g = group(await load(), groupId);
      allow(g, 'payment.record');
      const c = collection(g, collectionId);
      if (c.lockedAt) fail('collection_locked');
      c.exemptIds = c.exemptIds.filter((id) => id !== householdId);
      if (exempt) c.exemptIds.push(householdId);
      await save();
    },
    async listExpenses(groupId) {
      return [...group(await load(), groupId).expenses].sort((a, b) => b.spentOn.localeCompare(a.spentOn));
    },
    async createExpense(groupId, input) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'expense.record');
      const id = newId(s, 'e');
      g.expenses.push({ id, ...expenseSchema.parse(input) });
      await save();
      return id;
    },
    async deleteExpense(groupId, expenseId) {
      const g = group(await load(), groupId);
      allow(g, 'expense.delete');
      g.expenses = g.expenses.filter((e) => e.id !== expenseId);
      await save();
    },
    async restoreExpense(groupId, expense) {
      const g = group(await load(), groupId);
      if (!g.expenses.some((e) => e.id === expense.id)) g.expenses.push(expense);
      await save();
    },

    async listNotices(groupId) {
      return noticeSummaries(group(await load(), groupId));
    },
    async getNotice(groupId, noticeId) {
      const { acks, ...n } = notice(group(await load(), groupId), noticeId);
      return { notice: n, acks: [...acks] };
    },
    async createNotice(groupId, input) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'notice.create');
      const id = newId(s, 'n');
      g.notices.push({
        id,
        ...noticeSchema.parse(input),
        createdAt: new Date().toISOString(),
        editCount: 0,
        editedAt: null,
        acks: [],
      });
      await save();
      return id;
    },
    async setToldInPerson(groupId, noticeId, householdId, told) {
      const g = group(await load(), groupId);
      allow(g, 'notice.create');
      const n = notice(g, noticeId);
      n.acks = n.acks.filter((a) => a.householdId !== householdId);
      if (told) n.acks.push({ householdId, at: new Date().toISOString(), inPerson: true });
      await save();
    },

    async getPublicPage(slug) {
      const g = bySlug(await load(), slug);
      const payments = g.collections.flatMap((c) => c.payments);
      const page: PublicPage = {
        group: {
          slug: g.slug,
          name: g.name,
          area: g.area,
          code: g.code,
          bankBin: g.bankBin,
          accountNo: g.accountNo,
          accountName: g.accountName,
        },
        notices: noticeSummaries(g),
        collections: [...g.collections]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((c) => publicCollection(g, c)),
        expenses: [...g.expenses].sort((a, b) => b.spentOn.localeCompare(a.spentOn)),
        fund: summarizeFund(payments, g.expenses),
      };
      return page;
    },
    async listPublicHouses(slug) {
      return sortByHouseNumber(bySlug(await load(), slug).households).map(({ id, houseNo }) => ({ id, houseNo }));
    },
    async getPublicCollection(slug, collectionId) {
      const g = bySlug(await load(), slug);
      return publicCollection(g, collection(g, collectionId));
    },
    async ackNotice(slug, noticeId, householdId, lastFour, consent) {
      const s = await load();
      const g = bySlug(s, slug);
      const n = notice(g, noticeId);
      const household = g.households.find((h) => h.id === householdId) ?? fail('not_found');
      const now = new Date();
      const tries = (s.failedTries[householdId] ?? []).map((at) => new Date(at));
      const lockedUntil = ackLockedUntil(tries, now);
      if (lockedUntil) return { status: 'locked', until: lockedUntil.toISOString() };
      if (!household.phone && !household.proxyPhone) return { status: 'noPhone' };
      if (!matchesLastFour(lastFour, [household.phone, household.proxyPhone])) {
        s.failedTries[householdId] = [...(s.failedTries[householdId] ?? []), now.toISOString()];
        await save();
        const nowLocked = ackLockedUntil(s.failedTries[householdId].map((at) => new Date(at)), now);
        return nowLocked ? { status: 'locked', until: nowLocked.toISOString() } : { status: 'wrong' };
      }
      if (!s.consented.includes(householdId)) {
        if (!consent) return { status: 'needsConsent' };
        s.consented.push(householdId);
      }
      if (!n.acks.some((a) => a.householdId === householdId)) {
        n.acks.push({ householdId, at: now.toISOString(), inPerson: false });
      }
      delete s.failedTries[householdId];
      await save();
      return { status: 'ok', houseNo: household.houseNo };
    },
  };
  return source;
}
