import { onCall } from 'firebase-functions/v2/https';

import {
  expenseSchema,
  familyEventSchema,
  LIMITS,
  noticeSchema,
  pollSchema,
  rosterSchema,
} from './_core';
import { db, fail, requireAuth, requireRole, sub, writeAuditLog } from './helpers';
import { rebuildPublicPage } from './public-snapshot';
import { sendGroupNotification } from './push';

export const communityApi = onCall({ region: 'asia-southeast1', maxInstances: 10 }, async (req) => {
  const user = requireAuth(req);
  const data = (req.data ?? {}) as Record<string, unknown>;
  const op = data.op;

  switch (op) {
    case 'createNotice': {
      const groupId = String(data.groupId ?? '');
      const { groupSnap } = await requireRole(groupId, user.uid, 'notice.create');
      const parsed = noticeSchema.safeParse(data.input);
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;
      const ref = sub(groupId, 'notices').doc();
      await ref.set({
        ...v,
        createdAt: new Date().toISOString(),
        editCount: 0,
        editedAt: null,
        createdBy: user.uid,
      });
      await rebuildPublicPage(groupId);
      const g = groupSnap.data()!;
      await sendGroupNotification(groupId, {
        title: `${g.name}: ${v.title}`,
        body: v.body ? v.body.slice(0, 120) : 'Có thông báo mới cho các nhà.',
        url: `/t/${g.slug}/n/${ref.id}`,
        tag: `notice:${ref.id}`,
      });
      return { id: ref.id };
    }

    case 'updateNotice': {
      const groupId = String(data.groupId ?? '');
      const noticeId = String(data.noticeId ?? '');
      await requireRole(groupId, user.uid, 'notice.edit');
      const parsed = noticeSchema.safeParse(data.input);
      if (!parsed.success || !noticeId) fail('invalid_input');
      const ref = sub(groupId, 'notices').doc(noticeId);
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) fail('not_found');
        const editCount = Number(snap.data()!.editCount ?? 0) + 1;
        tx.update(ref, { ...parsed.data, editCount, editedAt: new Date().toISOString() });
      });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'deleteNotice': {
      const groupId = String(data.groupId ?? '');
      const noticeId = String(data.noticeId ?? '');
      await requireRole(groupId, user.uid, 'notice.delete');
      const ref = sub(groupId, 'notices').doc(noticeId);
      const snap = await ref.get();
      if (!snap.exists) fail('not_found');
      const acksSnap = await sub(groupId, 'acks').where('noticeId', '==', noticeId).get();
      const batch = db.batch();
      batch.delete(ref);
      acksSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'setToldInPerson': {
      const groupId = String(data.groupId ?? '');
      const noticeId = String(data.noticeId ?? '');
      const householdId = String(data.householdId ?? '');
      const told = Boolean(data.told);
      await requireRole(groupId, user.uid, 'notice.create');
      if (!noticeId || !householdId) fail('invalid_input');

      const ackRef = sub(groupId, 'acks').doc(`${noticeId}_${householdId}`);
      const changed = await db.runTransaction(async (tx) => {
        const [nSnap, hSnap, aSnap] = await Promise.all([
          tx.get(sub(groupId, 'notices').doc(noticeId)),
          tx.get(sub(groupId, 'households').doc(householdId)),
          tx.get(ackRef),
        ]);
        if (!nSnap.exists || !hSnap.exists) fail('not_found');
        if (aSnap.exists && !aSnap.data()!.inPerson) return false;
        if (told) {
          tx.set(ackRef, { noticeId, householdId, at: new Date().toISOString(), inPerson: true });
          return true;
        }
        if (aSnap.exists) {
          tx.delete(ackRef);
          return true;
        }
        return false;
      });
      if (changed) await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'createPoll': {
      const groupId = String(data.groupId ?? '');
      const { groupSnap } = await requireRole(groupId, user.uid, 'poll.create');
      const parsed = pollSchema.safeParse(data.input);
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;
      const ref = sub(groupId, 'polls').doc();
      await ref.set({
        ...v,
        closedAt: null,
        createdAt: new Date().toISOString(),
        createdBy: user.uid,
      });
      await rebuildPublicPage(groupId);
      const g = groupSnap.data()!;
      await sendGroupNotification(groupId, {
        title: `${g.name}: Lấy ý kiến`,
        body: v.question.slice(0, 120),
        url: `/t/${g.slug}/p/${ref.id}`,
        tag: `poll:${ref.id}`,
      });
      return { id: ref.id };
    }

    case 'setPollClosed': {
      const groupId = String(data.groupId ?? '');
      const pollId = String(data.pollId ?? '');
      const closed = Boolean(data.closed);
      await requireRole(groupId, user.uid, 'poll.manage');
      const ref = sub(groupId, 'polls').doc(pollId);
      const snap = await ref.get();
      if (!snap.exists) fail('not_found');
      await ref.update({ closedAt: closed ? new Date().toISOString() : null });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'recordVoteInPerson': {
      const groupId = String(data.groupId ?? '');
      const pollId = String(data.pollId ?? '');
      const householdId = String(data.householdId ?? '');
      const option = data.option === null || data.option === undefined ? null : Number(data.option);
      await requireRole(groupId, user.uid, 'poll.manage');

      const [pollSnap, houseSnap] = await Promise.all([
        sub(groupId, 'polls').doc(pollId).get(),
        sub(groupId, 'households').doc(householdId).get(),
      ]);
      if (!pollSnap.exists || !houseSnap.exists) fail('not_found');
      const voteRef = sub(groupId, 'votes').doc(`${pollId}_${householdId}`);

      if (option === null) {
        await voteRef.delete();
      } else {
        const options = (pollSnap.data()!.options as string[]) ?? [];
        if (!Number.isInteger(option) || option < 0 || option >= options.length) fail('invalid_input');
        await voteRef.set({
          pollId,
          householdId,
          houseNo: String(houseSnap.data()!.houseNo ?? ''),
          option,
          at: new Date().toISOString(),
          inPerson: true,
        });
      }
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'deletePoll': {
      const groupId = String(data.groupId ?? '');
      const pollId = String(data.pollId ?? '');
      await requireRole(groupId, user.uid, 'poll.delete');
      const ref = sub(groupId, 'polls').doc(pollId);
      const snap = await ref.get();
      if (!snap.exists) fail('not_found');
      const votesSnap = await sub(groupId, 'votes').where('pollId', '==', pollId).get();
      const batch = db.batch();
      batch.delete(ref);
      votesSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'saveRoster': {
      const groupId = String(data.groupId ?? '');
      const rosterId = data.rosterId ? String(data.rosterId) : null;
      await requireRole(groupId, user.uid, 'duty.manage');
      const parsed = rosterSchema.safeParse(data.input);
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;
      const col = sub(groupId, 'rosters');

      if (rosterId) {
        const ref = col.doc(rosterId);
        const snap = await ref.get();
        if (!snap.exists) fail('not_found');
        await ref.update(v);
        await rebuildPublicPage(groupId);
        return { id: rosterId };
      }
      const existing = await col.get();
      if (existing.size >= LIMITS.rostersPerGroup) fail('limit_rosters');
      const ref = col.doc();
      await ref.set({ ...v, changes: [], done: [], createdAt: new Date().toISOString() });
      await rebuildPublicPage(groupId);
      return { id: ref.id };
    }

    case 'changeDutyTurn':
    case 'setDutyDone': {
      const groupId = String(data.groupId ?? '');
      const rosterId = String(data.rosterId ?? '');
      const on = String(data.on ?? '');
      const householdIds =
        data.householdIds === null || data.householdIds === undefined
          ? null
          : Array.isArray(data.householdIds)
            ? (data.householdIds as unknown[]).map(String)
            : fail('invalid_input');

      await requireRole(groupId, user.uid, 'duty.manage');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(on)) fail('invalid_input');
      if (op === 'changeDutyTurn' && householdIds !== null) {
        if (householdIds.length < 1 || householdIds.length > LIMITS.housesPerTurnMax) fail('invalid_input');
      }

      const field = op === 'changeDutyTurn' ? 'changes' : 'done';
      const ref = sub(groupId, 'rosters').doc(rosterId);
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) fail('not_found');
        const list = ((snap.data()![field] as { on: string; householdIds: string[] }[]) ?? []).filter(
          (r) => r.on !== on,
        );
        if (householdIds !== null) list.push({ on, householdIds });
        tx.update(ref, { [field]: list });
      });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'deleteRoster': {
      const groupId = String(data.groupId ?? '');
      const rosterId = String(data.rosterId ?? '');
      await requireRole(groupId, user.uid, 'duty.delete');
      const ref = sub(groupId, 'rosters').doc(rosterId);
      const snap = await ref.get();
      if (!snap.exists) fail('not_found');
      await ref.delete();
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'restoreRoster': {
      const groupId = String(data.groupId ?? '');
      const roster = (data.roster ?? {}) as Record<string, unknown>;
      const rosterId = String(roster.id ?? '');
      await requireRole(groupId, user.uid, 'duty.delete');
      const parsed = rosterSchema.safeParse({
        name: roster.name,
        startOn: roster.startOn,
        everyWeeks: roster.everyWeeks,
        housesPerTurn: roster.housesPerTurn,
        skipIds: roster.skipIds ?? [],
      });
      if (!parsed.success || !rosterId) fail('invalid_input');
      const ref = sub(groupId, 'rosters').doc(rosterId);
      const snap = await ref.get();
      if (!snap.exists) {
        await ref.set({
          ...parsed.data,
          changes: Array.isArray(roster.changes) ? roster.changes : [],
          done: Array.isArray(roster.done) ? roster.done : [],
          createdAt: typeof roster.createdAt === 'string' ? roster.createdAt : new Date().toISOString(),
        });
        await rebuildPublicPage(groupId);
      }
      return { ok: true };
    }

    case 'createFamilyEvent': {
      const groupId = String(data.groupId ?? '');
      const expenseNote = String(data.expenseNote ?? '').trim();
      await requireRole(groupId, user.uid, 'family.record');
      const parsed = familyEventSchema.safeParse(data.input);
      if (!parsed.success) fail('invalid_input');
      const { fromFund, ...v } = parsed.data;
      if (fromFund) await requireRole(groupId, user.uid, 'expense.record');

      const eventId = await db.runTransaction(async (tx) => {
        const houseSnap = await tx.get(sub(groupId, 'households').doc(v.householdId));
        if (!houseSnap.exists) fail('not_found');
        const houseNo = String(houseSnap.data()!.houseNo ?? '');
        const now = new Date().toISOString();

        let expenseId: string | null = null;
        if (fromFund && v.amount !== null) {
          const parsedExp = expenseSchema.safeParse({
            amount: v.amount,
            note: expenseNote,
            spentOn: v.happenedOn,
          });
          if (!parsedExp.success) fail('invalid_input');
          const eRef = sub(groupId, 'expenses').doc();
          expenseId = eRef.id;
          const expDoc = { ...parsedExp.data, photos: [], recordedBy: user.uid, createdAt: now };
          tx.set(eRef, expDoc);
          await writeAuditLog(tx, groupId, user.uid, 'expenses', eRef.id, 'insert', null, expDoc);
        }

        const fRef = sub(groupId, 'familyEvents').doc();
        tx.set(fRef, {
          ...v,
          houseNo,
          expenseId,
          recordedBy: user.uid,
          createdAt: now,
        });
        return fRef.id;
      });
      if (fromFund) await rebuildPublicPage(groupId);
      return { id: eventId };
    }

    case 'deleteFamilyEvent': {
      const groupId = String(data.groupId ?? '');
      const eventId = String(data.eventId ?? '');
      await requireRole(groupId, user.uid, 'family.delete');
      if (!eventId) fail('invalid_input');

      const removed = await db.runTransaction(async (tx) => {
        const fRef = sub(groupId, 'familyEvents').doc(eventId);
        const fSnap = await tx.get(fRef);
        if (!fSnap.exists) fail('not_found');
        const ev = fSnap.data()!;
        let exp: Record<string, unknown> | null = null;
        if (ev.expenseId) {
          const eRef = sub(groupId, 'expenses').doc(String(ev.expenseId));
          const eSnap = await tx.get(eRef);
          if (eSnap.exists) {
            const eData = eSnap.data()!;
            exp = {
              id: eSnap.id,
              amount: Number(eData.amount),
              note: String(eData.note ?? ''),
              spentOn: String(eData.spentOn ?? ''),
              photos: Array.isArray(eData.photos) ? eData.photos : [],
            };
            tx.delete(eRef);
            await writeAuditLog(tx, groupId, user.uid, 'expenses', eSnap.id, 'delete', eData, null);
          }
        }
        tx.delete(fRef);
        return {
          event: {
            id: fSnap.id,
            kind: ev.kind,
            householdId: ev.householdId ?? null,
            houseNo: String(ev.houseNo ?? ''),
            happenedOn: String(ev.happenedOn ?? ''),
            note: String(ev.note ?? ''),
            amount: ev.amount ?? null,
            expenseId: ev.expenseId ?? null,
            createdAt: String(ev.createdAt ?? ''),
          },
          expense: exp,
        };
      });
      if (removed.expense) await rebuildPublicPage(groupId);
      return removed;
    }

    case 'restoreFamilyEvent': {
      const groupId = String(data.groupId ?? '');
      const removed = (data.removed ?? {}) as { event?: Record<string, unknown>; expense?: Record<string, unknown> | null };
      const ev = removed.event;
      const exp = removed.expense;
      await requireRole(groupId, user.uid, 'family.delete');
      if (!ev || !ev.id) fail('invalid_input');

      await db.runTransaction(async (tx) => {
        const fRef = sub(groupId, 'familyEvents').doc(String(ev.id));
        const fSnap = await tx.get(fRef);
        if (!fSnap.exists) {
          tx.set(fRef, {
            kind: ev.kind,
            householdId: ev.householdId ?? null,
            houseNo: String(ev.houseNo ?? ''),
            happenedOn: String(ev.happenedOn ?? ''),
            note: String(ev.note ?? ''),
            amount: ev.amount ?? null,
            expenseId: ev.expenseId ?? null,
            recordedBy: user.uid,
            createdAt: String(ev.createdAt ?? new Date().toISOString()),
          });
        }
        if (exp && exp.id) {
          const eRef = sub(groupId, 'expenses').doc(String(exp.id));
          const eSnap = await tx.get(eRef);
          if (!eSnap.exists) {
            const docData = {
              amount: Number(exp.amount),
              note: String(exp.note ?? ''),
              spentOn: String(exp.spentOn ?? ''),
              photos: Array.isArray(exp.photos) ? exp.photos : [],
              recordedBy: user.uid,
              createdAt: new Date().toISOString(),
            };
            tx.set(eRef, docData);
            await writeAuditLog(tx, groupId, user.uid, 'expenses', eRef.id, 'insert', null, docData);
          }
        }
      });
      if (exp) await rebuildPublicPage(groupId);
      return { ok: true };
    }

    default:
      fail('invalid_input');
  }
});
