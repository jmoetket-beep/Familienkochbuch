// Eigene Dateien: zuerst das Netz, damit Neues ankommt. Schriften und Texterkennung: zuerst der Speicher, sie ändern sich nicht.
const C = 'familienkochbuch-2';
const DATEIEN = ['./', 'index.html', 'style.css', 'app.js', 'rezepte.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const FREMD = ['https://fonts.googleapis.com/', 'https://fonts.gstatic.com/', 'https://cdn.jsdelivr.net/npm/'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('familienkochbuch-') && x !== C).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
const holen = e => fetch(e.request).then(r => {
  if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); }
  return r;
});
self.addEventListener('fetch', e => {
  const u = e.request.url;
  if (e.request.method !== 'GET') return;
  if (FREMD.some(f => u.startsWith(f))) e.respondWith(caches.match(e.request).then(r => r || holen(e)));
  else if (u.startsWith(self.registration.scope)) e.respondWith(holen(e).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
