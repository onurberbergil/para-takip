// Önce internet (güncel sürüm), olmazsa telefondaki kopya
const AD = 'paratakip-3';
const DOSYA = ['./', 'index.html', 'stil.css?v=3', 'mantik.js?v=3', 'ek.js?v=3', 'uygulama.js?v=3', 'ekler.js?v=3', 'manifest.webmanifest', 'simge-180.png', 'simge-192.png', 'simge-512.png'];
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

// Bildirim: metin telefonda çözülür, sunucu içeriği bilmez
const anahtar = () => new Promise(t => {
  const i = indexedDB.open('paratakip', 1); i.onupgradeneeded = () => i.result.createObjectStore('s'); i.onerror = () => t(null);
  i.onsuccess = () => { const r = i.result.transaction('s').objectStore('s').get('k'); r.onsuccess = () => { i.result.close(); t(r.result); }; r.onerror = () => t(null); };
});
self.addEventListener('push', e => e.waitUntil((async () => {
  let m = 'Bugün ya da yarın ödemeniz var. Ayrıntı için dokunun.';
  try { const u = Uint8Array.from(atob(e.data.text()), c => c.charCodeAt(0)); m = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, await anahtar(), u.subarray(12))); } catch (h) { /* genel metin kalır */ }
  await self.registration.showNotification('Para Takip', { body: m, icon: 'simge-192.png' });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./'))); });
