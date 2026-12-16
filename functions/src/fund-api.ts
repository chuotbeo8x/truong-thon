import { onCall } from 'firebase-functions/v2/https';

import {
  collectionSchema,
  expenseSchema,
  houseNumberKey,
  LIMITS,
  meterReadingsSchema,
  meterTemplateSchema,
  paymentSchema,
  sortByHouseNumber,
} from './_core';
import {
  db,
  deleteStoragePathSafe,
  fail,
  memberName,
  requireAuth,
  requireRole,
  storagePathFromUrl,
  sub,
  writeAuditLog,
} from './helpers';
import { rebuildPublicPage } from './public-snapshot';
import { sendGroupNotification } from './push';

function lastReadingFor(
  readings: { householdId: string | null; houseNo: string; prev: number | null; curr: number | null }[],
  h: { id: string; houseNo: string },
): number | null {
  const row =
    readings.find((r) => r.householdId === h.id) ??
    readings.find((r) => houseNumberKey(r.houseNo) === houseNumberKey(h.houseNo));
  return row ? (row.curr ?? row.prev) : null;
}

export const fundApi = onCall({ region: 'asia-southeast1', maxInstances: 10 }, async (req) => {
  const user = requireAuth(req);
  const data = (req.data ?? {}) as Record<string, unknown>;
  const op = data.op;

  switch (op) {
    case 'createCollection': {
      const groupId = String(data.groupId ?? '');
      const { groupSnap } = await requireRole(groupId, user.uid, 'collection.create');
      const parsed = collectionSchema.safeParse(data.input);
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;
      const now = new Date().toISOString();
      const ref = sub(groupId, 'collections').doc();
      await ref.set({
        name: v.name,
        kind: v.kind,
        fixedAmount: v.kind === 'fixed' ? v.fixedAmount : null,
        dueOn: v.dueOn,
        showAmounts: v.showAmounts,
        lockedAt: null,
        createdAt: now,
        createdBy: user.uid,
        meter: null,
      });
      await rebuildPublicPage(groupId);
      const g = groupSnap.data()!;
      await sendGroupNotification(groupId, {
        title: `${g.name}: Khoản thu mới`,
        body: v.name,
        url: `/t/${g.slug}/c/${ref.id}`,
        tag: `collection:${ref.id}`,
      });
      return { id: ref.id };
    }

    case 'deleteCollection': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      await requireRole(groupId, user.uid, 'collection.delete');
      const colRef = sub(groupId, 'collections').doc(collectionId);
      const colSnap = await colRef.get();
      if (!colSnap.exists) fail('not_found');
      if (colSnap.data()!.lockedAt) fail('collection_locked');

      const billPhotos = (colSnap.data()!.meter?.billPhotos as string[] | undefined) ?? [];
      const [paymentsSnap, exemptionsSnap] = await Promise.all([
        sub(groupId, 'payments').where('collectionId', '==', collectionId).get(),
        sub(groupId, 'exemptions').where('collectionId', '==', collectionId).get(),
      ]);
      const batch = db.batch();
      batch.delete(colRef);
      paymentsSnap.docs.forEach((d) => batch.delete(d.ref));
      exemptionsSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      await Promise.all([
        ...billPhotos.map((url) => deleteStoragePathSafe(storagePathFromUrl(url, groupId))),
        rebuildPublicPage(groupId),
      ]);
      return { ok: true };
    }

    case 'setCollectionLocked': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      const locked = Boolean(data.locked);
      await requireRole(groupId, user.uid, locked ? 'collection.lock' : 'collection.unlock');
      const colRef = sub(groupId, 'collections').doc(collectionId);
      const snap = await colRef.get();
      if (!snap.exists) fail('not_found');
      await colRef.update({ lockedAt: locked ? new Date().toISOString() : null });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'saveMeterTemplate': {
      const groupId = String(data.groupId ?? '');
      const templateId = data.templateId ? String(data.templateId) : null;
      await requireRole(groupId, user.uid, 'meter.template');
      const parsed = meterTemplateSchema.safeParse(data.input);
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;
      const templatesCol = sub(groupId, 'meterTemplates');

      if (templateId) {
        const ref = templatesCol.doc(templateId);
        const cur = await ref.get();
        if (!cur.exists) fail('not_found');
        await ref.update({
          name: v.name,
          unit: v.unit,
          charges: v.charges,
          initialReadings: v.initialReadings,
        });
        return { id: templateId };
      }

      const existing = await templatesCol.get();
      if (existing.size >= LIMITS.meterTemplatesPerGroup) fail('limit_meter_templates');
      const ref = templatesCol.doc();
      await ref.set({
        name: v.name,
        unit: v.unit,
        charges: v.charges,
        initialReadings: v.initialReadings,
        createdAt: new Date().toISOString(),
      });
      return { id: ref.id };
    }

    case 'createMeterMonth': {
      const groupId = String(data.groupId ?? '');
      const templateId = String(data.templateId ?? '');
      const rawName = String(data.name ?? '').trim();
      const { groupSnap } = await requireRole(groupId, user.uid, 'collection.create');
      if (!rawName) fail('invalid_input');

      const tplSnap = await sub(groupId, 'meterTemplates').doc(templateId).get();
      if (!tplSnap.exists) fail('not_found');
      const tpl = tplSnap.data()!;

      const [collectionsSnap, householdsSnap] = await Promise.all([
        sub(groupId, 'collections').get(),
        sub(groupId, 'households').get(),
      ]);
      const last = collectionsSnap.docs
        .map((d) => d.data())
        .filter((c) => c.meter?.templateId === templateId)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]?.meter as
        | { readings?: { householdId: string | null; houseNo: string; prev: number | null; curr: number | null }[] }
        | undefined;

      const households = sortByHouseNumber(
        householdsSnap.docs.map((d) => ({ id: d.id, houseNo: String(d.data().houseNo ?? '') })),
      );
      const initialReadings = (tpl.initialReadings as Record<string, number> | undefined) ?? {};
      const readings = households.map((h) => {
        const fromLast = last?.readings ? lastReadingFor(last.readings, h) : null;
        const fromInitial = typeof initialReadings[h.id] === 'number' ? initialReadings[h.id]! : null;
        return { householdId: h.id, houseNo: h.houseNo, prev: fromLast ?? fromInitial, curr: null };
      });

      const ref = sub(groupId, 'collections').doc();
      const name = rawName.slice(0, LIMITS.collectionNameMax);
      await ref.set({
        name,
        kind: 'meter',
        fixedAmount: null,
        dueOn: null,
        showAmounts: true,
        lockedAt: null,
        createdAt: new Date().toISOString(),
        createdBy: user.uid,
        meter: {
          templateId,
          unit: tpl.unit,
          charges: tpl.charges ?? [],
          billAmount: null,
          otherBills: null,
          billPhotos: [],
          readings,
        },
      });
      await rebuildPublicPage(groupId);
      const g = groupSnap.data()!;
      await sendGroupNotification(groupId, {
        title: `${g.name}: ${name}`,
        body: 'Đã mở kỳ thu theo chỉ số mới.',
        url: `/t/${g.slug}/c/${ref.id}`,
        tag: `collection:${ref.id}`,
      });
      return { id: ref.id };
    }

    case 'saveMeterReadings': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      await requireRole(groupId, user.uid, 'meter.read');
      const parsed = meterReadingsSchema.safeParse(data.input);
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;

      await db.runTransaction(async (tx) => {
        const colRef = sub(groupId, 'collections').doc(collectionId);
        const [colSnap, householdsSnap] = await Promise.all([tx.get(colRef), tx.get(sub(groupId, 'households'))]);
        if (!colSnap.exists || !colSnap.data()!.meter) fail('not_found');
        if (colSnap.data()!.lockedAt) fail('collection_locked');

        const houseMap = new Map(householdsSnap.docs.map((d) => [d.id, String(d.data().houseNo ?? '')]));
        const submittedIds = new Set(v.readings.map((r) => r.householdId).filter((id) => houseMap.has(id)));
        const currentReadings =
          (colSnap.data()!.meter.readings as {
            householdId: string | null;
            houseNo: string;
            prev: number | null;
            curr: number | null;
          }[]) ?? [];

        const keptLeft = currentReadings.filter((r) => !r.householdId || !submittedIds.has(r.householdId));
        const typed = v.readings.flatMap((r) => {
          if (r.prev === null && r.curr === null) return [];
          const houseNo = houseMap.get(r.householdId);
          return houseNo ? [{ householdId: r.householdId, houseNo, prev: r.prev, curr: r.curr }] : [];
        });

        tx.update(colRef, {
          'meter.billAmount': v.billAmount,
          'meter.otherBills': v.otherBills,
          'meter.readings': [...keptLeft, ...typed],
        });
      });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'addCollectionBillPhoto': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      const photoUrl = String(data.photoUrl ?? '').trim();
      const storagePath = data.storagePath ? String(data.storagePath) : storagePathFromUrl(photoUrl, groupId);
      const clientId = String(data.clientId ?? '').trim();
      await requireRole(groupId, user.uid, 'meter.read');
      if (!photoUrl) fail('invalid_input');

      try {
        await db.runTransaction(async (tx) => {
          const idemRef = clientId ? sub(groupId, 'idempotency').doc(`billPhoto_${clientId}`) : null;
          const colRef = sub(groupId, 'collections').doc(collectionId);
          const [idemSnap, colSnap] = await Promise.all([
            idemRef ? tx.get(idemRef) : Promise.resolve(null),
            tx.get(colRef),
          ]);
          if (idemSnap?.exists) return;
          if (!colSnap.exists || !colSnap.data()!.meter) fail('not_found');
          if (colSnap.data()!.lockedAt) fail('collection_locked');

          const photos = (colSnap.data()!.meter.billPhotos as string[] | undefined) ?? [];
          if (photos.includes(photoUrl)) return;
          if (photos.length >= LIMITS.photosPerExpense) fail('limit_photos');

          tx.update(colRef, { 'meter.billPhotos': [...photos, photoUrl] });
          if (idemRef) tx.set(idemRef, { photoUrl, at: new Date().toISOString() });
        });
      } catch (err) {
        await deleteStoragePathSafe(storagePath);
        throw err;
      }
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'removeCollectionBillPhoto': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      const photoUrl = String(data.photoUrl ?? '').trim();
      await requireRole(groupId, user.uid, 'meter.read');
      if (!photoUrl) fail('invalid_input');

      await db.runTransaction(async (tx) => {
        const colRef = sub(groupId, 'collections').doc(collectionId);
        const colSnap = await tx.get(colRef);
        if (!colSnap.exists || !colSnap.data()!.meter) fail('not_found');
        if (colSnap.data()!.lockedAt) fail('collection_locked');
        const photos = (colSnap.data()!.meter.billPhotos as string[] | undefined) ?? [];
        tx.update(colRef, { 'meter.billPhotos': photos.filter((u) => u !== photoUrl) });
      });
      await Promise.all([deleteStoragePathSafe(storagePathFromUrl(photoUrl, groupId)), rebuildPublicPage(groupId)]);
      return { ok: true };
    }

    case 'recordPayment': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      const householdId = String(data.householdId ?? '');
      const clientId = data.clientId ? String(data.clientId).trim() : null;
      await requireRole(groupId, user.uid, 'payment.record');
      const parsed = paymentSchema.safeParse(data.input);
      if (!parsed.success || !householdId) fail('invalid_input');
      const v = parsed.data;
      const actorName = (await memberName(groupId, user.uid)) || user.name;

      const paymentId = await db.runTransaction(async (tx) => {
        const idemRef = clientId ? sub(groupId, 'idempotency').doc(`payment_${clientId}`) : null;
        const colRef = sub(groupId, 'collections').doc(collectionId);
        const houseRef = sub(groupId, 'households').doc(householdId);
        const dupQuery = sub(groupId, 'payments')
          .where('collectionId', '==', collectionId)
          .where('householdId', '==', householdId)
          .limit(1);
        const exemptRef = sub(groupId, 'exemptions').doc(`${collectionId}_${householdId}`);

        const [idemSnap, colSnap, houseSnap, dupSnap, exemptSnap] = await Promise.all([
          idemRef ? tx.get(idemRef) : Promise.resolve(null),
          tx.get(colRef),
          tx.get(houseRef),
          tx.get(dupQuery),
          tx.get(exemptRef),
        ]);

        if (idemSnap?.exists) return String(idemSnap.data()!.paymentId);
        if (!colSnap.exists) fail('not_found');
        if (colSnap.data()!.lockedAt) fail('collection_locked');
        if (!houseSnap.exists) fail('not_found');
        if (!dupSnap.empty) fail('payments_one_per_household');

        const pRef = sub(groupId, 'payments').doc();
        const now = new Date().toISOString();
        const docData = {
          collectionId,
          householdId,
          houseNo: String(houseSnap.data()!.houseNo ?? ''),
          amount: v.amount,
          method: v.method,
          paidOn: v.paidOn,
          recordedBy: user.uid,
          recordedByName: actorName,
          recordedAt: now,
          edits: [],
          clientId,
        };
        tx.set(pRef, docData);
        if (exemptSnap.exists) tx.delete(exemptRef);
        if (idemRef) tx.set(idemRef, { paymentId: pRef.id, at: now });
        await writeAuditLog(tx, groupId, user.uid, 'payments', pRef.id, 'insert', null, docData);
        return pRef.id;
      });

      await rebuildPublicPage(groupId);
      return { id: paymentId };
    }

    case 'editPayment': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      const paymentId = String(data.paymentId ?? '');
      await requireRole(groupId, user.uid, 'payment.record');
      const parsed = paymentSchema.safeParse(data.input);
      if (!parsed.success || !paymentId) fail('invalid_input');
      const v = parsed.data;
      const actorName = (await memberName(groupId, user.uid)) || user.name;

      await db.runTransaction(async (tx) => {
        const colRef = sub(groupId, 'collections').doc(collectionId);
        const pRef = sub(groupId, 'payments').doc(paymentId);
        const [colSnap, pSnap] = await Promise.all([tx.get(colRef), tx.get(pRef)]);
        if (!colSnap.exists || !pSnap.exists || pSnap.data()!.collectionId !== collectionId) fail('not_found');
        if (colSnap.data()!.lockedAt) fail('collection_locked');

        const old = pSnap.data()!;
        const edits = Array.isArray(old.edits) ? [...old.edits] : [];
        if (old.amount !== v.amount) {
          edits.push({
            at: new Date().toISOString(),
            by: actorName,
            fromAmount: Number(old.amount),
            toAmount: v.amount,
          });
        }
        const next = {
          ...old,
          amount: v.amount,
          method: v.method,
          paidOn: v.paidOn,
          edits,
        };
        tx.update(pRef, { amount: v.amount, method: v.method, paidOn: v.paidOn, edits });
        await writeAuditLog(tx, groupId, user.uid, 'payments', paymentId, 'update', old, next);
      });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'removePayment': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      const paymentId = String(data.paymentId ?? '');
      await requireRole(groupId, user.uid, 'payment.record');
      if (!paymentId) fail('invalid_input');

      await db.runTransaction(async (tx) => {
        const colRef = sub(groupId, 'collections').doc(collectionId);
        const pRef = sub(groupId, 'payments').doc(paymentId);
        const [colSnap, pSnap] = await Promise.all([tx.get(colRef), tx.get(pRef)]);
        if (!colSnap.exists || !pSnap.exists || pSnap.data()!.collectionId !== collectionId) fail('not_found');
        if (colSnap.data()!.lockedAt) fail('collection_locked');

        tx.delete(pRef);
        await writeAuditLog(tx, groupId, user.uid, 'payments', paymentId, 'delete', pSnap.data(), null);
      });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'setExempt': {
      const groupId = String(data.groupId ?? '');
      const collectionId = String(data.collectionId ?? '');
      const householdId = String(data.householdId ?? '');
      const exempt = Boolean(data.exempt);
      await requireRole(groupId, user.uid, 'payment.record');
      if (!collectionId || !householdId) fail('invalid_input');

      await db.runTransaction(async (tx) => {
        const colSnap = await tx.get(sub(groupId, 'collections').doc(collectionId));
        if (!colSnap.exists) fail('not_found');
        if (colSnap.data()!.lockedAt) fail('collection_locked');
        const exRef = sub(groupId, 'exemptions').doc(`${collectionId}_${householdId}`);
        if (exempt) tx.set(exRef, { collectionId, householdId, at: new Date().toISOString() });
        else tx.delete(exRef);
      });
      return { ok: true };
    }

    case 'createExpense': {
      const groupId = String(data.groupId ?? '');
      await requireRole(groupId, user.uid, 'expense.record');
      const parsed = expenseSchema.safeParse(data.input);
      if (!parsed.success) fail('invalid_input');
      const v = parsed.data;
      const eRef = sub(groupId, 'expenses').doc();
      const docData = {
        ...v,
        photos: [],
        recordedBy: user.uid,
        createdAt: new Date().toISOString(),
      };
      await db.runTransaction(async (tx) => {
        tx.set(eRef, docData);
        await writeAuditLog(tx, groupId, user.uid, 'expenses', eRef.id, 'insert', null, docData);
      });
      await rebuildPublicPage(groupId);
      return { id: eRef.id };
    }

    case 'editExpense': {
      const groupId = String(data.groupId ?? '');
      const expenseId = String(data.expenseId ?? '');
      await requireRole(groupId, user.uid, 'expense.edit');
      const parsed = expenseSchema.safeParse(data.input);
      if (!parsed.success || !expenseId) fail('invalid_input');
      const v = parsed.data;
      await db.runTransaction(async (tx) => {
        const eRef = sub(groupId, 'expenses').doc(expenseId);
        const snap = await tx.get(eRef);
        if (!snap.exists) fail('not_found');
        const old = snap.data()!;
        tx.update(eRef, v);
        await writeAuditLog(tx, groupId, user.uid, 'expenses', expenseId, 'update', old, { ...old, ...v });
      });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'addExpensePhoto': {
      const groupId = String(data.groupId ?? '');
      const expenseId = String(data.expenseId ?? '');
      const photoUrl = String(data.photoUrl ?? '').trim();
      const storagePath = data.storagePath ? String(data.storagePath) : storagePathFromUrl(photoUrl, groupId);
      const clientId = String(data.clientId ?? '').trim();
      await requireRole(groupId, user.uid, 'expense.record');
      if (!photoUrl || !expenseId) fail('invalid_input');

      try {
        await db.runTransaction(async (tx) => {
          const idemRef = clientId ? sub(groupId, 'idempotency').doc(`photo_${clientId}`) : null;
          const eRef = sub(groupId, 'expenses').doc(expenseId);
          const [idemSnap, eSnap] = await Promise.all([
            idemRef ? tx.get(idemRef) : Promise.resolve(null),
            tx.get(eRef),
          ]);
          if (idemSnap?.exists) return;
          if (!eSnap.exists) fail('not_found');
          const photos = (eSnap.data()!.photos as string[] | undefined) ?? [];
          if (photos.includes(photoUrl)) return;
          if (photos.length >= LIMITS.photosPerExpense) fail('limit_photos');
          tx.update(eRef, { photos: [...photos, photoUrl] });
          if (idemRef) tx.set(idemRef, { photoUrl, at: new Date().toISOString() });
        });
      } catch (err) {
        await deleteStoragePathSafe(storagePath);
        throw err;
      }
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'deleteExpense': {
      const groupId = String(data.groupId ?? '');
      const expenseId = String(data.expenseId ?? '');
      await requireRole(groupId, user.uid, 'expense.delete');
      if (!expenseId) fail('invalid_input');
      await db.runTransaction(async (tx) => {
        const eRef = sub(groupId, 'expenses').doc(expenseId);
        const snap = await tx.get(eRef);
        if (!snap.exists) fail('not_found');
        tx.delete(eRef);
        await writeAuditLog(tx, groupId, user.uid, 'expenses', expenseId, 'delete', snap.data(), null);
      });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'restoreExpense': {
      const groupId = String(data.groupId ?? '');
      const expense = (data.expense ?? {}) as Record<string, unknown>;
      const expenseId = String(expense.id ?? '');
      await requireRole(groupId, user.uid, 'expense.delete');
      const parsed = expenseSchema.safeParse({
        amount: expense.amount,
        note: expense.note,
        spentOn: expense.spentOn,
      });
      if (!parsed.success || !expenseId) fail('invalid_input');
      const photos = Array.isArray(expense.photos)
        ? (expense.photos as string[]).slice(0, LIMITS.photosPerExpense)
        : [];
      await db.runTransaction(async (tx) => {
        const eRef = sub(groupId, 'expenses').doc(expenseId);
        const snap = await tx.get(eRef);
        if (snap.exists) return;
        const docData = {
          ...parsed.data,
          photos,
          recordedBy: user.uid,
          createdAt: new Date().toISOString(),
        };
        tx.set(eRef, docData);
        await writeAuditLog(tx, groupId, user.uid, 'expenses', expenseId, 'insert', null, docData);
      });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    default:
      fail('invalid_input');
  }
});
