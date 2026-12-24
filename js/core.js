/* Core. Renderer, sky, lighting, shadows, shared helpers. */
window.PN = { ASSETS: window.PN_ASSETS || [] };
(function (PN) {
'use strict';
const $ = id => document.getElementById(id); PN.$ = $;
function fail(msg) { PN.failed = true; const e = $('loadErr'); e.hidden = false; if (msg) e.firstElementChild.textContent = msg; }
if (!window.THREE) { fail(); return; }
const T = THREE; PN.T = T;

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20261224);
Object.assign(PN, {
  mulberry32, rnd,
  rr: (a, b) => a + (b - a) * rnd(),
  pick: a => a[Math.floor(rnd() * a.length)],
  clamp: (v, a, b) => v < a ? a : v > b ? b : v,
  lerp: (a, b, t) => a + (b - a) * t,
  damp: (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt)),
  smooth: (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); },
  col: h => new T.Color(h).convertSRGBToLinear(),
  wrapAngle: a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; },
  reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
});
const col = PN.col;

/* ---------- renderer ---------- */
const canvas = $('game');
let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });   /* edges are smoothed in fx.js, on the off-screen picture */ }
catch (e) { fail('This browser could not start WebGL, which the game needs.'); return; }
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
scene.fog = new T.Fog(0xffffff, 300, 2000);
const camera = new T.PerspectiveCamera(60, 1, 0.32, 7000);
Object.assign(PN, { canvas, renderer, scene, camera });

/* ---------- geometry merge helper (bakes transforms and a flat colour per part) ---------- */
PN.Merge = class {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  add(geo, m, color) {
    const g = geo.index ? geo.toNonIndexed() : geo, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    const nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), ca = color ? null : g.attributes.color, c = color || WHITE;
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      if (ca) this.c.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else this.c.push(c.r, c.g, c.b);
      if (ua) this.u.push(ua.getX(i), ua.getY(i)); else this.u.push(0, 0);
    }
    return this;
  }
  get empty() { return this.p.length === 0; }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    return g;
  }
};
const WHITE = new T.Color(1, 1, 1);
const _e = new T.Euler(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3();
/* matrix from position, euler rotation and scale */
PN.M = (x, y, z, rx, ry, rz, sx, sy, sz) => {
  _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(x || 0, y || 0, z || 0);
  _s.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz);
  return new T.Matrix4().compose(_p, _q, _s);
};

/* ---------- optional image slots (see image-prompts.md) ---------- */
const maxAniso = renderer.capabilities.getMaxAnisotropy();
PN.has = file => PN.ASSETS.indexOf(file) >= 0;
PN.slot = function (file, onload) {
  if (!PN.has(file)) return;
  const img = new Image();
  img.onload = () => { const t = new T.Texture(img); t.encoding = T.sRGBEncoding; t.anisotropy = Math.min(8, maxAniso); t.needsUpdate = true; onload(t, img); };
  img.src = 'assets/' + file;
};
/* ---------- optional 3D models (.glb in assets/models/, switched on in js/assets.js) ---------- */
PN.MODELS = window.PN_MODELS || {}; PN.modelIssues = []; PN.modelsLoaded = [];
let loaderReady = null;
function gltfLoader() {
  if (!loaderReady) loaderReady = new Promise((res, rej) => {
    if (T.GLTFLoader) return res();
    const sc = document.createElement('script'); sc.src = 'js/lib/GLTFLoader.js';
    sc.onload = () => res(); sc.onerror = () => rej(new Error('the model loader could not be downloaded')); document.head.appendChild(sc);
  });
  return loaderReady;
}
PN.loadModel = function (entry, done) {
  const o = typeof entry === 'string' ? { file: entry } : entry; if (!o || !o.file) return;
  const bad = why => { PN.modelIssues.push(o.file + ': ' + why); console.warn('[models] ' + o.file + ': ' + why); if (PN.notify) PN.notify(); };
  gltfLoader().then(() => new T.GLTFLoader().load('assets/models/' + o.file,
    g => { try { done(g, o); PN.modelsLoaded.push(o.file); if (PN.notify) PN.notify(); } catch (e) { bad(e.message); } },
    undefined, () => bad('file missing or unreadable. Export it as .glb without Draco or Meshopt compression')), e => bad(e.message));
};
PN.canvasTex = function (c, repeat) {
  const t = new T.CanvasTexture(c); if (repeat !== false) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.encoding = T.sRGBEncoding; t.anisotropy = Math.min(8, maxAniso); return t;
};

/* ---------- lights ---------- */
const hemi = new T.HemisphereLight(0xffffff, 0x888888, 0.8); scene.add(hemi);
const sun = new T.DirectionalLight(0xffffff, 2); sun.castShadow = true;
sun.shadow.mapSize.set(3072, 3072);
const sc = sun.shadow.camera; sc.left = -105; sc.right = 105; sc.top = 105; sc.bottom = -105; sc.near = 1; sc.far = 900;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.16; sun.shadow.radius = 1.8;   /* a small offset keeps shadows touching the feet and the tyres that cast them */
scene.add(sun, sun.target);
const sunDir = new T.Vector3(0, 1, 0); PN.sunDir = sunDir;
const shR = new T.Vector3(), shU = new T.Vector3(), shP = new T.Vector3(), shY = new T.Vector3(0, 1, 0);
PN.focusShadow = (x, z) => {
  /* move the shadow area in whole shadow pixels along the light's own axes, so shadow edges never crawl or jump as you travel */
  const tex = (sc.right - sc.left) / sun.shadow.mapSize.x;
  shR.crossVectors(shY, sunDir); if (shR.lengthSq() < 1e-6) shR.set(1, 0, 0); shR.normalize(); shU.crossVectors(sunDir, shR).normalize();
  shP.set(x, 0, z); const a = Math.round(shP.dot(shR) / tex) * tex, b = Math.round(shP.dot(shU) / tex) * tex, c = shP.dot(sunDir);
  shP.copy(shR).multiplyScalar(a).addScaledVector(shU, b).addScaledVector(sunDir, c);
  sun.target.position.copy(shP); sun.position.copy(shP).addScaledVector(sunDir, 420);
};

/* ---------- sky ---------- */
const SKIES = {
  afternoon: { label: 'Day', top: '#1c6fd0', mid: '#5fa8ea', low: '#a9d3f3', hor: '#e6e6de', gnd: '#b9ad97', sunDir: [-0.52, 0.6, 0.42], sunCol: '#ffe6bd', sunInt: 2.85, hemiSky: '#b6d4ff', hemiGnd: '#a48c6a', hemiInt: 0.6, fogNear: 300, fogFar: 1900, exposure: 0.86, emissive: 0, lamps: 0, stars: 0, cloud: '255,255,255', cloudA: 0.9, glow: '255,246,220', glowR: 150, file: 'sky_day.jpg', clouds: { lit: '#ffffff', shade: '#9fb0cb', cover: 0.56, alpha: 0.96 } },
  dusk: { label: 'Evening', top: '#232a72', mid: '#a04c9c', low: '#ff7d6b', hor: '#ffc27a', gnd: '#6f5560', fog: '#e9a48e', sunDir: [-0.88, 0.2, 0.28], sunCol: '#ffc79c', sunInt: 2.3, hemiSky: '#a9b6f2', hemiGnd: '#74656c', hemiInt: 0.85, fogNear: 300, fogFar: 2100, exposure: 1.0, emissive: 0.55, lamps: 0.6, stars: 0, cloud: '255,170,150', cloudA: 0.85, glow: '255,214,150', glowR: 210, file: 'sky_sunset.jpg', clouds: { lit: '#ffb694', shade: '#6f4c80', cover: 0.56, alpha: 0.9 } },
  night: { label: 'Night', top: '#030714', mid: '#0c1636', low: '#1a2450', hor: '#262f5c', gnd: '#12162c', sunDir: [0.45, 0.62, -0.5], sunCol: '#a3b8ff', sunInt: 0.16, hemiSky: '#3e4e8c', hemiGnd: '#1a1a28', hemiInt: 0.86, fogNear: 180, fogFar: 1500, exposure: 1.12, emissive: 1, lamps: 1, stars: 1, cloud: '66,78,120', cloudA: 0.4, glow: '205,218,255', glowR: 70, file: 'sky_night.jpg', clouds: { lit: '#39446a', shade: '#141a32', cover: 0.57, alpha: 0.8 } }
};
PN.SKIES = SKIES;
const skyCanvas = document.createElement('canvas'); skyCanvas.width = 2048; skyCanvas.height = 1024;
const skyTex = new T.CanvasTexture(skyCanvas); skyTex.encoding = T.sRGBEncoding;
/* opacity 0 is not drawn as see-through here (the material is opaque). It marks sky pixels in the alpha channel for the light shafts */
const skyMat = new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false, opacity: 0 });
const dome = new T.Mesh(new T.SphereGeometry(6000, 40, 24), skyMat); dome.frustumCulled = false; scene.add(dome);
PN.skyDome = dome;
const envScene = new T.Scene(); envScene.add(new T.Mesh(new T.SphereGeometry(40, 32, 16), skyMat));
const pmrem = new T.PMREMGenerator(renderer); let envRT = null;
const skyImages = {}, skyInfo = {};
const sunTrue = new T.Vector3(0, 1, 0); PN.sunTrue = sunTrue; PN.skyLook = { hor: new T.Color(), zen: new T.Color() };
/* find the sun or moon and the horizon colours in a 360 degree sky image, so the light and the haze match the picture */
function readSky(img) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 256, 128);
  const d = g.getImageData(0, 0, 256, 128).data, L = (x, y) => { const o = (y * 256 + (x + 256) % 256) * 4; return d[o] + d[o + 1] + d[o + 2]; };
  let best = -1, bx = 0, by = 0;
  for (let y = 3; y < 64; y++) for (let x = 0; x < 256; x++) { let v = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) v += L(x + i, y + j); if (v > best) { best = v; bx = x; by = y; } }
  const avg = (y0, y1) => { let r = 0, gg = 0, b = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < 256; x++) { const o = (y * 256 + x) * 4; r += d[o]; gg += d[o + 1]; b += d[o + 2]; n++; } return new T.Color(r / n / 255, gg / n / 255, b / n / 255).convertSRGBToLinear(); };
  const th = (bx + 0.5) / 256 * 2 * Math.PI, ph = (by + 0.5) / 128 * Math.PI;
  return { sun: new T.Vector3(-Math.cos(th) * Math.sin(ph), Math.cos(ph), Math.sin(th) * Math.sin(ph)), hor: avg(59, 63), zen: avg(14, 40) };
}

function paintSky(p) {
  const g = skyCanvas.getContext('2d'), W = 2048, H = 1024, r = mulberry32(99);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, p.top); gr.addColorStop(0.4, p.mid); gr.addColorStop(0.47, p.low || p.mid); gr.addColorStop(0.5, p.hor); gr.addColorStop(0.515, p.gnd); gr.addColorStop(1, p.gnd);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (p.stars) for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.25 + r() * 0.75) + ')'; const s = r() < 0.08 ? 2.2 : 1.2; g.fillRect(r() * W, r() * H * 0.47, s, s); }
  /* sun or moon: SphereGeometry maps direction d to u = atan2(d.z, -d.x) / 2pi, v from the top = acos(d.y) / pi */
  const d = new T.Vector3().fromArray(p.sunDir).normalize();
  const u = ((Math.atan2(d.z, -d.x) / (2 * Math.PI)) % 1 + 1) % 1, sx = u * W, sy = Math.acos(d.y) / Math.PI * H;
  for (const ox of [-W, 0, W]) {
    const rg = g.createRadialGradient(sx + ox, sy, 0, sx + ox, sy, p.glowR * 2.4);
    rg.addColorStop(0, 'rgba(' + p.glow + ',1)'); rg.addColorStop(0.07, 'rgba(' + p.glow + ',0.95)'); rg.addColorStop(0.1, 'rgba(' + p.glow + ',0.45)'); rg.addColorStop(1, 'rgba(' + p.glow + ',0)');
    g.fillStyle = rg; g.fillRect(sx + ox - p.glowR * 2.4, sy - p.glowR * 2.4, p.glowR * 4.8, p.glowR * 4.8);
  }
  /* clouds: clusters of soft puffs, wrapped across the seam */
  for (let i = 0; i < 46; i++) {
    const cx = r() * W, cy = H * (0.2 + r() * 0.27), w = 90 + r() * 210, n = 5 + Math.floor(r() * 7), a = p.cloudA * (0.35 + r() * 0.65);
    for (let k = 0; k < n; k++) {
      const px = cx + (r() - 0.5) * w * 1.6, py = cy + (r() - 0.5) * w * 0.16, pr = w * (0.22 + r() * 0.3);
      for (const ox of [-W, 0, W]) {
        g.save(); g.translate(px + ox, py); g.scale(1, 0.42);
        const cg = g.createRadialGradient(0, 0, 0, 0, 0, pr); cg.addColorStop(0, 'rgba(' + p.cloud + ',' + a + ')'); cg.addColorStop(1, 'rgba(' + p.cloud + ',0)');
        g.fillStyle = cg; g.beginPath(); g.arc(0, 0, pr, 0, 7); g.fill(); g.restore();
      }
    }
  }
}
const skyListeners = []; PN.onSky = f => { skyListeners.push(f); if (PN.sky) f(PN.sky); };
PN.setSky = function (name) {
  const p = SKIES[name] || SKIES.afternoon; PN.sky = p; PN.skyName = name;
  hemi.color.copy(col(p.hemiSky)); hemi.groundColor.copy(col(p.hemiGnd)); hemi.intensity = p.hemiInt;
  sun.color.copy(col(p.sunCol)); sun.intensity = p.sunInt; sunDir.fromArray(p.sunDir).normalize(); sunTrue.copy(sunDir);
  scene.fog.color.copy(col(p.fog || p.hor)); scene.fog.near = p.fogNear; scene.fog.far = p.fogFar;
  PN.skyLook.hor.copy(col(p.hor)); PN.skyLook.zen.copy(col(p.mid));
  const info = skyImages[name] && skyInfo[name];
  if (info) {                                                            /* a sky picture is in use: light from where its sun is, but never lower than about 11 degrees */
    sunTrue.copy(info.sun); sunDir.copy(info.sun); if (sunDir.y < 0.2) { sunDir.y = 0.204 * Math.hypot(sunDir.x, sunDir.z); sunDir.normalize(); }
    scene.fog.color.copy(info.hor); PN.skyLook.hor.copy(info.hor); PN.skyLook.zen.copy(info.zen);
  }
  renderer.toneMappingExposure = p.exposure;
  if (skyImages[name]) skyTex.image = skyImages[name]; else { paintSky(p); skyTex.image = skyCanvas; }
  skyTex.needsUpdate = true;
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0, 0.1, 100); scene.environment = envRT.texture;
  skyListeners.forEach(f => f(p));
};
Object.keys(SKIES).forEach(k => PN.slot(SKIES[k].file, (t, img) => { skyImages[k] = img; try { skyInfo[k] = readSky(img); } catch (e) {} if (PN.skyName === k) PN.setSky(k); }));

/* ---------- clouds: one flat sheet high over the city, drifting on the wind ---------- */
(function () {
  /* a tiling noise picture. Red and green hold two different cloud fields */
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N);
  const sm = t => t * t * (3 - 2 * t);
  const field = seed => {
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, out = new Float32Array(N * N); let wt = 0.5, lo = 9, hi = -9;
    for (const n of [4, 8, 16, 32, 64, 128]) {
      const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd();
      for (let y = 0; y < N; y++) { const fy0 = y / N * n, y0 = Math.floor(fy0), ty = sm(fy0 - y0), r0 = (y0 % n) * n, r1 = ((y0 + 1) % n) * n;
        for (let x = 0; x < N; x++) { const fx0 = x / N * n, x0 = Math.floor(fx0), tx = sm(fx0 - x0), c0 = x0 % n, c1 = (x0 + 1) % n; out[y * N + x] += wt * ((a[r0 + c0] * (1 - tx) + a[r0 + c1] * tx) * (1 - ty) + (a[r1 + c0] * (1 - tx) + a[r1 + c1] * tx) * ty); } }
      wt *= 0.5;
    }
    for (let i = 0; i < out.length; i++) { lo = Math.min(lo, out[i]); hi = Math.max(hi, out[i]); }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
    return out;
  };
  const A = field(7), B = field(4211);
  for (let i = 0; i < N * N; i++) { im.data[i * 4] = A[i] * 255; im.data[i * 4 + 1] = B[i] * 255; im.data[i * 4 + 2] = 0; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  const tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  const U = { tN: { value: tex }, uTime: { value: 0 }, uCover: { value: 0.5 }, uAlpha: { value: 0.9 }, uLit: { value: new T.Color() }, uShade: { value: new T.Color() }, uSun: { value: new T.Vector2(1, 0) } };
  const mat = new T.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide,
    /* colour blends as usual, but the "this pixel is sky" mark in alpha is left alone, so light shafts still come through */
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: 'varying vec2 vW; varying vec2 vC; void main() { vC = position.xy; vec3 w = vec3(cameraPosition.x + position.x * 5600.0, 620.0, cameraPosition.z + position.y * 5600.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
    fragmentShader: [
      'uniform sampler2D tN; uniform float uTime, uCover, uAlpha; uniform vec3 uLit, uShade; uniform vec2 uSun; varying vec2 vW; varying vec2 vC;',
      'float dens(vec2 p) { vec2 q = p * 0.00013 + uTime * vec2(0.0012, 0.00045);',
      '  return texture2D(tN, q).r * 0.6 + texture2D(tN, q * 2.7 + uTime * vec2(0.0019, -0.0006)).g * 0.28 + texture2D(tN, q * 7.3 + uTime * vec2(0.0045, 0.0017)).r * 0.12; }',
      'void main() {',
      '  float d = dens(vW), m = smoothstep(uCover, uCover + 0.085, d);',
      '  float fade = 1.0 - smoothstep(0.3, 0.98, length(vC));',
      '  if (m * fade < 0.004) discard;',
      '  float d2 = dens(vW + uSun * 260.0);',
      '  float lit = clamp(0.78 + (d - d2) * 5.0 - (d - uCover) * 1.6, 0.0, 1.0);          /* bright on the side facing the sun, grey in the thick middle */',
      '  gl_FragColor = vec4(mix(uShade, uLit, lit), m * fade * uAlpha);',
      '  #include <encodings_fragment>',
      '}'].join('\n')
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false; mesh.renderOrder = -5;
  mesh.onBeforeRender = () => { U.uTime.value = performance.now() / 1000; };
  scene.add(mesh); PN.clouds = mesh;
  PN.onSky(p => { const c = p.clouds || {}; U.uLit.value.copy(col(c.lit || '#ffffff')); U.uShade.value.copy(col(c.shade || '#aab6c8')); U.uCover.value = c.cover !== undefined ? c.cover : 0.5; U.uAlpha.value = c.alpha !== undefined ? c.alpha : 0.9; U.uSun.value.set(sunTrue.x, sunTrue.z).normalize(); });
})();

/* send every texture and shader to the graphics card now, so the first look down a new street does not hitch */
PN.warm = function () {
  try {
    const seen = new Set();
    scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap']) { const t = m[k]; if (t && t.image && !t.isCubeTexture && !seen.has(t)) { seen.add(t); renderer.initTexture(t); } } });
    renderer.compile(scene, camera);
  } catch (e) { console.warn('[warm]', e.message); }
};
/* ---------- quality ---------- */
PN.quality = 'high'; PN.resScale = 1;
/* never draw more than about 3.2 million pixels, whatever the screen */
function ratio() { const base = PN.quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1; return Math.max(0.5, Math.min(base, Math.sqrt(3.2e6 / (innerWidth * innerHeight))) * PN.resScale); }
PN.setQuality = function (q, scale) { PN.quality = q; PN.resScale = scale || 1; sun.castShadow = q === 'high'; PN.resize(); };
PN.resize = function () { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio()); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (PN.onResize) PN.onResize(); };
addEventListener('resize', PN.resize);
PN.resize();
})(window.PN);
