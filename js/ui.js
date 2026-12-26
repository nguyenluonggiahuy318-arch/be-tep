/* Khung giao diện: hàng chỉ số, hai cột nút, bảng điều khiển, thông báo, chạm và kéo trong bể. */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {}), V = G.View, act = G.act, UI = (G.UI = { S: null });
  const doc = root.document, $ = (s, e) => (e || doc).querySelector(s), clamp = G.clamp;
  const esc = (UI.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const fx = (UI.fx = (x, d) => (+x).toFixed(d === undefined ? 1 : d).replace('.', ',')), money = G.money;
  UI.tk = () => UI.S.tanks[UI.S.cur];

  /* ---------- biểu tượng ---------- */
  const IC = {
    tank: '<path d="M3 4.500v13.500a1.500 1.500 0 0 0 1.500 1.500h15a1.500 1.500 0 0 0 1.500-1.500V4.500"/><path d="M3 8.500c1.500-1 3-1 4.500 0s3 1 4.500 0 3-1 4.500 0 3 1 4.500 0"/><path d="M8.500 19.500c.3-2.800 0-4.300-1.800-6M8.500 17.300c.3-1.800 1.100-2.800 2.700-3.200M15.500 19.500c0-1.700.6-2.700 2-3.500"/>',
    eye: '<path d="M2.500 12S6 5.800 12 5.800 21.500 12 21.500 12 18 18.200 12 18.200 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="3"/>',
    show: '<path d="M4 9V5.500A1.500 1.500 0 0 1 5.500 4H9M15 4h3.500A1.500 1.500 0 0 1 20 5.500V9M20 15v3.500a1.500 1.500 0 0 1-1.500 1.500H15M9 20H5.500A1.500 1.500 0 0 1 4 18.500V15"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.200l3.300 2"/>',
    photo: '<path d="M3 8.500A1.500 1.500 0 0 1 4.500 7h2.700l1.300-2.200h7L16.800 7h2.700A1.500 1.500 0 0 1 21 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17.500v-9Z"/><circle cx="12" cy="12.800" r="3.500"/>',
    gear: '<path d="M4 7h8.500M17.500 7H20M4 17h2.500M11.500 17H20"/><circle cx="15" cy="7" r="2.500"/><circle cx="9" cy="17" r="2.500"/>',
    shrimp: '<path d="M4.500 19.500C4.300 12 8.500 6.500 14.500 6.500c3 0 5 1.300 5 3.300s-1.900 3-4.300 3c-3.800 0-5.700 2.200-6 5.700"/><path d="M4.500 19.500l-1.700 1.700M4.500 19.500l1.300 2M9.200 18.500l-4.700 1"/><path d="M19.300 8.800c1.200-1 1.900-2.900 1.800-5.300M17.800 7.200C17.500 5 16 3.200 13.700 2.500"/><path d="M12.500 13.500l1 3M15.700 12.800l1.500 2.700M8.300 9.500l2.700 3.300M12 7l.8 3.200"/><path d="M17.300 9.500h.01" stroke-width="2.600"/>',
    feed: '<path d="M5.500 19C4 11.500 9 5.200 19.500 4.500c.6 9.800-5 15.300-12.500 14"/><path d="M4.500 20.500c2-5.300 5-8.500 9.300-10.700"/>',
    care: '<path d="M9.500 14V5.500a2.500 2.500 0 0 1 5 0V14a4.300 4.300 0 1 1-5 0Z"/><path d="M12 17.500V9.500"/>',
    shop: '<path d="M5.300 8.500h13.400l-1 11.500H6.300l-1-11.500Z"/><path d="M8.800 8.500V7.200a3.200 3.200 0 0 1 6.400 0v1.300"/>',
    market: '<path d="M12.500 4H19a1 1 0 0 1 1 1v6.500l-8.200 8.200a1.500 1.500 0 0 1-2.100 0l-5.400-5.400a1.500 1.500 0 0 1 0-2.100L12.500 4Z"/><circle cx="15.800" cy="8.200" r="1.300"/>',
    cup: '<path d="M7.500 4.500h9v5a4.500 4.500 0 0 1-9 0v-5Z"/><path d="M7.500 6H4.500c0 3 1.200 4.500 3.300 4.800M16.500 6h3c0 3-1.200 4.500-3.300 4.800M12 14v3.500M8.500 20h7M10 17.500h4"/>',
    share: '<path d="M8 10H6.500A1.500 1.500 0 0 0 5 11.500v7A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500v-7a1.500 1.500 0 0 0-1.500-1.500H16M12 14.500v-11M8.500 7 12 3.500 15.500 7"/>', add: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', back: '<path d="M14.500 5.500 8 12l6.500 6.500"/>', next: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    warn: '<path d="M12 4 2.800 19.500h18.400L12 4Z"/><path d="M12 10v4.500M12 17h.01"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8h.01"/>', bulb: '<path d="M9 17.500h6M10 20.500h4M8.500 14.500a6 6 0 1 1 7 0c-.6.500-.9 1.200-.9 2h-5.200c0-.8-.3-1.500-.9-2Z"/>',
    star: '<path d="m12 3.800 2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8L12 3.800Z"/>', egg: '<circle cx="9" cy="9.500" r="3.500"/><circle cx="15.500" cy="11" r="3.500"/><circle cx="10.500" cy="16" r="3.500"/>', coin: '<circle cx="12" cy="12" r="8.500"/><path d="M14.800 9.200c-.6-.9-1.600-1.300-2.800-1.300-1.600 0-2.800.8-2.800 2s1 1.700 2.800 2.100 2.900.9 2.900 2.200-1.300 2-2.900 2c-1.300 0-2.500-.5-3-1.500M12 6.200v11.600"/>',
    lock: '<path d="M6 11h12v8.500H6V11Z"/><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>', unlock: '<path d="M6 11h12v8.500H6V11Z"/><path d="M8.500 11V8a3.500 3.500 0 0 1 6.700-1.400"/>', aim: '<circle cx="12" cy="12" r="6"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
    male: '<circle cx="10" cy="14" r="5"/><path d="M13.700 10.300 19.500 4.500M15 4.500h4.500V9"/>', female: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 18h6"/>', dead: '<path d="M7 7l10 10M17 7 7 17"/>', birth: '<path d="M12 20s-7.500-4.500-7.500-10A4 4 0 0 1 12 7.500 4 4 0 0 1 19.500 10C19.500 15.500 12 20 12 20Z"/>',
    drop: '<path d="M12 3.500s6.500 6.800 6.500 11a6.500 6.500 0 0 1-13 0c0-4.200 6.500-11 6.500-11Z"/>', rot: '<path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9"/><path d="M19.500 4.500V9H15"/>', bin: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7"/>', order: '<path d="M6 4h12v16l-3-2-3 2-3-2-3 2V4Z"/><path d="M9 9h6M9 13h6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', down: '<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14"/>', moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10Z"/>', bolt: '<path d="M13 3 5.500 13.500H11L10 21l8.500-11H13V3Z"/>', near: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.500"/>', floor: '<path d="M3 17.500h18M5.500 13.500h13M8.500 9.500h7"/>', top: '<path d="M4 6h16v12H4z"/><path d="M12 9v6M9 12h6"/>'
  };
  const ic = (UI.ic = (n, c) => `<svg class="i ${c || ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || IC.info}</svg>`);

  /* ---------- ảnh nhỏ: mỗi loại là một lớp CSS, chỉ chép ảnh một lần ---------- */
  let sheet; const pics = {};
  const picCls = k => 'p-' + k.replace(/[^\w]/g, '_');
  UI.pic = (k, c) => { if (!pics[k]) { pics[k] = 1; G.Pics.url(k, (q, u) => { if (!sheet) { const e = doc.createElement('style'); doc.head.append(e); sheet = e.sheet; } if (u.length > 20) sheet.insertRule(`.${picCls(q)}{background-image:url(${u})}`, sheet.cssRules.length); }); } return `<span class="pic ${c || ''} ${picCls(k)}" aria-hidden="true"></span>`; };
  UI.shPic = (s, c) => UI.pic(!s.c ? 's:' + (s.sp === 'neo' ? 'rc' : s.sp === 'sula' ? 'card' : 'crs') + ':2:b' : 's:' + s.st + ':' + G.gradeIdx(s.q) + (s.e ? ':e' : s.z < 0.6 ? ':j' : ''), c);

  /* ---------- so khớp DOM: chỉ sửa chỗ khác, giữ tiêu điểm và vị trí cuộn ---------- */
  let dragEl = null;
  function morph(a, b) {
    if (a.hasAttribute('data-keep') && b.hasAttribute('data-keep')) return;
    for (const t of [...b.attributes]) if (a.getAttribute(t.name) !== t.value) a.setAttribute(t.name, t.value);
    for (const t of [...a.attributes]) if (!b.hasAttribute(t.name)) a.removeAttribute(t.name);
    if (a.tagName === 'INPUT') { const v = b.getAttribute('value'); if (a !== dragEl && a !== doc.activeElement && v !== null && a.value !== v) a.value = v; return; }
    kids(a, b);
  }
  const same = (x, y) => x.nodeType === y.nodeType && x.nodeName === y.nodeName && (x.nodeType !== 1 || (x.getAttribute('data-k') || '') === (y.getAttribute('data-k') || ''));
  function kids(a, b) { const list = [...b.childNodes]; list.forEach((n, i) => { const o = a.childNodes[i]; if (!o) a.appendChild(n); else if (same(o, n)) { if (n.nodeType === 1) morph(o, n); else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; } else a.replaceChild(n, o); }); while (a.childNodes.length > list.length) a.removeChild(a.lastChild); }
  const put = (UI.put = (el, html) => { if (el._h === html) return; el._h = html; const t = doc.createElement('template'); t.innerHTML = html; kids(el, t.content); });

  /* ---------- khung ---------- */
  const NAV = { left: [['tank', 'tank', 'Bể'], ['pop:view', 'eye', 'Góc nhìn', 'v3'], ['show', 'show', 'Trưng bày', 'v3'], ['pop:time', 'clock', 'Thời gian'], ['photo', 'photo', 'Chụp ảnh', 'v3'], ['set', 'gear', 'Cài đặt']], right: [['shrimp', 'shrimp', 'Tép'], ['feed', 'feed', 'Cho ăn'], ['care', 'care', 'Chăm sóc'], ['shop', 'shop', 'Cửa hàng'], ['market', 'market', 'Chợ'], ['reward', 'cup', 'Thưởng']] };
  const STAT = [['day', 'Ngày', 'pop:time'], ['money', 'Tiền', 'market:price'], ['count', 'Tép', 'shrimp'], ['nh3', 'NH3', 'care:water'], ['ph', 'pH', 'care:water'], ['gh', 'Khoáng', 'care:water'], ['temp', 'Nhiệt độ', 'care:temp']];
  UI.build = () => {
    $('#stats').innerHTML = STAT.map(s => `<button class="st" data-a="go|${s[2]}" id="s-${s[0]}"><span>${s[1]}</span><b></b></button>`).join('');
    for (const k in NAV) $('#' + k).innerHTML = NAV[k].map(n => `<button class="nv ${n[3] || ''}" data-a="go|${n[0]}" id="n-${n[0].replace(':', '-')}" aria-expanded="false"><span class="d">${ic(n[1])}</span><span>${n[2]}</span></button>`).join('');
  };

  /* mức của một chỉ số so với ngưỡng của loài: màu và dấu mũi tên */
  UI.lvl = (v, r) => (v >= r[1] && v <= r[2] ? ['good', ''] : v < r[1] ? [v < r[0] + (r[1] - r[0]) * 0.45 ? 'bad' : 'warn', 'dn'] : [v > r[3] - (r[3] - r[2]) * 0.45 ? 'bad' : 'warn', 'up']);
  UI.toxLvl = w => { const t = G.tox(w); return t < 0.12 ? ['good', ''] : t < 0.4 ? ['warn', 'up'] : ['bad', 'up']; };
  const mk = (UI.mk = d => (d ? `<i class="mk ${d}"></i>` : ''));
  const stat = (k, html, c) => { const e = $('#s-' + k + ' b'); if (e._h !== html) { e.innerHTML = html; e._h = html; } const n = c || ''; if (e.className !== n) e.className = n; };
  const badge = (id, n, q) => { const b = $('#n-' + id + ' .d'); if (!b) return; let e = $('em', b); if (!n) { if (e) e.remove(); return; } if (!e) { e = doc.createElement('em'); b.append(e); } if (e.textContent !== String(n)) e.textContent = n; e.className = q ? 'q' : ''; };
  UI.hud = () => {
    const S = UI.S, t = UI.tk(), w = t.w, P = G.SPECIES[t.sp];
    stat('day', String(Math.floor(S.t) + 1)); stat('money', money(S.money)); stat('count', String(t.shrimp.length), t.crowd > 1.35 ? 'bad' : t.crowd > 1.05 ? 'warn' : '');
    const x = UI.toxLvl(w); stat('nh3', mk(x[1]) + fx(w.tan * 1.2, 2), x[0]); const a = UI.lvl(w.pH, P.pH); stat('ph', mk(a[1]) + fx(w.pH), a[0]); const b = UI.lvl(w.gh, P.gh); stat('gh', mk(b[1]) + fx(w.gh), b[0]); const c = UI.lvl(w.T, P.T); stat('temp', mk(c[1]) + fx(w.T) + '°C', c[0]);
    badge('reward', G.QUESTS.filter(q => S.quests[q.id] === 1).length + (S.daily.d !== UI.today() ? 1 : 0)); badge('market', S.orders.filter(o => G.orderFit(S, o).length >= o.n).length + (S.contest.open ? 1 : 0)); badge('pop-time', S.spd === 1 ? '' : S.spd ? '×' + S.spd : 'II', true);
    UI.dock();
  };
  UI.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  UI.clock = t => { const h = G.hour(t), m = Math.floor((h % 1) * 6) * 10; return Math.floor(h) + ':' + String(m).padStart(2, '0'); };
  /* đổi ngày trong bể ra giờ thật ở tốc độ đang chạy */
  UI.real = d => { const m = Math.max(1, Math.round((d * G.DAY_MS) / 60000 / Math.max(1, UI.S.spd))); return m < 60 ? m + ' phút' : m < 2880 ? Math.floor(m / 60) + ' giờ' + (m % 60 && m < 600 ? ' ' + (m % 60) + ' phút' : '') : Math.round(m / 1440) + ' ngày'; };

  /* ---------- dải đáy: con tép đang chọn, chế độ, việc cần làm, nhiệm vụ ---------- */
  UI.mode = null; UI.pickId = 0; const hush = {};
  UI.find = id => { for (const t of UI.S.tanks) { const s = t.shrimp.find(x => x.id === id); if (s) return [t, s]; } return null; };
  UI.stage = s => ({ baby: s.c ? 'tép con' : 'tép con, chưa lên màu', teen: 'đang lớn', adult: 'trưởng thành', old: 'đã già' }[G.stage(s)]);
  UI.kind = s => (s.c ? G.STRAIN[s.st].name + ', hạng ' + G.grade(s.q).g : 'Chưa lên màu');
  UI.dock = () => {
    const S = UI.S, t = UI.tk(); let h = '';
    if (UI.mode) h = UI.mode.html();
    else if (UI.pickId) {
      const f = UI.find(UI.pickId); if (!f) { UI.pickId = 0; V.life && (V.life.sel = 0); if (V.C.mode === 'follow' || V.C.mode === 'eye') V.view('near'); return UI.dock(); }
      const s = f[1], fol = V.C.mode === 'follow' || V.C.mode === 'eye'; h = `<div class="bar" id="tag" data-k="tag">${UI.shPic(s)}<p><b>${esc(G.nameOf(s))}</b><small>${esc(UI.kind(s))}${s.e ? ', ôm trứng' : ''}</small></p><button class="btn" data-a="prof|${s.id}">Hồ sơ</button><button class="btn ${fol ? 'pri' : ''}" data-a="follow|${s.id}">${fol ? (V.C.mode === 'eye' ? 'Đang ở mắt tép' : 'Mắt tép') : 'Đi theo'}</button><button class="x" data-a="unpick" aria-label="Bỏ chọn">${ic('x')}</button></div>`;
    } else {
      const wb = G.Web && G.Web.hint(S); const ad = G.advise(S, t).find(a => a.sev > 0 && !(hush[a.t.slice(0, 14)] > S.t)); const q = G.activeQuests(S)[0];
      if (ad) h = `<div class="bar" data-k="ad" role="status"><span class="ic ${ad.sev > 1 ? 'bad' : 'warn'}">${ic(ad.sev > 1 ? 'warn' : 'info')}</span><p>${esc(ad.t)}</p>${ad.lb ? `<button class="btn ${ad.sev > 1 ? 'pri' : ''}" data-a="fix|${ad.a}">${esc(ad.lb)}</button>` : ''}<button class="x" data-a="hush|${esc(ad.t.slice(0, 14))}" aria-label="Để sau">${ic('x')}</button></div>`;
      else if (wb) h = `<div class="bar" data-k="web"><span class="ic">${ic(wb.i)}</span><p>${esc(wb.t)}<small>${esc(wb.s)}</small></p>${wb.a ? `<button class="btn pri" data-a="${wb.a}">${esc(wb.lb)}</button>` : ''}<button class="x" data-a="webx|${wb.k}" aria-label="Để sau">${ic('x')}</button></div>`;
      else if (q && !S.ui.noq) h = S.quests[q.id] === 1 ? `<div class="bar" data-k="q"><span class="ic good">${ic('check')}</span><p>Xong: ${esc(q.t)}</p><button class="btn pri" data-a="claim|${q.id}">Nhận ${money(q.k)}</button></div>` : `<div class="bar" data-k="q"><span class="ic">${ic('bulb')}</span><p>${esc(q.t)}<small>${esc(q.h)}</small></p><button class="x" data-a="noq" aria-label="Ẩn gợi ý">${ic('x')}</button></div>`;
    }
    put($('#dock'), h);
  };

  /* ---------- thông báo ---------- */
  UI.toast = (m, k, ms) => { if (!m) return; const b = $('#toast'), old = [...b.children].find(e => e.dataset.m === m); if (old) old.remove(); const e = doc.createElement('div'); e.className = 'ts ' + (k || ''); e.dataset.m = m; e.innerHTML = (k && IC[k] ? ic(k) : k === 'color' ? ic('star') : '') + `<span>${esc(m)}</span>`; b.append(e); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 320); }, ms || 2600 + m.length * 34); };
  UI.res = r => { if (!r) return r; if (r.msg) UI.toast(r.msg, r.ok ? '' : 'warn'); if (r.ok) { G.Snd && G.Snd.play('ok'); G.Save && G.Save.touch(); } UI.refresh(); return r; };

  /* ---------- bảng ---------- */
  UI.cur = null; UI.VIEWS = {}; let lastFocus = null;
  UI.open = (name, tab, arg) => {
    const W2 = UI.VIEWS[name]; if (!W2) return; UI.closePop(); UI.endMode(); if (!UI.cur) lastFocus = doc.activeElement; const tabs = W2.tabs || []; const same2 = UI.cur && UI.cur.name === name && UI.cur.tab === (tab || (tabs[0] && tabs[0][0])) && UI.cur.arg === arg;
    UI.cur = { name, tab: tab || (UI.last && UI.last[name]) || (tabs[0] && tabs[0][0]), arg, more: 1 }; (UI.last = UI.last || {})[name] = UI.cur.tab; doc.body.classList.add('popen'); $('#panel').classList.add('open'); if (!same2) $('#pbody').scrollTop = 0; UI.paint(); const tb = $('.tabs [aria-selected=true]'); if (tb) { const p = tb.parentNode; p.scrollLeft = tb.offsetLeft - (p.clientWidth - tb.offsetWidth) / 2; } UI.pads(); doc.querySelectorAll('.nv').forEach(b => b.setAttribute('aria-expanded', b.id === 'n-' + (W2.nav || name)));
    if (matchMedia('(hover:hover)').matches) $('#ptitle').focus({ preventScroll: true });
  };
  UI.close = () => { if (!UI.cur) return; UI.cur = null; UI.sel = null; G.Pics.live = null; doc.body.classList.remove('popen'); $('#panel').classList.remove('open'); doc.querySelectorAll('.nv').forEach(b => b.setAttribute('aria-expanded', 'false')); UI.pads(); if (lastFocus && lastFocus.isConnected && matchMedia('(hover:hover)').matches) lastFocus.focus({ preventScroll: true }); };
  UI.pads = () => { if (!V.ok) return; const p = $('#panel'), o = !!UI.cur, land = root.innerWidth > root.innerHeight; V.pad.r = o && land ? p.offsetWidth : 0; V.pad.b = o && !land ? p.offsetHeight : land ? 0 : 70; V.pad.t = o && !land ? 110 : 0; };
  UI.paint = () => {
    const c = UI.cur; if (!c) return; const W2 = UI.VIEWS[c.name], S = UI.S;
    const title = typeof W2.title === 'function' ? W2.title(c) : W2.title; put($('#panel header'), `<div class="hd">${W2.back ? `<button class="x" data-a="${W2.back}" aria-label="Quay lại">${ic('back')}</button>` : ''}<h2 id="ptitle" tabindex="-1">${esc(title)}</h2><span id="cash">${money(S.money)}</span><button class="x" data-a="close" aria-label="Đóng">${ic('x')}</button></div>${W2.tabs ? `<div class="tabs" role="tablist">${W2.tabs.map(t => `<button role="tab" aria-selected="${t[0] === c.tab}" data-a="tab|${t[0]}">${t[1]}</button>`).join('')}</div>` : ''}`);
    put($('#pbody'), W2.body(c.tab, c, S, UI.tk())); const f = W2.foot ? W2.foot(c.tab, c, S, UI.tk()) : ''; $('#pfoot').hidden = !f; put($('#pfoot'), f); W2.after && W2.after(c);
    doc.querySelectorAll('#pbody input[type=range]').forEach(e => { if (e !== dragEl) e.style.setProperty('--p', ((e.value - e.min) / (e.max - e.min)) * 100 + '%'); });
  };
  UI.refresh = () => { UI.hud(); UI.paint(); if (!$('#pop').hidden) UI.pop(UI.popk, true); };

  /* bảng nhỏ */
  const MODES = [['near', 'near', 'Cận cảnh'], ['tank', 'tank', 'Toàn bể'], ['floor', 'floor', 'Sát nền'], ['top', 'top', 'Từ trên'], ['follow', 'aim', 'Đi theo tép'], ['eye', 'eye', 'Mắt tép']], SPD = [[0, 'Dừng'], [1, '×1'], [4, '×4'], [12, '×12']];
  UI.pop = (k, re) => {
    const p = $('#pop'), S = UI.S; if (!re && !p.hidden && UI.popk === k) return UI.closePop(); if (!re && innerWidth < innerHeight) UI.close(); UI.popk = k; p.hidden = false;
    if (k === 'view') put(p, `<h2>Góc nhìn</h2><div class="grid" role="radiogroup" aria-label="Góc nhìn">${MODES.map(m => `<button role="radio" aria-checked="${V.C.mode === m[0]}" data-a="view|${m[0]}">${ic(m[1])}${m[2]}</button>`).join('')}</div><p class="fine">Kéo để xoay, chụm hai ngón để phóng, hai ngón kéo để dời. Chạm vào một con tép để xem nó là ai.</p>`);
    else { const se = G.season(S.t); put(p, `<h2>Ngày ${Math.floor(S.t) + 1}, ${UI.clock(S.t)}, mùa ${G.SEASONS[se]}</h2><div class="seg" role="radiogroup" aria-label="Tốc độ">${SPD.map(s => `<button role="radio" aria-checked="${S.spd === s[0]}" data-a="spd|${s[0]}">${s[1]}</button>`).join('')}</div><p class="fine">Ở ×1, một ngày trong bể dài 12 phút, và một ngày thật bằng 120 ngày trong bể. Khi bạn tắt máy, bể vẫn chạy ở ×1.</p><button class="tg" role="switch" aria-checked="${!!S.opt.bright}" data-a="opt|bright"><span>Luôn sáng để ngắm<small class="fine">Ban đêm vẫn thấy rõ. Nhịp ngày đêm của tép không đổi.</small></span><span class="sw"></span></button>`); }
    doc.querySelectorAll('#left .nv').forEach(b => b.setAttribute('aria-expanded', b.id === 'n-pop-' + k));
  };
  UI.closePop = () => { const p = $('#pop'); if (p.hidden) return; p.hidden = true; doc.querySelectorAll('#left .nv').forEach(b => b.setAttribute('aria-expanded', 'false')); };

  /* ---------- chế độ thả thức ăn, sắp xếp bể ---------- */
  UI.endMode = () => { if (!UI.mode) return; const m = UI.mode; UI.mode = null; m.end && m.end(); UI.dock(); };
  UI.feedMode = k => { if (!V.ok) { UI.res(act.feed(UI.S, UI.tk(), k, Math.random() * 0.6 - 0.3, Math.random() * 0.5 - 0.2, 1)); return; } UI.close(); const f = G.FOODS[k]; if (V.C.mode === 'eye') V.view('near'); UI.mode = { k: 'feed', n: 1, html() { const S = UI.S; return `<div class="bar" data-k="fm"><span class="ic">${ic('feed')}</span><p>${esc(f.n)}<small>Chạm vào nền bể để thả</small></p><button class="x" data-a="fn|-1" aria-label="Bớt">${ic('minus')}</button><b class="num">${this.n} phần, ${money(f.cost * this.n)}</b><button class="x" data-a="fn|1" aria-label="Thêm">${ic('plus')}</button><button class="btn" data-a="endmode">Xong</button></div>`; }, tap(x, y) { const p = V.floorAt(x, y); if (!p) return; const r = act.feed(UI.S, UI.tk(), k, p.x, p.z, this.n); UI.res(r); if (r.ok) G.Snd && G.Snd.play('plop'); } }; UI.dock(); };
  UI.decoMode = id => {
    UI.close(); if (V.ok) { V.view('tank'); V.C.g.pitch = 0.62; V.C.g.y = V.ground.at(0, 0) + 2; V.C.g.z = 0; V.lim(); }
    UI.mode = { k: 'deco', id: id || 0, o() { return UI.tk().decor.find(o => o.id === this.id); }, html() { const o = this.o(); return o ? `<div class="bar" data-k="dm"><p>${esc(G.DECOR[o.k].n)}<small>Kéo để dời chỗ</small></p><button class="btn" data-a="drot">${ic('rot')}Xoay</button><button class="btn" data-a="dsell|${o.id}">${ic('bin')}Bán ${money(Math.round(G.DECOR[o.k].cost * 0.4))}</button><button class="btn pri" data-a="endmode">Xong</button></div>` : `<div class="bar" data-k="dm0"><span class="ic">${ic('bulb')}</span><p>Chạm vào cây hoặc đá để dời chỗ</p><button class="btn" data-a="endmode">Xong</button></div>`; },
      tap(x, y) { const d = V.pickDecor(x, y); if (d) { this.id = d; UI.dock(); } else if (this.o()) { this.drag(x, y); this.up(); } }, grab(x, y) { const d = V.pickDecor(x, y); if (!d) return false; if (this.id !== d) { this.id = d; UI.dock(); } return true; }, drag(x, y) { const o = this.o(), p = V.floorAt(x, y); if (!o || !p) return; o.x = clamp(p.x, -0.46, 0.46); o.z = clamp(p.z, -0.44, 0.44); this.mv = 1; }, up() { if (this.mv) { this.mv = 0; V.decor(); G.Save && G.Save.touch(); } }, end() { UI.toast('Đã lưu cách sắp xếp.'); V.ok && V.view('near'); } }; UI.dock();
  };

  /* ---------- lệnh ---------- */
  const A = (UI.A = {
    go(k) { const [a, b] = k.split(':'); if (a === 'pop') return UI.pop(b); if (a === 'show') return UI.showcase(true); if (a === 'photo') return UI.photo(); if (!b && UI.cur && UI.VIEWS[UI.cur.name] && (UI.VIEWS[UI.cur.name].nav || UI.cur.name) === a) return UI.close(); UI.open(a, b); },
    close() { UI.close(); }, tab(t) { UI.open(UI.cur.name, t, UI.cur.arg); }, view(m) { if (m === 'follow' || m === 'eye') { const s = UI.find(UI.pickId) || [0, UI.star()]; if (!s[1]) return UI.toast('Bể chưa có tép để đi theo.'); UI.follow(s[1].id, m); } else V.view(m); UI.closePop(); },
    spd(n) { UI.S.spd = +n; UI.refresh(); G.Save && G.Save.touch(); }, opt(k) { UI.S.opt[k] = UI.S.opt[k] ? 0 : 1; if (k === 'sound') G.Snd && G.Snd.set(UI.S.opt.sound); UI.refresh(); G.Save && G.Save.touch(); }, q(k) { UI.S.opt.q = k; V.quality(k); UI.refresh(); },
    unpick() { UI.pickId = 0; if (V.life) V.life.sel = V.life.target = 0; if (V.C.mode === 'follow' || V.C.mode === 'eye') V.view('near'); UI.dock(); }, follow(id) { const m = V.C.mode; UI.close(); UI.follow(+id, m === 'follow' && V.life.target === +id ? 'eye' : m === 'eye' ? 'follow' : 'follow'); },
    prof(id) { UI.open('prof', null, +id); }, hush(k) { hush[k] = UI.S.t + 3; UI.dock(); }, noq() { UI.S.ui.noq = 1; UI.dock(); UI.toast('Nhiệm vụ vẫn nằm trong mục Thưởng.'); }, claim(id) { UI.res(act.claim(UI.S, id)); }, endmode() { UI.endMode(); }, fn(d) { UI.mode.n = clamp(UI.mode.n + +d, 1, 20); UI.dock(); }, drot() { const o = UI.mode.o(); if (o) { o.r = ((o.r || 0) + 0.5236) % 6.2832; V.decor(); } }, dsell(id) { UI.mode && (UI.mode.id = 0); UI.res(act.removeDecor(UI.S, UI.tk(), +id)); V.decor(); UI.dock(); },
    fix(...p) { const S = UI.S, t = UI.tk(), c = p.join('|'), [a, b] = c.split(':'); if (a === 'do') return UI.res({ topup: act.topup, clear: act.clearFood, scrape: act.scrape, siphon: act.siphon, rinse: act.rinse }[b](S, t)); if (a === 'care') return b === 'base' ? UI.open('tank', 'info') : UI.open('care', { temp: 'temp', gear: 'temp', water: 'water', dose: 'water' }[b]); UI.open(a, b); }
  });
  UI.star = () => { const l = UI.tk().shrimp; return l.find(s => s.e && s.e.p > 0.9) || l.find(s => s.e) || l.slice().sort((a, b) => b.z - a.z || b.q - a.q)[0]; };
  UI.follow = (id, m) => { if (!V.ok) return UI.open('prof', null, id); UI.pickId = id; V.life.sel = V.life.target = id; V.view(m || 'follow'); UI.dock(); };
  const UP = (UI.I = {}), CH = (UI.C = {});

  /* ---------- trưng bày, chụp ảnh ---------- */
  UI.showcase = on => { UI.close(); UI.closePop(); UI.endMode(); doc.body.classList.toggle('show', on); V.C.show = on; if (on) { V.view('near'); $('#leave').textContent = 'Chạm để thoát'; $('#leave').style.opacity = 1; setTimeout(() => { $('#leave').style.opacity = 0; }, 3200); } else V.view('near'); };
  UI.photo = async () => { if (!V.ok) return; UI.closePop(); const c = await V.photo(), u = c.toDataURL('image/jpeg', 0.93), o = $('#photo'); G.Snd && G.Snd.play('shot'); o.hidden = false; const name = 'be-tep-ngay-' + (Math.floor(UI.S.t) + 1) + '.jpg'; o.innerHTML = `<div class="card" role="dialog" aria-label="Ảnh vừa chụp"><img alt="Ảnh bể tép ngày ${Math.floor(UI.S.t) + 1}"><p class="sub" id="phint" style="margin:10px 2px 0">Nhấn giữ vào ảnh để lưu.</p><div class="btns"><button class="btn pri" id="phs" hidden>${ic('down')}Lưu ảnh</button><button class="btn" data-a="phx">Đóng</button></div></div>`; $('img', o).src = u; if (G.Save && (await G.Save.canFile())) { const b = $('#phs'); if (!b) return; b.hidden = false; $('#phint').textContent = 'Bấm Lưu ảnh, hoặc nhấn giữ vào ảnh.'; b.onclick = async () => { try { const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.93)); if (!(await G.Save.give(name, blob))) throw new Error('save'); } catch (e) { UI.toast('Chưa lưu được. Bạn nhấn giữ vào ảnh để lưu nhé.', 'warn'); } }; } };
  A.phx = () => { $('#photo').hidden = true; $('#photo').innerHTML = ''; };

  /* ---------- sự kiện từ bộ mô phỏng ---------- */
  const KIND = { star: 'star', color: 'star', birth: 'birth', egg: 'egg', warn: 'warn', order: 'order', coin: 'coin', quest: 'check', dead: 'dead', info: 'info' }; UI.KIND = KIND;
  UI.event = e => { if (e.k === 'dead' && UI.S.spd > 1) return; UI.toast(e.m, KIND[e.k] === 'star' ? 'star' : KIND[e.k], 5200); G.Snd && G.Snd.play(e.k); G.Save && G.Save.soon(); };

  /* ---------- chạm, kéo ---------- */
  UI.bind = () => {
    doc.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) { if (!e.target.closest('#pop,.nv,.st')) UI.closePop(); return; } const p = b.dataset.a.split('|'); A[p[0]] && A[p[0]](...p.slice(1), b); });
    doc.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.i; if (!k) return; if (e.target.type === 'range') e.target.style.setProperty('--p', ((e.target.value - e.target.min) / (e.target.max - e.target.min)) * 100 + '%'); const [f, a] = k.split('|'); UP[f] && UP[f](e.target.value, a, e.target); });
    doc.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.i; if (!k) return; const [f, a] = k.split('|'); dragEl = null; CH[f] && CH[f](e.target.value, a, e.target); });
    /* đang nhấn thì không vẽ lại danh sách, để nút không chạy khỏi ngón tay */
    doc.addEventListener('pointerdown', e => { UI.down = performance.now(); if (e.target.type === 'range') dragEl = e.target; G.Snd && G.Snd.wake(); }, true); ['pointerup', 'pointercancel', 'touchend'].forEach(n => doc.addEventListener(n, () => { setTimeout(() => { UI.down = 0; dragEl = null; }, 60); }, true));
    doc.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#photo').hidden) A.phx(); else if (doc.body.classList.contains('show')) UI.showcase(false); else if (!$('#pop').hidden) UI.closePop(); else if (UI.mode) UI.endMode(); else if (UI.cur) UI.close(); else if (UI.pickId) A.unpick(); } if (e.target.tagName === 'INPUT') { if (e.key === 'Enter' && e.target.type === 'text') e.target.blur(); return; } if (e.key === ' ' && e.target === doc.body) { e.preventDefault(); UI.S.spd = UI.S.spd ? 0 : 1; UI.refresh(); } });
    const cv = $('#view'), P = new Map(); let mv = 0, t0 = 0, last = null, grab = false, pinch = 0;
    cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch (x) {} P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) { mv = 0; t0 = performance.now(); last = [e.clientX, e.clientY]; grab = !!(UI.mode && UI.mode.grab && UI.mode.grab(e.clientX, e.clientY)); } else { grab = false; mv = 99; const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); last = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } });
    cv.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) { mv += Math.abs(dx) + Math.abs(dy); if (mv < 7) return; if (grab) UI.mode.drag(e.clientX, e.clientY); else if (e.shiftKey || e.buttons === 2) V.pan(dx, dy); else V.orbit(dx, dy); } else { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (pinch) V.zoom(clamp(pinch / d, 0.8, 1.25)); V.pan(c[0] - last[0], c[1] - last[1]); pinch = d; last = c; } });
    const end = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (P.size) { const a = [...P.values()][0]; last = a; pinch = 0; return; } if (grab && UI.mode && UI.mode.up) UI.mode.up(); if (e.type === 'pointerup' && mv < 9 && performance.now() - t0 < 600) tap(e.clientX, e.clientY); grab = false; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('wheel', e => { e.preventDefault(); V.zoom(Math.exp(clamp(e.deltaY, -80, 80) * 0.0022)); }, { passive: false }); doc.addEventListener('gesturestart', e => e.preventDefault());
    $('#leave').addEventListener('click', () => UI.showcase(false)); root.addEventListener('resize', () => UI.pads());
    let tapT = 0, tapN = 0;
    const tap = (x, y) => { if (doc.body.classList.contains('show')) return UI.showcase(false); UI.closePop(); if (!V.ok) return; if (UI.mode) return UI.mode.tap(x, y); const id = V.life.pick(x, y); if (id) { if (UI.cur && UI.cur.name === 'prof') return UI.open('prof', null, id); UI.pickId = id; V.life.sel = id; if (V.C.mode === 'follow' || V.C.mode === 'eye') V.life.target = id; UI.dock(); return; } if (UI.pickId) return A.unpick(); /* gõ kính hai lần: tép giật mình */ const n = performance.now(); tapN = n - tapT < 420 ? tapN + 1 : 1; tapT = n; if (tapN === 2) { const p = V.floorAt(x, y); if (p) { V.life.startle(p.x * V.ground.w, p.z * V.ground.d, 7); G.Snd && G.Snd.play('tap'); } } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
