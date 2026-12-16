import type { SupabaseClient, User as AuthUser } from '@supabase/supabase-js';

import {
  LIMITS,
  can,
  collectionSchema,
  expenseSchema,
  familyEventSchema,
  fundAccountSchema,
  groupSchema,
  householdSchema,
  houseNumberKey,
  memberNameSchema,
  meterHouseholdIds,
  meterReadingsSchema,
  meterTemplateSchema,
  nextFreeHouseNo,
  noticeSchema,
  paymentSchema,
  pollIsOpen,
  pollSchema,
  rosterSchema,
  sortByHouseNumber,
  tallyVotes,
  type Action,
  type Role,
} from '@/core';
import { todayIso } from '@/lib/dates';

import type { DataSource } from '../source';
import type {
  AckResult,
  DeletedGroup,
  Expense,
  HouseholdRow,
  LeadershipOffer,
  NoticeSummary,
  PollSummary,
  User,
  VoteResult,
} from '../types';

import { signInWithGoogle } from './sign-in';
import {
  COLLECTION_COLUMNS,
  EXPENSE_COLUMNS,
  FAMILY_EVENT_COLUMNS,
  GROUP_COLUMNS,
  HOUSEHOLD_COLUMNS,
  NOTICE_COLUMNS,
  PAYMENT_COLUMNS,
  POLL_COLUMNS,
  READING_COLUMNS,
  ROSTER_COLUMNS,
  publicCollection,
  publicHouses,
  toCollection,
  toExpense,
  toFamilyEvent,
  toGroup,
  toHousehold,
  toNotice,
  toPayment,
  toPoll,
  toPublicPage,
  toRoster,
  toTemplate,
  type AuditRow,
  type CollectionRow,
  type ExpenseRow,
  type FamilyEventRow,
  type GroupRow,
  type HouseholdDbRow,
  type Names,
  type NoticeRow,
  type PaymentRow,
  type PollRow,
  type PublicGroupJson,
  type ReadingRow,
  type RosterRow,
  type TemplateRow,
} from './rows';

const RECEIPTS = 'receipts';
/** Stored with a household's consent, so a later change of the consent text can ask again. */
const CONSENT_VERSION = '2026-12-12';
/** The server hands back at most this many rows at a time. */
const PAGE = 1000;
const ROLE_TTL_MS = 30_000;

function fail(code: string): never {
  throw new Error(code);
}

interface Result<T> {
  data: T | null;
  error: { message: string } | null;
}

/** Unwraps a Supabase answer: its error becomes a thrown Error whose message src/lib/errors.ts turns into a sentence. */
async function run<T>(request: PromiseLike<Result<T>>): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data as T;
}

/** Every row, page by page, for lists that can pass the server's limit (payments, readings, votes). */
async function all<T>(page: (from: number, to: number) => PromiseLike<Result<T[]>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const chunk = await run(page(from, from + PAGE - 1));
    rows.push(...chunk);
    if (chunk.length < PAGE) return rows;
  }
}

function nameOf(user: AuthUser): string {
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
  return meta?.full_name ?? meta?.name ?? user.email?.split('@')[0] ?? '';
}

/** "data:image/jpeg;base64,..." -> bytes and type, for the receipt store. */
function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; type: string; ext: string } {
  const match = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(dataUrl) ?? fail('invalid_input');
  const binary = atob(match[3]!);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return { bytes, type: match[1]!, ext: match[2] === 'jpeg' ? 'jpg' : match[2]! };
}

/** The group's own server: reads and writes the Supabase project in .env (docs/DECISIONS.md). */
export function createSupabaseSource(db: SupabaseClient): DataSource {
  const roles = new Map<string, { role: Role; at: number }>();

  function setRole(groupId: string, role: Role) {
    roles.set(groupId, { role, at: Date.now() });
  }

  async function myId(): Promise<string> {
    const { data } = await db.auth.getSession();
    return data.session?.user.id ?? fail('not_signed_in');
  }

  async function me(): Promise<User> {
    const { data } = await db.auth.getSession();
    const user = data.session?.user ?? fail('not_signed_in');
    return { id: user.id, name: nameOf(user) };
  }

  /** Why a group cannot be read: deleted, never theirs, or they were taken off it. */
  async function missing(groupId: string): Promise<never> {
    const status = await run(db.rpc('group_status', { p_group_id: groupId }));
    fail(status === 'removed' ? 'removed_from_group' : 'not_found');
  }

  async function roleIn(groupId: string, refresh = false): Promise<Role> {
    const known = roles.get(groupId);
    if (!refresh && known && Date.now() - known.at < ROLE_TTL_MS) return known.role;
    const role = (await run(db.rpc('member_role', { p_group_id: groupId }))) as Role | null;
    if (!role) {
      roles.delete(groupId);
      return missing(groupId);
    }
    setRole(groupId, role);
    return role;
  }

  /** The same check as the sample data, so a helper gets the clear message before the server says no. */
  async function allow(groupId: string, action: Action) {
    if (!can(await roleIn(groupId), action)) fail('leader_only');
  }

  async function names(groupId: string): Promise<Names> {
    const rows = await run(
      db.from('group_members').select('user_id, display_name').eq('group_id', groupId),
    ) as { user_id: string; display_name: string }[];
    return new Map(rows.map((r) => [r.user_id, r.display_name]));
  }

  async function householdIds(groupId: string): Promise<Set<string>> {
    const rows = await all<{ id: string }>((from, to) =>
      db.from('households').select('id').eq('group_id', groupId).range(from, to),
    );
    return new Set(rows.map((r) => r.id));
  }

  async function householdCount(groupId: string): Promise<number> {
    const { count, error } = await db.from('households').select('id', { count: 'exact', head: true }).eq('group_id', groupId);
    if (error) throw new Error(error.message);
    return count ?? 0;
  }

  function photoUrl(path: string): string {
    return db.storage.from(RECEIPTS).getPublicUrl(path).data.publicUrl;
  }

  /** The stored path behind a photo address, so Undo puts the same photos back. */
  function photoPath(url: string): string {
    const prefix = photoUrl('');
    return url.startsWith(prefix) ? url.slice(prefix.length) : url;
  }

  async function publicJson(slug: string): Promise<PublicGroupJson> {
    const json = (await run(db.rpc('public_group', { p_slug: slug }))) as PublicGroupJson | null;
    return json ?? fail('not_found');
  }

  function houseResult(result: { status: string; houseNo?: string; until?: string }): AckResult {
    switch (result.status) {
      case 'ok':
        return { status: 'ok', houseNo: result.houseNo ?? '' };
      case 'locked':
        return { status: 'locked', until: result.until ?? new Date().toISOString() };
      case 'needsConsent':
      case 'noPhone':
      case 'wrong':
        return { status: result.status };
      default:
        return fail('not_found');
    }
  }

  async function insertExpense(
    groupId: string,
    expense: Pick<Expense, 'amount' | 'note' | 'spentOn'> & { id?: string; photoPaths?: string[] },
  ) {
    const row = (await run(
      db
        .from('expenses')
        .insert({
          ...(expense.id ? { id: expense.id } : {}),
          group_id: groupId,
          amount: expense.amount,
          note: expense.note,
          spent_on: expense.spentOn,
          photo_paths: expense.photoPaths ?? [],
          recorded_by: await myId(),
        })
        .select('id')
        .single(),
    )) as { id: string };
    return row.id;
  }

  const source: DataSource = {
    kind: 'server',

    async currentUser() {
      const { data } = await db.auth.getSession();
      const user = data.session?.user;
      return user ? { id: user.id, name: nameOf(user) } : null;
    },
    async signIn() {
      await signInWithGoogle(db);
      return me();
    },
    async signOut() {
      roles.clear();
      const { error } = await db.auth.signOut();
      if (error) throw new Error(error.message);
    },
    subscribeAuth(onChange) {
      const { data: sub } = db.auth.onAuthStateChange(() => {
        roles.clear();
        onChange();
      });
      return () => sub.subscription.unsubscribe();
    },

    async listMyGroups() {
      const id = await myId();
      const rows = (await run(
        db
          .from('groups')
          .select(`${GROUP_COLUMNS}, households(count), group_members(user_id, display_name, role)`)
          .order('created_at'),
      )) as (GroupRow & {
        households: { count: number }[];
        group_members: { user_id: string; display_name: string; role: Role }[];
      })[];
      return rows.flatMap((row) => {
        const mine = row.group_members.find((m) => m.user_id === id);
        if (!mine) return [];
        setRole(row.id, mine.role);
        const memberNames = new Map(row.group_members.map((m) => [m.user_id, m.display_name]));
        return [toGroup(row, mine.role, row.households[0]?.count ?? 0, memberNames)];
      });
    },
    async getGroup(groupId) {
      const row = (await run(db.from('groups').select(GROUP_COLUMNS).eq('id', groupId).maybeSingle())) as GroupRow | null;
      if (!row) return missing(groupId);
      const [role, count, memberNames] = await Promise.all([
        roleIn(groupId, true),
        householdCount(groupId),
        names(groupId),
      ]);
      return toGroup(row, role, count, memberNames);
    },
    async createGroup(input) {
      const info = groupSchema.parse(input);
      const account = fundAccountSchema.parse(input);
      const { name } = await me();
      const row = (await run(
        db.rpc('create_group', {
          p_name: info.name,
          p_area: info.area,
          p_code: info.code,
          p_bank_bin: account.bankBin,
          p_account_no: account.accountNo,
          p_account_name: account.accountName,
          p_display_name: name.slice(0, LIMITS.nameMax),
        }),
      )) as GroupRow;
      setRole(row.id, 'leader');
      return toGroup(row, 'leader', 0, new Map());
    },
    async updateGroup(groupId, input) {
      await allow(groupId, 'group.edit');
      const { name, area, code } = groupSchema.parse(input);
      await run(db.from('groups').update({ name, area, code }).eq('id', groupId));
    },
    async confirmHouseholdNotice(groupId) {
      await allow(groupId, 'group.edit');
      // The database stamps the real time and who; a second confirmation keeps the first.
      await run(db.from('groups').update({ household_notice_at: new Date().toISOString() }).eq('id', groupId));
    },
    async updateFundAccount(groupId, input) {
      await allow(groupId, 'group.edit');
      const account = fundAccountSchema.parse(input);
      await run(
        db
          .from('groups')
          .update({ bank_bin: account.bankBin, account_no: account.accountNo, account_name: account.accountName })
          .eq('id', groupId),
      );
    },
    async deleteGroup(groupId, typedName) {
      await allow(groupId, 'group.delete');
      await run(db.rpc('delete_group', { p_group_id: groupId, p_confirm_name: typedName }));
      roles.delete(groupId);
    },
    async listDeletedGroups() {
      return (await run(db.rpc('my_deleted_groups'))) as DeletedGroup[];
    },
    async restoreGroup(groupId) {
      await run(db.rpc('restore_group', { p_group_id: groupId }));
    },
    async listHelpers(groupId) {
      const rows = (await run(
        db
          .from('group_members')
          .select('user_id, display_name')
          .eq('group_id', groupId)
          .eq('role', 'helper')
          .order('created_at'),
      )) as { user_id: string; display_name: string }[];
      return rows.map((r) => ({ id: r.user_id, name: r.display_name }));
    },
    async createInviteLink(groupId) {
      await allow(groupId, 'helper.invite');
      if ((await source.listHelpers(groupId)).length >= LIMITS.helpersPerGroup) fail('limit_helpers');
      const row = (await run(
        db
          .from('invitations')
          .insert({ group_id: groupId, kind: 'helper', created_by: await myId() })
          .select('token')
          .single(),
      )) as { token: string };
      return row.token;
    },
    async getHelperInvite(token) {
      const preview = (await run(db.rpc('invitation_preview', { p_token: token }))) as {
        groupName: string;
        leaderName: string;
      } | null;
      if (!preview) fail('invitation_invalid');
      return { token, ...preview };
    },
    async acceptHelperInvite(token, displayName) {
      const { displayName: name } = memberNameSchema.parse({ displayName });
      const groupId = (await run(db.rpc('accept_invitation', { p_token: token, p_display_name: name }))) as string;
      roles.delete(groupId);
      return groupId;
    },
    async removeHelper(groupId, helperId) {
      await allow(groupId, 'helper.remove');
      await run(
        db
          .from('invitations')
          .delete()
          .eq('group_id', groupId)
          .eq('kind', 'leadership')
          .eq('target_user_id', helperId)
          .is('accepted_at', null),
      );
      await run(db.from('group_members').delete().eq('group_id', groupId).eq('user_id', helperId).eq('role', 'helper'));
    },
    async restoreHelper(groupId, helper) {
      await run(db.rpc('restore_helper', { p_group_id: groupId, p_user_id: helper.id, p_display_name: helper.name }));
    },

    async getLeadershipOffer(groupId) {
      const row = (await run(
        db
          .from('invitations')
          .select('token, target_user_id, created_at')
          .eq('group_id', groupId)
          .eq('kind', 'leadership')
          .is('accepted_at', null)
          .gt('expires_at', new Date().toISOString())
          .maybeSingle(),
      )) as { token: string; target_user_id: string; created_at: string } | null;
      if (!row) return null;
      const memberNames = await names(groupId);
      const offer: LeadershipOffer = {
        token: row.token,
        helper: { id: row.target_user_id, name: memberNames.get(row.target_user_id) ?? '' },
        createdAt: row.created_at,
      };
      return offer;
    },
    async offerLeadership(groupId, helperId) {
      await allow(groupId, 'group.transfer');
      const token = (await run(
        db.rpc('offer_leadership', { p_group_id: groupId, p_helper_user_id: helperId }),
      )) as string;
      const memberNames = await names(groupId);
      return { token, helper: { id: helperId, name: memberNames.get(helperId) ?? '' }, createdAt: new Date().toISOString() };
    },
    async cancelLeadershipOffer(groupId) {
      await allow(groupId, 'group.transfer');
      await run(
        db.from('invitations').delete().eq('group_id', groupId).eq('kind', 'leadership').is('accepted_at', null),
      );
    },
    async getLeadershipInvite(token) {
      const id = await myId();
      const row = (await run(
        db
          .from('invitations')
          .select('group_id, target_user_id')
          .eq('token', token)
          .eq('kind', 'leadership')
          .is('accepted_at', null)
          .gt('expires_at', new Date().toISOString())
          .maybeSingle(),
      )) as { group_id: string; target_user_id: string } | null;
      if (!row || row.target_user_id !== id) fail('invitation_invalid');
      const group = (await run(db.from('groups').select('name').eq('id', row.group_id).maybeSingle())) as {
        name: string;
      } | null;
      if (!group) fail('invitation_invalid');
      const memberNames = await names(row.group_id);
      return { token, groupId: row.group_id, groupName: group.name, helperName: memberNames.get(id) ?? '' };
    },
    async acceptLeadership(token) {
      const groupId = (await run(db.rpc('accept_invitation', { p_token: token, p_display_name: '' }))) as string;
      roles.delete(groupId);
      return groupId;
    },

    async listHouseholds(groupId) {
      const rows = await all<HouseholdDbRow>((from, to) =>
        db.from('households').select(HOUSEHOLD_COLUMNS).eq('group_id', groupId).order('created_at').range(from, to),
      );
      return sortByHouseNumber(rows.map(toHousehold));
    },
    async saveHousehold(groupId, householdId, input) {
      await allow(groupId, householdId ? 'household.update' : 'household.create');
      const value = householdSchema.parse(input);
      const fields = {
        house_no: value.houseNo,
        name: value.name,
        phone: value.phone,
        proxy_phone: value.proxyPhone,
        note: value.note,
      };
      const row = (await run(
        householdId
          ? db.from('households').update(fields).eq('id', householdId).eq('group_id', groupId).select(HOUSEHOLD_COLUMNS).single()
          : db.from('households').insert({ ...fields, group_id: groupId }).select(HOUSEHOLD_COLUMNS).single(),
      )) as HouseholdDbRow;
      return toHousehold(row);
    },
    async deleteHousehold(groupId, householdId) {
      await allow(groupId, 'household.delete');
      await run(db.from('households').delete().eq('id', householdId).eq('group_id', groupId));
    },
    async restoreHousehold(groupId, household: HouseholdRow) {
      await run(
        db.rpc('restore_household', {
          p_group_id: groupId,
          p_id: household.id,
          p_house_no: household.houseNo,
          p_name: household.name,
          p_phone: household.phone,
          p_proxy_phone: household.proxyPhone,
          p_note: household.note,
        }),
      );
    },
    async importHouseholds(groupId, items) {
      await allow(groupId, 'household.create');
      const current = await source.listHouseholds(groupId);
      const taken = current.map((h) => h.houseNo);
      const updates: { id: string; name: string; phone: string | null; proxyPhone: string | null }[] = [];
      const inserts: { group_id: string; house_no: string; name: string; phone: string | null; proxy_phone: string | null }[] = [];
      for (const item of items) {
        const existing = current.find((h) => houseNumberKey(h.houseNo) === houseNumberKey(item.houseNo));
        if (existing && item.choice === 'keepOld') continue;
        if (existing && item.choice === 'takeNew') {
          updates.push({ id: existing.id, name: item.name, phone: item.phone, proxyPhone: item.proxyPhone });
          continue;
        }
        const houseNo = existing ? nextFreeHouseNo(item.houseNo, taken) : item.houseNo;
        taken.push(houseNo);
        inserts.push({ group_id: groupId, house_no: houseNo, name: item.name, phone: item.phone, proxy_phone: item.proxyPhone });
      }
      if (current.length + inserts.length > LIMITS.householdsPerGroup) fail('limit_households');
      for (let i = 0; i < updates.length; i += 20) {
        await Promise.all(
          updates.slice(i, i + 20).map((u) =>
            run(db.from('households').update({ name: u.name, phone: u.phone, proxy_phone: u.proxyPhone }).eq('id', u.id)),
          ),
        );
      }
      if (inserts.length > 0) await run(db.from('households').insert(inserts));
      return inserts.length;
    },

    async listCollections(groupId) {
      const [rows, payments, exemptions, readings, houses] = await Promise.all([
        run(db.from('collections').select(COLLECTION_COLUMNS).eq('group_id', groupId)) as Promise<CollectionRow[]>,
        all<{ collection_id: string; household_id: string | null; amount: number }>((from, to) =>
          db.from('payments').select('collection_id, household_id, amount').eq('group_id', groupId).order('id').range(from, to),
        ),
        all<{ collection_id: string; household_id: string }>((from, to) =>
          db.from('exemptions').select('collection_id, household_id').eq('group_id', groupId).order('id').range(from, to),
        ),
        all<ReadingRow>((from, to) =>
          db.from('meter_readings').select(READING_COLUMNS).eq('group_id', groupId).order('id').range(from, to),
        ),
        householdIds(groupId),
      ]);
      return [...rows]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((row) => {
          const c = toCollection(row, readings);
          const own = payments.filter((p) => p.collection_id === row.id);
          const target = c.meter ? meterHouseholdIds(c.meter, houses) : houses;
          const paidSet = new Set(own.map((p) => p.household_id).filter((id): id is string => !!id && target.has(id)));
          const exemptSet = new Set(
            exemptions
              .filter((e) => e.collection_id === row.id && target.has(e.household_id) && !paidSet.has(e.household_id))
              .map((e) => e.household_id),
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
    async getCollection(groupId, collectionId) {
      const row = (await run(
        db.from('collections').select(COLLECTION_COLUMNS).eq('id', collectionId).eq('group_id', groupId).maybeSingle(),
      )) as CollectionRow | null;
      if (!row) fail('not_found');
      const [payments, exemptions, readings, memberNames] = await Promise.all([
        all<PaymentRow>((from, to) =>
          db.from('payments').select(PAYMENT_COLUMNS).eq('collection_id', collectionId).order('created_at').range(from, to),
        ),
        all<{ household_id: string }>((from, to) =>
          db.from('exemptions').select('household_id').eq('collection_id', collectionId).order('id').range(from, to),
        ),
        all<ReadingRow>((from, to) =>
          db.from('meter_readings').select(READING_COLUMNS).eq('collection_id', collectionId).order('id').range(from, to),
        ),
        names(groupId),
      ]);
      const audit: AuditRow[] = [];
      // Asked for in small batches, so the request stays short in a big group.
      for (let at = 0; at < payments.length; at += 100) {
        const ids = payments.slice(at, at + 100).map((p) => p.id);
        audit.push(
          ...(await all<AuditRow>((from, to) =>
            db
              .from('audit_log')
              .select('entity_id, actor, created_at, old_value, new_value')
              .eq('group_id', groupId)
              .eq('entity', 'payments')
              .eq('action', 'update')
              .in('entity_id', ids)
              .order('created_at')
              .range(from, to),
          )),
        );
      }
      return {
        collection: toCollection(row, readings),
        payments: payments.map((p) => toPayment(p, audit, memberNames)),
        exemptIds: exemptions.map((e) => e.household_id),
      };
    },
    async createCollection(groupId, input) {
      await allow(groupId, 'collection.create');
      const value = collectionSchema.parse(input);
      const row = (await run(
        db
          .from('collections')
          .insert({
            group_id: groupId,
            name: value.name,
            kind: value.kind,
            fixed_amount: value.kind === 'fixed' ? value.fixedAmount : null,
            due_on: value.dueOn,
            show_amounts: value.showAmounts,
            created_by: await myId(),
          })
          .select('id')
          .single(),
      )) as { id: string };
      return row.id;
    },
    async deleteCollection(groupId, collectionId) {
      await allow(groupId, 'collection.delete');
      const row = (await run(
        db.from('collections').select('locked_at').eq('id', collectionId).eq('group_id', groupId).maybeSingle(),
      )) as { locked_at: string | null } | null;
      if (!row) fail('not_found');
      if (row.locked_at) fail('collection_locked');
      await run(db.from('collections').delete().eq('id', collectionId).eq('group_id', groupId));
    },
    async setCollectionLocked(groupId, collectionId, locked) {
      await allow(groupId, locked ? 'collection.lock' : 'collection.unlock');
      await run(
        db
          .from('collections')
          .update({ locked_at: locked ? new Date().toISOString() : null })
          .eq('id', collectionId)
          .eq('group_id', groupId),
      );
    },

    async listMeterTemplates(groupId) {
      const rows = (await run(
        db.from('meter_templates').select('id, name, unit, charges, initial_readings, created_at').eq('group_id', groupId),
      )) as TemplateRow[];
      return rows.map(toTemplate).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    },
    async saveMeterTemplate(groupId, templateId, input) {
      await allow(groupId, 'meter.template');
      const value = meterTemplateSchema.parse(input);
      if (templateId) {
        await run(
          db
            .from('meter_templates')
            .update({ name: value.name, unit: value.unit, charges: value.charges, initial_readings: value.initialReadings })
            .eq('id', templateId)
            .eq('group_id', groupId),
        );
        return templateId;
      }
      const row = (await run(
        db
          .from('meter_templates')
          .insert({
            group_id: groupId,
            name: value.name,
            unit: value.unit,
            charges: value.charges,
            initial_readings: value.initialReadings,
            created_by: await myId(),
          })
          .select('id')
          .single(),
      )) as { id: string };
      return row.id;
    },
    async createMeterMonth(groupId, templateId, name) {
      await allow(groupId, 'collection.create');
      return (await run(
        db.rpc('create_meter_month', {
          p_template_id: templateId,
          p_name: name.trim().slice(0, LIMITS.collectionNameMax),
        }),
      )) as string;
    },
    async saveMeterReadings(groupId, collectionId, input) {
      await allow(groupId, 'meter.read');
      const value = meterReadingsSchema.parse(input);
      await run(
        db
          .from('collections')
          .update({ bill_amount: value.billAmount, other_bills: value.otherBills })
          .eq('id', collectionId)
          .eq('group_id', groupId)
          .eq('kind', 'meter'),
      );
      const [existing, houses] = await Promise.all([
        all<{ id: string; household_id: string | null }>((from, to) =>
          db.from('meter_readings').select('id, household_id').eq('collection_id', collectionId).order('id').range(from, to),
        ),
        householdIds(groupId),
      ]);
      const idByHouse = new Map(existing.flatMap((r) => (r.household_id ? [[r.household_id, r.id] as const] : [])));
      const toDelete: string[] = [];
      const toUpdate: {
        id: string;
        group_id: string;
        collection_id: string;
        household_id: string;
        house_no: string;
        prev: number | null;
        curr: number | null;
      }[] = [];
      const toInsert: {
        group_id: string;
        collection_id: string;
        household_id: string;
        house_no: string;
        prev: number | null;
        curr: number | null;
      }[] = [];
      for (const r of value.readings) {
        if (!houses.has(r.householdId)) continue;
        const existingId = idByHouse.get(r.householdId);
        if (r.prev === null && r.curr === null) {
          if (existingId) toDelete.push(existingId);
          continue;
        }
        const base = {
          group_id: groupId,
          collection_id: collectionId,
          household_id: r.householdId,
          house_no: r.houseNo,
          prev: r.prev,
          curr: r.curr,
        };
        if (existingId) toUpdate.push({ id: existingId, ...base });
        else toInsert.push(base);
      }
      if (toDelete.length > 0) {
        await run(db.from('meter_readings').delete().in('id', toDelete).eq('group_id', groupId));
      }
      if (toUpdate.length > 0) {
        await run(db.from('meter_readings').upsert(toUpdate, { onConflict: 'id' }));
      }
      if (toInsert.length > 0) {
        await run(db.from('meter_readings').insert(toInsert));
      }
    },
    async recordPayment(groupId, collectionId, householdId, input, clientId) {
      await allow(groupId, 'payment.record');
      const value = paymentSchema.parse(input);
      return (await run(
        db.rpc('record_payment_atomic', {
          p_group_id: groupId,
          p_collection_id: collectionId,
          p_household_id: householdId,
          p_amount: value.amount,
          p_method: value.method,
          p_paid_on: value.paidOn,
          p_client_id: clientId ?? null,
        }),
      )) as string;
    },
    async editPayment(groupId, collectionId, paymentId, input) {
      await allow(groupId, 'payment.record');
      const value = paymentSchema.parse(input);
      await run(
        db
          .from('payments')
          .update({ amount: value.amount, method: value.method, paid_on: value.paidOn })
          .eq('id', paymentId)
          .eq('collection_id', collectionId),
      );
    },
    async removePayment(groupId, collectionId, paymentId) {
      await allow(groupId, 'payment.record');
      await run(db.from('payments').delete().eq('id', paymentId).eq('collection_id', collectionId));
    },
    async setExempt(groupId, collectionId, householdId, exempt) {
      await allow(groupId, 'payment.record');
      if (!exempt) {
        await run(db.from('exemptions').delete().eq('collection_id', collectionId).eq('household_id', householdId));
        return;
      }
      await run(
        db
          .from('exemptions')
          .upsert(
            { group_id: groupId, collection_id: collectionId, household_id: householdId, marked_by: await myId() },
            { onConflict: 'collection_id,household_id', ignoreDuplicates: true },
          ),
      );
    },
    async listExpenses(groupId) {
      const rows = await all<ExpenseRow>((from, to) =>
        db
          .from('expenses')
          .select(EXPENSE_COLUMNS)
          .eq('group_id', groupId)
          .order('spent_on', { ascending: false })
          .order('created_at', { ascending: false })
          .range(from, to),
      );
      return rows.map((r) => toExpense(r, photoUrl));
    },
    async createExpense(groupId, input) {
      await allow(groupId, 'expense.record');
      const value = expenseSchema.parse(input);
      return insertExpense(groupId, value);
    },
    async editExpense(groupId, expenseId, input) {
      await allow(groupId, 'expense.edit');
      const value = expenseSchema.parse(input);
      await run(
        db
          .from('expenses')
          .update({ amount: value.amount, note: value.note, spent_on: value.spentOn })
          .eq('id', expenseId)
          .eq('group_id', groupId),
      );
    },
    async addExpensePhoto(groupId, expenseId, dataUrl, clientId) {
      await allow(groupId, 'expense.record');
      const row = (await run(
        db.from('expenses').select('photo_paths').eq('id', expenseId).eq('group_id', groupId).maybeSingle(),
      )) as { photo_paths: string[] } | null;
      if (!row) fail('not_found');
      const photo = decodeDataUrl(dataUrl);
      // The folder is the group: only its people may put photos there (supabase/migrations).
      const path = `${groupId}/${expenseId}/${clientId}.${photo.ext}`;
      if (row.photo_paths.includes(path)) return;
      if (row.photo_paths.length >= LIMITS.photosPerExpense) fail('limit_photos');
      const upload = await db.storage.from(RECEIPTS).upload(path, photo.bytes, { contentType: photo.type });
      // A retry after a lost answer finds the photo already there; that is fine.
      if (upload.error && !/exists|duplicate/i.test(upload.error.message)) throw new Error(upload.error.message);
      await run(db.rpc('append_expense_photo', { p_group_id: groupId, p_expense_id: expenseId, p_path: path }));
    },
    async deleteExpense(groupId, expenseId) {
      await allow(groupId, 'expense.delete');
      // The photos stay in the store, so Undo can put the expense back as it was.
      await run(db.from('expenses').delete().eq('id', expenseId).eq('group_id', groupId));
    },
    async restoreExpense(groupId, expense) {
      await allow(groupId, 'expense.delete');
      await insertExpense(groupId, { ...expense, photoPaths: expense.photos.map(photoPath) });
    },

    async listNotices(groupId) {
      const [rows, acks, count] = await Promise.all([
        run(db.from('notices').select(NOTICE_COLUMNS).eq('group_id', groupId).order('created_at', { ascending: false })) as Promise<
          NoticeRow[]
        >,
        all<{ notice_id: string }>((from, to) =>
          db.from('acknowledgements').select('notice_id').eq('group_id', groupId).order('id').range(from, to),
        ),
        householdCount(groupId),
      ]);
      return rows.map(
        (row): NoticeSummary => ({
          ...toNotice(row),
          ackCount: acks.filter((a) => a.notice_id === row.id).length,
          householdCount: count,
        }),
      );
    },
    async getNotice(groupId, noticeId) {
      const row = (await run(
        db.from('notices').select(NOTICE_COLUMNS).eq('id', noticeId).eq('group_id', groupId).maybeSingle(),
      )) as NoticeRow | null;
      if (!row) fail('not_found');
      const acks = await all<{ household_id: string; created_at: string; method: 'self' | 'in_person' }>((from, to) =>
        db
          .from('acknowledgements')
          .select('household_id, created_at, method')
          .eq('notice_id', noticeId)
          .order('created_at')
          .range(from, to),
      );
      return {
        notice: toNotice(row),
        acks: acks.map((a) => ({ householdId: a.household_id, at: a.created_at, inPerson: a.method === 'in_person' })),
      };
    },
    async createNotice(groupId, input) {
      await allow(groupId, 'notice.create');
      const value = noticeSchema.parse(input);
      const row = (await run(
        db
          .from('notices')
          .insert({
            group_id: groupId,
            title: value.title,
            body: value.body,
            meeting_at: value.meetingAt,
            needs_ack: value.needsAck,
            posted_by: await myId(),
          })
          .select('id')
          .single(),
      )) as { id: string };
      return row.id;
    },
    async updateNotice(groupId, noticeId, input) {
      await allow(groupId, 'notice.edit');
      const value = noticeSchema.parse(input);
      await run(
        db
          .from('notices')
          .update({
            title: value.title,
            body: value.body,
            meeting_at: value.meetingAt,
            needs_ack: value.needsAck,
          })
          .eq('id', noticeId)
          .eq('group_id', groupId),
      );
    },
    async deleteNotice(groupId, noticeId) {
      await allow(groupId, 'notice.delete');
      await run(db.from('notices').delete().eq('id', noticeId).eq('group_id', groupId));
    },
    async setToldInPerson(groupId, noticeId, householdId, told) {
      await allow(groupId, 'notice.create');
      if (!told) {
        await run(
          db
            .from('acknowledgements')
            .delete()
            .eq('notice_id', noticeId)
            .eq('household_id', householdId)
            .eq('method', 'in_person'),
        );
        return;
      }
      // A house that already said "đã biết" itself keeps that answer.
      await run(
        db.from('acknowledgements').upsert(
          {
            group_id: groupId,
            notice_id: noticeId,
            household_id: householdId,
            method: 'in_person',
            recorded_by: await myId(),
          },
          { onConflict: 'notice_id,household_id', ignoreDuplicates: true },
        ),
      );
    },

    async getPublicPage(slug) {
      return toPublicPage(slug, await publicJson(slug), photoUrl);
    },
    async listPublicHouses(slug) {
      return publicHouses(await publicJson(slug));
    },
    async getPublicCollection(slug, collectionId) {
      return publicCollection(await publicJson(slug), collectionId) ?? fail('not_found');
    },
    async ackNotice(slug, noticeId, householdId, lastFour, consent) {
      const result = (await run(
        db.rpc('public_acknowledge', {
          p_slug: slug,
          p_notice_id: noticeId,
          p_household_id: householdId,
          p_last_four: lastFour,
          p_consent: consent,
          p_consent_version: CONSENT_VERSION,
        }),
      )) as { status: string; houseNo?: string; until?: string };
      return houseResult(result);
    },

    async listPolls(groupId) {
      const [rows, votes, count] = await Promise.all([
        run(db.from('polls').select(POLL_COLUMNS).eq('group_id', groupId).order('created_at', { ascending: false })) as Promise<
          PollRow[]
        >,
        all<{ poll_id: string; option: number }>((from, to) =>
          db.from('poll_votes').select('poll_id, option').eq('group_id', groupId).order('id').range(from, to),
        ),
        householdCount(groupId),
      ]);
      const today = todayIso();
      return rows.map((row): PollSummary => {
        const poll = toPoll(row);
        const own = votes.filter((v) => v.poll_id === row.id);
        return {
          ...poll,
          open: pollIsOpen(poll, today),
          counts: tallyVotes(poll.options.length, own),
          voteCount: own.length,
          householdCount: count,
        };
      });
    },
    async getPoll(groupId, pollId) {
      const row = (await run(
        db.from('polls').select(POLL_COLUMNS).eq('id', pollId).eq('group_id', groupId).maybeSingle(),
      )) as PollRow | null;
      if (!row) fail('not_found');
      const [votes, count] = await Promise.all([
        all<{ household_id: string | null; house_no: string; option: number; updated_at: string; method: string }>(
          (from, to) =>
            db
              .from('poll_votes')
              .select('household_id, house_no, option, updated_at, method')
              .eq('poll_id', pollId)
              .order('updated_at')
              .range(from, to),
        ),
        householdCount(groupId),
      ]);
      const poll = toPoll(row);
      return {
        poll: {
          ...poll,
          open: pollIsOpen(poll, todayIso()),
          counts: tallyVotes(poll.options.length, votes),
          voteCount: votes.length,
          householdCount: count,
        },
        votes: votes.map((v) => ({
          householdId: v.household_id,
          houseNo: v.house_no,
          option: v.option,
          at: v.updated_at,
          inPerson: v.method === 'in_person',
        })),
      };
    },
    async createPoll(groupId, input) {
      await allow(groupId, 'poll.create');
      const value = pollSchema.parse(input);
      const row = (await run(
        db
          .from('polls')
          .insert({
            group_id: groupId,
            question: value.question,
            note: value.note,
            options: value.options,
            closes_on: value.closesOn,
            show_results: value.showResults,
            created_by: await myId(),
          })
          .select('id')
          .single(),
      )) as { id: string };
      return row.id;
    },
    async setPollClosed(groupId, pollId, closed) {
      await allow(groupId, 'poll.manage');
      const row = (await run(db.from('polls').select('closes_on').eq('id', pollId).maybeSingle())) as {
        closes_on: string | null;
      } | null;
      if (!row) fail('not_found');
      // Opening a poll whose last day has passed also lifts the last day.
      const liftLastDay = !closed && row.closes_on !== null && row.closes_on < todayIso();
      await run(
        db
          .from('polls')
          .update({ closed_at: closed ? new Date().toISOString() : null, ...(liftLastDay ? { closes_on: null } : {}) })
          .eq('id', pollId)
          .eq('group_id', groupId),
      );
    },
    async recordVoteInPerson(groupId, pollId, householdId, option) {
      await allow(groupId, 'poll.manage');
      if (option === null) {
        await run(
          db.from('poll_votes').delete().eq('poll_id', pollId).eq('household_id', householdId).eq('method', 'in_person'),
        );
        return;
      }
      if (!Number.isInteger(option) || option < 0) fail('invalid_input');
      await run(
        db.from('poll_votes').upsert(
          {
            group_id: groupId,
            poll_id: pollId,
            household_id: householdId,
            house_no: '',
            option,
            method: 'in_person',
            recorded_by: await myId(),
          },
          { onConflict: 'poll_id,household_id' },
        ),
      );
    },
    async deletePoll(groupId, pollId) {
      await allow(groupId, 'poll.delete');
      await run(db.from('polls').delete().eq('id', pollId).eq('group_id', groupId));
    },
    async votePoll(slug, pollId, householdId, option, lastFour, consent): Promise<VoteResult> {
      const result = (await run(
        db.rpc('public_vote', {
          p_slug: slug,
          p_poll_id: pollId,
          p_household_id: householdId,
          p_option: option,
          p_last_four: lastFour,
          p_consent: consent,
          p_consent_version: CONSENT_VERSION,
        }),
      )) as { status: string; houseNo?: string; until?: string };
      return result.status === 'closed' ? { status: 'closed' } : houseResult(result);
    },

    async listRosters(groupId) {
      const rows = (await run(
        db.from('duty_rosters').select(ROSTER_COLUMNS).eq('group_id', groupId).order('created_at'),
      )) as RosterRow[];
      return rows.map(toRoster);
    },
    async saveRoster(groupId, rosterId, input) {
      await allow(groupId, 'duty.manage');
      const value = rosterSchema.parse(input);
      const fields = {
        name: value.name,
        start_on: value.startOn,
        every_weeks: value.everyWeeks,
        houses_per_turn: value.housesPerTurn,
        skip_ids: value.skipIds,
      };
      if (rosterId) {
        await run(db.from('duty_rosters').update(fields).eq('id', rosterId).eq('group_id', groupId));
        return rosterId;
      }
      const row = (await run(
        db
          .from('duty_rosters')
          .insert({ ...fields, group_id: groupId, created_by: await myId() })
          .select('id')
          .single(),
      )) as { id: string };
      return row.id;
    },
    async changeDutyTurn(groupId, rosterId, on, householdIds) {
      await allow(groupId, 'duty.manage');
      if (householdIds && (householdIds.length === 0 || householdIds.length > LIMITS.housesPerTurnMax)) {
        fail('invalid_input');
      }
      await run(
        db.rpc('set_duty_record', {
          p_group_id: groupId,
          p_roster_id: rosterId,
          p_column: 'changes',
          p_on: on,
          p_household_ids: householdIds,
        }),
      );
    },
    async setDutyDone(groupId, rosterId, on, householdIds) {
      await allow(groupId, 'duty.manage');
      await run(
        db.rpc('set_duty_record', {
          p_group_id: groupId,
          p_roster_id: rosterId,
          p_column: 'done',
          p_on: on,
          p_household_ids: householdIds,
        }),
      );
    },
    async deleteRoster(groupId, rosterId) {
      await allow(groupId, 'duty.delete');
      await run(db.from('duty_rosters').delete().eq('id', rosterId).eq('group_id', groupId));
    },
    async restoreRoster(groupId, roster) {
      await allow(groupId, 'duty.delete');
      await run(
        db.from('duty_rosters').insert({
          id: roster.id,
          group_id: groupId,
          name: roster.name,
          start_on: roster.startOn,
          every_weeks: roster.everyWeeks,
          houses_per_turn: roster.housesPerTurn,
          skip_ids: roster.skipIds,
          changes: roster.changes,
          done: roster.done,
          created_by: await myId(),
        }),
      );
    },

    async listFamilyEvents(groupId) {
      const rows = await all<FamilyEventRow>((from, to) =>
        db
          .from('family_events')
          .select(FAMILY_EVENT_COLUMNS)
          .eq('group_id', groupId)
          .order('happened_on', { ascending: false })
          .order('created_at', { ascending: false })
          .range(from, to),
      );
      return rows.map(toFamilyEvent);
    },
    async createFamilyEvent(groupId, input, expenseNote) {
      await allow(groupId, 'family.record');
      const { fromFund, ...value } = familyEventSchema.parse(input);
      if (fromFund && value.amount !== null) {
        await allow(groupId, 'expense.record');
        expenseSchema.parse({ amount: value.amount, note: expenseNote, spentOn: value.happenedOn });
      }
      return (await run(
        db.rpc('create_family_event_atomic', {
          p_group_id: groupId,
          p_kind: value.kind,
          p_household_id: value.householdId,
          p_happened_on: value.happenedOn,
          p_note: value.note,
          p_amount: value.amount,
          p_from_fund: fromFund && value.amount !== null,
          p_expense_note: expenseNote,
        }),
      )) as string;
    },
    async deleteFamilyEvent(groupId, eventId) {
      await allow(groupId, 'family.delete');
      const result = (await run(
        db.rpc('delete_family_event_atomic', { p_group_id: groupId, p_event_id: eventId }),
      )) as { event: FamilyEventRow; expense: ExpenseRow | null };
      return {
        event: toFamilyEvent(result.event),
        expense: result.expense ? toExpense(result.expense, photoUrl) : null,
      };
    },
    async restoreFamilyEvent(groupId, { event, expense }) {
      await allow(groupId, 'family.delete');
      if (expense) await insertExpense(groupId, { ...expense, photoPaths: expense.photos.map(photoPath) });
      await run(
        db.from('family_events').insert({
          id: event.id,
          group_id: groupId,
          kind: event.kind,
          household_id: event.householdId,
          house_no: event.houseNo,
          happened_on: event.happenedOn,
          note: event.note,
          amount: event.amount,
          expense_id: expense ? expense.id : null,
          recorded_by: await myId(),
        }),
      );
    },
  };
  return source;
}
