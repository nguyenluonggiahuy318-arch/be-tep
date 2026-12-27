/* Cách vẽ nhẹ, cho máy mà trình duyệt phải vẽ 3D bằng CPU, hoặc khi người chơi chọn mức Nhẹ.
   Cảnh đứng yên (sỏi, đá, lũa, cây, nước, kính) được vẽ kỹ một lần rồi cất thành "tấm nền", gồm cả màu lẫn độ sâu.
   Mỗi hình sau đó chỉ dán tấm nền ra, phủ vân sáng, tia nắng và bóng tép, rồi vẽ tép, mồi, bọt khí.
   Máy quay di chuyển thì các tấm nền có sẵn được chiếu lại theo độ sâu, trong lúc tấm mới được vẽ dần từng ô. */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {}), V = G.View, N = V.lite;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), clock = () => root.performance.now(), median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  let THREE, R, scene, cam, U, goal, qc, qs, quad, ws, warp, ss, shade, mm, tile = null, mid = null, M = null, S = null, tk = null;
  /* F: tấm nét, khớp từng điểm ảnh với góc nhìn đang đứng. F0: tấm cũ đang mờ dần đi. wide: các tấm thô nhưng rộng hơn khung hình */
  let F = null, F0 = null, fade = 1, span = 1, job = null, ver = 0, soft = 0, cast = 0, shadeKey = '', due = false, tick = 0, side = 4;
  const wide = [], spare = [], dirty = new Set(), dyn = new Map(), SUN = [-0.34, 1, 0.42], MARGIN = 0.17;
  N.ts = 2.2; /* cây trong tấm nền đứng yên ở thời điểm này */

  /* ---------- vật liệu ---------- */
  const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
  /* vân sáng nhân theo phần được chiếu thẳng (alpha), tia nắng cộng thêm */
  const BLEND = 'gl_FragColor=vec4(c.rgb*(1.+c.a*(g.a*2.-1.))+g.rgb,1.);';
  N.init = () => {
    THREE = V.THREE; R = V.R; scene = V.scene; cam = V.cam; U = V.U; mm = new THREE.Matrix4(); goal = new THREE.PerspectiveCamera(); qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sh = (u, vs, fs, o) => new THREE.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false }, o)), v = (...n) => Object.fromEntries(n.map(k => [k, { value: null }]));
    /* chiếu lại: lưới thô đẩy từng nút về đúng chỗ của nó trong không gian để đoán, rồi mỗi điểm ảnh tự dò lại theo độ sâu cho mép vật khỏi răng cưa */
    const wv = `uniform highp sampler2D d; uniform mat4 m; uniform vec2 e; varying vec2 u; void main(){ u=position.xy; vec2 s=clamp(u,e,1.-e); float z=textureLod(d,s,0.).x; gl_Position=m*vec4(u*2.-1.,z*2.-1.,1.); /* phông ở xa vô tận không được lọt ra ngoài tầm nhìn */ gl_Position.z=min(gl_Position.z+.0002*gl_Position.w,.99998*gl_Position.w); }`;
    const wf = cut => `varying vec2 u; uniform sampler2D a,l; uniform highp sampler2D d; uniform mat4 m; uniform vec2 e,sz; void main(){ vec2 q=gl_FragCoord.xy/sz*2.-1., p=u, f=u; float zf=-1., ok=0., pz=1., pf=1.;
      for(int i=0;i<4;i++){ float z=texture2D(d,clamp(p,e,1.-e)).x; vec4 P=m*vec4(p*2.-1.,z*2.-1.,1.); vec2 r=(q-P.xy/P.w)*.5; if(dot(r*sz,r*sz)<.5){ ok=1.; pz=P.z/P.w; break; } if(z>zf){ zf=z; f=p; pf=P.z/P.w; } p+=r; }
      ${cut ? 'if(ok<.5){ p=f; pz=pf; } if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) discard; gl_FragDepth=min(pz*.5+.50004,.99999);' : 'if(ok<.5) p=f;'}
      /* phần chưa có trong tấm nền thì tối dần, không kéo sọc màu ở mép */ vec2 o=max(-p,p-1.); float dim=1.-.85*smoothstep(0.,.2,max(o.x,o.y));
      p=clamp(p,e,1.-e); vec4 c=texture2D(a,p), g=texture2D(l,p); ${BLEND} gl_FragColor.rgb*=dim; }`;
    const wu = () => Object.assign(v('a', 'd', 'l'), { m: { value: new THREE.Matrix4() }, e: { value: new THREE.Vector2() }, sz: { value: new THREE.Vector2() } }), st = { side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1 };
    M = {
      copy: sh(v('c', 'd'), VS, 'varying vec2 u; uniform sampler2D c; uniform highp sampler2D d; void main(){ ivec2 p=ivec2(u*vec2(textureSize(c,0))); gl_FragColor=texelFetch(c,p,0); gl_FragDepth=texelFetch(d,p,0).x; }', { depthFunc: THREE.AlwaysDepth }),
      zoom: sh(v('c', 'd'), VS, 'varying vec2 u; uniform sampler2D c; uniform highp sampler2D d; void main(){ gl_FragColor=vec4(texture2D(c,u).rgb,1.); gl_FragDepth=texture2D(d,u).x; }', { depthFunc: THREE.AlwaysDepth }),
      mix: sh(Object.assign(v('a', 'b', 'd', 'l'), { f: { value: 1 }, t: { value: new THREE.Vector4() } }), VS, `varying vec2 u; uniform sampler2D a,b,l; uniform highp sampler2D d; uniform float f; uniform vec4 t; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(a,p,0), g=texture2D(l,u); if(f<1.) c=mix(texture2D(b,u*t.xy+t.zw),c,f); ${BLEND} gl_FragDepth=texelFetch(d,p,0).x; }`, { depthFunc: THREE.AlwaysDepth }),
      only: sh(wu(), wv, wf(false), { side: THREE.DoubleSide }),
      top: sh(wu(), wv, wf(true), Object.assign({ stencilZPass: THREE.ReplaceStencilOp }, st)),
      fill: sh(wu(), wv, wf(false), Object.assign({ stencilFunc: THREE.NotEqualStencilFunc }, st)),
      light: sh({ d: { value: null }, iv: { value: new THREE.Matrix4() }, cp: { value: new THREE.Vector3() }, k: { value: 0 }, uCaus: U.uCaus, uNoise: U.uNoise, uSunW: U.uSunW, uTank: U.uTank, uWaterY: U.uWaterY, uTime: U.uTime, uC0: U.uC0, uRay: U.uRay }, VS, `varying vec2 u; uniform highp sampler2D d; uniform sampler2D uCaus,uNoise; uniform mat4 iv; uniform vec3 uSunW,uTank,uC0,cp; uniform float uWaterY,uTime,uRay,k;
        float ray(vec3 w,float z,float o,float g){ float t=(z-cp.z)/(w.z-cp.z); if(t<=0.||t>=1.) return 0.; vec3 q=mix(cp,w,t); vec2 p=vec2(q.x/uTank.x+.5,q.y/uWaterY); if(abs(p.x-.5)>.49||p.y<0.||p.y>1.) return 0.; float x=p.x*uTank.x+(1.-p.y)*uWaterY*.2;
          float a=texture2D(uNoise,vec2(x*.0125+uTime*.0035+o,uTime*.006+o)).b, b=texture2D(uNoise,vec2(x*.033-uTime*.004,o+uTime*.009)).b; return smoothstep(.46,.86,a*.62+b*.46)*pow(p.y,1.25)*smoothstep(0.,.1,p.x)*smoothstep(1.,.9,p.x)*g; }
        void main(){ vec4 p=iv*vec4(u*2.-1.,texture2D(d,u).x*2.-1.,1.); vec3 w=p.xyz/p.w; float wet=step(abs(w.x),uTank.x*.5)*step(.05-uTank.z*.5,w.z)*step(w.y,uWaterY);
          float cs=mix(1.,.52+texture2D(uCaus,(w.xz-uSunW.xz/uSunW.y*w.y)*.036).r*1.55,k*wet), r=ray(w,-.32*uTank.z,0.,1.)+ray(w,-.02*uTank.z,.37,.8)+ray(w,.26*uTank.z,.74,.55); gl_FragColor=vec4(uC0*r*.15*uRay,pow(cs,.32)*.5); }`, { depthTest: false, depthWrite: false }),
      /* bóng tép: mỗi con một ô, chỉ làm tối phần ánh sáng chiếu thẳng */
      shade: sh({ d: { value: null }, iv: { value: new THREE.Matrix4() }, vp: { value: new THREE.Matrix4() }, rt: { value: new THREE.Vector3() }, up: { value: new THREE.Vector3() }, sz: { value: new THREE.Vector2() }, uSunW: U.uSunW },
        'attribute vec4 iP; attribute vec2 iQ; uniform mat4 vp; uniform vec3 rt,up; flat varying vec4 p; flat varying vec2 q; void main(){ p=iP; q=iQ; gl_Position=vp*vec4(iP.xyz+(rt*position.x+up*position.y)*iP.w*.95,1.); }',
        `flat varying vec4 p; flat varying vec2 q; uniform highp sampler2D d; uniform mat4 iv; uniform vec2 sz; uniform vec3 uSunW; void main(){ vec2 u=gl_FragCoord.xy/sz; vec4 h=iv*vec4(u*2.-1.,texture2D(d,u).x*2.-1.,1.); vec3 e=h.xyz/h.w-p.xyz; float L=p.w, s=dot(e,uSunW); vec3 a=e-uSunW*s, f=vec3(q.x,0.,q.y); f-=uSunW*dot(f,uSunW);
          float t=clamp(dot(a,f)/dot(f,f),-.38*L,.3*L), r=length(a-f*t)/L, hh=clamp(-s/L,0.,3.); float o=(1.-smoothstep(.02,.14+.07*hh,r))*smoothstep(-.02,.10,-s/L)*(1.-.27*hh); gl_FragColor=vec4(0.,0.,0.,1.-.58*max(o,0.)); }`,
        { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor })
    };
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), M.copy); quad.frustumCulled = false; qs = new THREE.Scene(); qs.add(quad);
    /* lưới chiếu lại, có thêm viền ngoài để mép hình không hở */
    const X = 72, Y = 40, g = new THREE.BufferGeometry(), P = [], I = [], at = (i, n) => (i < 0 ? -0.6 : i > n ? 1.6 : i / n); for (let j = -1; j <= Y + 1; j++) for (let i = -1; i <= X + 1; i++) P.push(at(i, X), at(j, Y), 0); const w = X + 3; for (let j = 0; j < Y + 2; j++) for (let i = 0; i < X + 2; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); warp = new THREE.Mesh(g, M.only); warp.frustumCulled = false; ws = new THREE.Scene(); ws.add(warp);
    const b = new THREE.InstancedBufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); b.setIndex([0, 1, 2, 0, 2, 3]); b.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(200 * 4), 4)); b.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(200 * 2), 2)); shade = new THREE.Mesh(b, M.shade); shade.frustumCulled = false; ss = new THREE.Scene(); ss.add(shade);
  };

  /* ---------- tấm nền ---------- */
  const free = p => { p.rt.dispose(); p.lm.dispose(); };
  const plate = (w, h, fine) => {
    const i = spare.findIndex(p => p.w === w && p.h === h && p.fine === fine); if (i >= 0) return spare.splice(i, 1)[0]; const k = fine ? 5 : 2;
    return { w, h, fine, rt: new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h) }), lm: new THREE.WebGLRenderTarget(Math.max(120, Math.round(w / k)), Math.max(64, Math.round(h / k)), { depthBuffer: false }), vp: new THREE.Matrix4(), iv: new THREE.Matrix4(), c: new THREE.PerspectiveCamera(), at: new THREE.Vector3(), to: new THREE.Vector3() };
  };
  const give = p => { if (!p || p === F || p === F0 || wide.includes(p)) return; spare.push(p); while (spare.length > 3) free(spare.shift()); };
  const drop = () => { if (job && !job.patch) { const p = job.p; job = null; give(p); } job = null; };
  const thin = () => { const l = wide.splice(0); l.forEach(give); };
  const clear = () => { job && !job.patch && free(job.p); job = null; new Set([F, F0, ...wide, ...spare]).forEach(p => p && free(p)); F = F0 = null; wide.length = spare.length = 0; fade = 1; dirty.clear(); shadeKey = ''; };
  /* đổi bể, mất ngữ cảnh đồ họa: vẽ lại từ đầu */
  N.reset = () => { if (!THREE) return; ver++; clear(); dyn.clear(); trim(); };
  const trim = () => { if (tile) tile.dispose(); if (mid) mid.dispose(); tile = mid = null; };
  N.stale = () => { soft++; };
  /* SwiftShader chỉ dùng một nhân, bộ vẽ bằng CPU của Windows dùng mọi nhân nên phải dè hơn */
  const power = () => (V.q.soft ? (/swiftshader/i.test(V.q.gpu || '') ? 1 : 0.55) : 0.8);
  N.set = (on, pick) => {
    const s = V.q.soft, c = (s ? { low: 0.7e6, mid: 1.4e6, high: 2e6 }[pick] : 1.6e6) || 1e6; N.want = (s ? { low: 15, mid: 32, high: 44 }[pick] || 24 : 12) * power(); N.max = s ? { low: 1e6, mid: 2e6, high: 2.6e6 }[pick] || 1.9e6 : 1.9e6;
    if (N.pick !== pick || !N.on) { N.cap = c; ups = 0; } N.pick = pick;
    if (N.on && !on) { clear(); dyn.forEach((e, m) => { m.layers.enable(0); m.layers.disable(3); }); dyn.clear(); trim(); }
    if (N.on !== on && V.life && V.life.remat) V.life.remat();
    N.on = on; skip = 3; recent.length = 0;
  };
  /* ô vẽ có khử răng cưa, đủ nhỏ để mỗi lần vẽ không làm khựng máy */
  const cell = (w, h) => { if (tile && tile.width === w && tile.height === h) return; if (tile) tile.dispose(); tile = new THREE.WebGLRenderTarget(w, h, { samples: 4, stencilBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat) }); tile.isXRRenderTarget = true; /* để màu ra giống hệt khi vẽ thẳng lên màn hình */ tile.texture.colorSpace = THREE.SRGBColorSpace; tile.texture.internalFormat = 'RGBA8'; };

  /* ---------- so góc nhìn và ánh sáng ---------- */
  const vpm = (c, o) => (o || new THREE.Matrix4()).multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  /* hai góc nhìn có trùng nhau tới dưới nửa điểm ảnh không */
  const T4 = new Float64Array(4), same = (vp, iv) => { const m = mm.multiplyMatrices(vp, iv).elements; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [0.95, 0.998]) { for (let r = 0; r < 4; r++) T4[r] = m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12]; if (!(T4[3] > 0) || Math.abs(T4[0] / T4[3] - x) * V.w > 0.8 || Math.abs(T4[1] / T4[3] - y) * V.h > 0.8) return false; } return true; };
  /* máy quay k cách góc nhìn của tấm p bao xa, tính theo khoảng cách tới chỗ đang nhìn */
  const look = (k, o) => { const e = k.matrixWorld.elements; return o.set(-e[8], -e[9], -e[10]); };
  const gap = (p, k) => k.position.distanceTo(p.at) / Math.max(4, p.d) + look(k, tv).angleTo(p.to) + Math.abs(k.fov - p.fov) * 0.02;
  let tv = null, tc = null, gv = null, moved = 0;
  /* dấu ánh sáng: lệch đủ nhiều thì vẽ lại tấm nền */
  const lit = () => { const k = V.key, h = V.hemi, c = n => { const v = U[n].value; return [v.r, v.g, v.b]; }; return [k.color.r * k.intensity, k.color.g * k.intensity, k.color.b * k.intensity, h.color.r * h.intensity, h.color.b * h.intensity, ...c('uC0'), ...c('uC1'), ...c('uC2'), ...c('uBack'), ...c('uHaze'), U.uK.value, U.uHazeK.value * 2, U.uAlg.value * 2.5, U.uMulm.value * 2, U.uTur.value * 2, R.toneMappingExposure, V.waterY / 1.5, V.matl.lamp.color.r, V.matl.peb.roughness]; };
  const close = (a, b) => { for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 0.02 + 0.03 * Math.max(Math.abs(a[i]), Math.abs(b[i]))) return false; return true; };
  const fresh = p => p.ver === ver && p.soft === soft && close(p.sig, lit());

  /* ---------- vẽ tấm nền từng ô ---------- */
  const begin = (fine, size) => {
    const W = V.cv.width, H = V.cv.height; side = clamp(Math.round(Math.sqrt((W * H) / 7.5e4)), 2, 6); const tw = Math.ceil(W / side), th = Math.ceil(H / side), n = fine ? side : size || 2, p = plate(fine ? W : n * tw, fine ? H : n * th, fine), mx = fine ? 0 : V.w * MARGIN, my = fine ? 0 : V.h * MARGIN, o = goal.view;
    p.c.copy(goal); p.c.layers.set(0); Object.assign(p, { ver, soft, cols: n, rows: n, tw, th, sx: V.w, sy: V.h, ox: o.offsetX - mx, oy: o.offsetY - my, rw: V.w + 2 * mx, rh: V.h + 2 * my, fov: goal.fov, d: V.C.c.d, sig: lit(), mood: Object.assign({}, V.mood), pose: Object.assign({}, V.C.eye ? V.C.c : V.C.g) });
    p.c.setViewOffset(p.sx, p.sy, p.ox, p.oy, p.rw, p.rh); p.c.updateMatrixWorld(); vpm(p.c, p.vp); p.iv.copy(p.vp).invert(); p.at.copy(goal.position); look(goal, p.to); p.px = p.c.projectionMatrix.elements[0]; p.py = p.c.projectionMatrix.elements[5];
    if (fine) dirty.clear(); start(p, Array.from({ length: n * n }, (_, i) => i).sort((a, b) => far(a, n) - far(b, n)), false);
  };
  /* vẽ từ giữa ra, chỗ hay nhìn rõ nét trước */
  const far = (i, n) => Math.hypot((i % n) - (n - 1) / 2, ((i / n) | 0) - (n - 1) / 2 - 0.4);
  const start = (p, list, patch) => {
    cell(p.tw, p.th); job = { p, list, i: 0, patch, t0: clock() }; V.shade(p.pose); const s = V.key.shadow.camera, t = V.key.target.position, k = [t.x, t.z, s.right, ver, soft, cast].join(); if (k !== shadeKey) { shadeKey = k; due = true; }
  };

  /* vẽ một ô của tấm nền */
  const paint = () => {
    const j = job, p = j.p, i = j.list[j.i++], x = (i % p.cols) * p.tw, y = ((i / p.cols) | 0) * p.th, kx = p.rw / p.w, ky = p.rh / p.h, c = p.c, t = U.uTime.value, px = U.uPx.value, lv = p.fine ? 2 : 0;
    c.setViewOffset(p.sx, p.sy, p.ox + x * kx, p.oy + y * ky, p.tw * kx, p.th * ky); c.updateMatrixWorld();
    V.light(S, tk, 0, p.mood); U.uCausK.value = 0; U.uLite.value = 1; U.uTime.value = N.ts; U.uPx.value = V.pxOf(c, (p.h * p.sy) / p.rh); V.dress(c, lv); V.pebbles(c, lv || -1, U.uPx.value, true);
    /* bản đồ bóng phải vẽ cùng ô nền, vì lượt vẽ tép chỉ thấy mỗi tép */ if (due) { due = false; R.shadowMap.needsUpdate = true; }
    R.autoClear = true; R.setRenderTarget(tile); R.render(scene, c);
    U.uLite.value = 0; U.uTime.value = t; U.uPx.value = px; V.light(S, tk, 0);
    M.copy.uniforms.c.value = tile.texture; M.copy.uniforms.d.value = tile.depthTexture; quad.material = M.copy; p.rt.viewport.set(x, p.h - y - p.th, p.tw, p.th); R.autoClear = false; R.setRenderTarget(p.rt); R.render(qs, qc); R.setRenderTarget(null); R.autoClear = true;
    if (j.i >= j.list.length) finish();
  };
  const finish = () => {
    const j = job, p = j.p, now = clock(); job = null; if (p.fine) dyn.forEach((e, m) => { if (e.base && e.t < j.t0) { m.layers.disable(3); dyn.delete(m); } }); if (j.patch) return;
    if (!p.fine) { wide.unshift(p); while (wide.length > 2) { const o = wide.pop(); if (o !== F0) give(o); } return; }
    /* cùng góc nhìn thì chuyển mờ dần sang tấm mới: từ thô sang nét thì nhanh, ánh sáng đổi theo giờ thì chậm */
    const o = F, q = wide.find(w => w.ver === ver && gap(w, goal) < 0.002); F = p; if (F0 && F0 !== o) { const z = F0; F0 = null; give(z); }
    if (o && o.w === p.w && o.h === p.h && same(o.vp, p.iv)) { F0 = o; fade = 0; span = clamp((now - (o.born || 0)) / 1000, 0.7, 4); } else { F0 = q || null; fade = q ? 0 : 1; span = 0.3; if (o) give(o); } p.born = now;
  };

  /* ---------- cây cảnh bị dời: vẽ như vật động cho tới khi tấm nền có nó ---------- */
  const ball = m => { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); m.updateMatrixWorld(); return new THREE.Sphere().copy(g.boundingSphere).applyMatrix4(m.matrixWorld); };
  const mark = m => {
    cast++; if (job && !job.patch) drop(); thin(); if (!F) return; const s = ball(m), c = s.center, r = s.radius * 1.1 + 0.6, h = Math.max(0, c.y - V.ground.base), v = new THREE.Vector4();
    [[c.x, c.y, c.z, r], [c.x - SUN[0] * h, c.y - h, c.z - SUN[2] * h, r]].forEach(a => { v.set(a[0], a[1], a[2], 1).applyMatrix4(F.vp); const w = v.w; let x0 = 0, x1 = 1, y0 = 0, y1 = 1; if (w > a[3] * 1.2) { const X = v.x / w, Y = v.y / w, rx = (a[3] * F.px) / (w - a[3]), ry = (a[3] * F.py) / (w - a[3]); x0 = (X - rx + 1) / 2; x1 = (X + rx + 1) / 2; y0 = (1 - Y - ry) / 2; y1 = (1 - Y + ry) / 2; }
      for (let j = 0; j < F.rows; j++) for (let i = 0; i < F.cols; i++) if (x1 > (i * F.tw) / F.w && x0 < ((i + 1) * F.tw) / F.w && y1 > (j * F.th) / F.h && y0 < ((j + 1) * F.th) / F.h) dirty.add(j * F.cols + i); });
  };
  N.lift = m => { const e = dyn.get(m); if (!e || e.base) mark(m); dyn.delete(m); };
  N.put = m => { if (!F && !wide.length) return; m.layers.disable(0); m.layers.enable(3); dyn.set(m, { t: clock(), base: false }); };
  const settle = () => { const t = clock(); dyn.forEach((e, m) => { if (!m.parent) dyn.delete(m); else if (!e.base && t - e.t > 500) { e.base = true; e.t = t; m.layers.enable(0); mark(m); } }); };

  /* ---------- nhịp vẽ và độ nét ---------- */
  let base = 0, had = 0, kind = 0, bank = 40, skip = 3, ups = 0;
  const recent = [], cost = [[], []], est = k => (cost[k].length ? median(cost[k]) : 60), MIN = 0.5e6;
  /* mỗi hình vẽ xong được đo một lần: hình có vẽ ô nền và hình không có được tính riêng */
  N.done = ms => {
    if (skip > 0) { skip--; return; } if (had) { const c = clamp((ms - base) / had, 1, 900), l = cost[kind]; bank -= (Math.min(c, 250) - est(kind)) * had; l.push(c); if (l.length > 7) l.shift(); return; }
    recent.push(ms); if (recent.length > 9) recent.shift(); base = median(recent); if (recent.length < 9) return;
    /* nặng quá thì giảm độ nét, dư sức thì tăng, ít lần thôi vì mỗi lần phải vẽ lại nền */
    const full = V.q.dpr >= Math.min(root.devicePixelRatio || 1, 2) - 0.001; let c = N.cap; if (base > N.want * 1.3) { c = Math.max(MIN, c * clamp(N.want / base, 0.55, 0.85)); ups = 3; } else if (base < N.want * 0.55 && !full && ups < 3) { ups++; c = Math.min(N.max, c * 1.45); } if (Math.abs(c - N.cap) > 1000) { N.cap = c; recent.length = 0; skip = 2; V.requal(); }
  };
  N.wait = (hot, idle, away) => { const s = V.q.soft, fps = away ? 6 : idle ? 10 : s ? (hot ? 24 : 15) : hot ? 45 : 30; return Math.max(1000 / fps, base / ((away ? 0.08 : idle ? 0.16 : hot ? 0.5 : 0.38) * power())); };

  /* ---------- một hình ---------- */
  /* chọn việc vẽ nền tiếp theo và phần thời gian dành cho nó */
  let part = 0.3;
  const plan = () => {
    const W = V.cv.width, H = V.cv.height, still = clock() - moved > 180, hit = F && F.ver === ver && F.w === W && F.h === H && same(gv, F.iv), near = p => p && p.ver === ver && gap(p, goal) < 0.035;
    if (job) { if (job.patch ? job.p !== F : job.p.fine ? !same(gv, job.p.iv) : gap(job.p, goal) > 0.6) drop(); if (job) return; }
    if (!hit && !near(F) && !wide.some(near)) { part = 0.55; return begin(false); }
    if (!hit && still) { part = 0.6; return begin(true); }
    if (!hit || F0) return; if (dirty.size) { part = 0.42; const l = [...dirty]; dirty.clear(); return start(F, l, true); }
    if (!fresh(F)) { part = 0.09; return begin(true); }
    /* máy rảnh: chuẩn bị sẵn tấm rộng, để lúc xoay bể có ngay phần ngoài mép */
    if (still && !dyn.size && !wide.some(p => near(p) && p.soft === soft && close(p.sig, lit()))) { part = 0.09; begin(false); }
  };
  N.frame = (s, t, dt) => {
    S = s; tk = t; tick++; had = 0; tv = tv || new THREE.Vector3(); tc = tc || new THREE.Color(); R.shadowMap.autoUpdate = false; V.goal(goal, clamp((est(0) * 4) / 400, 0.1, 0.6)); const g = vpm(goal); if (!gv || !g.elements.every((x, i) => Math.abs(x - gv.elements[i]) < 1e-4)) { moved = clock(); gv = g; }
    settle(); if (!F && !wide.length) { drop(); begin(false); while (job) paint(); had = 0; skip = Math.max(skip, 1); bank = 0; } else if (!N.hold) plan();
    if (job) { kind = job.p.fine ? 1 : 0; const e = est(kind); bank = Math.min(bank + dt * 1000 * (V.q.away ? Math.min(part, 0.06) : part) * power(), 60); while (job && bank > 0) { paint(); had++; bank -= e; if ((had + 1) * e > 36) break; } } else bank = Math.min(bank + dt * 40, 45);
    if (fade < 1) { fade = Math.min(1, fade + dt / span); if (fade === 1) { const o = F0; F0 = null; give(o); } }
    compose();
  };
  /* tình trạng, để thử nghiệm và báo trong Cài đặt */
  N.info = () => ({ on: N.on, base: +base.toFixed(1), tileMs: [+est(0).toFixed(0), +est(1).toFixed(0)], cap: Math.round(N.cap), fine: exact(), size: F ? F.w + 'x' + F.h : '', job: job ? (job.patch ? 'vá ' : job.p.fine ? 'nét ' : 'rộng ') + job.i + '/' + job.list.length : '', calm: !job && !dirty.size && !dyn.size, wide: wide.length, fade: +fade.toFixed(2) });
  N.peek = () => ({ F, F0, wide, job, M, tile });
  const exact = () => !!(F && F.ver === ver && F.w === V.cv.width && F.h === V.cv.height && same(vpm(cam), F.iv));
  /* ảnh chụp: vẽ xong hẳn tấm nền ở độ nét cao rồi mới ghép */
  N.shot = (s, t) => {
    S = s; tk = t; const cap = N.cap, f = F, f0 = F0, w = wide.splice(0), a = fade; drop(); F = F0 = null; fade = 1; N.cap = Math.max(cap, 2.1e6); V.requal(); goal.copy(cam); goal.setViewOffset(V.w, V.h, 0, 0, V.w, V.h); goal.updateMatrixWorld(); begin(true); while (job) paint(); compose(true); if (F) { free(F); } F = f; F0 = f0; fade = a; wide.push(...w); gv = null;
    return () => { N.cap = cap; V.requal(); skip = 2; };
  };

  const compose = snap => {
    const W = V.cv.width, H = V.cv.height, vp = vpm(cam); if (snap || tick % 2) V.caus(U.uTime.value); R.autoClear = false;
    if (F && F.ver === ver && F.w === W && F.h === H && (snap || same(vp, F.iv))) {
      glow(F); const u = M.mix.uniforms, o = F0 || F; u.a.value = F.rt.texture; u.b.value = o.rt.texture; u.t.value.set(o.sx / o.rw, o.sy / o.rh, (o.sx * MARGIN) / o.rw, (o.sy * MARGIN) / o.rh); if (o.fine) u.t.value.set(1, 1, 0, 0); u.d.value = F.rt.depthTexture; u.l.value = F.lm.texture; u.f.value = F0 ? fade : 1; quad.material = M.mix; R.setRenderTarget(null); R.render(qs, qc);
    } else {
      /* tấm gần góc nhìn nhất vẽ trước, tấm kế lấp chỗ hở */
      const L = [F, ...wide].filter(p => p && p.ver === ver).map(p => [gap(p, cam) - (p.fine ? 0.03 : 0), p]).sort((a, b) => a[0] - b[0]), a = L[0], b = a[0] > 0.004 || a[1].fine ? L[1] : null; glow(a[1]); if (b) glow(b[1]);
      /* máy vẽ bằng CPU: đang xoay thì vẽ khung nhỏ hơn rồi phóng ra cho kịp */
      const k = V.q.soft ? 0.64 : 1, w = Math.round(W * k), h = Math.round(H * k); if (k < 1 && (!mid || mid.width !== w || mid.height !== h)) { if (mid) mid.dispose(); mid = new THREE.WebGLRenderTarget(w, h, { stencilBuffer: true, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat) }); }
      R.setRenderTarget(k < 1 ? mid : null); const cc = R.getClearColor(tc), ca = R.getClearAlpha(); R.setClearColor(U.uHaze.value.clone().multiplyScalar(0.12), 1); R.clear(); R.setClearColor(cc, ca); layer(a[1], vp, b ? M.top : M.only, w, h); if (b) layer(b[1], vp, M.fill, w, h);
      if (k < 1) { M.zoom.uniforms.c.value = mid.texture; M.zoom.uniforms.d.value = mid.depthTexture; quad.material = M.zoom; R.setRenderTarget(null); R.render(qs, qc); }
    }
    /* tép, mồi, bọt khí */
    const bg = scene.background; scene.background = null; cam.layers.set(3); R.render(scene, cam); cam.layers.enable(0); cam.layers.enable(4); scene.background = bg; R.autoClear = true;
  };
  const layer = (p, vp, m, w, h) => { const u = m.uniforms; u.a.value = p.rt.texture; u.d.value = p.rt.depthTexture; u.l.value = p.lm.texture; u.m.value.multiplyMatrices(vp, p.iv); u.e.value.set(0.5 / p.w, 0.5 / p.h); u.sz.value.set(w, h); warp.material = m; R.render(ws, qc); };
  /* bản đồ sáng cỡ nhỏ của một tấm nền: vân sáng, tia nắng, bóng tép */
  const glow = p => {
    const l = M.light.uniforms; l.d.value = p.rt.depthTexture; l.iv.value.copy(p.iv); l.cp.value.copy(p.at); l.k.value = U.uCausK.value; quad.material = M.light; R.setRenderTarget(p.lm); R.render(qs, qc);
    const g = shade.geometry, a = g.attributes.iP, b = g.attributes.iQ; let n = 0; V.life.agents.forEach(s => { if (n >= 200) return; const o = n * 4; a.array[o] = s.x; a.array[o + 1] = s.y; a.array[o + 2] = s.z; a.array[o + 3] = s.L; b.array[n * 2] = Math.cos(s.yaw); b.array[n * 2 + 1] = -Math.sin(s.yaw); n++; }); g.instanceCount = n; if (!n) return; a.needsUpdate = b.needsUpdate = true;
    const u = M.shade.uniforms, e = p.c.matrixWorld.elements; u.d.value = p.rt.depthTexture; u.iv.value.copy(p.iv); u.vp.value.copy(p.vp); u.rt.value.set(e[0], e[1], e[2]); u.up.value.set(e[4], e[5], e[6]); u.sz.value.set(p.lm.width, p.lm.height); R.render(ss, qc);
  };
})(typeof window !== 'undefined' ? window : globalThis);
