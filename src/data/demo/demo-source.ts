import {
  LIMITS,
  ackLockedUntil,
  can,
  collectionSchema,
  expenseSchema,
  familyEventSchema,
  fundAccountSchema,
  groupSchema,
  householdSchema,
  houseNumberKey,
  matchesLastFour,
  memberNameSchema,
  meterHouseholdIds,
  meterReadingsSchema,
  meterTemplateSchema,
  nextFreeHouseNo,
  noticeSchema,
  paymentSchema,
  pollIsOpen,
  pollResultsPublic,
  pollSchema,
  rosterSchema,
  sortByHouseNumber,
  summarizeFund,
  tallyVotes,
  type Action,
  type MeterReadingRow,
} from '@/core';
import { todayIso } from '@/lib/dates';
import { logger } from '@/lib/logger';
import { storage } from '@/lib/storage';

import type { DataSource } from '../source';
import type {
  AckResult,
  DeletedGroup,
  Group,
  HouseholdRow,
  LeadershipOffer,
  NoticeSummary,
  PollSummary,
  PublicCollection,
  PublicPage,
  PublicPoll,
  PublicRoster,
} from '../types';

import { DEMO_ME, DEMO_VERSION, createSeed, type DemoGroup, type DemoPoll, type DemoState } from './seed';

const STORAGE_KEY = 'tt.demo';
/** A short wait so loading states show the way they will with a real connection. */
const DELAY_MS = 250;
/** How long a deleted group can still be brought back. */
const KEEP_DELETED_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
/** How long a helper invite link stays open. */
const INVITE_DAYS = 7;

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
    const g = s.groups.find((x) => x.id === groupId && !x.deletedAt) ?? fail('not_found');
    if (g.removedMeAt) fail('removed_from_group');
    return g;
  }

  function bySlug(s: DemoState, slug: string): DemoGroup {
    return s.groups.find((g) => g.slug === slug && !g.deletedAt) ?? fail('not_found');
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

  function poll(g: DemoGroup, pollId: string) {
    return g.polls.find((p) => p.id === pollId) ?? fail('not_found');
  }

  function roster(g: DemoGroup, rosterId: string) {
    return g.rosters.find((r) => r.id === rosterId) ?? fail('not_found');
  }

  function pollSummary(g: DemoGroup, { votes, ...p }: DemoPoll): PollSummary {
    return {
      ...p,
      open: pollIsOpen(p, todayIso()),
      counts: tallyVotes(p.options.length, votes),
      voteCount: votes.length,
      householdCount: g.households.length,
    };
  }

  function publicPoll(g: DemoGroup, p: DemoPoll): PublicPoll {
    const { counts, ...summary } = pollSummary(g, p);
    return { ...summary, counts: pollResultsPublic(p, todayIso()) ? counts : null };
  }

  function publicRoster(g: DemoGroup, r: DemoGroup['rosters'][number]): PublicRoster {
    const { id, name, startOn, everyWeeks, housesPerTurn, changes, done } = r;
    const order = sortByHouseNumber(g.households)
      .filter((h) => !r.skipIds.includes(h.id))
      .map(({ id: houseId, houseNo }) => ({ id: houseId, houseNo }));
    return { id, name, startOn, everyWeeks, housesPerTurn, order, changes, done };
  }

  /**
   * The 4-digit check a household passes on the public page, shared by "đã đọc" and polls.
   * Returns null when the house is confirmed (and has agreed to the consent text).
   */
  async function checkHouse(
    s: DemoState,
    household: HouseholdRow,
    lastFour: string,
    consent: boolean,
  ): Promise<AckResult | null> {
    const now = new Date();
    const tries = (s.failedTries[household.id] ?? []).map((at) => new Date(at));
    const lockedUntil = ackLockedUntil(tries, now);
    if (lockedUntil) return { status: 'locked', until: lockedUntil.toISOString() };
    if (!household.phone && !household.proxyPhone) return { status: 'noPhone' };
    if (!matchesLastFour(lastFour, [household.phone, household.proxyPhone])) {
      s.failedTries[household.id] = [...(s.failedTries[household.id] ?? []), now.toISOString()];
      await save();
      const nowLocked = ackLockedUntil(
        s.failedTries[household.id]!.map((at) => new Date(at)),
        now,
      );
      return nowLocked ? { status: 'locked', until: nowLocked.toISOString() } : { status: 'wrong' };
    }
    if (!s.consented.includes(household.id)) {
      if (!consent) return { status: 'needsConsent' };
      s.consented.push(household.id);
    }
    delete s.failedTries[household.id];
    return null;
  }

  function toGroup(g: DemoGroup): Group {
    const { id, slug, name, area, code, bankBin, accountNo, accountName, role, householdNotice } = g;
    return {
      id,
      slug,
      name,
      area,
      code,
      bankBin,
      accountNo,
      accountName,
      role,
      householdCount: g.households.length,
      householdNotice,
    };
  }

  function noticeSummaries(g: DemoGroup): NoticeSummary[] {
    return [...g.notices]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ acks, ...n }) => ({ ...n, ackCount: acks.length, householdCount: g.households.length }));
  }

  function purgeOn(deletedAt: string): Date {
    return new Date(new Date(deletedAt).getTime() + KEEP_DELETED_DAYS * DAY_MS);
  }

  function restorable(g: DemoGroup, now = new Date()): boolean {
    return !!g.deletedAt && g.role === 'leader' && purgeOn(g.deletedAt) > now;
  }

  function activeGroups(s: DemoState) {
    return s.groups.filter((g) => !g.deletedAt && !g.removedMeAt);
  }

  function offerFor(s: DemoState, token: string): { g: DemoGroup; offer: LeadershipOffer } {
    const g = activeGroups(s).find((x) => x.leadershipOffer?.token === token) ?? fail('invitation_invalid');
    return { g, offer: g.leadershipOffer! };
  }

  /** Last month's new reading for this house (or its old one, if it was not read), matched by id then house number. */
  function lastReading(readings: MeterReadingRow[], h: HouseholdRow): number | null {
    const row =
      readings.find((r) => r.householdId === h.id) ??
      readings.find((r) => houseNumberKey(r.houseNo) === houseNumberKey(h.houseNo));
    return row ? (row.curr ?? row.prev) : null;
  }

  function helperInviteFor(s: DemoState, token: string, now = new Date()): DemoGroup {
    return (
      activeGroups(s).find((x) => x.helperInvites.some((i) => i.token === token && new Date(i.expiresAt) > now)) ??
      fail('invitation_invalid')
    );
  }

  function publicCollection(g: DemoGroup, c: DemoGroup['collections'][number]): PublicCollection {
    const { payments, exemptIds: _exempt, ...rest } = c;
    const totals = new Map<string, { houseNo: string; amount: number; edited: boolean }>();
    for (const p of payments) {
      const key = p.householdId ?? `left:${p.houseNo}`;
      const current = totals.get(key);
      totals.set(key, {
        houseNo: p.houseNo,
        amount: (current?.amount ?? 0) + p.amount,
        edited: (current?.edited ?? false) || p.edits.length > 0,
      });
    }
    const contributions = sortByHouseNumber([...totals.values()]).map(({ houseNo, amount, edited }) => ({
      houseNo,
      amount: c.showAmounts ? amount : null,
      edited,
    }));
    return { ...rest, contributions, collected: payments.reduce((sum, p) => sum + p.amount, 0) };
  }

  const source: DataSource = {
    kind: 'demo',

    async currentUser() {
      const s = await load();
      return s.signedIn ? { id: 'u1', name: DEMO_ME } : null;
    },
    async signIn() {
      const s = await load();
      s.signedIn = true;
      await save();
      return { id: 'u1', name: DEMO_ME };
    },
    async signOut() {
      const s = await load();
      s.signedIn = false;
      await save();
    },

    async listMyGroups() {
      const s = await load();
      return activeGroups(s).map(toGroup);
    },
    async getGroup(groupId) {
      return toGroup(group(await load(), groupId));
    },
    async createGroup(input) {
      const s = await load();
      if (activeGroups(s).length >= LIMITS.groupsPerUser) fail('limit_groups');
      const info = groupSchema.parse(input);
      const hasBank = Boolean(input.bankBin?.trim() || input.accountNo?.trim() || input.accountName?.trim());
      const account = hasBank
        ? fundAccountSchema.parse(input)
        : { bankBin: '', accountNo: '', accountName: '' };
      const id = newId(s, 'g');
      const created: DemoGroup = {
        id,
        slug: `${info.code.toLowerCase()}-${s.nextId}`,
        ...info,
        ...account,
        role: 'leader',
        deletedAt: null,
        leaderName: DEMO_ME,
        leadershipOffer: null,
        householdNotice: null,
        helperInvites: [],
        meterTemplates: [],
        households: [],
        collections: [],
        expenses: [],
        notices: [],
        helpers: [],
        polls: [],
        rosters: [],
        familyEvents: [],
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
    async confirmHouseholdNotice(groupId) {
      const g = group(await load(), groupId);
      allow(g, 'group.edit');
      // Kept as first confirmed: who and when cannot be rewritten later.
      g.householdNotice ??= { at: new Date().toISOString(), byName: DEMO_ME };
      await save();
    },
    async updateFundAccount(groupId, input) {
      const g = group(await load(), groupId);
      allow(g, 'group.edit');
      Object.assign(g, fundAccountSchema.parse(input));
      await save();
    },
    async rotatePublicSlug(groupId) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'group.edit');
      s.nextId += 1;
      g.slug = `${g.code.toLowerCase()}-${s.nextId}`;
      await save();
      return g.slug;
    },
    async deleteGroup(groupId, typedName) {
      const g = group(await load(), groupId);
      allow(g, 'group.delete');
      if (typedName.trim() !== g.name) fail('confirm_name_mismatch');
      g.deletedAt = new Date().toISOString();
      g.leadershipOffer = null;
      await save();
    },
    async listDeletedGroups() {
      const s = await load();
      return s.groups
        .filter((g) => restorable(g))
        .sort((a, b) => b.deletedAt!.localeCompare(a.deletedAt!))
        .map((g): DeletedGroup => ({
          id: g.id,
          name: g.name,
          deletedAt: g.deletedAt!,
          purgeOn: purgeOn(g.deletedAt!).toISOString(),
        }));
    },
    async restoreGroup(groupId) {
      const s = await load();
      const g = s.groups.find((x) => x.id === groupId) ?? fail('not_found');
      if (!restorable(g)) fail('leader_only');
      if (activeGroups(s).length >= LIMITS.groupsPerUser) fail('limit_groups');
      g.deletedAt = null;
      await save();
    },
    async listHelpers(groupId) {
      return [...group(await load(), groupId).helpers];
    },
    async createInviteLink(groupId) {
      const g = group(await load(), groupId);
      allow(g, 'helper.invite');
      if (g.helpers.length >= LIMITS.helpersPerGroup) fail('limit_helpers');
      const now = Date.now();
      const token = `${g.slug}-${now.toString(36)}`;
      g.helperInvites = [
        ...g.helperInvites.filter((i) => new Date(i.expiresAt).getTime() > now),
        { token, expiresAt: new Date(now + INVITE_DAYS * DAY_MS).toISOString() },
      ];
      await save();
      return token;
    },
    async getHelperInvite(token) {
      const g = helperInviteFor(await load(), token);
      return { token, groupName: g.name, leaderName: g.leaderName };
    },
    async acceptHelperInvite(token, displayName) {
      // The sample has one person, so pressing "Vào tổ" here plays the invited person's part:
      // they join as a helper under the name typed, and you stay the leader.
      const s = await load();
      const g = helperInviteFor(s, token);
      const { displayName: name } = memberNameSchema.parse({ displayName });
      if (g.helpers.length >= LIMITS.helpersPerGroup) fail('limit_helpers');
      g.helpers.push({ id: newId(s, 'u'), name });
      g.helperInvites = g.helperInvites.filter((i) => i.token !== token);
      await save();
      return g.id;
    },
    async removeHelper(groupId, helperId) {
      const g = group(await load(), groupId);
      allow(g, 'helper.remove');
      g.helpers = g.helpers.filter((h) => h.id !== helperId);
      if (g.leadershipOffer?.helper.id === helperId) g.leadershipOffer = null;
      await save();
    },
    async restoreHelper(groupId, helper) {
      const g = group(await load(), groupId);
      if (!g.helpers.some((h) => h.id === helper.id)) g.helpers.push(helper);
      await save();
    },

    async getLeadershipOffer(groupId) {
      return group(await load(), groupId).leadershipOffer;
    },
    async offerLeadership(groupId, helperId) {
      const g = group(await load(), groupId);
      allow(g, 'group.transfer');
      const helper = g.helpers.find((h) => h.id === helperId) ?? fail('not_a_helper');
      const offer: LeadershipOffer = {
        token: `${g.slug}-${Date.now().toString(36)}`,
        helper: { ...helper },
        createdAt: new Date().toISOString(),
      };
      g.leadershipOffer = offer;
      await save();
      return offer;
    },
    async cancelLeadershipOffer(groupId) {
      const g = group(await load(), groupId);
      allow(g, 'group.transfer');
      g.leadershipOffer = null;
      await save();
    },
    async getLeadershipInvite(token) {
      const { g, offer } = offerFor(await load(), token);
      return { token, groupId: g.id, groupName: g.name, helperName: offer.helper.name };
    },
    async acceptLeadership(token) {
      // The sample has one person, so pressing "Nhận" here plays the helper's part:
      // the helper becomes leader and you stay on as a helper.
      const { g, offer } = offerFor(await load(), token);
      g.helpers = [...g.helpers.filter((h) => h.id !== offer.helper.id), { id: 'u1', name: DEMO_ME }];
      g.leaderName = offer.helper.name;
      g.role = 'helper';
      g.leadershipOffer = null;
      await save();
      return g.id;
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
      if (!g.householdNotice) fail('household_notice_needed');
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
        for (const r of c.meter?.readings ?? []) if (r.householdId === householdId) r.householdId = null;
      }
      for (const p of g.polls) for (const v of p.votes) if (v.householdId === householdId) v.householdId = null;
      for (const r of g.rosters) r.skipIds = r.skipIds.filter((id) => id !== householdId);
      for (const e of g.familyEvents) if (e.householdId === householdId) e.householdId = null;
      await save();
    },
    async restoreHousehold(groupId, household) {
      const g = group(await load(), groupId);
      if (!g.households.some((h) => h.id === household.id)) g.households.push(household);
      for (const c of g.collections) {
        for (const p of c.payments)
          if (p.householdId === null && p.houseNo === household.houseNo) p.householdId = household.id;
        for (const r of c.meter?.readings ?? [])
          if (r.householdId === null && r.houseNo === household.houseNo) r.householdId = household.id;
      }
      for (const p of g.polls)
        for (const v of p.votes) if (v.householdId === null && v.houseNo === household.houseNo) v.householdId = household.id;
      for (const e of g.familyEvents)
        if (e.householdId === null && e.houseNo === household.houseNo) e.householdId = household.id;
      await save();
    },
    async importHouseholds(groupId, items) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'household.create');
      if (!g.householdNotice) fail('household_notice_needed');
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
          ? nextFreeHouseNo(
              item.houseNo,
              g.households.map((h) => h.houseNo),
            )
          : item.houseNo;
        g.households.push({
          id: newId(s, 'h'),
          houseNo,
          name: item.name,
          phone: item.phone,
          proxyPhone: item.proxyPhone,
          note: '',
        });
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
        .map(({ payments, exemptIds, ...c }) => {
          const target = c.meter ? meterHouseholdIds(c.meter, ids) : ids;
          const paidSet = new Set(payments.map((p) => p.householdId).filter((id): id is string => !!id && target.has(id)));
          const exemptSet = new Set(exemptIds.filter((id) => target.has(id) && !paidSet.has(id)));
          return {
            ...c,
            paidCount: paidSet.size,
            exemptCount: exemptSet.size,
            householdCount: target.size,
            collected: payments.reduce((sum, p) => sum + p.amount, 0),
          };
        });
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
        meter: null,
      });
      await save();
      return id;
    },
    async deleteCollection(groupId, collectionId) {
      const g = group(await load(), groupId);
      allow(g, 'collection.delete');
      const c = collection(g, collectionId);
      if (c.lockedAt) fail('collection_locked');
      g.collections = g.collections.filter((x) => x.id !== collectionId);
      await save();
    },
    async listMeterTemplates(groupId) {
      return [...group(await load(), groupId).meterTemplates].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    },
    async saveMeterTemplate(groupId, templateId, input) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'meter.template');
      const value = meterTemplateSchema.parse(input);
      if (templateId) {
        const template = g.meterTemplates.find((x) => x.id === templateId) ?? fail('not_found');
        Object.assign(template, { ...value, initialReadings: { ...value.initialReadings } });
        await save();
        return templateId;
      }
      if (g.meterTemplates.length >= LIMITS.meterTemplatesPerGroup) fail('limit_meter_templates');
      const id = newId(s, 't');
      g.meterTemplates.push({
        id,
        ...value,
        initialReadings: { ...value.initialReadings },
        createdAt: new Date().toISOString(),
      });
      await save();
      return id;
    },
    async createMeterMonth(groupId, templateId, name) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'collection.create');
      const template = g.meterTemplates.find((x) => x.id === templateId) ?? fail('not_found');
      const last = g.collections
        .filter((c) => c.meter?.templateId === templateId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.meter;
      const id = newId(s, 'c');
      g.collections.push({
        id,
        name: name.trim().slice(0, LIMITS.collectionNameMax),
        kind: 'meter',
        fixedAmount: null,
        dueOn: null,
        showAmounts: true,
        lockedAt: null,
        createdAt: new Date().toISOString(),
        payments: [],
        exemptIds: [],
        meter: {
          templateId,
          unit: template.unit,
          charges: template.charges.map((c) => ({ ...c })),
          billAmount: null,
          otherBills: null,
          readings: sortByHouseNumber(g.households).map((h) => {
            const fromLast = last ? lastReading(last.readings, h) : null;
            const fromInitial = template.initialReadings?.[h.id] ?? null;
            return {
              householdId: h.id,
              houseNo: h.houseNo,
              prev: fromLast ?? fromInitial,
              curr: null,
            };
          }),
        },
      });
      await save();
      return id;
    },
    async saveMeterReadings(groupId, collectionId, input) {
      const g = group(await load(), groupId);
      allow(g, 'meter.read');
      const c = collection(g, collectionId);
      if (!c.meter) fail('not_found');
      if (c.lockedAt) fail('collection_locked');
      const value = meterReadingsSchema.parse(input);
      const byId = new Map(g.households.map((h) => [h.id, h]));
      const submittedIds = new Set(value.readings.map((r) => r.householdId).filter((id) => byId.has(id)));
      const typed = value.readings.flatMap((r) => {
        if (r.prev === null && r.curr === null) return [];
        const h = byId.get(r.householdId);
        return h ? [{ householdId: h.id, houseNo: h.houseNo, prev: r.prev, curr: r.curr }] : [];
      });
      c.meter = {
        ...c.meter,
        billAmount: value.billAmount,
        otherBills: value.otherBills,
        // Households that left keep their row; submitted current-house rows replace old values (or clear when both null).
        readings: [...c.meter.readings.filter((r) => !r.householdId || !submittedIds.has(r.householdId)), ...typed],
      };
      await save();
    },
    async addCollectionBillPhoto(groupId, collectionId, dataUrl) {
      const g = group(await load(), groupId);
      allow(g, 'meter.read');
      const c = collection(g, collectionId);
      if (!c.meter) fail('not_found');
      if (c.lockedAt) fail('collection_locked');
      const photos = c.meter.billPhotos ?? [];
      if (photos.includes(dataUrl)) return;
      if (photos.length >= LIMITS.photosPerExpense) fail('limit_photos');
      c.meter = { ...c.meter, billPhotos: [...photos, dataUrl] };
      await save();
    },
    async removeCollectionBillPhoto(groupId, collectionId, photoUrl) {
      const g = group(await load(), groupId);
      allow(g, 'meter.read');
      const c = collection(g, collectionId);
      if (!c.meter) fail('not_found');
      if (c.lockedAt) fail('collection_locked');
      c.meter = { ...c.meter, billPhotos: (c.meter.billPhotos ?? []).filter((p) => p !== photoUrl) };
      await save();
    },
    async setCollectionLocked(groupId, collectionId, locked) {
      const g = group(await load(), groupId);
      allow(g, locked ? 'collection.lock' : 'collection.unlock');
      collection(g, collectionId).lockedAt = locked ? new Date().toISOString() : null;
      await save();
    },
    async recordPayment(groupId, collectionId, householdId, input, clientId) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'payment.record');
      const c = collection(g, collectionId);
      const already = clientId ? c.payments.find((p) => p.clientId === clientId) : undefined;
      if (already) return already.id;
      if (c.lockedAt) fail('collection_locked');
      if (c.payments.some((p) => p.householdId === householdId)) fail('payments_one_per_household');
      const value = paymentSchema.parse(input);
      const household = g.households.find((h) => h.id === householdId) ?? fail('not_found');
      const id = newId(s, 'p');
      c.payments.push({
        id,
        householdId,
        houseNo: household.houseNo,
        ...value,
        edits: [],
        recordedBy: DEMO_ME,
        recordedAt: new Date().toISOString(),
        clientId,
      });
      c.exemptIds = c.exemptIds.filter((x) => x !== householdId);
      await save();
      return id;
    },
    async editPayment(groupId, collectionId, paymentId, input) {
      const g = group(await load(), groupId);
      allow(g, 'payment.record');
      const c = collection(g, collectionId);
      if (c.lockedAt) fail('collection_locked');
      const payment = c.payments.find((p) => p.id === paymentId) ?? fail('not_found');
      const value = paymentSchema.parse(input);
      if (value.amount !== payment.amount) {
        payment.edits = [
          ...payment.edits,
          { at: new Date().toISOString(), by: DEMO_ME, fromAmount: payment.amount, toAmount: value.amount },
        ];
      }
      Object.assign(payment, value);
      await save();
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
      g.expenses.push({ id, ...expenseSchema.parse(input), photos: [] });
      await save();
      return id;
    },
    async editExpense(groupId, expenseId, input) {
      const g = group(await load(), groupId);
      allow(g, 'expense.edit');
      const expense = g.expenses.find((e) => e.id === expenseId) ?? fail('not_found');
      Object.assign(expense, expenseSchema.parse(input));
      await save();
    },
    async addExpensePhoto(groupId, expenseId, dataUrl) {
      const g = group(await load(), groupId);
      allow(g, 'expense.record');
      const expense = g.expenses.find((e) => e.id === expenseId) ?? fail('not_found');
      // The sample keeps photos inline, so the photo itself tells a second send apart.
      if (expense.photos.includes(dataUrl)) return;
      if (expense.photos.length >= LIMITS.photosPerExpense) fail('limit_photos');
      expense.photos = [...expense.photos, dataUrl];
      await save();
    },
    async deleteExpense(groupId, expenseId) {
      const g = group(await load(), groupId);
      allow(g, 'expense.delete');
      g.expenses = g.expenses.filter((e) => e.id !== expenseId);
      await save();
    },
    async restoreExpense(groupId, expense) {
      const g = group(await load(), groupId);
      allow(g, 'expense.delete');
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
    async updateNotice(groupId, noticeId, input) {
      const g = group(await load(), groupId);
      allow(g, 'notice.edit');
      const n = notice(g, noticeId);
      const value = noticeSchema.parse(input);
      Object.assign(n, value, { editCount: n.editCount + 1, editedAt: new Date().toISOString() });
      await save();
    },
    async deleteNotice(groupId, noticeId) {
      const g = group(await load(), groupId);
      allow(g, 'notice.delete');
      notice(g, noticeId);
      g.notices = g.notices.filter((n) => n.id !== noticeId);
      await save();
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
        polls: [...g.polls].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => publicPoll(g, p)),
        rosters: [...g.rosters].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((r) => publicRoster(g, r)),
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
      const problem = await checkHouse(s, household, lastFour, consent);
      if (problem) return problem;
      if (!n.acks.some((a) => a.householdId === householdId)) {
        n.acks.push({ householdId, at: new Date().toISOString(), inPerson: false });
      }
      await save();
      return { status: 'ok', houseNo: household.houseNo };
    },
    async votePoll(slug, pollId, householdId, option, lastFour, consent) {
      const s = await load();
      const g = bySlug(s, slug);
      const p = poll(g, pollId);
      if (!pollIsOpen(p, todayIso())) return { status: 'closed' };
      if (!Number.isInteger(option) || option < 0 || option >= p.options.length) fail('invalid_input');
      const household = g.households.find((h) => h.id === householdId) ?? fail('not_found');
      const problem = await checkHouse(s, household, lastFour, consent);
      if (problem) return problem;
      p.votes = p.votes.filter((v) => v.householdId !== householdId);
      p.votes.push({ householdId, houseNo: household.houseNo, option, at: new Date().toISOString(), inPerson: false });
      await save();
      return { status: 'ok', houseNo: household.houseNo };
    },
    async registerPushToken(target) {
      const s = await load();
      if (target.scope === 'public') bySlug(s, target.slug);
      else group(s, target.groupId);
    },
    async unregisterPushToken() {},

    async listPolls(groupId) {
      const g = group(await load(), groupId);
      return [...g.polls].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => pollSummary(g, p));
    },
    async getPoll(groupId, pollId) {
      const g = group(await load(), groupId);
      const p = poll(g, pollId);
      return { poll: pollSummary(g, p), votes: [...p.votes] };
    },
    async createPoll(groupId, input) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'poll.create');
      const id = newId(s, 'q');
      g.polls.push({ id, ...pollSchema.parse(input), closedAt: null, createdAt: new Date().toISOString(), votes: [] });
      await save();
      return id;
    },
    async setPollClosed(groupId, pollId, closed) {
      const g = group(await load(), groupId);
      allow(g, 'poll.manage');
      const p = poll(g, pollId);
      p.closedAt = closed ? new Date().toISOString() : null;
      // Opening a poll whose last day has passed also lifts the last day.
      if (!closed && p.closesOn && p.closesOn < todayIso()) p.closesOn = null;
      await save();
    },
    async recordVoteInPerson(groupId, pollId, householdId, option) {
      const g = group(await load(), groupId);
      allow(g, 'poll.manage');
      const p = poll(g, pollId);
      const household = g.households.find((h) => h.id === householdId) ?? fail('not_found');
      if (option !== null && (!Number.isInteger(option) || option < 0 || option >= p.options.length)) fail('invalid_input');
      const existing = p.votes.find((v) => v.householdId === householdId);
      if (existing && !existing.inPerson) fail('leader_only');
      p.votes = p.votes.filter((v) => v.householdId !== householdId);
      if (option !== null) {
        p.votes.push({ householdId, houseNo: household.houseNo, option, at: new Date().toISOString(), inPerson: true });
      }
      await save();
    },
    async deletePoll(groupId, pollId) {
      const g = group(await load(), groupId);
      allow(g, 'poll.delete');
      poll(g, pollId);
      g.polls = g.polls.filter((p) => p.id !== pollId);
      await save();
    },

    async listRosters(groupId) {
      const g = group(await load(), groupId);
      return [...g.rosters].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async saveRoster(groupId, rosterId, input) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'duty.manage');
      const value = rosterSchema.parse(input);
      if (rosterId) {
        Object.assign(roster(g, rosterId), value);
        await save();
        return rosterId;
      }
      if (g.rosters.length >= LIMITS.rostersPerGroup) fail('limit_rosters');
      const id = newId(s, 'r');
      g.rosters.push({ id, ...value, changes: [], done: [], createdAt: new Date().toISOString() });
      await save();
      return id;
    },
    async changeDutyTurn(groupId, rosterId, on, householdIds) {
      const g = group(await load(), groupId);
      allow(g, 'duty.manage');
      const r = roster(g, rosterId);
      r.changes = r.changes.filter((c) => c.on !== on);
      if (householdIds) {
        if (householdIds.length === 0 || householdIds.length > LIMITS.housesPerTurnMax) fail('invalid_input');
        r.changes.push({ on, householdIds: [...householdIds] });
      }
      await save();
    },
    async setDutyDone(groupId, rosterId, on, householdIds) {
      const g = group(await load(), groupId);
      allow(g, 'duty.manage');
      const r = roster(g, rosterId);
      r.done = r.done.filter((d) => d.on !== on);
      if (householdIds) r.done.push({ on, householdIds: [...householdIds] });
      await save();
    },
    async deleteRoster(groupId, rosterId) {
      const g = group(await load(), groupId);
      allow(g, 'duty.delete');
      g.rosters = g.rosters.filter((r) => r.id !== rosterId);
      await save();
    },
    async restoreRoster(groupId, value) {
      const g = group(await load(), groupId);
      allow(g, 'duty.delete');
      if (!g.rosters.some((r) => r.id === value.id)) g.rosters.push(value);
      await save();
    },

    async listFamilyEvents(groupId) {
      const g = group(await load(), groupId);
      return [...g.familyEvents].sort(
        (a, b) => b.happenedOn.localeCompare(a.happenedOn) || b.createdAt.localeCompare(a.createdAt),
      );
    },
    async createFamilyEvent(groupId, input, expenseNote) {
      const s = await load();
      const g = group(s, groupId);
      allow(g, 'family.record');
      const { fromFund, ...value } = familyEventSchema.parse(input);
      const household = g.households.find((h) => h.id === value.householdId) ?? fail('not_found');
      let expenseId: string | null = null;
      if (fromFund && value.amount !== null) {
        allow(g, 'expense.record');
        expenseId = newId(s, 'e');
        g.expenses.push({
          id: expenseId,
          ...expenseSchema.parse({ amount: value.amount, note: expenseNote, spentOn: value.happenedOn }),
          photos: [],
        });
      }
      const id = newId(s, 'f');
      g.familyEvents.push({
        id,
        ...value,
        houseNo: household.houseNo,
        expenseId,
        createdAt: new Date().toISOString(),
      });
      await save();
      return id;
    },
    async deleteFamilyEvent(groupId, eventId) {
      const g = group(await load(), groupId);
      allow(g, 'family.delete');
      const event = g.familyEvents.find((e) => e.id === eventId) ?? fail('not_found');
      const expense = g.expenses.find((e) => e.id === event.expenseId) ?? null;
      g.familyEvents = g.familyEvents.filter((e) => e.id !== eventId);
      if (expense) g.expenses = g.expenses.filter((e) => e.id !== expense.id);
      await save();
      return { event, expense };
    },
    async restoreFamilyEvent(groupId, { event, expense }) {
      const g = group(await load(), groupId);
      allow(g, 'family.delete');
      if (!g.familyEvents.some((e) => e.id === event.id)) g.familyEvents.push(event);
      if (expense && !g.expenses.some((e) => e.id === expense.id)) g.expenses.push(expense);
      await save();
    },

    async resetSample() {
      state = createSeed();
      state.signedIn = true;
      await save();
    },
  };
  return source;
}
