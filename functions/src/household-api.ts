import { FieldValue } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';

import { householdSchema, houseNumberKey, LIMITS, nextFreeHouseNo } from './_core';
import { db, fail, requireAuth, requireRole, sub } from './helpers';
import { rebuildPublicPage } from './public-snapshot';

export const householdApi = onCall({ region: 'asia-southeast1', maxInstances: 10 }, async (req) => {
  const user = requireAuth(req);
  const data = (req.data ?? {}) as Record<string, unknown>;
  const op = data.op;

  switch (op) {
    case 'saveHousehold': {
      const groupId = String(data.groupId ?? '');
      const householdId = data.householdId ? String(data.householdId) : null;
      const { groupSnap } = await requireRole(groupId, user.uid, householdId ? 'household.update' : 'household.create');
      if (!householdId && !groupSnap.data()?.householdNotice) fail('household_notice_needed');

      const rawInput = (data.input ?? {}) as Record<string, unknown>;
      const parsed = householdSchema.safeParse({
        houseNo: rawInput.houseNo,
        name: rawInput.name ?? '',
        phone: rawInput.phone ?? '',
        proxyPhone: rawInput.proxyPhone ?? '',
        note: rawInput.note ?? '',
      });
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;
      const key = houseNumberKey(v.houseNo);

      const householdsCol = sub(groupId, 'households');
      const now = new Date().toISOString();

      const saved = await db.runTransaction(async (tx) => {
        const allSnap = await tx.get(householdsCol);
        if (!householdId && allSnap.size >= LIMITS.householdsPerGroup) fail('limit_households');
        const duplicate = allSnap.docs.find(
          (d) => d.id !== householdId && houseNumberKey(String(d.data().houseNo ?? '')) === key,
        );
        if (duplicate) fail('households_house_no');

        if (householdId) {
          const ref = householdsCol.doc(householdId);
          const cur = await tx.get(ref);
          if (!cur.exists) fail('not_found');
          tx.update(ref, { ...v, updatedAt: now });
          return { id: householdId, oldHouseNo: String(cur.data()!.houseNo ?? ''), ...v };
        }
        const ref = householdsCol.doc();
        tx.set(ref, { ...v, createdAt: now, updatedAt: now });
        return { id: ref.id, oldHouseNo: null as string | null, ...v };
      });

      if (saved.oldHouseNo && saved.oldHouseNo !== v.houseNo) {
        const [payments, votes, events, collections] = await Promise.all([
          sub(groupId, 'payments').where('householdId', '==', saved.id).get(),
          sub(groupId, 'votes').where('householdId', '==', saved.id).get(),
          sub(groupId, 'familyEvents').where('householdId', '==', saved.id).get(),
          sub(groupId, 'collections').get(),
        ]);
        const batch = db.batch();
        payments.docs.forEach((d) => batch.update(d.ref, { houseNo: v.houseNo }));
        votes.docs.forEach((d) => batch.update(d.ref, { houseNo: v.houseNo }));
        events.docs.forEach((d) => batch.update(d.ref, { houseNo: v.houseNo }));
        collections.docs.forEach((cDoc) => {
          const meter = cDoc.data().meter as { readings?: { householdId: string | null; houseNo: string }[] } | null;
          if (meter?.readings?.some((r) => r.householdId === saved.id)) {
            batch.update(cDoc.ref, {
              'meter.readings': meter.readings.map((r) => (r.householdId === saved.id ? { ...r, houseNo: v.houseNo } : r)),
            });
          }
        });
        await batch.commit();
      }

      await rebuildPublicPage(groupId);
      const { oldHouseNo: _old, ...row } = saved;
      return row;
    }

    case 'deleteHousehold': {
      const groupId = String(data.groupId ?? '');
      const householdId = String(data.householdId ?? '');
      await requireRole(groupId, user.uid, 'household.delete');
      if (!householdId) fail('invalid_input');

      const houseRef = sub(groupId, 'households').doc(householdId);
      const houseSnap = await houseRef.get();
      if (!houseSnap.exists) fail('not_found');

      const [payments, votes, events, exemptions, acks, collections, rosters] = await Promise.all([
        sub(groupId, 'payments').where('householdId', '==', householdId).get(),
        sub(groupId, 'votes').where('householdId', '==', householdId).get(),
        sub(groupId, 'familyEvents').where('householdId', '==', householdId).get(),
        sub(groupId, 'exemptions').where('householdId', '==', householdId).get(),
        sub(groupId, 'acks').where('householdId', '==', householdId).get(),
        sub(groupId, 'collections').get(),
        sub(groupId, 'rosters').get(),
      ]);

      const batch = db.batch();
      batch.delete(houseRef);
      batch.delete(sub(groupId, 'ackAttempts').doc(householdId));
      batch.delete(sub(groupId, 'consents').doc(householdId));
      payments.docs.forEach((d) => batch.update(d.ref, { householdId: null }));
      votes.docs.forEach((d) => batch.update(d.ref, { householdId: null }));
      events.docs.forEach((d) => batch.update(d.ref, { householdId: null }));
      exemptions.docs.forEach((d) => batch.delete(d.ref));
      acks.docs.forEach((d) => batch.delete(d.ref));
      collections.docs.forEach((cDoc) => {
        const meter = cDoc.data().meter as { readings?: { householdId: string | null }[] } | null;
        if (meter?.readings?.some((r) => r.householdId === householdId)) {
          batch.update(cDoc.ref, {
            'meter.readings': meter.readings.map((r) => (r.householdId === householdId ? { ...r, householdId: null } : r)),
          });
        }
      });
      rosters.docs.forEach((rDoc) => {
        const skipIds = (rDoc.data().skipIds as string[] | undefined) ?? [];
        if (skipIds.includes(householdId)) {
          batch.update(rDoc.ref, { skipIds: FieldValue.arrayRemove(householdId) });
        }
      });
      await batch.commit();
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'restoreHousehold': {
      const groupId = String(data.groupId ?? '');
      const raw = (data.household ?? {}) as Record<string, unknown>;
      const householdId = String(raw.id ?? '');
      await requireRole(groupId, user.uid, 'household.delete');
      if (!householdId) fail('invalid_input');

      const parsed = householdSchema.safeParse({
        houseNo: raw.houseNo,
        name: raw.name ?? '',
        phone: raw.phone ?? '',
        proxyPhone: raw.proxyPhone ?? '',
        note: raw.note ?? '',
      });
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;
      const key = houseNumberKey(v.houseNo);

      await db.runTransaction(async (tx) => {
        const col = sub(groupId, 'households');
        const allSnap = await tx.get(col);
        const exists = allSnap.docs.find((d) => d.id === householdId);
        if (exists) return;
        if (allSnap.size >= LIMITS.householdsPerGroup) fail('limit_households');
        const dup = allSnap.docs.find((d) => houseNumberKey(String(d.data().houseNo ?? '')) === key);
        if (dup) fail('households_house_no');
        const now = new Date().toISOString();
        tx.set(col.doc(householdId), { ...v, createdAt: now, updatedAt: now });
      });

      const [paymentsSnap, votesSnap, eventsSnap, collectionsSnap] = await Promise.all([
        sub(groupId, 'payments').where('houseNo', '==', v.houseNo).get(),
        sub(groupId, 'votes').where('houseNo', '==', v.houseNo).get(),
        sub(groupId, 'familyEvents').where('houseNo', '==', v.houseNo).get(),
        sub(groupId, 'collections').get(),
      ]);

      const relinkBatch = db.batch();
      const paidCollectionIds = new Set(
        paymentsSnap.docs.filter((d) => d.data().householdId === householdId).map((d) => String(d.data().collectionId)),
      );
      for (const d of paymentsSnap.docs) {
        if (d.data().householdId === null) {
          const cid = String(d.data().collectionId);
          if (!paidCollectionIds.has(cid)) {
            paidCollectionIds.add(cid);
            relinkBatch.update(d.ref, { householdId });
          }
        }
      }

      const votedPollIds = new Set(
        votesSnap.docs.filter((d) => d.data().householdId === householdId).map((d) => String(d.data().pollId)),
      );
      for (const d of votesSnap.docs) {
        if (d.data().householdId === null) {
          const pid = String(d.data().pollId);
          if (!votedPollIds.has(pid)) {
            votedPollIds.add(pid);
            relinkBatch.update(d.ref, { householdId });
          }
        }
      }

      eventsSnap.docs.forEach((d) => {
        if (d.data().householdId === null) relinkBatch.update(d.ref, { householdId });
      });

      collectionsSnap.docs.forEach((cDoc) => {
        const meter = cDoc.data().meter as { readings?: { householdId: string | null; houseNo: string }[] } | null;
        if (!meter?.readings) return;
        let alreadyLinked = meter.readings.some((r) => r.householdId === householdId);
        let changed = false;
        const nextReadings = meter.readings.map((r) => {
          if (!alreadyLinked && r.householdId === null && r.houseNo === v.houseNo) {
            alreadyLinked = true;
            changed = true;
            return { ...r, householdId };
          }
          return r;
        });
        if (changed) relinkBatch.update(cDoc.ref, { 'meter.readings': nextReadings });
      });

      await relinkBatch.commit();
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'importHouseholds': {
      const groupId = String(data.groupId ?? '');
      const items = Array.isArray(data.items) ? (data.items as Record<string, unknown>[]) : [];
      const { groupSnap } = await requireRole(groupId, user.uid, 'household.create');
      if (!groupSnap.data()?.householdNotice) fail('household_notice_needed');

      const col = sub(groupId, 'households');
      const existingSnap = await col.get();
      const current = existingSnap.docs.map((d) => ({
        id: d.id,
        houseNo: String(d.data().houseNo ?? ''),
      }));
      const taken = current.map((h) => h.houseNo);
      const now = new Date().toISOString();

      const updates: { id: string; name: string; phone: string | null; proxyPhone: string | null }[] = [];
      const inserts: { houseNo: string; name: string; phone: string | null; proxyPhone: string | null; note: string }[] = [];

      for (const raw of items) {
        const parsed = householdSchema.safeParse({
          houseNo: raw.houseNo,
          name: raw.name ?? '',
          phone: raw.phone ?? '',
          proxyPhone: raw.proxyPhone ?? '',
          note: '',
        });
        if (!parsed.success) fail('invalid_input');
        const item = parsed.data;
        const choice = raw.choice as 'keepOld' | 'takeNew' | 'addBoth' | undefined;
        const existing = current.find((h) => houseNumberKey(h.houseNo) === houseNumberKey(item.houseNo));
        if (existing && choice === 'keepOld') continue;
        if (existing && choice === 'takeNew') {
          updates.push({ id: existing.id, name: item.name, phone: item.phone, proxyPhone: item.proxyPhone });
          continue;
        }
        const houseNo = existing ? nextFreeHouseNo(item.houseNo, taken) : item.houseNo;
        taken.push(houseNo);
        inserts.push({ ...item, houseNo });
      }

      if (current.length + inserts.length > LIMITS.householdsPerGroup) fail('limit_households');

      const ops: { apply: (b: FirebaseFirestore.WriteBatch) => void }[] = [
        ...updates.map((u) => ({
          apply: (b: FirebaseFirestore.WriteBatch) =>
            b.update(col.doc(u.id), { name: u.name, phone: u.phone, proxyPhone: u.proxyPhone, updatedAt: now }),
        })),
        ...inserts.map((ins) => ({
          apply: (b: FirebaseFirestore.WriteBatch) =>
            b.set(col.doc(), { ...ins, createdAt: now, updatedAt: now }),
        })),
      ];

      for (let i = 0; i < ops.length; i += 400) {
        const batch = db.batch();
        ops.slice(i, i + 400).forEach((o) => o.apply(batch));
        await batch.commit();
      }

      await rebuildPublicPage(groupId);
      return { added: inserts.length };
    }

    default:
      fail('invalid_input');
  }
});
