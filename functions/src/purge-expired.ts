import { onSchedule } from 'firebase-functions/v2/scheduler';

import { db, deleteGroupStoragePrefix } from './helpers';

const KEEP_DELETED_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Permanently removes groups soft-deleted >30 days ago along with subcollections, snapshots, invites, and receipts. */
export async function runPurgeExpiredGroups(now = new Date()): Promise<number> {
  const cutoffIso = new Date(now.getTime() - KEEP_DELETED_DAYS * DAY_MS).toISOString();
  const expired = await db.collection('groups').where('deletedAt', '<', cutoffIso).get();
  let purged = 0;

  for (const gDoc of expired.docs) {
    const groupId = gDoc.id;
    const slug = gDoc.data().slug as string | undefined;

    await Promise.all([
      db.recursiveDelete(gDoc.ref),
      deleteGroupStoragePrefix(groupId),
      slug ? db.collection('publicPages').doc(slug).delete() : Promise.resolve(),
      slug ? db.collection('slugIndex').doc(slug).delete() : Promise.resolve(),
    ]);

    const invSnap = await db.collection('invitations').where('groupId', '==', groupId).get();
    if (!invSnap.empty) {
      const batch = db.batch();
      invSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    purged += 1;
  }

  return purged;
}

export const purgeExpiredGroups = onSchedule(
  {
    schedule: 'every 24 hours',
    timeZone: 'Asia/Ho_Chi_Minh',
    region: 'asia-southeast1',
    maxInstances: 1,
  },
  async () => {
    await runPurgeExpiredGroups();
  },
);
