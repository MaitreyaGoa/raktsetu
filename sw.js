/* RaktSetu service worker: network-first for pages, cache fallback offline,
   and opens the right screen when a notification is tapped. */
const CACHE = 'raktsetu-v4';
const SHELL = ['./', 'index.html', 'app.html', 'css/rs.css', 'js/config.js', 'js/store.js', 'js/ui.js', 'assets/mark.webp', 'assets/icon-192.png', 'assets/rc-bhatagram.webp', 'assets/president.jpg', 'assets/fonts/jakarta.woff2', 'assets/fonts/instrument.woff2', 'assets/fonts/instrument-italic.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || 'app.html#/alerts';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('focus' in w) { w.navigate ? w.navigate(url) : null; return w.focus(); }
    return clients.openWindow(url);
  }));
});
