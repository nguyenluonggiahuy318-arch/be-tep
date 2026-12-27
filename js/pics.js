/* Chân dung tép và hình 3D cho cửa hàng: vẽ nhờ lên góc canvas chính rồi chép ra, trước khi vẽ cảnh. */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {}), T3 = G.T3, W = G.W, V = G.View, P = (G.Pics = {});
  let THREE, R, sc, cam, body, eggs, bg, ready = false, U2, pivot, key, rim, hemi;
  const cache = new Map(), queue = [];
  const init = () => {
    if (ready) return true; if (!V.ok) return false; THREE = V.THREE; R = V.R; sc = new THREE.Scene(); sc.environment = V.scene.environment; cam = new THREE.PerspectiveCamera(22, 1.6, 0.05, 400);
    U2 = Object.assign({}, V.U, { uPx: { value: 0.002 }, uCausK: { value: 0 }, uGlow: { value: 1 }, uBack: { value: new THREE.Color(0.34, 0.5, 0.56) }, uSunC: { value: new THREE.Color(1, 0.97, 0.9) }, uHazeK: { value: 0 }, uWaterY: { value: 1e4 } });
    const mk = (geo, mat) => { const at = T3.attrs(THREE, geo, 1), m = new THREE.InstancedMesh(geo, mat, 1); m.frustumCulled = false; sc.add(m); return { m, at }; };
    const mt = T3.material(THREE, U2); mt.envMapIntensity = 1.05; mt.customProgramCacheKey = () => 'shrimpP'; body = mk(T3.geometry(THREE, 0), mt); const em = T3.eggMaterial(THREE, U2); em.customProgramCacheKey = () => 'eggP'; eggs = mk(T3.eggGeometry(THREE), em);
    key = new THREE.DirectionalLight('#fff6e8', 3.4); key.position.set(-0.5, 1.4, 1.1); rim = new THREE.DirectionalLight('#a9dcea', 2.4); rim.position.set(0.5, 0.7, -1.4); hemi = new THREE.HemisphereLight('#e6f2f4', '#5a4434', 1.1); sc.add(key, rim, hemi);
    bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: 'varying vec2 u; uniform vec3 a,b; void main(){ float d=length((u-vec2(.5,.62))*vec2(1.05,1.25)); vec3 c=mix(a,b,smoothstep(.02,.78,d)); gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/180.,1.); }' })); bg.frustumCulled = false; bg.renderOrder = -100; sc.add(bg);
    pivot = new THREE.Group(); sc.add(pivot); return (ready = true);
  };
  const plate = (a, b) => { bg.material.uniforms.a.value.set(a).convertLinearToSRGB(); bg.material.uniforms.b.value.set(b).convertLinearToSRGB(); };
  /* vẽ vào góc dưới trái của canvas chính rồi chép sang canvas 2D */
  const shoot = (ctx, w, h) => {
    const cv = R.domElement, k = R.getPixelRatio(), W2 = Math.min(w, cv.width), H2 = Math.min(h, cv.height), ex = R.toneMappingExposure; R.toneMappingExposure = 0.86; R.setScissorTest(true); R.setScissor(0, 0, W2 / k, H2 / k); R.setViewport(0, 0, W2 / k, H2 / k); cam.aspect = w / h; cam.updateProjectionMatrix(); R.render(sc, cam); ctx.drawImage(cv, 0, cv.height - H2, W2, H2, 0, 0, w, h); R.setScissorTest(false); R.setViewport(0, 0, cv.width / k, cv.height / k); R.toneMappingExposure = ex;
  };
  const pose = { ph: 0, w: 0, g: 1, sw: 0, bend: 0.14, tw: 0, gl: 0 };
  const set = (M, o, yaw, roll) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll || 0, yaw, 0, 'YXZ')); M.m.setMatrixAt(0, m); M.m.instanceMatrix.needsUpdate = true; for (const n in o) { M.at[n].array.set(o[n], 0); M.at[n].needsUpdate = true; } };
  /* s: con tép; o: {yaw, wide} */
  P.draw = (cv2, s, o) => {
    if (!init()) return false; o = o || {}; const ctx = cv2.getContext('2d'), L = G.View.life, w = cv2.width, h = cv2.height; pivot.visible = false; body.m.visible = true; plate(o.a || '#2f4a50', o.b || '#15100d');
    const yaw = o.yaw === undefined ? -0.42 : o.yaw; pose.bend = 0.12 + 0.12 * (s.seed || 0.5) + (s.e ? 0.08 : 0); pose.ph = 0; pose.w = 0; pose.g = o.still ? 0.4 : 1; const k = L.dress(L.O, s, pose, s.e ? 0.5 : 0); if (L.O.iE[2] < 0) L.O.iE[2] *= 0.6; set(body, L.O, yaw); eggs.m.visible = !!s.e; if (s.e) { L.eggsOf(L.O, s, k); set(eggs, L.O, yaw); }
    const span = o.span || (o.tight ? 1.22 : 1.62), cx = o.tight ? 0.03 : 0.16, a = w / h, d = span / 2 / (Math.tan((cam.fov * Math.PI) / 360) * a); cam.position.set(cx * Math.cos(yaw) + 0, 0.09 + d * 0.13, d); cam.lookAt(cx * Math.cos(yaw), o.tight ? -0.005 : 0.012, 0); U2.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h; shoot(ctx, w, h); return true;
  };
  const day = fn => { const U = V.U, sv = [], put = (n, v) => { sv.push([U[n], U[n].value]); U[n].value = v; }; put('uCausK', 0); put('uAlg', 0); put('uMulm', 0); put('uWaterY', 1e4); put('uBack', U2.uBack.value); put('uSunC', new THREE.Color(1, 0.97, 0.9)); put('uHazeK', 0); put('uTime', 2.2); const M = V.matl, ev = {}, base = { leaf: 0.4, vein: 0.45, rock: 0.45, bark: 0.4, gear: 0.9, sponge: 0.25, glass: 2.2 }; for (const n in base) { ev[n] = M[n].envMapIntensity; M[n].envMapIntensity = base[n]; } const lc = M.lamp.color.clone(); M.lamp.color.setRGB(1, 1, 1); try { fn(); } finally { sv.forEach(([u, v]) => { u.value = v; }); for (const n in ev) M[n].envMapIntensity = ev[n]; M.lamp.color.copy(lc); } };
  const frame = (o, pitch, yaw, pad) => { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), t = Math.tan((cam.fov * Math.PI) / 360), w = Math.hypot(z.x, z.z) * 0.92, h = z.y * Math.cos(pitch) + z.z * Math.sin(pitch), d = Math.max(h / 2 / t, w / 2 / t / cam.aspect) * (pad || 1.12) + z.z * 0.4; cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * Math.cos(pitch) * d); cam.lookAt(c); };
  const thing = (cv2, make, pitch, yaw, pad) => { if (!init()) return false; const ctx = cv2.getContext('2d'); body.m.visible = eggs.m.visible = false; pivot.visible = true; plate('#6d97a0', '#26383d'); cam.aspect = cv2.width / cv2.height; const o = make(); pivot.add(o); pivot.updateMatrixWorld(true); frame(o, pitch, yaw, pad); day(() => shoot(ctx, cv2.width, cv2.height)); pivot.remove(o); o.traverse(m => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); }); return true; };
  const mesh = (g, m, x, y, z) => { const e = new THREE.Mesh(g, m); e.position.set(x || 0, y || 0, z || 0); return e; };
  const grp = (...a) => { const g = new THREE.Group(); a.forEach(x => g.add(x)); return g; };
  const paint = g => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.16), 3)); return g; };
  const MAKE = {
    d: k => [() => { const B = W.D[k](THREE, 13 + k.length); return mesh(B.geo, B.veins ? V.matl.vein : V.matl[B.mat]); }, k === 'floater' ? 0.5 : k === 'carpet' || k === 'dish' ? 0.42 : 0.16, 0.3],
    f: k => [() => V.life.foodMesh(k, 7, k === 'pellet' || k === 'color' || k === 'snow' ? 6 : 1), 0.75, 0.35, k === 'powder' ? 1 : 1.15],
    e: k => { const [t, l] = k.split('.'), n = +l, E = W.E, M = V.matl; return [() => t === 'filter' ? (n < 2 ? grp(mesh(E.sponge(THREE, 24, 1), M.sponge), mesh(E.pipe(THREE, 13, 1), M.glass), ...(n ? [mesh(E.sponge(THREE, 24, 0.82), M.sponge, 4.4)] : [])) : n === 2 ? grp(mesh(paint(E.hob(THREE, 24, 1)), M.gear)) : grp(mesh(E.lily(THREE, 16), M.glass), mesh(paint(E.chiller(THREE)), M.gear, 9, 0, -3)))
      : t === 'heater' ? grp(mesh(paint(E.heater(THREE, 20, n)), M.gear)) : t === 'cooler' ? (n < 2 ? grp(mesh(paint(E.fanBody(THREE)), M.gear), mesh(paint(E.fanBlade(THREE)), M.gear)) : grp(mesh(paint(E.chiller(THREE)), M.gear))) : grp(mesh(paint(E.lamp(THREE, 40, n)), M.gear), (() => { const p = mesh(new THREE.PlaneGeometry([0.34, 0.72, 0.86][n] * 37, [1.7, 3.6, 5.4][n]), M.lamp, 0, -0.37, 0); p.rotation.x = Math.PI / 2; return p; })()), t === 'light' ? -0.38 : 0.12, t === 'cooler' && n < 2 ? 0.35 : 0.5]; }
  };
  /* P.url('s:crs:3', cb): trả ảnh ngay nếu đã có, chưa có thì xếp hàng */
  P.url = (k, cb) => { const c = cache.get(k); if (c) return c; if (!queue.some(q => q.k === k)) queue.push({ k, cb }); return ''; };
  const render = k => {
    const cv2 = document.createElement('canvas'), a = k.split(':'), t = a[0]; cv2.width = t === 's' ? 216 : 200; cv2.height = t === 's' ? 128 : 160;
    if (t === 's') { const st = a[1], gi = +a[2] || 0, stg = a[3], q = [0.1, 0.28, 0.44, 0.6, 0.78, 0.94][gi], s = { st, q, seed: 0.37, z: stg === 'b' ? 0.2 : stg === 'j' ? 0.5 : 1, c: stg === 'b' ? 0 : 1, sex: 'M', sad: 0 }; if (stg === 'e') { s.sex = 'F'; s.e = { p: 0.4, n: 1, n0: 1 }; } if (!P.draw(cv2, s, { tight: 1, yaw: -0.3, still: 1 })) return ''; } else { const m = MAKE[t](a[1]); if (!thing(cv2, m[0], m[1], m[2], m[3])) return ''; }
    return cv2.toDataURL('image/jpeg', 0.86);
  };
  P.live = null; let lt = 0;
  P.run = dt => {
    if (!V.ok || V.lost) return false; let used = false;
    for (let i = 0; i < 2 && queue.length; i++) { const q = queue.shift(); let u = ''; try { u = render(q.k); } catch (e) { console.warn('pic', q.k, e.message); u = 'data:,'; } if (u) { cache.set(q.k, u); q.cb && q.cb(q.k, u); used = true; } }
    if (P.live && P.live.cv.isConnected) { lt += dt; P.live.t += dt; if (lt > (V.lite.on ? 0.12 : 0.03)) { lt = 0; const o = P.live, t = o.t; if (!o.drag) o.yaw += (-0.42 + 0.34 * Math.sin(t * 0.45) - o.yaw) * Math.min(1, dt * 3); U2.uTime = V.U.uTime; P.draw(o.cv, o.s, { yaw: o.yaw }); used = true; } }
    return used;
  };
})(typeof window !== 'undefined' ? window : globalThis);
