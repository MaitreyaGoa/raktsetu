/* Rotary Blood Bank Goa service worker
   - precaches the app shell so it opens instantly and works offline
   - network-first for pages (always fresh), stale-while-revalidate for assets
   - shows push notifications (ready for Firebase Cloud Messaging) and opens the right screen on tap */
const VERSION = 'rbbg-v12';
const SHELL = ['./', 'index.html', 'app.html', 'admin.html', 'offline.html', 'manifest.webmanifest',
  'css/rs.css', 'js/config.js', 'js/store.js', 'js/ui.js', 'js/pwa.js',
  'assets/mark.webp', 'assets/mark.png', 'assets/logo-full.png', 'assets/icon-any-192.png', 'assets/icon-maskable-192.png', 'assets/badge-96.png',
  'assets/rc-bhatagram.webp', 'assets/rc-bhatagram-512.webp',
  'assets/fonts/jakarta.woff2', 'assets/fonts/instrument.woff2', 'assets/fonts/instrument-italic.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // Firebase / CDN go straight to network
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); return r; })
      .catch(async () => (await caches.match(req, { ignoreSearch: true })) || caches.match('offline.html')));
    return;
  }
  // Always try the network first so phones get updates immediately; use the cache only when offline.
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; })
    .catch(() => caches.match(req, { ignoreSearch: true })));
});

/* Push (FCM web push or any standard push): { title, body, url, tag } */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  const data = d.data || d; const n = d.notification || data;
  const title = n.title || data.title || 'Blood needed · Life Drop';
  e.waitUntil(self.registration.showNotification(title, {
    body: n.body || data.body || 'Open the app to see if you can help.', icon: 'assets/icon-maskable-192.png', badge: 'assets/badge-96.png',
    tag: data.tag || 'rbbg', renotify: true, vibrate: [200, 100, 200], requireInteraction: data.urgent === true || data.urgent === '1',
    data: { url: data.url || 'app.html#/alerts' },
    actions: [{ action: 'open', title: 'View request' }]
  }).then(() => self.navigator && navigator.setAppBadge ? navigator.setAppBadge() : null));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || 'app.html#/alerts', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.includes('app.html') && 'focus' in w) { w.navigate(url).catch(() => {}); return w.focus(); }
    return clients.openWindow(url);
  }));
});
