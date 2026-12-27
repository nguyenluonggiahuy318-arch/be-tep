/* Cảnh bể 3D: ánh sáng, nước, kính, nền, cây, thiết bị và máy quay. Đơn vị: cm. */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {}), W = G.W, T3 = G.T3;
  const V = (G.View = { ok: false });
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let THREE, R, scene, cam, cv, TK = null, GR = null, key, hemi, rim, matl = {}, noise;
  let Lay = null; /* nhóm dựng theo bể */
  const N = (V.lite = { on: false, cap: 1.2e6 }); /* cách vẽ nhẹ, xem lite.js */
  const U = (V.U = {});
  const SUN = [-0.34, 1, 0.42];

  /* ---------- shader dùng chung cho cây, đá, gỗ, sỏi ---------- */
  const HEADF = `#include <common>
  varying vec3 vWp; varying vec3 vLp; uniform float uTime; uniform sampler2D uCaus; uniform float uCausK; uniform sampler2D uNoise; uniform float uAlg; uniform float uMulm; uniform float uWaterY; uniform vec3 uBack; uniform vec3 uSunW; uniform vec3 uSunC; uniform vec3 uHaze; uniform float uHazeK; uniform vec3 uTank; uniform float uDim; uniform float uLite;`;
  const patch = (m, k) => {
    m.onBeforeCompile = s => {
      for (const n of ['uTime', 'uCaus', 'uCausK', 'uNoise', 'uAlg', 'uMulm', 'uWaterY', 'uBack', 'uSunW', 'uSunC', 'uHaze', 'uHazeK', 'uTank', 'uLM', 'uLMax', 'uLite']) s.uniforms[n] = U[n];
      s.uniforms.uDim = { value: k.dim || 1 };
      if (m.userData.u) Object.assign(s.uniforms, m.userData.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vWp; varying vec3 vLp; uniform float uTime; ${k.sway || k.uv ? 'attribute vec4 aS; varying vec4 vS;' : ''} ${k.peb ? 'flat varying float vId; attribute float aId;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${k.sway ? SWAY : ''} ${k.sway || k.uv ? 'vS=aS;' : ''} vLp=transformed;
        #ifdef USE_INSTANCING
          vWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz; ${k.peb ? 'vId=aId;' : ''}
        #else
          vWp=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif`);
      let f = s.fragmentShader.replace('#include <common>', (k.food && N.on ? '#undef SHADOWMAP_TYPE_PCF_SOFT\n' : '') + HEADF + (k.sway || k.uv ? 'varying vec4 vS;' : '') + (k.peb ? 'flat varying float vId; uniform sampler2D uLM; uniform float uLMax;' : '') + (k.food ? 'uniform float uE; uniform float uSeed; uniform float uKind;' : ''));
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wn=normalize((vec4(vNormal,0.)*viewMatrix).xyz); float sunV=1.,aoV=1.,rgh=roughness; vec2 bg=vec2(0.);` + (k.peb ? PEB : k.rock ? ROCK : k.food ? FOOD : k.leaf ? 'aoV=mix(.34,1.,smoothstep(-.3,4.2,vLp.y)); sunV=mix(.55,1.,smoothstep(-.3,2.4,vLp.y));' + (k.vein ? VEIN : '') : ''));
      f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rgh,.05,1.);');
      f = f.replace('#include <normal_fragment_maps>', k.peb || k.rock ? `#include <normal_fragment_maps>
        { vec3 an=abs(wn); vec3 bw=an.y>.6?vec3(bg.x,0.,bg.y):(an.x>an.z?vec3(0.,bg.y,bg.x):vec3(bg.x,bg.y,0.)); normal=normalize(normal-(viewMatrix*vec4(bw,0.)).xyz); }` : '#include <normal_fragment_maps>');
      f = f.replace('#include <aomap_fragment>', `
        float und=step(vWp.y,uWaterY); float ca=texture2D(uCaus,(vWp.xz-uSunW.xz/uSunW.y*vWp.y)*.036).r; float cs=mix(1.,.52+ca*1.55,uCausK*und);
        reflectedLight.directDiffuse*=cs*sunV; reflectedLight.directSpecular*=cs*sunV; reflectedLight.indirectDiffuse*=aoV; reflectedLight.indirectSpecular*=aoV;
        ${k.leaf ? 'float lit=max(dot(-normalize(normal),normalize((viewMatrix*vec4(uSunW,0.)).xyz)),0.); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.12,1.05,.55)*(uBack*.13+uSunC*.30*lit*cs)*aoV;' : ''}`);
      f = f.replace('#include <opaque_fragment>', `
        float hz=clamp((uTank.z*.5-vWp.z)/uTank.z,0.,1.); hz*=hz*uHazeK*und; outgoingLight=mix(outgoingLight,uHaze,hz); outgoingLight*=uDim;
        #include <opaque_fragment>
        /* vẽ tấm nền: kênh alpha ghi phần ánh sáng chiếu thẳng, để vân sáng và bóng tép phủ lên sau chỉ tác động đúng chỗ được chiếu */
        if(uLite>.5){ vec3 lw=vec3(.3,.6,.1); gl_FragColor.a=clamp(dot(reflectedLight.directDiffuse+reflectedLight.directSpecular,lw)*(1.-hz)*uDim/(dot(outgoingLight,lw)+1e-4),0.,1.)*und; }`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'tep' + JSON.stringify(k) + (k.food && N.on ? 1 : 0);
    m.userData.k = k; return m;
  };
  const SWAY = `{ vec3 o0=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; float sa=uTime*.95+aS.y+o0.x*.5+o0.z*.35; transformed.x+=(sin(sa)*.19+sin(sa*2.3+1.)*.055)*aS.x; transformed.z+=cos(sa*.8+aS.y)*.13*aS.x; }`;
  const PEB = `
    { float sd=fract(sin(vId*12.9898+.7)*43758.5453); vec3 ap=abs(vLp); vec2 pu=(ap.y>max(ap.x,ap.z)?vLp.xz:(ap.x>ap.z?vLp.zy:vLp.xy))*.33+vec2(sd*17.,sd*5.3); vec4 nz=texture2D(uNoise,pu),nf=texture2D(uNoise,pu*2.9+.37);
      vec3 c=diffuseColor.rgb*(.55+.92*nz.b); c=mix(c,c*1.9+.012,smoothstep(.56,.76,nf.a)*.5); c*=mix(1.,.45,smoothstep(.55,.78,1.-nf.b)*.8);
      float up=smoothstep(.15,.85,wn.y); vec4 ng=texture2D(uNoise,vWp.xz*.031);
      c=mix(c,vec3(.045,.10,.02)*(.6+nz.b),smoothstep(1.02-uAlg,1.3-uAlg*.7,ng.b+.22*nz.b)*up*.8);
      c=mix(c,vec3(.15,.105,.06)*(.6+.8*nf.b),smoothstep(1.04-uMulm*.7,1.2-uMulm*.62,ng.a*.45+ng.b*.65)*up*.85);
      diffuseColor.rgb=c; bg=(nz.rg-.5)*1.25+(nf.rg-.5)*.7; rgh=roughness*(.72+.5*nz.b);
      vec4 lm=texture2D(uLM,vec2(vWp.x/uTank.x+.5,.5-vWp.z/uTank.z)); float dep=lm.b*uLMax-vWp.y, wall=smoothstep(.45,1.5,dep);
      sunV=mix(lm.r,.0,wall); aoV=mix(mix(.12,1.,lm.g),.62*exp(-max(dep-.8,0.)*.3),wall); diffuseColor.rgb*=mix(1.,.8,wall); }`;
  const ROCK = `
    { vec3 an=abs(wn); vec2 pu=(an.y>.6?vWp.xz:(an.x>an.z?vWp.zy:vWp.xy))*.1; vec4 nz=texture2D(uNoise,pu),nf=texture2D(uNoise,pu*3.7+.21);
      vec3 c=diffuseColor.rgb*(.62+.76*nz.b); c*=mix(1.,.5,smoothstep(.56,.8,1.-nf.b)*.7); c=mix(c,c*1.6+.01,smoothstep(.6,.8,nf.a)*.35);
      float up=smoothstep(.1,.9,wn.y); c=mix(c,vec3(.05,.12,.025),smoothstep(.95-uAlg,1.3-uAlg*.7,nz.b*.6+nf.b*.4+up*.25)*(.35+.55*up)); c=mix(c,vec3(.15,.105,.06),uMulm*.5*up*smoothstep(.45,.7,nf.b));
      diffuseColor.rgb=c; bg=(nz.rg-.5)*.9+(nf.rg-.5)*1.1; rgh=roughness*(.8+.4*nz.b); aoV=mix(.55,1.,smoothstep(-.7,.5,wn.y)); }`;
  const VEIN = `
    { float a=abs(vS.w), mid=smoothstep(.09,.0,a), sv=abs(fract(vS.z*7.-a*1.7)-.5), ve=max(mid,smoothstep(.13,.0,sv)*.5*(1.-a*.4)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+vec3(.012,.02,.0),ve*.55); rgh=roughness*(1.-.15*ve); }`;
  /* lá thức ăn: gân, đốm và lỗ do tép gặm */
  const FOOD = `
    { float t=vS.z,q=vS.w,a=abs(q); vec4 n1=texture2D(uNoise,vec2(t*.42,q*.2)+uSeed*.17),n2=texture2D(uNoise,vec2(t*1.3,q*.62)+uSeed*.31);
      float mid=smoothstep(.055,.02,a*(1.2-.4*t)), sv=abs(fract(t*6.5-a*1.25)-.5), side=smoothstep(.075,.02,sv)*(1.-smoothstep(.8,1.,a)), fine=smoothstep(.62,.8,1.-abs(n2.a-.5)*2.)*.3, vein=max(mid,side*.85);
      vec3 c,vc; if(uKind<.5){ c=mix(vec3(.075,.21,.018),vec3(.20,.42,.045),n1.b*.7+.3*t); vc=vec3(.50,.66,.20); } else if(uKind<1.5){ c=mix(vec3(.16,.062,.02),vec3(.34,.155,.05),n1.b); c*=mix(1.,.4,smoothstep(.6,.75,n2.b)); vc=vec3(.42,.22,.09); } else { c=mix(vec3(.03,.12,.018),vec3(.09,.25,.03),n1.b); vc=vec3(.34,.5,.16); }
      c=mix(c,c*1.25,fine); c=mix(c,vc,vein*.72);
      float e=uE, m=n1.b*.55+n2.b*.45, edge=smoothstep(.7,1.,a)*.16; m=smoothstep(.22,.78,m)*.92+.08+vein*.5-edge; float cut=e*1.12;
      if(m<cut) discard; float rimc=smoothstep(cut+.1,cut,m)*step(.02,e); c=mix(c,uKind>.5&&uKind<1.5?vec3(.05,.02,.01):vec3(.16,.17,.05),rimc*.75);
      if(vS.z==0.&&vS.w==0.) c=vc*.8; diffuseColor.rgb=c; rgh=.5; }`;

  const swayDepth = () => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY); }; m.customProgramCacheKey = () => 'swayDepth'; return m; };

  /* ---------- khởi tạo ---------- */
  V.init = (canvas, three, opt) => {
    THREE = V.THREE = three; cv = canvas; opt = opt || {};
    const tp = THREE.ShaderChunk.tonemapping_pars_fragment;
    if (tp.indexOf('tepTone') < 0) THREE.ShaderChunk.tonemapping_pars_fragment = tp.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
      vec3 CustomToneMapping(vec3 color){ /* tepTone */ vec3 x=max(color*toneMappingExposure,0.); vec3 y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); float l=dot(y,vec3(.2126,.7152,.0722)); return clamp(mix(vec3(l),y,1.1),0.,1.); }`);
    Q.soft = slowGL(); try { R = V.R = new THREE.WebGLRenderer({ canvas, antialias: !Q.soft, powerPreference: 'default', alpha: false }); } catch (e) { return false; }
    R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = 0.82; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.info.autoReset = true;
    scene = V.scene = new THREE.Scene(); scene.background = new THREE.Color('#07090b');
    cam = V.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 700);
    noise = W.noiseTexture(THREE);
    Object.assign(U, {
      uTime: { value: 0 }, uPx: { value: 0.001 }, uCaus: { value: null }, uCausK: { value: 1 }, uGlow: { value: 1 }, uNoise: { value: noise }, uAlg: { value: 0 }, uMulm: { value: 0 }, uWaterY: { value: 20 },
      uBack: { value: new THREE.Color(0.6, 0.75, 0.8) }, uSunW: { value: new THREE.Vector3(...SUN).normalize() }, uSunC: { value: new THREE.Color(1, 1, 1) }, uHaze: { value: new THREE.Color(0.3, 0.5, 0.55) }, uHazeK: { value: 0.3 },
      uTank: { value: new THREE.Vector3(36, 24, 24) }, uLM: { value: null }, uLMax: { value: 8 }, uK: { value: 1 }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uTur: { value: 0 }, uRay: { value: 1 }, uNight: { value: 0 }, uLite: { value: 0 }
    });
    key = new THREE.DirectionalLight('#fff', 3.2); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0007; key.shadow.normalBias = 0.035; scene.add(key, key.target);
    hemi = new THREE.HemisphereLight('#dff0f4', '#5a4636', 1); scene.add(hemi);
    rim = new THREE.DirectionalLight('#cfe8ee', 0.9); rim.position.set(0.25, 0.55, -1).multiplyScalar(60); scene.add(rim);
    /* lớp 0: cảnh đứng yên; lớp 3: tép, mồi, bọt khí; lớp 4: tia nắng. Cách vẽ nhẹ vẽ riêng từng lớp. */
    cam.layers.enable(3); cam.layers.enable(4); [key, hemi, rim].forEach(l => l.layers.enable(3)); V.key = key; V.hemi = hemi; V.cv = cv;
    environment(); caustics(); materials(); room(); V.lite && V.lite.init();
    V.ok = true; V.quality(opt.q || 'auto'); V.life && V.life.init(V, THREE);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); V.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { V.lost = false; Q.busy = false; /* ảnh vẽ sẵn trong card đồ họa đã mất, phải vẽ lại */ environment(); if (Lay) { Lay.peb.forEach(P => { P.hi.instanceMatrix.array.set(P.M); P.hi.instanceMatrix.needsUpdate = true; P.hi.count = P.n; P.lo.count = 0; }); Lay.pv = null; bakeLight(); } N.reset && N.reset(); });
    return true;
  };

  function environment() {
    const s = new THREE.Scene(); s.background = new THREE.Color(0.1, 0.115, 0.12);
    const box = (x, y, z, a, b, c, r, g, l) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, l) })); m.position.set(x, y, z); s.add(m); };
    box(0, 8, 0.5, 8, 0.2, 3.6, 11, 10.6, 9.8); box(0, 2, -9, 15, 8, 0.2, 0.9, 1.25, 1.35); box(-9, 3, 2, 0.2, 4, 4, 1.1, 1.1, 1.1); box(9, 3, 2, 0.2, 4, 4, 0.7, 0.75, 0.8); box(0, -6, 0, 24, 0.2, 24, 0.09, 0.07, 0.05);
    const p = new THREE.PMREMGenerator(R); scene.environment = p.fromScene(s, 0.035).texture; p.dispose();
  }

  /* Vân sáng dưới nước: lưới ánh sáng khúc xạ qua mặt sóng, chỗ tia tụ lại thì sáng */
  let cRT, cS, cC, cM;
  function caustics() {
    const N = 256; cRT = new THREE.WebGLRenderTarget(N, N, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); cRT.texture.wrapS = cRT.texture.wrapT = THREE.RepeatWrapping; U.uCaus.value = cRT.texture;
    const g = new THREE.PlaneGeometry(1.6, 1.6, 120, 120); g.translate(0.5, 0.5, 0);
    const k = [[1, 0], [0, 1], [1, 1], [2, -1], [-1, 2], [2, 2], [3, 1], [1, -3], [3, -2], [-2, 3], [4, 1], [1, 4], [-4, 2], [3, 4]];
    const r = W.rng(12); let body = '';
    k.forEach(([x, y]) => { const l = Math.hypot(x, y), a = 0.0125 / Math.pow(l, 1.72) * (0.75 + r() * 0.5); body += `w(vec2(${x}.,${y}.),${a.toFixed(6)},${(0.32 * Math.sqrt(l) * (0.8 + r() * 0.4)).toFixed(3)},${(r() * 6.28).toFixed(3)});`; });
    cM = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `uniform float t; varying float vI; vec2 d; vec3 H; vec2 p; void w(vec2 k,float a,float o,float f){ float q=6.28318*dot(k,p)+o*t+f; d-=a*6.28318*k*sin(q); H-=a*39.478*vec3(k.x*k.x,k.y*k.y,k.x*k.y)*cos(q); }
        void main(){ p=position.xy; d=vec2(0.); H=vec3(0.); ${body} float D=1.05; float det=(1.+D*H.x)*(1.+D*H.y)-D*D*H.z*H.z; vI=1./max(abs(det),.16); gl_Position=vec4((p+D*d)*2.-1.,0.,1.); }`,
      fragmentShader: 'varying float vI; void main(){ gl_FragColor=vec4(vec3(vI*.23),1.); }' });
    const m = new THREE.Mesh(g, cM), lo = new THREE.PlaneGeometry(1.6, 1.6, 72, 72); lo.translate(0.5, 0.5, 0); m.userData.g = [g, lo]; m.frustumCulled = false; cS = new THREE.Scene(); cS.add(m); cC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  function materials() {
    const std = (k, o) => patch(new THREE.MeshStandardMaterial(Object.assign({ metalness: 0, roughness: 0.6, vertexColors: true, envMapIntensity: 0.5 }, o)), k);
    matl.leaf = std({ leaf: 1, sway: 1 }, { side: THREE.DoubleSide, roughness: 0.52, envMapIntensity: 0.4 });
    matl.vein = std({ leaf: 1, sway: 1, vein: 1 }, { side: THREE.DoubleSide, roughness: 0.42, envMapIntensity: 0.45 });
    matl.rock = std({ rock: 1 }, { roughness: 0.72, envMapIntensity: 0.45 });
    matl.bark = std({ rock: 1 }, { roughness: 0.68, envMapIntensity: 0.4 });
    matl.peb = std({ peb: 1 }, { vertexColors: false, roughness: 0.5, envMapIntensity: 0.55 });
    matl.pre = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    matl.gear = std({ gear: 1 }, { roughness: 0.42, envMapIntensity: 0.7 });
    matl.sponge = std({ rock: 1 }, { roughness: 0.95, envMapIntensity: 0.25 });
    matl.glass = new THREE.MeshStandardMaterial({ color: '#dff6f4', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.2 });
    /* sỏi vẽ bằng shader: lấp khe giữa các viên thật, lớp nền sau kính trước và nền phản chiếu ở kính bên */
    const gravel = dim => new THREE.ShaderMaterial({ side: dim < 1 ? THREE.DoubleSide : THREE.FrontSide, uniforms: { uLM: U.uLM, uTank: U.uTank, uSunC: U.uSunC, uSunW: U.uSunW, uBack: U.uBack, uNoise: U.uNoise, uMulm: U.uMulm, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, uR: { value: 0.5 }, uDk: { value: dim } },
      vertexShader: 'varying vec3 l,nn; void main(){ l=position; nn=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 l,nn; uniform sampler2D uLM,uNoise; uniform vec3 uTank,uSunC,uSunW,uBack,c0,c1,c2,c3; uniform float uR,uDk,uMulm;
        vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
        void main(){ vec3 an=abs(nn); bool top=an.y>.5; vec2 q=(top?l.xz:(an.x>an.z?l.zy:l.xy))/uR; q+=(texture2D(uNoise,q*.11).rg-.5)*1.1; vec2 ip=floor(q), fp=fract(q), id=vec2(0.), dv=vec2(0.); float d1=9.,d2=9.;
          for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)), o=g+.12+.76*h2(ip+g)-fp; float d=dot(o,o); if(d<d1){ d2=d1; d1=d; id=ip+g; dv=o; } else if(d<d2) d2=d; }
          vec2 h=h2(id+7.3); vec4 n=texture2D(uNoise,q*.31+h); vec3 c=h.x>.9?c3:mix(h.x<.45?c0:c1,c2,h.y*h.y); c*=(.5+.95*n.b)*(.72+.55*h.y);
          d1=sqrt(d1); float sm=smoothstep(.0,.38,sqrt(d2)-d1)*smoothstep(.74,.36,d1); vec2 b=dv*-1.7+(n.rg-.5)*.7; vec3 N=top?normalize(vec3(b.x,.62,b.y)):normalize(vec3(b.x,b.y,.75)); vec3 e;
          if(top){ vec4 m=texture2D(uLM,vec2(l.x/uTank.x+.5,.5-l.z/uTank.z)); e=uSunC*max(dot(N,normalize(uSunW)),0.)*m.r*.8+(uBack*.34+uSunC*.05)*mix(.4,1.,m.g); if(uDk>.9) e*=.62; }
          else { float dp=max(uTank.z*0.+texture2D(uLM,vec2(clamp(l.x/uTank.x+.5,.01,.99),clamp(.5-l.z/uTank.z,.01,.99))).b*8.-l.y,0.); e=(uBack*.30+uSunC*.055)*(.5+.75*max(N.y,0.))*exp(-max(dp-1.,0.)*.2); }
          c=mix(c,vec3(.15,.105,.06)*.6,uMulm*.35); c*=e*mix(.05,1.15,sm)*mix(1.,uDk,step(uDk,.9)); gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    matl.deep = gravel(1);
    matl.dep = swayDepth();
    matl.led = new THREE.MeshBasicMaterial({ color: '#ff3b2f' });
    matl.lamp = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    V.matl = matl;
    /* bản tối của vật liệu, chỉ hiện trong mặt kính bên */
    const st = m => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; return m; };
    matl.mir = {}; ['leaf', 'vein', 'rock', 'bark', 'sponge'].forEach(n => { const a = matl[n]; matl.mir[n] = st(patch(new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.9, vertexColors: true, envMapIntensity: 0.15, side: a.side }), Object.assign({}, a.userData.k, { dim: 0.62 }))); });
    matl.mask = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
    matl.mgr = st(gravel(0.6));
  }
  V.foodMat = (kind, seed) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.45 }); m.userData.u = { uE: { value: 0 }, uSeed: { value: seed }, uKind: { value: kind } }; return patch(m, { food: 1, uv: 1, leaf: 1 }); };

  /* phòng tối, mặt bàn */
  const GLN = `float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  vec3 roomC(vec3 n,vec3 c1,float k,float ng){ float g=exp(-pow(length(vec2(n.x*1.1,n.y*1.5-.05)),2.)*3.2)*step(n.z,.4); return mix(vec3(.050,.058,.064),vec3(.020,.028,.045),ng)*(.55+.6*smoothstep(-.4,.7,n.y))+c1*k*.15*g; }`;
  function room() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uC1: U.uC1, uK: U.uK, uNight: U.uNight },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: GLN + `varying vec3 d; uniform vec3 uC1; uniform float uK,uNight; void main(){ vec3 n=normalize(d); vec3 c=roomC(n,uC1,uK,uNight); gl_FragColor=vec4(c+(rnd(gl_FragCoord.xy)-.5)/200.,1.); }` }));
    sky.renderOrder = -10; scene.add(sky);
    const tb = new THREE.Mesh(new THREE.PlaneGeometry(420, 300), new THREE.ShaderMaterial({ uniforms: { uC0: U.uC0, uC1: U.uC1, uK: U.uK, uTank: U.uTank, uNoise: U.uNoise, uNight: U.uNight },
      vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: GLN + `varying vec3 w; uniform vec3 uC0,uC1,uTank; uniform float uK,uNight; uniform sampler2D uNoise; void main(){ vec4 n=texture2D(uNoise,vec2(w.x*.004,w.z*.045)),m=texture2D(uNoise,vec2(w.x*.02,w.z*.3)); vec3 c=mix(vec3(.105,.066,.042),vec3(.20,.128,.08),n.b*.75+m.b*.25); c*=mix(1.,.55,uNight);
        vec2 q=abs(w.xz)-uTank.xz*.5; float dd=length(max(q,0.)); float ao=smoothstep(0.,2.6,dd); float f=w.z-uTank.z*.5; float sp=exp(-dd*.055)*(f>0.?1.:.35); float rf=f>0.?exp(-f*.10)*smoothstep(uTank.x*.55,uTank.x*.38,abs(w.x)):0.;
        c=c*(.16+.62*sp*uK)*mix(.35,1.,ao)+uC1*uK*rf*.13*(.6+.6*m.b); float far=smoothstep(26.,120.,length(w.xz-vec2(0.,uTank.z*.5))); c=mix(c,roomC(normalize(vec3(w.x,-14.,w.z-60.)),uC1,uK,uNight),far); gl_FragColor=vec4(c+(rnd(gl_FragCoord.xy)-.5)/200.,1.); }` }));
    tb.rotation.x = -Math.PI / 2; tb.position.y = -0.7; scene.add(tb);
  }

  /* ---------- chất lượng ---------- */
  const Q = (V.q = { level: 2, dpr: 1, auto: true, soft: false, cost: 0, t0: 0, hot: 0, seen: 0, away: false, busy: false, over: 0, n: 0, pre: true });
  /* Máy không có tăng tốc đồ họa thì trình duyệt vẽ 3D bằng CPU, chậm hơn vài chục lần */
  function slowGL() {
    try {
      const mk = o => root.document.createElement('canvas').getContext('webgl2', o), fast = mk({ failIfMajorPerformanceCaveat: true }), g = fast || mk({}); if (!g) return false;
      const x = g.getExtension('WEBGL_debug_renderer_info'), n = String((x && g.getParameter(x.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || ''), l = g.getExtension('WEBGL_lose_context'); l && l.loseContext(); Q.gpu = n;
      return !fast || /swiftshader|llvmpipe|softpipe|basic render|software/i.test(n);
    } catch (e) { return false; }
  }
  /* điện thoại tự loại phần bị che trước khi tô màu, vẽ trước độ sâu chỉ thêm việc */
  Q.pre = !(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
  V.quality = q => { Q.pick = q; Q.auto = q === 'auto'; Q.level = { low: 0, mid: 1, high: 2 }[q] ?? 2; lite(Q.soft || q === 'low'); };
  const lite = on => { if (N.set) N.set(on, Q.pick); if (Lay) Lay.pv = null; Q.cost = Q.over = 0; Q.last = null; Q.skip = 2; applyQ(); };
  V.requal = () => applyQ();
  function applyQ() {
    /* trần số điểm ảnh: màn hình lớn không được kéo theo khối lượng vẽ lớn */
    const dpr = root.devicePixelRatio || 1, w = cv.clientWidth || root.innerWidth, h = cv.clientHeight || root.innerHeight, cap = N.on ? N.cap : [1e6, 1.6e6, 2.8e6][Q.level];
    Q.dpr = Math.min(dpr, N.on ? 2 : [1, 1.5, 2][Q.level], Math.sqrt(cap / Math.max(1, w * h))); R.setPixelRatio(Q.dpr);
    const sh = N.on ? 1536 : [768, 1024, 1536][Q.level]; if (key.shadow.mapSize.x !== sh) { key.shadow.mapSize.set(sh, sh); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
    V.resize(true);
  }
  V.resize = force => {
    if (!V.ok) return; const w = cv.clientWidth || root.innerWidth, h = cv.clientHeight || root.innerHeight; if (!force && w === V.w && h === V.h) return; if (!force) return applyQ(); V.w = w; V.h = h;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const a = w / h, o = V.asp; /* thanh công cụ của điện thoại co giãn thì giữ nguyên góc người chơi đang ngắm */ if (GR && (!C.g || !o || a > 1 !== o > 1 || Math.abs(a / o - 1) > 0.28)) V.view(C.mode, true); V.asp = a;
  };
  /* chừa chỗ cho bảng điều khiển: dời tâm cảnh sang phần còn trống */
  V.pad = { r: 0, b: 0, t: 0 }; const pd = { x: 0, y: 0 };
  const offset = dt => { const x = V.pad.r / 2, y = (V.pad.b - V.pad.t) / 2, k = 1 - Math.exp(-dt * 7); pd.x += (x - pd.x) * k; pd.y += (y - pd.y) * k; if (Math.abs(x - pd.x) < 0.3) pd.x = x; if (Math.abs(y - pd.y) < 0.3) pd.y = y; if (Math.abs(pd.x) < 0.4 && Math.abs(pd.y) < 0.4 && !x && !y) { if (cam.view && cam.view.enabled) cam.clearViewOffset(); } else cam.setViewOffset(V.w, V.h, pd.x, pd.y, V.w, V.h); };
  /* ---------- nhịp vẽ ----------
     Bể tép không cần vẽ dồn dập: tối đa 30 hình mỗi giây, cửa sổ nằm phía sau thì chậm hơn nữa.
     Mỗi hình được đo xem tốn bao lâu, rồi máy luôn được nghỉ phần lớn thời gian giữa hai hình. */
  const clock = () => root.performance.now();
  V.poke = () => { Q.seen = clock(); Q.hot = Q.seen + 900; Q.away = false; };
  V.away = on => { Q.away = on; };
  V.wait = () => {
    if (!V.ok) return 100; const t = clock(), hot = t < Q.hot, idle = t - Q.seen > 180000; if (N.on) return N.wait(hot, idle, Q.away) - (t - Q.t0);
    const fps = Q.away ? 8 : hot && Q.cost < 9 ? 60 : idle ? 20 : 30; return Math.max(1000 / fps, Q.cost / (Q.away ? 0.15 : 0.45)) - (t - Q.t0);
  };
  V.busy = () => Q.busy;
  /* đặt mốc vào cuối hàng đợi của bộ vẽ, mốc báo xong lúc nào là hình thật sự vẽ xong lúc đó */
  const gauge = t0 => {
    const gl = R.getContext(), end = c => { if (N.on) { Q.cost = c; N.done(c); return; } /* lấy số giữa của ba lần đo gần nhất, bỏ mấy hình đầu còn đang dựng shader */ if (Q.skip > 0) { Q.skip--; return; } Q.last = [...(Q.last || []).slice(-2), c]; Q.cost = Q.last.slice().sort((a, b) => a - b)[Q.last.length >> 1]; tune(); }; if (!gl.fenceSync) return end(clock() - t0); if (Q.busy || (!N.on && Q.cost && Q.n++ % 8)) return;
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); Q.busy = true; let k = 0;
    const look = () => { const r = gl.clientWaitSync(s, 0, 0); if (r === gl.TIMEOUT_EXPIRED && k++ < 2500) { root.setTimeout(look, 2); return; } gl.deleteSync(s); Q.busy = false; if (r !== gl.WAIT_FAILED && !root.document.hidden) end(clock() - t0); }; root.setTimeout(look, 0);
  };
  /* vẽ chưa kịp thì hạ dần độ nét, hạ hết mức vẫn nặng thì chuyển sang cách vẽ nhẹ */
  const tune = () => { if (!Q.auto || root.document.hidden) return; if (Q.cost > [26, 22, 15][Q.level]) { if (++Q.over > 5) { if (Q.level) { Q.level--; Q.over = Q.cost = 0; Q.last = null; Q.skip = 2; applyQ(); } else lite(true); } } else Q.over = Math.max(0, Q.over - 1); };

  /* ---------- dựng bể ---------- */
  const drop = o => o.traverse(c => { if (c.geometry && !c.geometry.userData.keep) c.geometry.dispose(); if (c.material && c.material.userData && c.material.userData.own) c.material.dispose(); if (c.isInstancedMesh) c.dispose(); });
  const cache = {};
  const decoGeo = (k, id) => { const v = 1 + (id % 3), key2 = k + v; if (!cache[key2]) { cache[key2] = W.D[k](THREE, v * 13 + k.length); cache[key2].geo.userData.keep = 1; } return cache[key2]; };
  V.setTank = (tk, force) => {
    if (!V.ok) { TK = tk; return; }
    const sig = tk.id + ':' + tk.size + ':' + tk.base; if (Lay && Lay.sig === sig && !force) { TK = tk; return; }
    if (Lay) { scene.remove(Lay.g); drop(Lay.g); } N.reset && N.reset();
    TK = tk; GR = V.ground = W.ground(tk); const g = new THREE.Group(); Lay = V.lay = { sig, g, deco: new Map(), food: new Map(), gear: null, gsig: '', walk: null }; scene.add(g);
    U.uTank.value.set(GR.w, GR.h, GR.d);
    /* sỏi */
    const P = W.PAL[tk.base], vs = 3, list = W.scatter(GR, tk.base, vs), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    matl.peb.roughness = P.rough; [matl.deep, matl.mgr].forEach(m => { [P.a[0], P.a[1], P.a[4] || P.a[2], P.b[0]].forEach((h, i) => m.uniforms['c' + i].value.setRGB(...W.lin(h), THREE.LinearSRGBColorSpace)); m.uniforms.uR.value = 1.12 * P.r * Math.pow(GR.k, 0.9); });
    let top = 0, id = 0; Lay.peb = []; list.forEach((L, i) => {
      const n = L.length, M = new Float32Array(n * 16), K = new Float32Array(n * 3), I = new Float32Array(n), mk = det => { const geo = W.pebbleGeo(THREE, i + 1, tk.base, det); geo.setAttribute('aId', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); const im = new THREE.InstancedMesh(geo, matl.peb, n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.receiveShadow = true; im.frustumCulled = false; im.layers.enable(1); im.renderOrder = 0.5; g.add(im);
        /* vẽ trước độ sâu của sỏi, để mỗi điểm ảnh chỉ phải tính màu một lần thay vì tính cho mọi viên chồng lên nhau */
        const u = (im.userData.pre = new THREE.InstancedMesh(geo, matl.pre, n)); u.instanceMatrix = im.instanceMatrix; u.frustumCulled = false; u.renderOrder = -2; g.add(u); return im; };
      L.forEach((a, j) => { e.set(a[3], a[4], a[5]); q.setFromEuler(e); m4.compose(p.set(a[0], a[1], a[2]), q, s.set(a[6], a[7], a[8])); m4.toArray(M, j * 16); col.setRGB(a[9][0], a[9][1], a[9][2]); K.set([col.r, col.g, col.b], j * 3); I[j] = id++; top = Math.max(top, a[1] + a[7]); });
      const hi = mk(2), lo = mk(1); hi.instanceMatrix.array.set(M); hi.instanceColor.array.set(K); hi.geometry.attributes.aId.array.set(I); lo.count = 0; const mid = lo.geometry, xs = W.pebbleGeo(THREE, i + 1, tk.base, 0); xs.setAttribute('aId', mid.attributes.aId); Lay.peb.push({ M, K, I, n, hi, lo, mid, xs });
    }); Lay.pv = null;
    const dp = new THREE.Mesh(W.deepGeo(THREE, GR), matl.deep); dp.layers.enable(1); dp.renderOrder = 1; g.add(dp);
    U.uLMax.value = Math.ceil(top + 1.5);
    bakeLight(); glass(g); water(g);
    V.decor(true); V.gear(true); V.view(C.mode || 'near', true); V.life && V.life.reset(tk);
  };

  /* Ảnh độ cao nhìn từ trên xuống, dùng để tính bóng giữa các viên sỏi và đường đi của tép */
  let hMat, bMat, qScene, qMesh;
  function heightRT(w, h, layers, max) {
    if (!hMat) hMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: 8 } }, vertexShader: `varying float y; void main(){ vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      #endif
      p=modelMatrix*p; y=p.y; gl_Position=projectionMatrix*viewMatrix*p; }`, fragmentShader: 'varying float y; uniform float m; void main(){ float h=clamp(y/m,0.,.9999)*255.; gl_FragColor=vec4(floor(h)/255.,fract(h),0.,1.); }' });
    const rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), c = new THREE.OrthographicCamera(-GR.w / 2, GR.w / 2, GR.d / 2, -GR.d / 2, 1, 200);
    c.up.set(0, 0, -1); c.position.set(0, 150, 0); c.lookAt(0, 0, 0); c.layers.set(layers[0]); layers.slice(1).forEach(l => c.layers.enable(l)); c.updateMatrixWorld(true);
    hMat.uniforms.m.value = max; const bg = scene.background, au = R.shadowMap.autoUpdate; scene.background = null; R.shadowMap.autoUpdate = false; scene.overrideMaterial = hMat;
    const cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(); R.setClearColor(0x000000, 1); R.setRenderTarget(rt); R.clear(); R.render(scene, c); R.setRenderTarget(null); R.setClearColor(cc, ca);
    scene.overrideMaterial = null; scene.background = bg; R.shadowMap.autoUpdate = au; return rt;
  }
  function bakeLight() {
    const w = GR.w > 65 ? 2048 : 1024, h = Math.round((w * GR.d) / GR.w), max = U.uLMax.value, hr = heightRT(w, h, [1], max);
    if (!bMat) {
      bMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tH: { value: null }, sz: { value: new THREE.Vector2() }, m: { value: 8 }, L: { value: U.uSunW.value }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: `varying vec2 u; uniform sampler2D tH; uniform vec2 sz; uniform float m,k; uniform vec3 L; float H(vec2 p){ vec4 c=texture2D(tH,p); return (c.r+c.g/255.)*m; }
          void main(){ float h=H(u); vec2 d=vec2(L.x,-L.z)/L.y; float o=0.; for(int i=1;i<=24;i++){ float s=float(i)*.11*k; float q=H(u+d*s/sz); o=max(o,smoothstep(0.,.42,(q-h-s)/(.22*k+s*.3))); }
          float a=0.; for(int i=0;i<14;i++){ float n=float(i)*.4488+.2; vec2 e=vec2(cos(n),sin(n)); float t=0.; for(int j=1;j<=6;j++){ float r=(float(j*j)*.05+.05)*k; float q=H(u+e*r/sz)-h; t=max(t,q/sqrt(r*r+q*q+1e-4)); } a+=max(t,0.); } a=1.-clamp(a/14.*1.2,0.,1.);
          gl_FragColor=vec4(1.-o,a,clamp(h/m,0.,1.),1.); }` });
      qMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bMat); qMesh.frustumCulled = false; qScene = new THREE.Scene(); qScene.add(qMesh);
    }
    bMat.uniforms.tH.value = hr.texture; bMat.uniforms.sz.value.set(GR.w, GR.d); bMat.uniforms.m.value = max; bMat.uniforms.k.value = Math.pow(GR.k, 0.9);
    if (U.uLM.rt) U.uLM.rt.dispose(); const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = 4;
    R.setRenderTarget(rt); R.render(qScene, cC); R.setRenderTarget(null); hr.dispose(); U.uLM.value = rt.texture; U.uLM.rt = rt;
  }
  /* bản đồ độ cao cho tép bò: sỏi, lũa, đá, rêu */
  function bakeWalk() {
    const nx = 200, nz = Math.round((nx * GR.d) / GR.w), max = GR.h, rt = heightRT(nx, nz, [1, 2], max), b = new Uint8Array(nx * nz * 4); R.readRenderTargetPixels(rt, 0, 0, nx, nz, b); rt.dispose();
    const a = new Float32Array(nx * nz), c = new Float32Array(nx * nz); for (let i = 0; i < a.length; i++) a[i] = ((b[i * 4] + b[i * 4 + 1] / 255) / 255) * max;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0, n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = i + x, Y = j + y; if (X < 0 || Y < 0 || X >= nx || Y >= nz) continue; const k = x || y ? 1 : 3; s += a[Y * nx + X] * k; n += k; } c[j * nx + i] = Math.max(s / n, GR.at((i / nx - 0.5) * GR.w, (0.5 - j / nz) * GR.d) - 0.3); }
    Lay.walk = { nx, nz, h: c };
  }
  V.height = (x, z) => {
    const w = Lay && Lay.walk; if (!w) return GR ? GR.at(x, z) + 0.4 : 3; const u = clamp((x / GR.w + 0.5) * w.nx - 0.5, 0, w.nx - 1.001), v = clamp((0.5 - z / GR.d) * w.nz - 0.5, 0, w.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * w.nx + i;
    return (w.h[o] * (1 - a) + w.h[o + 1] * a) * (1 - b) + (w.h[o + w.nx] * (1 - a) + w.h[o + w.nx + 1] * a) * b;
  };

  /* Sỏi: viên gần dùng lưới mịn, viên xa lưới thô, viên ngoài khung thì bỏ */
  function pebbles(k, level, px, force) {
    const m = k.matrixWorldInverse.elements, p = k.projectionMatrix.elements, o = Lay.pv; let ch = force || !o; if (!ch) for (let i = 0; i < 16; i++) if (Math.abs(m[i] - o[i]) > (i > 11 ? 0.35 : 0.012)) { ch = true; break; }
    if (!ch) return; Lay.pv = force ? null : Array.from(m); /* mức -1: tấm nền thô lúc máy quay đang chạy, mọi viên đều dùng lưới thô nhất */ const near = level < 0 ? 1e9 : [17, 13, 9][level], mx = 1.7 * p[0], my = 1.7 * p[5];
    Lay.peb.forEach(P => {
      let a = 0, b = 0; const M = P.M, h = P.hi, l = P.lo, hm = h.instanceMatrix.array, lm = l.instanceMatrix.array, hc = h.instanceColor.array, lc = l.instanceColor.array, hi = h.geometry.attributes.aId.array, li = l.geometry.attributes.aId.array;
      for (let j = 0; j < P.n; j++) { const q = j * 16, x = M[q + 12], y = M[q + 13], z = M[q + 14], d = -(m[2] * x + m[6] * y + m[10] * z + m[14]); if (d < -1) continue; const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13]; if (Math.abs(p[0] * X - p[8] * d) > d + mx || Math.abs(p[5] * Y - p[9] * d) > d + my) continue;
        const r = Math.hypot(M[q], M[q + 1], M[q + 2]), big = r / (px * Math.max(1, d)) > near; const tm = big ? hm : lm, tc = big ? hc : lc, ti = big ? hi : li, k = big ? a++ : b++; for (let i = 0; i < 16; i++) tm[k * 16 + i] = M[q + i]; tc[k * 3] = P.K[j * 3]; tc[k * 3 + 1] = P.K[j * 3 + 1]; tc[k * 3 + 2] = P.K[j * 3 + 2]; ti[k] = P.I[j]; }
      l.geometry = l.userData.pre.geometry = level < 0 ? P.xs : P.mid; h.count = a; l.count = b; [h, l].forEach(e => { e.instanceMatrix.needsUpdate = true; e.instanceColor.needsUpdate = true; e.geometry.attributes.aId.needsUpdate = true; e.visible = e.count > 0; const u = e.userData.pre; u.count = e.count; u.visible = e.visible && Q.pre; });
    });
  }
  V.pebbles = pebbles;

  /* ---------- kính và nước ---------- */
  function glass(g) {
    const w = GR.w, h = GR.h, d = GR.d, t = 0.45, x = w / 2 + t / 2, z = d / 2 + t / 2;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { uC0: U.uC0, uC1: U.uC1, uC2: U.uC2, uK: U.uK, uNoise: U.uNoise, uTime: U.uTime, uAlg: U.uAlg, uTur: U.uTur, uWaterY: U.uWaterY, h: { value: h }, uNight: U.uNight },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: GLN + `varying vec2 u; uniform vec3 uC0,uC1,uC2; uniform float uK,uTime,uAlg,uTur,uWaterY,h,uNight; uniform sampler2D uNoise; void main(){ float y=u.y, a=(u.x-.5)*2.; vec3 c=mix(uC2,uC1,smoothstep(.02,.55,y-.07*a*a)); c=mix(c,uC0,smoothstep(.42,1.08,y+.1-.2*a*a));
        c+=uC0*.07*exp(-a*a*2.4-pow((1.-y)*2.1,2.)); vec4 n=texture2D(uNoise,u*vec2(.9,.6)+vec2(uTime*.002,0.)); c*=.965+.07*n.b; c*=mix(.72,1.,smoothstep(1.02,.55,abs(a)));
        float al=smoothstep(1.05-uAlg*.75,1.3-uAlg*.6,n.b*.7+texture2D(uNoise,u*2.7).b*.45+(1.-y)*.12); c=mix(c,vec3(.24,.37,.12)*(.4+.6*uK),al*.72); c*=uK; c=mix(c,c*vec3(.86,.92,.84)+.05*uK,uTur*.6); if(u.y*h>uWaterY) c*=.82; gl_FragColor=vec4(c+(rnd(gl_FragCoord.xy)-.5)/170.,1.); }` }));
    back.position.set(0, h / 2, -d / 2 - 0.04); g.add(back); Lay.back = back;
    /* mép kính */
    const em = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC0: U.uC0, uK: U.uK, h: { value: h } }, vertexShader: 'varying vec3 w; varying vec3 n; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 w; varying vec3 n; uniform vec3 uC0; uniform float uK,h; void main(){ float e=.35+.65*pow(clamp(w.y/h,0.,1.),2.); gl_FragColor=vec4(mix(vec3(.45,.72,.70),uC0,.45)*(.25+.75*uK),(.24+.46*e)*.8); }' });
    const bar = (X, Y, Z, a, b, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), em); m.position.set(X, Y, Z); m.renderOrder = 6; g.add(m); };
    [[-x, z], [x, z], [-x, -z], [x, -z]].forEach(p => bar(p[0], h / 2, p[1], t * 0.62, h, t * 0.62)); bar(0, h, z, w + t, 0.16, t); bar(0, h, -z, w + t, 0.16, t); bar(-x, h, 0, t, 0.16, d); bar(x, h, 0, t, 0.16, d); bar(0, -0.2, z, w + t, 0.4, t);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(w + t * 2, 0.7, d + t * 2), new THREE.MeshBasicMaterial({ color: '#0c1112' })); bot.position.y = -0.36; g.add(bot);
    /* mặt trước: vệt phản chiếu rất nhẹ */
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: U.uK, uAlg: U.uAlg }, vertexShader: 'varying vec2 u; varying vec3 v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 u; varying vec3 v; uniform float uK; void main(){ float s=u.x*1.25+u.y*.55+v.x*.7; float a=smoothstep(.30,.36,s)*smoothstep(.56,.50,s)*.6+smoothstep(.60,.63,s)*smoothstep(.69,.66,s)*.45; gl_FragColor=vec4(vec3(.8,.95,1.)*a*.045*(.4+.6*uK)*smoothstep(.0,.9,u.y),1.); }' }));
    fr.position.set(0, h / 2, d / 2 + t); fr.renderOrder = 9; g.add(fr); Lay.front = fr;
    /* hai mặt bên phản chiếu bên trong bể */
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC0: U.uC0, uC1: U.uC1, uC2: U.uC2, uK: U.uK, uWaterY: U.uWaterY, uNoise: U.uNoise, uAlg: U.uAlg, sz: { value: new THREE.Vector2(d, h) }, uOp: { value: 0 }, gy: { value: new THREE.Vector2(GR.base, GR.base + 2.6 * GR.k) } }, vertexShader: 'varying vec2 u; varying vec3 v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); v=p.xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: GLN + `varying vec2 u; varying vec3 v; uniform vec3 uC0,uC1,uC2; uniform float uK,uWaterY,uAlg,uOp; uniform vec2 sz,gy; uniform sampler2D uNoise; void main(){ float y=u.y*sz.y; float b=u.x; vec3 c=mix(uC2*.42,uC1*.5,smoothstep(.05,.75,u.y)); c=mix(c,uC0*.58,smoothstep(.6,1.05,u.y)*.7); c*=.42+.5*b; vec4 n=texture2D(uNoise,vec2(b*.7,u.y*.9)); c*=.9+.2*n.b; float al=smoothstep(1.05-uAlg*.75,1.3-uAlg*.6,n.b*.8+.3*texture2D(uNoise,u*3.1).b); c=mix(c,vec3(.17,.27,.08),al*.7); if(y>uWaterY) c*=.55; c=mix(c,vec3(.085,.07,.055),uOp*smoothstep(gy.y+1.2,gy.x,y)*.7); gl_FragColor=vec4(c*uK*mix(.8,1.05,uOp)+(rnd(gl_FragCoord.xy)-.5)/170.,mix(mix(.5,.72,smoothstep(.3,1.,u.y))+al*.25,1.,uOp)); }` }); Lay.side = sm;
    for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(d, h), sm); m.rotation.y = -sd * Math.PI / 2; m.position.set(sd * w / 2 + sd * 0.02, h / 2, 0); if (sd > 0) { m.scale.x = 1; } m.renderOrder = 1; m.userData.sd = sd; g.add(m);
      const k = new THREE.Mesh(m.geometry, matl.mask); k.rotation.copy(m.rotation); k.position.copy(m.position); k.renderOrder = -6; g.add(k);
      const q = new THREE.Group(); q.position.x = sd * w; q.scale.x = -1; q.userData.sd = sd; const bk = new THREE.Mesh(back.geometry, back.material.clone()); bk.material.uniforms = back.material.uniforms; bk.material.side = THREE.DoubleSide; bk.material.stencilWrite = true; bk.material.stencilRef = 1; bk.material.stencilFunc = THREE.EqualStencilFunc; bk.position.copy(back.position); bk.renderOrder = -4; q.add(bk);
      const gd = new THREE.Mesh(W.deepGeo(THREE, GR), matl.mgr); gd.position.y = 0.5 * GR.k; gd.renderOrder = -4; q.add(gd); g.add(q); (Lay.mir = Lay.mir || []).push({ g: q, sd, m: new Map() }); }
  }
  function water(g) {
    const w = GR.w, d = GR.d, m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uNoise: U.uNoise, uC0: U.uC0, uC1: U.uC1, uC2: U.uC2, uK: U.uK, uSunW: U.uSunW, uTank: U.uTank, uG: { value: GR.base + 1.6 * GR.k } },
      vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec3 w; uniform float uTime,uK; uniform sampler2D uNoise; uniform vec3 uC0,uC1,uC2,uSunW,uTank; uniform float uG; void main(){ vec2 p=w.xz; vec4 a=texture2D(uNoise,p*.021+vec2(uTime*.006,uTime*.003)),b=texture2D(uNoise,p*.05-vec2(uTime*.008,-uTime*.005)); vec2 s=(a.rg+b.rg-1.); vec3 N=normalize(vec3(s.x*.75,1.,s.y*.75)),E=normalize(cameraPosition-w);
        if(cameraPosition.y>w.y){ float f=pow(1.-max(dot(N,E),0.),4.); vec3 r=reflect(-E,N); float sp=pow(max(dot(r,uSunW),0.),140.)+.35*pow(max(dot(r,normalize(vec3(.1,1.,-.5))),0.),50.); gl_FragColor=vec4(uC0*uK,clamp(.035+f*.62+sp*.75*uK,0.,.92)); }
        else { vec2 q=(texture2D(uNoise,p*.013+vec2(uTime*.005,0.),2.5).rg+texture2D(uNoise,p*.024-vec2(uTime*.006,uTime*.002),2.).rg-1.); vec3 M=normalize(vec3(q.x*.55,1.,q.y*.8)); vec3 r=reflect(-E,M); float zb=-uTank.z*.5; float t=r.z<-.001?(zb-w.z)/r.z:60.; vec3 h=w+r*t; float y=clamp(h.y/uTank.y,-.2,1.2);
          vec3 c=mix(uC2,uC1,smoothstep(.02,.55,y)); c=mix(c,uC0,smoothstep(.42,1.08,y)); float soil=smoothstep(uG+.8,uG-.8,h.y); c=mix(c,vec3(.10,.075,.055),soil); c=mix(c,uC1*.45,smoothstep(uTank.x*.42,uTank.x*.75,abs(h.x))); c+=uC0*.25*smoothstep(.10,.30,q.x+q.y)*(1.-soil); c*=uK*.92; float gr=abs(E.y);
          gl_FragColor=vec4(c,mix(.97,.55,smoothstep(.12,.75,gr))); } }` }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 5; g.add(m); Lay.water = m;
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false })); ln.position.z = d / 2 + 0.02; ln.renderOrder = 7; g.add(ln); Lay.line = ln;
    /* tia sáng */
    Lay.rays = []; [[-0.32, 1], [-0.02, 0.8], [0.26, 0.55]].forEach(([z, k], i) => { const r = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.99, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uNoise: U.uNoise, uC0: U.uC0, uRay: U.uRay, o: { value: i * 0.37 }, k: { value: k }, sz: { value: new THREE.Vector2(w, 20) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float uTime,o,k,uRay; uniform vec2 sz; uniform vec3 uC0; uniform sampler2D uNoise; void main(){ float x=u.x*sz.x+(1.-u.y)*sz.y*.2; float a=texture2D(uNoise,vec2(x*.0125+uTime*.0035+o,uTime*.006+o)).b,b=texture2D(uNoise,vec2(x*.033-uTime*.004,o+uTime*.009)).b; float r=smoothstep(.46,.86,a*.62+b*.46); r*=pow(u.y,1.25)*smoothstep(0.,.1,u.x)*smoothstep(1.,.9,u.x); gl_FragColor=vec4(uC0*r*.15*k*uRay,1.); }` })); r.position.z = z * d; r.renderOrder = 4; r.layers.set(4); g.add(r); Lay.rays.push(r); });
    /* hạt lơ lửng */
    const n = 95, pos = new Float32Array(n * 3), sd = new Float32Array(n), rr = W.rng(7); for (let i = 0; i < n; i++) { pos.set([rr() - 0.5, rr(), rr() - 0.5], i * 3); sd[i] = rr(); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('s', new THREE.BufferAttribute(sd, 1));
    Lay.motes = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uPx: U.uPx, uTank: U.uTank, uWaterY: U.uWaterY, uC0: U.uC0, uK: U.uK, uTur: U.uTur, g: { value: GR.base + 1.5 } },
      vertexShader: 'attribute float s; varying float a; uniform float uTime,uPx,uWaterY,g,uTur; uniform vec3 uTank; void main(){ vec3 p=position; float t=uTime*(.006+.012*s); p.y=fract(p.y+t*.6); p.x+=sin(uTime*.12+s*40.)*.03; p.z+=cos(uTime*.1+s*70.)*.03; vec3 w=vec3(p.x*uTank.x*.96,mix(g,uWaterY-.3,p.y),p.z*uTank.z*.94); vec4 m=viewMatrix*vec4(w,1.); a=(.35+.65*s)*smoothstep(0.,.12,p.y)*smoothstep(1.,.86,p.y)*(1.+uTur*2.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.07+.15*s*s)/(-m.z*uPx),2.,46.); }',
      fragmentShader: 'varying float a; uniform vec3 uC0; uniform float uK; void main(){ float d=length(gl_PointCoord-.5)*2.; float r=smoothstep(1.,.1,d); gl_FragColor=vec4(mix(uC0,vec3(1.),.5)*r*r*a*.55*(.35+.65*uK),1.); }' })); Lay.motes.frustumCulled = false; Lay.motes.renderOrder = 8; Lay.motes.layers.set(3); g.add(Lay.motes);
    const bn = 46, bp = new Float32Array(bn * 3); for (let i = 0; i < bn; i++) bp.set([rr(), rr(), rr()], i * 3); const bgx = new THREE.BufferGeometry(); bgx.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    Lay.bub = new THREE.Points(bgx, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uPx: U.uPx, uWaterY: U.uWaterY, o: { value: new THREE.Vector3() }, on: { value: 1 }, uC0: U.uC0, uK: U.uK }, vertexShader: 'uniform float uTime,uPx,uWaterY,on; uniform vec3 o; varying float a; void main(){ vec3 p=position; float t=fract(p.y+uTime*(.22+.1*p.x)); float e=(.25+t*1.1); vec3 w=o+vec3((p.x-.5)*e*1.7+sin(uTime*5.+p.z*30.+t*9.)*.12,(uWaterY-o.y)*t,(p.z-.5)*e*1.4); vec4 m=viewMatrix*vec4(w,1.); a=on*step(p.x,on)*smoothstep(1.,.97,t); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.16+.2*fract(p.x*7.3))/(-m.z*uPx),2.,60.); }',
      fragmentShader: 'varying float a; uniform vec3 uC0; uniform float uK; void main(){ if(a<.01) discard; vec2 q=(gl_PointCoord-.5)*2.; float d=length(q); if(d>1.) discard; float r=smoothstep(.55,.95,d)*smoothstep(1.,.93,d); float h=smoothstep(.42,.1,length(q-vec2(-.35,-.38))); gl_FragColor=vec4(mix(uC0,vec3(1.),.6)*(.45+.55*uK),clamp(.10+r*.75+h*.95,0.,1.)*a); }' })); Lay.bub.frustumCulled = false; Lay.bub.renderOrder = 6; Lay.bub.layers.set(3); g.add(Lay.bub);
  }

  /* ---------- cây, đá, lũa ---------- */
  const conform = (geo, x, z, rot, sc) => { const g = geo.clone(), P = g.attributes.position, c = Math.cos(rot), s = Math.sin(rot), y0 = GR.at(x, z); for (let i = 0; i < P.count; i++) { const a = P.getX(i) * sc, b = P.getZ(i) * sc, X = clamp(x + a * c + b * s, -GR.w / 2 + 0.2, GR.w / 2 - 0.2), Z = clamp(z - a * s + b * c, -GR.d / 2 + 0.2, GR.d / 2 - 0.15); const dx = X - x, dz = Z - z; P.setXYZ(i, (dx * c - dz * s) / sc, P.getY(i) + (GR.at(X, Z) - y0) / sc, (dx * s + dz * c) / sc); } return g; };
  const scaleOf = o => { const k = G.DECOR[o.k]; return (k.plant ? 0.52 + 0.5 * o.g : 1) * Math.pow(GR.k, k.top || o.k === 'dish' ? 0.15 : 0.6); };
  V.decor = force => {
    if (!V.ok || !Lay) return; const seen = {}; let dirty = !!force;
    TK.decor.forEach(o => {
      seen[o.id] = 1; let e = Lay.deco.get(o.id); const B = decoGeo(o.k, o.id), top = G.DECOR[o.k].top, sc = scaleOf(o), sig = o.x.toFixed(3) + ',' + o.z.toFixed(3) + ',' + (o.r || 0).toFixed(2);
      if (!e) { const m = new THREE.Mesh(B.geo, B.veins ? matl.vein : matl[B.mat]); m.castShadow = B.mat !== 'glass'; m.receiveShadow = true; if (B.mat === 'leaf') m.customDepthMaterial = matl.dep; if (B.mat === 'glass') m.renderOrder = 3; if (B.mat !== 'leaf' || B.bump) m.layers.enable(2); m.userData.id = o.id; Lay.g.add(m); e = { m, sig: '', sc: 0, o, B }; Lay.deco.set(o.id, e); dirty = true; }
      const mv = sig !== e.sig; if (N.on && mv && e.sig) N.lift(e.m); if (mv || Math.abs(sc - e.sc) > 0.015) {
        const hw = GR.w / 2, hd = GR.d / 2; let x = o.x * GR.w, z = o.z * GR.d; const y = top ? U.uWaterY.value : GR.at(x, z) + (o.k === 'dish' ? 0.62 * GR.k : 0.1);
        if (B.conform && (mv || Math.abs(sc - e.sc) > 0.12 || !e.own)) { if (e.own) e.own.dispose(); e.own = conform(B.geo, x, z, o.r || 0, sc); e.m.geometry = e.own; }
        e.m.position.set(clamp(x, -hw + 0.6, hw - 0.6), y, clamp(z, -hd + 0.6, hd - 0.6)); e.m.rotation.y = o.r || 0; e.m.scale.setScalar(sc); if (mv || Math.abs(sc - e.sc) > 0.1) dirty = true; e.sig = sig; e.sc = sc; if (N.on) { if (mv) N.put(e.m); else N.stale(); }
      }
      e.o = o;
    });
    Lay.deco.forEach((e, id) => { if (!seen[id]) { if (N.on) N.lift(e.m); Lay.g.remove(e.m); if (e.own) e.own.dispose(); Lay.deco.delete(id); dirty = true; } });
    if (Lay.mir) Lay.mir.forEach(M => {
      M.m.forEach((c, id) => { const e = Lay.deco.get(id); if (!e || c.geometry !== e.m.geometry) { M.g.remove(c); M.m.delete(id); } });
      Lay.deco.forEach((e, id) => { const mt = matl.mir[e.B.veins ? 'vein' : e.B.mat]; if (!mt) return; let c = M.m.get(id); if (!c) { c = new THREE.Mesh(e.m.geometry, mt); c.renderOrder = -3; M.g.add(c); M.m.set(id, c); } c.position.copy(e.m.position); c.rotation.copy(e.m.rotation); c.scale.copy(e.m.scale); c.visible = M.sd * e.m.position.x > -GR.w * 0.22; });
    });
    if (dirty) V.rewalk();
  };
  V.rewalk = () => {
    scene.updateMatrixWorld(true); bakeWalk(); const P = (Lay.perch = []), v = new THREE.Vector3(), n = new THREE.Vector3(), r = W.rng(TK.id * 31 + 3);
    Lay.deco.forEach(e => { if (!e.B.perch) return; const A = e.m.geometry.attributes, N = e.o.k === 'stone' || e.o.k === 'wood' ? 16 : 12; let c = 0; for (let i = 0; i < 260 && c < N; i++) { const k = Math.floor(r() * A.position.count); n.fromBufferAttribute(A.normal, k).transformDirection(e.m.matrixWorld); if (n.y < 0.3) continue; v.fromBufferAttribute(A.position, k).applyMatrix4(e.m.matrixWorld); if (v.y < GR.at(v.x, v.z) + 1 || v.y > U.uWaterY.value - 1.5 || Math.abs(v.x) > GR.w / 2 - 1.2 || Math.abs(v.z) > GR.d / 2 - 1) continue; const s = A.aS ? A.aS.getX(k) : 0; P.push({ x: v.x, y: v.y, z: v.z, nx: n.x, ny: n.y, nz: n.z, sw: s * e.sc, ph: A.aS ? A.aS.getY(k) : 0, ox: e.m.position.x, oz: e.m.position.z, k: e.o.k }); c++; } });
    V.life && V.life.moved && V.life.moved();
  };

  /* ---------- thiết bị ---------- */
  V.gear = force => {
    if (!V.ok || !Lay) return; const q = TK.eq, a = TK.auto, sig = [q.filter, q.heater, q.cooler, q.light, a.lid, a.feeder, a.ato, a.doser].join(); if (!force && sig === Lay.gsig) return; Lay.gsig = sig;
    if (Lay.gear) { Lay.g.remove(Lay.gear); drop(Lay.gear); } const g = (Lay.gear = new THREE.Group()), k = Math.pow(GR.k, 0.8), hw = GR.w / 2, hd = GR.d / 2, H = GR.h, add = (geo, m, x, y, z, o) => { const e = new THREE.Mesh(geo, m || matl.gear); e.position.set(x, y, z); e.castShadow = e.receiveShadow = true; Object.assign(e, o || {}); g.add(e); return e; };
    const sx = -hw + 2.9 * k, sz = -hd + 2.8 * k, sy = GR.at(sx, sz) + 0.1; Lay.bo = null;
    if (q.filter <= 2) { const e = add(W.E.sponge(THREE, H, k), matl.sponge, sx, sy, sz); e.layers.enable(2); add(W.E.pipe(THREE, H - sy - 0.5, k), matl.glass, sx, sy, sz, { castShadow: false }); Lay.bo = [sx, sy + 6.6 * k, sz]; if (q.filter === 1) { const f = add(W.E.sponge(THREE, H, k * 0.82), matl.sponge, sx + 4 * k, GR.at(sx + 4 * k, sz) + 0.1, sz); f.layers.enable(2); } }
    if (q.filter === 2) add(W.E.hob(THREE, H, k), null, sx + 9 * k, 0, -hd);
    if (q.filter >= 3) { add(W.E.lily(THREE, H), matl.glass, -hw + 2.2, 0, -hd + 0.9, { castShadow: false }); Lay.bo = [-hw + 6.5 * k, GR.at(-hw + 6.5 * k, -hd + 2) + 0.7, -hd + 2.2]; }
    const hx = hw - 2.2, hz = -hd + 1.35; add(W.E.heater(THREE, H, q.heater), null, hx, GR.at(hx, hz) + 1.4, hz); Lay.led = add(new THREE.SphereGeometry(0.2, 10, 8), matl.led, hx, GR.at(hx, hz) + 1.4 + Math.min(H * 0.62, 13) + 1.0, hz + 0.7, { castShadow: false }); Lay.led.layers.set(3);
    Lay.fan = null; if (q.cooler < 2) { const f = new THREE.Group(), s = q.cooler ? 1.25 : 0.85; f.position.set(hw - 7 * k, H + 4.6 * s, -hd - 0.4); f.rotation.x = 0.55; f.scale.setScalar(s); const b = new THREE.Mesh(W.E.fanBody(THREE), matl.gear); Lay.fan = new THREE.Mesh(W.E.fanBlade(THREE), matl.gear); Lay.fan.layers.set(3); f.add(b, Lay.fan); g.add(f); } else { add(W.E.chiller(THREE), null, hw + 7, 1.6, -hd * 0.3, { scale: new THREE.Vector3(1, 1, 1).multiplyScalar(q.cooler === 3 ? 1.35 : 1) }); }
    const ly = H + 6.5, lz = -hd * 0.15; add(W.E.lamp(THREE, GR.w, q.light), null, 0, ly, lz, { castShadow: false }); const n = [0.34, 0.72, 0.86][q.light] * GR.w; Lay.tube = add(new THREE.PlaneGeometry(n * 0.94, [1.7, 3.6, 5.4][q.light]), matl.lamp, 0, ly - 0.37, lz, { castShadow: false }); Lay.tube.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.22, 6.6, 0.5), null, s * (q.light ? hw + 0.2 : n * 0.36), H + 3.3, q.light ? lz : -hd - 0.3, { castShadow: false, material: matl.gear, visible: true }); if (q.light) for (const s of [-1, 1]) { const e = Math.abs(hw - n / 2); add(new THREE.BoxGeometry(e + 0.4, 0.2, 0.5), null, s * (n / 2 + e / 2), ly, lz, { castShadow: false }); }
    if (a.feeder) add(W.E.feeder(THREE), null, hw * 0.42, H + 2.6, -hd + 1.2, { castShadow: false });
    if (a.lid) { const l = add(new THREE.PlaneGeometry(GR.w, GR.d * 0.96), matl.glass, 0, H + 0.12, 0, { castShadow: false, receiveShadow: false }); l.rotation.x = -Math.PI / 2; l.renderOrder = 8; }
    if (a.ato) add(new THREE.CylinderGeometry(0.3, 0.3, 7, 10), null, -hw + 0.8, H - 2.2, -hd * 0.2);
    if (a.doser) add(new THREE.CylinderGeometry(0.14, 0.14, 4.5, 8), null, hw - 4.6, H - 0.6, -hd + 0.6);
    g.traverse(m => { if (m.isMesh && m.geometry.attributes && !m.geometry.attributes.color && m.material !== matl.glass && m.material !== matl.led && m.material !== matl.lamp) { const c = new Float32Array(m.geometry.attributes.position.count * 3).fill(0.12); m.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); } });
    Lay.g.add(g); V.rewalk(); if (N.on) N.stale();
  };

  /* ---------- ánh sáng theo giờ ---------- */
  const cA = {}, C3 = h => cA[h] || (cA[h] = new THREE.Color(h)), srgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const mood = { day: 1, eve: 0, night: 0 };
  V.mood = mood;
  V.light = (S, tk, dt, fix) => {
    const h = G.hour(S.t), on = G.isLit(tk, S.t) && G.powered(S), bright = S.opt.bright;
    const off = G.LIGHT_ON + tk.set.hrs, up = smooth(0, 0.7, h - G.LIGHT_ON) * (1 - smooth(-0.7, 0, h - off)), lamp = bright ? 1 : on || (h > G.LIGHT_ON && h < off && G.powered(S)) ? Math.max(0.15, up) : 0;
    const roomL = bright ? 1 : smooth(5, 7.5, h) * (1 - smooth(21, 22.5, h)), k = 1 - Math.exp(-dt * 2.2);
    if (!fix) { mood.lamp = mood.lamp === undefined || dt > 5 ? lamp : mix(mood.lamp, lamp, k); mood.room = mood.room === undefined || dt > 5 ? roomL : mix(mood.room, roomL, k); }
    const md = fix || mood, L = md.lamp, Rm = md.room * (1 - L), N = (1 - L) * (1 - md.room), lum = 0.84 + 0.22 * G.eq(tk, 'light').lum, tone = C3(G.TONES[tk.set.tone || 0][1]);
    U.uNight.value = N; V.nightK = N;
    key.color.setRGB(tone.r * L + 1.0 * Rm + 0.36 * N, tone.g * L + 0.78 * Rm + 0.55 * N, tone.b * L + 0.52 * Rm + 1.0 * N); key.intensity = 3.5 * L * lum + 1.75 * Rm + 1.05 * N;
    hemi.intensity = 1.0 * L + 0.62 * Rm + 0.42 * N; hemi.color.setRGB(0.80 * L + 0.95 * Rm + 0.38 * N, 0.93 * L + 0.83 * Rm + 0.55 * N, 0.96 * L + 0.68 * Rm + 0.95 * N); hemi.groundColor.setRGB(0.32 * L + 0.24 * Rm + 0.05 * N, 0.235 * L + 0.16 * Rm + 0.07 * N, 0.17 * L + 0.11 * Rm + 0.13 * N);
    const env = 1.0 * L + 0.6 * Rm + 0.3 * N; [['leaf', 0.4], ['vein', 0.45], ['rock', 0.45], ['bark', 0.4], ['peb', 0.55], ['gear', 0.7], ['sponge', 0.25], ['glass', 2.2]].forEach(([m, v]) => { matl[m].envMapIntensity = v * env; }); V.env = env;
    /* phông: màu hiển thị, chỉnh theo giờ, tannin, độ đục */
    const B = G.BACKS[tk.back || 'sky'] || G.BACKS.sky, tn = clamp(tk.w.tn, 0, 1), tur = clamp(tk.w.tur, 0, 1), gr = clamp((tk.alg - 0.25) * 0.5, 0, 0.35);
    ['uC0', 'uC1', 'uC2'].forEach((n, i) => { const c = srgb(B.c[i]), nt = [[0.42, 0.62, 0.92], [0.16, 0.30, 0.58], [0.045, 0.10, 0.24]][i]; let r = c[0], g = c[1], b = c[2]; const lm = 0.3 * r + 0.59 * g + 0.11 * b; const bl = smooth(-0.12, 0.06, b - g), er = mix(r * 1.08, r * 0.55 + lm * 0.48, bl), eg = mix(g * 0.92, g * 0.5 + lm * 0.36, bl), eb = mix(b * 0.8, b * 0.52 + lm * 0.52, bl); r = r * L + er * Rm + mix(nt[0], r * nt[0] * 1.3, 0.35) * N; g = g * L + eg * Rm + mix(nt[1], g * nt[1] * 1.3, 0.35) * N; b = b * L + eb * Rm + mix(nt[2], b * nt[2] * 1.3, 0.35) * N; r *= 1 - 0.1 * tn - gr * 0.5; g *= 1 - 0.26 * tn - gr * 0.05; b *= 1 - 0.55 * tn - gr * 0.9; r = mix(r, lm * 0.86, tur * 0.45); g = mix(g, lm * 0.9, tur * 0.45); b = mix(b, lm * 0.82, tur * 0.45); U[n].value.setRGB(r, g, b, THREE.LinearSRGBColorSpace); });
    U.uK.value = B.k * (1.0 * L + 0.62 * Rm + 0.62 * N); U.uRay.value = L * (0.8 + 0.4 * tur) * (B.k > 0.7 ? 0.8 : 0.55) + 0.32 * N; U.uCausK.value = L * 0.9 + 0.35 * N + 0.15 * Rm; U.uTur.value = tur;
    const c1 = U.uC1.value, c0 = U.uC0.value, k1 = U.uK.value; U.uBack.value.setRGB(Math.pow((c0.r + c1.r) / 2, 2.2) * k1 * 1.5, Math.pow((c0.g + c1.g) / 2, 2.2) * k1 * 1.5, Math.pow((c0.b + c1.b) / 2, 2.2) * k1 * 1.5); U.uHaze.value.setRGB(Math.pow(c1.r, 2.2) * k1 * 0.9, Math.pow(c1.g, 2.2) * k1 * 0.9, Math.pow(c1.b, 2.2) * k1 * 0.9); U.uHazeK.value = 0.2 + 0.5 * tur;
    U.uSunC.value.copy(key.color).multiplyScalar(key.intensity * 0.34); rim.color.copy(U.uBack.value).multiplyScalar(1); rim.intensity = 1.25; U.uGlow.value = 0.35 + 0.65 * (L + 0.6 * Rm + 0.4 * N);
    matl.lamp.color.setRGB(0.12 + 0.95 * L, 0.13 + 0.95 * L, 0.15 + 0.92 * L); R.toneMappingExposure = 0.8 * L + 0.86 * Rm + 1.05 * N;
    U.uAlg.value = clamp(tk.alg * 0.9, 0, 0.9); U.uMulm.value = clamp(tk.w.waste / (G.size(tk).L * 1.5), 0, 0.95);
    const wy = GR.base + (GR.h - GR.base - 1.3) * (0.12 + 0.88 * tk.w.lv); U.uWaterY.value = V.waterY = Math.abs(V.waterY - wy) < 0.01 ? wy : mix(V.waterY || wy, wy, dt > 5 ? 1 : clamp(dt * 1.6, 0, 1));
    Lay.water.position.y = V.waterY; Lay.line.position.y = V.waterY; Lay.line.material.opacity = 0.5 * U.uK.value; Lay.rays.forEach(r => { r.scale.y = V.waterY; r.position.y = V.waterY / 2; r.material.uniforms.sz.value.y = V.waterY; });
    if (Lay.bo) { Lay.bub.visible = true; Lay.bub.material.uniforms.o.value.set(...Lay.bo); Lay.bub.material.uniforms.on.value = G.powered(S) ? 0.35 + 0.65 * tk.set.air : 0; } else Lay.bub.visible = false;
    Lay.led.visible = !!(tk.set.heat && tk.duty && tk.duty.heat > 0.01); if (Lay.fan) Lay.fan.rotation.z += dt * (tk.duty && tk.duty.cool > 0.01 && G.powered(S) ? 16 : 0);
    Lay.deco.forEach(e => { if (G.DECOR[e.o.k].top) e.m.position.y = V.waterY; });
  };

  /* ---------- máy quay ---------- */
  const C = (V.C = { mode: 'near', g: null, c: null, auto: 0 });
  const landscape = () => V.w > V.h;
  const fit = (w, x, y, z, yaw, pitch) => { const h = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect; return { x, y, z, yaw, pitch, d: w / 2 / h }; };
  V.view = (m, snap) => {
    if (!V.ok || !GR) return; C.mode = m; C.eye = m === 'eye'; const L = landscape(), g0 = GR.at(0, 0), w = GR.w, a = cam.aspect; cam.fov = m === 'eye' ? 66 : L ? 28 : 36; cam.updateProjectionMatrix(); let g;
    if (m === 'tank') g = fit(Math.max(w * 1.12, (GR.h + 7.5) * a), 0, GR.h * (L ? 0.46 : 0.46), GR.d * 0.5, 0, 0.07); else if (m === 'floor') g = fit(L ? Math.min(w * 0.62, 23 * Math.sqrt(GR.k)) : 15.5, 0, g0 + 0.6, GR.d * 0.08, 0, L ? 0.62 : 0.7);
    else if (m === 'top') g = fit(L ? Math.max(w * 0.98, GR.d * a * 0.98) : 24, 0, g0, 0, 0, 1.36); else if (m === 'follow' || m === 'eye') g = Object.assign({}, C.g || fit(9, 0, g0, 0, 0, 0.3), { d: fit(L ? 13 : 9.5, 0, 0, 0, 0, 0).d, pitch: 0.24 });
    else g = fit(L ? Math.min(w * 0.7, 25.5 * Math.sqrt(GR.k)) : 17.5, 0, g0 + (L ? 3.9 : 5), GR.d * 0.12, 0, L ? 0.2 : 0.2);
    C.g = g; if (snap || !C.c) C.c = Object.assign({}, g); C.idle = 0;
  };
  V.lim = () => { const g = C.g, hw = GR.w / 2, hd = GR.d / 2, h = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, max = Math.max(GR.w * 1.5, GR.h * 1.7 * cam.aspect) / 2 / h; g.d = clamp(g.d, 5.5, max); g.pitch = clamp(g.pitch, 0.02, 1.45); g.yaw = clamp(g.yaw, -1.15, 1.15); g.x = clamp(g.x, -hw + 1, hw - 1); g.z = clamp(g.z, -hd + 1, hd); g.y = clamp(g.y, 1, GR.h); };
  V.orbit = (dx, dy) => { const g = C.g; if (!g || C.eye) return; g.yaw -= dx * 0.0052; g.pitch += dy * 0.0045; C.idle = 0; V.lim(); };
  V.zoom = f => { const g = C.g; if (!g) return; g.d *= f; C.idle = 0; V.lim(); };
  V.pan = (dx, dy) => { const g = C.g; if (!g || C.mode === 'follow' || C.eye) return; const k = (2 * g.d * Math.tan((cam.fov * Math.PI) / 360)) / V.h, sy = Math.sin(g.yaw), cy = Math.cos(g.yaw), sp = Math.sin(g.pitch), cp = Math.cos(g.pitch); g.x -= (dx * cy + dy * sp * sy * 1) * k; g.z -= (-dx * sy + dy * sp * cy) * k; g.y += dy * cp * k; C.idle = 0; V.lim(); };
  const v3 = {};
  function camera(dt) {
    const g = C.g, c = C.c; if (!g) return; C.idle = (C.idle || 0) + dt; const T = V.life && (C.mode === 'follow' || C.eye) ? V.life.focus() : null;
    /* cách vẽ nhẹ giữ khung đứng yên lâu nhất có thể: tép đi xa giữa khung mới dời, trưng bày thì đổi góc từng chặng */
    if (T) { const y = T.y + T.L * 0.08, q = N.on && !C.eye ? Math.hypot(T.x - g.x, y - g.y, T.z - g.z) : 9; if (q > T.L * (C.held ? 0.95 : 0.2)) { C.held = false; g.x = T.x; g.y = y; g.z = T.z; } else C.held = true; }
    if (C.show) turn(g, N.on ? (Math.floor(U.uTime.value / 26) + 0.5) * 26 : U.uTime.value);
    const k = 1 - Math.exp(-dt * (T ? 3.4 : C.show && N.on ? 1.4 : 6.5)); let far = 0; for (const n of AX) { c[n] += (g[n] - c[n]) * k; far = Math.max(far, Math.abs(g[n] - c[n]) * (n === 'yaw' || n === 'pitch' ? c.d : 1)); } if (far < 0.004) for (const n of AX) c[n] = g[n];
    if (C.eye && T) { const a = T.yaw, e = 1 - Math.exp(-dt * 4), px = T.x - Math.cos(a) * T.L * 0.95, pz = T.z + Math.sin(a) * T.L * 0.95, py = T.y + T.L * 0.42; v3.p = v3.p || new THREE.Vector3(px, py, pz); v3.t = v3.t || new THREE.Vector3(); v3.p.lerp(v3.v = (v3.v || new THREE.Vector3()).set(clamp(px, -GR.w / 2 + 0.7, GR.w / 2 - 0.7), Math.max(py, V.height(px, pz) + 0.5), clamp(pz, -GR.d / 2 + 0.7, GR.d / 2 - 0.7)), e); v3.t.lerp(v3.v.set(T.x + Math.cos(a) * T.L * 2.4, T.y + T.L * 0.12, T.z - Math.sin(a) * T.L * 2.4), e); cam.near = 0.1; cam.position.copy(v3.p); cam.lookAt(v3.t); cam.updateProjectionMatrix(); speed(dt); return; }
    v3.p = null; place(cam, c); speed(dt);
  }
  const AX = ['x', 'y', 'z', 'yaw', 'pitch', 'd'];
  /* đặt máy quay k theo tư thế c: tâm nhìn, góc xoay, góc ngẩng, khoảng cách */
  const place = (k, c) => { const cp = Math.cos(c.pitch), x = c.x + Math.sin(c.yaw) * cp * c.d, z = c.z + Math.cos(c.yaw) * cp * c.d; let y = c.y + Math.sin(c.pitch) * c.d; if (Math.abs(x) < GR.w / 2 && Math.abs(z) < GR.d / 2) y = Math.max(y, V.height(x, z) + 0.8); if (k.near !== 0.5) { k.near = 0.5; k.updateProjectionMatrix(); } k.position.set(x, Math.max(0.4, y), z); k.lookAt(c.x, c.y, c.z); };
  const speed = dt => { const p = cam.position, o = C.at || (C.at = p.clone()), v = C.vel || (C.vel = new THREE.Vector3()), q = Math.min(1, dt * 4); if (dt > 0) { v.x += ((p.x - o.x) / dt - v.x) * q; v.y += ((p.y - o.y) / dt - v.y) * q; v.z += ((p.z - o.z) / dt - v.z) * q; if (v.lengthSq() > 900) v.setLength(30); } o.copy(p); };
  /* chỗ máy quay sẽ tới sau lead giây: cách vẽ nhẹ vẽ sẵn tấm nền cho góc nhìn đó */
  V.goal = (k, lead) => {
    k.fov = cam.fov; k.aspect = cam.aspect; k.near = cam.near; k.far = cam.far;
    if (C.eye && v3.p) { k.position.copy(cam.position); if (C.vel) k.position.addScaledVector(C.vel, lead); k.quaternion.copy(cam.quaternion); } else place(k, C.g);
    k.setViewOffset(V.w, V.h, V.pad.r / 2, (V.pad.b - V.pad.t) / 2, V.w, V.h); k.updateMatrixWorld();
  };
  const turn = (g, t) => { g.yaw = Math.sin(t * 0.045) * 0.62; g.pitch = 0.17 + 0.1 * Math.sin(t * 0.031); };
  /* mặt kính bên sd có nằm trong khung của máy quay k không */
  const paneIn = (k, sd) => { const v = v3.c || (v3.c = new THREE.Vector4()); let l = 1, r = 1, t = 1, b = 1; for (const y of [0, GR.h + 1]) for (const z of [-GR.d / 2, GR.d / 2]) { v.set((sd * GR.w) / 2, y, z, 1).applyMatrix4(k.matrixWorldInverse).applyMatrix4(k.projectionMatrix); if (v.x > -v.w) l = 0; if (v.x < v.w) r = 0; if (v.y > -v.w) b = 0; if (v.y < v.w) t = 0; } return !(l || r || t || b); };
  /* mức đồ họa thấp không vẽ phản chiếu: mặt kính bên đặc lại cho khỏi thấy khoảng đen phía sau */
  const dress = (V.dress = (k, level) => { Lay.front.visible = !C.eye && k.position.z > GR.d / 2 + 0.5; if (Lay.mir) Lay.mir.forEach(M => { M.g.visible = level > 0 && M.sd * k.position.x < GR.w / 2 && paneIn(k, M.sd); }); if (Lay.side) Lay.side.uniforms.uOp.value = level > 0 ? 0 : 1; });
  /* bóng đổ ôm sát vùng đang nhìn để luôn nét */
  function shadow(c) {
    const hw = GR.w / 2, hd = GR.d / 2, e = clamp(c.d * Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.aspect) * 1.25, 8, Math.max(hw, hd) * 1.15), x = clamp(c.x, -Math.max(0, hw - e * 0.8), Math.max(0, hw - e * 0.8)), z = clamp(c.z, -Math.max(0, hd - e * 0.6), Math.max(0, hd - e * 0.6)), s = key.shadow.camera, st = (2 * e) / key.shadow.mapSize.x * 4, X = Math.round(x / st) * st, Z = Math.round(z / st) * st, E = Math.ceil(e);
    key.target.position.set(X, GR.base, Z); key.position.set(X + U.uSunW.value.x * 70, GR.base + U.uSunW.value.y * 70, Z + U.uSunW.value.z * 70); if (s.right !== E) { s.left = s.bottom = -E; s.right = s.top = E; s.near = 25; s.far = 95; s.updateProjectionMatrix(); }
  }
  V.shade = shadow;

  /* ---------- vòng vẽ ---------- */
  let cf = 0;
  V.frame = (S, dt) => {
    if (!V.ok || !TK || V.lost) return; const d = Math.min(dt, 0.16), t0 = (Q.t0 = clock()); U.uTime.value += d; V.S = S; V.resize(); V.light(S, TK, d); V.life && V.life.update(S, TK, d); offset(d); camera(d); U.uPx.value = pxOf(cam, V.h * Q.dpr); cam.updateMatrixWorld(); cf++;
    if (G.Pics && G.Pics.run(d)) { /* ảnh phụ vừa dùng tạm góc canvas */ }
    if (N.on) N.frame(S, TK, d); else draw();
    gauge(t0);
  };
  const pxOf = (V.pxOf = (k, h) => (2 * Math.tan((k.fov * Math.PI) / 360)) / h);
  V.caus = t => { const m = cS.children[0]; m.geometry = m.userData.g[N.on ? 1 : 0]; cM.uniforms.t.value = t * 2.1; const cc = R.getClearColor(cA.t || (cA.t = new THREE.Color())), ca = R.getClearAlpha(); R.setClearColor(0, 1); R.setRenderTarget(cRT); R.clear(); R.render(cS, cC); R.setRenderTarget(null); R.setClearColor(cc, ca); };
  /* vẽ trọn cảnh, dành cho máy có card đồ họa */
  const draw = () => {
    shadow(C.c); dress(cam, Q.level); pebbles(cam, Q.level, U.uPx.value); if (Q.level > 0 || cf % 2) V.caus(U.uTime.value);
    R.shadowMap.needsUpdate = !(R.shadowMap.autoUpdate = Q.level > 0) && cf % 12 === 1; R.render(scene, cam);
  };
  V.snap = S => { V.light(S, TK, 99); V.life && V.life.update(S, TK, 0.016); };
  V.photo = () => new Promise(res => { /* ảnh lấy trọn khung, không lệch theo bảng đang mở */ const o = cam.view && cam.view.enabled; if (o) cam.clearViewOffset(); const un = N.on && N.shot(V.S, TK); if (!un) R.render(scene, cam); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); if (un) un(); if (o) cam.setViewOffset(V.w, V.h, pd.x, pd.y, V.w, V.h); res(c); });
  /* tia từ điểm chạm tới nền bể */
  V.floorAt = (px, py) => { const v = new THREE.Vector3((px / V.w) * 2 - 1, 1 - (py / V.h) * 2, 0.5).unproject(cam), o = cam.position, dx = v.x - o.x, dy = v.y - o.y, dz = v.z - o.z; const l = Math.hypot(dx, dy, dz); let hit = null; for (let t = 1; t < 400; t += 0.35) { const x = o.x + (dx / l) * t, y = o.y + (dy / l) * t, z = o.z + (dz / l) * t; if (Math.abs(x) > GR.w / 2 || Math.abs(z) > GR.d / 2) { if (hit) break; continue; } hit = { x, z }; if (y < GR.at(x, z) + 0.4) return { x: x / GR.w, z: z / GR.d, hit: 1 }; } return hit ? { x: clamp(hit.x / GR.w, -0.46, 0.46), z: clamp(hit.z / GR.d, -0.45, 0.45), hit: 0 } : null; };
  V.project = (x, y, z) => { const v = (v3.q = v3.q || new THREE.Vector3()).set(x, y, z).project(cam); return [((v.x + 1) / 2) * V.w, ((1 - v.y) / 2) * V.h, v.z]; };
  V.pickDecor = (px, py) => { const rc = new THREE.Raycaster(); rc.layers.enable(3); rc.setFromCamera(new THREE.Vector2((px / V.w) * 2 - 1, 1 - (py / V.h) * 2), cam); const h = rc.intersectObjects([...Lay.deco.values()].map(e => e.m), false); if (h.length) return h[0].object.userData.id; let b = null, bd = 44; Lay.deco.forEach((e, id) => { const p = V.project(e.m.position.x, e.m.position.y + 1.2, e.m.position.z), q = Math.hypot(p[0] - px, p[1] - py); if (q < bd) { bd = q; b = id; } }); return b; };
})(typeof window !== 'undefined' ? window : globalThis);
