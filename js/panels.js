/* Nội dung các bảng: Bể, Tép, Hồ sơ, Cho ăn, Chăm sóc, Cửa hàng, Chợ, Thưởng, Cài đặt. */
(function (root) {
  'use strict';
  const G = root.G, V = G.View, UI = G.UI, act = G.act, VW = UI.VIEWS, A = UI.A, I = UI.I, C = UI.C, { esc, fx, ic, pic, shPic, mk, lvl } = UI;
  const money = G.money, clamp = G.clamp, doc = root.document;
  const ST = { flt: 'all', srt: 'val', pack: 2, fine: 0, sp: 0, wc: 20, src: 'ro', hist: 1, hx: null, br: {}, pick: 0, conf: '' };
  UI.ST = ST;

  /* ---------- mảnh dùng chung ---------- */
  const row = (p, b, s, r, x) => `<div class="row ${x || ''}">${p || ''}<div class="t"><b>${b}</b><small>${s}</small></div>${r || ''}</div>`;
  const buy = (a, cost, need, lb) => { const S = UI.S; return need && G.level(S) < need ? `<button class="btn no" disabled>${ic('lock')}Cấp ${need}</button>` : `<button class="btn ${S.money + 1e-6 >= cost ? '' : 'no'}" data-a="${a}">${lb ? lb + ' ' : ''}${cost ? money(cost) : 'Miễn phí'}</button>`; };
  const done = t => `<span class="btn quiet" style="padding:6px 4px">${ic('check')}${t}</span>`;
  const seg = (name, a, v, list) => `<div class="seg" role="radiogroup" aria-label="${name}">${list.map(o => `<button role="radio" aria-checked="${String(o[0]) === String(v)}" data-a="${a}|${o[0]}">${o[1]}</button>`).join('')}</div>`;
  const chips = (name, a, v, list) => `<div class="chips" role="group" aria-label="${name}">${list.map(o => `<button class="chip" aria-pressed="${String(o[0]) === String(v)}" data-a="${a}|${o[0]}">${o[1]}</button>`).join('')}</div>`;
  const tog = (a, on, b, s) => `<button class="tg" role="switch" aria-checked="${!!on}" data-a="${a}"><span>${b}<small class="fine">${s}</small></span><span class="sw"></span></button>`;
  const slide = (a, v, lo, hi, st, lb, trk) => `<input type="range" min="${lo}" max="${hi}" step="${st}" value="${v}" data-i="${a}" aria-label="${lb}"${trk ? ` style="--trk:${trk}"` : ''}>`;
  const bar = (k, c) => `<span class="mt ${c || ''}"><i style="width:${Math.round(clamp(k, 0, 1) * 100)}%"></i></span>`;
  const when = t => 'Ngày ' + (Math.floor(t) + 1) + ', ' + UI.clock(t);
  const days = d => (d < 1 ? 'chưa tới 1 ngày' : 'khoảng ' + Math.round(d) + ' ngày');
  const sexIc = s => (s.c || s.z > 0.6 ? ic(s.sex === 'F' ? 'female' : 'male', 's') : '');
  const mood = (t, sp) => { const c = G.comfort(t, sp || t.sp), P = G.SPECIES[sp || t.sp].name.toLowerCase(), w = c.why; return c.c >= 0.8 ? ['good', 'Nước đang rất hợp với ' + P + '.'] : c.c >= 0.6 ? ['good', 'Nước ổn với ' + P + (w ? ', vướng nhất là ' + w : '') + '.'] : c.c >= 0.35 ? ['warn', 'Tép hơi khó chịu vì ' + w + '.'] : ['bad', 'Tép đang khổ sở vì ' + w + '.']; };
  UI.mood = mood;
  const tankChips = () => (UI.S.tanks.length < 2 ? '' : chips('Chọn bể', 'cur', UI.S.cur, UI.S.tanks.map((t, i) => [i, esc(t.name)])));
  A.cur = i => { const S = UI.S; if (+i === S.cur) return; S.cur = +i; UI.pickId = 0; UI.sel = UI.sel ? new Set() : null; if (V.life) V.life.sel = V.life.target = 0; if (V.C.mode === 'follow' || V.C.mode === 'eye') V.view('near', true); V.ok && V.setTank(UI.tk()); UI.refresh(); G.Save && G.Save.touch(); };
  A.st = (k, v) => { ST[k] = v; UI.paint(); };
  A.more = () => { UI.cur.more++; UI.paint(); };
  const rebuilt = () => { if (V.ok) { V.setTank(UI.tk()); V.decor(); V.gear(); } };

  /* ---------- Bể ---------- */
  const info = (S, t) => {
    const m = mood(t), z = G.size(t), nx = G.SIZES[t.size + 1], P = G.SPECIES[t.sp], bio = Math.round(((t.bio.a + t.bio.n) / 2) * 100);
    return `${tankChips()}<div style="margin:14px 0 10px"><input type="text" data-i="tname" maxlength="22" value="${esc(t.name)}" aria-label="Tên bể"></div><p class="${m[0]}" style="font-weight:600">${esc(m[1])}</p>
    <dl class="facts"><dt>Cỡ bể</dt><dd>${z.L} lít, ${z.d.join(' × ')} cm</dd><dt>Số tép</dt><dd>${t.shrimp.length} con, bể đầy ${Math.round(t.crowd * 100)}%</dd><dt>Vi sinh trong lọc</dt><dd>${bio}%</dd><dt>Nhiệt độ phòng</dt><dd>${fx(S.room)}°C</dd></dl>
    <div class="btns"><button class="btn" data-a="deco">${ic('rot')}Sắp xếp cây, đá</button><button class="btn" data-a="do|trim">Tỉa cây bán</button></div>
    ${nx ? `<h3>Nâng kích thước</h3>${row('', nx.L + ' lít', `Đủ chỗ cho ${nx.cap} con lớn. Tép, cây và vi sinh giữ nguyên.`, buy('grow', nx.cost))}` : ''}
    <h3>Loài chính của bể</h3><p class="sub">Máy tự động và lời khuyên sẽ chỉnh nước theo loài này. ${esc(P.note)}</p>${chips('Loài chính', 'tsp', t.sp, Object.keys(G.SPECIES).map(k => [k, G.SPECIES[k].name]))}
    <h3>Nền bể</h3>${Object.keys(G.BASES).map(b => { const B = G.BASES[b]; return row('', B.name, esc(b === 'soil' && t.base === 'soil' ? B.note + ' Còn ' + Math.round(t.bio.soil * 100) + '%.' : B.note), t.base === b && !(b === 'soil' && t.bio.soil < 0.5) ? done('Đang dùng') : buy('base|' + b, B.cost * z.L, 0, t.base === b ? 'Thay mới' : '')); }).join('')}`;
  };
  const allTanks = S => {
    const n = S.tanks.length;
    return `${S.tanks.map((t, i) => { const m = mood(t); return `<button class="row ${i === S.cur ? 'on' : ''}" data-a="cur|${i}">${t.shrimp.length ? shPic(t.shrimp.slice().sort((a, b) => b.c - a.c || b.q - a.q)[0]) : `<span class="pic"></span>`}<span class="t"><b>${esc(t.name)}</b><small>${G.size(t).L} lít, ${t.shrimp.length} tép, ${fx(t.w.T)}°C</small><small class="${m[0]}">${esc(m[1])}</small></span></button>`; }).join('')}
    ${n < 4 ? `<h3>Dựng bể số ${n + 1}</h3><p class="sub">Bể mới 40 lít, kèm lọc, sưởi, quạt và đèn cơ bản. Tách riêng từng giống để không lai lẫn.</p>${Object.keys(G.SPECIES).map(k => { const P = G.SPECIES[k]; return row(pic('s:' + { bee: 'cbs', neo: 'blue', sula: 'card', yama: 'yama' }[k] + ':3'), P.name, `${P.hard}. ${esc(P.note)}`, buy('newtank|' + k, G.NEW_TANK[n], G.TANK_LV[n])); }).join('')}` : ''}`;
  };
  const logs = S => (S.log.length ? S.log.slice(0, 30 * UI.cur.more).map(e => `<div class="log">${ic(UI.KIND[e.k] || 'info', e.k === 'warn' || e.k === 'dead' ? 'bad' : e.k === 'birth' || e.k === 'coin' ? 'good' : '')}<span>${esc(e.m)}</span><small>${when(e.t)}</small></div>`).join('') + (S.log.length > 30 * UI.cur.more ? '<button class="btn wide" data-a="more" style="margin-top:12px">Xem thêm</button>' : '') : '<p class="lead">Chưa có gì.</p>');
  VW.tank = { title: 'Bể', tabs: [['info', 'Thông tin'], ['all', 'Các bể'], ['log', 'Nhật ký']], body: (tab, c, S, t) => (tab === 'all' ? allTanks(S) : tab === 'log' ? logs(S) : info(S, t)) };
  I.tname = v => { UI.tk().name = v.trim().slice(0, 22) || 'Bể'; }; C.tname = () => { G.Save && G.Save.touch(); UI.refresh(); };
  A.deco = () => UI.decoMode(); A.grow = () => { UI.res(act.grow(UI.S, UI.tk())); rebuilt(); }; A.base = b => { UI.res(act.newBase(UI.S, UI.tk(), b)); rebuilt(); };
  A.tsp = k => { const t = UI.tk(); t.sp = k; if (k === 'sula' && t.set.T < 26) t.set.T = 27.5; else if (k !== 'sula' && t.set.T > 26) t.set.T = 23.5; UI.refresh(); G.Save && G.Save.touch(); };
  A.newtank = k => { const r = UI.res(act.newTank(UI.S, k)); if (r.ok) { V.ok && V.setTank(UI.tk()); UI.refresh(); } };
  A.do = k => { const S = UI.S, t = UI.tk(); UI.res({ trim: act.trim, siphon: act.siphon, scrape: act.scrape, rinse: act.rinse, clear: act.clearFood, topup: act.topup }[k](S, t)); if (k === 'trim' && V.ok) V.decor(); };

  /* ---------- Tép ---------- */
  const FLT = [['all', 'Tất cả', () => 1], ['F', 'Tép cái', s => s.c && s.sex === 'F'], ['M', 'Tép đực', s => s.c && s.sex === 'M'], ['egg', 'Ôm trứng', s => s.e], ['baby', 'Còn nhỏ', s => s.z < 0.6], ['top', 'Hạng S trở lên', s => s.c && G.gradeIdx(s.q) >= 3], ['low', 'Hạng C và B', s => s.c && G.gradeIdx(s.q) < 2]];
  const SRT = [['val', 'Giá cao trước'], ['q', 'Đẹp trước'], ['new', 'Nhỏ tuổi trước'], ['weak', 'Yếu trước']];
  const pool = () => { const S = UI.S, t = UI.tk(), f = FLT.find(x => x[0] === ST.flt)[2]; const l = t.shrimp.filter(f), P = new Map(l.map(s => [s, G.price(S, s, t)])); l.sort({ val: (a, b) => P.get(b) - P.get(a), q: (a, b) => b.c - a.c || b.q - a.q, new: (a, b) => a.a - b.a, weak: (a, b) => a.h - b.h }[ST.srt]); return [l, P]; };
  const line2 = (s, t) => (!s.c ? (G.colorIn(s, t) < 1 ? 'sắp lên màu' : 'lên màu sau ' + days(G.colorIn(s, t))) : UI.stage(s) + (s.e ? (s.e.p >= 1 ? ', đang đẻ' : ', ôm ' + s.e.n + ' trứng') : s.rut > 0 ? ', đang gọi tép đực' : '')) + (s.h < 45 ? ', yếu' : '');
  const list = (S, t) => {
    const [l, P] = pool(), n = 40 * UI.cur.more, sel = UI.sel;
    return `${tankChips()}${chips('Lọc', 'st|flt', ST.flt, FLT)}<div class="btns" style="margin:8px 0 4px"><button class="btn" data-a="srt">${ic('down')}${SRT.find(x => x[0] === ST.srt)[1]}</button><button class="btn" data-a="multi" aria-pressed="${!!sel}">${sel ? 'Bỏ chọn' : 'Chọn nhiều con'}</button>${sel ? '<button class="btn" data-a="selall">Chọn hết</button>' : ''}</div>
    ${l.length ? l.slice(0, n).map(s => { const on = sel && sel.has(s.id); return `<button class="row ${on ? 'sel' : ''}" data-k="${s.id}" data-a="${sel ? 'pickn' : 'prof'}|${s.id}"${sel ? ` aria-pressed="${on}"` : ''}>${sel ? `<span class="ck">${ic('check')}</span>` : ''}${shPic(s)}<span class="t"><b>${esc(G.nameOf(s))}</b><small>${esc(UI.kind(s))}</small><small>${line2(s, t)}</small></span><span class="r"><b class="num">${money(P.get(s))}</b>${s.lock ? `<small style="display:inline-block">${ic('lock')}</small>` : ''}</span></button>`; }).join('') : `<p class="lead">${t.shrimp.length ? 'Không có con nào hợp bộ lọc này.' : 'Bể chưa có tép.'}</p>`}${l.length > n ? '<button class="btn wide" data-a="more" style="margin-top:12px">Xem thêm</button>' : ''}`;
  };
  const picked = () => { const t = UI.tk(), S = UI.S, l = t.shrimp.filter(s => UI.sel.has(s.id)), k = l.filter(s => !s.lock && !(s.e && s.e.p >= 1)); return { l, k, sum: k.reduce((a, s) => a + G.price(S, s, t), 0) }; };
  A.srt = () => { ST.srt = SRT[(SRT.findIndex(x => x[0] === ST.srt) + 1) % SRT.length][0]; UI.paint(); }; A.multi = () => { UI.sel = UI.sel ? null : new Set(); UI.paint(); }; A.selall = () => { pool()[0].forEach(s => { if (!s.lock) UI.sel.add(s.id); }); UI.paint(); };
  A.pickn = id => { const s = UI.sel; s.has(+id) ? s.delete(+id) : s.add(+id); UI.paint(); };
  A.selln = () => { const p = picked(); if (!p.k.length) return UI.toast('Những con này đang bị khóa hoặc đang đẻ.', 'warn'); if (ST.conf !== 'n' && p.k.length === UI.tk().shrimp.length) { ST.conf = 'n'; UI.toast('Bán hết là bể trống. Bấm lần nữa để bán.', 'warn'); return; } ST.conf = ''; const r = UI.res(act.sell(UI.S, UI.tk(), p.k.map(s => s.id))); if (r.ok) UI.sel = new Set(); UI.refresh(); };
  A.moven = i => { const p = picked(), S = UI.S; const r = UI.res(act.move(S, UI.tk(), p.l.map(s => s.id), S.tanks[+i])); if (r.ok) { UI.sel = new Set(); ST.mv = 0; UI.refresh(); } };
  A.mvopen = () => { ST.mv = ST.mv ? 0 : 1; UI.paint(); };

  /* lai giống */
  const bigFM = t => { const f = x => t.shrimp.filter(s => s.c && s.sp !== 'yama' && G.isAdult(s) && s.sex === x).sort((a, b) => b.q - a.q); return [f('F'), f('M')]; };
  const genes = s => G.LOCI[s.sp].map(l => { const v = s.g[l.k], a = [...new Set(v)]; return `<div class="gene"><span>${l.name}</span><span>${a.map(x => l.a[x]).join(' và ')}${a.length > 1 ? '<small class="fine">Mang gen ẩn, con cháu có thể ra.</small>' : ''}</span></div>`; }).join('');
  const RCP = [['snow', 'gold', 'Hai gen phủ trắng'], ['btig', 'rtig', 'Hai gen sọc cọp'], ['oebt', 'tang', 'Sọc cọp, thêm hai gen trắng'], ['kk', 'ruby', 'Hai gen Taiwan'], ['panda', 'wine', 'Taiwan, thêm một gen trắng'], ['bolt', 'rbolt', 'Taiwan, thêm hai gen trắng'], ['bpin', 'rpin', 'Taiwan và sọc cọp'], ['bgal', 'rgal', 'Taiwan, sọc cọp, một gen trắng'], ['bboa', 'rboa', 'Taiwan, sọc cọp, hai gen trắng']];
  const breed = (S, t) => {
    const [F, M] = bigFM(t), b = ST.br, f = F.find(s => s.id === b.F) || F[0], m = M.find(s => s.id === b.M && (!f || s.sp === f.sp)) || M.find(s => !f || s.sp === f.sp);
    const card = (s, k, lb) => `<button data-a="brpick|${k}" aria-pressed="${ST.pick === k}">${s ? shPic(s) : '<span class="pic"></span>'}<b>${s ? esc(G.nameOf(s)) : lb}</b><small>${s ? esc(UI.kind(s)) : 'Chưa có con trưởng thành'}</small></button>`;
    let h = `${tankChips()}<p class="lead">Chọn một cặp để xem trước đàn con. Gen lặn phải nhận từ cả bố lẫn mẹ mới hiện ra ngoài.</p><div class="pair">${card(f, 'F', 'Tép mẹ')}${card(m, 'M', 'Tép bố')}</div>`;
    if (ST.pick) h += `<h3>Chọn ${ST.pick === 'F' ? 'tép mẹ' : 'tép bố'}</h3>${(ST.pick === 'F' ? F : M).slice(0, 14).map(s => `<button class="row" data-a="brset|${s.id}">${shPic(s)}<span class="t"><b>${esc(G.nameOf(s))}</b><small>${esc(UI.kind(s))}</small></span></button>`).join('') || '<p class="sub">Bể này chưa có con nào.</p>'}`;
    else if (f && m) {
      const q = (f.q + m.q) / 2, lo = G.grade(clamp(q - 0.09, 0, 1)).g, hi = G.grade(clamp(q + 0.09, 0, 1)).g;
      h += `<h3>Đàn con dự kiến</h3><p class="sub">Phần lớn đạt hạng ${lo === hi ? lo : lo + ' đến ' + hi}. Thỉnh thoảng có con vượt trội hẳn bố mẹ.</p>`;
      h += S.own.gene ? G.forecast(f.sp, f.g, m.g).slice(0, 8).map(o => `<div class="fc">${pic('s:' + o.id + ':' + G.gradeIdx(q))}<b>${G.STRAIN[o.id].name}</b><span class="num">${fx(o.p * 100, o.p < 0.1 ? 1 : 0)}%</span>${bar(o.p, 'crs')}</div>`).join('') : `<p>Cần kính hiển vi và kit gen để đọc gen ẩn và tính tỉ lệ từng giống.</p><button class="btn wide" data-a="go|shop:farm" style="margin-top:10px">Xem trong Cửa hàng</button>`;
      if (S.tanks.length > 1) h += `<p class="sub" style="margin-top:14px">Tép cái tự chọn bạn trong bể. Muốn chắc chắn đúng cặp này, chuyển cả hai sang bể riêng:</p><div class="btns">${S.tanks.map((x, i) => (x === t ? '' : `<button class="btn" data-a="brmove|${i}|${f.id}|${m.id}">Sang ${esc(x.name)}</button>`)).join('')}</div>`;
    }
    if (t.sp !== 'neo' && t.sp !== 'yama' && t.sp !== 'sula') h += `<h3>Công thức gen tép ong</h3><p class="sub">Bản đen trội hơn bản đỏ. Bản đỏ cần thêm hai gen đỏ.</p>${RCP.map(r => `<div class="row">${pic('s:' + r[0] + ':4', 'sq')}${pic('s:' + r[1] + ':4', 'sq')}<div class="t"><b>${G.STRAIN[r[0]].name}, ${G.STRAIN[r[1]].name}</b><small>${r[2]}</small></div></div>`).join('')}`;
    else if (t.sp === 'neo') h += '<h3>Công thức tép màu</h3><p class="sub">Cùng màu sinh cùng màu. Hai màu khác nhau sinh tép hoang, nhưng tép hoang vẫn giấu gen màu của bố mẹ. Rili cần hai gen rili.</p>';
    return h;
  };
  A.brpick = k => { ST.pick = ST.pick === k ? 0 : k; UI.paint(); }; A.brset = id => { ST.br[ST.pick] = +id; ST.pick = 0; UI.paint(); };
  A.brmove = (i, f, m) => { const S = UI.S; UI.res(act.move(S, UI.tk(), [+f, +m], S.tanks[+i])); };

  /* bộ sưu tập */
  const dex = S => `<p class="lead">${Object.keys(S.dex).length} trong ${G.STRAINS.length} giống đã từng nuôi.</p>${Object.keys(G.SPECIES).map(k => `<h3>${G.SPECIES[k].name}</h3><div class="dex">${G.STRAINS.filter(s => s.sp === k).map(s => { const d = S.dex[s.id]; return `<button class="${d ? '' : 'un'}" data-a="strain|${s.id}">${pic('s:' + s.id + ':' + (d ? G.gradeIdx(d.q) : 3))}${s.name}</button>`; }).join('')}</div>`).join('')}`;
  A.strain = id => UI.open('strain', null, id);
  VW.shrimp = {
    title: 'Tép', tabs: [['list', 'Đàn tép'], ['breed', 'Lai giống'], ['dex', 'Bộ sưu tập']], body: (tab, c, S, t) => (tab === 'breed' ? breed(S, t) : tab === 'dex' ? dex(S) : list(S, t)),
    foot(tab, c, S, t) { if (tab !== 'list' || !UI.sel) return ''; const p = picked(); if (ST.mv && p.l.length) return `<p>Chuyển ${p.l.length} con sang</p>${S.tanks.map((x, i) => (x === t ? '' : `<button class="btn" data-a="moven|${i}">${esc(x.name)}</button>`)).join('')}<button class="x" data-a="mvopen" aria-label="Thôi">${ic('x')}</button>`; return `<p>${p.l.length ? `Đã chọn ${p.l.length} con${p.k.length < p.l.length ? `<br>${p.l.length - p.k.length} con không bán được` : ''}` : 'Chạm để chọn tép'}</p>${S.tanks.length > 1 && p.l.length ? '<button class="btn" data-a="mvopen">Chuyển bể</button>' : ''}<button class="btn pri" data-a="selln" ${p.k.length ? '' : 'disabled'}>Bán ${p.k.length ? money(p.sum) : ''}</button>`; }
  };

  /* ---------- hồ sơ một con ---------- */
  const plate = (label, arrows) => `<div class="plate" data-k="plate"><canvas data-keep="1" id="pcv" role="img" aria-label="${esc(label)}"></canvas>${arrows ? `<button class="x l" data-a="step|-1" aria-label="Con trước">${ic('back')}</button><button class="x r" data-a="step|1" aria-label="Con sau">${ic('next')}</button>` : ''}</div>`;
  const live = s => {
    const cv = doc.getElementById('pcv'); if (!cv || !V.ok) return; const L = G.Pics.live, k = Math.min(2, root.devicePixelRatio || 1), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
    if (!L || L.cv !== cv || L.s.id !== s.id) G.Pics.live = { cv, s, yaw: L && L.cv === cv ? L.yaw : -0.42, t: L ? L.t : 0, drag: false }; else L.s = s;
    if (!cv._b) { cv._b = 1; let x0 = 0; cv.addEventListener('pointerdown', e => { x0 = e.clientX; if (G.Pics.live) G.Pics.live.drag = true; }); cv.addEventListener('pointermove', e => { const o = G.Pics.live; if (!o || !o.drag || !e.buttons) return; o.yaw += (e.clientX - x0) * 0.011; x0 = e.clientX; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => cv.addEventListener(n, () => { if (G.Pics.live) G.Pics.live.drag = false; })); }
  };
  const kin = (id, sx) => { if (!id) return 'Mua ở tiệm'; const f = UI.find(id); return f ? `<button class="btn quiet" style="padding:0" data-a="prof|${id}">${esc(G.nameOf(f[1]))}${ic('next')}</button>` : (sx === 'F' ? 'Tép mẹ' : 'Tép bố') + ' #' + id + ', đã đi'; };
  const prof = (c, S) => {
    const f = UI.find(c.arg); if (!f) return '<p class="lead">Con này không còn trong trại nữa.</p><button class="btn wide" data-a="go|shrimp:list" style="margin-top:12px">Về đàn tép</button>';
    const [t, s] = f, g = G.grade(s.q), st = G.STRAIN[s.st], e = s.e, kids = S.tanks.reduce((n, x) => n + x.shrimp.filter(y => y.ma === s.id || y.pa === s.id).length, 0), dT = e ? ((1 - e.p) * 28) / Math.pow(2, (t.w.T - 24) / 9) : 0;
    const b = (n, v, c2, tx) => `<div class="kv"><b style="min-width:6.4em">${n}</b>${bar(v, c2)}<span class="v">${tx}</span></div>`, lv = v => (v > 0.6 ? 'good' : v > 0.35 ? 'warn' : 'bad');
    const dad = e && UI.find(e.pa);
    return `${plate(UI.kind(s), t.shrimp.length > 1)}<div class="pn"><input type="text" data-i="nm|${s.id}" maxlength="18" value="${esc(s.nm || '')}" placeholder="Tép #${s.id}, đặt tên nhé" aria-label="Tên con tép"><button class="btn" data-a="lock|${s.id}" aria-pressed="${!!s.lock}" aria-label="${s.lock ? 'Bỏ khóa' : 'Khóa, không bán'}">${ic(s.lock ? 'lock' : 'unlock')}</button></div>
    <p style="font-weight:600;font-size:17px;margin-top:8px">${s.c ? st.name + ', hạng ' + g.g : 'Tép con chưa lên màu'}</p><p class="sub">${s.c ? (s.sex === 'F' ? 'Tép cái' : 'Tép đực') + ', ' : ''}${UI.stage(s)}, ${s.a < 1 ? 'mới sinh' : Math.round(s.a) + ' ngày tuổi'}${s.gen ? ', đời F' + s.gen : ''}${s.md ? ', giải ' + s.md + ' hội thi' : ''}. ${s.c ? esc(st.about) : (G.colorIn(s, t) < 1 ? 'Sắp lên màu' : 'Lên màu sau ' + days(G.colorIn(s, t))) + ', lúc đó mới biết nó là giống gì.'}</p>
    ${e ? `<h3>${e.p >= 1 ? 'Đang đẻ' : 'Đang ôm ' + e.n + ' trứng'}</h3>${bar(e.p >= 1 ? 1 - e.n / Math.max(1, e.n0) : e.p, 'crs')}<p class="sub">${e.p >= 1 ? 'Còn ' + e.n + ' tép con chưa rời mẹ.' : (dT < 1 ? 'Sắp nở, khoảng ' + UI.real(dT) + ' nữa ngoài đời.' : 'Nở sau ' + days(dT) + ' trong bể, tức ' + UI.real(dT) + ' ngoài đời.')} Bố là ${dad ? esc(G.nameOf(dad[1])) : 'tép #' + e.pa + ', đã đi'}.</p>` : s.c && s.sex === 'F' && G.isAdult(s) && s.sp !== 'yama' ? `<p class="sub">${s.rut > 0 ? 'Vừa lột vỏ và đang gọi tép đực.' : 'Buồng trứng đầy ' + Math.round(s.sad * 100) + '%. ' + (s.sad > 0.74 ? 'Lần lột vỏ tới là có thể giao phối.' : 'Đầy rồi tép mới gọi bạn sau khi lột vỏ.')}</p>` : ''}
    <div style="margin-top:6px">${s.c ? b('Màu và vân', s.q, '', Math.round(s.q * 100) + '/100') : ''}${b('Sức khỏe', s.h / 100, lv(s.h / 100), Math.round(s.h) + '%')}${b('Độ no', s.s, lv(s.s + 0.2), Math.round(s.s * 100) + '%')}${b('Trưởng thành', s.z / (s.sex === 'M' ? 0.92 : 1), '', Math.round((s.z / (s.sex === 'M' ? 0.92 : 1)) * 100) + '%')}</div>
    <dl class="facts"><dt>Lột vỏ tới</dt><dd>${e ? 'sau khi đẻ xong' : days(s.m)}</dd><dt>Mẹ</dt><dd>${kin(s.ma, 'F')}</dd><dt>Bố</dt><dd>${kin(s.pa, 'M')}</dd><dt>Con đang sống</dt><dd>${kids}</dd><dt>Ở bể</dt><dd>${esc(t.name)}</dd></dl>
    ${s.c ? `<h3>Gen</h3>${S.own.gene ? genes(s) || '<p class="sub">Loài này chỉ có một kiểu màu.</p>' : `<p class="sub">Chưa đọc được. Cần kính hiển vi và kit gen, có trong Cửa hàng, mục Trại.</p>`}` : ''}
    ${S.tanks.length > 1 ? `<h3>Chuyển bể</h3><div class="btns">${S.tanks.map((x, i) => (x === t ? '' : `<button class="btn" data-a="mv1|${s.id}|${i}">${esc(x.name)}</button>`)).join('')}</div>` : ''}`;
  };
  VW.prof = {
    nav: 'shrimp', back: 'go|shrimp:list', title(c) { const f = UI.find(c.arg); return f ? G.nameOf(f[1]) : 'Tép'; }, body: (tab, c, S) => prof(c, S),
    foot(tab, c, S) { const f = UI.find(c.arg); if (!f) return ''; const s = f[1], v = G.price(S, s, f[0]); return `<button class="btn" style="flex:1" data-a="gofollow|${s.id}">${ic('aim')}Đi theo</button>${s.lock ? `<button class="btn no" style="flex:1" disabled>Đang khóa</button>` : s.e && s.e.p >= 1 ? '<button class="btn no" style="flex:1" disabled>Đang đẻ</button>' : `<button class="btn pri" style="flex:1" data-a="sell1|${s.id}">${ST.conf === 's' + s.id ? 'Bán thật nhé' : 'Bán'} ${money(v)}</button>`}`; },
    after(c) { const f = UI.find(c.arg); if (f) { live(f[1]); if (V.life && f[0] === UI.tk()) V.life.sel = f[1].id; } }
  };
  A.step = d => { const f = UI.find(UI.cur.arg), t = f ? f[0] : UI.tk(), l = t.shrimp.slice().sort((a, b) => b.c - a.c || b.z - a.z || a.id - b.id); if (!l.length) return; const i = f ? l.indexOf(f[1]) : 0; ST.conf = ''; UI.cur.arg = l[(i + +d + l.length) % l.length].id; UI.pickId = UI.cur.arg; UI.paint(); };
  A.lock = id => { const f = UI.find(+id); if (!f) return; f[1].lock = f[1].lock ? 0 : 1; UI.toast(f[1].lock ? 'Đã khóa, con này sẽ không bị bán nhầm.' : 'Đã bỏ khóa.'); UI.refresh(); G.Save && G.Save.touch(); };
  A.gofollow = id => { const f = UI.find(+id); if (!f) return; const i = UI.S.tanks.indexOf(f[0]); if (i !== UI.S.cur) A.cur(i); UI.close(); UI.follow(+id, 'follow'); };
  A.mv1 = (id, i) => { const f = UI.find(+id); if (f) UI.res(act.move(UI.S, f[0], [+id], UI.S.tanks[+i])); };
  A.sell1 = id => { const f = UI.find(+id); if (!f) return; const s = f[1]; if (ST.conf !== 's' + id && (s.nm || s.e || G.gradeIdx(s.q) >= 4)) { ST.conf = 's' + id; return UI.paint(); } ST.conf = ''; const r = act.sell(UI.S, f[0], [+id]); if (r.ok) { if (UI.pickId === +id) { UI.pickId = 0; if (V.life) V.life.sel = 0; } UI.open('shrimp', 'list'); } UI.res(r); };
  I.nm = (v, id) => { const f = UI.find(+id); if (!f) return; const n = v.trim().slice(0, 18); if (n) f[1].nm = n; else delete f[1].nm; }; C.nm = () => { G.Save && G.Save.touch(); UI.refresh(); };

  VW.strain = {
    nav: 'shrimp', back: 'go|shrimp:dex', title: c => G.STRAIN[c.arg].name,
    body(tab, c, S) { const s = G.STRAIN[c.arg], d = S.dex[s.id], r = RCP.find(x => x[0] === s.id || x[1] === s.id); return `${plate(s.name)}<p style="margin-top:12px">${esc(s.about)}</p><dl class="facts"><dt>Loài</dt><dd>${G.SPECIES[s.sp].name}</dd><dt>Giá hạng A</dt><dd>${money(s.price * (S.mk[s.id] || 1))}</dd>${s.buy === false ? '' : `<dt>Mua được từ</dt><dd>uy tín cấp ${s.lv}</dd>`}${r ? `<dt>Gen</dt><dd>${r[2].replace(/^[HS]/, x => x.toLowerCase())}</dd>` : ''}<dt>Của bạn</dt><dd>${d ? 'có từ ngày ' + (Math.floor(d.t) + 1) + ', đẹp nhất hạng ' + G.grade(d.q).g : 'chưa từng nuôi'}</dd></dl>${s.buy === false ? '' : `<button class="btn wide" data-a="toshop|${s.sp}">Xem trong Cửa hàng</button>`}`; },
    after(c) { const s = G.STRAIN[c.arg], d = UI.S.dex[s.id]; live({ id: 'x' + s.id, st: s.id, sp: s.sp, q: d ? d.q : 0.62, seed: 0.37, z: 1, c: 1, sex: 'M', sad: 0 }); }
  };
  A.toshop = sp => { ST.sp = sp; UI.open('shop', 'shrimp'); };

  /* ---------- Cho ăn ---------- */
  VW.feed = {
    title: 'Cho ăn',
    body(tab, c, S, t) {
      const lv = G.level(S), sat = t.shrimp.length ? t.shrimp.reduce((a, s) => a + s.s, 0) / t.shrimp.length : 0, inn = {}; t.food.forEach(f => { const o = (inn[f.k] = inn[f.k] || { u: 0, r: 0 }); o.u += f.u; if (f.a > G.FOODS[f.k].hold) o.r = 1; });
      return `${tankChips()}<p class="lead">Chọn món rồi chạm vào nền bể để thả. Độ no của đàn: <b class="${sat > 0.45 ? 'good' : sat > 0.25 ? 'warn' : 'bad'}">${Math.round(sat * 100)}%</b>. ${Object.keys(inn).length ? 'Trong bể còn ' + Object.keys(inn).map(k => G.FOODS[k].n.toLowerCase() + (inn[k].r ? ' (đang rữa)' : '')).join(', ') + '.' : 'Trong bể đã hết thức ăn.'}</p>
      ${Object.keys(G.FOODS).map(k => { const f = G.FOODS[k], d = f.u / Math.max(0.4, t.mass || 0.4); return `<button class="row ${lv < f.lv ? 'off' : ''}" data-a="food|${k}" ${lv < f.lv ? 'disabled' : ''}>${pic('f:' + k, 'sq')}<span class="t"><b>${f.n}</b><small>${esc(f.d)}</small>${lv < f.lv ? '' : `<small>Một phần đủ cho đàn này ${d > 40 ? 'hơn 40' : Math.max(1, Math.round(d))} ngày.</small>`}</span><span class="r"><b>${lv < f.lv ? 'Cấp ' + f.lv : money(f.cost)}</b></span></button>`; }).join('')}
      ${t.food.length ? `<button class="btn wide" data-a="do|clear" style="margin-top:14px">Vớt thức ăn thừa</button>` : ''}
      ${t.auto.feeder ? `<h3>Máy cho ăn</h3><p class="sub">Tự thả món này khi tép đói, kể cả lúc bạn tắt máy.</p>${chips('Món cho máy', 'feedk', t.feedK, Object.keys(G.FOODS).filter(k => G.FOODS[k].lv <= lv).map(k => [k, G.FOODS[k].n]))}` : `<p class="sub" style="margin-top:14px">Tắt máy lâu thì nên có máy cho ăn tự động, trong Cửa hàng, mục Tự động.</p>`}`;
    }
  };
  A.food = k => UI.feedMode(k); A.feedk = k => { UI.tk().feedK = k; UI.paint(); G.Save && G.Save.touch(); };

  /* ---------- Chăm sóc ---------- */
  const band = (lo, hi, a, b) => { const p = v => clamp(((v - lo) / (hi - lo)) * 100, 0, 100).toFixed(1) + '%'; return `linear-gradient(90deg,#0f0b08 ${p(a)},#5d8a4c ${p(a)} ${p(b)},#0f0b08 ${p(b)})`; };
  const temp = (S, t) => {
    const P = G.SPECIES[t.sp], r = P.T, L = lvl(t.w.T, r), H = G.eq(t, 'heater'), K = G.eq(t, 'cooler'), d = t.duty || { heat: 0, cool: 0 }, off = t.set.hrs + G.LIGHT_ON, hm = h => Math.floor(h) + ':' + (h % 1 ? '30' : '00');
    return `${tankChips()}<div class="big"><b class="${L[0]}">${fx(t.w.T)}°C</b><span>nước lúc này<br>phòng ${fx(S.room)}°C</span></div><h3>Muốn giữ ở ${fx(t.set.T)}°C</h3><div class="sl"><button class="btn" data-a="tadd|-0.5" aria-label="Giảm nửa độ">${ic('minus')}</button>${slide('T', t.set.T, 17, 32, 0.5, 'Nhiệt độ muốn giữ', band(17, 32, r[1], r[2]))}<button class="btn" data-a="tadd|0.5" aria-label="Tăng nửa độ">${ic('plus')}</button></div><p class="sub">Vùng xanh là khoảng ${P.name.toLowerCase()} thích: ${fx(r[1], r[1] % 1 ? 1 : 0)} đến ${fx(r[2], r[2] % 1 ? 1 : 0)}°C. Nước ấm trứng nở nhanh hơn nhưng tép già sớm hơn.</p>
    ${tog('set|heat', t.set.heat, 'Sưởi', `${H.n}, ${d.heat > 0.02 ? 'đang chạy ' + Math.round(d.heat * 100) + '%' : t.set.heat ? 'đang nghỉ' : 'đã tắt'}`)}${tog('set|cool', t.set.cool, 'Làm mát', `${K.n}, ${d.cool > 0.02 ? 'đang chạy ' + Math.round(d.cool * 100) + '%' : t.set.cool ? 'đang nghỉ' : 'đã tắt'}`)}
    <h3>Đèn ${t.set.hrs} giờ mỗi ngày</h3>${slide('hrs', t.set.hrs, 0, 14, 1, 'Số giờ bật đèn')}<p class="sub">${t.set.hrs ? 'Bật ' + hm(G.LIGHT_ON) + ', tắt ' + hm(off) + '.' : 'Tắt hẳn, cây sẽ yếu dần.'} Quá 10 giờ thì rêu hại mọc nhanh.</p>
    <h3>Sủi khí</h3>${seg('Sủi khí', 'air', t.set.air, [[0, 'Tắt'], [1, 'Vừa'], [2, 'Mạnh']])}<p class="sub">Oxy đang ở ${fx(t.w.o2)} mg/L. Tép cần trên 5.</p>`;
  };
  const read = (n, v, d, r, lo, hi, L, note) => { const p = x => clamp((x - lo) / (hi - lo), 0, 1) * 100; return `<div class="kv"><b style="min-width:4.6em">${n}</b><span class="rg"><i style="left:${p(r[0]).toFixed(1)}%;right:${(100 - p(r[1])).toFixed(1)}%"></i><u style="left:${p(v).toFixed(1)}%"></u></span><span class="v ${L[0]}">${mk(L[1])}${fx(v, d)}</span>${note && L[0] !== 'good' ? `<small>${note}</small>` : ''}</div>`; };
  const water = (S, t) => {
    const w = t.w, P = G.SPECIES[t.sp], p = ST.wc / 100, o = act.waterPreview(S, t, p, ST.src), c = act.waterCost(S, t, p, ST.src), L = G.size(t).L, ph = lvl(w.pH, P.pH);
    const no3 = w.no3 <= P.no3 ? ['good', ''] : w.no3 < P.no3max * 0.7 ? ['warn', 'up'] : ['bad', 'up'], no2 = w.no2 < 0.18 ? ['good', ''] : w.no2 < 0.6 ? ['warn', 'up'] : ['bad', 'up'], o2 = w.o2 >= 5.5 ? ['good', ''] : w.o2 > 4 ? ['warn', 'dn'] : ['bad', 'dn'];
    const ch = (n, a, b, d) => (Math.abs(a - b) < Math.pow(10, -d) / 2 ? '' : `<dt>${n}</dt><dd class="num">${fx(a, d)} còn ${fx(b, d)}</dd>`.replace(' còn ', b > a ? ' lên ' : ' còn '));
    return `${tankChips()}<div style="margin-top:8px">${read('NH3', w.tan * 1.2, 2, [0, 0.12], 0, 1.2, UI.toxLvl(w), 'Độc. pH và nhiệt độ càng cao thì càng độc.')}${read('NO2', w.no2, 2, [0, 0.18], 0, 1.2, no2, 'Vi sinh chưa kịp xử lý.')}${read('NO3', w.no3, 0, [0, P.no3], 0, P.no3max, no3, 'Thay nước hoặc thêm cây để kéo xuống.')}${read('pH', w.pH, 1, [P.pH[1], P.pH[2]], P.pH[0], P.pH[3], ph, ph[1] === 'up' ? 'Hạ bằng tannin, lá bàng, lũa hoặc đất nền.' : 'Nâng bằng KH.')}${read('GH', w.gh, 1, [P.gh[1], P.gh[2]], 0, P.gh[3], lvl(w.gh, P.gh), 'Khoáng để tép làm vỏ mới.')}${read('KH', w.kh, 1, [Math.max(0, P.kh[1]), P.kh[2]], 0, P.kh[3], lvl(w.kh, P.kh), 'Độ đệm, giữ cho pH không nhảy.')}${read('Oxy', w.o2, 1, [5.5, 10], 1, 10, o2, 'Tăng sủi hoặc giảm bớt tép.')}</div>
    <p class="sub num" style="margin-top:10px">TDS ${Math.round(w.tds)}. Mực nước ${Math.round(w.lv * 100)}%.</p>${w.lv < 0.985 ? `<button class="btn wide" data-a="do|topup">${ic('drop')}Châm nước cho đầy, ${money((1 - w.lv) * L * G.roPrice(S))}</button>` : ''}
    <h3>Thay ${ST.wc}% nước</h3>${seg('Nguồn nước', 'src', ST.src, [['ro', 'RO pha khoáng'], ['tap', 'Nước máy khử clo']])}${slide('wc', ST.wc, 5, 60, 5, 'Phần trăm nước thay')}<dl class="facts" style="margin-top:4px">${ch('NH3', w.tan * 1.2, o.tan * 1.2, 2)}${ch('NO3', w.no3, o.no3, 0)}${ch('GH', w.gh, o.gh, 1)}${ch('KH', w.kh, o.kh, 1)}${ch('Nhiệt độ', w.T, o.T, 1)}</dl>
    <p class="${o.shock > 0.25 ? 'bad' : o.shock > 0.05 ? 'warn' : 'sub'}" style="margin-bottom:10px">${o.shock > 0.25 ? 'Đổi quá nhanh, tép sẽ sốc và có con rớt trứng.' : o.shock > 0.05 ? 'Hơi gắt, tép có thể sốc nhẹ.' : 'Thay êm, tép không bị sốc. Nước mới còn kích tép cái lột vỏ và giao phối.'}</p><button class="btn pri wide" data-a="wc">Thay ${ST.wc}% nước, ${money(c)}</button>
    <h3>Châm thêm</h3>${[['gh', 'Khoáng GH', 'Tăng 1 độ GH, tép lột vỏ dễ hơn.'], ['kh', 'Đệm KH', 'Tăng 1 độ KH, nâng và giữ pH.'], ['tan', 'Tannin lá bàng', 'Hạ nhẹ pH, nước hơi vàng.'], ['bac', 'Vi sinh', `Lọc đang có ${Math.round(((t.bio.a + t.bio.n) / 2) * 100)}% vi sinh.`]].concat(t.pest ? [['worm', 'Thuốc diệt sán', 'Bể đang có sán, chúng ăn tép con.']] : []).map(x => row('', x[1], x[2], buy('dose|' + x[0], act.doseCost(t, x[0])))).join('')}`;
  };
  const clean = (S, t) => {
    const w = t.w, L = G.size(t).L, lvw = (v, a, b, x) => (v < a ? ['good', x[0]] : v < b ? ['warn', x[1]] : ['bad', x[2]]), k = [['siphon', 'Hút cặn nền', lvw(w.waste / L, 0.35, 0.9, ['Nền sạch', 'Có ít mùn', 'Mùn dày, dễ sinh sán']), 'Hút'], ['scrape', 'Cạo rêu kính', lvw(t.alg, 0.18, 0.45, ['Kính trong', 'Rêu lấm tấm', 'Rêu bám kín']), 'Cạo'], ['rinse', 'Vò lọc', lvw(t.bio.clog, 0.3, 0.6, ['Lọc thông', 'Bắt đầu bít', 'Lọc bị bít']), 'Vò'], ['clear', 'Vớt thức ăn, vỏ và xác', lvw(t.dead.length, 1, 2, [t.food.length + t.shells.length ? t.food.length + ' món ăn, ' + t.shells.length + ' vỏ tép' : 'Không có gì', 'Có xác tép', t.dead.length + ' xác tép']), 'Vớt']];
    return `${tankChips()}${k.map(x => `<div class="row"><div class="t"><b>${x[1]}</b><small class="${x[2][0]}">${x[2][1]}</small></div><button class="btn" data-a="do|${x[0]}">${x[3]}</button></div>`).join('')}<p class="sub" style="margin-top:14px">Vỏ tép lột nên để lại, tép sẽ gặm để lấy khoáng. Vò lọc bằng nước bể làm vi sinh giảm một ít.</p>`;
  };
  /* biểu đồ một chỉ số theo ngày */
  const HM = [[1, 'Nhiệt độ', '°C', 1, P => [P.T[1], P.T[2]]], [2, 'pH', '', 1, P => [P.pH[1], P.pH[2]]], [3, 'NH3', ' mg/L', 2, () => [0, 0.12]], [4, 'NO3', ' mg/L', 0, P => [0, P.no3]], [5, 'Khoáng', ' °GH', 1, P => [P.gh[1], P.gh[2]]], [6, 'Số tép', ' con', 0, null]];
  const hist = (S, t) => {
    const m = HM.find(x => x[0] === +ST.hist), H = t.hist, B = m[4] && m[4](G.SPECIES[t.sp]); let h = `${tankChips()}${chips('Chỉ số', 'hist', ST.hist, HM.map(x => [x[0], x[1]]))}`; if (H.length < 3) return h + '<p class="lead">Máy ghi mỗi nửa ngày một lần. Chờ thêm chút là có biểu đồ.</p>';
    const v = H.map(r => r[m[0]]), lo0 = Math.min(...v), hi0 = Math.max(...v); let lo = B ? Math.min(lo0, B[0]) : 0, hi = B ? Math.max(hi0, B[1]) : hi0; const pd = Math.max((hi - lo) * 0.12, Math.pow(10, -m[3])); if (lo > 0) lo = Math.max(0, lo - pd); hi += pd;
    const W = 360, HH = 176, l = 34, r = 8, tp = 26, b = 24, x = i => l + (i / (H.length - 1)) * (W - l - r), y = q => tp + (1 - (q - lo) / (hi - lo)) * (HH - tp - b), i = ST.hx === null ? null : clamp(ST.hx, 0, H.length - 1), tk = [lo, (lo + hi) / 2, hi];
    h += `<div class="chart" id="chart" tabindex="0" role="img" aria-label="${m[1]} từ ngày ${Math.floor(H[0][0]) + 1} tới ngày ${Math.floor(H[H.length - 1][0]) + 1}: thấp nhất ${fx(lo0, m[3])}, cao nhất ${fx(hi0, m[3])}, hiện tại ${fx(v[v.length - 1], m[3])}${m[2]}"><svg viewBox="0 0 ${W} ${HH}">${B ? `<rect x="${l}" y="${y(B[1]).toFixed(1)}" width="${W - l - r}" height="${Math.max(1, y(B[0]) - y(B[1])).toFixed(1)}" fill="#97d87a" opacity=".13"/>` : ''}${tk.map(q => `<line x1="${l}" x2="${W - r}" y1="${y(q).toFixed(1)}" y2="${y(q).toFixed(1)}" stroke="#f8f2e8" stroke-opacity=".13"/><text x="${l - 6}" y="${(y(q) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#a59685">${fx(q, m[3])}</text>`).join('')}<path d="M${v.map((q, n) => x(n).toFixed(1) + ' ' + y(q).toFixed(1)).join('L')}" fill="none" stroke="#f8f2e8" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(v.length - 1).toFixed(1)}" cy="${y(v[v.length - 1]).toFixed(1)}" r="4" fill="#f8f2e8" stroke="#17110d" stroke-width="2"/>${i === null ? '' : `<line x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${tp}" y2="${HH - b}" stroke="#f8f2e8" stroke-opacity=".5"/><circle cx="${x(i).toFixed(1)}" cy="${y(v[i]).toFixed(1)}" r="5" fill="#e34a40" stroke="#17110d" stroke-width="2"/>`}<text x="${l}" y="${HH - 6}" font-size="12" fill="#a59685">Ngày ${Math.floor(H[0][0]) + 1}</text><text x="${W - r}" y="${HH - 6}" text-anchor="end" font-size="12" fill="#a59685">Ngày ${Math.floor(H[H.length - 1][0]) + 1}</text></svg>${i === null ? '' : `<span class="tip" style="left:${clamp((x(i) / W) * 100, 18, 82).toFixed(1)}%">Ngày ${Math.floor(H[i][0]) + 1}: ${fx(v[i], m[3])}${m[2]}</span>`}</div>`;
    return h + `<div class="three"><div><small>Hiện tại</small><b>${fx(v[v.length - 1], m[3])}</b></div><div><small>Thấp nhất</small><b>${fx(lo0, m[3])}</b></div><div><small>Cao nhất</small><b>${fx(hi0, m[3])}</b></div></div>${B ? `<p class="sub">Dải xanh là khoảng hợp với ${G.SPECIES[t.sp].name.toLowerCase()}: ${fx(B[0], m[3])} đến ${fx(B[1], m[3])}${m[2]}.</p>` : ''}`;
  };
  A.hist = k => { ST.hist = +k; ST.hx = null; UI.paint(); };
  const probe = e => { const c = e.target.closest && e.target.closest('#chart'); if (!c) { if (ST.hx !== null && e.type === 'pointerdown') { ST.hx = null; } return; } const r = c.getBoundingClientRect(), n = UI.tk().hist.length, k = ((e.clientX - r.left) / r.width) * 360; const i = clamp(Math.round(((k - 34) / 318) * (n - 1)), 0, n - 1); if (i !== ST.hx) { ST.hx = i; UI.paint(); } };
  doc.addEventListener('pointermove', probe); doc.addEventListener('pointerdown', probe);
  doc.addEventListener('keydown', e => { if (e.target.id !== 'chart' || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const n = UI.tk().hist.length; ST.hx = clamp((ST.hx === null ? n - 1 : ST.hx) + (e.key === 'ArrowRight' ? 1 : -1), 0, n - 1); UI.paint(); });
  VW.care = { title: 'Chăm sóc', tabs: [['temp', 'Nhiệt độ'], ['water', 'Nước'], ['clean', 'Dọn bể'], ['hist', 'Biểu đồ']], body: (tab, c, S, t) => (tab === 'water' ? water(S, t) : tab === 'clean' ? clean(S, t) : tab === 'hist' ? hist(S, t) : temp(S, t)) };
  const setT = v => { const t = UI.tk(); t.set.T = clamp(Math.round(v * 2) / 2, 17, 32); UI.S.stats.tset = 1; UI.paint(); G.Save && G.Save.soon(); };
  I.T = v => setT(+v); A.tadd = d => setT(UI.tk().set.T + +d); I.hrs = v => { UI.tk().set.hrs = +v; UI.paint(); G.Save && G.Save.soon(); }; I.wc = v => { ST.wc = +v; UI.paint(); }; A.src = k => { ST.src = k; UI.paint(); };
  A.set = k => { const t = UI.tk(); t.set[k] = t.set[k] ? 0 : 1; UI.paint(); G.Save && G.Save.touch(); }; A.air = n => { UI.tk().set.air = +n; UI.paint(); G.Save && G.Save.touch(); };
  A.wc = () => { const r = UI.res(act.water(UI.S, UI.tk(), ST.wc / 100, ST.src)); if (r.ok) G.Snd && G.Snd.play('water'); }; A.dose = k => UI.res(act.dose(UI.S, UI.tk(), k));

  /* ---------- Cửa hàng ---------- */
  const shopS = (S, t) => {
    const sp = ST.sp || t.sp, c = G.comfort(t, sp), lv = G.level(S), P = G.SPECIES[sp];
    return `${tankChips()}${chips('Loài', 'st|sp', sp, Object.keys(G.SPECIES).map(k => [k, G.SPECIES[k].name]))}${c.c < 0.5 ? `<p class="warn" style="margin:10px 0">Nước ${esc(t.name)} chưa hợp với ${P.name.toLowerCase()}: ${c.why}. Thả vào dễ yếu và chết.</p>` : `<p class="sub" style="margin-top:10px">Tép sẽ vào ${esc(t.name)}. ${esc(P.note)}</p>`}
    ${seg('Số lượng', 'pack', ST.pack, [[1, '1 con'], [2, 'Một cặp'], [5, 'Nhóm 5']])}${seg('Tuyển chọn', 'fine', ST.fine, [[0, 'Hàng thường'], [1, 'Hàng tuyển']])}
    ${G.STRAINS.filter(s => s.sp === sp && s.buy !== false).map(s => row(pic('s:' + s.id + ':' + (ST.fine ? 4 : 2)), s.name, esc(s.about), buy('buys|' + s.id, act.shrimpCost(S, s.id, +ST.pack, +ST.fine), s.lv), lv < s.lv ? 'off' : '')).join('')}`;
  };
  const shopD = (S, t) => { const lv = G.level(S), n = {}; t.decor.forEach(o => { n[o.k] = (n[o.k] || 0) + 1; }); return `${tankChips()}<p class="lead">Đang có ${t.decor.length} trên ${G.decorMax(t)} món. Cây hút NO3 và nuôi màng sinh học cho tép gặm.</p>${t.decor.length ? '<button class="btn wide" data-a="deco" style="margin-top:8px">Sắp xếp cây, đá trong bể</button>' : ''}${Object.keys(G.DECOR).map(k => { const d = G.DECOR[k]; return row(pic('d:' + k, 'sq'), d.n + (n[k] ? ` <span style="color:var(--dim);font-weight:500">× ${n[k]}</span>` : ''), esc(d.d), buy('deco1|' + k, d.cost, d.lv), lv < d.lv ? 'off' : ''); }).join('')}`; };
  const shopG = (S, t) => `${tankChips()}${Object.keys(G.EQUIP).map(k => { const E = G.EQUIP[k], n = t.eq[k], cur = E.lv[n], nx = E.lv[n + 1]; const gain = nx && { filter: () => 'Nuôi vi sinh gấp ' + fx(nx.bio / cur.bio, 1) + ' lần' + (nx.uv ? ', đèn UV diệt rêu và sán' : ''), heater: () => 'Ấm hơn phòng tới ' + nx.up + '°C', cooler: () => 'Mát hơn phòng tới ' + fx(nx.dn, nx.dn % 1 ? 1 : 0) + '°C', light: () => 'Sáng hơn ' + Math.round((nx.lum / cur.lum - 1) * 100) + '%' + (nx.color ? ', tép bán đắt hơn 8%' : '') }[k](); return `<h3>${E.name}</h3><p class="sub">${E.desc} Đang dùng ${cur.n}.</p>${nx ? row(pic('e:' + k + '.' + (n + 1), 'sq'), nx.n, gain + '.', buy('equip|' + k, nx.cost, nx.need)) : row(pic('e:' + k + '.' + n, 'sq'), cur.n, 'Đã ở cấp cao nhất.', done('Đủ'))}`; }).join('')}`;
  const shopL = (S, t) => `${tankChips()}<h3>Phông sau bể</h3><div class="sws" role="radiogroup" aria-label="Phông">${Object.keys(G.BACKS).map(k => { const b = G.BACKS[k], own = !b.cost || S.own['bk_' + k]; return `<button role="radio" aria-checked="${t.back === k}" data-a="back|${k}"><i style="background:linear-gradient(${b.c.join(',')})"></i><b>${b.n}</b><small>${t.back === k ? 'Đang dùng' : own ? 'Đã có' : money(b.cost)}</small></button>`; }).join('')}</div><h3>Tông màu đèn</h3>${seg('Tông đèn', 'tone', t.set.tone, G.TONES.map((x, i) => [i, x[0]]))}`;
  const auto = (S, o, own, a) => Object.keys(o).map(k => { const e = o[k]; return row('', e.n, esc(e.d), own[k] ? done('Đã có') : buy(a + '|' + k, e.cost, e.need)); }).join('');
  const shopA = (S, t) => `${tankChips()}<p class="lead">Lắp riêng cho ${esc(t.name)}. Những máy này vẫn làm việc trong thời gian bạn tắt máy.</p>${auto(S, G.AUTO, t.auto, 'auto')}`;
  const shopF = S => `<p class="lead">Dùng chung cho mọi bể.</p>${auto(S, G.FARM, S.own, 'farm')}`;
  VW.shop = { title: 'Cửa hàng', tabs: [['shrimp', 'Tép giống'], ['decor', 'Cây và đá'], ['gear', 'Thiết bị'], ['auto', 'Tự động'], ['look', 'Phông, đèn'], ['farm', 'Trại']], body: (tab, c, S, t) => ({ shrimp: shopS, decor: shopD, gear: shopG, auto: shopA, look: shopL, farm: shopF }[tab](S, t)) };
  A.pack = n => { ST.pack = +n; UI.paint(); }; A.fine = n => { ST.fine = +n; UI.paint(); }; A.buys = id => UI.res(act.buyShrimp(UI.S, UI.tk(), id, +ST.pack, +ST.fine));
  A.deco1 = k => { const r = act.decor(UI.S, UI.tk(), k); UI.res(r); if (r.ok && V.ok) V.decor(); }; A.equip = k => { const r = UI.res(act.equip(UI.S, UI.tk(), k)); if (r.ok && V.ok) V.gear(); }; A.auto = k => { const r = UI.res(act.auto(UI.S, UI.tk(), k)); if (r.ok && V.ok) V.gear(); }; A.farm = k => UI.res(act.farm(UI.S, k));
  A.back = k => { if (UI.tk().back !== k) UI.res(act.back(UI.S, UI.tk(), k)); }; A.tone = i => { UI.tk().set.tone = +i; UI.paint(); G.Save && G.Save.touch(); };

  /* ---------- Chợ ---------- */
  const orders = S => (S.orders.length ? '<p class="lead">Khách đặt trả cao hơn bán lẻ và tăng nhiều uy tín.</p>' + S.orders.map(o => { const st = G.STRAIN[o.st], f = G.orderFit(S, o).length, ok = f >= o.n; return `<div class="row">${pic('s:' + o.st + ':' + o.gr)}<div class="t"><b>${o.n} con ${st.name}</b><small>${esc(o.who)}, hạng ${G.GRADES[o.gr].g} trở lên${o.big ? ', trả hậu' : ''}</small><small class="${ok ? 'good' : ''}">${ok ? 'Bạn có đủ ' + f + ' con' : 'Bạn có ' + f + ' trên ' + o.n + ' con'}, còn ${Math.max(1, Math.round(o.d))} ngày</small></div><button class="btn ${ok ? 'pri' : 'no'}" data-a="order|${o.id}">${ok ? 'Giao' : ''} ${money(o.k)}</button></div>`; }).join('') : '<p class="lead">Chưa có đơn nào. Khách thường nhắn tới sau vài ngày trong bể.</p>');
  const prices = S => { const mine = {}; S.tanks.forEach(t => t.shrimp.forEach(s => { if (s.c) mine[s.st] = (mine[s.st] || 0) + 1; })); const l = G.STRAINS.filter(s => S.dex[s.id]).sort((a, b) => (mine[b.id] || 0) - (mine[a.id] || 0) || b.price - a.price); return `<p class="lead">Giá một con trưởng thành hạng A. Bán dồn một giống thì giá giống đó tụt, vài ngày sau mới hồi.</p>${l.map(s => { const m = S.mk[s.id] || 1, d = Math.round((m - 1) * 100), k = s.price * m * (S.own.online ? 1.12 : 1) * (S.own.cert ? 1.25 : 1); return `<div class="row">${pic('s:' + s.id + ':3')}<div class="t"><b>${s.name}</b><small>${mine[s.id] ? 'Bạn đang có ' + mine[s.id] + ' con' : 'Bạn không còn con nào'}</small></div><div class="r"><b>${money(k)}</b><small class="${d > 2 ? 'good' : d < -2 ? 'warn' : ''}">${Math.abs(d) < 3 ? 'ngang giá' : (d > 0 ? 'cao hơn ' : 'thấp hơn ') + Math.abs(d) + '%'}</small></div></div>`; }).join('')}<h3>Hệ số theo hạng</h3><dl class="facts">${G.GRADES.map(g => `<dt>Hạng ${g.g}, từ ${Math.round(g.q * 100)} điểm</dt><dd>× ${fx(g.x, g.x % 1 ? 2 : 0)}</dd>`).join('')}</dl>`; };
  const contest = S => {
    const r = S.contest.res, all = []; S.tanks.forEach(t => t.shrimp.forEach(s => { if (s.c && s.z >= 0.6) all.push([t, s]); })); all.sort((a, b) => G.showScore(b[1]) - G.showScore(a[1])); const d = ((S.t % 90) + 90) % 90, w = d < 55 ? 55 - d : 145 - d;
    return `${S.contest.open ? `<p class="lead">Hội thi mùa ${G.SEASONS[G.season(S.t)]} đang mở. Mỗi mùa gửi được một con. Giám khảo chấm màu, độ hiếm và sức khỏe.</p>${all.slice(0, 8).map(([t, s]) => row(shPic(s), esc(G.nameOf(s)), esc(UI.kind(s)) + `, khoảng ${Math.round(G.showScore(s))} điểm`, `<button class="btn" data-a="enter|${s.id}">Gửi thi</button>`)).join('') || '<p class="sub">Bạn chưa có con nào đủ lớn để dự thi.</p>'}` : `<p class="lead">Mỗi mùa có một hội thi. Lần tới mở sau ${days(w)} trong bể, tức ${UI.real(w)} ngoài đời.</p>`}
    ${r ? `<h3>Kết quả gần nhất: hạng ${r.rank}</h3><p class="sub">${r.prize ? 'Thưởng ' + money(r.prize) + '.' : 'Chưa có giải lần này.'}</p><dl class="facts">${r.riv.map((x, i) => `<dt class="${x[2] ? 'good' : ''}">${i + 1}. ${esc(x[0])}</dt><dd>${fx(x[1])} điểm</dd>`).join('')}</dl>` : ''}`;
  };
  VW.market = { title: 'Chợ', tabs: [['order', 'Đơn hàng'], ['price', 'Giá hôm nay'], ['contest', 'Hội thi']], body: (tab, c, S) => (tab === 'price' ? prices(S) : tab === 'contest' ? contest(S) : orders(S)) };
  A.order = id => UI.res(act.order(UI.S, +id)); A.enter = id => { const f = UI.find(+id); if (f) UI.res(act.contest(UI.S, f[0], +id)); };

  /* ---------- Thưởng ---------- */
  VW.reward = {
    title: 'Thưởng',
    body(tab, c, S) {
      const lv = G.level(S), a = G.LEVELS[lv - 1], b = G.LEVELS[lv], got = S.daily.d === UI.today(), n = G.QUESTS.filter(q => S.quests[q.id] === 2).length;
      return `<div class="big"><b>Cấp ${lv}</b><span>${G.LEVEL_NAMES[lv - 1]}</span></div>${bar(b ? (S.rep - a) / (b - a) : 1, 'crs')}<p class="sub">${b ? 'Còn ' + Math.ceil(b - S.rep) + ' uy tín nữa là lên cấp ' + (lv + 1) + '. Bán tép, giao đơn và lai giống mới đều tăng uy tín.' : 'Bạn đã ở cấp cao nhất.'}</p>
      <h3>Điểm danh</h3>${row('', got ? 'Hôm nay đã nhận' : 'Quà hôm nay', got ? 'Mai quay lại, chuỗi ngày đang là ' + S.daily.n + '.' : 'Vào liên tiếp thì quà lớn dần tới ngày thứ 7.', got ? done('Xong') : '<button class="btn pri" data-a="daily">Nhận quà</button>')}
      <h3>Nhiệm vụ</h3><p class="sub">Xong ${n} trên ${G.QUESTS.length}.</p>${G.QUESTS.filter(q => S.quests[q.id] === 1).concat(G.QUESTS.filter(q => !S.quests[q.id]).slice(0, 6)).map(q => { const [x, y] = q.need(S), ok = S.quests[q.id] === 1; return `<div class="row"><div class="t"><b>${esc(q.t)}</b><small>${ok ? 'Đã xong.' : esc(q.h)}</small>${ok || y < 2 ? '' : bar(x / y)}</div>${ok ? `<button class="btn pri" data-a="claim|${q.id}">Nhận ${money(q.k)}</button>` : `<div class="r"><b>${money(q.k)}</b>${y > 1 ? `<small>${Math.min(x, y)}/${y}</small>` : ''}</div>`}</div>`; }).join('')}`;
    }
  };
  A.daily = () => UI.res(act.daily(UI.S, UI.today()));

  /* ---------- Cài đặt ---------- */
  VW.set = {
    title: 'Cài đặt',
    body(tab, c, S) {
      const Sv = G.Save;
      return `<h3>Hình ảnh</h3>${seg('Chất lượng hình', 'q', S.opt.q, [['auto', 'Tự động'], ['low', 'Nhẹ máy'], ['mid', 'Vừa'], ['high', 'Đẹp nhất']])}${G.Web ? G.Web.gfx() : ''}${tog('opt|bright', S.opt.bright, 'Luôn sáng để ngắm', 'Ban đêm trong bể vẫn nhìn rõ.')}${tog('opt|sound', S.opt.sound, 'Âm thanh', 'Tiếng nước, tiếng thả thức ăn và báo tin.')}${tog('noq2', !S.ui.noq, 'Gợi ý nhiệm vụ', 'Hiện nhiệm vụ kế tiếp ở đáy màn hình.')}
      ${S.own.contract ? `<h3>Hợp đồng với tiệm cá</h3><p class="sub">Khi bể chật, tiệm lấy bớt tép thường. Giữ lại những con từ hạng:</p>${seg('Giữ lại từ hạng', 'keep', S.opt.keep, G.GRADES.slice(1).map((g, i) => [i + 1, g.g]))}` : ''}
      <h3>Lưu và chạy khi tắt máy</h3><p>${esc(Sv ? Sv.text() : 'Đang lưu trên máy này.')}</p><p class="sub">Không có máy chủ nào chạy thay bạn. Khi bạn mở lại, trò chơi tính đúng quãng thời gian đã qua: tép ăn, lớn, đẻ, nước đổi, máy tự động làm việc. Một ngày thật bằng 120 ngày trong bể.</p>
      ${G.Web ? G.Web.panel() : ''}
      <h3>Sao lưu và chuyển máy</h3><p class="sub">Mã bể là một đoạn chữ chứa cả bể của bạn. Dán vào máy khác là chơi tiếp được, hoặc cất đi phòng khi mất dữ liệu.</p><div class="btns"><button class="btn" data-a="code">Chép mã bể</button><button class="btn" data-a="codef">Lưu thành tệp</button></div><button class="btn wide" data-a="imp">Mở bể đã lưu</button>
      ${G.Web ? '<h3>Rủ bạn cùng chơi</h3><button class="btn wide" data-a="share">Chia sẻ trò chơi</button>' : ''}${Sv && Sv.cloud ? '<div class="btns"><claude-share hidden><button class="btn">Chia sẻ trò chơi</button></claude-share></div>' : ''}
      <h3>Chơi lại từ đầu</h3>${ST.conf === 'reset' ? `<p class="bad">Toàn bộ bể, tép và tiền sẽ mất, không lấy lại được.</p><div class="btns"><button class="btn" data-a="st|conf|">Thôi, giữ lại</button><button class="btn pri" data-a="reset">Xóa và chơi lại</button></div>` : '<p class="sub">Xóa bản lưu hiện tại và bắt đầu bằng một bể mới.</p><button class="btn wide" data-a="st|conf|reset">Chơi lại từ đầu</button>'}`;
    }
  };
  A.noq2 = () => { UI.S.ui.noq = UI.S.ui.noq ? 0 : 1; UI.refresh(); }; A.keep = n => { UI.S.opt.keep = +n; UI.paint(); G.Save && G.Save.touch(); }; A.reset = () => { ST.conf = ''; UI.close(); G.Main.reset(); };
})(typeof window !== 'undefined' ? window : globalThis);
