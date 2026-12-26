/* Bộ mô phỏng: nước, vi sinh, thức ăn, sinh sản, di truyền, chợ.
   Không đụng tới giao diện, nên chạy bù được cả tuần trong một nháy mắt. */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {});

  let rnd = Math.random;
  G.seed = s => {
    rnd = () => {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const gauss = () => {
    let u = 0, v = 0;
    while (!u) u = rnd();
    while (!v) v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v);
  };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const range = (a, b) => a + rnd() * (b - a);
  const hit = (rate, dt) => rnd() < 1 - Math.exp(-rate * dt);
  G.clamp = clamp; G.lerp = lerp;
  G.onEvent = null; /* giao diện gắn hàm vào đây để hiện thông báo */

  /* ---------- tiện ích ---------- */
  G.size = tk => G.SIZES[tk.size];
  G.eq = (tk, k) => G.EQUIP[k].lv[tk.eq[k]];
  G.count = tk => tk.shrimp.length;
  G.countAll = S => S.tanks.reduce((n, t) => n + t.shrimp.length, 0);
  G.gradeIdx = q => { let i = 0; G.GRADES.forEach((g, n) => { if (q >= g.q) i = n; }); return i; };
  G.grade = q => G.GRADES[G.gradeIdx(q)];
  G.level = S => { let l = 1; G.LEVELS.forEach((r, i) => { if (S.rep >= r) l = i + 1; }); return l; };
  G.stage = s => (s.z < 0.3 ? 'baby' : s.z < 0.85 ? 'teen' : s.a > s.life * 0.88 ? 'old' : 'adult');
  G.mass = s => Math.max(0.05, s.z * s.z);
  G.isAdult = s => s.z >= 0.85;
  G.COLOR_Z = 0.28; /* tép con trong suốt, tới cỡ này mới lên màu */
  G.known = s => !!s.c;

  /* ---------- di truyền ---------- */
  const NEO = { r: ['rc', 'rrc'], y: ['yel', 'ryel'], b: ['blue', 'rblue'], k: ['blk', 'rblk'], o: ['org', 'rorg'], g: ['jade', 'rjade'], s: ['snb', 'snb'] };
  G.pheno = (sp, g) => {
    if (sp === 'bee') {
      const red = g.C === 'rr' ? 1 : 0, tb = g.T === 'tt', p = g.P === 'pp';
      const w = g.W === 'ww' ? 2 : g.W.indexOf('w') >= 0 ? 1 : 0;
      if (tb && p) return [['bpin', 'rpin'], ['bgal', 'rgal'], ['bboa', 'rboa']][w][red];
      if (tb) return [['kk', 'ruby'], ['panda', 'wine'], ['bolt', 'rbolt']][w][red];
      if (p) return w === 2 ? ['oebt', 'tang'][red] : ['btig', 'rtig'][red];
      return w === 2 ? ['snow', 'gold'][red] : ['cbs', 'crs'][red];
    }
    if (sp === 'neo') {
      const a = g.N[0];
      if (a !== g.N[1] || a === 'W') return 'wild';
      return NEO[a][g.L === 'll' ? 1 : 0];
    }
    if (sp === 'sula') return g.S === 'oo' ? 'orch' : 'card';
    return 'yama';
  };
  const canon = (a, b) => (a <= b ? a + b : b + a);
  /* Gen chuẩn của một giống mua ngoài tiệm */
  G.genesFor = id => {
    const s = G.STRAIN[id];
    if (s.sp === 'bee') {
      const red = ['crs', 'gold', 'rtig', 'tang', 'ruby', 'wine', 'rbolt', 'rpin', 'rgal', 'rboa'].indexOf(id) >= 0;
      const tb = ['kk', 'ruby', 'panda', 'wine', 'bolt', 'rbolt', 'bpin', 'rpin', 'bgal', 'rgal', 'bboa', 'rboa'].indexOf(id) >= 0;
      const p = ['btig', 'rtig', 'oebt', 'tang', 'bpin', 'rpin', 'bgal', 'rgal', 'bboa', 'rboa'].indexOf(id) >= 0;
      const w = ['snow', 'gold', 'oebt', 'tang', 'bolt', 'rbolt', 'bboa', 'rboa'].indexOf(id) >= 0 ? 'ww'
        : ['panda', 'wine', 'bgal', 'rgal'].indexOf(id) >= 0 ? '+w' : tb ? '++' : rnd() < 0.08 ? '+w' : '++';
      return { C: red ? 'rr' : rnd() < 0.25 ? 'Kr' : 'KK', T: tb ? 'tt' : rnd() < 0.03 ? '+t' : '++', W: w, P: p ? 'pp' : rnd() < 0.04 ? '+p' : '++' };
    }
    if (s.sp === 'neo') {
      for (const k in NEO) {
        const i = NEO[k].indexOf(id);
        if (i >= 0) return { N: k + k, L: i ? 'll' : rnd() < 0.06 ? '+l' : '++' };
      }
      return { N: 'WW', L: '++' };
    }
    if (s.sp === 'sula') return { S: id === 'orch' ? 'oo' : rnd() < 0.05 ? '+o' : '++' };
    return {};
  };
  function mutate(sp, k, a) {
    const m = G.MUTATE[sp][k];
    if (!m || rnd() > m[1]) return a;
    if (m[0] === '*') return pick(['r', 'y', 'b', 'k', 'o', 'g', 's']);
    return a === m[0][0] ? m[0][2] : a;
  }
  G.cross = (sp, gm, gf) => {
    const g = {};
    G.LOCI[sp].forEach(l => {
      const a = mutate(sp, l.k, gm[l.k][rnd() < 0.5 ? 0 : 1]);
      const b = mutate(sp, l.k, gf[l.k][rnd() < 0.5 ? 0 : 1]);
      g[l.k] = canon(a, b);
    });
    return g;
  };
  /* Dự báo tỉ lệ đời con của một cặp (bỏ qua đột biến) */
  G.forecast = (sp, gm, gf) => {
    let combos = [[{}, 1]];
    G.LOCI[sp].forEach(l => {
      const next = [];
      combos.forEach(([g, p]) => {
        const seen = {};
        for (const a of gm[l.k]) for (const b of gf[l.k]) { const c = canon(a, b); seen[c] = (seen[c] || 0) + 0.25; }
        for (const c in seen) next.push([Object.assign({}, g, { [l.k]: c }), p * seen[c]]);
      });
      combos = next;
    });
    const out = {};
    combos.forEach(([g, p]) => { const id = G.pheno(sp, g); out[id] = (out[id] || 0) + p; });
    return Object.keys(out).map(id => ({ id, p: out[id] })).sort((a, b) => b.p - a.p);
  };

  /* ---------- tạo tép ---------- */
  function mk(S, sp, g, q, o) {
    const s = Object.assign({
      id: ++S.nid, sp, g, q: clamp(q, 0.02, 1), sex: rnd() < 0.55 ? 'F' : 'M',
      a: 0, z: 0.1, h: 82, s: 0.75, m: range(2, 6), sad: 0, rut: 0, e: null,
      seed: rnd(), gen: 0, ma: 0, pa: 0, life: range(470, 640), lock: 0, c: 1
    }, o);
    s.st = G.pheno(sp, g);
    return s;
  }
  function seen(S, s, how) {
    const d = S.dex[s.st], gi = G.gradeIdx(s.q);
    if (!d) {
      S.dex[s.st] = { t: S.t, how, q: s.q, b: how === 'lai' ? 1 : 0 };
      S.rep += how === 'lai' ? 30 + G.STRAIN[s.st].lv * 12 : 5;
      if (how === 'lai') {
        S.stats.newBred = (S.stats.newBred || 0) + 1;
        log(S, 'star', 'Giống mới lên màu trong lứa: ' + G.STRAIN[s.st].name + '!');
      }
    } else {
      if (s.q > d.q) d.q = s.q;
      if (how === 'lai' && !d.b) { d.b = 1; const x = G.STRAIN[s.st]; if (x.lv > 2) { S.rep += 15 + x.lv * 6; log(S, 'star', 'Lần đầu bạn tự lai ra ' + x.name + '!'); } }
    }
    if (gi >= 3) S.stats.bestS = 1;
    if (gi >= 4 && how === 'lai') S.stats.bestSS = 1;
    if (gi >= 5 && how === 'lai' && !S.stats.bestSSS) { S.stats.bestSSS = 1; log(S, 'star', 'Có một con hạng SSS vừa lên màu!'); }
  }

  /* Tép con lên màu: lúc này mới biết nó là giống gì */
  function colour(S, tk, s) {
    s.c = 1; seen(S, s, 'lai');
    const B = (tk.bro = tk.bro || {}), b = (B[s.br] = B[s.br] || {});
    b[s.st] = (b[s.st] || 0) + 1;
    if (tk.shrimp.some(x => !x.c && x.br === s.br)) return;
    delete B[s.br];
    const k = Object.keys(b).sort((x, y) => b[y] - b[x]), n = k.reduce((a, x) => a + b[x], 0);
    led(S, 'col', n); S.led.st = S.led.st || {}; k.forEach(x => { S.led.st[x] = (S.led.st[x] || 0) + b[x]; });
    if (!S.quiet) log(S, 'color', 'Lứa tép con đã lên màu (' + n + ' con): ' + k.map(x => b[x] + ' ' + G.STRAIN[x].name).join(', ') + '.', tk);
  }
  /* còn bao nhiêu ngày nữa thì lên màu */
  G.colorIn = (s, tk) => { const v = s.z1 > 0 ? s.z1 : 0.0118; return Math.max(0, (G.COLOR_Z - s.z) / v); };

  /* ---------- nhật ký ---------- */
  function log(S, k, m, tk) {
    const e = { t: S.t, k, m, tk: tk ? tk.id : 0 };
    S.log.unshift(e);
    if (S.log.length > 70) S.log.length = 70;
    if (G.onEvent && !S.quiet) G.onEvent(e);
  }
  G.log = log;
  const led = (S, k, n) => { S.led[k] = (S.led[k] || 0) + n; };
  const earn = (S, n) => { S.money += n; S.stats.earned += n; };
  const pay = (S, n) => { S.money = Math.max(0, S.money - n); };

  /* ---------- ván mới ---------- */
  const IDEAL = { bee: { gh: 5.2, kh: 0.3 }, neo: { gh: 8, kh: 3 }, sula: { gh: 7, kh: 5.5 }, yama: { gh: 7, kh: 3 } };
  G.IDEAL = IDEAL;
  G.newTank = (S, name, base, sp, cycled) => ({
    id: ++S.nid, name, size: 0, base, sp,
    eq: { filter: 0, heater: 0, cooler: 0, light: 0 },
    set: { T: sp === 'sula' ? 27.5 : 23.5, heat: 1, cool: 1, hrs: 10, air: 1, tone: 0 }, back: 'sky',
    auto: {}, feedK: 'pellet',
    w: { lv: 1, T: 22, gh: IDEAL[sp].gh, kh: IDEAL[sp].kh, tan: cycled ? 0.03 : 0.1, no2: cycled ? 0.02 : 0.05, no3: cycled ? 8 : 3, o2: 8, co2: 3, tn: 0.05, waste: cycled ? 8 : 1, tur: cycled ? 0 : 0.25, pH: 6.3 },
    bio: { a: cycled ? 0.55 : 0.14, n: cycled ? 0.5 : 0.08, soil: 1, clog: 0.05 },
    film: cycled ? 42 : 12, alg: cycled ? 0.06 : 0.02, pest: 0, baby: 0, tint: 0,
    food: [], decor: [], shrimp: [], shells: [], dead: [], hist: [], lastHist: -1, autoCd: 0
  });
  G.newGame = now => {
    const S = {
      v: 1, t: 0.4, wall: now || Date.now(), nid: 0, money: 120, rep: 0, room: 21, spd: 1, cur: 0,
      tanks: [], own: {}, mk: {}, orders: [], nextOrder: 1.2, ev: { heat: 0, cold: 0, out: 0 },
      dex: {}, log: [], led: {}, quests: {}, daily: { d: '', n: 0 }, contest: { s: -1 },
      stats: { fed: 0, wc: 0, births: 0, sold: 0, earned: 0, orders: 0, decor: 0, deaths: 0 },
      opt: { bright: 0, sound: 0, q: 'auto', keep: 4 }, ui: {}
    };
    const tk = G.newTank(S, 'Bể số 1', 'soil', 'bee', true);
    S.tanks.push(tk);
    /* Bố Sấm là Blue Bolt đã già. Đàn con nhìn như tép ong thường nhưng con nào cũng mang gen lặn của bố. */
    const R = { C: 'rr', T: '++', W: '++', P: '++' }, K = { C: 'Kr', T: '++', W: '++', P: '++' };
    const add = (sex, q, a, z, g, x) => { const s = mk(S, 'bee', Object.assign({}, g), q, Object.assign({ sex, a, z, h: 88, s: range(0.45, 0.7), m: range(6, 24), sad: rnd() * 0.5 }, x)); tk.shrimp.push(s); seen(S, s, 'mua'); return s; };
    const dad = add('M', 0.17, 470, 0.92, { C: 'Kr', T: 'tt', W: 'ww', P: '++' }, { life: 570, nm: 'Sấm' });
    const mum = add('F', 0.5, 160, 1, R, { nm: 'Mơ' });
    mum.e = { p: 0.9975, n: 13, n0: 13, g: dad.g, q: 0.42, pa: dad.id, gen: 0 };
    add('F', 0.44, 130, 0.98, R, { sad: 0.95, m: 1.3 });
    add('F', 0.38, 118, 0.95, R, { sad: 0.6, m: 9 });
    add('F', 0.35, 96, 0.9, K, { sad: 0.3, m: 17 });
    add('M', 0.41, 124, 0.92, R);
    add('M', 0.36, 88, 0.88, K);
    add('F', 0.31, 44, 0.6, R);
    [['stone', -0.25, -0.13, 0.5, 1], ['wood', 0.13, -0.17, 2.9, 1], ['stem', 0.35, -0.3, 1, 0.85], ['hornwort', -0.39, -0.35, 1, 0.8], ['fern', -0.06, -0.37, 0, 0.8], ['bush', 0.02, -0.19, 1, 0.75], ['moss', -0.4, 0.09, 1, 0.85], ['carpet', 0.25, 0.25, 2, 0.75]]
      .forEach(d => tk.decor.push({ id: ++S.nid, k: d[0], x: d[1], z: d[2], r: d[3], g: d[4] }));
    tk.food.push(
      { id: ++S.nid, k: 'leaf', x: -0.05, z: 0.17, u: 74, u0: 110, a: 3, n: 1, r: 0.7 }
    );
    G.derive(S, tk);
    log(S, 'star', 'Bể 20 lít đã sẵn sàng với 8 con tép. Mơ sắp đẻ, bố của lứa này là Sấm, một con Blue Bolt già.', tk);
    return S;
  };

  /* ---------- môi trường ---------- */
  G.season = t => Math.floor(((t % G.YEAR) + G.YEAR) % G.YEAR / 90);
  G.hour = t => (t - Math.floor(t)) * 24;
  G.LIGHT_ON = 7.5;
  G.isLit = (tk, t) => { const h = G.hour(t) - G.LIGHT_ON; return h >= 0 && h < tk.set.hrs; };
  G.roomT = S => {
    let r = 24.8 + 4.7 * Math.sin((6.283185 * (S.t - 45)) / G.YEAR) + 0.9 * Math.sin((6.283185 * (G.hour(S.t) - 9)) / 24);
    if (S.ev.heat > S.t) r += 2.5;
    if (S.ev.cold > S.t) r -= 3.5;
    if (S.own.ac) r = clamp(r, 22, 25);
    return r;
  };
  const powered = S => !(S.ev.out > S.t) || !!S.own.ups;
  G.powered = powered;

  const score = (v, r) => (v < r[1] ? Math.max(-1, (v - r[0]) / (r[1] - r[0])) : v > r[2] ? Math.max(-1, (r[3] - v) / (r[3] - r[2])) : 1);
  G.tox = w => { const f = 1 / (Math.pow(10, 0.09018 + 2729.92 / (273.2 + w.T) - w.pH) + 1); return w.tan * (0.35 + 30 * f); };
  const WHY = { T: ['nước lạnh', 'nước nóng'], pH: ['pH thấp', 'pH cao'], gh: ['thiếu khoáng GH', 'GH cao'], kh: ['KH thấp', 'KH cao'], no3: ['', 'NO3 cao'], nh3: ['', 'ngộ độc NH3'], no2: ['', 'ngộ độc NO2'], o2: ['thiếu oxy', ''], crowd: ['', 'quá chật'] };
  /* Mức hợp của nước với một loài: c từ 0 đến 1, kèm nguyên nhân xấu nhất */
  G.comfort = (tk, sp) => {
    const p = G.SPECIES[sp], w = tk.w, x = {};
    x.T = 1 - score(w.T, p.T);
    x.pH = 0.8 * (1 - score(w.pH, p.pH));
    x.gh = 0.75 * (1 - score(w.gh, p.gh));
    x.kh = 0.6 * (1 - score(w.kh, p.kh));
    x.no3 = clamp((w.no3 - p.no3) / (p.no3max - p.no3), 0, 1.6) * 0.8;
    x.nh3 = clamp((G.tox(w) - 0.12) / 0.8, 0, 2);
    x.no2 = clamp((w.no2 - 0.18) / 1.3, 0, 2);
    x.o2 = clamp((5 - w.o2) / 2.6, 0, 2);
    x.crowd = clamp((tk.crowd - 0.95) / 0.9, 0, 1) * 0.6;
    let sum = 0, sev = 0, wk = 'T', wv = 0;
    for (const k in x) { sum += x[k] * x[k]; if (x[k] > 1) sev += x[k] - 1; if (x[k] > wv) { wv = x[k]; wk = k; } }
    const hi = wk === 'T' ? w.T > p.T[2] : wk === 'pH' ? w.pH > p.pH[2] : wk === 'gh' ? w.gh > p.gh[2] : wk === 'kh' ? w.kh > p.kh[2] : wk !== 'o2';
    return { c: clamp(1 - 0.95 * Math.sqrt(sum), 0, 1), sev, k: wk, v: wv, why: WHY[wk][hi ? 1 : 0], x };
  };
  /* Các đại lượng suy ra, tính lại khi bể đổi */
  G.derive = (S, tk) => {
    let mass = 0, m1 = 0;
    let load = 0;
    tk.shrimp.forEach(s => { const k = G.mass(s); mass += k; load += 0.22 + 0.78 * k; if (s.sp === 'yama') m1 += k; });
    tk.mass = mass; tk.crowd = load / G.size(tk).cap;
    let film = G.size(tk).L * 2.1 + 8, hide = 0.05, no3 = 0, tan = 0, top = 0;
    tk.decor.forEach(d => {
      const k = G.DECOR[d.k], g = k.plant ? d.g : 1;
      film += k.film * g; hide += k.hide * g; no3 += k.no3 * g; tan += k.tan || 0; if (k.top) top += 0.1 * g;
    });
    tk.food.forEach(f => { if (f.k === 'leaf' || f.k === 'almond') film += 3; });
    const sc = 20 / G.size(tk).L;
    tk.d = { film, hide: clamp(hide * Math.pow(sc, 0.4), 0, 0.75), no3, tan, shade: clamp(top * sc, 0, 0.5), yama: m1 };
    const w = tk.w;
    const floor = tk.base === 'soil' ? lerp(0.55, 0.18, clamp(tk.bio.soil * 1.6, 0, 1)) : tk.base === 'coral' ? 2.5 : 0.5;
    w.pH = clamp(7 + Math.log10((3 * Math.max(w.kh, floor)) / Math.max(0.7, w.co2)) - 0.35 * w.tn, 4.3, 9.2);
    w.tds = 10 + 18.5 * w.gh + 16 * w.kh + 1.2 * w.no3 + 6 * w.tn;
    return tk;
  };

  function monod(A, V, K, dt) { const b = K + dt * V - A; return (-b + Math.sqrt(b * b + 4 * A * K)) / 2; }

  /* ---------- một bước của bể ---------- */
  function stepTank(S, tk, dt) {
    const size = G.size(tk), L = size.L, w = tk.w, bio = tk.bio, on = powered(S);
    const F = G.eq(tk, 'filter'), H = G.eq(tk, 'heater'), C = G.eq(tk, 'cooler'), E = G.eq(tk, 'light');
    G.derive(S, tk);
    const d = tk.d, list = tk.shrimp;
    const lit = on && G.isLit(tk, S.t) ? E.lum : 0;
    let watt = 0;

    /* nhiệt độ */
    const free = S.room + 0.8 * lit;
    let Teq = free;
    tk.duty = { heat: 0, cool: 0 };
    if (on && tk.set.heat && tk.set.T > free) { Teq = Math.min(tk.set.T, free + H.up); tk.duty.heat = (Teq - free) / H.up; watt += H.w * tk.duty.heat * Math.sqrt(L / 20); }
    else if (on && tk.set.cool && tk.set.T < free) { Teq = Math.max(tk.set.T, free - C.dn); tk.duty.cool = (free - Teq) / C.dn; watt += C.w * tk.duty.cool * Math.sqrt(L / 20); }
    w.T += (Teq - w.T) * (1 - Math.exp(-11 * Math.pow(20 / L, 0.33) * dt));
    watt += on ? F.w + tk.set.air * 2 + (lit ? E.w * Math.sqrt(L / 20) : 0) : 0;
    const cost = (watt / 1000) * 24 * 2.5 * dt;
    if (cost > 0) { pay(S, cost); led(S, 'elec', cost); }

    /* bay hơi */
    const ev = 0.0075 * (1 + 0.07 * (w.T - 22)) * (tk.auto.lid ? 0.35 : 1) * (C.fan && tk.duty.cool > 0 ? 1.7 : 1) * clamp((w.lv - 0.42) / 0.58, 0, 1);
    if (tk.auto.ato) {
      if (w.lv < 1) { const need = (1 - w.lv) * L; w.lv = 1; const c = need * roPrice(S); pay(S, c); led(S, 'water', c); }
      const c = ev * dt * L * roPrice(S); pay(S, c); led(S, 'water', c);
    } else if (ev > 0) {
      const nl = Math.max(0.3, w.lv - ev * dt), f = w.lv / nl;
      w.lv = nl; w.gh *= f; w.kh *= f; w.no3 *= f; w.tan *= f; w.no2 *= f;
    }
    const V = L * w.lv;

    /* thức ăn và mùn */
    let need = 0;
    const mrate = Math.pow(1.075, w.T - 23.5);
    list.forEach(s => { need += Math.max(0, 1 - s.s) * 12 * G.mass(s); });
    let have = 0;
    tk.food.forEach(f => { have += f.u; });
    let eaten = Math.min(have, need * (1 - Math.exp(-3.2 * dt)));
    const perNeed = need > 0 ? eaten / need : 0;
    let left = eaten;
    const order = tk.food.slice().sort((a, b) => G.FOODS[b.k].rot - G.FOODS[a.k].rot);
    const dish = tk.decor.some(o => o.k === 'dish') ? 0.6 : 1;
    order.forEach(f => {
      const k = G.FOODS[f.k], take = Math.min(f.u, left);
      f.u -= take; left -= take; f.a += dt;
      if (f.a > k.hold) { const r = f.u * (1 - Math.exp(-k.rot * dt)); f.u -= r; w.waste += r * 0.8 * dish; }
      if (k.tan) w.tn = Math.min(1, w.tn + (k.tan * dt * 20) / L / 25);
    });
    tk.food = tk.food.filter(f => f.u > Math.max(0.4, f.u0 * 0.03));
    if (dt > 0) { w.waste += eaten * 0.18 + tk.mass * 0.05 * dt; }
    tk.dead.forEach(x => { x.d -= dt; w.waste += x.z * 3.2 * dt; });
    tk.dead = tk.dead.filter(x => x.d > 0);
    tk.shells.forEach(x => { x.d -= dt * (list.length ? 1 : 0.2); });
    tk.shells = tk.shells.filter(x => x.d > 0);
    if (d.tan) w.tn = Math.min(1, w.tn + (d.tan * dt * 20) / L);
    w.tn *= Math.exp(-0.012 * dt);
    const suck = w.waste * (1 - Math.exp(-0.055 * F.flow * (1 - 0.7 * bio.clog) * (on ? 1 : 0) * dt));
    w.waste -= suck; bio.clog = clamp(bio.clog + (suck * 0.0035 * 20) / (L * F.flow), 0, 1);
    const rot = w.waste * (1 - Math.exp(-0.1 * mrate * dt)); w.waste -= rot;

    /* chu trình đạm */
    const P = (eaten * 0.09 + rot * 0.26 + tk.mass * 0.022 * mrate * dt) / V;
    const cap = (F.bio * (1 - 0.45 * bio.clog) * (on ? 1 : 0.35) + 0.045 * L) / V;
    const g1 = w.tan / (0.06 + w.tan), g2 = w.no2 / (0.07 + w.no2);
    const A = w.tan + P, n1 = monod(A, cap * bio.a, 0.05, dt), ox = A - n1;
    const B = w.no2 + ox, n2 = monod(B, cap * 1.1 * bio.n, 0.06, dt), ox2 = B - n2;
    w.tan = n1; w.no2 = n2;
    bio.a = clamp(bio.a + dt * (0.34 * bio.a * g1 * (1 - bio.a) - 0.02 * bio.a * (1 - g1)) + 0.0005 * dt, 0.03, 1);
    bio.n = clamp(bio.n + dt * (0.3 * bio.n * g2 * (1 - bio.n) - 0.02 * bio.n * (1 - g2)) + 0.0005 * dt, 0.02, 1);
    const upt = ((d.no3 * (0.25 + 1.5 * lit)) / V) * (w.no3 / (w.no3 + 6)) + tk.alg * 0.35 * lit;
    w.no3 = Math.max(0, w.no3 + ox2 * 4.43 - upt * dt - w.no3 * 0.004 * dt);

    /* khoáng, độ cứng */
    w.gh = Math.max(0, w.gh - dt * (0.004 + (0.026 * tk.mass) / V) * clamp((w.gh - 3.6) / 1.4, 0, 1)) + (eaten * 0.012) / V;
    if (tk.base === 'soil' && bio.soil > 0) { const t = w.kh * (1 - Math.exp(-0.22 * Math.min(1, bio.soil * 2) * dt)); w.kh -= t; bio.soil = Math.max(0, bio.soil - t / 45); }
    if (tk.base === 'soil') bio.soil = Math.max(0, bio.soil - 0.0007 * dt);
    if (tk.base === 'coral') { w.kh += (6 - w.kh) * (1 - Math.exp(-0.06 * dt)); w.gh += Math.max(0, 7 - w.gh) * (1 - Math.exp(-0.03 * dt)); }
    if (tk.base === 'gravel') w.kh = Math.max(0, w.kh - 0.006 * dt);

    /* oxy, CO2, độ đục */
    const reaer = (5 + (on ? 11 * tk.set.air + 5 * F.flow * (1 - 0.6 * bio.clog) : 0)) * Math.pow(20 / L, 0.15);
    const cons = ((tk.mass * 5.5 * mrate + w.waste * 0.25) * 1) / V;
    const sat = 14.6 - 0.394 * w.T + 0.0077 * w.T * w.T - 0.0000646 * w.T * w.T * w.T;
    const plants = (d.no3 * 0.55) / V;
    const oeq = sat - cons / reaer + (lit ? plants * 0.4 * lit : -plants * 0.12);
    w.o2 = clamp(w.o2 + (oeq - w.o2) * (1 - Math.exp(-reaer * dt)), 0, 12);
    const ceq = clamp(2.6 + (cons * 1.1) / reaer - (lit ? plants * 0.5 * lit : -plants * 0.15), 1, 30);
    w.co2 += (ceq - w.co2) * (1 - Math.exp(-reaer * dt));
    const teq = clamp((w.waste / L - 1.1) * 0.5 + (w.tan > 0.6 ? 0.25 : 0), 0, 1);
    w.tur += (teq - w.tur) * (1 - Math.exp(-0.5 * dt));

    /* màng sinh học, rêu hại */
    const graze = list.length ? tk.film / (tk.film + 0.22 * d.film) : 0;
    let grazed = 0;
    const bright = lit * (1 - d.shade);
    tk.film += dt * (0.55 * (0.45 + 0.9 * lit) * Math.sqrt(mrate) * tk.film * (1 - tk.film / d.film)) + 0.012 * d.film * dt;
    const yam = clamp((d.yama * 20) / L, 0, 6);
    tk.alg = clamp(tk.alg + dt * (0.34 * bright * (w.no3 / (w.no3 + 14)) * (1 + 2.2 * Math.max(0, tk.set.hrs - 10) / 6) * tk.alg * (1 - tk.alg) + 0.0012 * bright - tk.alg * (0.012 + 0.012 * tk.crowd + 0.05 * yam) * (F.uv ? 1.5 : 1)), 0.005, 1);

    /* cây lớn */
    tk.decor.forEach(o => {
      const k = G.DECOR[o.k];
      if (k.plant) o.g = clamp(o.g + dt * 0.006 * (0.3 + 2.2 * lit) * (w.no3 / (w.no3 + 3)) * (1.7 - o.g), 0.3, 1.6);
    });

    /* sán */
    if (tk.pest > 0) tk.pest = clamp(tk.pest + dt * (0.075 * tk.pest * (1 - tk.pest) * clamp(w.waste / (L * 1.1), 0, 1.5) - 0.028 * tk.pest - (F.uv ? 0.08 * tk.pest : 0)), 0, 1);
    if (tk.pest < 0.01) tk.pest = 0;
    if (!tk.pest && !S.quietPest && hit(0.004 * clamp(w.waste / L - 0.6, 0, 2), dt)) { tk.pest = 0.12; log(S, 'warn', tk.name + ': có sán trong bể, do nhiều mùn và thức ăn thừa.', tk); }
    tk.baby = Math.max(0, tk.baby - dt); tk.tint = Math.max(0, tk.tint - dt);

    /* từng con tép */
    const cf = {};
    list.forEach(s => { if (!cf[s.sp]) cf[s.sp] = G.comfort(tk, s.sp); });
    tk.cf = cf;
    const room = clamp(1.25 - tk.crowd, 0.12, 1), hardCap = Math.round(size.cap * 1.7);
    const males = {};
    list.forEach(s => { if (s.sex === 'M' && G.isAdult(s) && s.h > 35) (males[s.sp] = males[s.sp] || []).push(s); });
    const born = [], ripe = [];
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i], c = cf[s.sp], mass = G.mass(s);
      s.a += dt;
      /* no đói */
      s.s += (1 - s.s) * perNeed;
      const g0 = Math.max(0, Math.min(1, 1.35 * (0.95 - s.s) + 0.25)) * graze * (0.75 + 0.75 * s.seed);
      grazed += g0 * mass * dt;
      s.s = clamp(s.s + (dt / 12) * (g0 - mrate), 0, 1);
      const fed = clamp(s.s * 2.4, 0, 1);
      /* lớn */
      const z0 = s.z;
      if (s.z < 1) s.z = Math.min(1, s.z + (dt / 72) * mrate * (0.2 + 0.8 * fed) * (0.35 + 0.65 * c.c) * (0.45 + 0.55 * room) * (s.sex === 'M' ? 0.96 : 1));
      if (s.z > 0.92 && s.sex === 'M') s.z = 0.92;
      if (!s.c) { s.z1 = (s.z - z0) / dt; if (s.z >= G.COLOR_Z) ripe.push(s); }
      /* sức khỏe */
      const old = s.a > s.life * 0.88 ? clamp((s.a - s.life * 0.88) / (s.life * 0.12), 0, 1) : 0;
      const goal = 100 * c.c * (0.7 + 0.3 * fed) * (1 - 0.45 * old);
      s.h = clamp(s.h + (goal - s.h) * (1 - Math.exp(-(goal < s.h ? 0.2 + 1.6 * c.sev : 0.3) * dt)), 0, 100);
      /* nguy cơ chết */
      let hz = 0.0004, why = c.v > 0.35 ? c.why : s.s < 0.12 ? 'đói' : 'yếu dần';
      if (s.h < 42) hz += 0.34 * Math.pow((42 - s.h) / 42, 2);
      hz += c.sev * 0.5;
      if (s.s < 0.08) { hz += s.z < 0.3 ? 0.045 : 0.012; }
      if (s.a > s.life) { hz += 0.09; why = 'già'; }
      if (s.z < 0.3) {
        const b = 0.0125 * (1 - d.hide) * (tk.baby > 0 ? 0.35 : 1) + 0.06 * tk.pest + 0.05 * clamp(tk.crowd - 0.75, 0, 1.5);
        hz += b; if (tk.pest > 0.15 && rnd() < 0.7) why = 'bị sán ăn'; else if (c.v < 0.35 && s.s > 0.12) why = 'tép con yếu';
      }
      if (hit(hz, dt)) { die(S, tk, i, why); continue; }
      /* lột vỏ */
      s.m -= dt * Math.sqrt(mrate) * (s.e ? 0 : 1);
      if (s.m <= 0) {
        const bad = c.x.gh * 0.9 + (s.shock || 0) * 0.35;
        s.m = s.z < 0.3 ? range(4, 7) : s.z < 0.85 ? range(8, 14) : range(24, 34);
        s.shock = 0;
        if (s.z > 0.2 && tk.shells.length < 7) tk.shells.push({ id: ++S.nid, by: s.id, z: s.z, d: range(1.4, 2.6) });
        s.moult = S.t;
        if (rnd() < 0.0015 + 0.16 * bad) { die(S, tk, i, 'kẹt vỏ khi lột'); continue; }
        if (s.sex === 'F' && s.sad >= 0.75) s.rut = 1.1;
      }
      /* sinh sản */
      if (s.sex === 'F' && G.isAdult(s) && s.sp !== 'yama') {
        if (s.sad < 1 && !old) s.sad = Math.min(1, s.sad + (dt / (s.e ? 26 : 13)) * mrate * fed * fed * c.c * clamp((1.4 - tk.crowd) / 0.7, 0.03, 1));
        if (s.rut > 0) {
          s.rut -= dt;
          const ms = males[s.sp];
          if (ms && ms.length && hit(5 * c.c * (0.4 + 0.6 * fed), dt)) {
            const f = pick(ms), eg = G.SPECIES[s.sp].eggs;
            const n = Math.round(range(eg[0], eg[1]) * (0.55 + 0.45 * c.c) * (0.6 + 0.4 * fed));
            s.e = { p: 0, n, n0: n, g: f.g, q: f.q, pa: f.id, gen: f.gen };
            s.rut = 0; s.sad = 0; s.mate = { t: S.t, by: f.id };
            if (!S.quiet && tk === S.tanks[S.cur]) log(S, 'egg', nameOf(s) + ' vừa giao phối với ' + nameOf(f) + ' và ôm ' + n + ' trứng.', tk);
            led(S, 'berried', 1);
          } else if (s.rut <= 0) { s.sad = 0.35; if (!(ms && ms.length)) tk.noMale = S.t; }
        }
      }
      if (s.e) {
        const e = s.e;
        if (e.p < 1) {
          e.p += (dt / 28) * Math.pow(2, (w.T - 24) / 9);
          if (s.h < 38 && hit(0.3, dt)) { s.e = null; led(S, 'lost', 1); log(S, 'warn', nameOf(s) + ' yếu quá nên bỏ trứng (' + (c.v > 0.2 ? c.why : 'thiếu ăn') + ').', tk); }
          else if (e.p >= 1) { e.p = 1; e.n = Math.max(1, Math.round(e.n * clamp(0.62 + 0.36 * c.c, 0, 0.98))); e.n0 = e.n; e.got = 0; e.br = ++S.nid; }
        } else {
          /* nở lần lượt trong khoảng 1/4 ngày */
          e.acc = (e.acc || 0) + (e.n0 * dt) / 0.25;
          while (e.acc >= 1 && e.n > 0) {
            e.acc--; e.n--;
            if (list.length + born.length < hardCap) {
              e.got++;
              const q = (s.q + e.q) / 2 + gauss() * (rnd() < 0.06 ? 0.15 : 0.065) + 0.006 * (tk.tint > 0 ? 1 : 0);
              const b = mk(S, s.sp, G.cross(s.sp, s.g, e.g), q, { z: range(0.1, 0.13), ma: s.id, pa: e.pa, gen: Math.max(s.gen, e.gen || 0) + 1, s: 0.8, c: 0, br: e.br });
              born.push(b);
            }
          }
          if (e.n <= 0) {
            const got = e.got; s.e = null; s.m = range(4, 8);
            S.stats.births += got; led(S, 'births', got); S.rep += got * 0.35;
            if (got) log(S, 'birth', nameOf(s) + ' đã đẻ xong lứa ' + got + ' tép con.', tk);
          }
        }
      }
    }
    tk.film = clamp(tk.film - grazed, 0.5, d.film);
    born.forEach(b => list.push(b));
    ripe.forEach(b => { if (list.indexOf(b) >= 0) colour(S, tk, b); });

    automate(S, tk, dt, cf, need);

    if (S.t - tk.lastHist >= 0.5) {
      tk.lastHist = S.t;
      tk.hist.push([+S.t.toFixed(1), +w.T.toFixed(1), +w.pH.toFixed(2), +(w.tan * 1.2).toFixed(2), +w.no3.toFixed(1), +w.gh.toFixed(1), list.length]);
      if (tk.hist.length > 90) tk.hist.splice(0, tk.hist.length - 90);
    }
  }
  function nameOf(s) { return s.nm ? s.nm : (s.sex === 'F' ? 'Tép mẹ' : 'Tép đực') + ' #' + s.id; }
  G.nameOf = s => (s.nm ? s.nm : 'Tép #' + s.id);
  function die(S, tk, i, why) {
    const s = tk.shrimp[i];
    tk.shrimp.splice(i, 1);
    S.stats.deaths++; led(S, 'deaths', 1);
    S.led.why = S.led.why || {}; S.led.why[why] = (S.led.why[why] || 0) + 1;
    if (s.e && s.e.p >= 1) s.e = null;
    if (s.z > 0.25 && tk.dead.length < 14) tk.dead.push({ id: s.id, z: s.z, d: 2.2 });
    if (s.z > 0.6 || s.nm) log(S, 'dead', G.nameOf(s) + ' (' + G.STRAIN[s.st].name + ') đã chết: ' + why + '.', tk);
  }
  const roPrice = S => (S.own.ro ? 0.05 : 0.33);
  G.roPrice = roPrice;

  /* ---------- tự động hóa ---------- */
  function automate(S, tk, dt, cf, need) {
    const L = G.size(tk).L, w = tk.w, sp = tk.sp, id = IDEAL[sp], P = G.SPECIES[sp];
    tk.autoCd = Math.max(0, tk.autoCd - dt);
    if (tk.auto.feeder && !tk.autoCd && tk.shrimp.length) {
      let have = 0; tk.food.forEach(f => { have += f.u; });
      let sat = 0; tk.shrimp.forEach(s => { sat += s.s; }); sat /= tk.shrimp.length;
      if (sat < 0.55 && have < need * 0.15) {
        const k = G.FOODS[tk.feedK] || G.FOODS.pellet, n = Math.max(1, Math.round((need * 0.75) / k.u)), c = n * k.cost;
        if (S.money >= c) {
          pay(S, c); led(S, 'feed', c); tk.autoCd = 1;
          addFood(S, tk, tk.feedK, range(-0.05, 0.3), range(0.05, 0.3), n);
        }
      }
    }
    if (tk.auto.doser) {
      const r = 1 - Math.exp(-0.5 * dt), a = Math.max(0, id.gh - w.gh) * r, b = Math.max(0, id.kh - w.kh) * r * (tk.base === 'soil' ? 0 : 1);
      w.gh += a; w.kh += b; const c = (a * 0.12 + b * 0.1) * L; if (c > 0) { pay(S, c); led(S, 'water', c); }
    }
    if (tk.auto.awc && (w.no3 > P.no3 * 0.7 || w.tan > 0.18 || w.no2 > 0.2 || w.gh > P.gh[2])) {
      const p = 1 - Math.exp(-0.05 * dt), c = p * L * roPrice(S);
      mix(w, p, id); pay(S, c); led(S, 'water', c); w.lv = Math.min(1, w.lv + p);
    }
  }
  function mix(w, p, src) {
    w.gh = lerp(w.gh, src.gh, p); w.kh = lerp(w.kh, src.kh, p);
    ['tan', 'no2', 'no3', 'tn', 'tur'].forEach(k => { w[k] *= 1 - p; });
    w.waste *= 1 - p * 0.35;
  }
  function addFood(S, tk, k, x, z, n) {
    const f = G.FOODS[k];
    tk.food.push({ id: ++S.nid, k, x: clamp(x, -0.46, 0.46), z: clamp(z, -0.44, 0.44), u: f.u * n, u0: f.u * n, a: 0, n, r: rnd() * 6.28 });
    if (f.baby) { tk.baby = f.baby; tk.film += 14; }
    if (f.tint) tk.tint = f.tint;
  }

  /* ---------- chợ ---------- */
  G.price = (S, s, tk) => {
    if (!s.c) return s.sp === 'neo' ? 0.8 : s.sp === 'sula' ? 14 : 2;
    const st = G.STRAIN[s.st];
    let p = st.price * G.grade(s.q).x * (s.z < 0.3 ? 0.22 : s.z < 0.6 ? 0.5 : s.z < 0.85 ? 0.8 : 1);
    p *= 0.35 + 0.65 * clamp(s.h / 65, 0, 1);
    if (s.a > s.life * 0.8) p *= 0.55;
    if (s.e) p *= 1.3;
    p *= S.mk[s.st] || 1;
    p *= 1 + (tk && tk.tint > 0 ? 0.1 : 0) + (tk ? G.eq(tk, 'light').color || 0 : 0);
    return p * (S.own.online ? 1.12 : 1) * (S.own.cert ? 1.25 : 1);
  };
  function sellOne(S, tk, s, k) {
    const p = Math.max(0.2, G.price(S, s, tk) * (k || 1)), st = G.STRAIN[s.st];
    earn(S, p); S.stats.sold++;
    if (s.c) S.mk[s.st] = Math.max(0.35, (S.mk[s.st] || 1) * (1 - (0.006 + 0.004 * Math.log10(st.price * 10)) * (s.z < 0.5 ? 0.5 : 1)));
    S.rep += 0.25 + 0.55 * Math.log10(1 + p);
    return p;
  }
  function market(S, dt) {
    for (const k in S.mk) {
      S.mk[k] += (1 - S.mk[k]) * (1 - Math.exp(-dt / 9)) + gauss() * 0.02 * Math.sqrt(dt);
      S.mk[k] = clamp(S.mk[k], 0.35, 1.6);
    }
    if (S.own.contract) {
      S.sellCd = (S.sellCd || 0) - dt;
      if (S.sellCd <= 0) {
        S.sellCd = 0.5;
        S.tanks.forEach(tk => {
          const cap = G.size(tk).cap, keep = S.opt.keep;
          const load = tk.shrimp.reduce((a, s) => a + 0.22 + 0.78 * G.mass(s), 0);
          let over = load - cap * 0.68;
          if (over <= 0) return;
          const c = tk.shrimp.filter(s => s.z > (over > cap * 0.25 ? 0.4 : 0.6) && !s.lock && !s.nm && !s.e && !s.md && (G.gradeIdx(s.q) < keep || over > cap * 0.2));
          const fem = {}, mal = {};
          tk.shrimp.forEach(s => { if (G.isAdult(s) && !s.e) (s.sex === 'F' ? fem : mal)[s.st] = ((s.sex === 'F' ? fem : mal)[s.st] || 0) + 1; });
          c.sort((a, b) => a.q - b.q);
          let n = 0, sum = 0;
          for (const s of c) {
            if (over <= 0) break;
            const t = s.sex === 'F' ? fem : mal, floor = s.sex === 'F' ? 4 : 3;
            if (G.isAdult(s)) { if ((t[s.st] || 0) <= floor) continue; t[s.st]--; }
            sum += sellOne(S, tk, s, 0.8); n++; over -= 0.22 + 0.78 * G.mass(s);
            tk.shrimp.splice(tk.shrimp.indexOf(s), 1);
          }
          if (n) { led(S, 'soldN', n); led(S, 'soldK', sum); if (!S.quiet) log(S, 'coin', 'Tiệm cá lấy ' + n + ' con từ ' + tk.name + ', trả ' + G.money(sum) + '.', tk); }
        });
      }
    }
    /* đơn hàng */
    S.orders.forEach(o => { o.d -= dt; });
    S.orders = S.orders.filter(o => o.d > 0);
    S.nextOrder -= dt;
    if (S.nextOrder <= 0) {
      S.nextOrder = range(4, 9);
      if (S.orders.length < (S.own.online ? 4 : 3)) S.orders.push(newOrder(S));
    }
  }
  function newOrder(S) {
    const lv = G.level(S), have = {};
    S.tanks.forEach(t => t.shrimp.forEach(s => { if (s.c) have[s.st] = (have[s.st] || 0) + 1; }));
    const own = Object.keys(have).filter(k => k !== 'yama' && have[k] >= 2);
    const dream = G.STRAINS.filter(s => s.lv <= lv && s.buy !== false && s.sp !== 'yama').map(s => s.id);
    const id = own.length && rnd() < 0.78 ? pick(own) : pick(dream), st = G.STRAIN[id];
    const gr = Math.min(5, Math.floor(rnd() * (lv >= 3 ? 4.2 : 3.2)));
    const n = Math.max(1, Math.round((st.price > 1000 ? range(1, 2) : st.price > 150 ? range(1, 4) : range(3, 8)) * (gr >= 4 ? 0.4 : gr === 3 ? 0.7 : 1)));
    const big = rnd() < 0.12;
    const each = st.price * G.GRADES[gr].x * range(1.35, 1.75) * (big ? 1.6 : 1);
    const o = { id: ++S.nid, who: pick(G.BUYERS), st: id, gr, n, k: Math.max(1, Math.round(each * n)), d: range(16, 30), rep: Math.round(6 + 5 * gr + 3 * st.lv + n), big: big ? 1 : 0 };
    if (!S.quiet) log(S, 'order', o.who + ' đặt ' + n + ' con ' + st.name + ' hạng ' + G.GRADES[gr].g + ' trở lên.');
    return o;
  }
  G.orderFit = (S, o) => {
    const out = [];
    S.tanks.forEach(tk => tk.shrimp.forEach(s => { if (s.c && s.st === o.st && s.z >= 0.6 && s.h > 45 && !s.lock && !s.e && G.gradeIdx(s.q) >= o.gr) out.push([tk, s]); }));
    return out.sort((a, b) => a[1].q - b[1].q);
  };

  /* ---------- sự kiện ---------- */
  function events(S, dt) {
    const se = G.season(S.t);
    if (se === 1 && !(S.ev.heat > S.t) && hit(0.02, dt)) { S.ev.heat = S.t + range(3, 6); log(S, 'warn', 'Nắng nóng! Phòng tăng thêm 2,5°C trong vài ngày.'); }
    if (se === 3 && !(S.ev.cold > S.t) && hit(0.02, dt)) { S.ev.cold = S.t + range(3, 6); log(S, 'warn', 'Gió mùa về, phòng lạnh thêm vài độ.'); }
    if (S.t > 12 && !(S.ev.out > S.t) && hit(0.006, dt)) { S.ev.out = S.t + range(0.12, 0.4); log(S, S.own.ups ? 'info' : 'warn', S.own.ups ? 'Mất điện, bộ lưu điện đang gánh.' : 'Mất điện! Lọc và sủi đang ngừng.'); }
    const day = ((S.t % G.YEAR) + G.YEAR) % 90, k = Math.floor(S.t / 90);
    if (day >= 55 && day < 75 && S.contest.s !== k) { S.contest = { s: k, open: 1 }; log(S, 'star', 'Hội thi tép mùa ' + G.SEASONS[se] + ' đang nhận thí sinh trong Chợ.'); }
    if (day >= 75 && S.contest.open) S.contest.open = 0;
    if (!G.countAll(S) && S.money < 30) {
      const tk = S.tanks[0]; tk.sp = tk.sp === 'sula' ? 'bee' : tk.sp;
      const id = tk.sp === 'neo' ? 'rc' : 'crs';
      for (let i = 0; i < 6; i++) tk.shrimp.push(mk(S, tk.sp, G.genesFor(id), range(0.28, 0.42), { sex: i < 4 ? 'F' : 'M', a: 90, z: 0.9, m: range(5, 20) }));
      if (tk.w.tan > 0.2) tk.w.tan = 0.1; if (tk.w.no2 > 0.2) tk.w.no2 = 0.1;
      S.money += 40; log(S, 'star', 'Bể trống trơn. Anh Khoa hàng xóm mang sang tặng 6 con ' + G.STRAIN[id].name + ' và 40k.', tk);
    }
  }

  G.step = (S, dt) => {
    S.t += dt;
    S.room = G.roomT(S);
    events(S, dt);
    for (const tk of S.tanks) stepTank(S, tk, dt);
    market(S, dt);
    questCheck(S);
  };
  /* Tiến một khoảng thời gian bất kỳ, chia thành bước 1 giờ trong bể */
  G.run = (S, days, step) => { const u = step || 1 / 24; while (days > 1e-9) { const h = Math.min(days, u); G.step(S, h); days -= h; } };

  function questCheck(S) {
    G.QUESTS.forEach(q => {
      if (S.quests[q.id]) return;
      const [a, b] = q.need(S);
      if (a >= b) { S.quests[q.id] = 1; if (G.onEvent && !S.quiet) G.onEvent({ t: S.t, k: 'quest', m: 'Xong nhiệm vụ: ' + q.t + '. Vào Thưởng để nhận.' }); }
    });
  }
  G.activeQuests = S => G.QUESTS.filter(q => S.quests[q.id] !== 2).slice(0, 4);

  /* ---------- hành động của người chơi: trả về {ok, msg} ---------- */
  const no = msg => ({ ok: false, msg });
  const yes = msg => ({ ok: true, msg });
  const spend = (S, k) => { if (S.money + 1e-6 < k) return false; S.money -= k; return true; };
  G.money = k => {
    const n = Math.abs(k), s = k < 0 ? '−' : '';
    const f = (x, d) => x.toLocaleString('vi-VN', { maximumFractionDigits: d });
    if (n >= 1e6) return s + f(n / 1e6, n >= 1e7 ? 1 : 2) + ' tỷ';
    if (n >= 1000) return s + f(n / 1000, n >= 1e5 ? 0 : n >= 1e4 ? 1 : 2) + 'tr';
    return s + f(n, n < 10 ? 1 : 0) + 'k';
  };

  G.decorMax = tk => 12 + tk.size * 4;
  G.act = {
    feed(S, tk, k, x, z, n) {
      const f = G.FOODS[k], c = f.cost * n;
      if (G.level(S) < f.lv) return no('Cần uy tín cấp ' + f.lv + '.');
      if (tk.food.length > 26) return no('Trong bể còn nhiều thức ăn quá rồi.');
      if (!spend(S, c)) return no('Chưa đủ tiền.');
      const dish = tk.decor.find(o => o.k === 'dish');
      if (dish && (k === 'pellet' || k === 'color' || k === 'snow')) { x = dish.x + range(-0.02, 0.02); z = dish.z + range(-0.02, 0.02); }
      addFood(S, tk, k, x, z, n); S.stats.fed++; led(S, 'feed', c); questCheck(S);
      return yes('−' + G.money(c));
    },
    clearFood(S, tk) {
      const n = tk.food.length + tk.dead.length + tk.shells.length;
      if (!n) return no('Bể đang sạch, không có gì để vớt.');
      tk.food = []; tk.dead = []; tk.shells = [];
      return yes('Đã vớt thức ăn thừa, vỏ và xác tép.');
    },
    waterCost: (S, tk, p, src) => (p * G.size(tk).L + (1 - tk.w.lv) * G.size(tk).L) * (src === 'ro' ? roPrice(S) : 0.05),
    waterPreview(S, tk, p, src) {
      const w = tk.w, id = src === 'ro' ? IDEAL[tk.sp] : { gh: 7, kh: 4 };
      const f = p + (1 - w.lv) * (1 - p) * 0.9;
      const o = { gh: w.gh, kh: w.kh, no3: w.no3, tan: w.tan, no2: w.no2, tn: w.tn, tur: w.tur, waste: w.waste, T: lerp(w.T, S.room, f) };
      mix(o, f, id);
      const tds = 18.5 * o.gh + 16 * o.kh, was = 18.5 * w.gh + 16 * w.kh;
      o.shock = clamp((Math.abs(o.T - w.T) - 1.1) / 4 + (Math.abs(tds - was) - 28) / 130 + Math.max(0, p - 0.32) * 0.9, 0, 1);
      return o;
    },
    water(S, tk, p, src) {
      const c = G.act.waterCost(S, tk, p, src);
      if (!spend(S, c)) return no('Chưa đủ tiền mua nước.');
      const o = G.act.waterPreview(S, tk, p, src), w = tk.w;
      Object.assign(w, { gh: o.gh, kh: o.kh, no3: o.no3, tan: o.tan, no2: o.no2, tn: o.tn, tur: o.tur, waste: o.waste, T: o.T, lv: 1 });
      let lost = 0;
      tk.shrimp.forEach(s => {
        if (o.shock > 0.05) {
          s.h = Math.max(4, s.h - o.shock * range(25, 60)); s.shock = o.shock;
          if (rnd() < o.shock * 0.5) s.m = Math.min(s.m, 0.5);
          if (s.e && s.e.p < 0.98 && rnd() < o.shock * 0.6) { s.e = null; lost++; }
        } else if (s.sex === 'F' && s.sad > 0.7 && !s.e) s.m = Math.min(s.m, range(0.3, 1.5));
      });
      S.stats.wc++; led(S, 'water', c); G.derive(S, tk); questCheck(S);
      if (o.shock > 0.25) return yes('Đã thay ' + Math.round(p * 100) + '% nước, nhưng tép bị sốc vì nước đổi quá nhanh.' + (lost ? ' ' + lost + ' con rớt trứng.' : ''));
      return yes('Đã thay ' + Math.round(p * 100) + '% nước. −' + G.money(c));
    },
    topup(S, tk) {
      const c = (1 - tk.w.lv) * G.size(tk).L * roPrice(S), f = tk.w.lv;
      if (tk.w.lv > 0.985) return no('Bể đang đầy nước.');
      if (!spend(S, c)) return no('Chưa đủ tiền.');
      ['gh', 'kh', 'tan', 'no2', 'no3'].forEach(k => { tk.w[k] *= f; }); tk.w.lv = 1; G.derive(S, tk);
      return yes('Đã châm nước RO cho đầy bể.');
    },
    siphon(S, tk) {
      if (tk.w.waste < 2) return no('Nền đang sạch.');
      tk.w.waste *= 0.18; tk.w.lv = Math.max(0.35, tk.w.lv - 0.05); tk.w.tur *= 0.6; tk.pest *= 0.75;
      return yes('Đã hút cặn nền, mực nước giảm 5%.');
    },
    scrape(S, tk) {
      if (tk.alg < 0.04) return no('Kính đang trong.');
      tk.w.waste += tk.alg * 6; tk.alg *= 0.12;
      return yes('Đã cạo sạch rêu trên kính.');
    },
    rinse(S, tk) {
      if (tk.bio.clog < 0.08) return no('Lọc còn sạch.');
      tk.bio.clog = 0.02; tk.bio.a *= 0.88; tk.bio.n *= 0.88;
      return yes('Đã vò lọc bằng nước bể, vi sinh giảm nhẹ.');
    },
    doseCost: (tk, k) => ({ gh: 0.12, kh: 0.1, tan: 0.12, bac: 0.45, worm: 0.9 }[k] * G.size(tk).L + (k === 'worm' ? 8 : k === 'bac' ? 4 : 1)),
    dose(S, tk, k) {
      const c = G.act.doseCost(tk, k), w = tk.w;
      if (k === 'worm' && !tk.pest) return no('Bể không có sán.');
      if (!spend(S, c)) return no('Chưa đủ tiền.');
      led(S, 'water', c);
      if (k === 'gh') w.gh += 1; else if (k === 'kh') w.kh += 1; else if (k === 'tan') w.tn = Math.min(1, w.tn + 0.3);
      else if (k === 'bac') { tk.bio.a = Math.min(1, tk.bio.a + 0.28); tk.bio.n = Math.min(1, tk.bio.n + 0.28); } else if (k === 'worm') tk.pest = 0;
      G.derive(S, tk);
      return yes({ gh: 'Đã châm khoáng, GH tăng 1 độ.', kh: 'Đã châm KH, tăng 1 độ.', tan: 'Đã châm tannin, pH giảm nhẹ.', bac: 'Đã châm vi sinh, lọc khỏe hơn.', worm: 'Đã diệt sạch sán.' }[k]);
    },
    newBase(S, tk, b) {
      const c = G.BASES[b].cost * G.size(tk).L;
      if (!spend(S, c)) return no('Chưa đủ tiền.');
      tk.base = b; tk.bio.soil = 1; tk.w.tur = Math.max(tk.w.tur, 0.35); G.derive(S, tk);
      return yes('Đã thay nền: ' + G.BASES[b].name + '.');
    },
    equip(S, tk, k) {
      const n = tk.eq[k] + 1, e = G.EQUIP[k].lv[n];
      if (!e) return no('Đã ở cấp cao nhất.');
      if (G.level(S) < (e.need || 1)) return no('Cần uy tín cấp ' + e.need + '.');
      if (!spend(S, e.cost)) return no('Còn thiếu ' + G.money(e.cost - S.money) + '.');
      tk.eq[k] = n; if (k === 'filter') tk.bio.clog = 0;
      return yes('Đã lắp ' + e.n + '.');
    },
    auto(S, tk, k) {
      const e = G.AUTO[k];
      if (tk.auto[k]) return no('Đã có rồi.');
      if (G.level(S) < e.need) return no('Cần uy tín cấp ' + e.need + '.');
      if (!spend(S, e.cost)) return no('Còn thiếu ' + G.money(e.cost - S.money) + '.');
      tk.auto[k] = 1; questCheck(S);
      return yes('Đã lắp ' + e.n + '.');
    },
    farm(S, k) {
      const e = G.FARM[k];
      if (S.own[k]) return no('Đã có rồi.');
      if (G.level(S) < e.need) return no('Cần uy tín cấp ' + e.need + '.');
      if (!spend(S, e.cost)) return no('Còn thiếu ' + G.money(e.cost - S.money) + '.');
      S.own[k] = 1;
      return yes('Đã có ' + e.n + '.');
    },
    back(S, tk, id) {
      const e = G.BACKS[id], k = 'bk_' + id;
      if (tk.back === id) return no('Bể đang dùng phông này.');
      if (e.cost && !S.own[k]) { if (!spend(S, e.cost)) return no('Còn thiếu ' + G.money(e.cost - S.money) + '.'); S.own[k] = 1; }
      tk.back = id;
      return yes('Đã đổi phông: ' + e.n + '.');
    },
    decorCost: (tk, k) => G.DECOR[k].cost,
    decor(S, tk, k, x, z) {
      const e = G.DECOR[k], max = G.decorMax(tk);
      if (G.level(S) < e.lv) return no('Cần uy tín cấp ' + e.lv + '.');
      if (tk.decor.length >= max) return no('Bể ' + G.size(tk).L + ' lít chỉ đặt được ' + max + ' món.');
      if (e.max && tk.decor.filter(o => o.k === k).length >= e.max) return no('Mỗi bể chỉ cần một ' + e.n.toLowerCase() + '.');
      if (!spend(S, e.cost)) return no('Còn thiếu ' + G.money(e.cost - S.money) + '.');
      let best = null, bd = -1;
      for (let i = 0; i < 24; i++) {
        const X = x != null ? x : range(-0.4, 0.4), Z = z != null ? z : e.top ? range(-0.3, 0.3) : k === 'dish' ? range(0.05, 0.3) : range(-0.38, 0.12);
        const m = tk.decor.reduce((a, o) => (!!G.DECOR[o.k].top === !!e.top ? Math.min(a, Math.hypot((o.x - X) * 1.5, o.z - Z)) : a), 9);
        if (m > bd) { bd = m; best = [X, Z]; }
      }
      const o = { id: ++S.nid, k, x: best[0], z: best[1], r: rnd() * 6.28, g: e.plant ? 0.7 : 1 };
      tk.decor.push(o); S.stats.decor++; G.derive(S, tk); questCheck(S);
      if (e.plant && !tk.pest && rnd() < 0.05) { tk.pest = 0.08; log(S, 'warn', tk.name + ': sán theo cây mới vào bể.', tk); }
      return Object.assign(yes('Đã đặt ' + e.n + '. Muốn dời chỗ thì vào Bể, chọn Sắp xếp.'), { o });
    },
    removeDecor(S, tk, id) {
      const i = tk.decor.findIndex(o => o.id === id); if (i < 0) return no('');
      const o = tk.decor[i], back = Math.round(G.DECOR[o.k].cost * 0.4); tk.decor.splice(i, 1); S.money += back; G.derive(S, tk);
      return yes('Đã bán lại ' + G.DECOR[o.k].n + ', được ' + G.money(back) + '.');
    },
    trim(S, tk) {
      let k = 0;
      tk.decor.forEach(o => { const e = G.DECOR[o.k]; if (e.plant && o.g > 1.12) { k += e.cost * 0.7 * (o.g - 0.8); o.g = 0.8; } });
      if (!k) return no('Cây chưa đủ rậm để tỉa bán.');
      earn(S, k); G.derive(S, tk); S.rep += 2;
      return yes('Tỉa cây và bán được ' + G.money(k) + '.');
    },
    shrimpCost(S, id, pack, fine) { const s = G.STRAIN[id], n = pack === 5 ? 5 : pack; return s.price * 1.75 * n * (pack === 5 ? 0.9 : 1) * (fine ? 2.6 : 1); },
    buyShrimp(S, tk, id, pack, fine) {
      const st = G.STRAIN[id], c = G.act.shrimpCost(S, id, pack, fine);
      if (st.buy === false || G.level(S) < st.lv) return no('Cần uy tín cấp ' + st.lv + '.');
      if (tk.shrimp.length + pack > G.size(tk).cap * 1.5) return no('Bể chật quá rồi.');
      if (!spend(S, c)) return no('Còn thiếu ' + G.money(c - S.money) + '.');
      const sex = pack === 1 ? [rnd() < 0.5 ? 'F' : 'M'] : pack === 2 ? ['F', 'M'] : ['F', 'F', 'F', 'M', 'M'];
      const cf = G.comfort(Object.assign(tk, { crowd: tk.crowd || 0 }), st.sp);
      sex.forEach(x => {
        const s = mk(S, st.sp, G.genesFor(id), (fine ? 0.56 : 0.35) + gauss() * 0.05, { sex: x, a: range(80, 130), z: x === 'F' ? range(0.9, 0.98) : range(0.87, 0.92), h: 60 + 28 * cf.c, s: 0.55, m: range(5, 22), sad: rnd() * 0.5 });
        tk.shrimp.push(s); seen(S, s, 'mua');
      });
      if (!tk.pest && rnd() < 0.02) tk.pest = 0.08;
      G.derive(S, tk); questCheck(S);
      return yes('Đã thả ' + pack + ' con ' + st.name + ' vào ' + tk.name + '.');
    },
    sell(S, tk, ids) {
      let sum = 0, n = 0;
      ids.forEach(id => {
        const i = tk.shrimp.findIndex(s => s.id === id); if (i < 0 || tk.shrimp[i].lock) return;
        if (tk.shrimp[i].e && tk.shrimp[i].e.p >= 1) return; sum += sellOne(S, tk, tk.shrimp[i]); n++; tk.shrimp.splice(i, 1);
      });
      if (!n) return no('Không có con nào bán được.');
      led(S, 'soldN', n); led(S, 'soldK', sum); G.derive(S, tk); questCheck(S);
      return Object.assign(yes('Bán ' + n + ' con, thu ' + G.money(sum) + '.'), { sum, n });
    },
    order(S, id) {
      const o = S.orders.find(x => x.id === id); if (!o) return no('Đơn đã hết hạn.');
      const fit = G.orderFit(S, o); if (fit.length < o.n) return no('Còn thiếu ' + (o.n - fit.length) + ' con đủ điều kiện.');
      fit.slice(0, o.n).forEach(([tk, s]) => { tk.shrimp.splice(tk.shrimp.indexOf(s), 1); });
      earn(S, o.k); S.rep += o.rep; S.stats.orders++; S.stats.sold += o.n; led(S, 'soldN', o.n); led(S, 'soldK', o.k);
      S.orders = S.orders.filter(x => x !== o); S.tanks.forEach(t => G.derive(S, t));
      log(S, 'coin', 'Giao ' + o.n + ' con ' + G.STRAIN[o.st].name + ' cho ' + o.who + ', nhận ' + G.money(o.k) + '.'); questCheck(S);
      return yes('Khách trả ' + G.money(o.k) + ', uy tín +' + o.rep + '.');
    },
    move(S, from, ids, to) {
      if (from === to) return no('');
      const room = Math.floor(G.size(to).cap * 1.5 - to.shrimp.length);
      if (room < ids.length) return no(to.name + ' chỉ còn chỗ cho ' + Math.max(0, room) + ' con.');
      const dif = clamp((Math.abs(from.w.T - to.w.T) - 1.5) / 6 + (Math.abs(from.w.tds - to.w.tds) - 40) / 260, 0, 0.7);
      ids.forEach(id => { const i = from.shrimp.findIndex(s => s.id === id); if (i < 0) return; const s = from.shrimp[i]; from.shrimp.splice(i, 1); s.h = Math.max(8, s.h - dif * 40); s.shock = dif; to.shrimp.push(s); });
      G.derive(S, from); G.derive(S, to);
      return yes('Đã chuyển ' + ids.length + ' con sang ' + to.name + (dif > 0.2 ? '. Nước hai bể khác nhau nhiều nên tép hơi sốc.' : '.'));
    },
    grow(S, tk) {
      const n = tk.size + 1, z = G.SIZES[n]; if (!z) return no('Đây là bể lớn nhất.');
      if (!spend(S, z.cost)) return no('Còn thiếu ' + G.money(z.cost - S.money) + '.');
      const r = G.SIZES[tk.size].L / z.L, w = tk.w;
      tk.size = n; ['tan', 'no2', 'no3'].forEach(k => { w[k] *= r; }); w.lv = 1; w.waste *= 0.8;
      w.gh = lerp(IDEAL[tk.sp].gh, w.gh, r); w.kh = lerp(IDEAL[tk.sp].kh, w.kh, r);
      G.derive(S, tk); questCheck(S);
      return yes(tk.name + ' giờ là bể ' + z.L + ' lít, nuôi thoải mái ' + z.cap + ' con.');
    },
    newTank(S, sp) {
      const n = S.tanks.length; if (n >= 4) return no('Phòng chỉ đủ chỗ cho 4 bể.');
      if (G.level(S) < G.TANK_LV[n]) return no('Cần uy tín cấp ' + G.TANK_LV[n] + '.');
      if (!spend(S, G.NEW_TANK[n])) return no('Còn thiếu ' + G.money(G.NEW_TANK[n] - S.money) + '.');
      const tk = G.newTank(S, 'Bể số ' + (n + 1), G.SPECIES[sp].base, sp, false);
      tk.w.T = S.room; tk.w.lv = 1; tk.size = Math.min(1, G.SIZES.length - 1);
      S.tanks.push(tk); S.cur = n; G.derive(S, tk); questCheck(S);
      log(S, 'star', tk.name + ' đã dựng xong. Bể mới cần 10–15 ngày cho vi sinh lên rồi hãy thả nhiều tép.', tk);
      return yes('Đã dựng ' + tk.name + '.');
    },
    contest(S, tk, id) {
      if (!S.contest.open) return no('Hội thi chưa mở.');
      const s = tk.shrimp.find(x => x.id === id); if (!s) return no('');
      const lv = G.level(S), sc = G.showScore(s) + range(-3, 3);
      const riv = []; const names = G.BUYERS.slice().sort(() => rnd() - 0.5);
      for (let i = 0; i < 6; i++) riv.push({ n: names[i], s: clamp(30 + 5.2 * lv + gauss() * 9, 12, 99) });
      riv.push({ n: 'Bạn', s: sc, me: 1 }); riv.sort((a, b) => b.s - a.s);
      const rank = riv.findIndex(r => r.me) + 1, base = 90 * Math.pow(lv, 2.2);
      const prize = rank === 1 ? base : rank === 2 ? base * 0.5 : rank === 3 ? base * 0.25 : 0;
      S.contest.open = 0; S.contest.res = { rank, prize, riv: riv.map(r => [r.n, Math.round(r.s * 10) / 10, r.me || 0]) };
      if (rank === 1) S.stats.gold = (S.stats.gold || 0) + 1;
      if (rank <= 3) { s.md = Math.min(s.md || 9, rank); s.lock = 1; earn(S, prize); S.rep += 60 / rank; }
      log(S, rank <= 3 ? 'star' : 'info', 'Hội thi: ' + G.nameOf(s) + ' đứng hạng ' + rank + (prize ? ', thưởng ' + G.money(prize) + '.' : '.')); questCheck(S);
      return Object.assign(yes('Hạng ' + rank + (prize ? ', thưởng ' + G.money(prize) : '') + '.'), { rank });
    },
    claim(S, id) {
      const q = G.QUESTS.find(x => x.id === id); if (!q || S.quests[id] !== 1) return no('Chưa xong nhiệm vụ này.');
      S.quests[id] = 2; S.money += q.k; S.rep += q.r;
      return yes('Nhận ' + G.money(q.k) + ' và ' + q.r + ' uy tín.');
    },
    daily(S, today) {
      if (S.daily.d === today) return no('Hôm nay bạn đã nhận rồi, mai quay lại nhé.');
      const y = new Date(today + 'T12:00:00'); y.setDate(y.getDate() - 1);
      const p = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
      S.daily.n = S.daily.d === p ? (S.daily.n % 7) + 1 : 1; S.daily.d = today;
      const k = Math.round(G.DAILY[S.daily.n - 1] * Math.pow(G.level(S), 1.3)); S.money += k; S.rep += 3;
      return yes('Điểm danh ngày ' + S.daily.n + ': nhận ' + G.money(k) + '.');
    }
  };
  G.showScore = s => 58 * s.q + 9 * Math.log10(G.STRAIN[s.st].price) + 0.07 * s.h + (s.z >= 0.85 ? 3 : -10);

  /* ---------- cố vấn: việc nên làm ngay ---------- */
  G.advise = (S, tk) => {
    const w = tk.w, P = G.SPECIES[tk.sp], out = [], L = G.size(tk).L, n = tk.shrimp.length;
    const add = (sev, t, a, lb) => out.push({ sev, t, a, lb });
    if (S.ev.out > S.t && !S.own.ups) add(2, 'Đang mất điện, oxy giảm dần. Đừng cho ăn lúc này.');
    if (w.T > P.T[2] + 0.6) {
      const c = G.eq(tk, 'cooler'), low = S.room - c.dn;
      add(w.T > P.T[3] - 1.5 ? 3 : 2, 'Nước ' + w.T.toFixed(1).replace('.', ',') + '°C là nóng với ' + P.name.toLowerCase() + '.' + (tk.set.T < w.T - 0.5 && low > P.T[2] ? ' ' + c.n + ' đã chạy hết sức.' : ''), low > P.T[2] ? 'shop:gear' : 'care:temp', low > P.T[2] ? 'Nâng làm mát' : 'Chỉnh nhiệt độ');
    } else if (w.T < P.T[1] - 0.6) add(w.T < P.T[0] + 1.5 ? 3 : 2, 'Nước ' + w.T.toFixed(1).replace('.', ',') + '°C là lạnh, tép chậm lớn và lười đẻ.', 'care:temp', 'Chỉnh nhiệt độ');
    if (G.tox(w) > 0.2) add(G.tox(w) > 0.5 ? 3 : 2, 'NH3 ' + (w.tan * 1.2).toFixed(2).replace('.', ',') + ' mg/L gây ngộ độc. Ngừng cho ăn, thay 20–30% nước.', 'care:water', 'Thay nước');
    else if (w.no2 > 0.3) add(2, 'NO2 đang cao vì vi sinh chưa kịp xử lý.', 'care:water', 'Thay nước');
    if (w.no3 > P.no3 * 1.15) add(w.no3 > P.no3max * 0.8 ? 3 : 1, 'NO3 ' + Math.round(w.no3) + ' mg/L. Thay 20–30% nước hoặc thêm cây hút NO3.', 'care:water', 'Thay nước');
    if (w.o2 < 5) add(w.o2 < 3.5 ? 3 : 2, 'Oxy thấp. Tăng sủi khí hoặc giảm bớt tép.', 'care:gear', 'Tăng sủi');
    if (w.gh < P.gh[1] - 0.3) add(1, 'Thiếu khoáng (GH ' + w.gh.toFixed(1).replace('.', ',') + '), tép dễ kẹt vỏ khi lột.', 'care:dose', 'Châm khoáng');
    if (w.gh > P.gh[2] + 0.6) add(1, 'GH cao do nước bay hơi. Châm nước RO hoặc thay nước.', 'care:water', 'Thay nước');
    if (w.pH > P.pH[2] + 0.15 || w.pH < P.pH[1] - 0.15) add(1, 'pH ' + w.pH.toFixed(1).replace('.', ',') + ' chưa hợp với ' + P.name.toLowerCase() + '.', 'care:dose', 'Xem cách chỉnh');
    if (w.lv < 0.86) add(w.lv < 0.65 ? 2 : 1, 'Nước đã cạn còn ' + Math.round(w.lv * 100) + '%.', 'do:topup', 'Châm nước');
    if (n) {
      let s = 0; tk.shrimp.forEach(x => { s += x.s; }); s /= n;
      if (s < 0.33 && !tk.food.length) add(s < 0.15 ? 2 : 1, 'Tép đang đói.', 'feed', 'Cho ăn');
      if (tk.crowd > 1.05) add(tk.crowd > 1.4 ? 2 : 1, 'Bể chật: ' + n + ' con trong ' + L + ' lít.', 'shrimp', 'Bán bớt');
      const f = tk.shrimp.some(x => x.sex === 'F' && x.z > 0.8), m = tk.shrimp.some(x => x.sex === 'M' && x.z > 0.8);
      if (n > 1 && (!f || !m) && tk.sp !== 'yama') add(1, 'Bể chỉ có tép ' + (f ? 'cái' : 'đực') + ' trưởng thành nên chưa sinh sản được.', 'shop:shrimp', 'Mua thêm');
    } else add(1, tk.bio.a < 0.4 ? 'Vi sinh đang lên (' + Math.round(tk.bio.a * 100) + '%). Chờ thêm hoặc châm vi sinh rồi thả tép.' : 'Bể đang trống, có thể thả tép.', tk.bio.a < 0.4 ? 'care:dose' : 'shop:shrimp', tk.bio.a < 0.4 ? 'Châm vi sinh' : 'Mua tép');
    if (tk.pest > 0.1) add(2, 'Bể có sán, tép con dễ bị ăn.', 'care:dose', 'Diệt sán');
    if (tk.dead.length) add(1, 'Có ' + tk.dead.length + ' xác tép cần vớt.', 'do:clear', 'Vớt sạch');
    if (tk.alg > 0.45) add(1, 'Rêu hại bám nhiều. Cạo kính và giảm giờ đèn.', 'do:scrape', 'Cạo rêu');
    if (w.waste > L * 0.9) add(1, 'Nền nhiều mùn, dễ sinh sán.', 'do:siphon', 'Hút cặn');
    if (tk.bio.clog > 0.6) add(1, 'Lọc bị bít, dòng chảy yếu.', 'do:rinse', 'Vệ sinh lọc');
    if (tk.base === 'soil' && tk.bio.soil < 0.12) add(1, 'Đất nền đã cạn khả năng đệm pH.', 'care:base', 'Thay nền');
    return out.sort((a, b) => b.sev - a.sev);
  };

  /* ---------- lưu ---------- */
  const r3 = x => Math.round(x * 1000) / 1000;
  /* Mỗi con tép nén thành một mảng ngắn để cả trại vừa trong một bản lưu */
  const SPK = ['bee', 'neo', 'sula', 'yama'];
  const enc = s => {
    const a = [s.id, SPK.indexOf(s.sp), G.LOCI[s.sp].map(l => s.g[l.k]).join(''), r3(s.q), s.sex === 'F' ? 1 : 0, r3(s.a), r3(s.z), Math.round(s.h * 10) / 10, r3(s.s), r3(s.m), r3(s.sad), r3(s.seed), s.gen, s.ma, s.pa, Math.round(s.life), s.lock ? 1 : 0, s.c ? 1 : 0,
      s.br || 0, r3(s.rut), s.moult ? r3(s.moult) : 0, s.shock ? r3(s.shock) : 0, s.nm || 0, s.md || 0, s.z1 ? Math.round(s.z1 * 1e5) / 1e5 : 0, s.mate ? [r3(s.mate.t), s.mate.by] : 0,
      s.e ? [r3(s.e.p), s.e.n, s.e.n0, G.LOCI[s.sp].map(l => s.e.g[l.k]).join(''), r3(s.e.q), s.e.pa, s.e.gen || 0, s.e.br || 0, s.e.got || 0, s.e.acc ? r3(s.e.acc) : 0] : 0];
    while (a.length > 18 && !a[a.length - 1]) a.pop();
    return a;
  };
  const genes = (sp, str) => { const g = {}; G.LOCI[sp].forEach((l, i) => { g[l.k] = str.substr(i * 2, 2); }); return g; };
  const dec = a => {
    const sp = SPK[a[1]], v = i => a[i] || 0, e = a[26];
    const s = { id: a[0], sp, g: genes(sp, a[2]), q: a[3], sex: a[4] ? 'F' : 'M', a: a[5], z: a[6], h: a[7], s: a[8], m: a[9], sad: a[10], seed: a[11], gen: a[12], ma: a[13], pa: a[14], life: a[15], lock: a[16], c: a[17], br: v(18), rut: v(19), moult: v(20) || undefined, shock: v(21), z1: v(24),
      mate: a[25] ? { t: a[25][0], by: a[25][1] } : undefined, e: e ? { p: e[0], n: e[1], n0: e[2], g: genes(sp, e[3]), q: e[4], pa: e[5], gen: e[6], br: e[7], got: e[8], acc: e[9] } : null };
    if (a[22]) s.nm = String(a[22]).slice(0, 24);
    if (a[23]) s.md = a[23];
    s.st = G.pheno(sp, s.g);
    return s;
  };
  const SKIP = { quiet: 1, d2: 1, cf: 1, duty: 1, d: 0 };
  G.pack = S => JSON.stringify(Object.assign({}, S, { quiet: undefined, tanks: S.tanks.map(t => Object.assign({}, t, { shrimp: t.shrimp.map(enc), cf: undefined, duty: undefined, d: undefined })) }), (k, v) => (typeof v === 'number' && k !== 'wall' ? r3(v) : SKIP[k] ? undefined : v));
  G.unpack = str => {
    const S = typeof str === 'string' ? JSON.parse(str) : str;
    if (!S || !Array.isArray(S.tanks) || !S.tanks.length) throw new Error('save');
    const ev = G.onEvent; G.onEvent = null; const b = G.newGame(S.wall); G.onEvent = ev;
    for (const k in b) if (S[k] === undefined) S[k] = b[k];
    S.stats = Object.assign({}, b.stats, S.stats); S.opt = Object.assign({}, b.opt, S.opt);
    S.cur = clamp(S.cur | 0, 0, S.tanks.length - 1);
    S.tanks.forEach(t => {
      const z = G.newTank({ nid: 0 }, t.name, t.base || 'soil', t.sp || 'bee', true);
      for (const k in z) if (t[k] === undefined) t[k] = z[k];
      ['eq', 'set', 'w', 'bio'].forEach(k => { t[k] = Object.assign({}, z[k], t[k]); });
      t.shrimp = t.shrimp.map(x => (Array.isArray(x) ? dec(x) : x)); t.decor = t.decor.filter(o => G.DECOR[o.k]); t.food = t.food.filter(o => G.FOODS[o.k]);
      G.derive(S, t);
    });
    return S;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = G;
})(typeof window !== 'undefined' ? window : globalThis);
