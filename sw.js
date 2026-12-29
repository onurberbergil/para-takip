// Önce internet (güncel sürüm), olmazsa telefondaki kopya
const AD = 'paratakip-2';
const DOSYA = ['./', 'index.html', 'stil.css?v=2', 'mantik.js?v=2', 'uygulama.js?v=2', 'manifest.webmanifest', 'simge-180.png', 'simge-192.png', 'simge-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYA)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(x => x.startsWith('paratakip-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(AD);
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) });
      if (r.ok) await c.put(e.request, r.clone());
      return r;
    } catch (h) { return (await c.match(e.request, { ignoreSearch: true })) || (await c.match('index.html')); }
  })());
});
