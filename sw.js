/* Tự sinh bởi tools/dong-goi.mjs, đừng sửa tay. Giữ sẵn mọi tệp của trò chơi để mở nhanh và chơi được khi mất mạng. */
'use strict';
const PRE = 'nuoi-be-tep-', VER = PRE + '3cc42a76ed', HOME = new URL('./', self.location).href;
const GAP = true;
const FILES = [
  "./",
  "manifest.webmanifest",
  "css/font.css",
  "css/game.css",
  "font/latin-400.woff2",
  "font/latin-500.woff2",
  "font/latin-600.woff2",
  "font/latin-700.woff2",
  "font/latin-ext-400.woff2",
  "font/latin-ext-500.woff2",
  "font/latin-ext-600.woff2",
  "font/latin-ext-700.woff2",
  "font/vietnamese-400.woff2",
  "font/vietnamese-500.woff2",
  "font/vietnamese-600.woff2",
  "font/vietnamese-700.woff2",
  "icon/180.png",
  "icon/192.png",
  "icon/32.png",
  "icon/48.png",
  "js/data.js",
  "js/life.js",
  "js/lite.js",
  "js/main.js",
  "js/panels.js",
  "js/pics.js",
  "js/pwa.js",
  "js/save.js",
  "js/scene.js",
  "js/shrimp3d.js",
  "js/sim.js",
  "js/three.min.js",
  "js/ui.js",
  "js/world.js"
];

self.addEventListener('install', e => e.waitUntil(caches.open(VER).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => { if (GAP) self.skipWaiting(); })));
/* chỉ dọn bản cũ của chính trò chơi, vì địa chỉ này có thể còn trang khác */
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(n => n.startsWith(PRE) && n !== VER); await Promise.all(old.map(n => caches.delete(n))); await self.clients.claim();
  if (GAP && old.length) for (const c of await self.clients.matchAll({ type: 'window' })) if (c.url.startsWith(HOME)) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('message', e => { if (e.data === 'doi') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(HOME)) return;
  const u = r.url.split(/[?#]/)[0], key = r.mode === 'navigate' && (u === HOME || u === HOME + 'index.html') ? HOME : u;
  e.respondWith(caches.open(VER).then(async c => {
    const hit = await c.match(key); if (hit) return hit;
    const res = await fetch(r); if (res.ok && res.type === 'basic' && FILES.some(f => new URL(f, HOME).href === key)) c.put(key, res.clone()).catch(() => {});
    return res;
  }));
});
