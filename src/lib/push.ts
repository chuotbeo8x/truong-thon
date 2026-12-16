import { Platform } from 'react-native';

import type { FirebaseClient } from './firebase';
import { logger } from './logger';

export type PushSupportStatus = 'supported' | 'ios-needs-pwa' | 'denied' | 'unsupported';

export interface ForegroundPushPayload {
  title: string;
  body: string;
  url?: string;
}

function isIosSafariBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /(iPad|iPhone|iPod)/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    Boolean((navigator as { standalone?: boolean }).standalone);
  return isIos && !isStandalone;
}

/** Detects whether Web Push can be subscribed directly or requires iOS "Add to Home Screen" first. */
export function pushSupportStatus(): PushSupportStatus {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'unsupported';
  }
  if (isIosSafariBrowser()) {
    return 'ios-needs-pwa';
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') {
    return 'denied';
  }
  return 'supported';
}

/** Requests notification permission, registers the messaging SW, and returns the FCM web registration token. */
export async function subscribeWebPush(client: FirebaseClient): Promise<string | null> {
  if (pushSupportStatus() !== 'supported') return null;

  try {
    const permission =
      Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') return null;

    const messagingMod = await import('firebase/messaging');
    if (!(await messagingMod.isSupported())) return null;

    const params = new URLSearchParams({
      apiKey: client.env.apiKey,
      authDomain: client.env.authDomain,
      projectId: client.env.projectId,
      storageBucket: client.env.storageBucket,
      messagingSenderId: client.env.messagingSenderId,
      appId: client.env.appId,
    });
    const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${params.toString()}`);
    await navigator.serviceWorker.ready;

    const messaging = messagingMod.getMessaging(client.app);
    const token = await messagingMod.getToken(messaging, {
      ...(client.env.vapidKey ? { vapidKey: client.env.vapidKey } : {}),
      serviceWorkerRegistration: registration,
    });
    return token || null;
  } catch (error) {
    logger.warn('push.subscribe_failed', { error });
    return null;
  }
}

/** Listens for FCM foreground messages when the web app tab is active. */
export function subscribeForegroundPush(
  client: FirebaseClient,
  onPayload: (payload: ForegroundPushPayload) => void,
): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return () => {};
  }
  let cancelled = false;
  let unsubscribe: (() => void) | null = null;

  void import('firebase/messaging')
    .then(async (messagingMod) => {
      if (cancelled || !(await messagingMod.isSupported())) return;
      const messaging = messagingMod.getMessaging(client.app);
      unsubscribe = messagingMod.onMessage(messaging, (msg) => {
        const title = msg.notification?.title ?? msg.data?.title ?? '';
        const body = msg.notification?.body ?? msg.data?.body ?? '';
        const url = msg.data?.url ?? msg.fcmOptions?.link;
        if (title || body) onPayload({ title, body, url });
      });
    })
    .catch((error) => {
      logger.warn('push.foreground_listen_failed', { error });
    });

  return () => {
    cancelled = true;
    unsubscribe?.();
  };
}
