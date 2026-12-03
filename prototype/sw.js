'use strict';
/* Handles queue notifications only. Deliberately no caching, so an update is
   never hidden behind a stale copy. Alerts while the app is closed would need
   a push server, which this static prototype does not have. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((list) => (list.length ? list[0].focus() : self.clients.openWindow('./'))));
});
