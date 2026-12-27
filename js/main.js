/* Khởi động, vòng lặp, chạy bù thời gian vắng mặt, âm thanh. */
(function (root) {
  'use strict';
  const G = root.G, V = G.View, UI = G.UI, SV = G.Save, M = (G.Main = {}), doc = root.document, $ = s => doc.querySelector(s), clamp = G.clamp, { esc, ic } = UI;
  /* three.js r160 đi kèm trò chơi. Web riêng không gọi trang nào khác, tải hỏng thì thử lại một lần. */
  const CDN = SV.solo ? ['js/three.min.js', 'js/three.min.js?lai'] : ['js/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.min.js', 'https://unpkg.com/three@0.160.1/build/three.min.js'], MAXD = 30 * 120;
  let run = false, frozen = false, acc = 0, tl = 0, hud = 0, deco = 0;

  /* ---------- âm thanh nhỏ, tự tạo ---------- */
  let ac = null, on = 0, amb = null;
  const tone = (f0, f1, t, g, type, at) => { const o = ac.createOscillator(), a = ac.createGain(), n = ac.currentTime + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t); a.gain.setValueAtTime(0.0001, n); a.gain.exponentialRampToValueAtTime(g, n + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, n + t); o.connect(a).connect(ac.destination); o.start(n); o.stop(n + t + 0.03); };
  const noise = s => { const b = ac.createBuffer(1, ac.sampleRate * s, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.06; d[i] = l; } return b; };
  const wash = (t, g, f) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), a = ac.createGain(), n = ac.currentTime; s.buffer = noise(t); q.type = 'bandpass'; q.frequency.value = f; a.gain.setValueAtTime(0.0001, n); a.gain.linearRampToValueAtTime(g, n + t * 0.25); a.gain.linearRampToValueAtTime(0.0001, n + t); s.connect(q).connect(a).connect(ac.destination); s.start(); };
  const water = () => { if (amb) return; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise(5); s.loop = true; q.type = 'lowpass'; q.frequency.value = 620; a.gain.value = 0.16; s.connect(q).connect(a).connect(ac.destination); s.start(); const tick = () => { if (!amb) return; if (!doc.hidden && Math.random() < 0.7) tone(300 + Math.random() * 500, 900 + Math.random() * 700, 0.07, 0.012); amb.t = setTimeout(tick, 120 + Math.random() * 900); }; amb = { s }; tick(); };
  G.Snd = {
    set(v) { on = v ? 1 : 0; if (on) { this.wake(); this.play('ok'); } else if (amb) { try { amb.s.stop(); } catch (e) {} clearTimeout(amb.t); amb = null; } },
    wake() { if (!on) return; try { ac = ac || new (root.AudioContext || root.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); water(); } catch (e) { on = 0; } },
    play(k) { if (!on || !ac) return; const f = { ok: () => tone(520, 700, 0.09, 0.05), plop: () => { tone(420, 130, 0.16, 0.12); tone(260, 700, 0.09, 0.04, 'sine', 0.1); }, tap: () => tone(180, 90, 0.07, 0.16, 'triangle'), water: () => wash(2.2, 1.4, 700), shot: () => wash(0.12, 1.6, 2600), birth: () => [523, 659, 784].forEach((x, i) => tone(x, x, 0.22, 0.05, 'sine', i * 0.11)), egg: () => [440, 554].forEach((x, i) => tone(x, x, 0.2, 0.05, 'sine', i * 0.12)), coin: () => [880, 1175].forEach((x, i) => tone(x, x, 0.13, 0.04, 'triangle', i * 0.07)), star: () => [523, 659, 784, 1047].forEach((x, i) => tone(x, x, 0.28, 0.05, 'sine', i * 0.09)), warn: () => [330, 262].forEach((x, i) => tone(x, x, 0.2, 0.06, 'triangle', i * 0.16)), dead: () => tone(300, 160, 0.35, 0.05) }; f.color = f.star; f.quest = f.coin; f.order = f.egg; f[k] && f[k](); }
  };

  /* ---------- lớp phủ ---------- */
  const card = html => { const c = $('#card'); if (!html) { c.hidden = true; c.innerHTML = ''; return; } c.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-labelledby="cth" tabindex="-1">${html}</div>`; c.hidden = false; c.scrollTop = 0; const u = root.navigator.userActivation; if (!u || u.hasBeenActive) $('#card .card').focus({ preventScroll: true }); }; M.card = card;
  const span = ms => { const m = Math.round(ms / 60000); return m < 60 ? m + ' phút' : m < 1440 ? Math.floor(m / 60) + ' giờ' + (m % 60 ? ' ' + (m % 60) + ' phút' : '') : Math.floor(m / 1440) + ' ngày' + (Math.floor((m % 1440) / 60) ? ' ' + Math.floor((m % 1440) / 60) + ' giờ' : ''); };
  UI.A.cardx = () => { card(''); UI.hud(); }; UI.A.star = () => { card(''); const s = UI.star(); if (s && V.ok) UI.follow(s.id, 'follow'); else if (s) UI.open('prof', null, s.id); }; UI.A.cfix = (...p) => { card(''); UI.A.fix(...p); };
  const hello = () => { const mum = UI.tk().shrimp.find(s => s.nm === 'Mơ'); card(`<h1 id="cth">Nuôi bể tép</h1><p>Bể 20 lít của bạn có 8 con tép ong. ${mum ? 'Mơ đang ôm trứng và sắp đẻ, bố của lứa này là Sấm, một con Blue Bolt già.' : ''}</p><p>Giữ nước tốt thì tép tự lớn, giao phối và sinh con. Bán tép lấy tiền để nâng cấp bể, cây và máy móc.</p><p>Tắt máy thì thời gian trong bể vẫn trôi: mở lại là thấy chuyện gì đã xảy ra.</p><div class="btns"><button class="btn pri" data-a="star">${mum ? 'Xem Mơ' : 'Xem tép'}</button><button class="btn" data-a="cardx">Ngắm cả bể</button></div>${SV.solo ? '<button class="btn quiet wide" style="margin:6px 0 -8px" data-a="imp">Tôi có bể đã lưu</button>' : ''}`); };
  const report = (ms, d0, cut) => {
    const S = UI.S, L = S.led || {}, t = UI.tk(), li = [], add = (i, a, b) => li.push(`<li>${ic(i)}<span>${a}</span><b>${b}</b></li>`), why = Object.keys(L.why || {}).sort((a, b) => L.why[b] - L.why[a])[0], cost = (L.elec || 0) + (L.water || 0) + (L.feed || 0), st = Object.keys(L.st || {}).sort((a, b) => G.STRAIN[b].price - G.STRAIN[a].price).slice(0, 3);
    if (L.births) add('birth', 'Tép con ra đời', L.births); if (L.col) add('star', 'Lên màu' + (st.length ? ': ' + st.map(k => L.st[k] + ' ' + esc(G.STRAIN[k].name)).join(', ') : ''), L.col); if (L.berried) add('egg', 'Tép mẹ mới ôm trứng', L.berried); if (L.soldN) add('coin', 'Tiệm cá đã mua ' + L.soldN + ' con', '+' + G.money(L.soldK)); if (L.deaths) add('dead', 'Tép chết' + (why ? ', phần lớn vì ' + esc(why) : ''), L.deaths); if (cost >= 0.5) add('bolt', 'Điện, nước, thức ăn', '−' + G.money(cost));
    const m = UI.mood(t), a = G.advise(S, t)[0]; if (!li.length) li.push(`<li>${ic('info')}<span>Bể yên ả, chưa có gì đáng kể.</span></li>`);
    card(`<h2 id="cth">Bạn vắng ${span(ms)}, trong bể đã qua ${Math.max(1, Math.round(S.t - d0))} ngày</h2><p class="${m[0]}">${esc(t.name)}: ${esc(a && a.sev > 0 ? a.t : m[1])}</p><ul>${li.join('')}</ul>${cut ? '<p class="sub">Trò chơi chỉ tính bù tối đa 30 ngày thật.</p>' : ''}<div class="btns">${a && a.lb && a.sev > 0 ? `<button class="btn pri" data-a="cfix|${a.a}">${esc(a.lb)}</button><button class="btn" data-a="cardx">Xem bể</button>` : '<button class="btn pri" data-a="cardx">Xem bể</button>'}</div>`);
  };

  /* ---------- chạy bù: chia nhỏ để màn hình không đứng ---------- */
  const catchUp = async (S, now, prog) => {
    const raw = Math.max(0, (now - S.wall) / G.DAY_MS), days = Math.min(raw, MAXD); S.quiet = true; const n = Math.max(20, G.countAll(S)), w = days * 24 * n, st = w > 6e6 ? 1 / 8 : w > 3e6 ? 1 / 12 : 1 / 24; let left = days, t0 = performance.now();
    while (left > 1e-9) { const h = Math.min(left, st); G.step(S, h); left -= h; if (performance.now() - t0 > 28) { prog && prog(1 - left / days); await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); } }
    S.quiet = false; S.wall = now; return raw > MAXD;
  };
  M.catchUp = catchUp;

  /* ---------- vòng lặp ---------- */
  let timer = 0; const ask = () => { timer = 0; root.requestAnimationFrame(tick); }, next = ms => { if (ms > 20) timer = root.setTimeout(ask, ms - 8); else ask(); };
  /* người chơi chạm vào thì vẽ ngay, không chờ hết nhịp nghỉ */
  const poke = () => { V.ok && V.poke(); if (timer) { clearTimeout(timer); ask(); } }; ['pointerdown', 'wheel', 'keydown', 'resize'].forEach(n => root.addEventListener(n, poke, { passive: true, capture: true })); root.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') poke(); else V.ok && V.away(false); }, { passive: true }); root.addEventListener('blur', () => V.ok && V.away(true)); root.addEventListener('focus', poke);
  const tick = now => {
    if (!run) return; if (V.ok && V.lite.on && V.busy()) return void (timer = root.setTimeout(ask, 6)); const dt = Math.min(0.5, Math.max(0, (now - tl) / 1000)); tl = now; if (frozen) return void next(200); const S = UI.S; acc += dt; hud += dt; deco += dt;
    if (acc > 0.2) { const w = Date.now(), real = clamp((w - S.wall) / 1000, 0, 20); S.wall = w; let d = (real * 1000 * S.spd) / G.DAY_MS; acc = 0; while (d > 1e-9) { const h = Math.min(d, 1 / 24); G.step(S, h); d -= h; } }
    if (hud > 0.9 && (!UI.down || now - UI.down > 4000)) { hud = 0; UI.refresh(); } if (deco > (S.spd > 1 ? 4 : 15) && !UI.mode) { deco = 0; V.ok && V.decor(); }
    if (V.ok) { V.frame(S, dt); }
    next(V.wait());
  };
  const start = () => { if (run) return; run = true; tl = performance.now(); root.requestAnimationFrame(tick); };
  const showTank = () => { UI.S.cur = clamp(UI.S.cur, 0, UI.S.tanks.length - 1); if (V.ok) { V.quality(UI.S.opt.q); V.setTank(UI.tk(), true); V.view('near', true); V.snap(UI.S); } UI.pickId = 0; if (V.life) V.life.sel = V.life.target = 0; G.Snd.set && (on = UI.S.opt.sound ? 1 : 0); UI.refresh(); };

  /* nạp một bản lưu, chạy bù, rồi vào bể */
  const enter = async (str, o) => {
    o = o || {}; const S = str ? G.unpack(str) : G.newGame(Date.now()); G.onEvent = null; const now = Date.now(), gone = str ? now - S.wall : 0, d0 = S.t; if (str && gone > 20000) { if (gone > 600000) S.led = {}; boot('Đang xem lại những gì đã xảy ra trong bể'); if (!S.spd) S.spd = 1; o.cut = await catchUp(S, now, p => boot(null, p)); } S.wall = Date.now(); S.quiet = false; if (S.spd > 1 && gone > 600000) S.spd = 1;
    UI.S = S; G.onEvent = UI.event; showTank(); start(); boot(''); if (!str) hello(); else if (gone > 600000) report(gone, d0, o.cut); return S;
  };
  let bt = 0; const boot = (t, p) => { const b = $('#boot'); clearTimeout(bt); if (t === '') { b.classList.add('out'); bt = setTimeout(() => { b.hidden = true; }, 520); return; } b.hidden = false; b.classList.remove('out'); if (t) $('#boot p').textContent = t; if (p !== undefined) $('#boot i').style.width = Math.round(p * 100) + '%'; };

  /* trở lại sau khi ẩn trang */
  const back = async () => { if (!UI.S || frozen || !run) return; const S = UI.S, gone = Date.now() - S.wall, d0 = S.t; if (gone < 20000) return; frozen = true; if (gone > 600000) S.led = {}; let shown = false; const cut = await catchUp(S, Date.now(), p => { if (!shown && gone > 3600000) { shown = true; boot('Đang xem lại những gì đã xảy ra trong bể'); } if (shown) boot(null, p); }); frozen = M.locked || false; if (shown) boot(''); if (V.ok) { V.decor(); V.gear(); V.snap(S); } UI.refresh(); if (gone > 600000) report(gone, d0, cut); SV.touch(); };
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) { if (UI.S && !frozen) SV.leave(); } else back(); }); root.addEventListener('pagehide', () => { if (UI.S && !frozen) SV.leave(); }); root.addEventListener('pageshow', e => { if (e.persisted) back(); });
  setInterval(() => { if (run && !frozen && !doc.hidden) SV.now(); }, 12000);

  /* máy khác đang chơi tiếp bể này */
  M.taken = d => { M.locked = frozen = true; UI.close(); const w = SV.solo ? 'cửa sổ' : 'máy'; card(`<h2 id="cth">Bể đang mở ở ${w} khác</h2><p>Trang này tạm dừng để hai ${w} không ghi đè lên nhau. Bên kia đang ở ngày ${+d.day || '?'} với ${+d.n || 0} con tép.</p><div class="btns"><button class="btn pri" data-a="here">Tiếp tục ở đây</button></div>`); };
  UI.A.here = async () => { card(''); boot('Đang lấy bể về máy này', 0.3); try { const s = await SV.take(); M.locked = frozen = false; await enter(s); SV.resume(); SV.now(); } catch (e) { boot(''); M.locked = frozen = true; M.taken({}); UI.toast('Chưa lấy được bản mới. Kiểm tra mạng rồi thử lại.', 'warn'); } };
  M.reset = async () => { frozen = true; await enter(null); frozen = false; SV.touch(); SV.now(); };

  /* hai bản lưu khác nhau: để người chơi chọn */
  const choose = (loc, d, lb) => new Promise(res => { const L = G.unpack(loc.d); card(`<h2 id="cth">Bạn có hai bể đã lưu</h2><p>Chọn bể muốn chơi tiếp. Bể còn lại sẽ bị thay thế.</p><ul><li>${ic('tank')}<span>Trên máy này<br><small class="fine">Ngày ${Math.floor(L.t) + 1}, ${G.countAll(L)} tép, ${G.money(L.money)}</small></span><button class="btn" style="margin-left:auto" data-a="chl">Chơi bể này</button></li><li>${ic('drop')}<span>${lb || 'Trong tài khoản'}<br><small class="fine">Ngày ${+d.day || 1}, ${+d.n || 0} tép, ${G.money(+d.money || 0)}</small></span><button class="btn" style="margin-left:auto" data-a="chc">Chơi bể này</button></li></ul>`); UI.A.chl = () => { card(''); res('l'); }; UI.A.chc = () => { card(''); res('c'); }; });

  /* ---------- mã bể ---------- */
  const swap = async (o, lb) => { const S = UI.S; if (S.t > 1.4 || S.stats.fed) { frozen = true; const u = await choose({ d: G.pack(S) }, o, lb); frozen = false; S.wall = Date.now(); if (u !== 'c') return; } card(''); await enter(o.d); SV.touch(); SV.now(); UI.toast('Đã mở bể ngày ' + o.day + ' với ' + o.n + ' con tép.'); };
  const showCode = async () => { const c = await SV.code(); card(`<h2 id="cth">Mã bể của bạn</h2><p>Nhấn giữ vào ô này, chọn tất cả rồi chép.</p><textarea id="ma" rows="5" readonly aria-label="Mã bể"></textarea><div class="btns"><button class="btn pri" data-a="cardx">Xong</button></div>`); const e = $('#ma'); e.value = c; e.focus(); e.select(); };
  UI.A.code = async () => { if (await SV.copy()) UI.toast('Đã chép mã bể. Dán vào ghi chú hoặc gửi sang máy khác.', 'check', 5200); else showCode(); };
  UI.A.codef = async () => { try { const c = await SV.code(); if (!(await SV.give('be-tep-ngay-' + (Math.floor(UI.S.t) + 1) + '.txt', new Blob([c], { type: 'text/plain' })))) showCode(); } catch (e) { showCode(); } };
  UI.A.imp = () => { UI.close(); UI.closePop(); card(`<h2 id="cth">Mở bể đã lưu</h2><p>Dán mã bể vào đây, hoặc chọn tệp đã lưu.</p><textarea id="ma" rows="4" placeholder="TEP1…" aria-label="Mã bể" aria-describedby="mae" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><p id="mae" class="bad" role="alert"></p><div class="btns"><button class="btn" data-a="impf">Chọn tệp</button><button class="btn pri" data-a="impgo">Mở bể này</button></div><button class="btn quiet wide" style="margin:6px 0 -8px" data-a="cardx">Thôi</button>`); };
  UI.A.impf = () => { const i = doc.createElement('input'); i.type = 'file'; i.accept = '.txt,text/plain'; i.onchange = async () => { const f = i.files[0], e = $('#ma'); if (!f || !e) return; if (f.size > 3e6) { $('#mae').textContent = 'Đây không phải tệp bể đã lưu.'; return; } e.value = await f.text(); UI.A.impgo(); }; i.click(); };
  UI.A.impgo = async () => { const e = $('#ma'); if (!e) return; $('#mae').textContent = ''; try { await swap(await SV.read(e.value), 'Bể vừa mở'); } catch (x) { console.error(x); const m = $('#mae'); if (m) m.textContent = x.say ? x.message : 'Chưa mở được bể này.'; } };

  /* ---------- khởi động ---------- */
  const lib = async () => { if (root.THREE) return root.THREE; for (const u of root.__three ? [root.__three] : CDN) { const ok = await new Promise(r => { const s = doc.createElement('script'); s.src = u; s.onload = () => r(true); s.onerror = () => r(false); doc.head.append(s); setTimeout(() => r(!!root.THREE), 25000); }); if (ok && root.THREE) return root.THREE; } return null; };
  const go = async hot => {
    UI.build(); UI.bind(); boot('Đang đổ nước vào bể', 0.12); SV.connect(); const three = await lib(); boot(null, 0.55); await new Promise(r => setTimeout(r, 30)); let ok = false; try { ok = !!three && V.init($('#view'), three, { q: 'auto' }); } catch (e) { console.error(e); ok = V.ok = false; } if (!ok) { V.ok = false; doc.body.classList.add('flat'); }
    boot(null, 0.8); let loc = hot && hot.s ? { d: hot.s, sy: 1, wall: 0 } : SV.local(), cl, S;
    SV.persist(); if (!loc && SV.solo) loc = (await SV.rest())[0] || null; const car = SV.solo ? await SV.carry() : null; let ask = loc && car; if (!loc && car) loc = car;
    if (!loc) { boot('Đang tìm bể của bạn'); cl = await SV.first(7000); }
    try { if (loc) { S = await enter(loc.d); SV.keep(); } else if (cl && cl.d) S = await enter(await SV.unzip(cl.d)); } catch (e) { console.error(e); S = null; }
    /* bản chính hỏng: cất riêng ra rồi mở bản dự phòng mới nhất */
    if (loc && !S) { SV.bad(); for (const o of await SV.rest()) if (!S && o.d !== loc.d) try { S = await enter(o.d); UI.toast('Bản lưu mới nhất bị lỗi, đã mở bản lưu trước đó.', 'warn', 9000); } catch (e) { console.error(e); S = null; } }
    const fresh = !S, born = Date.now(); if (!S) S = await enter(null); if (!ok) UI.toast(three ? 'Trình duyệt này không bật được 3D, bạn vẫn nuôi tép bằng các bảng.' : 'Chưa tải được phần hình 3D. Kiểm tra mạng rồi mở lại trang.', 'warn', 9000); SV.now(); if (ask && !fresh) swap(car, 'Trong đường dẫn vừa mở');
    /* đối chiếu với bản trong tài khoản khi nó trả lời, kể cả muộn */
    if (!cl) cl = await SV.first(1e8); if (!cl) return; const d = cl.d, t0 = loc ? loc.wall : 0;
    if (d && !(fresh === false && !loc)) {
      let use = 'l'; if (hot && hot.s) use = 'l'; else if (fresh) use = Date.now() - born > 240000 ? 'ask' : 'c'; else if (d.wall > t0 + 1000) use = loc.sy ? 'c' : 'ask'; else if (!loc.sy) use = 'ask';
      if (use === 'ask') { frozen = true; use = await choose({ d: G.pack(UI.S) }, d); frozen = false; }
      if (use === 'c') { try { const s = await SV.unzip(d); card(''); UI.close(); await enter(s); UI.toast('Đã mở bể mới nhất trong tài khoản của bạn.'); } catch (e) { console.error(e); return; } }
    }
    SV.sync(d); if (d || loc) SV.touch(); SV.now();
  };
  M.state = () => ({ s: UI.S ? G.pack(UI.S) : '' });
  const h = root.claude && root.claude.hot; if (h && h.snapshot) h.snapshot(() => M.state()); if (h && h.ready) h.ready(go); else go((h && h.data) || {});
})(typeof window !== 'undefined' ? window : globalThis);
