/* Con tép 3D: dựng hình bằng mã, cử động và hoa văn tính trong shader.
   Trục: +x là đầu, +y là lưng, chân chạm đất ở y = FOOT. Dài khoảng 1 đơn vị. */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {});
  const T3 = (G.T3 = {});
  T3.FOOT = -0.15;

  /* ---------- dựng hình ---------- */
  const key = {
    u: [0, 0.05, 0.12, 0.22, 0.32, 0.385, 0.47, 0.56, 0.65, 0.74, 0.83, 0.94, 1],
    x: [0.4, 0.372, 0.325, 0.25, 0.165, 0.105, 0.03, -0.048, -0.124, -0.196, -0.264, -0.345, -0.385],
    y: [0.012, 0.014, 0.018, 0.026, 0.034, 0.038, 0.042, 0.038, 0.026, 0.006, -0.022, -0.062, -0.084],
    h: [0.02, 0.046, 0.066, 0.083, 0.091, 0.091, 0.083, 0.077, 0.069, 0.058, 0.046, 0.033, 0.024],
    w: [0.018, 0.042, 0.058, 0.069, 0.073, 0.071, 0.062, 0.056, 0.049, 0.041, 0.032, 0.022, 0.018]
  };
  function at(k, u) {
    const U = key.u, V = key[k];
    let i = 0;
    while (i < U.length - 2 && u > U[i + 1]) i++;
    const t = Math.max(0, Math.min(1, (u - U[i]) / (U[i + 1] - U[i])));
    const p0 = V[Math.max(0, i - 1)], p1 = V[i], p2 = V[i + 1], p3 = V[Math.min(V.length - 1, i + 2)];
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  }
  const SEG = [0.385, 0.475, 0.565, 0.655, 0.74, 0.825, 0.945];

  function Mesher() { this.p = []; this.part = []; this.uv = []; this.idx = []; this.rad = []; }
  Mesher.prototype.v = function (p, part, uv, n) {
    this.p.push(p[0], p[1], p[2]); this.part.push(part[0], part[1], part[2], part[3]); this.uv.push(uv[0], uv[1]);
    this.rad.push(n ? n : null);
    return this.p.length / 3 - 1;
  };
  Mesher.prototype.grid = function (rows, cols, base, wrap) {
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - (wrap ? 0 : 1); j++) {
      const a = base + i * cols + j, b = base + i * cols + ((j + 1) % cols), c = a + cols, d = b + cols;
      this.idx.push(a, c, b, b, c, d);
    }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /* ống mảnh: chân, râu. uv = [bán kính, chu vi] để shader giữ độ dày tối thiểu trên màn hình */
  Mesher.prototype.tube = function (pts, rad, sides, part) {
    const n = pts.length, base = this.p.length / 3;
    for (let i = 0; i < n; i++) {
      const t = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      const a = norm(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(t, a), s = i / (n - 1), r = rad(s);
      for (let j = 0; j < sides; j++) {
        const q = (j / sides) * 6.283185, c = Math.cos(q), d = Math.sin(q);
        const nn = [a[0] * c + b[0] * d, a[1] * c + b[1] * d, a[2] * c + b[2] * d];
        this.v([pts[i][0] + nn[0] * r, pts[i][1] + nn[1] * r, pts[i][2] + nn[2] * r], [part[0], s, part[1], part[2]], [r, j / sides], nn);
      }
    }
    this.grid(n, sides, base, true);
  };
  const curve = (P, n) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const f = (i / (n - 1)) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), t = f - k;
      const g = c => { const a = P[Math.max(0, k - 1)][c], b = P[k][c], d = P[k + 1][c], e = P[Math.min(P.length - 1, k + 2)][c]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); };
      out.push([g(0), g(1), g(2)]);
    }
    return out;
  };

  /* lod 0: nhìn gần; 1: nhìn thường; 2: bể đông, tép nhỏ trên màn hình, ở cách vẽ nhẹ */
  T3.geometry = (THREE, lod) => {
    const m = new Mesher(), hi = lod === 0, lo = lod === 2, R = hi ? 16 : lo ? 6 : 8;
    /* thân */
    const rings = [];
    (hi ? [0, 0.02, 0.05, 0.085, 0.13, 0.18, 0.235, 0.29, 0.34, 0.37] : lo ? [0, 0.09, 0.24] : [0, 0.05, 0.13, 0.24, 0.34]).forEach(u => rings.push([u, 1]));
    rings.push([0.384, 1.035]);
    for (let i = 0; i < 6; i++) {
      const a = SEG[i], l = SEG[i + 1] - a;
      if (hi) rings.push([a + 0.003, 0.925], [a + l * 0.22, 0.975], [a + l * 0.6, 1.01], [a + l * 0.93, 1.035], [a + l * 0.99, 1.02]);
      else if (lo) rings.push([a + l * 0.8, 1]);
      else rings.push([a + 0.003, 0.95], [a + l * 0.9, 1.03]);
    }
    if (!lo) rings.push([0.96, 0.94]); rings.push([1, 0.8]);
    const base = 0;
    rings.forEach(([u, k]) => {
      const x = at('x', u), y = at('y', u), h = at('h', u) * k, w = at('w', u) * k;
      const e = 0.004, tx = at('x', Math.min(1, u + e)) - at('x', Math.max(0, u - e)), ty = at('y', Math.min(1, u + e)) - at('y', Math.max(0, u - e));
      const tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl; /* pháp tuyến hướng lên lưng */
      const sx = -nx, sy = -ny;
      const abd = Math.max(0, Math.min(1, (u - 0.36) / 0.06)) * Math.max(0, Math.min(1, (0.93 - u) / 0.08));
      for (let j = 0; j < R; j++) {
        const q = (j / R) * 6.283185, c = Math.cos(q), s = Math.sin(q);
        let hh = c > 0 ? c * h : c * h * 0.86, ww = s * w;
        /* lưng đầu hơi gờ, bụng giáp phẳng, đốt bụng có mép xòe xuống */
        if (c > 0) hh *= 1 + 0.05 * Math.pow(c, 8);
        if (c < 0) { const mid = Math.exp(-Math.pow(s / 0.45, 2)); hh *= 1 + abd * (0.2 - 0.62 * mid); ww *= 1 + abd * 0.05; }
        m.v([x + sx * hh, y + sy * hh, ww], [0, u, Math.sign(s) || 0, 0], [u, (1 - c) / 2]);
      }
    });
    m.grid(rings.length, R, base, true);
    /* bịt mũi và chóp đuôi */
    const c0 = m.v([at('x', 0) + 0.012, at('y', 0), 0], [0, 0, 0, 0], [0, 0.4]);
    for (let j = 0; j < R; j++) m.idx.push(c0, j, (j + 1) % R);
    const last = (rings.length - 1) * R, c1 = m.v([at('x', 1) - 0.01, at('y', 1) - 0.004, 0], [0, 1, 0, 0], [1, 0.4]);
    for (let j = 0; j < R; j++) m.idx.push(c1, last + ((j + 1) % R), last + j);

    /* gai mũi */
    const b0 = m.p.length / 3, ry = 0.052;
    [[0.33, ry + 0.02, 0.007], [0.4, ry + 0.016, 0.006], [0.455, ry + 0.02, 0.0035], [0.5, ry + 0.028, 0.0008]].forEach((r, i) => {
      if (lo && i % 3) return;
      [[r[1] + 0.009 * (1 - i / 3.2), 0], [r[1] - 0.002, r[2]], [r[1] - 0.012 * (1 - i / 3.2), 0], [r[1] - 0.002, -r[2]]].forEach(q => m.v([r[0], q[0], q[1]], [8, i / 3, 0, 0], [0.02, 0.1]));
    });
    m.grid(lo ? 2 : 4, 4, b0, true);

    /* mắt trên cuống */
    for (const sd of [1, -1]) {
      if (!lo) m.tube([[0.372, 0.032, 0.02 * sd], [0.384, 0.04, 0.04 * sd]], () => 0.011, hi ? 6 : 4, [8, sd, 1]);
      const e0 = m.p.length / 3, A = hi ? 10 : lo ? 4 : 6, B = hi ? 7 : lo ? 3 : 5, r = 0.0225, C = [0.388, 0.043, 0.056 * sd];
      for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) {
        const th = (i / (B - 1)) * Math.PI, ph = (j / A) * 6.283185;
        const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
        m.v([C[0] + n[0] * r * 1.06, C[1] + n[1] * r, C[2] + n[2] * r], [7, i / (B - 1), sd, 0], [0.03, 0], n);
      }
      m.grid(B, A, e0, true);
    }

    /* đuôi quạt: 1 mảnh giữa, 4 mảnh xòe */
    const fan = (ang, len, wid, lift, k) => {
      const e0 = m.p.length / 3, N = hi ? 6 : lo ? 3 : 4, M = hi ? 5 : lo ? 2 : 3, ox = -0.378, oy = -0.08;
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        const s = i / (N - 1), t = (j / (M - 1)) * 2 - 1;
        const wd = wid * (k ? Math.pow(Math.sin(Math.PI * (0.12 + 0.72 * s)), 0.7) : 1 - 0.62 * s), a = ang;
        const l = len * s, cup = (1 - t * t) * 0.011 * s;
        const X = -Math.cos(a) * l - Math.sin(a) * t * wd, Z = Math.sin(a) * l - Math.cos(a) * t * wd * -1;
        m.v([ox + X, oy - 0.3 * l + lift - (k ? 0.03 * s * Math.abs(Math.sin(a)) : 0) + cup, Z], [1, s, Math.sign(a), k], [0.97 + s * 0.03, Math.abs(t)]);
      }
      m.grid(N, M, e0, false);
      /* mặt dưới */
      const cnt = N * M, e1 = m.p.length / 3;
      for (let i = 0; i < cnt; i++) { const o = (e0 + i) * 3, p = (e0 + i) * 4, u = (e0 + i) * 2; m.v([m.p[o], m.p[o + 1] - 0.0035, m.p[o + 2]], [1, m.part[p + 1], m.part[p + 2], m.part[p + 3]], [m.uv[u], m.uv[u + 1]]); }
      for (let i = 0; i < N - 1; i++) for (let j = 0; j < M - 1; j++) { const a = e1 + i * M + j; m.idx.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); }
    };
    fan(0, 0.138, 0.02, 0.006, 0);
    fan(0.45, 0.196, 0.041, 0.001, 1); fan(-0.45, 0.196, 0.041, 0.001, 1);
    fan(1.02, 0.182, 0.045, -0.003, 2); fan(-1.02, 0.182, 0.045, -0.003, 2);

    /* vảy râu (scaphocerite) */
    if (!lo) for (const sd of [1, -1]) {
      const e0 = m.p.length / 3;
      [[0.385, 0.004, 0.026], [0.42, 0.006, 0.036], [0.452, 0.004, 0.036], [0.472, 0.0, 0.028]].forEach((q, i) => {
        const w = [0.006, 0.011, 0.009, 0.002][i];
        m.v([q[0], q[1], (q[2] - w) * sd], [8, 0.3, sd, 2], [0.03, 0.4]); m.v([q[0], q[1] + 0.003, (q[2] + w) * sd], [8, 0.5, sd, 2], [0.03, 0.4]);
      });
      for (let i = 0; i < 3; i++) { const a = e0 + i * 2; m.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }

    /* chân bò: 3 cặp dài */
    for (const sd of [1, -1]) {
      for (let k = 0; k < 3; k++) {
        const bx = 0.225 - 0.052 * k, fx = [0.315, 0.165, 0.0][k], fz = [0.165, 0.19, 0.172][k];
        const P = [[bx, -0.04, 0.03 * sd], [bx + (fx - bx) * 0.28, -0.012, 0.088 * sd], [bx + (fx - bx) * 0.62, -0.05, 0.138 * sd], [bx + (fx - bx) * 0.9, -0.115, (fz - 0.008) * sd], [fx, T3.FOOT, fz * sd]];
        m.tube(hi ? curve(P, 8) : lo ? [P[0], P[2], P[4]] : P, s => 0.0105 * (1 - 0.74 * s) + 0.0012 * Math.sin(s * 9.4), hi ? 5 : 3, [2, sd, k]);
      }
      /* chân kẹp: 2 cặp ngắn, liên tục nhặt thức ăn */
      for (let k = 0; k < 2; k++) {
        const o = 0.028 * k;
        const P = [[0.3 - o, -0.036, 0.024 * sd], [0.338 - o, -0.078, 0.05 * sd], [0.386 - o, -0.088, 0.046 * sd], [0.408 - o, -0.122, 0.034 * sd]];
        m.tube(hi ? curve(P, 6) : lo ? [P[0], P[3]] : P, s => 0.0085 * (1 - 0.35 * s), hi ? 5 : 3, [3, sd, k]);
        const tip = P[3];
        if (hi) for (const d of [-1, 1]) m.tube([[tip[0], tip[1], tip[2]], [tip[0] + 0.007 + d * 0.005, tip[1] - 0.012, tip[2]], [tip[0] + 0.009 + d * 0.0015, tip[1] - 0.026, tip[2]]], s => 0.0045 * (1 - 0.8 * s), 3, [3, sd, k + 4]);
      }
      /* chân bơi dưới bụng: 5 cặp */
      for (let k = 0; k < 5; k++) {
        const u = 0.43 + k * 0.088, x = at('x', u), y = at('y', u) - at('h', u) * 0.66, e0 = m.p.length / 3, L = 0.066 - 0.006 * k;
        for (let i = 0; i < 4; i += lo ? 3 : 1) { const s = i / 3, w = 0.0125 * Math.sin(0.5 + 2.1 * s); m.v([x - 0.012 * s - w, y - L * s, (0.02 + 0.012 * s) * sd], [4, s, sd, k], [0.03, 0.2]); m.v([x - 0.012 * s + w, y - L * s, (0.024 + 0.012 * s) * sd], [4, s, sd, k], [0.03, 0.8]); }
        for (let i = 0; i < (lo ? 1 : 3); i++) { const a = e0 + i * 2; m.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      /* râu dài và râu ngắn */
      m.tube(curve([[0.392, 0.012, 0.022 * sd], [0.5, 0.05, 0.075 * sd], [0.68, 0.14, 0.2 * sd], [0.86, 0.19, 0.4 * sd], [0.98, 0.14, 0.62 * sd]], hi ? 16 : lo ? 5 : 7), s => 0.0052 * (1 - 0.86 * s), 3, [5, sd, 0]);
      m.tube(curve([[0.402, 0.03, 0.01 * sd], [0.5, 0.07, 0.035 * sd], [0.62, 0.155, 0.075 * sd], [0.72, 0.26, 0.1 * sd]], hi ? 8 : lo ? 3 : 4), s => 0.0045 * (1 - 0.8 * s), 3, [6, sd, 0]);
      m.tube(curve([[0.402, 0.025, 0.012 * sd], [0.51, 0.04, 0.05 * sd], [0.64, 0.07, 0.115 * sd], [0.75, 0.115, 0.17 * sd]], hi ? 8 : lo ? 3 : 4), s => 0.004 * (1 - 0.8 * s), 3, [6, sd, 1]);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3));
    g.setIndex(m.idx);
    g.computeVertexNormals();
    const nn = g.attributes.normal;
    m.rad.forEach((r, i) => { if (r) nn.setXYZ(i, r[0], r[1], r[2]); });
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(m.part, 4));
    g.setAttribute('aUV', new THREE.Float32BufferAttribute(m.uv, 2));
    return g;
  };

  /* chùm trứng dưới bụng */
  T3.eggGeometry = (THREE, lo) => {
    const ico = new THREE.IcosahedronGeometry(1, lo ? 0 : 1), src = ico.attributes.position, p = [], n = [], part = [], uv = [];
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let k = 0;
    for (let i = 0; i < 9; i++) {
      const u = 0.415 + i * 0.047, x = at('x', u), y = at('y', u), h = at('h', u), w = at('w', u);
      const row = i === 0 || i === 8 ? 3 : 4;
      for (let l = 0; l < (i > 6 || !i ? 1 : 2); l++) for (let j = 0; j < row; j++) {
        const R = 0.0185 + r() * 0.003, cz = ((j + 0.5) / row - 0.5) * w * (l ? 1.45 : 1.95), C = [x + (r() - 0.5) * 0.012 + l * 0.012, y - h * 0.58 - l * 0.031 - 0.006 + Math.abs(cz) * 0.3, cz];
        for (let q = 0; q < src.count; q++) {
          const a = [src.getX(q), src.getY(q), src.getZ(q)], ll = Math.hypot(a[0], a[1], a[2]);
          p.push(C[0] + (a[0] / ll) * R, C[1] + (a[1] / ll) * R, C[2] + (a[2] / ll) * R); n.push(a[0] / ll, a[1] / ll, a[2] / ll);
          part.push(9, k, C[0], C[1]); uv.push(C[2], r());
        }
        k++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 4));
    g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
    g.userData.count = k;
    return g;
  };

  /* ---------- shader ---------- */
  T3.NOISE = `
  float h11(float n){return fract(sin(n*127.1)*43758.5453);}
  float h31(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

  /* iA: pha chân, bước, nhặt, bơi | iB: gập bụng, xoay thân, kiểu, hạt giống
     iC: màu A, độ đẹp | iD: màu B, cỡ | iE: bóng ma/chết, buồng trứng, sáng, trứng còn lại */
  T3.VERT = `
  attribute vec4 aPart; attribute vec2 aUV;
  attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE;
  uniform float uTime; uniform float uPx;
  void bendBody(inout vec3 p, inout vec3 n, float x0){
    float t=clamp((0.105-x0)/0.5,0.,1.); float a=iB.x*t*(.55+.45*t);
    float c=cos(a), s=sin(a); vec2 o=vec2(0.105,0.03);
    vec2 d=p.xy-o; p.xy=o+vec2(d.x*c-d.y*s,d.x*s+d.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);
    float y=iB.y*t; float cy=cos(y), sy=sin(y); vec2 e=vec2(p.x-0.105,p.z);
    p.xz=vec2(0.105,0.)+vec2(e.x*cy-e.y*sy,e.x*sy+e.y*cy); n.xz=vec2(n.x*cy-n.z*sy,n.x*sy+n.z*cy);
  }
  void shrimpDeform(inout vec3 p, inout vec3 n){
    float id=aPart.x, s=aPart.y, sd=aPart.z, k=aPart.w, seed=iB.w*40.;
    float live=1.-step(.5,iE.x);
    float sw=iA.w;
    if(id>1.5&&id<2.5){
      float c=iA.x+k*2.09+(sd>0.?0.:3.1416);
      p.x+=sin(c)*.052*s*iA.y*live; p.y+=max(0.,cos(c))*.034*s*iA.y*live;
      p.x-=sw*.16*s*(1.1-.2*k); p.y+=sw*(.075*s); p.z*=1.-.55*sw*s;
    }else if(id>2.5&&id<3.5){
      float kk=mod(k,4.); float c=uTime*(7.5+kk*1.3)+seed+sd*1.7+kk*2.4;
      float g=iA.z*live;
      float reach=sin(c)*.5+.5;
      p.y+=s*g*(.034*(1.-reach)-.008); p.x+=s*g*(.022*reach-.02*(1.-reach)); p.z-=sd*s*g*.014*(1.-reach);
      p.x-=sw*.06*s; p.y+=sw*.03*s;
    }else if(id>3.5&&id<4.5){
      float f=.12+.88*max(sw,iE.w*.55); float c=uTime*(5.+13.*sw+4.*iE.w)-k*.95+seed;
      p.x+=sin(c)*.042*s*f*live-.012*sw*s;
      p.z+=sd*iE.w*.02*s;
    }else if(id>4.5&&id<5.5){
      float c=uTime*(.9+.5*iB.w)+seed;
      p.y+=(sin(c+sd*.8)*.075+sin(c*2.3+s*2.)*.022)*s*s*live-sw*.1*s;
      p.z+=sd*(cos(c*.7+sd)*.09*s*s)*live-sd*sw*.28*s*s; p.x+=sin(c*.8+sd*2.)*.05*s*s*live-sw*.5*s*s;
      p.y-=(1.-live)*.12*s*s;
    }else if(id>5.5&&id<6.5){
      float c=uTime*(2.1+k)+seed+sd; p.y+=sin(c)*.026*s*s*live; p.z+=sd*cos(c*.8)*.022*s*s*live;
    }
    if(id<1.5||(id>3.5&&id<4.5)){
      if(id>.5&&id<1.5){ float spread=1.+.18*sin(uTime*.7+seed)*live-.35*sw; p.z*=spread; }
      bendBody(p,n,position.x);
    }
    if(id>1.5&&id<6.6&&!(id>3.5&&id<4.5)){
      /* giữ râu và chân không mảnh quá một điểm ảnh */
      float sc=length(vec3(instanceMatrix[0][0],instanceMatrix[0][1],instanceMatrix[0][2]));
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
      float want=max(aUV.x*sc,-mv.z*uPx*(id>4.5?.55:.62)); p+=normal*(want/sc-aUV.x);
    }
  }`;

  T3.FRAG = `
  varying vec2 vSU; varying vec4 vSP; flat varying vec4 vPat; flat varying vec3 vCA; flat varying vec3 vCB; flat varying vec4 vFx; varying vec3 vLoc;
  ${T3.NOISE}
  float band(float u,float c,float w){return 1.-smoothstep(w-.007,w+.007,abs(u-c));}
  vec3 shrimpAlbedo(out float rough,out float trans){
    float type=floor(vPat.x+.01), fr=fract(vPat.x+.01), seed=vPat.y*61.7, q=vPat.z, z=vPat.w;
    vec3 A=vCA,B=vCB,L=vLoc; float u=vSU.x,v=vSU.y,id=vSP.x,s=vSP.y;
    vec3 clear=vec3(.40,.345,.29);
    float n1=vn(L*15.+seed)-.5, n2=vn(L*46.+seed*1.7)-.5, n3=vn(L*120.+seed)-.5;
    rough=.34; trans=.0; vec3 col=A; bool bee=type<.5;
    if(id>6.5&&id<7.5){ rough=.3; float ring=smoothstep(.1,.9,s); return fr>.4?mix(vec3(.75,.24,.03),vec3(.12,.03,.01),smoothstep(.35,.2,abs(s-.5))*.8):vec3(.012,.011,.013)+.02*ring; }
    if(id<.5){
      if(type<.5){
        float jit=n1*.052+n2*.014+n3*.007, k=mix(.5,1.32,q)*(fr>.2&&fr<.4?1.5:1.);
        float c1=.372+.03*(h11(seed+1.)-.5),c2=.602+.034*(h11(seed+2.)-.5),c3=.842+.022*(h11(seed+3.)-.5);
        float W=band(u+jit,c1,.05*k*(.85+.3*h11(seed+4.)));
        W=max(W,band(u+jit,c2,.044*k*(.85+.3*h11(seed+5.)))); W=max(W,band(u+jit,c3,.036*k));
        W=max(W,(1.-smoothstep(.36,.4,u))*smoothstep(mix(.92,.46,q),mix(1.02,.6,q),v+n1*.4));
        W=max(W,1.-smoothstep(.05,.075,u+jit));
        float hi=smoothstep(.74,.95,q), sp=length(vec2((u-.49)*10.5,v*2.2));
        W=mix(W,max(W,smoothstep(.72,.9,sp+n1*.4)*step(.4,u)*step(u,.565)),hi);
        W=mix(W,max(W,smoothstep(.72,.9,length(vec2((u-.2)*8.5,v*1.9))+n1*.4)*step(u,.33)),smoothstep(.86,.98,q)*step(.5,h11(seed+9.)));
        float op=smoothstep(.02,.5,q); vec3 w=mix(mix(clear,B,.62),B,op)*(1.+n2*.07); w=mix(w,w*vec3(.86,.9,.97),smoothstep(.1,.45,n1)*.8); w=mix(w,A,smoothstep(.34,.46,n3+n2*.35)*.35*(1.-q*.7)); vec3 r=mix(mix(clear,A,.7),A,smoothstep(-.05,.4,q))*(1.+n2*.3); r=mix(r,r*.55,smoothstep(.12,.5,n1+n3*.3)*.55); r+=vec3(.10,.018,.01)*smoothstep(.25,.0,v)*(.6+n2);
        col=mix(r,w,W); trans=mix(.42,.16,op); rough=mix(.3,.4,W)+n3*.12;
      }else if(type<1.5){
        float cov=smoothstep(-.12,.16,q*1.35-.16+n1*1.05-v*.42);
        col=mix(mix(clear,A,.42),A*(1.+n2*.25),cov);
        if(fr>.2&&fr<.4){ float W=smoothstep(.62,.8,v+n1*.55)*smoothstep(.08,.5,q); W=max(W,band(u+n1*.05,.37,.016)*.8*q); col=mix(col,B,W*.85); }
        else { float line=(1.-smoothstep(.02,.075,v+n1*.05))*smoothstep(.55,.95,q)*step(.08,u); col=mix(col,mix(A,B,.65),line*.7); }
        trans=mix(.4,.1,cov);
      }else if(type<2.5){
        float j=n1*.1+n2*.03; float H=1.-smoothstep(.3,.325,u+j), Tl=smoothstep(.71,.735,u+j);
        float sp=smoothstep(.72,.78,vn(L*62.+seed))*mix(.35,1.,q); col=mix(mix(clear,B,.5),A,max(max(H,Tl),sp)); trans=.4;
      }else if(type<3.5){
        col=mix(mix(clear,B,.72),B,q*.6)*(1.+n1*.25); float S=0.;
        for(int i=0;i<6;i++){ float f=float(i); S=max(S,band(u+v*.035+n1*.02,.41+f*.087,.0085+.006*q)); }
        S*=1.-smoothstep(.78,.95,v); S=max(S,band(u-v*.12,.2,.01)*step(v,.8)); S=max(S,band(u+v*.1,.29,.009)*step(v,.7)); S=max(S,(1.-smoothstep(.03,.07,v))*.5);
        col=mix(col,A,S); trans=.35; if(fr>.4){ col=mix(col,A,.25+.3*smoothstep(.0,.6,n1+.4)); trans=.15; }
      }else if(type<4.5){
        float S=smoothstep(-.12,.12,sin((u-.36)*66.+n1*5.)+.25*(q-.5)); float D=smoothstep(.5,.6,vn(L*vec3(34.,34.,34.)+seed)+.1*(q-.4));
        float W=u<.375?max(D,smoothstep(.6,.75,v+n1*.4)):S; col=mix(A,B,W)*(1.+n2*.08); trans=.1;
      }else if(type<5.5){
        float r=abs(fract((u-.36)*12.5-v*.75+n1*.25)-.5); float S=smoothstep(.2,.14,r)*smoothstep(.06,.16,v); S=max(S,1.-smoothstep(.03,.06,v+n1*.04));
        float D=smoothstep(.66,.72,vn(L*58.+seed)); float W=u<.375?max(D,smoothstep(.68,.8,v+n1*.4)):S; col=mix(A,B,W*mix(.75,1.,q)); trans=.08;
      }else if(type<6.5){
        float a=abs(vn(L*21.+seed)-.5), b=abs(vn(L*38.+seed*1.3)-.5); float W=max(smoothstep(.085,.045,a),smoothstep(.06,.03,b)*.9);
        W=max(W,smoothstep(.7,.85,v+n1*.4)*.8); col=mix(A,B,W); trans=.08;
      }else if(type<7.5){
        float t=smoothstep(.12,.86,u+n1*.22); col=mix(A,B,t); col=mix(col,A*.7,(1.-smoothstep(.1,.34,u))*.45); col=mix(col,B,smoothstep(.6,.85,v+n1*.3)*.6*q); col*=1.+n2*.1; trans=.15;
      }else if(type<8.5){
        float P=smoothstep(.52,.75,vn(L*13.+seed)); col=mix(B,A,P*(1.-q)*.75)*(1.+n2*.05); trans=.3; rough=.4;
      }else if(type<9.5){
        vec2 g=vec2(u*23.,v*5.5)+vec2(0.,h11(floor(u*23.))*.6); vec2 c=floor(g), f=fract(g)-.5; float r=.2+.12*h11(c.x+c.y*17.+seed);
        vec2 o=(vec2(h11(c.x*3.1+c.y+seed),h11(c.y*5.7+c.x+seed))-.5)*.4; float D=1.-smoothstep(r-.06,r+.04,length((f-o)*vec2(1.,1.)));
        D*=step(h11(c.x*7.+c.y*11.+seed),.5+.35*q); col=mix(A*(1.+n2*.2),B,D*step(.06,u)); trans=.05;
      }else if(type<10.5){
        col=mix(clear,B,.45); float d=smoothstep(.07,.04,abs(v-.52))*step(.42,fract(u*30.)); d=max(d,smoothstep(.055,.03,abs(v-.34))*step(.6,fract(u*24.+.3))); col=mix(col,A,d*.85); trans=.6;
      }else{ col=mix(clear*.95,A,smoothstep(.4,.7,vn(L*24.+seed))*.75); col=mix(col,B,(1.-smoothstep(.02,.06,v))*.6); trans=.45; }
      /* khe đốt, ruột, buồng trứng */
      float e=1.; for(int i=0;i<6;i++){ float b=.385+.09*float(i); e=min(e,smoothstep(.0,.011,abs(u-b))); } col*=mix(.62,1.,e);
      col=mix(col,vec3(.13,.09,.05),(1.-smoothstep(.0,.05,abs(v-.045)))*trans*.8*step(.3,u));
      float gut=smoothstep(.10,.16,u)*smoothstep(.30,.22,u)*smoothstep(.62,.3,v+n1*.4); col=mix(col,vec3(.10,.06,.035),gut*trans*.75);
      float sad=vFx.y*smoothstep(.16,.21,u)*smoothstep(.385,.34,u)*smoothstep(.46,.26,v+n1*.25);
      vec3 eg=mix(vec3(.30,.25,.075),vec3(.52,.45,.15),smoothstep(.35,.7,vn(L*82.+seed))); col=mix(col,eg*(1.+n2*.3),sad*clamp(.35+trans,.34,.8)*(.72+n1*.9));
      col*=mix(1.,.72,smoothstep(.55,1.,v));
    }else if(id<1.5){
      float t=s; vec3 tip=mix(clear*1.35,B,.6);
      if(bee) col=mix(mix(A,B,smoothstep(.12,.3,t)),mix(A,tip,.45),smoothstep(.62,.85,t)*.75);
      else if(type>7.5&&type<8.5) col=B; else if(type>6.5&&type<7.5) col=mix(B,A,.25);
      else col=mix(A,tip,smoothstep(.45,1.,t)*(type<1.5?mix(.6,.15,q):.6));
      col*=.92+.16*smoothstep(.7,.0,v); trans=.5; rough=.4;
    }else if(id<3.5){
      if(bee){ float b=smoothstep(.55,.72,fract(s*2.6+vSP.w*.21+.1))*(1.-smoothstep(.86,.98,fract(s*2.6+vSP.w*.21+.1))); col=mix(mix(clear*1.45,B,.62),A,b*.72); }
      else if(type<1.5||(type>8.5&&type<9.5)) col=type>5.?(id>2.5?B:A):mix(clear*1.2,A,.35+.6*q); else col=mix(mix(clear*1.4,B,.6),A,smoothstep(.4,.7,fract(s*2.4))*.75);
      trans=.45; rough=.4;
    }else if(id<4.5){ col=mix(clear*1.35,mix(A,B,bee?.6:.2),.55); trans=.6; }
    else if(id<5.5){ col=type<1.5&&!bee?mix(A,vec3(.95),.35):mix(B,vec3(.96),.55); trans=.6; rough=.5; }
    else if(id<6.5){ col=type<1.5&&!bee?mix(A,vec3(.95),.2):mix(B,vec3(.96),.4); trans=.6; rough=.5; }
    else { col=bee?mix(B,A,.25+.3*smoothstep(-.1,.2,n1)):mix(A,B,.15); if(type>9.5) col=clear*1.3; trans=.4; }
    float baby=1.-z; if(baby>.01&&id<6.5||baby>.01&&id>7.5){ vec3 cl=vec3(.33,.31,.275)*(1.+n2*.2); if(id<.5){ float g2=smoothstep(.08,.15,u)*smoothstep(.34,.24,u)*smoothstep(.75,.35,v); cl=mix(cl,vec3(.20,.13,.07),g2*.75); cl=mix(cl,vec3(.30,.22,.14),(1.-smoothstep(.0,.06,abs(v-.06)))*.6*step(.33,u)); cl=mix(cl,A*.9+.05,smoothstep(.62,.8,vn(L*vec3(30.,26.,26.)+seed))*.22); } col=mix(col,cl,baby); trans=mix(trans,.85,baby); }
    if(vFx.z<0.){ col=mix(col,col*.72+vec3(.24,.22,.20),-vFx.z*.6); trans=mix(trans,.7,-vFx.z*.6); }
    if(vFx.x>1.5){ col=mix(col,vec3(.90,.47,.33),.72)*(1.+n2*.12); rough=.75; trans=0.; }
    else if(vFx.x>.5){ float rib=.86+.14*smoothstep(.0,.02,abs(fract((u-.385)/.09)-.02)); col=vec3(.86,.85,.81)*rib*(1.+n2*.12); rough=.42; trans=.9; }
    return col;
  }`;

  /* ---------- vật liệu ---------- */
  const seedVary = `
    vSU=aUV; vSP=aPart; vPat=vec4(iB.z,iB.w,iC.w,iD.w); vCA=iC.rgb; vCB=iD.rgb; vFx=iE; vLoc=position;`;
  T3.patch = (shader, U, caust) => {
    Object.assign(shader.uniforms, { uTime: U.uTime, uPx: U.uPx, uCaus: U.uCaus, uCausK: U.uCausK, uGlow: U.uGlow, uBack: U.uBack, uSunW: U.uSunW, uSunC: U.uSunC, uHaze: U.uHaze, uHazeK: U.uHazeK, uTank: U.uTank, uWaterY: U.uWaterY });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + T3.VERT + '\nvarying vec2 vSU; varying vec4 vSP; flat varying vec4 vPat; flat varying vec3 vCA; flat varying vec3 vCB; flat varying vec4 vFx; varying vec3 vLoc; varying vec3 vWp;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vec3 sPos=position; shrimpDeform(sPos,objectNormal);' + seedVary)
      .replace('#include <begin_vertex>', 'vec3 transformed=sPos; vWp=(modelMatrix*instanceMatrix*vec4(sPos,1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', (T3.lite && T3.lite() ? '#undef SHADOWMAP_TYPE_PCF_SOFT\n' : '') + '#include <common>\n' + T3.FRAG + '\nvarying vec3 vWp; uniform sampler2D uCaus; uniform float uCausK; uniform float uGlow; uniform vec3 uBack; uniform vec3 uSunW; uniform vec3 uSunC; uniform vec3 uHaze; uniform float uHazeK; uniform vec3 uTank; uniform float uWaterY;')
      .replace('#include <color_fragment>', 'float sRough,sTrans; diffuseColor.rgb=shrimpAlbedo(sRough,sTrans);' + (caust === 2 ? 'diffuseColor.a=.62-.3*step(4.5,vSP.x)*step(vSP.x,6.5);' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sRough;')
      .replace('#include <emissivemap_fragment>', `
        float ndv=clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.), rim=pow(1.-ndv,2.4); float alive=1.-step(1.5,vFx.x);
        totalEmissiveRadiance+=(diffuseColor.rgb*(.12+.5*sTrans)+vec3(.02))*rim*uGlow*alive;
        totalEmissiveRadiance+=vec3(1.,.93,.8)*rim*max(vFx.z,0.)*1.1+diffuseColor.rgb*max(vFx.z,0.)*.10;`)
      .replace('#include <aomap_fragment>', `
        float und=step(vWp.y,uWaterY), ca=texture2D(uCaus,(vWp.xz-uSunW.xz/uSunW.y*vWp.y)*.036).r, cs=mix(1.,.62+ca*1.25,uCausK*und);
        reflectedLight.directDiffuse*=cs; reflectedLight.directSpecular*=cs*(1.-.35*sTrans);
        float bl=max(dot(-normalize(normal),normalize((viewMatrix*vec4(uSunW,0.)).xyz)),0.);
        totalEmissiveRadiance+=diffuseColor.rgb*sTrans*(uBack*(.42+.35*(1.-ndv))+uSunC*.30*bl*cs);`)
      .replace('#include <opaque_fragment>', `
        if(vSP.x>6.5&&vSP.x<7.5){ vec3 hv=normalize(normalize(vViewPosition)+normalize((viewMatrix*vec4(uSunW,0.)).xyz)); float sp=pow(max(dot(normalize(normal),hv),0.),90.); outgoingLight=diffuseColor.rgb*(.35+.65*ndv)*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*1.2+outgoingLight*.10+vec3(1.)*sp*1.5*(.2+uGlow*.8)+uBack*pow(1.-ndv,4.)*.35; }
        { float hz=clamp((uTank.z*.5-vWp.z)/uTank.z,0.,1.); outgoingLight=mix(outgoingLight,uHaze,uHazeK*hz*hz*und*.8); }
        #include <opaque_fragment>`);
  };
  T3.material = (THREE, U) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0, envMapIntensity: 0.9 });
    m.onBeforeCompile = s => T3.patch(s, U, true);
    m.customProgramCacheKey = () => 'shrimp' + (T3.lite && T3.lite() ? 1 : 0);
    return m;
  };
  /* vỏ lột: mỏng, trong mờ */
  T3.shellMaterial = (THREE, U) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0, envMapIntensity: 1.1, transparent: true, side: THREE.DoubleSide });
    m.onBeforeCompile = s => T3.patch(s, U, 2);
    m.customProgramCacheKey = () => 'shell' + (T3.lite && T3.lite() ? 1 : 0);
    return m;
  };
  T3.depthMaterial = (THREE, U) => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = s => {
      s.uniforms.uTime = U.uTime; s.uniforms.uPx = { value: 0 };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + T3.VERT)
        .replace('#include <begin_vertex>', 'vec3 nn=normal; vec3 transformed=position; shrimpDeform(transformed,nn);');
    };
    m.customProgramCacheKey = () => 'shrimpDepth';
    return m;
  };
  /* trứng: sáng dần, cuối kỳ hiện hai chấm mắt */
  T3.eggMaterial = (THREE, U) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0, envMapIntensity: 1 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: U.uTime, uPx: { value: 0 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + T3.VERT + '\nvarying vec3 vN0; flat varying vec4 vEg; flat varying vec3 vCA;')
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal; vec3 sPos=position; vec3 cc=vec3(aPart.z,aPart.w,aUV.x);
          float on=step(aPart.y+.5,iE.w); sPos=cc+(sPos-cc)*on*(.86+.2*iD.w);
          float c=uTime*(4.+2.*iD.w)+iB.w*40.; vec3 wob=vec3(sin(c-cc.x*24.),cos(c*.8-cc.x*18.),0.)*.0035; sPos+=wob;
          bendBody(sPos,objectNormal,cc.x); vN0=normal; vEg=vec4(iD.w,aUV.y,aPart.y,on); vCA=iC.rgb;`)
        .replace('#include <begin_vertex>', 'vec3 transformed=sPos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN0; flat varying vec4 vEg; flat varying vec3 vCA;')
        .replace('#include <color_fragment>', `
          float p=vEg.x; vec3 yolk=vCA*(.85+.3*vEg.y); vec3 late=mix(yolk,vec3(.72,.62,.50),.55); vec3 col=mix(yolk,late,smoothstep(.45,.95,p));
          float ang=vEg.y*6.283; vec3 e1=normalize(vec3(cos(ang),.35,sin(ang))), e2=normalize(vec3(cos(ang+.95),.35,sin(ang+.95)));
          vec3 N=normalize(vN0); float eye=max(smoothstep(.955,.975,dot(N,e1)),smoothstep(.955,.975,dot(N,e2)))*smoothstep(.66,.78,p);
          diffuseColor.rgb=mix(col,vec3(.02,.015,.02),eye);`)
        .replace('#include <emissivemap_fragment>', `
          float rim=pow(1.-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.),1.7); totalEmissiveRadiance+=diffuseColor.rgb*rim*.55+vec3(.05,.045,.035)*rim;`);
    };
    m.customProgramCacheKey = () => 'egg';
    return m;
  };

  /* ---------- diện mạo từng con ---------- */
  const lin = hex => { const n = parseInt(hex.slice(1), 16), f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
  const EGG = { bee: '#5a4326', neo: '#c9a92c', sula: '#7a5a1e', yama: '#6b7a34' };
  const cache = {};
  T3.look = st => {
    if (cache[st]) return cache[st];
    const s = G.STRAIN[st];
    return (cache[st] = { type: s.pat + (s.eye ? 0.5 : s.patch || s.wide ? 0.25 : 0), a: lin(s.a), b: lin(s.b), egg: lin(st === 'blue' || st === 'blk' || st === 'jade' || st === 'rblue' ? '#4d5a2a' : st === 'snb' ? '#efece2' : EGG[s.sp]) });
  };

  /* Bộ thuộc tính theo từng con cho InstancedMesh */
  T3.attrs = (THREE, geo, max) => {
    const o = {};
    ['iA', 'iB', 'iC', 'iD', 'iE'].forEach(k => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(k, a); o[k] = a;
    });
    return o;
  };
})(typeof window !== 'undefined' ? window : globalThis);
