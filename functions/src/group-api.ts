import { FieldValue } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';

import { createGroupSchema, fundAccountSchema, groupSchema, LIMITS, memberNameSchema } from './_core';
import {
  db,
  fail,
  groupRef,
  memberName,
  randomSlug,
  randomToken,
  requireAuth,
  requireRole,
  sub,
} from './helpers';
import { rebuildPublicPage } from './public-snapshot';
import { removePushToken, savePushToken } from './push';

const KEEP_DELETED_DAYS = 30;
const INVITE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export const groupApi = onCall({ region: 'asia-southeast1', maxInstances: 10 }, async (req) => {
  const user = requireAuth(req);
  const data = (req.data ?? {}) as Record<string, unknown>;
  const op = data.op;

  switch (op) {
    case 'createGroup': {
      const existing = await db
        .collection('groups')
        .where('memberIds', 'array-contains', user.uid)
        .where('deletedAt', '==', null)
        .get();
      if (existing.size >= LIMITS.groupsPerUser) fail('limit_groups');

      const parsed = createGroupSchema.safeParse({
        name: data.name,
        area: data.area ?? '',
        code: data.code,
        bankBin: data.bankBin ?? '',
        accountNo: data.accountNo ?? '',
        accountName: data.accountName ?? '',
      });
      if (!parsed.success) fail('invalid_input');

      const v = parsed.data;
      const slug = randomSlug();
      const now = new Date().toISOString();
      const gRef = db.collection('groups').doc();
      const displayName =
        typeof data.displayName === 'string' && data.displayName.trim()
          ? data.displayName.trim().slice(0, LIMITS.nameMax)
          : user.name;

      const batch = db.batch();
      batch.set(gRef, {
        slug,
        name: v.name,
        area: v.area,
        code: v.code,
        bankBin: v.bankBin,
        accountNo: v.accountNo,
        accountName: v.accountName,
        leaderId: user.uid,
        memberIds: [user.uid],
        householdNotice: null,
        deletedAt: null,
        createdAt: now,
      });
      batch.set(sub(gRef.id, 'members').doc(user.uid), {
        userId: user.uid,
        role: 'leader',
        displayName,
        joinedAt: now,
      });
      await batch.commit();
      await rebuildPublicPage(gRef.id);

      return {
        id: gRef.id,
        slug,
        name: v.name,
        area: v.area,
        code: v.code,
        bankBin: v.bankBin,
        accountNo: v.accountNo,
        accountName: v.accountName,
        role: 'leader',
        householdCount: 0,
        householdNotice: null,
      };
    }

    case 'updateGroup': {
      const groupId = String(data.groupId ?? '');
      await requireRole(groupId, user.uid, 'group.edit');
      const parsed = groupSchema.safeParse({ name: data.name, area: data.area ?? '', code: data.code });
      if (!parsed.success) fail('invalid_input');
      await groupRef(groupId).update(parsed.data);
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'confirmHouseholdNotice': {
      const groupId = String(data.groupId ?? '');
      const { groupSnap } = await requireRole(groupId, user.uid, 'group.edit');
      if (groupSnap.data()?.householdNotice) return { ok: true };
      const byName = (await memberName(groupId, user.uid)) || user.name;
      await groupRef(groupId).update({
        householdNotice: { at: new Date().toISOString(), byName },
      });
      return { ok: true };
    }

    case 'updateFundAccount': {
      const groupId = String(data.groupId ?? '');
      await requireRole(groupId, user.uid, 'group.edit');
      const parsed = fundAccountSchema.safeParse({
        bankBin: data.bankBin,
        accountNo: data.accountNo,
        accountName: data.accountName,
      });
      if (!parsed.success) fail('invalid_input');
      await groupRef(groupId).update(parsed.data);
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'rotatePublicSlug': {
      const groupId = String(data.groupId ?? '');
      const { groupSnap } = await requireRole(groupId, user.uid, 'group.edit');
      const oldSlug = groupSnap.data()!.slug as string;
      const newSlug = randomSlug();
      await groupRef(groupId).update({ slug: newSlug });
      await Promise.all([
        db.collection('publicPages').doc(oldSlug).delete(),
        db.collection('slugIndex').doc(oldSlug).delete(),
        rebuildPublicPage(groupId),
      ]);
      return { slug: newSlug };
    }

    case 'deleteGroup': {
      const groupId = String(data.groupId ?? '');
      const typedName = String(data.typedName ?? '').trim();
      const { groupSnap } = await requireRole(groupId, user.uid, 'group.delete');
      const name = String(groupSnap.data()!.name ?? '').trim();
      if (typedName !== name) fail('confirm_name_mismatch');
      const slug = groupSnap.data()!.slug as string;

      await groupRef(groupId).update({ deletedAt: new Date().toISOString() });
      await db.collection('publicPages').doc(slug).delete();

      const pendingOffers = await db
        .collection('invitations')
        .where('groupId', '==', groupId)
        .where('kind', '==', 'leadership')
        .where('acceptedAt', '==', null)
        .get();
      if (!pendingOffers.empty) {
        const batch = db.batch();
        pendingOffers.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      return { ok: true };
    }

    case 'listDeletedGroups': {
      const snap = await db.collection('groups').where('leaderId', '==', user.uid).where('deletedAt', '!=', null).get();
      const now = Date.now();
      return snap.docs
        .map((d) => {
          const deletedAt = String(d.data().deletedAt);
          const purgeMs = new Date(deletedAt).getTime() + KEEP_DELETED_DAYS * DAY_MS;
          return {
            id: d.id,
            name: String(d.data().name ?? ''),
            deletedAt,
            purgeOn: new Date(purgeMs).toISOString(),
            purgeMs,
          };
        })
        .filter((g) => g.purgeMs > now)
        .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
        .map(({ purgeMs: _m, ...rest }) => rest);
    }

    case 'restoreGroup': {
      const groupId = String(data.groupId ?? '');
      const snap = await groupRef(groupId).get();
      if (!snap.exists) fail('not_found');
      const g = snap.data()!;
      if (g.leaderId !== user.uid || !g.deletedAt) fail('leader_only');
      const purgeMs = new Date(String(g.deletedAt)).getTime() + KEEP_DELETED_DAYS * DAY_MS;
      if (purgeMs <= Date.now()) fail('leader_only');
      await groupRef(groupId).update({ deletedAt: null });
      await rebuildPublicPage(groupId);
      return { ok: true };
    }

    case 'createInviteLink': {
      const groupId = String(data.groupId ?? '');
      await requireRole(groupId, user.uid, 'helper.invite');
      const token = randomToken();
      await db
        .collection('invitations')
        .doc(token)
        .set({
          token,
          groupId,
          kind: 'helper',
          targetUserId: null,
          createdBy: user.uid,
          acceptedBy: null,
          acceptedAt: null,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + INVITE_DAYS * DAY_MS).toISOString(),
        });
      return { token };
    }

    case 'acceptHelperInvite': {
      const token = String(data.token ?? '').trim();
      const parsed = memberNameSchema.safeParse({ displayName: data.displayName });
      if (!token || !parsed.success) fail('invalid_input');

      const groupId = await db.runTransaction(async (tx) => {
        const invRef = db.collection('invitations').doc(token);
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists) fail('invitation_invalid');
        const inv = invSnap.data()!;
        if (inv.kind !== 'helper' || inv.acceptedAt || new Date(String(inv.expiresAt)) <= new Date()) {
          fail('invitation_invalid');
        }
        const gId = String(inv.groupId);
        const gRef = groupRef(gId);
        const gSnap = await tx.get(gRef);
        if (!gSnap.exists || gSnap.data()?.deletedAt) fail('invitation_invalid');
        const memberIds = (gSnap.data()!.memberIds as string[]) ?? [];
        const already = memberIds.includes(user.uid);
        if (!already && memberIds.length - 1 >= LIMITS.helpersPerGroup) fail('limit_helpers');
        if (!already) {
          const userGroups = await tx.get(
            db.collection('groups').where('memberIds', 'array-contains', user.uid).where('deletedAt', '==', null),
          );
          if (userGroups.size >= LIMITS.groupsPerUser) fail('limit_groups');
        }

        if (!already) {
          tx.update(gRef, { memberIds: FieldValue.arrayUnion(user.uid) });
          tx.set(sub(gId, 'members').doc(user.uid), {
            userId: user.uid,
            role: 'helper',
            displayName: parsed.data.displayName,
            joinedAt: new Date().toISOString(),
          });
        }
        tx.delete(sub(gId, 'formerMembers').doc(user.uid));
        tx.update(invRef, { acceptedBy: user.uid, acceptedAt: new Date().toISOString() });
        return gId;
      });
      return { groupId };
    }

    case 'removeHelper': {
      const groupId = String(data.groupId ?? '');
      const helperId = String(data.helperId ?? '');
      await requireRole(groupId, user.uid, 'helper.remove');
      if (!helperId || helperId === user.uid) fail('invalid_input');

      await db.runTransaction(async (tx) => {
        const gRef = groupRef(groupId);
        const mRef = sub(groupId, 'members').doc(helperId);
        const mSnap = await tx.get(mRef);
        if (!mSnap.exists || mSnap.data()?.role !== 'helper') fail('not_a_helper');
        tx.update(gRef, { memberIds: FieldValue.arrayRemove(helperId) });
        tx.delete(mRef);
        tx.set(sub(groupId, 'formerMembers').doc(helperId), {
          userId: helperId,
          removedAt: new Date().toISOString(),
        });
      });

      const offers = await db
        .collection('invitations')
        .where('groupId', '==', groupId)
        .where('kind', '==', 'leadership')
        .where('targetUserId', '==', helperId)
        .where('acceptedAt', '==', null)
        .get();
      if (!offers.empty) {
        const batch = db.batch();
        offers.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      return { ok: true };
    }

    case 'restoreHelper': {
      const groupId = String(data.groupId ?? '');
      const helper = (data.helper ?? {}) as { id?: string; name?: string };
      const helperId = String(helper.id ?? '');
      const displayName = String(helper.name ?? '').slice(0, LIMITS.nameMax);
      await requireRole(groupId, user.uid, 'helper.remove');
      if (!helperId) fail('invalid_input');

      await db.runTransaction(async (tx) => {
        const gRef = groupRef(groupId);
        const gSnap = await tx.get(gRef);
        if (!gSnap.exists || gSnap.data()?.deletedAt) fail('not_found');
        const formerRef = sub(groupId, 'formerMembers').doc(helperId);
        const formerSnap = await tx.get(formerRef);
        if (!formerSnap.exists) fail('not_a_helper');
        const memberIds = (gSnap.data()!.memberIds as string[]) ?? [];
        const already = memberIds.includes(helperId);
        if (!already && memberIds.length - 1 >= LIMITS.helpersPerGroup) fail('limit_helpers');
        if (!already) {
          tx.update(gRef, { memberIds: FieldValue.arrayUnion(helperId) });
          tx.set(sub(groupId, 'members').doc(helperId), {
            userId: helperId,
            role: 'helper',
            displayName,
            joinedAt: new Date().toISOString(),
          });
        }
        tx.delete(formerRef);
      });
      return { ok: true };
    }

    case 'offerLeadership': {
      const groupId = String(data.groupId ?? '');
      const helperId = String(data.helperId ?? '');
      await requireRole(groupId, user.uid, 'group.transfer');
      const helperSnap = await sub(groupId, 'members').doc(helperId).get();
      if (!helperSnap.exists || helperSnap.data()?.role !== 'helper') fail('not_a_helper');

      const oldOffers = await db
        .collection('invitations')
        .where('groupId', '==', groupId)
        .where('kind', '==', 'leadership')
        .where('acceptedAt', '==', null)
        .get();
      const batch = db.batch();
      oldOffers.docs.forEach((d) => batch.delete(d.ref));

      const token = randomToken();
      const now = new Date().toISOString();
      batch.set(db.collection('invitations').doc(token), {
        token,
        groupId,
        kind: 'leadership',
        targetUserId: helperId,
        createdBy: user.uid,
        acceptedBy: null,
        acceptedAt: null,
        createdAt: now,
        expiresAt: new Date(Date.now() + INVITE_DAYS * DAY_MS).toISOString(),
      });
      await batch.commit();
      return {
        token,
        helper: { id: helperId, name: String(helperSnap.data()!.displayName ?? '') },
        createdAt: now,
      };
    }

    case 'cancelLeadershipOffer': {
      const groupId = String(data.groupId ?? '');
      await requireRole(groupId, user.uid, 'group.transfer');
      const offers = await db
        .collection('invitations')
        .where('groupId', '==', groupId)
        .where('kind', '==', 'leadership')
        .where('acceptedAt', '==', null)
        .get();
      if (!offers.empty) {
        const batch = db.batch();
        offers.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      return { ok: true };
    }

    case 'getLeadershipOffer': {
      const groupId = String(data.groupId ?? '');
      await requireRole(groupId, user.uid, 'group.transfer');
      const offers = await db
        .collection('invitations')
        .where('groupId', '==', groupId)
        .where('kind', '==', 'leadership')
        .where('acceptedAt', '==', null)
        .get();
      const valid = offers.docs
        .map((d) => d.data())
        .filter((o) => new Date(String(o.expiresAt)) > new Date())
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
      if (!valid) return null;
      const helperId = String(valid.targetUserId);
      const helperSnap = await sub(groupId, 'members').doc(helperId).get();
      if (!helperSnap.exists) return null;
      return {
        token: String(valid.token),
        helper: { id: helperId, name: String(helperSnap.data()!.displayName ?? '') },
        createdAt: String(valid.createdAt),
      };
    }

    case 'acceptLeadership': {
      const token = String(data.token ?? '').trim();
      if (!token) fail('invitation_invalid');
      const groupId = await db.runTransaction(async (tx) => {
        const invRef = db.collection('invitations').doc(token);
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists) fail('invitation_invalid');
        const inv = invSnap.data()!;
        if (
          inv.kind !== 'leadership' ||
          inv.acceptedAt ||
          new Date(String(inv.expiresAt)) <= new Date() ||
          inv.targetUserId !== user.uid
        ) {
          fail('invitation_invalid');
        }
        const gId = String(inv.groupId);
        const gRef = groupRef(gId);
        const gSnap = await tx.get(gRef);
        if (!gSnap.exists || gSnap.data()?.deletedAt) fail('invitation_invalid');
        const oldLeaderId = String(gSnap.data()!.leaderId);
        const targetMemberRef = sub(gId, 'members').doc(user.uid);
        const targetSnap = await tx.get(targetMemberRef);
        if (!targetSnap.exists || targetSnap.data()?.role !== 'helper') fail('invitation_invalid');

        tx.update(sub(gId, 'members').doc(oldLeaderId), { role: 'helper' });
        tx.update(targetMemberRef, { role: 'leader' });
        tx.update(gRef, { leaderId: user.uid });
        tx.update(invRef, { acceptedBy: user.uid, acceptedAt: new Date().toISOString() });
        return gId;
      });
      return { groupId };
    }

    case 'getGroupStatus': {
      const groupId = String(data.groupId ?? '');
      if (!groupId) return { status: 'not_found' };
      const gSnap = await groupRef(groupId).get();
      if (!gSnap.exists || gSnap.data()?.deletedAt) return { status: 'not_found' };
      const memberIds = (gSnap.data()!.memberIds as string[] | undefined) ?? [];
      if (memberIds.includes(user.uid)) return { status: 'member' };
      const former = await sub(groupId, 'formerMembers').doc(user.uid).get();
      return { status: former.exists ? 'removed' : 'not_found' };
    }

    case 'registerMemberPushToken': {
      const groupId = String(data.groupId ?? '');
      const token = String(data.token ?? '');
      await requireRole(groupId, user.uid, 'household.viewContact');
      await savePushToken(groupId, token, 'member', user.uid);
      return { ok: true };
    }

    case 'unregisterMemberPushToken': {
      const groupId = String(data.groupId ?? '');
      const token = String(data.token ?? '');
      await requireRole(groupId, user.uid, 'household.viewContact');
      await removePushToken(groupId, token);
      return { ok: true };
    }

    default:
      fail('invalid_input');
  }
});
