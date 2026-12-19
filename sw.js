/* Keeps the app working with no signal in the field.
   - The app's own files are saved when it is first opened, and refreshed on every visit that has signal.
   - Pages: the newest copy from the network when it answers within a few seconds, otherwise the saved one.
   - Satellite and street map tiles: once seen, they are kept on the phone (the most recent few thousand),
     and areas saved on purpose (the field page's "save this area") are kept until the person clears them.
   - Sign-in, sync and usage events always go to the network untouched.
   A new version clears the old app files (the map tiles stay).
   A missing satellite tile ("not found" from Esri) is not kept, so the page can fill the spot from a wider photo.
   The build (tools/build-sw.mjs) fills in VERSION and the list of files. */
const VERSION = 'dev';
const PRECACHE = [];
const SHELL = 'trk-shell-' + VERSION, RUNTIME = 'trk-runtime', EXT = 'trk-ext', SEEN = 'trk-tiles-seen-2', SAVED = 'trk-tiles-saved-2';
const SEEN_MAX = 3000;
const OPT = { ignoreVary: true, ignoreSearch: true };

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(PRECACHE.map(u =>
    // one file that fails (a font server that is down) must not stop the rest
    fetch(new Request(u, { cache: 'reload', mode: /^https?:/.test(u) ? 'cors' : 'same-origin' })).then(r => r.ok && c.put(u, r)).catch(() => {})
  ))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('trk-shell-') && k !== SHELL) || k === RUNTIME || k === 'trk-tiles-seen' || k === 'trk-tiles-saved').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const isTile = u => /server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\//.test(u) || /tile\.openstreetmap\.org\//.test(u);
const passThrough = u => /supabase\.co|posthog\.com|\/tilemap\//.test(u);

async function fromCaches(req) {
  for (const n of [SHELL, RUNTIME, EXT]) { const c = await caches.open(n); const r = await c.match(req, { ...OPT, ignoreSearch: false }); if (r) return r; }
  return null;
}
async function tile(req) {
  const saved = await (await caches.open(SAVED)).match(req, OPT); if (saved) return saved;
  const seen = await caches.open(SEEN), hit = await seen.match(req, OPT); if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) { seen.put(req, r.clone()).then(() => trim(seen)).catch(() => {}); }
  return r;
}
let trimming = false;
async function trim(c) {
  if (trimming) return; trimming = true;
  try { const ks = await c.keys(); if (ks.length > SEEN_MAX) await Promise.all(ks.slice(0, ks.length - SEEN_MAX).map(k => c.delete(k))); } finally { trimming = false; }
}
async function page(req) {
  const net = fetch(req).then(r => { if (r.ok) caches.open(RUNTIME).then(c => c.put(req.url.split('?')[0].split('#')[0], r.clone())); return r; });
  const slow = new Promise(res => setTimeout(res, 3500, null));
  try { const r = await Promise.race([net, slow]); if (r) return r; } catch (e) {}
  const u = new URL(req.url); u.search = ''; u.hash = '';
  const keys = [u.href]; if (u.pathname.endsWith('/')) keys.push(u.href + 'index.html');
  for (const k of keys) { const r = await fromCaches(new Request(k)); if (r) return r; }
  return net; // nothing saved: wait for the network after all
}
async function asset(req, store) {
  const hit = await fromCaches(req);
  const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') caches.open(store).then(c => c.put(req, r.clone())); return r; });
  if (hit) { net.catch(() => {}); return hit; }
  return net;
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = req.url; if (passThrough(u)) return;
  if (isTile(u)) return e.respondWith(tile(req));
  if (req.mode === 'navigate') return e.respondWith(page(req));
  const same = u.startsWith(self.registration.scope);
  if (same || /unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/.test(u)) return e.respondWith(asset(req, same ? RUNTIME : EXT));
});
