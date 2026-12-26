/* Ghi lại sw.js theo nội dung các tệp hiện có. Chạy sau mỗi lần sửa trò chơi: node tools/dong-goi.mjs
   Mã bản đổi theo nội dung, nhờ vậy máy người chơi biết có bản mới và tải về trọn bộ. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const list = d => readdirSync(join(root, d)).filter(f => !f.startsWith('.') && !/\.txt$/.test(f)).sort().map(f => d + '/' + f);
/* ảnh bìa và biểu tượng cỡ lớn chỉ hệ điều hành cần, không phải giữ sẵn */
const files = ['index.html', 'manifest.webmanifest', ...['css', 'font', 'icon', 'js'].flatMap(list)].filter(f => !/^icon\/(anh-bia|512|tron-512)\./.test(f));
const h = createHash('sha256');
for (const f of files) h.update(f + '\0').update(readFileSync(join(root, f)));
const ver = h.digest('hex').slice(0, 10);

writeFileSync(join(root, 'sw.js'), `/* Tự sinh bởi tools/dong-goi.mjs, đừng sửa tay. Giữ sẵn mọi tệp của trò chơi để mở nhanh và chơi được khi mất mạng. */
'use strict';
const PRE = 'nuoi-be-tep-', VER = PRE + '${ver}', HOME = new URL('./', self.location).href;
const FILES = ${JSON.stringify(files.map(f => (f === 'index.html' ? './' : f)), null, 2)};

self.addEventListener('install', e => e.waitUntil(caches.open(VER).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
/* chỉ dọn bản cũ của chính trò chơi, vì địa chỉ này có thể còn trang khác */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PRE) && n !== VER).map(n => caches.delete(n)))).then(() => self.clients.claim())));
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
`);
console.log('bản', ver, '|', files.length, 'tệp');
