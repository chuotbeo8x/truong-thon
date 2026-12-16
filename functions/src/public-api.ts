import { onCall } from 'firebase-functions/v2/https';

import { pollIsOpen } from './_core';
import { db, fail, requireAuth, sub, todayIsoVietnam, verifyHouseFourDigits } from './helpers';
import { rebuildPublicPage } from './public-snapshot';
import { removePushToken, savePushToken } from './push';

async function groupIdForSlug(slug: string): Promise<string> {
  const clean = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
  if (!clean) fail('not_found');
  const idx = await db.collection('slugIndex').doc(clean).get();
  const groupId = idx.data()?.groupId as string | undefined;
  if (!groupId) fail('not_found');
  const gSnap = await db.collection('groups').doc(groupId).get();
  if (!gSnap.exists || gSnap.data()?.deletedAt || gSnap.data()?.slug !== clean) fail('not_found');
  return groupId;
}

export const publicApi = onCall({ region: 'asia-southeast1', maxInstances: 20 }, async (req) => {
  const data = (req.data ?? {}) as Record<string, unknown>;
  const op = data.op;

  switch (op) {
    case 'ackNotice': {
      const slug = String(data.slug ?? '');
      const noticeId = String(data.noticeId ?? '');
      const householdId = String(data.householdId ?? '');
      const lastFour = String(data.lastFour ?? '');
      const consent = Boolean(data.consent);

      const idx = await db.collection('slugIndex').doc(slug.trim().toLowerCase()).get();
      const groupId = idx.data()?.groupId as string | undefined;
      if (!groupId) fail('not_found');
      const gSnap = await db.collection('groups').doc(groupId).get();
      if (!gSnap.exists || gSnap.data()?.deletedAt) fail('not_found');

      const nSnap = await sub(groupId, 'notices').doc(noticeId).get();
      if (!nSnap.exists || !nSnap.data()?.needsAck) fail('not_found');

      const problem = await verifyHouseFourDigits(groupId, householdId, lastFour, consent);
      if (problem) {
        if (problem.status === 'notFound') fail('not_found');
        return problem;
      }

      const houseSnap = await sub(groupId, 'households').doc(householdId).get();
      if (!houseSnap.exists) fail('not_found');

      const ackId = `${noticeId}_${householdId}`;
      const ackRef = sub(groupId, 'acks').doc(ackId);
      const created = await db.runTransaction(async (tx) => {
        const cur = await tx.get(ackRef);
        if (cur.exists) return false;
        tx.set(ackRef, {
          noticeId,
          householdId,
          at: new Date().toISOString(),
          inPerson: false,
        });
        return true;
      });
      if (created) await rebuildPublicPage(groupId);
      return { status: 'ok', houseNo: String(houseSnap.data()!.houseNo ?? '') };
    }

    case 'votePoll': {
      const slug = String(data.slug ?? '');
      const pollId = String(data.pollId ?? '');
      const householdId = String(data.householdId ?? '');
      const option = Number(data.option);
      const lastFour = String(data.lastFour ?? '');
      const consent = Boolean(data.consent);

      const idx = await db.collection('slugIndex').doc(slug.trim().toLowerCase()).get();
      const groupId = idx.data()?.groupId as string | undefined;
      if (!groupId) fail('not_found');
      const gSnap = await db.collection('groups').doc(groupId).get();
      if (!gSnap.exists || gSnap.data()?.deletedAt) fail('not_found');

      const pSnap = await sub(groupId, 'polls').doc(pollId).get();
      if (!pSnap.exists) fail('not_found');
      const p = pSnap.data()!;
      const options = Array.isArray(p.options) ? (p.options as string[]) : [];
      if (
        !pollIsOpen(
          { closesOn: (p.closesOn as string | null) ?? null, closedAt: (p.closedAt as string | null) ?? null },
          todayIsoVietnam(),
        )
      ) {
        return { status: 'closed' };
      }
      if (!Number.isInteger(option) || option < 0 || option >= options.length) fail('invalid_input');

      const problem = await verifyHouseFourDigits(groupId, householdId, lastFour, consent);
      if (problem) {
        if (problem.status === 'notFound') fail('not_found');
        return problem;
      }

      const houseSnap = await sub(groupId, 'households').doc(householdId).get();
      if (!houseSnap.exists) fail('not_found');
      const houseNo = String(houseSnap.data()!.houseNo ?? '');

      await sub(groupId, 'votes').doc(`${pollId}_${householdId}`).set({
        pollId,
        householdId,
        houseNo,
        option,
        at: new Date().toISOString(),
        inPerson: false,
      });
      await rebuildPublicPage(groupId);
      return { status: 'ok', houseNo };
    }

    case 'registerPublicPushToken': {
      const slug = String(data.slug ?? '');
      const token = String(data.token ?? '');
      const groupId = await groupIdForSlug(slug);
      await savePushToken(groupId, token, 'public');
      return { ok: true };
    }

    case 'unregisterPublicPushToken': {
      const slug = String(data.slug ?? '');
      const token = String(data.token ?? '');
      const groupId = await groupIdForSlug(slug);
      await removePushToken(groupId, token);
      return { ok: true };
    }

    case 'getInvitationPreview': {
      const token = String(data.token ?? '').trim();
      if (!token) fail('invitation_invalid');
      const invSnap = await db.collection('invitations').doc(token).get();
      if (!invSnap.exists) fail('invitation_invalid');
      const inv = invSnap.data()!;
      if (inv.kind !== 'helper' || inv.acceptedAt || new Date(String(inv.expiresAt)) <= new Date()) {
        fail('invitation_invalid');
      }
      const gSnap = await db.collection('groups').doc(String(inv.groupId)).get();
      if (!gSnap.exists || gSnap.data()?.deletedAt) fail('invitation_invalid');
      const leaderSnap = await sub(gSnap.id, 'members').doc(String(gSnap.data()!.leaderId)).get();
      return {
        token,
        groupName: String(gSnap.data()!.name ?? ''),
        leaderName: String(leaderSnap.data()?.displayName ?? ''),
      };
    }

    case 'getLeadershipPreview': {
      const user = requireAuth(req);
      const token = String(data.token ?? '').trim();
      if (!token) fail('invitation_invalid');
      const invSnap = await db.collection('invitations').doc(token).get();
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
      const gSnap = await db.collection('groups').doc(String(inv.groupId)).get();
      if (!gSnap.exists || gSnap.data()?.deletedAt) fail('invitation_invalid');
      const helperSnap = await sub(gSnap.id, 'members').doc(user.uid).get();
      return {
        token,
        groupId: gSnap.id,
        groupName: String(gSnap.data()!.name ?? ''),
        helperName: String(helperSnap.data()?.displayName ?? user.name),
      };
    }

    default:
      fail('invalid_input');
  }
});
