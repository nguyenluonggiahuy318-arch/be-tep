/* Dựng nền sỏi, cây, lũa, đá, thức ăn và thiết bị bằng mã. Đơn vị: cm. */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {});
  const W = (G.W = {});
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = s => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  W.rng = rng;

  /* ---------- nhiễu ---------- */
  const PERM = new Uint8Array(512);
  (() => { const r = rng(91); const p = []; for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; })();
  const hv = (x, y, z) => PERM[(PERM[(PERM[x & 255] + y) & 255] + z) & 255] / 255;
  const vn = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(hv(X, Y, Z), hv(X + 1, Y, Z), u), l(hv(X, Y + 1, Z), hv(X + 1, Y + 1, Z), u), v), l(l(hv(X, Y, Z + 1), hv(X + 1, Y, Z + 1), u), l(hv(X, Y + 1, Z + 1), hv(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
  };
  W.vn = vn;

  /* Kết cấu nhiễu lặp liền mạch: RG độ dốc, B mây, A hạt mịn */
  W.noiseTexture = THREE => {
    const N = 256, h = new Float32Array(N * N), f = new Float32Array(N * N), r = rng(5);
    const oct = (out, per, amp) => {
      const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r() * 2 - 1;
      const k = per / N;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x * k, fy = y * k, X = Math.floor(fx), Y = Math.floor(fy); let u = fx - X, v = fy - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const a = g[(Y % per) * per + (X % per)], b = g[(Y % per) * per + ((X + 1) % per)], c = g[((Y + 1) % per) * per + (X % per)], d = g[((Y + 1) % per) * per + ((X + 1) % per)];
        out[y * N + x] += amp * (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v);
      }
    };
    oct(h, 6, 0.5); oct(h, 13, 0.32); oct(h, 28, 0.22); oct(h, 60, 0.14);
    oct(f, 64, 0.55); oct(f, 128, 0.5);
    const d = new Uint8Array(N * N * 4), c8 = v => clamp(Math.round(v), 0, 255);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, gx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], gy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      d[i * 4] = c8(128 + gx * 420); d[i * 4 + 1] = c8(128 + gy * 420); d[i * 4 + 2] = c8(128 + h[i] * 150); d[i * 4 + 3] = c8(128 + f[i] * 150);
    }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };

  /* ---------- công cụ dựng lưới ---------- */
  function Mesh3() { this.p = []; this.n = []; this.c = []; this.s = []; this.i = []; }
  W.Mesh3 = Mesh3;
  /* s = [độ đung đưa, pha, u, v] */
  Mesh3.prototype.v = function (p, n, c, s) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.s.push(s ? s[0] : 0, s ? s[1] : 0, s ? s[2] || 0 : 0, s ? s[3] || 0 : 0); return this.p.length / 3 - 1; };
  Mesh3.prototype.t = function (a, b, c) { this.i.push(a, b, c); };
  Mesh3.prototype.build = function (THREE, autoNormal) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(this.s, 4));
    g.setIndex(this.i);
    if (autoNormal) g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const lin = hex => { const n = parseInt(hex.slice(1), 16), f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
  W.lin = lin;
  const cm = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const ck = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const spline = (P, t) => {
    const f = clamp(t, 0, 0.99999) * (P.length - 1), k = Math.floor(f), u = f - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)];
    return [0, 1, 2].map(i => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u * u * u));
  };
  Mesh3.prototype.tube = function (P, rad, o) {
    const n = o.n || 12, m = o.m || 8, base = this.p.length / 3;
    let pa = null;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = spline(P, t), d = nrm(sub(spline(P, Math.min(1, t + 0.02)), spline(P, Math.max(0, t - 0.02))));
      let a = pa ? nrm(sub(pa, ck(d, pa[0] * d[0] + pa[1] * d[1] + pa[2] * d[2]))) : nrm(crs(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); pa = a; const b = crs(d, a);
      for (let j = 0; j <= m; j++) {
        const q = (j / m) * TAU, nn = [a[0] * Math.cos(q) + b[0] * Math.sin(q), a[1] * Math.cos(q) + b[1] * Math.sin(q), a[2] * Math.cos(q) + b[2] * Math.sin(q)];
        const r = rad(t, q, p, nn); this.v(add(p, nn, r), nn, o.c(t, q, p, nn), [o.sway ? o.sway(t) : 0, o.ph || 0, t * (o.ul || 1), j / m]);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; this.t(a, a + 1, b); this.t(a + 1, b + 1, b); }
    if (o.cap) for (const e of [0, 1]) { const p = spline(P, e), d = nrm(sub(spline(P, Math.min(1, e + 0.02)), spline(P, Math.max(0, e - 0.02)))), k = this.v(add(p, d, (e ? 1 : -1) * rad(e, 0, p, d) * 0.4), ck(d, e ? 1 : -1), o.c(e, 0, p, d), [0, 0, 0, 0]), r0 = base + (e ? n - 1 : 0) * (m + 1); for (let j = 0; j < m; j++) e ? this.t(k, r0 + j, r0 + j + 1) : this.t(k, r0 + j + 1, r0 + j); }
  };
  /* phiến lá: sống lá P, bề rộng w(t), độ gợn */
  Mesh3.prototype.leaf = function (P, w, o) {
    const n = o.n || 10, m = o.m || 5, base = this.p.length / 3, up0 = o.up || [0, 1, 0];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = spline(P, t), d = nrm(sub(spline(P, Math.min(1, t + 0.03)), spline(P, Math.max(0, t - 0.03))));
      let side = nrm(crs(d, up0)); if (!isFinite(side[0])) side = [1, 0, 0]; const up = nrm(crs(side, d)), ww = w(t);
      for (let j = 0; j < m; j++) {
        const s = (j / (m - 1)) * 2 - 1, lift = (o.fold || 0) * Math.abs(s) * ww + (o.wave ? Math.sin(t * o.wave[0] + s * 1.3 + (o.ph || 0)) * o.wave[1] * Math.abs(s) : 0);
        const q = add(add(p, side, s * ww), up, lift), nn = nrm(add(up, side, -s * (0.35 + (o.fold || 0) * 0.8)));
        this.v(q, nn, o.c(t, s), [o.sway ? o.sway(t) : 0, o.ph || 0, t, s]);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = base + i * m + j, b = a + m; this.t(a, a + 1, b); this.t(a + 1, b + 1, b); }
  };
  const blob = (THREE, detail, def) => { /* cầu biến dạng, gộp đỉnh */
    const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, map = {}, p = [], idx = [];
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.round(x * 5e3) + ',' + Math.round(y * 5e3) + ',' + Math.round(z * 5e3); if (map[k] === undefined) { map[k] = p.length / 3; const q = def([x, y, z]); p.push(q[0], q[1], q[2]); } idx.push(map[k]); }
    return { p, idx };
  };
  Mesh3.prototype.blob = function (THREE, detail, def, col, o) {
    const b = blob(THREE, detail, def), base = this.p.length / 3, n = b.p.length / 3, N = new Float32Array(n * 3);
    for (let i = 0; i < b.idx.length; i += 3) { const a = b.idx[i] * 3, c = b.idx[i + 1] * 3, d = b.idx[i + 2] * 3, q = crs([b.p[c] - b.p[a], b.p[c + 1] - b.p[a + 1], b.p[c + 2] - b.p[a + 2]], [b.p[d] - b.p[a], b.p[d + 1] - b.p[a + 1], b.p[d + 2] - b.p[a + 2]]); for (const v of [a, c, d]) { N[v] += q[0]; N[v + 1] += q[1]; N[v + 2] += q[2]; } }
    for (let i = 0; i < n; i++) { const p = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]], nn = nrm([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]); this.v(p, nn, col(p, nn), o ? o(p, nn) : [0, 0, p[0] * 0.2, p[2] * 0.2 + p[1] * 0.2]); }
    b.idx.forEach(i => this.i.push(base + i));
  };

  /* ---------- nền ---------- */
  W.ground = tk => {
    const d = G.size(tk).d, k = Math.sqrt(d[0] / 36), B = 2.1 * k, S = 2.6 * k, o = tk.id * 3.7;
    return {
      w: d[0], d: d[1], h: d[2], k, base: B,
      at: (x, z) => {
        const t = smooth(0.5, -0.5, z / d[1]), e = 1 - Math.pow(Math.abs(x / d[0]) * 2, 2);
        return B + S * t * t * (1 - 0.22 * e) + 0.42 * k * vn(x * 0.13 + o, 3.1, z * 0.13) * (0.4 + t) + 0.16 * k * vn(x * 0.4, 9 + o, z * 0.4);
      }
    };
  };
  const PAL = {
    soil: { a: ['#4a3b30', '#3a2e27', '#594838', '#2e2520', '#66523f', '#42342a'], b: ['#7a2a1d', '#8f877c', '#7d5a34', '#662d22'], pb: 0.09, r: 0.84, rough: 0.52, deep: '#17110d' },
    gravel: { a: ['#8f8271', '#a59782', '#75695b', '#b8ab95', '#66605a', '#9a8a70'], b: ['#d5cab6', '#a35f42', '#5a5f66', '#e2dccd'], pb: 0.2, r: 0.95, rough: 0.42, deep: '#1c1814' },
    coral: { a: ['#e4dbc9', '#efe8da', '#d3c7b1', '#f5f0e6', '#ddd2bd'], b: ['#e3b9a4', '#c9b594', '#f8f4ee'], pb: 0.14, r: 0.8, rough: 0.78, deep: '#4b4234' }
  };
  W.PAL = PAL;
  W.pebbleGeo = (THREE, seed, base, det) => {
    const r = rng(seed * 77 + 5), cuts = [];
    const round = base === 'soil' ? 0.55 : base === 'coral' ? 0.2 : 0.75;
    for (let i = 0; i < 7; i++) { const a = r() * TAU, y = r() * 2 - 1, q = Math.sqrt(1 - y * y); cuts.push([q * Math.cos(a), y, q * Math.sin(a), 0.72 + r() * 0.2]); }
    const b = blob(THREE, det ?? 2, n => {
      let R = 1 + 0.16 * vn(n[0] * 1.4 + seed * 9, n[1] * 1.4, n[2] * 1.4) + 0.06 * vn(n[0] * 3.3, n[1] * 3.3 + seed * 5, n[2] * 3.3);
      cuts.forEach(c => { const d = n[0] * c[0] + n[1] * c[1] + n[2] * c[2]; if (d * R > c[3]) R = mix(c[3] / d, R, round); });
      if (base === 'coral') R *= 1 + 0.18 * vn(n[0] * 2.6, n[1] * 2.6 + seed * 3, n[2] * 2.6);
      return [n[0] * R, n[1] * R, n[2] * R];
    });
    /* bỏ phần đáy, không bao giờ thấy */
    const idx = [];
    for (let i = 0; i < b.idx.length; i += 3) { const q = [b.idx[i], b.idx[i + 1], b.idx[i + 2]]; if (Math.max(...q.map(v => b.p[v * 3 + 1])) > -0.42) idx.push(...q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setIndex(b.idx); g.computeVertexNormals(); g.setIndex(idx);
    return g;
  };
  /* Rải sỏi: trả về danh sách [x,y,z,rx,ry,rz,ngang,cao,màu] cho từng biến thể */
  W.scatter = (gr, base, variants) => {
    const r = rng(17), P = PAL[base], R = 0.56 * P.r * Math.pow(gr.k, 0.9), sp = R * 1.52, out = Array.from({ length: variants }, () => []);
    const A = P.a.map(lin), B = P.b.map(lin);
    const put = (x, y, z, s) => {
      const special = r() < P.pb, big = r() < 0.09 ? 1.35 : 1, q = R * (0.72 + r() * 0.62) * big * (s || 1);
      const lim = q * 0.94; x = clamp(x, -gr.w / 2 + lim, gr.w / 2 - lim); z = clamp(z, -gr.d / 2 + lim, gr.d / 2 - lim);
      const c = ck((special ? B : A)[Math.floor(r() * (special ? B : A).length)], 0.8 + r() * 0.42);
      out[Math.floor(r() * variants)].push([x, y - q * 0.42, z, (r() - 0.5) * 0.9, r() * TAU, (r() - 0.5) * 0.9, q * (0.92 + r() * 0.3), q * (0.62 + r() * 0.26), q * (0.86 + r() * 0.24), c]);
    };
    let row = 0;
    for (let z = -gr.d / 2; z <= gr.d / 2 + sp; z += sp * 0.866, row++) for (let x = -gr.w / 2 + (row % 2) * sp * 0.5; x <= gr.w / 2 + sp * 0.5; x += sp) {
      const X = x + (r() - 0.5) * sp * 0.72, Z = z + (r() - 0.5) * sp * 0.72;
      put(X, gr.at(clamp(X, -gr.w / 2, gr.w / 2), clamp(Z, -gr.d / 2, gr.d / 2)) + (r() - 0.35) * R * 0.7, Z);
      if (r() < 0.55) put(X + sp * 0.5, gr.at(clamp(X + sp * 0.5, -gr.w / 2, gr.w / 2), clamp(Z + sp * 0.4, -gr.d / 2, gr.d / 2)) - R * 0.45, Z + sp * 0.4, 1.1);
    }
    /* mặt kính trước và hai bên nhìn thấy lớp nền */
    const side = (n, f) => { for (let i = 0; i <= n; i++) for (let y = 0.35 * R; ; y += R * 1.05) { const [x, z] = f((i + (r() - 0.5) * 0.7) / n); const top = gr.at(x, z); if (y > top - R * 0.3) break; put(x, y + R * 0.4 + (r() - 0.5) * R * 0.4, z, 0.95); } };
    side(Math.round(gr.w / sp), t => [(clamp(t, 0, 1) - 0.5) * gr.w, gr.d / 2]);
    side(Math.round(gr.d / sp), t => [-gr.w / 2, (clamp(t, 0, 1) - 0.5) * gr.d]);
    side(Math.round(gr.d / sp), t => [gr.w / 2, (clamp(t, 0, 1) - 0.5) * gr.d]);
    return out;
  };
  W.deepGeo = (THREE, gr) => {
    const nx = 40, nz = 28, m = new Mesh3();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx - 0.5) * gr.w * 0.995, z = (j / nz - 0.5) * gr.d * 0.995; m.v([x, gr.at(x, z) - 0.42 * gr.k, z], [0, 1, 0], [1, 1, 1]); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); }
    const wall = (f, n, flip) => { const b0 = m.p.length / 3; for (let i = 0; i <= n; i++) { const [x, z] = f(i / n); m.v([x, gr.at(x, z) - 0.42 * gr.k, z], [0, 0, 1], [1, 1, 1]); m.v([x, 0, z], [0, 0, 1], [1, 1, 1]); } for (let i = 0; i < n; i++) { const a = b0 + i * 2; flip ? (m.t(a, a + 2, a + 1), m.t(a + 1, a + 2, a + 3)) : (m.t(a, a + 1, a + 2), m.t(a + 1, a + 3, a + 2)); } };
    const X = gr.w * 0.4975, Z = gr.d * 0.4975;
    wall(t => [(t * 2 - 1) * X, Z], 40); wall(t => [-X, (t * 2 - 1) * Z], 28); wall(t => [X, (t * 2 - 1) * Z], 28, true); wall(t => [(t * 2 - 1) * X, -Z], 40, true);
    return m.build(THREE, true);
  };

  /* ---------- trang trí và cây: mỗi món một hình, gốc ở mặt nền ---------- */
  const D = {};
  D.moss = (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), R = 3.3, H = 2.5, dk = lin('#142c0e'), md = lin('#38701d'), tp = lin('#8fbd3f');
    m.blob(THREE, 3, n => { const k = 0.8 + 0.22 * vn(n[0] * 1.8 + seed, n[1] * 1.8, n[2] * 1.8); return [n[0] * R * 0.84 * k, Math.max(-0.3, n[1] * H * 0.8 * k), n[2] * R * 0.84 * k]; }, (p, n) => ck(dk, 0.7 + 0.5 * n[1]), () => [0.1, 0, 0, 0]);
    for (let i = 0; i < 430; i++) {
      const a = r() * TAU, y = Math.pow(r(), 0.72), q = Math.sqrt(Math.max(0, 1 - y * y)), k = 0.8 + 0.22 * vn(q * Math.cos(a) * 1.8 + seed, y * 1.8, q * Math.sin(a) * 1.8);
      const o = [q * Math.cos(a) * R * 0.8 * k, y * H * 0.78 * k, q * Math.sin(a) * R * 0.8 * k], out = nrm([q * Math.cos(a), y * 0.9 + 0.1, q * Math.sin(a)]);
      const ta = r() * TAU, tan = nrm(crs(out, [Math.cos(ta), Math.sin(ta) * 0.4, Math.sin(ta)])), L = 0.8 + r() * 1.15, ph = r() * TAU, br = 0.65 + r() * 0.6;
      const P = [o, add(add(o, out, L * 0.4), tan, L * 0.22), add(add(add(o, out, L * 0.62), tan, L * 0.62), [0, -1, 0], L * 0.08), add(add(add(o, out, L * 0.66), tan, L * 1.0), [0, -1, 0], L * 0.3)];
      { const w = 0.022, k = m.p.length / 3; for (let j = 0; j <= 5; j++) { const p = spline(P, j / 5), c = ck(cm(dk, md, j / 5), br * 0.9), sw = [0.35 + (j / 5) * 0.6, ph, 0, 0], s0 = nrm(crs(nrm(sub(P[3], P[0])), out)); m.v(add(p, s0, w), out, c, sw); m.v(add(p, s0, -w), out, c, sw); } for (let j = 0; j < 5; j++) { const a0 = k + j * 2; m.t(a0, a0 + 1, a0 + 2); m.t(a0 + 1, a0 + 3, a0 + 2); } }
      const nL = 12;
      for (let j = 0; j < nL; j++) {
        const t = (j + 0.4) / nL, p = spline(P, t), d = nrm(sub(spline(P, Math.min(1, t + 0.05)), spline(P, Math.max(0, t - 0.05)))), s0 = nrm(crs(d, out)), ln = 0.25 * (1 - t * 0.5) * (0.75 + r() * 0.5), c = ck(cm(cm(dk, md, clamp(t * 1.8, 0, 1)), tp, smooth(0.4, 1, t) * 0.85), br), sw = [0.35 + t * 0.6, ph, 0, 0];
        for (const e of [1, -1]) { const ax = nrm(add(ck(s0, e), d, 0.85 + (r() - 0.5) * 0.5)), wd = nrm(crs(out, ax)), hw = ln * 0.24, lf = (r() - 0.3) * 0.35, md0 = add(add(p, ax, ln * 0.46), out, ln * (0.1 + lf * 0.4)), tip = add(add(p, ax, ln * 1.18), out, ln * lf), a0 = m.v(p, out, ck(c, 0.7), sw), b0 = m.v(add(md0, wd, hw), nrm(add(out, wd, 0.55)), ck(c, 0.98), sw), b1 = m.v(add(md0, wd, -hw), nrm(add(out, wd, -0.55)), ck(c, 1.06), sw), c1 = m.v(tip, nrm(add(out, ax, 0.3)), ck(c, 1.25), sw); m.t(a0, b0, c1); m.t(a0, c1, b1); }
      }
    }
    return { geo: m.build(THREE), mat: 'leaf', bump: [R * 0.95, H * 0.95], perch: 1 };
  };
  D.hornwort = (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), dk = lin('#1b451a'), lt = lin('#74b03c');
    for (let s = 0; s < 9; s++) {
      const a = r() * TAU, q = 0.3 + r() * 1.7, H = 9 + r() * 7, lean = 1 + r() * 1.6, la = r() * TAU, ph = r() * TAU;
      const P = [[Math.cos(a) * q, 0, Math.sin(a) * q], [Math.cos(a) * q + Math.cos(la) * lean * 0.3, H * 0.4, Math.sin(a) * q + Math.sin(la) * lean * 0.3], [Math.cos(a) * q + Math.cos(la) * lean, H * 0.8, Math.sin(a) * q + Math.sin(la) * lean], [Math.cos(a) * q + Math.cos(la) * lean * 1.7, H, Math.sin(a) * q + Math.sin(la) * lean * 1.7]];
      m.tube(P, t => 0.075 * (1 - t * 0.5), { n: 8, m: 4, c: () => ck(dk, 1.2), sway: t => t * 1.6, ph });
      const nW = Math.round(H / 0.42);
      for (let i = 1; i <= nW; i++) {
        const t = i / nW, p = spline(P, t), ln = (1.35 - 0.95 * Math.pow(t, 2.2)) * (0.85 + r() * 0.25), n = 11, o = r() * TAU, up = 0.35 + t * 0.9;
        for (let j = 0; j < n; j++) {
          const b = o + (j / n) * TAU, dir = [Math.cos(b), 0, Math.sin(b)], sd = [-Math.sin(b), 0, Math.cos(b)], c = ck(cm(dk, lt, 0.25 + 0.75 * Math.pow(t, 1.4)), 0.8 + r() * 0.4), sw = [t * 1.6, ph, 0, 0], nn = nrm([dir[0], 0.9, dir[2]]);
          const p1 = add(add(p, dir, ln * 0.55), [0, 1, 0], ln * 0.22 * up), p2 = add(add(p, dir, ln), [0, 1, 0], ln * 0.62 * up);
          const A = m.v(add(p, sd, 0.045), nn, ck(c, 0.7), sw), B = m.v(add(p, sd, -0.045), nn, ck(c, 0.7), sw), C = m.v(add(p1, sd, 0.05), nn, c, sw), E = m.v(add(p1, sd, -0.05), nn, c, sw), F = m.v(add(p2, sd, 0.12), nn, ck(c, 1.3), sw), K = m.v(add(p2, sd, -0.12), nn, ck(c, 1.3), sw);
          m.t(A, B, C); m.t(B, E, C); m.t(C, E, F); m.t(C, E, K);
        }
      }
    }
    return { geo: m.build(THREE), mat: 'leaf' };
  };
  D.fern = (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), dk = lin('#183f15'), lt = lin('#5d9a32'), br = lin('#3a2a18');
    m.tube([[-1.8, 0.25, 0.2], [-0.5, 0.42, -0.1], [0.8, 0.35, 0.2], [2, 0.3, 0]], () => 0.24, { n: 8, m: 6, c: () => br, cap: 1 });
    for (let i = 0; i < 15; i++) {
      const x = -1.8 + (i / 14) * 3.6, a = r() * TAU, L = 6 + r() * 5.5, out = 0.42 + r() * 0.6, ph = r() * TAU, dx = Math.cos(a), dz = Math.sin(a) * 0.9, w0 = 0.62 + r() * 0.35, tone = 0.75 + r() * 0.5;
      const P = [[x, 0.4, 0], [x + dx * L * 0.16 * out, L * 0.38, dz * L * 0.16 * out], [x + dx * L * 0.5 * out, L * 0.72, dz * L * 0.5 * out], [x + dx * L * out, L * (0.86 - 0.3 * out), dz * L * out]];
      m.leaf(P, t => w0 * Math.pow(Math.sin(Math.PI * clamp(0.06 + 0.92 * t, 0, 1)), 0.62) * (1 - 0.25 * t) + 0.02, { n: 14, m: 5, wave: [16 + r() * 8, 0.14], ph, fold: 0.16, sway: t => t * t * 1.5, up: [-dx * 0.2, 0.3, -dz * 0.2 + 0.05], c: (t, s) => ck(cm(cm(dk, lt, 0.18 + 0.72 * t), br, t > 0.93 ? 0.3 : 0), tone * (Math.abs(s) < 0.1 ? 1.35 : 1)) });
    }
    return { geo: m.build(THREE, true), mat: 'leaf', veins: 1 };
  };
  const broad = (o) => (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), br = lin('#4a3a22');
    m.tube([[-1.5, 0.2, 0.1], [-0.2, 0.32, -0.12], [1.5, 0.24, 0.1]], () => 0.22, { n: 7, m: 6, c: () => br, cap: 1 });
    for (let i = 0; i < o.n; i++) {
      const x = -1.4 + (i / (o.n - 1)) * 2.8, a = i * 2.4 + r() * 0.8, L = o.L * (0.75 + r() * 0.5), ph = r() * TAU, dx = Math.cos(a), dz = Math.sin(a), st = o.st * (0.7 + r() * 0.7), w0 = o.w * L * (0.9 + r() * 0.2), tone = 0.8 + r() * 0.4;
      const b = [x + dx * st * 0.55, st, dz * st * 0.55];
      m.tube([[x, 0.25, 0], [x + dx * st * 0.2, st * 0.6, dz * st * 0.2], b], () => 0.055, { n: 5, m: 4, c: () => ck(o.a, 0.8), sway: t => t * 0.5, ph });
      const P = [b, add(b, [dx, 0.28, dz], L * 0.34), add(b, [dx, 0.16, dz], L * 0.7), add(b, [dx, -0.05, dz], L)];
      m.leaf(P, t => w0 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * 0.985 + 0.012, 0, 1), o.sh)), 0.75), { n: 11, m: 7, wave: o.wave, ph, fold: 0.1, sway: t => 0.5 + t * 0.7, c: (t, s) => ck(cm(o.a, o.b, clamp(0.25 + 0.5 * t + 0.35 * Math.abs(s), 0, 1)), tone * (Math.abs(s) < 0.12 ? 1.4 : 1)) });
    }
    return { geo: m.build(THREE, true), mat: 'leaf', veins: 1, bump: o.bump };
  };
  D.anubias = broad({ n: 11, L: 3.1, st: 1.5, w: 0.33, sh: 0.72, a: lin('#17401a'), b: lin('#58a03a'), wave: [5, 0.06] });
  D.bucep = broad({ n: 17, L: 2.3, st: 1.1, w: 0.19, sh: 0.85, a: lin('#1b3a3c'), b: lin('#6a5a8c'), wave: [13, 0.09] });
  D.marimo = (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), R = 1.9, dk = lin('#12330f'), lt = lin('#5da334');
    m.blob(THREE, 4, n => { const k = R * (0.94 + 0.05 * vn(n[0] * 2 + seed, n[1] * 2, n[2] * 2)); return [n[0] * k, n[1] * k * 0.93 + R * 0.86, n[2] * k]; }, (p, n) => ck(dk, 0.8 + 0.7 * n[1]));
    for (let i = 0; i < 2100; i++) {
      const y = 1 - 1.82 * ((i + 0.5) / 2100), a = i * 2.39996, q = Math.sqrt(1 - y * y), n = [q * Math.cos(a), y, q * Math.sin(a)], k = R * 0.92, o = [n[0] * k, n[1] * k * 0.93 + R * 0.86, n[2] * k], t = nrm(crs(n, [r() - 0.5, r() - 0.5, r() - 0.5])), L = 0.17 + r() * 0.17, c = ck(cm(dk, lt, 0.35 + r() * 0.65), 0.75 + 0.45 * (y * 0.5 + 0.5));
      const u = m.v(add(o, t, 0.05), n, ck(c, 0.6), [0.1, a, 0, 0]), v = m.v(add(o, t, -0.05), n, ck(c, 0.6), [0.1, a, 0, 0]), w = m.v(add(add(o, n, L), t, (r() - 0.5) * 0.15), n, ck(c, 1.25), [0.3, a, 0, 0]);
      m.t(u, v, w); m.t(v, u, w);
    }
    return { geo: m.build(THREE), mat: 'leaf', bump: [R * 0.97, R * 1.8] };
  };
  D.floater = (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), dk = lin('#2f6d22'), lt = lin('#a9d95c'), rt = lin('#6b5a4a');
    for (let k = 0; k < 9; k++) {
      const a0 = k * 2.4, q = 0.7 * Math.sqrt(k) * 1.45, cx = Math.cos(a0) * q, cz = Math.sin(a0) * q, s = 0.75 + r() * 0.45, ph = r() * TAU;
      for (let i = 0; i < 5; i++) {
        const a = a0 + i * 1.257 + r() * 0.3, dx = Math.cos(a), dz = Math.sin(a), L = 0.95 * s;
        m.leaf([[cx, 0.03, cz], [cx + dx * L * 0.4, 0.12, cz + dz * L * 0.4], [cx + dx * L * 0.8, 0.13, cz + dz * L * 0.8], [cx + dx * L, 0.05, cz + dz * L]], t => 0.46 * s * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t + 0.01, 0, 0.995), 0.8)), 0.6), { n: 7, m: 5, fold: -0.05, ph, c: (t, e) => ck(cm(dk, lt, 0.3 + 0.6 * t), Math.abs(e) < 0.1 ? 0.8 : 1), sway: () => 0.12 });
      }
      for (let i = 0; i < 7; i++) { const a = r() * TAU, L = 1.6 + r() * 2.8, dx = Math.cos(a) * 0.25, dz = Math.sin(a) * 0.25; m.tube([[cx + dx * 0.4, 0, cz + dz * 0.4], [cx + dx, -L * 0.5, cz + dz], [cx + dx * 1.6, -L, cz + dz * 1.6]], t => 0.03 * (1 - t * 0.7), { n: 5, m: 3, c: () => rt, sway: t => t * 1.2, ph: r() * 6 }); }
    }
    return { geo: m.build(THREE, true), mat: 'leaf', veins: 1 };
  };
  D.wood = (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), dk = lin('#2a1a10'), md = lin('#6b442a'), lt = lin('#b07f52'), gn = lin('#4d7a26');
    const col = off => (t, q, p, n) => { const g = 0.5 + 0.5 * vn(q * 3.2 + off, t * 5, 2.1) + 0.28 * vn(q * 9, t * 9 + off, 1.2); let c = cm(dk, md, clamp(g, 0, 1)); c = cm(c, lt, smooth(0.62, 1.1, g) * 0.7 * (0.5 + 0.5 * n[1])); return cm(c, gn, smooth(0.25, 0.8, n[1] + 0.5 * vn(p[0] * 0.8, p[1] * 0.8 + off, p[2] * 0.8)) * 0.35); };
    const limb = (P, r0, r1, n, mm) => { const off = r() * 50; m.tube(P, (t, q, p) => { const k = mix(r0, r1, Math.pow(t, 0.8)); return k * (1 + 0.17 * vn(Math.cos(q) * 1.6 + off, t * 6, Math.sin(q) * 1.6) + 0.09 * Math.sin(q * 5 + off + t * 7) + 0.08 * vn(Math.cos(q) * 4, t * 15 + off, Math.sin(q) * 4)); }, { n, m: mm, c: col(off), cap: 1, ul: 3 }); };
    limb([[-5.6, 0.2, 1.2], [-3.4, 1.7, 0.4], [-0.6, 3.0, -0.4], [2.6, 4.9, 0.4], [5.8, 7.6, -0.4], [7.2, 10.6, 0.6]], 1.25, 0.3, 26, 14);
    limb([[-1.2, 2.6, -0.2], [-0.4, 4.6, 1.4], [-1.6, 7.2, 2.6], [-1.0, 9.8, 2.4]], 0.72, 0.16, 16, 10);
    limb([[2.2, 4.4, 0.3], [4.4, 3.6, 2.4], [6.4, 1.7, 3.8], [8.0, 0.1, 4.6]], 0.66, 0.3, 16, 10);
    limb([[-3.6, 1.5, 0.4], [-5.2, 3.2, -1.2], [-6.4, 5.8, -1.0], [-8.0, 7.6, -0.4]], 0.6, 0.13, 15, 9);
    limb([[4.6, 6.4, 0], [6.2, 6.4, -1.6], [8.2, 7.2, -2.2]], 0.36, 0.1, 9, 7);
    limb([[0.4, 3.2, -0.6], [1.0, 1.6, -2.6], [2.4, 0.1, -3.8]], 0.55, 0.36, 10, 9);
    return { geo: m.build(THREE, true), mat: 'bark', perch: 1 };
  };
  D.lava = (THREE, seed) => {
    const m = new Mesh3(), a = lin('#3b211b'), b = lin('#7c4030'), c = lin('#1a100e');
    const def = (cx, cy, cz, sx, sy, sz, o) => n => { let k = 1 + 0.32 * vn(n[0] * 1.2 + o, n[1] * 1.2, n[2] * 1.2) + 0.14 * vn(n[0] * 3 + o, n[1] * 3, n[2] * 3); const pit = vn(n[0] * 5.5, n[1] * 5.5 + o, n[2] * 5.5); k -= smooth(0.15, 0.7, pit) * 0.13; return [cx + n[0] * sx * k, Math.max(-0.4, cy + n[1] * sy * k), cz + n[2] * sz * k]; };
    const col = (p, n) => { const g = vn(p[0] * 1.6 + seed, p[1] * 1.6, p[2] * 1.6), h = vn(p[0] * 4.5, p[1] * 4.5, p[2] * 4.5); return cm(cm(a, b, clamp(0.45 + 0.7 * g + 0.2 * n[1], 0, 1)), c, smooth(0.1, 0.7, h) * 0.75); };
    m.blob(THREE, 9, def(0, 1.9, 0, 3.1, 2.7, 2.4, seed), col); m.blob(THREE, 6, def(2.6, 0.7, 1.2, 1.5, 1.2, 1.4, seed + 9), col); m.blob(THREE, 5, def(-2.5, 0.5, 1.3, 1.1, 0.9, 1.0, seed + 21), col);
    return { geo: m.build(THREE), mat: 'rock' };
  };
  D.tube = THREE => {
    const m = new Mesh3(), a = lin('#a7563a'), b = lin('#d28d68'), ink = lin('#2b130c'), n = 28, L = 5.4, R = 1.75, t = 0.26;
    const ring = (x, rr, inn) => { const k = m.p.length / 3; for (let j = 0; j <= n; j++) { const q = (j / n) * TAU, ny = Math.cos(q), nz = Math.sin(q), g = 0.5 + 0.5 * vn(x * 1.4, ny * 2, nz * 2); m.v([x, R * 0.86 + ny * rr, nz * rr], inn ? [0, -ny, -nz] : [0, ny, nz], inn ? ck(cm(ink, a, 0.4), 0.55 + 0.45 * Math.abs(x) / (L / 2)) : cm(a, b, g)); } return k; };
    const J = (A, B, f) => { for (let j = 0; j < n; j++) f ? (m.t(A + j, A + j + 1, B + j), m.t(A + j + 1, B + j + 1, B + j)) : (m.t(A + j, B + j, A + j + 1), m.t(A + j + 1, B + j, B + j + 1)); };
    const xs = [-L / 2, -L / 2 + 0.1, -1, 1, L / 2 - 0.1, L / 2]; let o = xs.map((x, i) => ring(x, R - (i === 0 || i === 5 ? 0.07 : 0))), i2 = xs.map(x => ring(x, R - t, 1));
    for (let i = 0; i < 5; i++) { J(o[i], o[i + 1], 1); J(i2[i], i2[i + 1]); }
    J(o[0], i2[0]); J(o[5], i2[5], 1);
    return { geo: m.build(THREE, true), mat: 'rock' };
  };
  D.dish = THREE => {
    const m = new Mesh3(), n = 36, c = [0.85, 0.95, 0.97], prof = [[0, 0.16], [1.7, 0.18], [2.2, 0.5], [2.45, 0.86], [2.6, 0.88], [2.56, 0.78], [2.28, 0.32], [1.8, 0.02], [0, 0]];
    prof.forEach(p => { for (let j = 0; j <= n; j++) { const q = (j / n) * TAU; m.v([Math.cos(q) * p[0], p[1], Math.sin(q) * p[0]], [0, 1, 0], c); } });
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; m.t(a, a + 1, b); m.t(a + 1, b + 1, b); }
    return { geo: m.build(THREE, true), mat: 'glass', bump: [2.3, 0.28] };
  };
  /* cây cắt cắm: nhiều thân, lá mọc quanh đốt */
  const stemmy = o => (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed);
    for (let s = 0; s < o.stems; s++) {
      const a = s * 2.4 + r() * 0.6, q = 0.5 * Math.sqrt(s) * o.spread, H = o.H * (0.62 + r() * 0.42) * (1 - 0.05 * s), ph = r() * TAU, la = r() * TAU, ln = 0.5 + r() * 1.1, x = Math.cos(a) * q, z = Math.sin(a) * q * 0.8;
      const P = [[x, -0.3, z], [x + Math.cos(la) * ln * 0.3, H * 0.35, z + Math.sin(la) * ln * 0.3], [x + Math.cos(la) * ln * 0.75, H * 0.7, z + Math.sin(la) * ln * 0.6], [x + Math.cos(la) * ln, H, z + Math.sin(la) * ln]], tone = 0.82 + r() * 0.36;
      m.tube(P, t => 0.1 * (1 - t * 0.45), { n: 9, m: 5, c: t => ck(cm(o.s0, o.s1, t), tone), sway: t => t * 1.3, ph });
      const N = Math.round(H / o.gap);
      for (let i = 1; i <= N; i++) {
        const t = i / N, c0 = spline(P, t), n = i === N ? o.per + 2 : o.per, L = o.L * (0.55 + 0.75 * Math.sin(Math.PI * (0.18 + 0.62 * t))) * (i > N - 2 ? 0.62 : 1), up = o.up + 1.05 * Math.pow(t, 5) + (r() - 0.5) * 0.3;
        for (let j = 0; j < n; j++) {
          const b = i * o.turn + (j / n) * TAU + (r() - 0.5) * 0.4, dx = Math.cos(b), dz = Math.sin(b), l = L * (0.85 + r() * 0.3), c1 = cm(o.a, o.b, clamp(0.08 + 0.85 * Math.pow(t, 1.5) + (r() - 0.5) * 0.25, 0, 1)), dr = o.droop * (1 - t * 0.8);
          const Q = [c0, add(c0, [dx, up, dz], l * 0.33), add(add(c0, [dx, up, dz], l * 0.68), [0, -1, 0], l * dr * 0.35), add(add(c0, [dx, up, dz], l), [0, -1, 0], l * dr)];
          m.leaf(Q, u => o.w * l * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u * 0.985 + 0.012, 0, 1), o.sh)), 0.8), { n: o.ln || 5, m: 3, fold: 0.22, ph, sway: u => t * 1.3 + u * 0.25, c: (u, e) => ck(cm(c1, o.tip || o.b, u * 0.3), tone * (e === 0 ? 1.22 : 0.94 + 0.12 * u)) });
        }
      }
    }
    return { geo: m.build(THREE, true), mat: 'leaf', perch: 1 };
  };
  D.stem = stemmy({ stems: 8, spread: 1.15, H: 13.5, gap: 0.78, per: 3, L: 2.7, w: 0.12, sh: 0.8, up: 0.42, droop: 0.3, turn: 1.1, a: lin('#1c5219'), b: lin('#86bf3a'), s0: lin('#36511f'), s1: lin('#6f9e36') });
  D.ludwigia = stemmy({ stems: 7, spread: 1.3, H: 12, gap: 0.95, per: 3, L: 2.0, w: 0.26, sh: 0.78, up: 0.28, droop: 0.22, turn: 1.05, a: lin('#4a1720'), b: lin('#a82a34'), tip: lin('#cf5a4a'), s0: lin('#3a1a14'), s1: lin('#a83c34') });
  D.bush = stemmy({ stems: 13, spread: 1.0, H: 5.6, gap: 0.62, per: 2, L: 1.75, w: 0.27, sh: 0.75, up: 0.35, droop: 0.18, turn: 1.6, a: lin('#17501d'), b: lin('#5fb53a'), s0: lin('#2c3a18'), s1: lin('#4f8a2c') });
  D.val = (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), a = lin('#1b4718'), b = lin('#6ea636');
    for (let i = 0; i < 46; i++) {
      const q = Math.sqrt(r()) * 1.7, t0 = r() * TAU, x = Math.cos(t0) * q, z = Math.sin(t0) * q * 0.7, H = 8 + r() * 9, la = t0 + (r() - 0.5) * 1.4, ln = H * (0.08 + r() * 0.26), ph = r() * 1.6, tone = 0.7 + r() * 0.55, w = 0.13 + r() * 0.07;
      const P = [[x, -0.2, z], [x + Math.cos(la) * ln * 0.15, H * 0.4, z + Math.sin(la) * ln * 0.15], [x + Math.cos(la) * ln * 0.5, H * 0.78, z + Math.sin(la) * ln * 0.5], [x + Math.cos(la) * ln * 1.1, H * (1 - 0.35 * r() * ln / H * 3), z + Math.sin(la) * ln * 1.1]];
      m.leaf(P, t => w * Math.pow(1 - Math.pow(t, 5), 0.6), { n: 10, m: 3, fold: 0.3, ph, sway: t => t * t * 2.3, up: [Math.cos(la + 1.57), 0.1, Math.sin(la + 1.57)], c: (t, s) => ck(cm(a, b, 0.15 + 0.8 * t), tone * (s === 0 ? 1.15 : 0.95)) });
    }
    return { geo: m.build(THREE, true), mat: 'leaf' };
  };
  /* trân châu trải nền */
  D.carpet = (THREE, seed) => {
    const m = new Mesh3(), r = rng(seed), a = lin('#245a17'), b = lin('#93c93f'), R = 4.6;
    for (let i = 0; i < 1900; i++) {
      const t0 = r() * TAU, q = Math.sqrt(r()), edge = 1 - 0.3 * (0.5 + 0.5 * vn(Math.cos(t0) * 1.6 + seed, Math.sin(t0) * 1.6, 1)), x = Math.cos(t0) * q * R * edge, z = Math.sin(t0) * q * R * 0.72 * edge, hh = (0.25 + r() * 0.85) * Math.pow(1 - Math.pow(q, 3) * 0.75, 0.8), s = 0.13 + r() * 0.11, tilt = 0.75, n = nrm([(r() - 0.5) * tilt * 2, 1, (r() - 0.5) * tilt * 2 + 0.25]), u = nrm(crs(n, [r() - 0.5, 0.1, r() - 0.5])), v = crs(n, u), c = ck(cm(a, b, clamp(0.1 + hh * 0.75 + (r() - 0.5) * 0.4, 0, 1)), (0.8 + r() * 0.4) * mix(0.3, 1.1, clamp(hh, 0, 1))), sw = [0.12 * hh, t0 * 3, 0, 0], k = m.p.length / 3;
      m.v([x, hh, z], n, ck(c, 1.12), sw);
      for (let j = 0; j < 6; j++) { const g = (j / 6) * TAU; m.v(add(add([x, hh + 0.03, z], u, Math.cos(g) * s), v, Math.sin(g) * s * 0.86), nrm(add(n, add(ck(u, Math.cos(g)), v, Math.sin(g)), 0.35)), c, sw); }
      for (let j = 0; j < 6; j++) m.t(k, k + 1 + j, k + 1 + ((j + 1) % 6));
    }
    for (let i = 0; i < 150; i++) { const t0 = r() * TAU, q = Math.sqrt(r()) * 0.9, x = Math.cos(t0) * q * R * 0.85, z = Math.sin(t0) * q * R * 0.62, k = m.p.length / 3, c = ck(a, 0.35), w = 0.55; m.v([x - w, 0.1, z - w * 0.6], [0, 1, 0], c); m.v([x + w, 0.12, z - w * 0.5], [0, 1, 0], c); m.v([x + w * 0.2, 0.1, z + w], [0, 1, 0], c); m.t(k, k + 2, k + 1); }
    return { geo: m.build(THREE), mat: 'leaf', conform: 1, bump: [3.6, 0.7] };
  };
  /* đá xám nhiều thớ, vân trắng */
  D.stone = (THREE, seed) => {
    const m = new Mesh3(), a = lin('#30363a'), b = lin('#858f94'), w = lin('#e8eceb'), dk = lin('#14181a');
    const one = (cx, cy, cz, sx, sy, sz, o, det, tilt) => {
      const dir = nrm([Math.sin(tilt), Math.cos(tilt), 0.25]);
      const strat = n => { const y = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2]; return y * 4.2 + 0.9 * vn(n[0] * 1.3 + o, n[1] * 1.3, n[2] * 1.3); };
      m.blob(THREE, det, n => {
        let k = 1 + 0.3 * vn(n[0] * 1.1 + o, n[1] * 1.1, n[2] * 1.1) + 0.12 * vn(n[0] * 2.7, n[1] * 2.7 + o, n[2] * 2.7);
        const f = strat(n), saw = f - Math.floor(f); k += 0.15 * (Math.pow(saw, 0.45) - 0.62) + 0.05 * vn(n[0] * 7, n[1] * 7 + o, n[2] * 7) + 0.13 * (0.5 - Math.abs(vn(n[0] * 3.1 + o, n[1] * 3.1, n[2] * 3.1))) - 0.09 * smooth(0.2, 0.6, vn(n[0] * 4.6 + o, n[1] * 4.6, n[2] * 4.6));
        return [cx + n[0] * sx * k, Math.max(-0.6, cy + n[1] * sy * k), cz + n[2] * sz * k];
      }, (p, nn) => { const q = [(p[0] - cx) / sx, (p[1] - cy) / sy, (p[2] - cz) / sz], g = vn(q[0] * 3 + o, q[1] * 3, q[2] * 3), f = strat(nrm(q)), v = Math.abs(vn(q[0] * 2.1, q[1] * 2.1 + o, q[2] * 2.1)); let c = cm(a, b, clamp(0.4 + 0.5 * g + 0.32 * nn[1], 0, 1)); c = cm(c, dk, smooth(0.86, 0.99, f - Math.floor(f)) * 0.75); return cm(c, w, smooth(0.06, 0.0, v) * 0.62 * (0.55 + 0.45 * nn[1])); });
    };
    one(0, 2.0, 0, 4.4, 3.0, 2.8, seed * 1.3, 17, 0.35); one(3.7, 0.7, 1.5, 1.7, 1.25, 1.5, seed * 2.1 + 7, 7, 0.5); one(-3.4, 0.4, 1.9, 1.15, 0.8, 1.0, seed * 1.7 + 3, 5, 0.2);
    return { geo: m.build(THREE), mat: 'rock', perch: 1 };
  };
  W.D = D;

  /* ---------- thức ăn ---------- */
  const F = {};
  const flat = (o) => (THREE, seed) => { /* lá nằm trên nền: gân và lỗ thủng vẽ trong shader */
    const m = new Mesh3(), r = rng(seed), n = 22, c = 14, L = o.L * (0.92 + r() * 0.16), curl = o.curl, ph = r() * 9;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= c; j++) {
      const t = i / n, s = (j / c) * 2 - 1, w = o.w(t) * L, x = (t - 0.5) * L, z = s * w;
      const y = 0.16 + curl * (Math.pow(Math.abs(s), 2) * 0.5 * o.fold + 0.38 * Math.pow(t * 2 - 1, 2)) + 0.16 * curl * vn(x * 0.7 + ph, 1, z * 0.7) + (o.ruf || 0) * Math.sin(t * 24 + s * 2 + ph) * Math.abs(s);
      m.v([x, y, z], [0, 1, 0], [1, 1, 1], [0, ph, t, s]);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) { const a = i * (c + 1) + j, b = a + c + 1; m.t(a, a + 1, b); m.t(a + 1, b + 1, b); }
    if (o.stem) m.tube([[-L / 2 + 0.05, 0.18, 0], [-L / 2 - o.stem * 0.5, 0.3, 0.12], [-L / 2 - o.stem, 0.24, 0.35]], () => 0.06, { n: 6, m: 5, c: () => [1, 1, 1] });
    return m.build(THREE, true);
  };
  F.leaf = flat({ L: 5.2, curl: 0.42, fold: 0.7, stem: 1.1, w: t => 0.4 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0.004, 0.997), 0.66)), 0.62) });
  F.almond = flat({ L: 7.4, curl: 1.15, fold: 1, stem: 0.7, w: t => 0.27 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0.004, 0.997), 1.35)), 0.7) });
  F.spinach = flat({ L: 5, curl: 0.55, fold: 0.6, stem: 1.6, ruf: 0.1, w: t => 0.3 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0.004, 0.997), 0.55)), 0.7) });
  W.F = F;

  /* ---------- thiết bị ---------- */
  const E = (W.E = {});
  const cyl = (m, x, y, z, r0, r1, h, c, n, o) => { m.tube([[x, y, z], [x, y + h * 0.5, z], [x, y + h, z]], t => mix(r0, r1, t), Object.assign({ n: 4, m: n || 16, c: () => c, cap: 1 }, o)); };
  const box = (m, x, y, z, w, h, d, c) => { const f = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]; f.forEach(n => { const u = Math.abs(n[1]) ? [1, 0, 0] : [n[2], 0, -n[0]], v = crs(n, u), e = [w / 2, h / 2, d / 2], k = m.p.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => m.v([0, 1, 2].map(i => [x, y, z][i] + (n[i] + u[i] * q[0] + v[i] * q[1]) * e[i]), n, c)); m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); }); };
  W.box = box; W.cyl = cyl;
  E.sponge = (THREE, H, k) => { /* lọc bio: mút tổ ong, ống hơi */
    const m = new Mesh3(), dk = lin('#22262a'), lt = lin('#454c52'), pl = lin('#15181a'), r = 1.75 * k, h = 5.4 * k, n = 34, row = 20, b0 = 0;
    cyl(m, 0, 0, 0, 2.1 * k, 1.9 * k, 0.7 * k, pl, 22);
    const base = m.p.length / 3;
    for (let i = 0; i <= row; i++) for (let j = 0; j <= n; j++) { const t = i / row, q = (j / n) * TAU, e = Math.pow(Math.sin(Math.PI * clamp(t, 0.02, 0.98)), 0.14), g = vn(Math.cos(q) * 5, t * 14, Math.sin(q) * 5), R = r * e * (1 + 0.045 * g + 0.02 * Math.cos(q * 17)); m.v([Math.cos(q) * R, 0.7 * k + t * h, Math.sin(q) * R], [Math.cos(q), 0, Math.sin(q)], cm(dk, lt, clamp(0.4 + g * 0.8, 0, 1))); }
    for (let i = 0; i < row; i++) for (let j = 0; j < n; j++) { const a = base + i * (n + 1) + j, b = a + n + 1; m.t(a, b, a + 1); m.t(a + 1, b, b + 1); }
    cyl(m, 0, 0.7 * k + h - 0.1, 0, r * 0.94, r * 0.5, 0.25 * k, dk, 20);
    return m.build(THREE, true);
  };
  E.pipe = (THREE, H, k) => { const m = new Mesh3(), c = [0.72, 0.8, 0.82]; m.tube([[0, 5.8 * k, 0], [0, H * 0.7, 0], [0, H - 0.6, 0], [0.5, H + 0.5, 0.35], [1.7, H + 0.4, 1.1]], () => 0.34 * k, { n: 18, m: 10, c: () => c }); return m.build(THREE, true); };
  E.heater = (THREE, H, lv) => { const m = new Mesh3(), L = Math.min(H * 0.62, 13), gl = [0.5, 0.56, 0.6], bk = lin('#1a1c1f'), st = [0.55, 0.57, 0.6]; cyl(m, 0, 0, 0, 0.55, 0.55, L, lv ? st : gl, 14); cyl(m, 0, L - 0.1, 0, 0.72, 0.66, 1.7, bk, 14); m.tube([[0, L + 1.5, 0], [0, L + 4, -0.1], [0.3, H + 1.5, -0.4], [0.4, H + 2, -2]], () => 0.13, { n: 12, m: 6, c: () => bk }); box(m, 0, L * 0.25, -0.75, 0.9, 0.5, 0.6, bk); box(m, 0, L * 0.75, -0.75, 0.9, 0.5, 0.6, bk); return m.build(THREE, true); };
  E.lily = (THREE, H) => { /* ống thủy tinh của lọc thùng */
    const m = new Mesh3(), c = [0.8, 0.93, 0.95]; m.tube([[0, H + 0.2, -1.6], [0, H + 1.6, -1.0], [0, H + 1.5, 0.3], [0, H - 1, 0.8], [0, H * 0.5, 0.8], [0, 4.6, 0.8]], () => 0.42, { n: 26, m: 12, c: () => c });
    m.tube([[3, H + 0.2, -1.6], [3, H + 1.6, -1.0], [3, H + 1.4, 0.3], [3, H - 1.4, 0.9], [2.9, H - 2.6, 1.8], [2.8, H - 2.2, 3.2]], t => 0.42 + 0.75 * smooth(0.82, 1, t), { n: 28, m: 14, c: () => c }); return m.build(THREE, true);
  };
  E.hob = (THREE, H, k) => { const m = new Mesh3(), a = lin('#2a2e32'), b = lin('#3a4046'); box(m, 0, H - 1.6, -2.1, 8 * k, 5.4, 2.6, a); box(m, 0, H + 1.2, -2.1, 8.3 * k, 0.4, 2.9, b); box(m, 0, H + 0.4, -0.5, 6.4 * k, 0.35, 1.6, b); return m.build(THREE, true); };
  E.fanBody = (THREE) => { const m = new Mesh3(), w = lin('#e9edee'), d = lin('#b9c2c6'); const R = 2.5; m.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [Math.cos(a) * R, Math.sin(a) * R, 0]; }), () => 0.26, { n: 37, m: 8, c: () => w }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; m.tube([[Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.35], [Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, 0.42], [Math.cos(a) * R, Math.sin(a) * R, 0]], () => 0.045, { n: 6, m: 4, c: () => d }); } cyl(m, 0, -4.4, -0.4, 0.3, 0.3, 2.2, w, 10); box(m, 0, -4.8, -0.6, 1.6, 1.4, 1.8, w); return m.build(THREE, true); };
  E.fanBlade = THREE => { const m = new Mesh3(), c = lin('#7fb8c9'); m.blob(THREE, 2, n => [n[0] * 0.5, n[1] * 0.5, n[2] * 0.35], () => c); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, k = m.p.length / 3; for (let j = 0; j <= 5; j++) { const t = j / 5, q = 0.3 + t * 1.95, w = 0.28 + 0.5 * Math.sin(t * 2.4 + 0.4); for (const s of [-1, 1]) { const b = a + s * w * 0.42 + t * 0.35; m.v([Math.cos(b) * q, Math.sin(b) * q, s * 0.2 * (1 - t * 0.4)], [0, 0, 1], c); } } for (let j = 0; j < 5; j++) { const o = k + j * 2; m.t(o, o + 1, o + 2); m.t(o + 1, o + 3, o + 2); m.t(o, o + 2, o + 1); m.t(o + 1, o + 2, o + 3); } } return m.build(THREE); };
  E.chiller = THREE => { const m = new Mesh3(), w = lin('#eef2f3'), d = lin('#2a3238'); box(m, 0, 0, 0, 6, 4.4, 3.4, w); for (let i = 0; i < 6; i++) box(m, -1.6 + i * 0.36, -0.2, 1.72, 0.14, 2.8, 0.08, d); box(m, 1.8, 0.7, 1.72, 1.7, 1, 0.08, d); return m.build(THREE); };
  E.lamp = (THREE, w, lv) => { const m = new Mesh3(), a = lin(['#31363a', '#c9ced1', '#dfe3e5'][lv]), n = [0.34, 0.72, 0.86][lv]; box(m, 0, 0, 0, w * n, 0.7, [2.6, 5, 7][lv], a); for (let i = 0; i < 7; i++) box(m, 0, 0.45, [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9][i] * [1, 2, 2.9][lv], w * n * 0.94, 0.25, 0.09, ck(a, 0.8)); return m.build(THREE); };
  E.feeder = THREE => { const m = new Mesh3(), w = lin('#f1f3f3'), t = lin('#2e9c97'); m.tube([[-1.7, 0, 0], [0, 0, 0], [1.7, 0, 0]], () => 1.7, { n: 4, m: 26, c: () => w, cap: 1 }); m.tube([[1.7, 0, 0], [1.9, 0, 0], [2.1, 0, 0]], () => 1.5, { n: 3, m: 26, c: () => t, cap: 1 }); box(m, 0, -1.7, 0, 1.1, 1.1, 1.5, w); box(m, 0, -1.9, -2, 1.4, 0.4, 3.4, w); return m.build(THREE, true); };

  if (typeof module !== 'undefined' && module.exports) module.exports = G;
})(typeof window !== 'undefined' ? window : globalThis);
