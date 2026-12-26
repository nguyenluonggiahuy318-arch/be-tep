/* Lưu trò chơi. Web riêng: ngay trên máy, kèm mã bể để chuyển máy. Bản chạy trong Claude: thêm kho riêng của từng người. */
(function (root) {
  'use strict';
  const G = root.G, KEY = 'nuoi-be-tep', OLD = KEY + '-cu', BAD = KEY + '-hong', SEEN = KEY + '-ma', SV = (G.Save = { cloud: false, state: 'wait', solo: !root.claude });
  const sid = Math.random().toString(36).slice(2, 10); SV.sid = sid;
  let doc = null, dirty = false, busy = false, tm = 0, lt = 0, seen = 0, last = 0, rev = 0, stop = false, okLocal = true, first, firstDone;
  first = new Promise(r => { firstDone = r; });

  /* ---------- quyền dùng thêm của trang ---------- */
  const caps = {}; SV.cap = n => caps[n] || (caps[n] = (async () => { try { return root.claude && root.claude.use ? await root.claude.use(n) : null; } catch (e) { return null; } })());

  /* ---------- nén: cả trại lớn vẫn gọn trong một tài liệu ---------- */
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  const zip = async str => { if (!root.CompressionStream) return { z: 0, d: str }; const st = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip')); return { z: 1, d: b64(new Uint8Array(await new Response(st).arrayBuffer())) }; };
  const bytes = d => { const b = atob(d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const unzip = async (o, max) => { if (!o.z) return o.d; const r = new Blob([bytes(o.d)]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), a = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > (max || 3e7)) { r.cancel(); throw new Error('size'); } a.push(value); } return new Blob(a).text(); };
  SV.zip = zip; SV.unzip = unzip;

  /* ---------- trên máy ---------- */
  const get = k => { try { return root.localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { root.localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const parse = s => { try { const o = JSON.parse(s || 'null'); return o && o.d ? o : null; } catch (e) { return null; } };
  SV.get = k => get(KEY + '-' + k); SV.set = (k, v) => set(KEY + '-' + k, v);
  SV.local = () => parse(get(KEY));
  const putLocal = () => { const S = G.UI.S; if (!S || stop) return; okLocal = set(KEY, JSON.stringify({ wall: S.wall, sy: SV.synced ? 1 : 0, sid, day: Math.floor(S.t) + 1, n: G.countAll(S), d: G.pack(S) })); if (Date.now() - mt > 60000) mirror(); };
  SV.now = putLocal;
  /* Web riêng còn giữ một bản sao trong IndexedDB: trang khác cùng địa chỉ lỡ xóa localStorage thì bể vẫn còn. */
  let mt = 0; const idb = (mode, f) => new Promise(r => { setTimeout(() => r(null), 1500); try { const q = root.indexedDB.open(KEY, 1); q.onupgradeneeded = () => q.result.createObjectStore('be'); q.onerror = () => r(null); q.onsuccess = () => { const db = q.result; try { const t = db.transaction('be', mode), x = f(t.objectStore('be')); t.oncomplete = () => { r(x.result); db.close(); }; t.onabort = () => { r(null); db.close(); }; } catch (e) { r(null); db.close(); } }; } catch (e) { r(null); } });
  const mirror = () => { const s = SV.solo && get(KEY); if (s) { mt = Date.now(); idb('readwrite', o => o.put(s, 'be')); } };
  SV.rest = async () => [SV.old(), SV.solo ? parse(await idb('readonly', o => o.get('be'))) : null].filter(o => o).sort((a, b) => b.wall - a.wall);
  /* Mỗi ngày cất thêm một bản: lỡ bản chính hỏng thì vẫn còn bể của hôm trước. */
  SV.old = () => parse(get(OLD)); SV.keep = () => { const o = SV.local(), c = SV.old(); if (o && (!c || Math.abs(o.wall - c.wall) > 864e5)) set(OLD, get(KEY)); }; SV.bad = () => { const s = get(KEY); if (s) set(BAD, s); };
  /* Xin trình duyệt đừng tự dọn bể khi máy đầy. Firefox hỏi thẳng người chơi nên bỏ qua. */
  SV.persist = () => { const n = root.navigator; if (SV.solo && n.storage && n.storage.persist && !/Firefox/.test(n.userAgent)) n.storage.persist().catch(() => {}); };
  /* Web riêng: hai cửa sổ cùng mở thì cửa sổ mở sau chơi tiếp, cửa sổ kia dừng để khỏi ghi đè. */
  if (SV.solo && root.addEventListener) root.addEventListener('storage', e => { if (e.key !== KEY || !e.newValue || stop || !G.UI.S) return; const o = parse(e.newValue); if (!o || !o.sid || o.sid === sid) return; stop = true; G.Main.taken(o); });

  /* ---------- mã bể: cả bể gói trong một đoạn chữ ---------- */
  const sum = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  SV.code = async () => { const s = G.pack(G.UI.S), z = root.CompressionStream ? await zip(s) : { z: 0, d: b64(new TextEncoder().encode(s)) }, d = z.d.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return 'TEP' + z.z + '.' + d + '.' + sum(d); };
  /* Bản lưu nhận từ ngoài không được mang ký tự mở thẻ HTML. Tên riêng và nhật ký thì tự do, vì lúc hiện ra luôn được bọc lại. */
  const FREE = { name: 1, nm: 1, who: 1, m: 1 }, TAG = /[<>"'&`\\]/, no = m => { const e = new Error(m); e.say = 1; return e; }, CUT = 'Mã bị thiếu hoặc sai một đoạn. Bạn chép lại cả mã nhé.', NOT = 'Đây không phải mã bể.';
  const clean = (o, k, d) => {
    if (d > 12 || (typeof o === 'number' && !isFinite(o))) throw no(NOT);
    if (typeof o === 'string') { if (o.length > (FREE[k] ? 400 : 60) || (!FREE[k] && TAG.test(o))) throw no(NOT); }
    else if (Array.isArray(o)) o.forEach((v, i) => clean(v, k === 'shrimp' ? 'one' : k === 'one' && i === 22 ? 'nm' : 'x', d + 1));
    else if (o && typeof o === 'object') for (const n in o) { if (TAG.test(n)) throw no(NOT); clean(o[n], n, d + 1); }
  };
  SV.read = async txt => {
    const t = String(txt || '').replace(/\s+/g, ''), m = t.match(/TEP([01])\.([\w-]+)\.([0-9a-z]+)/); if (!m) throw no(/TEP[01]\./.test(t) ? CUT : NOT); if (sum(m[2]) !== m[3]) throw no(CUT);
    if (m[1] === '1' && !root.DecompressionStream) throw no('Trình duyệt này quá cũ để mở mã bể.');
    try { const d = m[2].replace(/-/g, '+').replace(/_/g, '/'), s = m[1] === '1' ? await unzip({ z: 1, d }, 1e7) : new TextDecoder().decode(bytes(d)), o = JSON.parse(s); clean(o, '', 0); const S = G.unpack(s); G.derive(S, S.tanks[0]); return { d: s, wall: +S.wall || Date.now(), day: Math.floor(S.t) + 1, n: G.countAll(S), money: Math.round(S.money) }; } catch (e) { throw e.say ? e : no(NOT); }
  };
  /* Bể đi kèm đường dẫn, dùng khi mở lần đầu bằng biểu tượng ngoài màn hình chính. Cùng một mã thì chỉ nhận một lần. */
  SV.link = code => { set(SEEN, sum(code)); return '#be=' + code; };
  SV.carry = async () => { const L = root.location, c = (String(L.hash).match(/^#be=(TEP[01]\.[\w.-]+)$/) || [])[1]; if (!c) return null; try { root.history.replaceState(null, '', L.pathname + L.search); } catch (e) {} if (get(SEEN) === sum(c) && SV.local()) return null; try { const o = await SV.read(c); set(SEEN, sum(c)); return o; } catch (e) { return null; } };
  SV.copy = async () => { const n = root.navigator, p = SV.code(); try { await n.clipboard.write([new root.ClipboardItem({ 'text/plain': p.then(t => new Blob([t], { type: 'text/plain' })) })]); return true; } catch (e) {} try { await n.clipboard.writeText(await p); return true; } catch (e) { return false; } };
  /* Đưa một tệp cho người chơi: bảng chia sẻ trên điện thoại, tải về trên máy tính. */
  SV.canFile = async () => SV.solo || !!(await SV.cap('downloads'));
  SV.give = async (name, blob) => {
    const dl = await SV.cap('downloads'), n = root.navigator; if (dl) { await dl.save({ filename: name, data: blob }); return true; } if (!SV.solo) return false;
    if (root.matchMedia('(pointer: coarse)').matches && n.canShare) { const f = new File([blob], name, { type: blob.type }); if (n.canShare({ files: [f] })) { try { await n.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return true; } } }
    const a = root.document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; root.document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return true;
  };

  /* ---------- trong tài khoản ---------- */
  const head = snap => { const d = snap.exists ? snap.data() : null; return d && typeof d.d === 'string' ? d : null; };
  /* Lỗi không tự hết: mất quyền, trang không có kho, hoặc người mở chỉ được xem. Gặp thì thôi hẳn, còn lại thử thưa dần. */
  const NO = ['invalid_argument', 'transform_error', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed']; let tries = 0;
  /* Mỗi lần chỉ một lượt ghi. Chưa đọc được bản đang có thì không ghi. */
  const push = async () => {
    if (!doc || busy || !dirty || stop || !SV.synced) return; busy = true; dirty = false;
    try {
      if (Date.now() - seen > 45000) { const s = await doc.get(); if (!s.metadata.fromCache) { seen = Date.now(); if (other(head(s))) { busy = false; return; } } }
      const S = G.UI.S; let z = await zip(G.pack(S)); if (z.d.length > 240000) { const c = G.unpack(G.pack(S)); c.log.length = Math.min(c.log.length, 10); c.tanks.forEach(t => { t.hist = []; }); z = await zip(G.pack(c)); }
      const w = S.wall; await doc.set({ v: 1, wall: w, sid, rev: ++rev, day: Math.floor(S.t) + 1, n: G.countAll(S), money: Math.round(S.money), z: z.z, d: z.d }); last = w; seen = Date.now(); SV.at = Date.now(); SV.state = 'ok'; tries = 0;
    } catch (e) { dirty = true; const c = (e && e.code) || ''; if (NO.includes(c)) { SV.state = c === 'invalid_argument' ? 'view' : 'off'; doc = null; } else { SV.state = 'err'; plan(c === 'quota_exceeded' ? 600000 : Math.min(300000, 30000 * Math.pow(2, tries++))); } }
    busy = false; if (dirty && SV.state === 'ok') plan(6000);
  };
  const plan = ms => { const t = Date.now() + ms; if (tm && lt <= t) return; clearTimeout(tm); lt = t; tm = setTimeout(() => { tm = 0; push(); }, ms); };
  SV.touch = () => { dirty = true; clearTimeout(SV.l); SV.l = setTimeout(putLocal, 400); plan(4000); };
  SV.soon = () => { dirty = true; plan(25000); };
  SV.leave = () => { putLocal(); mirror(); if (dirty) { clearTimeout(tm); tm = 0; push(); } };
  /* máy khác đã mở và chơi tiếp cùng một bể */
  const other = d => { if (!d || d.sid === sid || d.wall <= last + 1000) return false; stop = true; clearTimeout(tm); tm = 0; G.Main.taken(d); return true; };
  SV.take = async () => { if (SV.solo) { const o = SV.local(); stop = false; return o ? o.d : G.pack(G.UI.S); } const s = await doc.get(), d = head(s); if (!d) throw new Error('empty'); const str = await unzip(d); last = d.wall; rev = d.rev || 0; seen = Date.now(); stop = false; return str; };
  SV.resume = () => { stop = false; dirty = true; plan(1500); };
  SV.hold = v => { stop = v; };

  /* Đọc bản trong tài khoản một lần, rồi theo dõi để biết khi máy khác chơi tiếp */
  SV.first = ms => Promise.race([first, new Promise(r => setTimeout(() => r(undefined), ms))]);
  SV.connect = async () => {
    if (SV.solo) { SV.state = 'off'; firstDone(null); return; }
    const [db, user] = await Promise.all([SV.cap('db'), SV.cap('user')]); const id = db && user ? await user.id() : null;
    if (!db || !id) { SV.state = 'off'; firstDone(null); return; }
    try { doc = db.doc('data/users/' + id + '/save'); } catch (e) { SV.state = 'off'; firstDone(null); return; }
    let got = false; const un = doc.onSnapshot(s => {
      if (s.metadata.fromCache || s.metadata.hasPendingWrites) return; seen = Date.now(); const d = head(s);
      if (!got) { got = true; SV.cloud = true; SV.state = 'ok'; firstDone({ d }); return; }
      if (SV.synced && !stop) other(d);
    }, () => { SV.state = 'off'; if (!got) firstDone(null); un && un(); });
  };
  SV.sync = d => { SV.synced = true; if (d) { last = Math.max(last, d.wall); rev = d.rev || 0; } };
  const hm = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  SV.text = () => (SV.solo ? (stop ? 'Đang tạm ngừng lưu vì bể được mở ở cửa sổ khác.' : okLocal ? 'Bể được lưu ngay trong ' + (G.Web && G.Web.app ? 'ứng dụng này.' : 'trình duyệt này. Xóa dữ liệu duyệt web là mất bể, nên thỉnh thoảng bạn cất một bản sao nhé.') : 'Trình duyệt đang chặn việc lưu, đóng trang là mất bể.') : stop ? 'Đang tạm ngừng lưu vì bể được mở ở máy khác.' : SV.state === 'ok' && SV.synced ? (SV.at ? 'Đã lưu vào tài khoản Claude của bạn lúc ' + hm(SV.at) + '. Mở trên máy khác vẫn thấy bể này.' : 'Đã nối với tài khoản Claude của bạn. Mở trên máy khác vẫn thấy bể này.') : SV.state === 'view' ? 'Bạn đang có quyền xem nên bể chỉ lưu trên máy này, không theo sang máy khác.' : SV.state === 'err' ? 'Chưa gửi được lên tài khoản, sẽ thử lại. Bản trên máy này vẫn đủ.' : SV.state === 'wait' ? 'Đang lưu trên máy này và đang nối với tài khoản Claude của bạn.' : okLocal ? 'Đang lưu trên máy này. Đăng nhập Claude và mở trang của chính bạn thì bể sẽ theo bạn sang máy khác.' : 'Trình duyệt đang chặn việc lưu, đóng trang là mất bể.');
})(typeof window !== 'undefined' ? window : globalThis);
