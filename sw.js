// Golf Live service worker
// - ตัวแอป: ดึงจากเน็ตก่อน (ได้เวอร์ชันล่าสุดทันที) ถ้าไม่มีเน็ตหรือช้าเกิน 3 วินาที ใช้สำเนาในเครื่อง
// - ภาพดาวเทียม: ใช้ที่เก็บไว้ในเครื่องก่อน (เก็บเฉพาะส่วนที่เคยเปิดดู)
const C = 'golflive-v41', TILES = 'golflive-tiles';
const SHELL = ['./', './index.html', './app.js', './store.js', './golf.js', './analysis.js', './sidegames.js', './map.js', './config.js', './i18n.js', './vendor/fb.js', './vendor/leaflet.js', './vendor/leaflet.css', './vendor/qrcode.mjs', './vendor/jsQR.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('golflive') && x !== C && x !== TILES).map(x => caches.delete(x))))); self.clients.claim(); });
let puts = 0; // จำกัดภาพที่เก็บไว้ ~8000 ชิ้น (ลบชิ้นเก่าสุดก่อน)
async function trim(c) { if (++puts % 200) return; const k = await c.keys(); for (const r of k.slice(0, Math.max(0, k.length - 8000))) await c.delete(r); }
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'server.arcgisonline.com' || u.hostname === 'wayback.maptiles.arcgis.com') {
    // แผนที่โหลดภาพแบบ no-cors (แคชไม่ได้) → ดึงใหม่แบบ CORS แล้วเก็บไว้ ใช้ได้ตอนไม่มีเน็ต
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(u.href); if (hit) return hit;
      try { const r = await fetch(u.href, { mode: 'cors', credentials: 'omit' }); if (r.ok) { c.put(u.href, r.clone()); trim(c); } return r; }
      catch (err) { return fetch(e.request).catch(() => Response.error()); }
    }));
    return;
  }
  if (u.origin !== location.origin) return;
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const cl = r.clone(); caches.open(C).then(c => c.put(e.request, cl)); } return r; });
  e.waitUntil(net.then(() => {}, () => {}));
  const cached = () => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html'));
  e.respondWith(new Promise(resolve => {
    let done = false; const fin = r => { if (!done && r) { done = true; resolve(r); } };
    const t = setTimeout(() => cached().then(fin), 3000);           // เน็ตช้า → ใช้สำเนาในเครื่องไปก่อน
    net.then(r => { clearTimeout(t); fin(r); }, () => { clearTimeout(t); cached().then(r => r ? fin(r) : fin(Response.error())); });
  }));
});
