import { getMessaging } from 'firebase-admin/messaging';

import { db, sha256, sub } from './helpers';

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export async function savePushToken(groupId: string, token: string, scope: 'public' | 'member', uid?: string) {
  const clean = token.trim();
  if (!clean || clean.length > 512) return;
  const id = sha256(clean);
  await sub(groupId, 'pushTokens')
    .doc(id)
    .set({
      token: clean,
      scope,
      uid: uid ?? null,
      updatedAt: new Date().toISOString(),
    });
}

export async function removePushToken(groupId: string, token: string) {
  const clean = token.trim();
  if (!clean) return;
  await sub(groupId, 'pushTokens').doc(sha256(clean)).delete();
}

export async function sendGroupNotification(groupId: string, payload: PushPayload) {
  try {
    const snap = await sub(groupId, 'pushTokens').get();
    if (snap.empty) return;
    const docs = snap.docs.filter((d) => typeof d.data().token === 'string' && d.data().token.length > 0);
    if (docs.length === 0) return;

    const tokens = docs.map((d) => d.data().token as string);

    // Record fan-out in Firebase Emulator so automated tests can assert notifications without real FCM credentials.
    if (process.env.FUNCTIONS_EMULATOR === 'true') {
      await db.collection('_emulatorNotifications').add({
        groupId,
        tokens,
        payload,
        at: new Date().toISOString(),
      });
      return;
    }

    const messaging = getMessaging();
    for (let i = 0; i < tokens.length; i += 500) {
      const batchTokens = tokens.slice(i, i + 500);
      const batchDocs = docs.slice(i, i + 500);
      const res = await messaging.sendEachForMulticast({
        tokens: batchTokens,
        notification: {
          title: payload.title,
          body: payload.body,
        },
        webpush: {
          fcmOptions: { link: payload.url },
          notification: {
            title: payload.title,
            body: payload.body,
            tag: payload.tag ?? groupId,
            icon: '/icon-192.png',
          },
        },
        data: {
          url: payload.url,
          title: payload.title,
          body: payload.body,
          tag: payload.tag ?? groupId,
        },
      });
      const invalidDeletes: Promise<unknown>[] = [];
      res.responses.forEach((r, idx) => {
        if (!r.success) {
          const code = r.error?.code;
          if (
            code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token'
          ) {
            invalidDeletes.push(batchDocs[idx]!.ref.delete());
          }
        }
      });
      if (invalidDeletes.length > 0) await Promise.allSettled(invalidDeletes);
    }
  } catch {
    // Notifications must never break primary group writes.
  }
}
