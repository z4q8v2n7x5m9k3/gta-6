/* Game. Player physics, rope, driving hand-off, camera, HUD, input, audio, main loop. */
(function (PN) {
'use strict';
if (!PN || PN.failed) return;
const T = PN.T, { $, clamp, lerp, damp, col, wrapAngle, scene, camera, renderer, canvas } = PN, C = PN.city, V = PN.vehicles, { HALF, X_SEA, spawn } = C;


/* ---------- player ---------- */
let CH = new PN.Character();
const P = { pos: new T.Vector3(), vel: new T.Vector3(), grounded: false, rope: null, yaw: 0, wallT: -9, wnx: 0, wnz: 0, dive: false, wx: 0, wz: 0, airT: 0, mode: 'foot', platVX: 0, platVZ: 0, ev: {}, accel: 0, turn: 0, prevSpeed: 0, sprint: false };
PN.player = P;
const R = 0.42, HT = 1.8, G = 24, H = 1 / 120;
const cam = { yaw: 0, pitch: 0.26, shake: 0 };
const ropeMesh = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 1, 6).translate(0, 0.5, 0), new T.MeshBasicMaterial({ color: col('#f2f4f5') }));
ropeMesh.visible = false; ropeMesh.castShadow = true; scene.add(ropeMesh);
const anchorDot = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), new T.MeshBasicMaterial({ color: col('#2de2e6') })); anchorDot.visible = false; scene.add(anchorDot);
const blob = new T.Mesh(new T.CircleGeometry(0.55, 18), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

const inp = { gas: 0, steer: 0, hand: false };

/* ---------- state ---------- */
let state = 'menu', autoCam = true, lastLook = -9, clock = 0, jumpBuf = 0, swingHeld = false, mouseSwing = false, swingKey = null, muted = false;
try { muted = localStorage.getItem('neon-tide-sound') === 'off'; } catch (e) {}
const keys = {};
const SKY_ORDER = ['dusk', 'afternoon', 'night']; let skyName = 'dusk';
try { const s = localStorage.getItem('neon-tide-sky'); if (SKY_ORDER.indexOf(s) >= 0) skyName = s; } catch (e) {}

function placeAt(x, y, z, yaw) { P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.rope = null; P.grounded = false; P.yaw = yaw + Math.PI; cam.yaw = yaw; cam.pitch = 0.26; camera.position.set(x + Math.sin(yaw) * 9, y + 4, z + Math.cos(yaw) * 9); }
function leaveCar() { if (P.mode === 'drive') { V.exit(); P.mode = 'foot'; CH.setVisible(true); audio.engine(false); } }
/* the last place the player stood on dry land, for coming back after a fall into the sea */
const safe = { x: spawn.x, y: spawn.y, z: spawn.z, yaw: spawn.yaw };
/* where a game starts: the rooftop, or your front gate (Settings > Spawn at) */
let spawnHome = false; try { spawnHome = localStorage.getItem('krish-spawn') === 'home'; } catch (e) {}
function toStart() { if (spawnHome && PN.home) return toHome(); leaveCar(); placeAt(spawn.x, spawn.y, spawn.z, spawn.yaw); }
function toHome() { if (!PN.home) return; const d = PN.home.door; leaveCar(); placeAt(d.x, d.y, d.z, d.yaw); }   /* at your front gate, looking at the house */
function respawn() { placeAt(safe.x, safe.y + 0.4, safe.z, safe.yaw); }

/* ---------- audio: the car you drive, kept low. Everything else in the game is silent, and the music comes from the radio ---------- */
let wet = null, audioLoop = null, actx = null, master = null, skidGain = null, brakeGain = null, noiseBuf = null, eng = null;
function initAudio() {
  if (actx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; actx = new AC(); master = actx.createGain(); master.gain.value = muted ? 0 : 0.42;
    const comp = actx.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18; master.connect(comp); comp.connect(actx.destination);   /* keeps loud moments from clipping */
    const len = actx.sampleRate * 2; noiseBuf = actx.createBuffer(1, len, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    /* a short street echo for the horn and for crashes */
    const rl = Math.floor(actx.sampleRate * 1.4), rb = actx.createBuffer(2, rl, actx.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = rb.getChannelData(ch); for (let i = 0; i < rl; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3.2); }
    const rv = actx.createConvolver(); rv.buffer = rb; wet = actx.createGain(); wet.gain.value = 0.2; wet.connect(rv); rv.connect(master);
    const loop = (type, freq, q) => { const src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = actx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(master); src.start(); g.filter = f; return g; };
    audioLoop = loop; skidGain = loop('bandpass', 1900, 2.5); brakeGain = loop('bandpass', 3100, 14);   /* tyres sliding, brakes biting */
  } catch (e) { actx = null; }
}
const send = (g, rev) => { g.connect(master); if (rev && wet) g.connect(wet); };
function tone(freq, delay, dur, type, vol, freq2, rev) {
  if (!actx) return; const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || 0.2, t + 0.016); g.gain.exponentialRampToValueAtTime(0.001, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.03); o.connect(g); send(g, rev); o.start(t); o.stop(t + dur + 0.06);   /* fades in and right out to silence, so it never clicks */
}
/* a burst of filtered noise. freq2 sweeps the filter, q narrows it, delay starts it later */
function burst(freq, dur, vol, type, freq2, q, rev, delay) {
  if (!actx) return; const t = actx.currentTime + (delay || 0), src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); src.buffer = noiseBuf; f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq, t);
  if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur); if (q) f.Q.value = q;
  const up = Math.min(0.012, dur * 0.25); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + up); g.gain.exponentialRampToValueAtTime(0.001, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.03); src.connect(f); f.connect(g); send(g, rev); src.start(t, Math.random()); src.stop(t + dur + 0.06);
}
const ENGINE = { bike: 1.85, sport: 1.2, muscle: 0.92, bus: 0.62, pickup: 0.85, suv: 0.88 };   /* how high each engine sings */
const audio = PN.audio = {
  door() { burst(2600, 0.03, 0.05, 'bandpass', 0, 2); tone(110, 0.02, 0.16, 'sine', 0.12, 50); burst(320, 0.16, 0.09, 'lowpass', 120, 0, false, 0.02); },      /* latch, then the thunk */
  ignition(bike) { for (let i = 0; i < 5; i++) burst(bike ? 520 : 280, 0.05, 0.045, 'lowpass', 0, 0, false, i * 0.075); tone(bike ? 95 : 52, 0.38, 0.32, 'sawtooth', 0.035, bike ? 170 : 92); },   /* the starter turning, then the engine catching */
  stop() { burst(240, 0.3, 0.04, 'lowpass', 60); },
  horn(bike) { if (bike) { tone(660, 0, 0.3, 'square', 0.02, 0, true); return; } tone(415, 0, 0.45, 'triangle', 0.05, 0, true); tone(523, 0, 0.45, 'triangle', 0.043, 0, true); },
  crash(v) {
    const k = clamp(v / 18, 0.15, 1); burst(2600, 0.22, 0.2 * k, 'bandpass', 500, 0.7, true); burst(260, 0.5, 0.26 * k, 'lowpass', 70); tone(74, 0, 0.26, 'sine', 0.22 * k, 36);
    [173, 311].forEach((f, i) => tone(f * (0.9 + Math.random() * 0.2), 0.01 * i, 0.2, 'triangle', 0.028 * k, f * 0.7, true));                             /* bent metal */
    if (k > 0.55) for (let i = 0; i < 5; i++) tone(2600 + Math.random() * 3200, 0.05 + i * 0.045 + Math.random() * 0.03, 0.09, 'sine', 0.015 * k, 0, true);   /* glass */
    cam.shake = Math.max(cam.shake, k * 0.5);
  },
  /* engine: two saws an octave apart and a sub, pushed through a soft clipper and a filter that opens with revs, plus exhaust noise under load */
  engine(on, kind) {
    if (!actx) return;
    if (on && !eng) {
      const mk = (type, vol) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = type; g.gain.value = vol; o.connect(g); o.start(); return [o, g]; };
      const a = mk('sawtooth', 0.6), b = mk('sawtooth', 0.3), c = mk('sine', 0.9), sh = actx.createWaveShaper(), f = actx.createBiquadFilter(), g = actx.createGain(), cv = new Float32Array(257);
      for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 1.7); sh.curve = cv; sh.oversample = '2x'; f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 0.8; g.gain.value = 0;
      a[1].connect(sh); b[1].connect(sh); c[1].connect(sh); sh.connect(f); f.connect(g); g.connect(master);
      const xg = audioLoop('bandpass', 170, 1.1); eng = { o1: a[0], o2: b[0], o3: c[0], f, g, xg, mul: 1, kind: '' };
    }
    if (on && eng && kind) { eng.kind = kind; eng.mul = ENGINE[kind] || 1; }
    if (eng) eng.gas = false;
    if (!on && eng) { const t = actx.currentTime; eng.g.gain.setTargetAtTime(0, t, 0.08); eng.xg.gain.setTargetAtTime(0, t, 0.08); skidGain.gain.setTargetAtTime(0, t, 0.05); brakeGain.gain.setTargetAtTime(0, t, 0.05); }
  },
  shift() { burst(600, 0.1, 0.03, 'lowpass', 220); tone(130, 0, 0.1, 'sine', 0.04, 75); burst(2000, 0.025, 0.02, 'bandpass', 0, 2, false, 0.05); },
  engineSet(v, gas, top, rv) {
    if (!eng || clock - (eng.t || 0) < 0.06) return; eng.t = clock;
    const r = clamp(Math.abs(v) / top, 0, 1), gp = Math.min(4.999, Math.pow(r, 0.8) * 5), rev = rv !== undefined ? rv : r < 0.015 ? 0.06 : 0.22 + 0.78 * (gp % 1) * (0.7 + 0.06 * Math.floor(gp)), fr = (40 + rev * 125 + r * 22) * eng.mul, t = actx.currentTime;
    if (eng.gas && !gas && rev > 0.6 && (eng.kind === 'sport' || eng.kind === 'muscle')) burst(3400, 0.26, 0.03, 'bandpass', 1300, 1.2);                     /* lifting off at high revs: the turbo lets its air go */
    eng.gas = gas;
    eng.o1.frequency.setTargetAtTime(fr, t, 0.06); eng.o2.frequency.setTargetAtTime(fr * 2.012, t, 0.06); eng.o3.frequency.setTargetAtTime(fr * 0.5, t, 0.06);
    eng.f.frequency.setTargetAtTime(260 + rev * 1050 + (gas ? 380 : 0), t, 0.12); eng.g.gain.setTargetAtTime(0.03 + (gas ? 0.035 : 0) + rev * 0.02, t, 0.09);
    eng.xg.filter.frequency.setTargetAtTime((120 + rev * 300) * Math.min(1.5, eng.mul), t, 0.09); eng.xg.gain.setTargetAtTime(0.015 + (gas ? 0.05 : 0) * (0.4 + rev), t, 0.1);
  }
};
/* the rest of the game makes no sound: these are the moments that used to (the web, steps, landings, menus, other cars' horns) */
for (const k of ['ui', 'rope', 'webHit', 'release', 'jump', 'step', 'land', 'splash', 'honk']) audio[k] = () => {};

/* ---------- radio: the music files in assets/radio/. On everywhere, only in vehicles, or off; its own volume ---------- */
const radio = (function () {
  const list = (window.PN_RADIO || []).filter(t => t && t.file), MODES = ['on', 'car', 'off'], LABEL = { on: 'On', car: 'In vehicles', off: 'Off' };
  let mode = 'on', vol = 0.07, at = 0, el = null, cur = 0, said = null, tryT = 0;
  try { const m = localStorage.getItem('krish-radio'); if (MODES.indexOf(m) >= 0) mode = m; const v = parseFloat(localStorage.getItem('krish-radio-vol')); if (v >= 0 && v <= 1) vol = v; } catch (e) {}
  const save = () => { try { localStorage.setItem('krish-radio', mode); localStorage.setItem('krish-radio-vol', String(vol)); } catch (e) {} };
  const name = () => !list.length ? 'No music found' : list[at].title + (list[at].by ? ', ' + list[at].by : '');
  const show = () => { const ok = list.length > 0, pc = Math.round(vol * 100); setOpt('radioBtn', ok ? LABEL[mode] : 'No music'); $('radioVol').value = pc; $('radioVol').style.setProperty('--fill', pc + '%'); $('radioVolV').textContent = pc + '%'; setOpt('radioSong', name()); };
  function load() {
    if (!el) { el = new Audio(); el.preload = 'auto'; el.addEventListener('ended', () => skip(1)); el.addEventListener('playing', () => { if (said !== list[at]) { said = list[at]; toast('Radio: ' + name(), 2600); } show(); }); el.addEventListener('error', () => { list.splice(at, 1); if (list.length) { at %= list.length; load(); } else show(); }); }   /* a song whose file is missing leaves the list */
    el.src = 'assets/radio/' + encodeURIComponent(list[at].file); el.loop = list.length === 1; el.volume = cur; tryT = 0; show();
  }
  function skip(d) { if (list.length < 2) return; at = (at + d + list.length) % list.length; load(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && el) el.pause(); });   /* no music from a tab you are not looking at */
  return {
    get el() { return el; }, get mode() { return mode; }, get volume() { return vol; },
    init() {
      show();
      $('radioBtn').addEventListener('click', () => { mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length]; save(); show(); });
      $('radioVol').addEventListener('input', e => { vol = clamp(e.target.value / 100, 0, 1); save(); show(); });
      $('radioSong').addEventListener('click', () => this.next());
    },
    next() { if (list.length > 1) skip(1); else if (state === 'play') toast(list.length ? 'Only one song on the radio. Add more in assets/radio' : 'No music in assets/radio', 2600); },
    /* every frame: start or stop with the game, and move the volume there smoothly */
    update(dt) {
      if (!list.length) return;
      const on = state !== 'menu' && !muted && !document.hidden && (mode === 'on' || (mode === 'car' && P.mode === 'drive'));
      if (on && !el) load(); if (!el) return;
      cur = on ? cur + (vol - cur) * Math.min(1, 6 * dt) : Math.max(0, cur - 1.6 * dt); el.volume = clamp(cur, 0, 1);
      if (on && el.paused && performance.now() > tryT) { tryT = performance.now() + 1200; const pr = el.play(); if (pr && pr.catch) pr.catch(() => {}); }
      else if (!on && !el.paused && cur <= 0.001) el.pause();
    }
  };
})();

/* ---------- swing ---------- */
const aimO = new T.Vector3(), aimD = new T.Vector3();
function rayBox(o, d, b) {
  let t0 = 0, t1 = 140;
  for (const ax of [['x', b.x0, b.x1], ['y', b.y0, b.y1], ['z', b.z0, b.z1]]) { const oo = o[ax[0]], dd = d[ax[0]]; if (Math.abs(dd) < 1e-6) { if (oo < ax[1] || oo > ax[2]) return -1; continue; } let a = (ax[1] - oo) / dd, c = (ax[2] - oo) / dd; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return -1; }
  return t0;
}
/* The web goes where you point: a line from the camera through the middle of the screen, stuck to the first wall or roof it meets.
   There is no aiming dot, so the aim is forgiving: a building just beside or just under the line wins over one further back, as long
   as it is clearly nearer (each entry: sideways, up/down, and how much nearer a hit there has to be to win). Pointing just over a
   roofline takes that roof's edge, so the very top of a building is always reachable. */
const aimD2 = new T.Vector3(), aimD3 = new T.Vector3();
const AIM = [[0, 0, 1], [0, -0.045, 1.12], [0, -0.09, 1.3], [0.045, 0, 1.18], [-0.045, 0, 1.18], [0.09, 0, 1.45], [-0.09, 0, 1.45], [0, 0.04, 1.3]];
function aimHit(dir, past) { let bt = 1e9, bb = null; C.query(aimO.x + dir.x * 62, aimO.z + dir.z * 62, 92, b => { if (b.kind === 'furn') return; const t = rayBox(aimO, dir, b); if (t > past && t < bt) { bt = t; bb = b; } }); return bb ? { b: bb, t: bt } : null; }
function aimAnchor() {
  const p = P.pos; aimO.copy(camera.position); camera.getWorldDirection(aimD);
  if (!P.grounded && P.sx) { const a = -P.sx * 0.36, ca = Math.cos(a), sa = Math.sin(a), ox = aimD.x; aimD.x = ox * ca + aimD.z * sa; aimD.z = -ox * sa + aimD.z * ca; }   /* steering left or right in the air: the web goes out to that side */
  const past = Math.max(0.5, (p.x - aimO.x) * aimD.x + (p.z - aimO.z) * aimD.z - 1);        /* nothing between the camera and you counts */
  const rl = Math.hypot(aimD.x, aimD.z) || 1, rx = -aimD.z / rl, rz = aimD.x / rl;
  let h = null, bs = 1e9, top = false;
  for (const a of AIM) { aimD2.set(aimD.x + rx * a[0], aimD.y + a[1], aimD.z + rz * a[0]).normalize(); const q = aimHit(aimD2, past); if (q && q.t * a[2] < bs) { bs = q.t * a[2]; h = q; aimD3.copy(aimD2); } }
  for (let k = 3; k <= 6 && !h; k++) { aimD2.copy(aimD); aimD2.y -= 0.04 * k; aimD2.normalize(); h = aimHit(aimD2, past); if (h) { top = true; aimD3.copy(aimD2); } }
  if (!h) return null;
  const b = h.b, hx = clamp(aimO.x + aimD3.x * h.t, b.x0, b.x1), hz = clamp(aimO.z + aimD3.z * h.t, b.z0, b.z1), hi = b.y1 - 0.15;
  if (aimO.y + aimD.y * h.t > hi) top = true;                                               /* your line passes over this roof: take its edge */
  let hy = top ? hi : Math.min(hi, Math.max(b.y0, aimO.y + aimD3.y * h.t));
  if (hy < p.y + 1.5) { if (hi < p.y + 4) return null; hy = Math.min(hi, p.y + 9); }        /* pointed at the foot of a wall: hang from higher up that same wall */
  const d = Math.hypot(hx - p.x, hy - (p.y + 1.3), hz - p.z); if (d < 4 || d > 125) return null;
  return { x: hx, y: hy, z: hz, len: d, t: 0, fly: clamp(d / 320, 0.05, 0.16), on: false, clear: clamp(hy - 3.4, 6, d), roof: top || hy > hi - 8, top: b.y1 };   /* a web near the top of a wall means: take me up onto that roof */
}
function findAnchor() {
  const aimed = aimAnchor(); if (aimed) return aimed;
  const p = P.pos, v = P.vel, hs = Math.hypot(v.x, v.z);
  let dx = -Math.sin(cam.yaw), dz = -Math.cos(cam.yaw);
  if (hs > 3) { dx += v.x / hs * 0.3; dz += v.z / hs * 0.3; }
  dx += P.wx * 0.6; dz += P.wz * 0.6; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  /* aim ahead and well above, further out the faster you go */
  const reach = (P.grounded ? 18 : 26) + Math.min(14, hs * 0.35), ix = p.x + dx * reach, iy = p.y + (P.grounded ? 32 : 26), iz = p.z + dz * reach;
  let bestA = null, bs = 1e9;
  C.query(p.x, p.z, 110, b => {
    const lo = Math.max(b.y0, p.y + 3), hi = b.y1 - 0.4; if (hi < lo) return;
    let cx = clamp(ix, b.x0, b.x1), cz = clamp(iz, b.z0, b.z1); const cy = clamp(iy, lo, hi);
    if (ix > b.x0 && ix < b.x1 && iz > b.z0 && iz < b.z1) { const a = ix - b.x0, c = b.x1 - ix, e = iz - b.z0, f = b.z1 - iz, m = Math.min(a, c, e, f); if (m === a) cx = b.x0; else if (m === c) cx = b.x1; else if (m === e) cz = b.z0; else cz = b.z1; }
    const ex = cx - p.x, ey = cy - (p.y + 1.3), ez = cz - p.z, d = Math.hypot(ex, ey, ez); if (d < 7 || d > 105) return;
    let sc = Math.hypot(cx - ix, cy - iy, cz - iz); if (ex * dx + ez * dz < 0) sc += 45; if (ey < 8) sc += (8 - ey) * 2.5;      /* prefer something to swing under, not to be dragged along */
    if (sc < bs) { bs = sc; bestA = { x: cx, y: cy, z: cz, len: d, t: 0, fly: clamp(d / 320, 0.05, 0.16), on: false, clear: clamp(cy - 3.4, 6, d) }; }
  });
  return bestA;
}
/* hand: 1 throws from the left hand (Q), -1 from the right (E) */
function attachRope(hand) {
  if (P.rope || state !== 'play' || P.mode !== 'foot') return;
  const a = findAnchor(); if (!a) { toast('No building in reach', 700); return; }
  if (hand) { P.hand = hand; CH.ropeSide = hand; }
  P.rope = a; P.ev.attach = true; web.shoot(a);
  audio.rope();
}
function releaseRope(boost) {
  if (!P.rope) return; const was = P.rope.on; P.rope = null; web.drop(); if (!was) return; const v = P.vel; audio.release();
  /* letting go throws you on along your path: a push forward, a lift, then a stretch of light gravity so you sail instead of dropping */
  let hs = Math.hypot(v.x, v.z), dx = hs > 1.5 ? v.x / hs : -Math.sin(cam.yaw), dz = hs > 1.5 ? v.z / hs : -Math.cos(cam.yaw);
  const want = clamp(hs * 1.12 + 2.5, 11, 24); v.x = dx * want; v.z = dz * want;
  v.y = Math.max(v.y, 0) * 0.85 + (boost ? 7.5 : 6); P.glide = 1.1; P.jumpCut = false;
  if (!PN.reduceMotion) cam.shake = Math.max(cam.shake, 0.06);
  if (boost && v.length() > 12 && !P.grounded) P.ev.flip = true;
}

/* ---------- on-foot physics ---------- */
function collide(prevY) {
  const p = P.pos, v = P.vel; let g = false;
  const gy = C.groundY(p.x, p.z, p.y + 0.9, true); if (p.y <= gy) { p.y = gy; if (v.y < 0) v.y = 0; g = true; }
  C.query(p.x, p.z, 2, b => {
    if (p.x <= b.x0 - R || p.x >= b.x1 + R || p.z <= b.z0 - R || p.z >= b.z1 + R) return;
    if (p.y >= b.y1 || p.y + HT <= b.y0) return;
    if (v.y <= 0 && prevY >= b.y1 - 0.3) { p.y = b.y1; v.y = 0; g = true; return; }
    if (v.y > 0 && prevY + HT <= b.y0 + 0.3) { p.y = b.y0 - HT; v.y = 0; return; }
    if (b.y1 - p.y < 2 && v.y > -14 && !(P.vaultT > 0 && v.y > 0)) { p.y = b.y1; p.x = clamp(p.x, b.x0 + 0.3, b.x1 - 0.3); p.z = clamp(p.z, b.z0 + 0.3, b.z1 - 0.3); if (v.y <= 0) { v.y = 0; g = true; } return; }
    const a = p.x - (b.x0 - R), c = (b.x1 + R) - p.x, e = p.z - (b.z0 - R), f = (b.z1 + R) - p.z, m = Math.min(a, c, e, f);
    if (m === a) { p.x = b.x0 - R; if (v.x > 0) v.x = 0; P.wnx = -1; P.wnz = 0; }
    else if (m === c) { p.x = b.x1 + R; if (v.x < 0) v.x = 0; P.wnx = 1; P.wnz = 0; }
    else if (m === e) { p.z = b.z0 - R; if (v.z > 0) v.z = 0; P.wnx = 0; P.wnz = -1; }
    else { p.z = b.z1 + R; if (v.z < 0) v.z = 0; P.wnx = 0; P.wnz = 1; }
    P.wallT = clock;
  });
  return g;
}
const STEER = 1.15;   /* how fast A and D turn you in the air, radians a second */
function step(h) {
  const playing = state === 'play', p = P.pos, v = P.vel;
  let f = 0, s = 0;
  if (playing) { f = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0); s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); }
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  let wx = -sy * f + cy * s, wz = -cy * f - sy * s; const wl = Math.hypot(wx, wz); if (wl > 1e-3) { wx /= wl; wz /= wl; }
  P.wx = wx; P.wz = wz; P.sx = s;
  const sprint = playing && (keys.ShiftLeft || keys.ShiftRight); P.sprint = sprint;
  P.dive = playing && !!keys.KeyX && !P.grounded && !P.rope;
  if (jumpBuf > 0) jumpBuf -= h;
  if (P.grounded) {
    const sp = wl > 0 ? (sprint ? 9.6 : 5.0) : 0, cur = Math.hypot(v.x, v.z), k = Math.min(1, (wl > 0 ? (cur < sp ? 5.2 : 7) : 8.5) * h);
    v.x += (wx * sp - v.x) * k; v.z += (wz * sp - v.z) * k; v.y = -2; P.coyote = 0.11;
    if (jumpBuf > 0) { v.y = sprint ? 10 : 9; v.x += P.platVX; v.z += P.platVZ; P.grounded = false; jumpBuf = 0; P.coyote = 0; P.jumpCut = true; audio.jump(); }
  } else {
    if (wl > 0 && v.x * wx + v.z * wz < 13) { v.x += wx * 9 * h; v.z += wz * 9 * h; }
    if (s && !P.dive) { const hs0 = Math.hypot(v.x, v.z); if (hs0 > 4) { const w = s * STEER * h, ox = v.x; v.x -= v.z * w; v.z += ox * w; const k2 = hs0 / Math.hypot(v.x, v.z); v.x *= k2; v.z *= k2; } }   /* A and D in the air bend your path that way without costing speed */
    if (P.coyote > 0) { P.coyote -= h; if (jumpBuf > 0 && !P.rope) { v.y = sprint ? 10 : 9; jumpBuf = 0; P.coyote = 0; P.jumpCut = true; audio.jump(); } }
    if (P.jumpCut && v.y > 0 && !keys.Space && !P.rope) v.y -= G * 1.4 * h;                /* a tap is a short hop, holding jumps full height */
    if (v.y <= 0 || P.rope) P.jumpCut = false;
    let gl = 1; if (P.glide > 0) { P.glide -= h; if (P.dive || P.rope) P.glide = 0; else gl = lerp(1, 0.36, clamp(P.glide / 0.8, 0, 1)); }
    v.y -= G * h * (P.dive ? 2.2 : gl);
    if (P.dive) { const hs = Math.hypot(v.x, v.z); if (hs > 1) { v.x += v.x / hs * 9 * h; v.z += v.z / hs * 9 * h; } }
    if (jumpBuf > 0) {
      if (P.rope) { releaseRope(true); jumpBuf = 0; audio.jump(); }
      else if (clock - P.wallT < 0.3) { v.x = P.wnx * 10; v.z = P.wnz * 10; v.y = 12; jumpBuf = 0; P.wallT = -9; }
    }
  }
  if (P.rope) {
    const r = P.rope, hs = Math.hypot(v.x, v.z); let dx = 0, dz = 0;
    if (wl > 0) { dx = wx; dz = wz; } else if (hs > 0.5) { dx = v.x / hs; dz = v.z / hs; }
    r.t += h;
    if (!r.on && r.t >= r.fly) {                                         /* the web has landed: take up the slack and tug toward it */
      r.on = true; const ax = r.x - p.x, ay = r.y - (p.y + 1.3), az = r.z - p.z, al = Math.hypot(ax, ay, az) || 1; r.len = al;
      r.kx = ax / al * 3.5; r.ky = ay / al * 4.5 + (P.grounded ? 5.5 : 3); r.kz = az / al * 3.5; r.kT = 0.14; v.y = P.grounded ? 2 : Math.max(v.y, -4);   /* the tug is fed in over a moment (below), so the swing starts with a pull, not a jolt */
      P.glide = 0; P.grounded = false; web.land(); audio.webHit();
    }
    if (r.on) {
      const k = PN.smooth(0, 0.2, r.t - r.fly);
      if (r.kT > 0) { const q = Math.min(h, r.kT) / 0.14; v.x += r.kx * q; v.y += r.ky * q; v.z += r.kz * q; r.kT -= h; }
      v.x += dx * 8.5 * h; v.z += dz * 8.5 * h;
      const sv = v.length(); if (sv > 24) v.multiplyScalar(1 - Math.min(0.9, (sv - 24) / sv * 2.2 * h * 4));      /* air drag: the swing tops out instead of running away */
      /* The web pulls. On a wall it reels in hard until the swing clears the street, then keeps climbing slowly. On a roof edge it
         hauls you all the way up. The pull is real speed along the web, so you keep it when you let go. */
      const fast = r.roof || r.len > r.clear, floor = r.roof ? 2.6 : fast ? r.clear : 3.6, nl = Math.max(floor, r.len - (r.roof ? 22 : fast ? 19 : 12) * k * h);
      r.reel = (r.len - nl) / h; r.len = nl;
      /* a web pulls you off the street: close to the ground it carries your weight and more, so a long low web lifts you into the swing instead of dragging you */
      if (r.y - p.y > 5.3) { const low = clamp(1 - (p.y - C.groundY(p.x, p.z, p.y + 0.9, true)) / 14, 0, 1) * k; v.y += G * h * low * (1.25 + 0.9 * low); }
    }
  }
  if (P.vaultT > 0) { P.vaultT -= h; if (P.grounded || P.rope) P.vaultT = 0; else { v.x = P.vux * 5.5; v.z = P.vuz * 5.5; } }   /* going over a roof edge: keep heading in, the wall cannot stop it */
  const prevY = p.y, vyBefore = v.y, was = P.grounded, sp2 = v.length(); if (sp2 > 75) v.multiplyScalar(75 / sp2);
  p.addScaledVector(v, h);
  if (P.rope && P.rope.on) {
    const r = P.rope, cx = p.x - r.x, cy2 = p.y + 1.3 - r.y, cz = p.z - r.z, d = Math.hypot(cx, cy2, cz);
    if (d > r.len) { const k = r.len / d; p.x = r.x + cx * k; p.y = r.y + cy2 * k - 1.3; p.z = r.z + cz * k; const nx = cx / d, ny = cy2 / d, nz = cz / d, vr = v.x * nx + v.y * ny + v.z * nz, want = -(r.reel || 0) * 0.85; if (vr > want) { v.x -= nx * (vr - want); v.y -= ny * (vr - want); v.z -= nz * (vr - want); } }
    /* hauled up to a roof edge: vault over it onto the roof */
    if (r.roof && Math.min(d, r.len) < 3.3 && r.t - r.fly > 0.1) {
      let ux = r.x - p.x, uz = r.z - p.z; const ul = Math.hypot(ux, uz); if (ul > 0.3) { ux /= ul; uz /= ul; } else { ux = -Math.sin(cam.yaw); uz = -Math.cos(cam.yaw); }
      const rise = clamp(r.top - p.y, 0.5, 13) + 0.9; P.rope = null; web.drop(); audio.release();
      v.x = ux * 5.5; v.z = uz * 5.5; v.y = Math.max(v.y, Math.sqrt(2 * G * rise)); P.glide = 0; P.jumpCut = false; P.vaultT = 1; P.vux = ux; P.vuz = uz; P.levelT = 1.5;
    }
  }
  let g = collide(prevY);
  P.platVX = P.platVZ = 0;
  if (V.footCollide(P, h, R)) g = true;
  P.grounded = g;
  if (g && !was && vyBefore < -5) { P.ev.land = -vyBefore; audio.land(clamp(-vyBefore / 30, 0, 1)); if (-vyBefore > 16 && !PN.reduceMotion) cam.shake = Math.max(cam.shake, clamp(-vyBefore / 60, 0, 0.5)); }
  p.z = clamp(p.z, -HALF - 160, HALF + 160); if (p.x > HALF + 160) p.x = HALF + 160;
  if (p.x < X_SEA && p.y <= 0.05) { audio.splash(); toast('Splash! Back on dry land', 1400); respawn(); }
  if (P.grounded) P.airT = 0; else P.airT += h;
}

/* ---------- getting in and out of cars ---------- */
function insideAny(x, y, z) { let hit = false; C.query(x, z, 1, b => { if (b.kind !== 'furn' && x > b.x0 - 0.4 && x < b.x1 + 0.4 && z > b.z0 - 0.4 && z < b.z1 + 0.4 && y > b.y0 - 0.4 && y < b.y1 + 0.4) hit = true; }); return hit; }
function enterCar(c) {
  releaseRope(false); swingHeld = mouseSwing = false; P.mode = 'drive'; P.grounded = true; CH.setVisible(!!c.t.bike); web.hide();
  V.enter(c); if (!c.t.bike) audio.door(); audio.ignition(!!c.t.bike); audio.engine(true, c.type); lastLook = -9; promptUntil = clock + 5;
}
function exitCar() {
  const c = V.exit(); if (!c) return; P.mode = 'foot'; CH.setVisible(true); audio.engine(false); audio.stop(); if (!c.t.bike) audio.door();
  const rx = Math.cos(c.th), rz = -Math.sin(c.th), d = c.wid / 2 + 0.95, sp = Math.hypot(c.vx, c.vz);
  let x = c.x + rx * d, z = c.z + rz * d, y = c.y, ok = !insideAny(x, 1, z);
  if (!ok) { x = c.x - rx * d; z = c.z - rz * d; ok = !insideAny(x, 1, z); }
  if (!ok || sp > 7) { x = c.x; z = c.z; y = c.y + c.t.roofH + 0.05; }
  P.pos.set(x, y, z); P.vel.set(c.vx, sp > 7 ? 7 : 0, c.vz); P.yaw = c.th; P.grounded = false; P.rope = null;
}

/* ---------- camera ---------- */
let viewKey = '';
function frameView() {
  const w = innerWidth, h = innerHeight, menu = state !== 'play', key = (menu ? 'm' : 'p') + w + 'x' + h; if (key === viewKey) return; viewKey = key;
  if (!menu) camera.clearViewOffset(); else if (w < 820) camera.setViewOffset(w, h, 0, -Math.round(h * 0.3), w, h); else camera.setViewOffset(w, h, -Math.round(Math.min(w * 0.2, 300)), 0, w, h);
}
PN.onResize = () => { viewKey = ''; };
const tmpV = new T.Vector3(), tmpV2 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
let camNearZ = 0.32, nearDirty = false;
let fov = 60, camPX = 0, camPZ = 0, camY = 0, camDist = 5, camGood = 1, camNear = true, camAir = 0, camSh = 0;
function updateCamera(dt) {
  const p = P.pos, v = P.vel, hs = Math.hypot(v.x, v.z), drive = P.mode === 'drive', car = V.hero;
  frameView();
  if (state === 'menu') cam.yaw += dt * 0.09;
  if (P.levelT > 0) { P.levelT -= dt; cam.pitch += (0.2 - cam.pitch) * Math.min(1, 3 * dt); }   /* after a vault the view comes back level, onto the roof */
  if (state === 'play') {
    if (!drive) { const turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); if (turn) { cam.yaw += turn * 2.2 * dt; lastLook = clock; } }
    if (!drive && !P.grounded && P.sx && Math.hypot(v.x, v.z) > 4) cam.yaw -= P.sx * STEER * dt;                     /* steering in the air: the view turns with him */
    if (drive && clock - lastLook > 1.1) { cam.yaw += wrapAngle(car.th + Math.PI + (car.v < -1 ? Math.PI : 0) - cam.yaw) * Math.min(1, 3.2 * dt); cam.pitch += ((camNear ? 0.13 : 0.18) - cam.pitch) * Math.min(1, 2 * dt); }
    else if (!drive && autoCam && clock - lastLook > 1.3 && hs > 7) { cam.yaw += wrapAngle(Math.atan2(-v.x, -v.z) - cam.yaw) * Math.min(1, 1.8 * dt); cam.pitch += (0.2 - cam.pitch) * Math.min(1, 0.8 * dt); }
    else if (!drive && autoCam && clock - lastLook > 2.2 && hs > 2.5 && -v.x * Math.sin(cam.yaw) - v.z * Math.cos(cam.yaw) > 0) cam.yaw += wrapAngle(Math.atan2(-v.x, -v.z) - cam.yaw) * Math.min(1, 0.9 * dt);   /* walking: the view drifts round behind him */
  }
  const speed = v.length(), base = drive ? (car.len > 6 ? 15 : camNear ? 4.9 : 7) : (camNear ? 3.9 : 5.6) + 2.1 * camAir, cp = Math.cos(cam.pitch);   /* close over the shoulder on foot, pulling back in the air */
  camAir = damp(camAir, drive || P.grounded ? 0 : 1, P.grounded ? 2.2 : 3.2, dt); camSh = damp(camSh, drive ? 0 : 0.36 * (1 - 0.6 * camAir), 4, dt);
  camDist = damp(camDist, base + (drive ? Math.min(2.4, speed * 0.04) : Math.min(3.2, speed * 0.075)), 3.4, dt);
  camY = Math.abs(p.y - camY) > 10 ? p.y : damp(camY, p.y, 18, dt);
  if (drive || Math.abs(p.x - camPX) + Math.abs(p.z - camPZ) > 9) { camPX = p.x; camPZ = p.z; } else { const kf = 1 - Math.exp(-(P.grounded ? 30 : 15) * dt); camPX += (p.x - camPX) * kf; camPZ += (p.z - camPZ) * kf; }   /* on foot the view trails him by a hair: the rope's small corrections never reach the camera */
  const tx = camPX + Math.cos(cam.yaw) * camSh, ty = camY + (drive ? (camNear ? 1.02 : 1.25) : 1.56), tz = camPZ - Math.sin(cam.yaw) * camSh;   /* he stands a little left of centre, so the middle of the screen is clear for aiming */
  const ox = Math.sin(cam.yaw) * cp * camDist, oy = Math.sin(cam.pitch) * camDist, oz = Math.cos(cam.yaw) * cp * camDist;
  const blocked = t => insideAny(tx + ox * t, Math.max(0.5, ty + oy * t), tz + oz * t);
  let good = 1;
  for (let i = 1; i <= 12; i++) if (blocked(i / 12)) { let lo = (i - 1) / 12, hi = i / 12; for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (blocked(m)) hi = m; else lo = m; } good = Math.max(0.12, lo); break; }
  camGood = damp(camGood, good, good < camGood ? 16 : 3.5, dt);
  /* the ground stops the camera dropping, so when you look up from the street the view tilts up instead: the aim point rises by what the floor took away */
  const rawY = ty + oy * camGood, lift = Math.max(0, 0.6 - rawY);
  camera.position.set(tx + ox * camGood, rawY + lift, tz + oz * camGood);
  if (cam.shake > 0.002) { camera.position.x += (Math.random() - 0.5) * cam.shake; camera.position.y += (Math.random() - 0.5) * cam.shake; cam.shake *= Math.exp(-9 * dt); }
  camera.lookAt(tx, ty + lift, tz);
  /* the near edge of the view moves out when there is open air round the camera. Depth precision then goes to the far city
     instead of the first metre, so roads, markings and roof edges far below hold still instead of shimmering */
  let clear = drive ? 0 : Math.min(24, camera.position.y - 0.3);
  if (clear > 4) { const c = camera.position; C.query(c.x, c.z, 7, b => { if (b.kind === 'furn') return; const dx = Math.max(b.x0 - c.x, 0, c.x - b.x1), dy = Math.max(b.y0 - c.y, 0, c.y - b.y1), dz = Math.max(b.z0 - c.z, 0, c.z - b.z1), d = Math.hypot(dx, dy, dz); if (d < clear) clear = d; }); }
  const nearT = clamp(0.32 + (clear - 4) * 0.1, 0.32, 1.6); camNearZ = nearT < camNearZ ? nearT : damp(camNearZ, nearT, 2.5, dt);
  if (Math.abs(camera.near - camNearZ) > 0.004) { camera.near = camNearZ; nearDirty = true; }
  const tf = PN.reduceMotion ? 58 : 58 + Math.min(11, speed * 0.22) + (P.glide > 0 ? 5 * Math.min(1, P.glide) : 0); fov += (tf - fov) * Math.min(1, 4 * dt);
  if (nearDirty || Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); nearDirty = false; }
  PN.skyDome.position.copy(camera.position);
  PN.focusShadow(p.x, p.z);
}

/* ---------- the web: a white strand that shoots from the hand, sticks with a splat, tightens, and falls away on release ---------- */
const web = (function () {
  const SEG = 18, pos = new Float32Array((SEG + 1) * 6), uv = new Float32Array((SEG + 1) * 4), idx = [];
  for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const mk = () => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos.length), 3)); geo.setAttribute('uv', new T.BufferAttribute(uv.slice(), 2)); geo.setIndex(idx); return geo; };
  /* strand texture: bright core, soft edges, faint cross fibres. Replace with assets/web_strand.png if supplied */
  const sc = document.createElement('canvas'); sc.width = 64; sc.height = 16; const sg = sc.getContext('2d'), grd = sg.createLinearGradient(0, 0, 0, 16);
  grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.3, 'rgba(255,255,255,.75)'); grd.addColorStop(0.5, 'rgba(255,255,255,1)'); grd.addColorStop(0.7, 'rgba(255,255,255,.75)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  sg.fillStyle = grd; sg.fillRect(0, 0, 64, 16); sg.strokeStyle = 'rgba(255,255,255,.55)'; sg.lineWidth = 1; for (let x = 4; x < 64; x += 12) { sg.beginPath(); sg.moveTo(x, 2); sg.lineTo(x + 7, 14); sg.stroke(); }
  const st = new T.CanvasTexture(sc); st.wrapS = T.RepeatWrapping;
  const mat = new T.MeshBasicMaterial({ map: st, color: 0xffffff, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  const core = new T.Mesh(mk(), mat), twist = new T.Mesh(mk(), mat);
  /* splat texture: spokes and rough rings. Replace with assets/web_splat.png if supplied */
  const pc = document.createElement('canvas'); pc.width = pc.height = 256; const pg = pc.getContext('2d'), rnd = PN.mulberry32(5); pg.strokeStyle = '#fff'; pg.lineCap = 'round';
  const ang = []; for (let i = 0; i < 11; i++) ang.push(i / 11 * 6.283 + (rnd() - 0.5) * 0.3);
  ang.forEach(a => { pg.lineWidth = 2.2 + rnd() * 2; pg.beginPath(); pg.moveTo(128, 128); pg.lineTo(128 + Math.cos(a) * (88 + rnd() * 34), 128 + Math.sin(a) * (88 + rnd() * 34)); pg.stroke(); });
  for (const rr of [30, 58, 88]) { pg.lineWidth = 1.6; pg.beginPath(); ang.forEach((a, i) => { const r2 = rr * (0.86 + rnd() * 0.22), x = 128 + Math.cos(a) * r2, y = 128 + Math.sin(a) * r2; if (i) pg.lineTo(x, y); else pg.moveTo(x, y); }); pg.closePath(); pg.stroke(); }
  const blob = pg.createRadialGradient(128, 128, 0, 128, 128, 30); blob.addColorStop(0, 'rgba(255,255,255,1)'); blob.addColorStop(1, 'rgba(255,255,255,0)'); pg.fillStyle = blob; pg.fillRect(90, 90, 76, 76);
  const splatMat = new T.SpriteMaterial({ map: new T.CanvasTexture(pc), color: 0xffffff, transparent: true, depthWrite: false, fog: false });
  const splat = new T.Sprite(splatMat);
  PN.slot('web_strand.png', t => { t.wrapS = T.RepeatWrapping; mat.map = t; mat.needsUpdate = true; });
  PN.slot('web_splat.png', t => { splatMat.map = t; splatMat.needsUpdate = true; });
  [core, twist, splat].forEach(m => { m.visible = false; m.frustumCulled = false; m.renderOrder = 5; scene.add(m); });
  const A = new T.Vector3(), B = new T.Vector3(), tip = new T.Vector3(), dir = new T.Vector3(), side = new T.Vector3(), up2 = new T.Vector3(), q = new T.Vector3(), view = new T.Vector3(), end = new T.Vector3();
  let live = false, t = 0, fly = 0.1, landT = -1, dropT = -1, len0 = 1;
  function ribbon(mesh, width, helix, phase, uScroll) {
    const pa = mesh.geometry.attributes.position, ua = mesh.geometry.attributes.uv, L = A.distanceTo(tip) || 1;
    dir.copy(tip).sub(A).multiplyScalar(1 / L); side.crossVectors(dir, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); up2.crossVectors(side, dir);
    /* loose and wavy while it flies, snapping straight once it bites; hangs slack again after release */
    const sinceLand = landT < 0 ? 0 : t - landT, slack = dropT >= 0 ? Math.min(1, (t - dropT) * 5) : landT < 0 ? 1 : Math.exp(-sinceLand * 9), wob = 0.16 * slack + 0.035 * Math.exp(-sinceLand * 4) * Math.sin(sinceLand * 38);
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, env = Math.sin(u * Math.PI), a = u * 11 - t * 20 + phase;
      q.copy(A).addScaledVector(dir, L * u).addScaledVector(side, env * (Math.sin(a) * wob + Math.cos(u * 34 + phase) * helix)).addScaledVector(up2, env * (Math.cos(a * 0.8) * wob * 0.6 - slack * L * 0.03 + Math.sin(u * 34 + phase) * helix));
      view.copy(camera.position).sub(q); side.crossVectors(dir, view).normalize();
      const w = width * clamp(view.length() / 11, 1, 6) * (0.8 + 0.2 * env) * (dropT >= 0 ? 1 - Math.min(1, (t - dropT) / 0.35) : 1);   /* a thin line up close that does not vanish far away */
      pa.setXYZ(i * 2, q.x + side.x * w, q.y + side.y * w, q.z + side.z * w); pa.setXYZ(i * 2 + 1, q.x - side.x * w, q.y - side.y * w, q.z - side.z * w);
      ua.setXY(i * 2, u * L * 0.9 + uScroll, 0); ua.setXY(i * 2 + 1, u * L * 0.9 + uScroll, 1);
      side.crossVectors(dir, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    }
    pa.needsUpdate = true; ua.needsUpdate = true;
  }
  return {
    shoot(a) { live = true; t = 0; fly = a.fly; landT = dropT = -1; end.set(a.x, a.y, a.z); len0 = a.len; splat.visible = false; CH.hand(CH.ropeSide, A); },
    land() { landT = t; splat.visible = true; splat.position.copy(end); },
    drop() { if (live && dropT < 0) dropT = t; },
    hide() { live = false; core.visible = twist.visible = splat.visible = false; },
    update(dt) {
      if (!live) return; t += dt;
      if (dropT >= 0 && t - dropT > 0.35) { this.hide(); return; }
      if (dropT < 0) CH.hand(CH.ropeSide, A); else A.y -= 9 * dt * (t - dropT) * 6;                  /* the loose end falls away */
      tip.copy(A).lerp(end, landT >= 0 ? 1 : Math.min(1, t / fly));
      core.visible = twist.visible = true; ribbon(core, 0.062, 0, 0, -t * 1.5); ribbon(twist, 0.022, 0.035, 2.1, t * 2.5);
      const fade = dropT >= 0 ? 1 - (t - dropT) / 0.35 : 1; mat.opacity = fade;
      if (splat.visible) { const k = Math.min(1, (t - landT) * 14), s = (0.75 + Math.min(0.9, len0 * 0.009)) * (0.3 + 0.7 * k) * (1 + 0.18 * Math.exp(-(t - landT) * 10)); splat.scale.set(s, s, 1); splatMat.opacity = fade; splatMat.rotation = len0; }
    }
  };
})();

/* ---------- character, rope and contact shadow ---------- */
const rideState = { pos: new T.Vector3(), vel: P.vel, yaw: 0, speed: 0, vy: 0, grounded: true, rope: null, dive: false, accel: 0, turn: 0, ev: {}, onStep: null, ride: true, lean: 0 };
const chState = { pos: P.pos, vel: P.vel, yaw: 0, speed: 0, vy: 0, grounded: false, rope: null, dive: false, accel: 0, turn: 0, ev: P.ev, onStep: null };
function updateCharacter(dt) {
  const p = P.pos, v = P.vel, hs = Math.hypot(v.x, v.z);
  if (P.mode === 'drive') {
    blob.visible = false; const c = V.hero;
    if (c && c.t.bike && c.t.heroGroup) {                               /* on the bike you can see him: sat on it, leaning with it */
      const gb = c.t.heroGroup; gb.updateMatrixWorld(true); rideState.pos.set(0, c.t.seat[0], c.t.seat[1]).applyMatrix4(gb.matrixWorld); rideState.pos.y -= CH.hipHeight || 1;
      rideState.yaw = c.th; rideState.lean = c.roll; rideState.turn = c.steer; rideState.accel = damp(rideState.accel, (c.v - (rideState.pv || 0)) / Math.max(dt, 1e-3), 6, dt); rideState.pv = c.v; CH.update(dt, rideState);
    }
    return;
  }
  const prevYaw = P.yaw;
  if (hs > 1.2) P.yaw += wrapAngle(Math.atan2(v.x - P.platVX, v.z - P.platVZ) - P.yaw) * Math.min(1, 12 * dt);
  P.turn = damp(P.turn, wrapAngle(P.yaw - prevYaw) / Math.max(dt, 1e-3), 8, dt);
  P.accel = damp(P.accel, (hs - P.prevSpeed) / Math.max(dt, 1e-3), 6, dt); P.prevSpeed = hs;
  chState.yaw = P.yaw; chState.speed = Math.hypot(v.x - P.platVX, v.z - P.platVZ); chState.vy = v.y; chState.grounded = P.grounded; chState.rope = P.rope; chState.dive = P.dive; chState.hand = P.hand || 0; chState.accel = P.accel; chState.turn = P.turn;
  CH.update(dt, chState); P.ev.land = 0; P.ev.attach = false; P.ev.flip = false;
  web.update(dt);
  if (P.grounded) P.glide = 0;
  let sy = 0; C.query(p.x, p.z, 1, b => { if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && b.y1 <= p.y + 0.2 && b.y1 > sy) sy = b.y1; });
  const hgt = p.y - sy, sc = 1 + Math.min(2.2, hgt * 0.03); blob.visible = hgt > 1.5 || PN.quality === 'low'; blob.position.set(p.x, sy + 0.04, p.z); blob.scale.setScalar(sc); blob.material.opacity = 0.34 / (sc * sc) + 0.05;
}

/* ---------- puffs: tyre smoke and landing dust (additive billboards that fade to black) ---------- */
const PUFFS = 70, puff = [], puffCol = new T.Color(), puffDummy = new T.Object3D();
let puffMesh, puffNext = 0, puffT = 0;
(function () {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  puffMesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), PUFFS);
  puffMesh.frustumCulled = false; puffDummy.scale.setScalar(0.0001); puffDummy.updateMatrix();
  for (let i = 0; i < PUFFS; i++) { puff.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, k: 0.3 }); puffMesh.setMatrixAt(i, puffDummy.matrix); puffMesh.setColorAt(i, puffCol.setRGB(0, 0, 0)); }
  scene.add(puffMesh);
})();
function emitPuff(x, y, z, vx, vy, vz, size, life, bright) { const q = puff[puffNext]; puffNext = (puffNext + 1) % PUFFS; q.life = q.max = life; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.s = size; q.k = bright; }
function updatePuffs(dt) {
  if (PN.reduceMotion) return;
  const c = V.hero;
  if (c && P.mode === 'drive') {
    puffT -= dt; const hard = (c.slip > 3.2 || (inp.hand && Math.abs(c.v) > 6)) && c.y < 0.4;
    if (hard && puffT <= 0) { puffT = 0.06; const fx = Math.sin(c.th), fz = Math.cos(c.th), b = -c.len * 0.3; for (const sx of [-1, 1]) emitPuff(c.x + fx * b + fz * sx * c.wid * 0.42, 0.25, c.z + fz * b - fx * sx * c.wid * 0.42, c.vx * 0.15 + (Math.random() - 0.5), 0.9 + Math.random() * 0.6, c.vz * 0.15 + (Math.random() - 0.5), 1.5, 0.9, 0.045); }
  }
  let any = false;
  for (let i = 0; i < PUFFS; i++) {
    const q = puff[i]; if (q.life <= 0) continue; any = true; q.life -= dt;
    if (q.life <= 0) { puffDummy.scale.setScalar(0.0001); puffDummy.updateMatrix(); puffMesh.setMatrixAt(i, puffDummy.matrix); continue; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 1 - 1.5 * dt; q.vz *= 1 - 1.5 * dt;
    const u = 1 - q.life / q.max, a = q.k * Math.min(1, u * 8) * (1 - u);
    puffDummy.position.set(q.x, q.y, q.z); puffDummy.quaternion.copy(camera.quaternion); puffDummy.scale.setScalar(q.s * (1 + u * 3)); puffDummy.updateMatrix();
    puffMesh.setMatrixAt(i, puffDummy.matrix); puffMesh.setColorAt(i, puffCol.setRGB(a, a * 0.96, a * 0.92));
  }
  if (any) { puffMesh.instanceMatrix.needsUpdate = true; puffMesh.instanceColor.needsUpdate = true; }
}

/* ---------- the city's own clockwork ---------- */
function updateWorld(dt) {
  const p = P.pos;
  if (P.mode === 'foot' && P.grounded && p.x > X_SEA + 8 && p.y < 1) { safe.x = p.x; safe.y = p.y; safe.z = p.z; safe.yaw = cam.yaw; }
  C.update(dt, clock);
}

/* ---------- HUD ---------- */
const elG = $('gear'), elRev = $('rev'), elS = $('speed'), elToast = $('toast'), elPrompt = $('prompt'), elPromptT = $('promptText');
let toastT = 0, nearCar = null, promptUntil = 0;
function setText(el, t) { if (el._t !== t) { el._t = t; el.textContent = t; } }
function toast(msg, ms) { elToast.textContent = msg; elToast.classList.add('on'); toastT = clock + ms / 1000; }
const MAPR = HALF + 200, mapC = document.createElement('canvas'); mapC.width = mapC.height = 1280;
(function () {
  const g = mapC.getContext('2d'), s = 1280 / (2 * MAPR), X = x => (x + MAPR) * s;
  g.fillStyle = '#20232c'; g.fillRect(0, 0, 1280, 1280); g.fillStyle = '#1b8ea6'; g.fillRect(0, 0, X(X_SEA), 1280);
  g.fillStyle = '#343946'; g.fillRect(X(-HALF - 11), X(-HALF - 11), (2 * HALF + 22) * s, (2 * HALF + 22) * s);                    /* the street grid */
  const list = C.boxes.filter(b => b.y0 === 0 && b.kind !== 'prop').sort((a, b) => a.y1 - b.y1);
  for (const b of list) { if (b.kind === 'pave') g.fillStyle = '#474c5a'; else { const t = Math.min(1, b.y1 / 150); g.fillStyle = 'rgb(' + Math.round(128 + t * 100) + ',' + Math.round(136 + t * 95) + ',' + Math.round(152 + t * 85) + ')'; } g.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * s, (b.z1 - b.z0) * s); }
  g.fillStyle = '#4f9a58'; for (const m of C.maidans) g.fillRect(X(m[0]), X(m[2]), (m[1] - m[0]) * s, (m[3] - m[2]) * s);
  for (const d of C.DECKS || []) { const w = Math.max(3, d.W * 2 * s); g.lineCap = 'round'; for (const st of [['#14161c', w + 3], ['#e9b949', w]]) { g.strokeStyle = st[0]; g.lineWidth = st[1]; g.beginPath(); if (d.ax === 'z') { g.moveTo(X(d.c), X(d.a0)); g.lineTo(X(d.c), X(d.a1)); } else { g.moveTo(X(d.a0), X(d.c)); g.lineTo(X(d.a1), X(d.c)); } g.stroke(); } }   /* flyovers */
})();
const who = [{ x: 0, z: 0, r: 0, vx: 0, vz: 0 }, { x: 0, z: 0, r: 0, vx: 0, vz: 0 }], whoB = who[1];
const mini = $('mini'), mg = mini.getContext('2d'); mini.width = mini.height = 320; mg.scale(2, 2); mg.imageSmoothingQuality = 'high'; let miniFace = 0;
let wasInB = false, wasInH = false;
/* home: sleep in your bed and it is morning when you get up */
let asleep = false; const fadeEl = document.createElement('div'); fadeEl.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .9s ease'; document.body.insertBefore(fadeEl, $('hud'));
function sleep() {
  if (asleep || !PN.home) return; asleep = true; for (const k in keys) keys[k] = false; swingHeld = mouseSwing = false; P.vel.set(0, 0, 0); fadeEl.style.opacity = '1';
  setTimeout(() => { setSky('afternoon'); const w = PN.home.wake; placeAt(w.x, w.y, w.z, w.yaw); toast('Good morning', 2600); fadeEl.style.opacity = '0'; setTimeout(() => { asleep = false; }, 700); }, 1400);
}
function drawMini() {
  const p = P.pos, S = 80 / 230, cs = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
  mg.save(); mg.clearRect(0, 0, 160, 160); mg.beginPath(); mg.arc(80, 80, 80, 0, 7); mg.clip();
  mg.fillStyle = '#262a35'; mg.fillRect(0, 0, 160, 160);
  mg.translate(80, 80); mg.rotate(cam.yaw); mg.scale(S, S); mg.translate(-p.x, -p.z); mg.drawImage(mapC, -MAPR, -MAPR, 2 * MAPR, 2 * MAPR); mg.restore();
  mg.fillStyle = '#f5f2ea';
  for (const c of V.cars) { if (c.mode !== 'ai') continue; const dx = c.x - p.x, dz = c.z - p.z; if (Math.abs(dx) + Math.abs(dz) > 300) continue; const x = (dx * cs - dz * sn) * S, y = (dx * sn + dz * cs) * S; if (x * x + y * y < 5600) mg.fillRect(78.5 + x, 78.5 + y, 3, 3); }
  /* places: a pin on the map, held on the rim while the place is off it */
  const pin = (wx, wz, draw) => { const dx = wx - p.x, dz = wz - p.z; let x = (dx * cs - dz * sn) * S, y = (dx * sn + dz * cs) * S; const d = Math.hypot(x, y), far = d > 69; if (far) { x *= 69 / d; y *= 69 / d; } mg.save(); mg.translate(80 + x, 80 + y); if (far) mg.scale(0.82, 0.82); draw(); mg.restore(); };
  if (PN.burger) pin(PN.burger.x, PN.burger.z, () => {
    mg.beginPath(); mg.arc(0, 0, 8, 0, 7); mg.fillStyle = '#d4231c'; mg.fill(); mg.lineWidth = 2; mg.strokeStyle = '#ffc93c'; mg.stroke();
    mg.fillStyle = '#ffc93c'; mg.fillRect(-3.6, -3.4, 7.2, 2.2); mg.fillRect(-3.6, 1.4, 7.2, 1.8); mg.fillStyle = '#fff3d6'; mg.fillRect(-4, -0.7, 8, 1.5);
  });
  if (PN.home) pin(PN.home.x, PN.home.z, () => {                        /* home: a white house on green */
    mg.beginPath(); mg.arc(0, 0, 8.5, 0, 7); mg.fillStyle = '#1f9d55'; mg.fill(); mg.lineWidth = 2; mg.strokeStyle = '#f5f2ea'; mg.stroke();
    mg.fillStyle = '#f5f2ea'; mg.beginPath(); mg.moveTo(0, -5.2); mg.lineTo(5.4, -0.4); mg.lineTo(3.6, -0.4); mg.lineTo(3.6, 4.4); mg.lineTo(1.2, 4.4); mg.lineTo(1.2, 1.4); mg.lineTo(-1.2, 1.4); mg.lineTo(-1.2, 4.4); mg.lineTo(-3.6, 4.4); mg.lineTo(-3.6, -0.4); mg.lineTo(-5.4, -0.4); mg.closePath(); mg.fill();
  });
  const face = P.mode === 'drive' ? V.hero.th : P.yaw; miniFace += wrapAngle(face - miniFace) * 0.3; const a = Math.atan2(Math.cos(miniFace - cam.yaw), Math.sin(miniFace - cam.yaw));
  mg.save(); mg.translate(80, 80); mg.rotate(a); mg.beginPath(); mg.moveTo(9, 0); mg.lineTo(-6, 6); mg.lineTo(-3, 0); mg.lineTo(-6, -6); mg.closePath(); mg.lineJoin = 'round'; mg.lineWidth = 3; mg.strokeStyle = '#0b0d14'; mg.stroke(); mg.fillStyle = '#ffd166'; mg.fill(); mg.restore();
}
const KIND = { hatch: 'hatchback', sedan: 'sedan', suv: 'SUV', sport: 'sports car', muscle: 'muscle car', pickup: 'pickup', taxi: 'taxi', bus: 'bus', bike: 'motorbike' };
function updateHUD() {
  setText(elS, String(Math.round(P.vel.length() * 3.6))); if (V.hero) { setText(elG, (V.hero.gearLabel || 'N')); elG.classList.toggle('man', !!V.hero.manual); elRev.style.transform = 'scaleX(' + (V.hero.rev || 0).toFixed(2) + ')'; elRev.classList.toggle('red', (V.hero.rev || 0) > 0.9); }
  if (toastT && clock > toastT) { elToast.classList.remove('on'); toastT = 0; }
  /* car prompt */
  let txt = '';
  if (state === 'play') {
    if (P.mode === 'drive') { if (clock < promptUntil) txt = 'Get out'; }
    else { nearCar = !P.rope && P.pos.y < 4 ? V.nearest(P.pos) : null; if (nearCar) txt = (nearCar.t.bike ? 'Ride this ' : 'Drive this ') + KIND[nearCar.type]; else if (PN.home && PN.home.nearBed(P.pos)) txt = 'Sleep until morning'; }
  }
  if (txt) { if (elPromptT.textContent !== txt) elPromptT.textContent = txt; elPrompt.hidden = false; } else elPrompt.hidden = true;
  if (PN.burger) { const inB = P.mode === 'foot' && PN.burger.inside(P.pos.x, P.pos.y, P.pos.z); if (inB && !wasInB) toast('Burger Bazaar', 1800); wasInB = inB; }
  if (PN.home) { const inH = P.mode === 'foot' && PN.home.inside(P.pos.x, P.pos.y, P.pos.z); if (inH && !wasInH && !asleep) toast('Home', 1500); wasInH = inH; }
  drawMini();
}

/* ---------- optional .glb models: status line on the menu, and the character swap ---------- */
PN.notify = () => {
  const e = $('modelNote'), parts = []; if (PN.modelIssues.length) parts.push('Not loaded: ' + PN.modelIssues.join('; ') + '.');
  e.textContent = parts.join(' '); e.hidden = !parts.length; if (PN.modelIssues.length && state === 'play') toast('A model did not load', 2200);
};
PN.notify();
/* pedestrians as the same model in other clothes: copies are taken before the hero puts the model on, because wearing it changes it */
function crowd(gltf, o) {
  if (!o.crowd || !PN.people.addExtra) return Promise.resolve();
  return new Promise(res => { if (T.SkeletonUtils) return res(); const sc = document.createElement('script'); sc.src = 'js/lib/SkeletonUtils.js'; sc.onload = res; sc.onerror = res; document.head.appendChild(sc); }).then(() => {
    if (!T.SkeletonUtils) { console.warn('[models] the crowd needs SkeletonUtils, which did not load'); return; }
    const grey = new T.TextureLoader().load('assets/models/hero_clothes_grey.jpg'); grey.flipY = false; grey.encoding = T.sRGBEncoding;
    for (let i = 0; i < o.crowd; i++) { const ch = new PN.Character(); ch.skin({ scene: T.SkeletonUtils.clone(gltf.scene) }, { grey, shades: i % 3 === 0, hide: o.hide, under: o.under }); PN.people.addExtra(ch); }
    if (PN.burger) { const ch = new PN.Character(); ch.skin({ scene: T.SkeletonUtils.clone(gltf.scene) }, { grey, hide: o.hide, under: o.under }); PN.burger.setCook(ch); }   /* and one more behind the burger shop's counter */
  }).catch(e => console.warn('[models] crowd: ' + e.message));
}
if (PN.MODELS.character) PN.loadModel(PN.MODELS.character, (gltf, o) => { if (!gltf.animations || !gltf.animations.length) { crowd(gltf, o).then(() => { CH.skin(gltf, o); console.info('[models] character ' + CH.report); }); return; } const mc = new PN.ModelCharacter(gltf, o); CH.setVisible(false); CH = mc; CH.setVisible(P.mode !== 'drive'); console.info('[models] character ' + mc.report); });

/* ---------- input ---------- */
function tryLock() { try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function exitLock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} }
let wasLocked = false;
document.addEventListener('pointerlockchange', () => { const locked = document.pointerLockElement === canvas; if (!locked && wasLocked && state === 'play') pause(); wasLocked = locked; });
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && state === 'play') e.preventDefault();
  if (e.repeat || asleep) return; keys[e.code] = true;
  if (state === 'play') {
    if (e.code === 'KeyF') { if (P.mode === 'drive') exitCar(); else { const c = !P.rope && P.pos.y < 4 ? V.nearest(P.pos) : null; if (c) enterCar(c); else if (PN.home && PN.home.nearBed(P.pos)) sleep(); } }
    else if (e.code === 'KeyR') { toStart(); toast('Back at the start', 900); }
    else if (e.code === 'KeyH' && P.mode !== 'drive' && PN.home) { toHome(); toast('Home', 900); }
    else if (e.code === 'Escape' || e.code === 'KeyP') pause();
    else if (e.code === 'KeyM') toggleSound();
    else if (e.code === 'KeyN') radio.next();
    else if (e.code === 'KeyT') setSky(SKY_ORDER[(SKY_ORDER.indexOf(skyName) + 1) % SKY_ORDER.length]);
    else if (e.code === 'KeyG') $('gfxBtn').click();
    else if (e.code === 'KeyL') cycleLights();
    else if (e.code === 'KeyC') { camNear = !camNear; toast(camNear ? 'Camera: close' : 'Camera: far', 800); }
    else if (P.mode === 'drive') { if (e.code === 'KeyH') audio.horn(!!(V.hero && V.hero.t.bike)); else if (e.code === 'KeyE') V.shift(1); else if (e.code === 'KeyQ') V.shift(-1); else if (e.code === 'KeyX') { V.shift(9); toast(V.hero && V.hero.manual ? 'Gearbox: automatic' : 'Gearbox: manual', 900); } }
    else if (e.code === 'Space') jumpBuf = 0.15;
    else if ((e.code === 'KeyE' || e.code === 'KeyQ') && !e.repeat) { if (P.rope) releaseRope(false); swingKey = e.code; swingHeld = true; attachRope(e.code === 'KeyQ' ? 1 : -1); }   /* a second key mid-swing lets go and throws the next web from the other hand */
  } else if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resume();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === swingKey) { swingKey = null; swingHeld = false; releaseRope(false); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; swingHeld = false; mouseSwing = false; releaseRope(false); });
canvas.addEventListener('mousedown', e => { if (state !== 'play') return; if (document.pointerLockElement !== canvas) tryLock(); });   /* a click only takes the mouse for looking around: webs are on Q and E */
addEventListener('mouseup', e => { if (e.button === 0 && mouseSwing) { mouseSwing = false; if (!swingHeld) releaseRope(false); } });
addEventListener('mousemove', e => {
  if (state !== 'play') return; const locked = document.pointerLockElement === canvas; if (!locked && !(e.buttons & 3)) return;
  cam.yaw -= e.movementX * 0.0026; cam.pitch = clamp(cam.pitch + e.movementY * 0.0026, -1.36, 1.35); lastLook = clock;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

function play() { state = 'play'; $('topbar').hidden = false; $('start').hidden = true; $('pause').hidden = true; $('hud').hidden = false; initAudio(); if (actx && actx.state === 'suspended') actx.resume().catch(() => {}); if (P.mode === 'drive') audio.engine(true); canvas.focus(); tryLock(); setTimeout(() => $('keys').classList.add('dim'), 12000); }
function pause() { if (state !== 'play') return; state = 'pause'; for (const k in keys) keys[k] = false; swingHeld = false; mouseSwing = false; exitLock(); $('pause').hidden = false; $('resumeBtn').focus(); audio.engine(false); }
function resume() { if (state === 'pause') play(); }
/* a settings row: its value on the right, and for a switch whether it is on */
function setOpt(id, v, on) { const b = $(id); b.querySelector('.v').textContent = v; if (on !== undefined) b.setAttribute('aria-checked', on ? 'true' : 'false'); }
function toggleSound() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 0.42, actx.currentTime, 0.05); setOpt('soundBtn', muted ? 'Off' : 'On', !muted); try { localStorage.setItem('neon-tide-sound', muted ? 'off' : 'on'); } catch (e) {} if (!muted) { initAudio(); if (actx && actx.state === 'suspended') actx.resume().catch(() => {}); } }
setOpt('soundBtn', muted ? 'Off' : 'On', !muted);
function setSky(name) { skyName = name; PN.setSky(name); $('start').dataset.sky = name; document.querySelectorAll('[data-act="sky"]').forEach(b => { b.querySelector('.v').textContent = PN.SKIES[name].label; }); document.querySelectorAll('[data-sky]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sky === name ? 'true' : 'false')); try { localStorage.setItem('neon-tide-sky', name); } catch (e) {} }
const LEVELS = [['high', 1], ['high', 0.75], ['low', 1], ['low', 0.72]]; let gfxLevel = 0, gfxAuto = true, pfT = 0, pfN = 0, pfBad = 0;
let rafLast = 0, hzGap = 1 / 60, hzN = 0, every = 1, tick = 0, lateN = 0, paceN = 0; const hzBuf = new Float32Array(90);
function setGfx(level) { every = 1; paceN = lateN = 0; gfxLevel = level; PN.setQuality(LEVELS[level][0], LEVELS[level][1]); setOpt('gfxBtn', ['High', 'Medium', 'Low', 'Lowest'][level]); }
$('startBtn').addEventListener('click', () => { if (!(spawnHome && PN.home)) { cam.yaw = spawn.yaw; cam.pitch = 0.26; } play(); });
$('resumeBtn').addEventListener('click', resume);
$('restartBtn').addEventListener('click', () => { toStart(); play(); });
if (PN.home) { $('homeBtn').addEventListener('click', () => { toHome(); play(); }); $('homeStartBtn').addEventListener('click', () => { toHome(); cam.pitch = 0.1; play(); }); } else { $('homeBtn').hidden = $('homeStartBtn').hidden = true; }
$('pauseBtn').addEventListener('click', pause);
$('soundBtn').addEventListener('click', toggleSound); radio.init();
if (PN.home) { const showSpawn = () => setOpt('spawnBtn', spawnHome ? 'Home' : 'Rooftop'); showSpawn(); $('spawnBtn').addEventListener('click', () => { spawnHome = !spawnHome; try { localStorage.setItem('krish-spawn', spawnHome ? 'home' : 'roof'); } catch (e) {} showSpawn(); }); } else $('spawnBtn').hidden = true;
$('camBtn').addEventListener('click', () => { autoCam = !autoCam; setOpt('camBtn', autoCam ? 'On' : 'Off', autoCam); });
$('gfxBtn').addEventListener('click', () => { gfxAuto = false; setGfx((gfxLevel + 1) % LEVELS.length); });
document.querySelectorAll('[data-sky]').forEach(b => b.addEventListener('click', () => setSky(b.dataset.sky)));
function cycleLights() { const v = String(V.cycleLights()); setOpt('lightBtn', v.charAt(0).toUpperCase() + v.slice(1)); }
$('lightBtn').addEventListener('click', cycleLights);
$('topbar').addEventListener('click', e => { if (e.target.blur) e.target.blur(); });
document.querySelectorAll('[data-act="sky"]').forEach(b => b.addEventListener('click', () => setSky(SKY_ORDER[(SKY_ORDER.indexOf(skyName) + 1) % SKY_ORDER.length])));

/* ---------- loop ---------- */
let last = performance.now();
/* steady pacing. On a 120 Hz screen a frame that takes a little too long is shown late while the next is on time, and that uneven rhythm reads as stutter
   even at a high frame rate. When frames keep arriving late, the game draws on every second refresh instead: an even 60 a second. */
function frame(now) {
  requestAnimationFrame(frame);
  const gap = (now - rafLast) / 1000; rafLast = now;
  if (gap > 0.003 && gap < 0.1) { hzBuf[hzN++] = gap; if (hzN === 90) { hzBuf.sort(); hzGap = hzBuf[18]; hzN = 0; } }   /* the screen's own rhythm: the short end of recent gaps, ignoring the odd early one */
  if (every > 1 && (++tick % every)) return;
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  if (every === 1 && state === 'play' && !document.hidden && raw < 0.1 && hzGap < 0.0125) { paceN++; if (raw > hzGap * 1.5) lateN++; if (paceN >= 72) { if (lateN > 8) every = 2; paceN = lateN = 0; } }
  /* drop the graphics level by itself if the frame rate stays low */
  if (gfxAuto && state === 'play' && !document.hidden && raw < 0.25) { pfT += raw; pfN++; if (pfT >= 2) { const fps = pfN / pfT; pfT = pfN = 0; if (fps < 38) { if (++pfBad >= 2 && gfxLevel < LEVELS.length - 1) { pfBad = 0; setGfx(gfxLevel + 1); toast('Graphics lowered for smoother play', 1800); } } else pfBad = 0; } } else if (raw >= 0.25) { pfT = pfN = 0; }
  if (state !== 'pause') {
    clock += dt; const playing = state === 'play', drive = P.mode === 'drive';
    inp.gas = inp.steer = 0; inp.hand = false;
    if (drive && playing) { inp.gas = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0); inp.steer = ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0); inp.hand = !!keys.Space; }
    V.update(dt, clock, inp);
    if (drive) { const c = V.hero; P.pos.set(c.x, c.y, c.z); P.vel.set(c.vx, 0, c.vz); audio.engineSet(c.v, inp.gas !== 0, c.t.top, c.rev); if (skidGain) { skidGain.gain.setTargetAtTime(clamp((c.slip - 2.5) / 8, 0, 1) * 0.08, actx.currentTime, 0.06); brakeGain.gain.setTargetAtTime(inp.gas * c.v < 0 && Math.abs(c.v) > 15 && !c.t.bike ? 0.018 : 0, actx.currentTime, 0.08); } }
    else { const n = Math.max(1, Math.ceil(dt / H - 1e-6)), h = dt / n; for (let k = 0; k < n; k++) step(h); }
    if (P.rope && !swingHeld && !mouseSwing) releaseRope(false);
    updateWorld(dt);
    if (PN.people) {                                                    /* people step aside for the player and for the car being driven */
      if (drive) { if (who.length < 2) who.push(whoB); const c = V.hero, fx = Math.sin(c.th) * c.len * 0.27, fz = Math.cos(c.th) * c.len * 0.27; who[0].x = c.x + fx; who[0].z = c.z + fz; who[1].x = c.x - fx; who[1].z = c.z - fz; who[0].r = who[1].r = c.wid * 0.6; who[0].vx = who[1].vx = c.vx; who[0].vz = who[1].vz = c.vz; }
      else { who[0].x = P.pos.x; who[0].z = P.pos.z; who[0].r = P.pos.y < 2.2 ? 0.34 : -9; who[0].vx = who[0].vz = 0; who.length = 1; }
      PN.people.foot(P.pos.x, P.pos.y, P.pos.z, P.mode === 'foot' && P.grounded); PN.people.update(dt, clock, who);
    }
    if (PN.burger) PN.burger.update(dt);
    if (PN.home) PN.home.update(dt);
  }
  radio.update(dt);
  updateCamera(dt); if (state !== 'pause') { updateCharacter(dt); updatePuffs(dt); }
  if (state !== 'menu') updateHUD();
  const sp = P.vel.length(); $('spd').hidden = P.mode !== 'drive';
  PN.fx.render(state === 'play' ? (P.mode === 'drive' ? (sp - 22) / 34 : (sp - 17) / 30) : 0, clock);
}
function start(data) {
  setSky(skyName); toStart(); PN.warm(); setTimeout(PN.warm, 2600);
  /* the opening runs three seconds from the first paint: it starts clearing at 2.55 s, or as soon after that as the city is ready */
  const sp = $('splash'); if (sp && !sp.hidden) setTimeout(() => { sp.classList.add('gone'); setTimeout(() => { sp.hidden = true; }, 480); $('start').classList.add('in'); }, Math.max(0, 2550 - (performance.now() - (window.PN_T0 || 0)))); else $('start').classList.add('in');
  if (data && Array.isArray(data.p) && data.p.length === 3) {
    placeAt(+data.p[0] || 0, +data.p[1] || 0, +data.p[2] || 0, +data.y || 0);
    state = 'pause'; $('start').hidden = true; $('hud').hidden = false; $('pause').hidden = false; $('topbar').hidden = false;
  }
  requestAnimationFrame(frame);
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => state === 'menu' ? {} : { p: [P.pos.x, P.pos.y, P.pos.z], y: cam.yaw });
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})(window.PN);
