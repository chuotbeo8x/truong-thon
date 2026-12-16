/* Service worker handling background FCM push messages without hardcoded project keys. */
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'Trưởng Thôn', body: event.data.text() } };
  }
  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || 'Trưởng Thôn';
  const body = notif.body || data.body || '';
  const url = (payload.fcmOptions && payload.fcmOptions.link) || data.url || '/';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: notif.icon || '/icon-192.png',
      badge: '/icon-192.png',
      tag: notif.tag || data.tag || 'truong-thon',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  const resolved = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          return client.navigate(resolved).then(() => client.focus());
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(resolved);
      }
      return undefined;
    }),
  );
});
