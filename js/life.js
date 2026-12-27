/* Đàn tép cử động: gặm, đi, bơi, đậu lên cây đá, tranh mồi, đuổi tép cái, giao phối, đẻ, lột vỏ. */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {}), T3 = G.T3, W = G.W, V = G.View, L = (V.life = {});
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a), wrap = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };
  const len = (L.len = z => 3.05 * (0.1 + 0.9 * z));
  let THREE, U, gr = null, tk = null, time = 0, tick = 0, S = null, lodT = 0;
  const A = (L.agents = new Map()), foods = new Map(), shells = new Map(), dead = new Map();
  let m0, m1, m2, me, mf, ms, grp, all;
  const MAX0 = 48, MAX1 = 460, MAXE = 60, MAXS = 14;

  const inst = (geo, mat, max, cast) => { const at = T3.attrs(THREE, geo, max), m = new THREE.InstancedMesh(geo, mat, max); m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.layers.set(3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (cast) m.customDepthMaterial = depth; V.scene.add(m); return { m, at, n: 0 }; };
  let depth;
  L.init = (v, three) => {
    THREE = three; U = V.U; depth = T3.depthMaterial(THREE, U); const mat = T3.material(THREE, U);
    L.mat = mat; m0 = inst(T3.geometry(THREE, 0), mat, MAX0, true); m1 = inst(T3.geometry(THREE, 1), mat, MAX1, true); m2 = inst(T3.geometry(THREE, 2), mat, MAX1, true);
    const em = T3.eggMaterial(THREE, U); me = inst(T3.eggGeometry(THREE), em, MAXE, false); mf = inst(T3.eggGeometry(THREE, true), em, MAXE, false); ms = inst(T3.geometry(THREE, 1), T3.shellMaterial(THREE, U), MAXS, false); ms.m.renderOrder = 2; all = [m0, m1, m2, me, mf, ms];
    grp = new THREE.Group(); V.scene.add(grp);
  };
  /* cách vẽ nhẹ dùng bóng đổ rẻ hơn trên mình tép và mồi */
  T3.lite = () => V.lite.on;
  L.remat = () => { if (!m0) return; all.forEach(M => (M.m.material.needsUpdate = true)); foods.forEach(f => f.g.traverse(m => m.material && (m.material.needsUpdate = true))); };
  L.reset = t => { tk = t; gr = V.ground; A.clear(); shells.clear(); dead.clear(); foods.forEach(f => grp.remove(f.g)); foods.clear(); L.fresh = true; };
  L.moved = () => { A.forEach(a => { if (a.p) { a.p = null; if (a.st === 'perch') a.t = 0; } }); };

  /* ---------- chỗ đứng ---------- */
  const inX = (x, m) => clamp(x, -gr.w / 2 + m, gr.w / 2 - m), inZ = (z, m) => clamp(z, -gr.d / 2 + m, gr.d / 2 - m);
  const spot = near => { if (near) { const q = rr(0, 6.28), r = rr(near * 0.3, near); return [inX(near.x + Math.cos(q) * r, 1), inZ(near.z + Math.sin(q) * r, 0.9)]; } return [inX(rr(-0.47, 0.47) * gr.w, 1), inZ(mix(-0.36, 0.46, Math.pow(rnd(), 0.75)) * gr.d, 0.9)]; };
  const ny = { x: 0, y: 1, z: 0 };
  const footing = (a, x, z) => {
    const l = a.L, c = Math.cos(a.yaw), s = -Math.sin(a.yaw), H = V.height, f = H(inX(x + c * 0.3 * l, 0.3), inZ(z + s * 0.3 * l, 0.3)), b = H(inX(x - c * 0.35 * l, 0.3), inZ(z - s * 0.35 * l, 0.3)), q = H(inX(x - s * 0.17 * l, 0.3), inZ(z + c * 0.17 * l, 0.3)), w = H(inX(x + s * 0.17 * l, 0.3), inZ(z - c * 0.17 * l, 0.3)), m = H(x, z);
    const sf = clamp((f - b) / (0.65 * l), -1.3, 1.3), sr = clamp((q - w) / (0.34 * l), -0.9, 0.9); let X = -(c * sf - s * sr), Z = -(s * sf + c * sr); const k = 1 / Math.hypot(X, 1, Z); ny.x = X * k; ny.y = k; ny.z = Z * k; ny.s = sf;
    return Math.max((f + b + q + w) / 4, m - 0.12 * l, Math.max(f, b) - 0.28 * l);
  };
  const stand = (a, dt, y0) => { const y = y0 === undefined ? footing(a, a.x, a.z) : y0, k = 1 - Math.exp(-dt * 9), h = -T3.FOOT * a.L; a.nx += (ny.x - a.nx) * k; a.ny += (ny.y - a.ny) * k; a.nz += (ny.z - a.nz) * k; a.y += (y + h * a.ny - a.y) * (1 - Math.exp(-dt * 14)); };
  const steer = (a, to, rate, dt) => { const d = wrap(to - a.yaw), t = clamp(d * 5, -rate, rate) * Math.min(1, dt * 60 * dt > 1 ? 1 : 1); a.yaw = wrap(a.yaw + clamp(t * dt, -Math.abs(d), Math.abs(d))); a.tw += (clamp(t * 0.16, -0.5, 0.5) - a.tw) * Math.min(1, dt * 6); return Math.abs(d); };
  const step = (a, v, dt) => { a.x = inX(a.x + Math.cos(a.yaw) * v * dt, 0.7); a.z = inZ(a.z - Math.sin(a.yaw) * v * dt, 0.6); a.ph += (30 * v * dt) / a.L; };

  const spawn = s => {
    const a = { id: s.id, s, x: 0, y: 0, z: 0, yaw: rr(-3.14, 3.14), nx: 0, ny: 1, nz: 0, L: len(s.z), st: 'graze', t: rr(0.5, 7), ph: rnd() * 6, w: 0, g: 1, sw: 0, tw: 0, bend: 0, b0: 0.08 + 0.14 * s.seed, sh: rr(0, 2), wt: 0, wv: 0, wy: 0, mt: s.mate ? s.mate.t : -1, mo: s.moult || -1, gl: 0, lod: 1, d: 99 };
    const m = !L.fresh && s.a < 0.6 && A.get(s.ma);
    if (m) { const c = Math.cos(m.yaw), q = -Math.sin(m.yaw); a.x = m.x - c * m.L * 0.12; a.z = m.z - q * m.L * 0.12; a.y = m.y - m.L * 0.05; m.shake = 1; const t = spot(); const r = rr(1.2, 4), o = rr(0, 6.28); swimTo(a, inX(a.x + Math.cos(o) * r, 1), null, inZ(a.z + Math.sin(o) * r, 0.9), 2.6, 'graze'); void t; }
    else { const front = L.fresh && s.z > 0.3; let p = spot(); if (front) p = [inX(rr(-0.33, 0.33) * gr.w, 1), inZ(rr(-0.14, 0.42) * gr.d, 0.9)]; a.x = p[0]; a.z = p[1]; a.y = footing(a, a.x, a.z) + 0.15 * a.L; a.nx = ny.x; a.ny = ny.y; a.nz = ny.z; if ((V.lay.perch || []).length && rnd() < (s.z < 0.3 ? 0.5 : 0.22)) { a.p = pickPerch(a); if (a.p) { a.st = 'perch'; a.t = rr(3, 20); const q = a.p; a.x = q.x; a.y = q.y; a.z = q.z; } } }
    return a;
  };
  const pickPerch = a => { const P = V.lay.perch; if (!P || !P.length) return null; let b = null, bd = 1e9; for (let i = 0; i < 9; i++) { const p = P[Math.floor(rnd() * P.length)]; if (p.by && A.has(p.by) && A.get(p.by).p === p) continue; if (a.s.z < 0.3 && p.k !== 'moss' && p.k !== 'carpet' && p.k !== 'bush' && rnd() < 0.55) continue; const d = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) * rr(0.6, 1.4) - (p.z > 0 ? 3 : 0); if (d < bd) { bd = d; b = p; } } if (b) b.by = a.id; return b; };

  function swimTo(a, x, y, z, v, after) {
    a.st = 'swim'; a.sx = a.x; a.sy = a.y; a.sz = a.z; a.ex = x; a.ez = z; a.ey = y === null ? V.height(x, z) + 0.17 * a.L : y; const d = Math.hypot(x - a.x, a.ey - a.y, z - a.z); a.T = d / v + 0.35; a.u = 0; a.arc = clamp(d * 0.16, 0.25, 3.4) * rr(0.6, 1.5) * Math.sqrt(a.L / 3); a.after = after; a.wb = rr(0, 6.28);
    if (after !== 'perch') a.p = null; if (after !== 'eat') a.f = 0;
  }
  const walkTo = (a, x, z, v, after) => { a.st = 'walk'; a.tx = x; a.tz = z; a.v = v; a.after = after; a.t = Math.hypot(x - a.x, z - a.z) / v + 3; a.p = null; if (after !== 'eat') a.f = 0; };

  /* ---------- quyết định ---------- */
  const seat = (a, f) => { const leaf = f.R > 1.5, q = rr(0, 6.28); if (leaf) { const t = rr(-0.62, 0.62) * f.R * 2, o = rr(-1, 1) * f.R * 0.62, c = Math.cos(f.r), s = Math.sin(f.r); a.fx = f.x + t * c + o * s; a.fz = f.z - t * s + o * c; a.fy = Math.atan2(-(f.z - a.fz), f.x - a.fx) + rr(-0.9, 0.9); } else { const r = 0.42 * a.L + f.R + (f.n > 9 ? 0.45 * a.L : 0) + rr(-0.1, 0.3); a.fx = f.x + Math.cos(q) * r; a.fz = f.z - Math.sin(q) * r; a.fy = wrap(q + Math.PI) + rr(-0.25, 0.25); } a.fx = inX(a.fx, 0.9); a.fz = inZ(a.fz, 0.8); };
  /* chọn chỗ ăn thoáng nhất quanh miếng mồi */
  const roomy = (a, f) => { let b = null, bd = -1; const O2 = []; A.forEach(o => { if (o !== a && o.f === f.id) O2.push(o); }); for (let i = 0; i < 9; i++) { seat(a, f); let m = 9; for (const o of O2) m = Math.min(m, Math.hypot(o.fx - a.fx, o.fz - a.fz) / ((a.L + o.L) * 0.5)); if (m > bd) { bd = m; b = [a.fx, a.fz, a.fy]; } } a.fx = b[0]; a.fz = b[1]; a.fy = b[2]; };
  const goFood = (a, f) => { roomy(a, f); a.f = f.id; const d = Math.hypot(a.fx - a.x, a.fz - a.z), hi = a.y - V.height(a.x, a.z) > a.L * 0.7; if (d > 6 || hi) swimTo(a, a.fx, null, a.fz, rr(5, 8) * Math.sqrt(a.L / 3), 'eat'); else walkTo(a, a.fx, a.fz, rr(1.6, 2.8) * Math.sqrt(a.L / 3), 'eat'); };
  let ruts = [], rest = 0;
  function think(a, s) {
    const k = Math.sqrt(a.L / 3), baby = s.z < 0.3; let p = rnd();
    if (ruts.length && s.sex === 'M' && s.z > 0.8 && rnd() < 0.9) { const f = A.get(ruts[Math.floor(rnd() * ruts.length)]); if (f) { swimTo(a, inX(f.x + rr(-7, 7), 1), V.height(f.x, f.z) + rr(1, 7), inZ(f.z + rr(-5, 5), 1), rr(9, 14), 'think'); return; } }
    if (foods.size && rnd() < clamp(0.12 + (1 - s.s) * 1.15, 0.1, 0.93)) { let b = null, bd = 1e9; foods.forEach(f => { if (!f.land || f.n >= f.cap) return; const d = Math.hypot(f.x - a.x, f.z - a.z) * rr(0.5, 1.5); if (d < bd) { bd = d; b = f; } }); if (b && (bd < 14 || rnd() < 0.7)) { goFood(a, b); return; } }
    if (p < (baby ? 0.4 : s.e ? 0.32 : 0.2) + rest * 0.2) { const q = pickPerch(a); if (q) { a.p = q; swimTo(a, q.x, q.y + 0.15 * a.L * q.ny, q.z, rr(4, 6.5) * k, 'perch'); return; } }
    p = rnd(); if (a.p || p > 0.86 - rest * 0.55) { const t = spot(), y = rest > 0.5 && rnd() < 0.5 ? V.height(t[0], t[1]) + rr(3, 9) : null; swimTo(a, t[0], y, t[1], rr(4, 7.5) * k, y ? 'think' : 'graze'); return; }
    for (let i = 0; i < 6; i++) { const q = a.yaw + rr(-1.2, 1.2) * (i ? 1.6 : 1), d = rr(1.2, 5.5) * k, x = a.x + Math.cos(q) * d, z = a.z - Math.sin(q) * d; if (Math.abs(x) > gr.w / 2 - 1 || Math.abs(z) > gr.d / 2 - 0.9) continue; if (Math.abs(V.height(x, z) - V.height(a.x, a.z)) > d * 1.1) continue; walkTo(a, x, z, rr(0.8, 2) * k, 'graze'); return; }
    const t = spot(); swimTo(a, t[0], null, t[1], rr(4, 7) * k, 'graze');
  }
  const settle = (a, s) => { const q = a.after; if (q === 'eat' && foods.has(a.f)) { a.st = 'eat'; a.t = rr(7, 24) * (1.3 - 0.6 * s.s); } else if (q === 'perch' && a.p) { a.st = 'perch'; a.t = rr(6, 26); a.py = a.yaw + rr(-0.6, 0.6); } else if (q === 'think') think(a, s); else { a.st = 'graze'; a.t = rr(2, 9) * (s.e ? 1.4 : 1); a.f = 0; } };

  function live(a, s, dt) {
    a.s = s; const l = (a.L = len(s.z)), k = Math.sqrt(l / 3); a.t -= dt; let walk = 0, graze = 0, swim = 0, bend = a.b0 + (s.e ? 0.1 : 0);
    /* sự kiện từ bộ mô phỏng */
    if (s.mate && s.mate.t !== a.mt) { a.mt = s.mate.t; const m = A.get(s.mate.by); if (m && S.t - s.mate.t < 0.3) { m.st = 'mount'; m.on = a.id; m.t = 5.5; m.p = null; m.f = 0; if (a.st !== 'perch') a.st = 'graze'; a.t = 6.2; a.wt = 0; a.sh = 9; } }
    if (s.moult && s.moult !== a.mo) { a.mo = s.moult; if (S.t - s.moult < 0.2) { a.shell = { x: a.x, y: a.y, z: a.z, yaw: a.yaw, nx: a.nx, ny: a.ny, nz: a.nz }; a.st = 'dart'; a.u = 0; a.p = null; a.f = 0; a.v = 17; } }
    if (a.st === 'graze') {
      graze = 1; a.sh -= dt; if (a.sh < 0) { a.sh = rr(0.7, 3.4); a.wy = a.yaw + rr(-0.6, 0.6); a.wv = rnd() < 0.6 ? rr(0.25, 0.8) * k : 0; a.wt = rr(0.35, 1.1); }
      if (a.wt > 0) { a.wt -= dt; const d = steer(a, a.wy, 1.3, dt); step(a, a.wv, dt); walk = clamp(a.wv / k + (d > 0.05 ? 0.5 : 0), 0, 0.8); a.ph += (d > 0.05 ? 5 : 0) * dt; } else a.tw *= 1 - Math.min(1, dt * 4);
      stand(a, dt); bend += 0.05 * Math.sin(time * 0.7 + a.s.seed * 40); if (a.t < 0) think(a, s);
    } else if (a.st === 'walk') {
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), e = steer(a, Math.atan2(-dz, dx), 2.6, dt), v = a.v * (e > 1 ? 0.25 : 1) * clamp(1.25 - Math.max(0, ny.s || 0) * 0.5, 0.35, 1.15); step(a, v, dt); walk = 1; graze = 0.25; stand(a, dt);
      if (d < 0.32 * k + 0.05 || a.t < 0) settle(a, s); else if (ny.s > 1.25 && rnd() < dt * 2) { const t = [a.tx, a.tz]; swimTo(a, t[0], null, t[1], 4 * k, a.after); }
    } else if (a.st === 'swim') {
      const x0 = a.x, y0 = a.y, z0 = a.z; a.u = Math.min(1, a.u + dt / a.T); const u = a.u, e = u < 0.5 ? mix(u, 2 * u * u, 0.55) : mix(u, 1 - 2 * (1 - u) * (1 - u), 0.55), b = Math.sin(Math.PI * u); a.x = mix(a.sx, a.ex, e) + Math.sin(a.wb + u * 5) * 0.35 * b; a.z = mix(a.sz, a.ez, e) + Math.cos(a.wb + u * 4) * 0.35 * b; a.x = inX(a.x, 0.6); a.z = inZ(a.z, 0.5);
      let y = mix(a.sy, a.ey, e) + a.arc * Math.sin(Math.PI * Math.pow(u, 0.85)); const g = V.height(a.x, a.z) + 0.15 * l; if (y < g + 0.3 * b) y = g + 0.3 * b; a.y = Math.min(mix(a.y, y, 1 - Math.exp(-dt * 16)), U.uWaterY.value - 0.6);
      const vx = a.x - x0, vz = a.z - z0, vh = Math.hypot(vx, vz); if (vh > 1e-4) steer(a, Math.atan2(-vz, vx), 5.5, dt); const pt = clamp(Math.atan2(a.y - y0, vh + 1e-4) * 0.75, -0.75, 0.8) * smooth(0, 0.1, u) * smooth(1, 0.82, u), c = Math.cos(a.yaw), q = -Math.sin(a.yaw), kk = 1 - Math.exp(-dt * 7); a.nx += (-c * Math.sin(pt) - a.nx) * kk; a.ny += (Math.cos(pt) - a.ny) * kk; a.nz += (-q * Math.sin(pt) - a.nz) * kk;
      swim = smooth(0, 0.1, u) * smooth(1, 0.88, u); bend = 0.04; if (u >= 1) settle(a, s);
    } else if (a.st === 'perch') {
      const p = a.p; if (!p) { think(a, s); } else { const sa = time2() * 0.95 + p.ph + p.ox * 0.5 + p.oz * 0.35, X = p.x + (Math.sin(sa) * 0.19 + Math.sin(sa * 2.3 + 1) * 0.055) * p.sw, Z = p.z + Math.cos(sa * 0.8 + p.ph) * 0.13 * p.sw, h = 0.14 * l, q = 1 - Math.exp(-dt * 8); a.x += (X + p.nx * h - a.x) * q; a.y += (p.y + p.ny * h - a.y) * q; a.z += (Z + p.nz * h - a.z) * q; a.nx += (p.nx * 0.85 - a.nx) * q * 0.6; a.ny += (Math.max(p.ny, 0.35) - a.ny) * q * 0.6; a.nz += (p.nz * 0.85 - a.nz) * q * 0.6; steer(a, a.py === undefined ? a.yaw : a.py, 0.8, dt); if (rnd() < dt * 0.25) a.py = a.yaw + rr(-0.7, 0.7); graze = 1; if (a.t < 0) think(a, s); }
    } else if (a.st === 'eat') {
      const f = foods.get(a.f); if (!f) { a.st = 'graze'; a.t = rr(1, 4); a.f = 0; } else { f.c++; const e = steer(a, a.fy, 2.2, dt), dx = a.fx - a.x, dz = a.fz - a.z; const q = 1 - Math.exp(-dt * 2.5); a.x += dx * q; a.z += dz * q; walk = clamp(Math.hypot(dx, dz) * 1.5 + e, 0, 0.8); a.ph += walk * 7 * dt; const y = footing(a, a.x, a.z), on = f.R > 1.5 && Math.hypot(a.x - f.x, a.z - f.z) < f.R ? Math.max(y, f.y + 0.28) : y; stand(a, dt, on); graze = 1; if (rnd() < dt * 0.22) { roomy(a, f); if (f.R <= 1.5) { a.fx = mix(a.fx, a.x, 0.6); a.fz = mix(a.fz, a.z, 0.6); a.fy = Math.atan2(-(f.z - a.z), f.x - a.x) + rr(-0.3, 0.3); } } if (a.t < 0) { if (s.s < 0.9) a.t = rr(5, 12); else { a.f = 0; think(a, s); } } }
    } else if (a.st === 'dart') {
      a.u += dt / 0.55; const q = Math.max(0, 1 - a.u), c = Math.cos(a.yaw), z = -Math.sin(a.yaw), v = a.v * q; a.x = inX(a.x - c * v * dt, 0.7); a.z = inZ(a.z - z * v * dt, 0.6); a.y = Math.min(a.y + v * 0.4 * dt, U.uWaterY.value - 0.6); bend = 1.75 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, a.u * 1.15))), 0.7); swim = 0.7; if (a.u >= 1) { const r = rr(2, 6), o = rr(0, 6.28); swimTo(a, inX(a.x + Math.cos(o) * r, 1), null, inZ(a.z + Math.sin(o) * r, 0.9), 5, 'graze'); }
    } else if (a.st === 'mount') {
      const f = A.get(a.on); if (!f || a.t < 0) { a.st = 'dart'; a.u = 0.1; a.v = 14; } else { const c = Math.cos(f.yaw), z = -Math.sin(f.yaw), q = 1 - Math.exp(-dt * 6), h = 0.115 * f.L + 0.09 * l; a.x += (f.x + f.nx * h - c * 0.06 * l - a.x) * q; a.y += (f.y + f.ny * h - a.y) * q; a.z += (f.z + f.nz * h - z * 0.06 * l - a.z) * q; steer(a, f.yaw + 0.12 * Math.sin(time * 5), 7, dt); a.nx += (f.nx - a.nx) * q; a.ny += (f.ny - a.ny) * q; a.nz += (f.nz - a.nz) * q; swim = 0.35; bend = 0.3 + 0.25 * Math.sin(time * 9); graze = 0.6; f.t = Math.max(f.t, a.t + 0.5); }
    }
    const q = 1 - Math.exp(-dt * 9); a.w += (walk - a.w) * q; a.g += (graze - a.g) * q; a.sw += (swim - a.sw) * q; a.bend += (bend - a.bend) * (1 - Math.exp(-dt * (a.st === 'dart' ? 40 : 6))); if (a.st !== 'walk' && a.st !== 'swim' && a.st !== 'graze') a.tw *= 1 - Math.min(1, dt * 3);
  }
  /* cách vẽ nhẹ giữ cây đứng yên, tép đậu trên cây cũng phải theo */
  const time2 = () => (V.lite.on ? V.lite.ts : U.uTime.value);

  /* ---------- thức ăn ---------- */
  const LEAF = { leaf: 0, almond: 1, spinach: 2 }, PC = { pellet: [0.16, 0.12, 0.045], color: [0.40, 0.085, 0.03], snow: [0.62, 0.55, 0.40], powder: [0.50, 0.42, 0.26] };
  const geoC = {}, nLeaf = (k, i) => geoC[k + i] || (geoC[k + i] = W.F[k](THREE, i * 7 + 3));
  const crumbs = (k, n, sd) => { const r = W.rng(sd), P = [], N = [], C = [], I = [], ico = new THREE.IcosahedronGeometry(1, 1), p = ico.attributes.position, fine = k === 'powder', c = PC[k]; for (let j = 0; j < n; j++) { const s = fine ? 0.05 + r() * 0.05 : k === 'snow' ? 0.18 + r() * 0.14 : 0.25 + r() * 0.05, q = r() * 6.28, R = fine ? Math.sqrt(r()) * 3.4 : j ? 0.35 + Math.sqrt(r()) * 0.22 * Math.sqrt(n) * 1.7 : 0, x = Math.cos(q) * R, z = Math.sin(q) * R, f = k === 'snow' ? 0.4 : 0.85, b = 0.75 + r() * 0.5, o = P.length / 3; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)), e = 1 + (r() - 0.5) * 0.16; P.push(x + (p.getX(i) / l) * s * e, s * f + (p.getY(i) / l) * s * f * e, z + (p.getZ(i) / l) * s * e); N.push(p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); C.push(c[0] * b, c[1] * b, c[2] * b); I.push(o + i); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
  L.foodMesh = (k, id, n) => { const g = new THREE.Group(); if (LEAF[k] !== undefined) { for (let i = 0; i < Math.min(3, n); i++) { const m = new THREE.Mesh(nLeaf(k, (id + i) % 3), V.foodMat(LEAF[k], (id % 17) + i * 3)); m.material.userData.own = 1; m.castShadow = m.receiveShadow = true; if (i) { m.position.set(i * 1.9 - 1, 0.12 * i, i * 1.3 - 1.4); m.rotation.y = i * 2.1; } g.add(m); } } else { const m = new THREE.Mesh(crumbs(k, k === 'powder' ? 70 : Math.min(14, 3 + n * 2), id), V.matl.rock); m.castShadow = m.receiveShadow = true; g.add(m); } return g; };
  function food(dt) {
    foods.forEach(f => { f.seen = 0; f.n = f.c; f.c = 0; });
    tk.food.forEach(o => {
      let f = foods.get(o.id);
      if (!f) { const lf = LEAF[o.k] !== undefined; f = { id: o.id, x: inX(o.x * gr.w, lf ? 2.4 : 1), z: inZ(o.z * gr.d, lf ? 2 : 1), r: o.r, R: lf ? 2.5 : o.k === 'powder' ? 1.4 : 0.35, n: 0, c: 0, cap: lf ? 9 : 15, g: L.foodMesh(o.k, o.id, o.n), k: o.k, lf }; f.y0 = gr.at(f.x, f.z); f.y0 = Math.max(V.height(f.x, f.z), f.y0 + 0.5) - (lf ? 0.05 : 0.12); f.land = L.fresh || o.a > 0.12; f.y = f.land ? f.y0 : U.uWaterY.value; f.g.position.set(f.x, f.y, f.z); f.g.rotation.y = o.r; f.g.traverse(m => m.layers.set(3)); grp.add(f.g); foods.set(o.id, f); }
      f.seen = 1; if (!f.land) { const v = f.lf ? 4.2 : o.k === 'powder' ? 3.2 : 8.5; f.y -= v * dt; f.g.position.y = f.y; if (f.lf) { const q = (f.y - f.y0) * 0.55, k = clamp((f.y - f.y0) / 3, 0, 1); f.g.position.x = f.x + Math.sin(q) * 1.3 * k; f.g.rotation.z = Math.sin(q + 1) * 0.35 * k; f.g.rotation.x = Math.cos(q * 0.8) * 0.25 * k; } if (f.y <= f.y0) { f.y = f.y0; f.land = true; f.g.position.set(f.x, f.y, f.z); f.g.rotation.x = f.g.rotation.z = 0; if (f.lf) tilt(f); call(f); } }
      else if (L.fresh && f.lf) tilt(f);
      const e = clamp(1 - o.u / o.u0, 0, 1); f.g.children.forEach(m => { if (m.material.userData.u) m.material.userData.u.uE.value = e; else m.scale.setScalar(Math.max(0.35, Math.cbrt(1 - e * 0.96))); });
    });
    foods.forEach((f, id) => { if (!f.seen) { grp.remove(f.g); f.g.children.forEach(m => { if (m.material.userData.own) m.material.dispose(); else m.geometry.dispose(); }); foods.delete(id); } });
  }
  const tilt = f => { const H = V.height, e = 1.4, sx = (H(inX(f.x + e, 0.4), f.z) - H(inX(f.x - e, 0.4), f.z)) / (2 * e), sz = (H(f.x, inZ(f.z + e, 0.4)) - H(f.x, inZ(f.z - e, 0.4))) / (2 * e), n = new THREE.Vector3(-clamp(sx, -0.6, 0.6), 1, -clamp(sz, -0.6, 0.6)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); f.g.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.r).premultiply(q); };
  /* mùi thức ăn lan ra: con ở gần và đang đói tới trước */
  const call = f => { A.forEach(a => { if (a.st === 'mount' || a.st === 'dart' || a.st === 'eat') return; const d = Math.hypot(a.x - f.x, a.z - f.z); if (rnd() < 1.15 - a.s.s * 0.75) { a.t = Math.min(a.t, 0.4 + d * 0.13 + rr(0, 2.6)); } }); };
  L.startle = (x, z, r) => { A.forEach(a => { const d = Math.hypot(a.x - x, a.z - z); if (d < r && a.st !== 'dart' && a.st !== 'mount') { a.yaw = Math.atan2(-(z - a.z), x - a.x); a.st = 'dart'; a.u = 0; a.v = 20; a.p = null; a.f = 0; } }); };

  /* ---------- vỏ lột, xác tép ---------- */
  const lay = (map, o, side) => { let e = map.get(o.id); if (e) return e; const a = side ? null : A.get(o.by), h = !side && a && a.shell; const sd = W.rng(o.id * 17 + 5), l = len(o.z); if (h) { e = Object.assign({ L: l, seed: 0.3 }, h); e.y0 = V.height(e.x, e.z); a.shell = null; } else { const p = side && A.get(o.id), x = p ? p.x : inX((sd() - 0.5) * gr.w * 0.8, 1), z = p ? p.z : inZ((sd() - 0.4) * gr.d * 0.8, 1); e = { x, z, y: p ? p.y : V.height(x, z), yaw: p ? p.yaw : sd() * 6, nx: 0, ny: 1, nz: 0, L: l, seed: sd(), look: p && p.s }; e.y0 = V.height(x, z); } const q = sd() * 6.28; if (side) { e.tx = Math.cos(q) * 0.96; e.tz = Math.sin(q) * 0.96; e.ty = 0.28; } else { e.tx = Math.cos(q) * 0.55; e.tz = Math.sin(q) * 0.55; e.ty = 0.8; } map.set(o.id, e); return e; };
  const sink = (e, dt, h) => { const t = V.height(e.x, e.z) + h * e.L; e.y = Math.max(t, e.y - 2.6 * dt); const k = 1 - Math.exp(-dt * 1.3); e.nx += (e.tx - e.nx) * k; e.ny += (e.ty - e.ny) * k; e.nz += (e.tz - e.nz) * k; };

  /* ---------- ghi thuộc tính vẽ ---------- */
  const put = (M, a, o) => {
    const i = M.n++; const il = 1 / Math.hypot(a.nx, a.ny, a.nz), nx = a.nx * il, n1 = a.ny * il, nz = a.nz * il; let dx = Math.cos(a.yaw), dy = 0, dz = -Math.sin(a.yaw); const k = dx * nx + dz * nz; dx -= nx * k; dy = -n1 * k; dz -= nz * k; const l = 1 / (Math.hypot(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l; const s = a.L, e = M.m.instanceMatrix.array, j = i * 16;
    e[j] = dx * s; e[j + 1] = dy * s; e[j + 2] = dz * s; e[j + 3] = 0; e[j + 4] = nx * s; e[j + 5] = n1 * s; e[j + 6] = nz * s; e[j + 7] = 0; e[j + 8] = (dy * nz - dz * n1) * s; e[j + 9] = (dz * nx - dx * nz) * s; e[j + 10] = (dx * n1 - dy * nx) * s; e[j + 11] = 0; e[j + 12] = a.x; e[j + 13] = a.y; e[j + 14] = a.z; e[j + 15] = 1;
    const t = M.at, q = i * 4; for (const n in o) { const r = t[n].array, v = o[n]; r[q] = v[0]; r[q + 1] = v[1]; r[q + 2] = v[2]; r[q + 3] = v[3]; }
  };
  const O = { iA: [0, 0, 0, 0], iB: [0, 0, 0, 0], iC: [0, 0, 0, 0], iD: [0, 0, 0, 0], iE: [0, 0, 0, 0] };
  const colorOf = s => (s.c ? clamp(0.35 + ((s.z - G.COLOR_Z) / 0.12) * 0.65, 0.35, 1) : 0.05 + 0.1 * smooth(0.18, 0.28, s.z));
  const dress = (o, s, a, fan) => { const k = T3.look(s.st); o.iA[0] = a.ph; o.iA[1] = a.w; o.iA[2] = a.g; o.iA[3] = a.sw; o.iB[0] = a.bend; o.iB[1] = a.tw; o.iB[2] = k.type; o.iB[3] = s.seed; o.iC[0] = k.a[0]; o.iC[1] = k.a[1]; o.iC[2] = k.a[2]; o.iC[3] = s.q; o.iD[0] = k.b[0]; o.iD[1] = k.b[1]; o.iD[2] = k.b[2]; o.iD[3] = colorOf(s); o.iE[0] = 0; o.iE[1] = s.sex === 'F' && !s.e && s.z > 0.8 ? smooth(0.3, 0.95, s.sad) : 0; const m = s.moult && S ? (S.t - s.moult) / 0.4 : 9; o.iE[2] = m < 1 && m >= 0 ? -(1 - m) : a.gl; o.iE[3] = fan; return k; };
  L.dress = dress; L.O = O;
  const eggsOf = (o, s, k) => { const e = s.e; o.iC[0] = k.egg[0]; o.iC[1] = k.egg[1]; o.iC[2] = k.egg[2]; o.iD[3] = e.p; o.iE[3] = 58 * (e.p < 1 ? 1 : e.n / Math.max(1, e.n0)); }; L.eggsOf = eggsOf;
  const flush = M => { M.m.count = M.n; if (M.n) { M.m.instanceMatrix.needsUpdate = true; for (const k in M.at) M.at[k].needsUpdate = true; } M.m.visible = M.n > 0; };

  const near = [];
  function draw(dt) {
    all.forEach(M => (M.n = 0)); L.mat.envMapIntensity = 0.9 * mix(0.55, 1, V.env); const cp = V.cam.position; lodT -= dt;
    if (lodT < 0) { lodT = 0.35; near.length = 0; A.forEach(a => { a.d = Math.hypot(a.x - cp.x, a.y - cp.y, a.z - cp.z); const px = a.L / (a.d * U.uPx.value); a.lod = V.lite.on && px < (A.size > 30 ? 190 : A.size > 14 ? 130 : 0) ? 2 : 1; if (px > (V.lite.on ? 270 : 75)) near.push(a); }); near.sort((a, b) => a.d - b.d); const n = V.lite.on ? 5 : V.q.level === 0 ? 14 : V.q.level === 1 ? 28 : MAX0; for (let i = 0; i < near.length && i < n; i++) near[i].lod = 0; }
    A.forEach(a => {
      if (L.hide === a.id) return; const s = a.s, e = s.e; a.gl += ((L.sel === a.id ? 0.5 + 0.25 * Math.sin(time * 4) : 0) - a.gl) * Math.min(1, dt * 5); a.shake = Math.max(0, (a.shake || 0) - dt * 0.7);
      const fan = e ? clamp(0.35 + 0.65 * smooth(0.55, 0.9, Math.sin(time * 0.6 + s.seed * 30)) + a.shake, 0, 1.4) : 0; const k = dress(O, s, a, fan); if (a.lod === 0 && m0.n < MAX0) put(m0, a, O); else { const M = a.lod === 2 ? m2 : m1; if (M.n < MAX1) put(M, a, O); }
      const E = V.lite.on && a.lod ? mf : me; if (e && E.n < MAXE && a.L / (a.d * U.uPx.value) > 22) { eggsOf(O, s, k); put(E, a, O); }
    });
    tk.dead.forEach(o => { const e = lay(dead, o, true); sink(e, dt, 0.075); const s = e.look; const k = T3.look(s ? s.st : 'crs'); O.iA.fill(0); O.iB[0] = 0.55; O.iB[1] = 0.1; O.iB[2] = k.type; O.iB[3] = e.seed; for (let i = 0; i < 3; i++) { O.iC[i] = k.a[i]; O.iD[i] = k.b[i]; } O.iC[3] = 0.4; O.iD[3] = 1; O.iE[0] = 2; O.iE[1] = O.iE[2] = O.iE[3] = 0; if (m1.n < MAX1) put(m1, e, O); });
    tk.shells.forEach(o => { const e = lay(shells, o, false); sink(e, dt, 0.1); O.iA.fill(0); O.iB[0] = 0.42; O.iB[1] = 0; O.iB[2] = 1; O.iB[3] = e.seed; O.iC.fill(0.8); O.iD.fill(0.9); O.iD[3] = 1; O.iE[0] = 1; O.iE[1] = O.iE[2] = O.iE[3] = 0; if (ms.n < MAXS) put(ms, e, O); });
    if (tick % 200 === 0) { [[shells, tk.shells], [dead, tk.dead]].forEach(([m, l]) => m.forEach((e, id) => { if (!l.some(o => o.id === id)) m.delete(id); })); }
    all.forEach(flush);
  }
  const cell = new Map();
  function apart() {
    cell.clear(); A.forEach(a => { if (a.st === 'swim' || a.st === 'perch' || a.st === 'mount' || a.st === 'dart') return; const k = Math.floor(a.x / 3) * 1000 + Math.floor(a.z / 3); let c = cell.get(k); if (!c) cell.set(k, (c = [])); for (const b of c) { const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 0.01, m = (a.L + b.L) * 0.24; if (d < m) { const p = ((m - d) / d) * 0.06, wa = b.L / (a.L + b.L); a.x = inX(a.x + dx * p * wa, 0.7); a.z = inZ(a.z + dz * p * wa, 0.6); b.x = inX(b.x - dx * p * (1 - wa), 0.7); b.z = inZ(b.z - dz * p * (1 - wa), 0.6); } } c.push(a); });
  }

  L.update = (s, t, dt) => {
    S = s; if (t !== tk || !gr) L.reset(t); tick++; time += dt; ruts = []; const c = t.cf && t.cf[t.sp]; rest = c ? clamp((0.62 - c.c) * 2, 0, 1) : 0;
    food(dt); t.shrimp.forEach(x => { let a = A.get(x.id); if (!a) { a = spawn(x); A.set(x.id, a); } a.k = tick; if (x.rut > 0) ruts.push(x.id); });
    if (L.fresh) { L.fresh = false; }
    t.shrimp.forEach(x => live(A.get(x.id), x, dt)); if (tick % 2) apart();
    draw(dt); A.forEach((a, id) => { if (a.k !== tick && a.k < tick) A.delete(id); });
  };
  /* ---------- cho máy quay và giao diện ---------- */
  L.target = 0; const F = { x: 0, y: 0, z: 0, L: 3, yaw: 0 };
  L.focus = () => { const a = A.get(L.target); if (!a) return null; F.x = a.x; F.y = a.y; F.z = a.z; F.L = a.L; F.yaw = a.yaw; F.st = a.st; return F; };
  L.pick = (px, py) => { let b = 0, bd = 1e9; A.forEach(a => { const p = V.project(a.x, a.y, a.z); if (p[2] > 1) return; const w = a.L / (Math.max(1, a.d) * U.uPx.value * V.q.dpr), d = Math.hypot(p[0] - px, p[1] - py) / Math.max(24, w * 0.55); if (d < 1 && d * (1 + a.d * 0.01) < bd) { bd = d; b = a.id; } }); return b; };
  L.where = id => { const a = A.get(id); return a ? V.project(a.x, a.y, a.z) : null; };
  L.state = id => { const a = A.get(id); return a ? a.st : ''; };
})(typeof window !== 'undefined' ? window : globalThis);
