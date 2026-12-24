/* City. Layout, collision boxes, facades, streets, props, landmarks, signals, course. */
(function (PN) {
'use strict';
if (!PN || PN.failed) return;
const T = PN.T, { rnd, rr, pick, clamp, col, mulberry32, scene, Merge, M } = PN;
const N = 14, BLOCK = 60, STREET = 22, PITCH = BLOCK + STREET, W = N * PITCH, HALF = W / 2, RI = STREET / 2, GF = 4, FL = 3.5;
const LANE = [2.1, 5.8], PARK = 9.45;
const sLine = i => -HALF + i * PITCH, X_SEA = -HALF - RI - 12;

/* ---------- collision boxes in a spatial hash ---------- */
const boxes = [], grid = new Map(), CELL = 41; let stamp = 0;
function addBox(x0, x1, z0, z1, y0, y1, kind) {
  const b = { x0, x1, z0, z1, y0, y1, kind: kind || 'bld', stamp: 0 }; boxes.push(b);
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
    const k = cx * 4096 + cz; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(b);
  }
  return b;
}
function query(x, z, r, fn) {
  stamp++;
  for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++) {
    const a = grid.get(cx * 4096 + cz); if (!a) continue;
    for (let i = 0; i < a.length; i++) { const b = a[i]; if (b.stamp !== stamp) { b.stamp = stamp; fn(b); } }
  }
}
function inBlock(x, z) {
  if (x < -HALF - RI) return x > X_SEA;
  if (x > HALF + RI || z < -HALF - RI || z > HALF + RI) return false;
  const lx = ((x + HALF) % PITCH + PITCH) % PITCH, lz = ((z + HALF) % PITCH + PITCH) % PITCH;
  return lx > RI && lx < PITCH - RI && lz > RI && lz < PITCH - RI && x > -HALF && x < HALF && z > -HALF && z < HALF;
}

/* ---------- canvas helpers ---------- */
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
function speckle(g, x, y, w, h, n, r, a) { for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (r() * a) + ')'; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); } }
function stains(g, w, h, n, r, a) { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 120, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(70,60,45,' + a * r() + ')'); gr.addColorStop(1, 'rgba(70,60,45,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }
const CLOTH = ['#e8e4da', '#cfd6dc', '#b9c4cc', '#f2efe8', '#d9cfc0'];                 /* blinds and curtains */
const GOODS = ['#ff4fa3', '#2de2e6', '#ffd166', '#f4f1e8', '#7b4fc9', '#ff7a3d', '#3f7fd9'];
const redraws = [];

/* ---------- facade textures: one tile is 4 bays by 4 floors, 16 m by 14 m ---------- */
const CELLS = {
  a(g, r, x, y, i) {                                                    /* painted plaster apartment */
    R(g, 'rgba(0,0,0,.14)', x, y + 238, 256, 18); R(g, 'rgba(255,255,255,.35)', x, y + 234, 256, 4);
    R(g, 'rgba(0,0,0,.28)', x + 46, y + 44, 164, 152); R(g, '#cfccc4', x + 50, y + 48, 156, 144);
    for (let k = 0; k < 2; k++) {
      const px = x + 55 + k * 75, gr = g.createLinearGradient(0, y + 52, 0, y + 188), d = r();
      gr.addColorStop(0, d < 0.3 ? '#8fb3d1' : '#6f8fae'); gr.addColorStop(1, d < 0.3 ? '#3d566f' : '#22344a'); g.fillStyle = gr; g.fillRect(px, y + 53, 71, 134);
      if (r() < 0.35) { g.fillStyle = CLOTH[Math.floor(r() * CLOTH.length)]; g.globalAlpha = 0.75; g.fillRect(px + 2, y + 55, r() < 0.5 ? 30 : 67, 130); g.globalAlpha = 1; }
    }
    R(g, '#bdb9ae', x + 42, y + 192, 172, 9);
    const st = g.createLinearGradient(0, y + 201, 0, y + 236); st.addColorStop(0, 'rgba(60,50,40,.06)'); st.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = st; g.fillRect(x + 50 + r() * 20, y + 201, 40 + r() * 80, 35);
    if (r() < 0.55) { R(g, 'rgba(190,222,236,.5)', x + 44, y + 152, 168, 42); R(g, '#eef0f1', x + 44, y + 149, 168, 3); }   /* glass balcony rail */
    if (r() < 0.06) { R(g, '#e4e6e8', x + 196, y + 150, 48, 34); R(g, 'rgba(0,0,0,.35)', x + 202, y + 156, 36, 22); R(g, 'rgba(0,0,0,.2)', x + 196, y + 184, 48, 5); }
    if (i === 3) { R(g, '#9a958a', x + 246, y, 6, 256); R(g, 'rgba(0,0,0,.2)', x + 252, y, 3, 256); }
  },
  b(g, r, x, y, i) {                                                    /* art deco sea-front block */
    for (let k = 0; k < 3; k++) R(g, 'rgba(120,100,60,.25)', x, y + 8 + k * 7, 256, 2);
    R(g, 'rgba(0,0,0,.3)', x + 62, y + 50, 132, 118);
    const fr = r() < 0.5 ? '#2f6f6a' : '#6b4a2b'; R(g, fr, x + 66, y + 54, 124, 110);
    for (let k = 0; k < 2; k++) {
      const px = x + 71 + k * 59;
      if (r() < 0.5) R(g, '#1f2c3a', px, y + 59, 55, 100);
      else { R(g, fr, px, y + 59, 55, 100); g.fillStyle = 'rgba(0,0,0,.25)'; for (let l = 0; l < 12; l++) g.fillRect(px + 3, y + 62 + l * 8, 49, 3); }
    }
    R(g, 'rgba(0,0,0,.25)', x, y + 176, 256, 6); R(g, '#e9dfc6', x, y + 182, 256, 58);
    for (let k = 0; k < 4; k++) R(g, 'rgba(120,100,60,.3)', x, y + 190 + k * 11, 256, 3);
    R(g, 'rgba(0,0,0,.2)', x, y + 240, 256, 16);
    if (i % 2 === 0) { R(g, 'rgba(255,255,255,.25)', x, y, 10, 176); R(g, 'rgba(0,0,0,.12)', x + 10, y, 4, 176); }
  },
  c(g, r, x, y) {                                                       /* concrete office with ribbon windows */
    R(g, 'rgba(0,0,0,.25)', x, y + 66, 256, 124);
    const gr = g.createLinearGradient(0, y + 70, 0, y + 186); gr.addColorStop(0, '#5f7f9c'); gr.addColorStop(1, '#1e2e42'); g.fillStyle = gr; g.fillRect(x, y + 70, 256, 116);
    for (let k = 0; k < 4; k++) { R(g, '#8d9196', x + k * 64, y + 70, 4, 116); if (r() < 0.3) R(g, 'rgba(235,230,215,.55)', x + k * 64 + 4, y + 70, 60, 30 + r() * 60); }
    R(g, 'rgba(255,255,255,.18)', x, y + 190, 256, 5); R(g, 'rgba(0,0,0,.18)', x, y + 250, 256, 6);
    R(g, 'rgba(0,0,0,.12)', x + 127, y, 2, 66); R(g, 'rgba(0,0,0,.12)', x + 127, y + 190, 2, 66);
  },
  d(g, r, x, y) {                                                       /* glass curtain wall */
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const px = x + a * 128, py = y + b * 128, gr = g.createLinearGradient(px, py, px + 40, py + 128), l = r();
      gr.addColorStop(0, l < 0.25 ? '#b9d8ee' : '#86b1d2'); gr.addColorStop(1, l < 0.25 ? '#7fa8c9' : '#4a7ba5'); g.fillStyle = gr; g.fillRect(px + 3, py + 3, 122, 122);
      if (r() < 0.12) R(g, 'rgba(240,235,220,.5)', px + 3, py + 3, 122, 30 + r() * 50);
    }
    R(g, 'rgba(20,40,60,.35)', x, y + 236, 256, 20);
  },
  e(g, r, x, y, i) {                                                    /* modern residential tower */
    R(g, 'rgba(0,0,0,.3)', x + 18, y + 26, 220, 190);
    const gr = g.createLinearGradient(0, y + 30, 0, y + 212); gr.addColorStop(0, '#6d8eab'); gr.addColorStop(1, '#1c2b3d'); g.fillStyle = gr; g.fillRect(x + 22, y + 30, 212, 182);
    R(g, '#2a2f36', x + 126, y + 30, 4, 182);
    if (r() < 0.4) { g.fillStyle = CLOTH[Math.floor(r() * CLOTH.length)]; g.globalAlpha = 0.55; g.fillRect(x + 24, y + 32, 60, 178); g.globalAlpha = 1; }
    R(g, 'rgba(200,225,240,.45)', x + 6, y + 150, 244, 70); R(g, '#dfe3e6', x + 6, y + 146, 244, 5); R(g, '#c9cdd1', x, y + 220, 256, 14); R(g, 'rgba(0,0,0,.25)', x, y + 234, 256, 10);
    if (i === 0) R(g, '#bfc3c7', x, y, 8, 256);
  }
};
const BASE = { a: '#f3efe6', b: '#efe6cf', c: '#c9c6bf', d: '#e6edf2', e: '#ebe9e4' };
const WIN = { a: [13, 12, 39, 36], b: [17, 14, 31, 27], c: [0, 18, 64, 29], d: [1, 1, 62, 58], e: [6, 8, 53, 30] };   /* lit window rect in a 64 px cell */
function facade(style, seed) {
  const c = cv(1024, 1024), g = c.getContext('2d'), e = cv(256, 256), eg = e.getContext('2d'), r = mulberry32(seed);
  R(g, BASE[style], 0, 0, 1024, 1024); R(eg, '#000', 0, 0, 256, 256);
  if (style !== 'd') { speckle(g, 0, 0, 1024, 1024, 9000, r, 0.06); stains(g, 1024, 1024, 6, r, 0.035); }
  const lights = ['#ffd9a0', '#ffe9c4', '#ffc98a', '#cfe4ff', '#fff3d6'];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    CELLS[style](g, r, i * 256, j * 256, i);
    const w = WIN[style], n = style === 'd' ? 2 : 1;
    for (let k = 0; k < n; k++) if (r() < (style === 'c' || style === 'd' ? 0.55 : 0.42)) { eg.fillStyle = lights[Math.floor(r() * lights.length)]; eg.fillRect(i * 64 + w[0] + (n > 1 ? k * 32 : 0), j * 64 + w[1], w[2] / n, w[3]); }
  }
  const et = PN.canvasTex(e); et.magFilter = T.LinearFilter;
  return { map: PN.canvasTex(c), emi: et };
}
function shopsTexture(seed) {
  const c = cv(2048, 512), t = PN.canvasTex(c);
  const names = [['MARLIN DINER', '#14161c', '#ff4fa3'], ['SURF + SKATE', '#0f2a33', '#2de2e6'], ['24/7 MARKET', '#1a1d24', '#ffd166'], ['TIDE COFFEE', '#f1ece2', '#1c5d63'], ['VINYL & VIDEO', '#221433', '#c79bff'], ['IRON PALM GYM', '#111318', '#ff7a3d'], ['INK HARBOR', '#16181d', '#f4f1e8'], ['EL FARO TACOS', '#2b1410', '#ffb347'], ['BAYSIDE PAWN', '#10231a', '#7cff9b'], ['SUNDOWN LIQUOR', '#2a0f1c', '#ff6b9a'], ['GELATO', '#f6efe6', '#e0457b'], ['FLAMINGO CLUB', '#170d22', '#ff4fd8']];
  const draw = () => {
    const g = c.getContext('2d'), r = mulberry32(seed);
    R(g, '#e6e3dc', 0, 0, 2048, 512); speckle(g, 0, 0, 2048, 512, 5000, r, 0.07);
    for (let s = 0; s < 4; s++) {
      const x = s * 512, nm = names[Math.floor(r() * names.length)];
      R(g, 'rgba(0,0,0,.3)', x + 14, y0(22), 484, 118); R(g, nm[1], x + 18, 18, 476, 112);
      g.strokeStyle = nm[2]; g.lineWidth = 4; g.strokeRect(x + 26, 26, 460, 96);
      g.fillStyle = nm[2]; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 74;
      do { g.font = 'italic 800 ' + fs + 'px "Barlow Condensed","Arial Narrow",sans-serif'; fs -= 4; } while (g.measureText(nm[0]).width > 430 && fs > 24);
      g.fillText(nm[0], x + 256, 78);
      const kind = r();
      if (kind < 0.25) {                                                /* open shop: dark interior, shelves, counter */
        R(g, '#241f1c', x + 28, 142, 456, 340);
        for (let row = 0; row < 4; row++) { R(g, '#5a4632', x + 40, 196 + row * 56, 432, 6); for (let k = 0; k < 16; k++) if (r() < 0.8) R(g, GOODS[Math.floor(r() * GOODS.length)], x + 44 + k * 27, 196 + row * 56 - 22 - r() * 16, 20, 22 + r() * 16); }
        R(g, '#8a6a48', x + 28, 400, 300, 82); R(g, 'rgba(255,255,255,.12)', x + 28, 400, 300, 8);
        const gl = g.createLinearGradient(0, 142, 0, 300); gl.addColorStop(0, 'rgba(255,220,150,.35)'); gl.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = gl; g.fillRect(x + 28, 142, 456, 160);
      } else if (kind < 0.38) {                                          /* rolling shutter */
        const sc = r() < 0.5 ? '#8f9aa6' : '#4f79a8'; R(g, sc, x + 28, 142, 456, 340);
        for (let k = 0; k < 34; k++) { R(g, 'rgba(0,0,0,.22)', x + 28, 142 + k * 10, 456, 3); R(g, 'rgba(255,255,255,.18)', x + 28, 146 + k * 10, 456, 2); }
        R(g, '#30343a', x + 236, 462, 40, 14);
      } else {                                                          /* glass front */
        const gl = g.createLinearGradient(0, 142, 0, 482); gl.addColorStop(0, '#7fa6c4'); gl.addColorStop(1, '#253446'); g.fillStyle = gl; g.fillRect(x + 28, 142, 456, 340);
        R(g, '#d7dbe0', x + 250, 142, 8, 340); R(g, '#d7dbe0', x + 28, 300, 456, 6); R(g, 'rgba(255,240,200,.25)', x + 40, 320, 190, 150);
      }
      if (r() < 0.4) for (let k = 0; k < 12; k++) R(g, k % 2 ? nm[2] : '#f4efe2', x + 20 + k * 39.5, 132, 39.5, 34);   /* awning */
      R(g, '#8f8a80', x, 482, 512, 30); R(g, 'rgba(0,0,0,.25)', x + 506, 0, 6, 512);
    }
    t.needsUpdate = true;
  };
  const y0 = v => v; draw(); redraws.push(draw); return t;
}
function roofTexture() {
  const c = cv(512, 512), g = c.getContext('2d'), r = mulberry32(31);
  R(g, '#b3aea3', 0, 0, 512, 512); speckle(g, 0, 0, 512, 512, 12000, r, 0.1); stains(g, 512, 512, 16, r, 0.22);
  for (let i = 0; i < 5; i++) R(g, 'rgba(40,40,45,' + (0.08 + r() * 0.1) + ')', r() * 400, r() * 400, 60 + r() * 120, 40 + r() * 90);
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; for (let i = 0; i < 8; i++) { g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); }
  return PN.canvasTex(c);
}
function paverTexture() {
  const c = cv(256, 256), g = c.getContext('2d'), r = mulberry32(5);
  R(g, '#a5a39c', 0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = Math.floor(r() * 14); g.fillStyle = 'rgb(' + (186 + v) + ',' + (183 + v) + ',' + (175 + v) + ')'; g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); }
  speckle(g, 0, 0, 256, 256, 3500, r, 0.08); return PN.canvasTex(c);
}
function roadTexture(marked, base) {
  const S = base ? 1024 : 512, c = cv(S, S), g = c.getContext('2d'), r = mulberry32(marked ? 3 : 4);
  if (base) { const w = marked ? S * 12 / STREET : S; for (let x = 0; x < S; x += w) g.drawImage(base, x, 0, w, S); g.scale(S / 512, S / 512); }   /* the photo covers 12 m; a marked tile is the full street width */
  else {
    R(g, '#3a3a40', 0, 0, 512, 512); speckle(g, 0, 0, 512, 512, 22000, r, 0.11);
    for (let i = 0; i < 4; i++) R(g, 'rgba(15,15,18,' + (0.12 + r() * 0.14) + ')', r() * 420, r() * 420, 40 + r() * 110, 30 + r() * 90);
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1.2; for (let i = 0; i < 5; i++) { g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  }
  if (marked) {
    const m = 512 / STREET;
    for (const o of [LANE[0], LANE[1], -LANE[0], -LANE[1]]) R(g, 'rgba(255,255,255,.035)', 256 + o * m - 20, 0, 40, 512);   /* tyre wear */
    R(g, '#d6a318', 251, 0, 3, 512); R(g, '#d6a318', 258, 0, 3, 512);                                                      /* centre lines */
    R(g, 'rgba(238,236,226,.92)', 256 - 3.95 * m - 1, 0, 3, 196); R(g, 'rgba(238,236,226,.92)', 256 + 3.95 * m - 1, 0, 3, 196);
    R(g, 'rgba(238,236,226,.85)', 256 - 7.7 * m - 1, 0, 3, 512); R(g, 'rgba(238,236,226,.85)', 256 + 7.7 * m - 1, 0, 3, 512);
    speckle(g, 0, 0, 512, 512, 5000, r, 0.07);
  }
  return PN.canvasTex(c);
}
/* smooth blotchy noise that tiles, for puddles and worn patches */
function noiseTex() {
  const S = 256, c = cv(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), r = mulberry32(77), oct = [4, 8, 16, 32].map(n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return [n, a]; });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0, w = 0.5;
    for (const o of oct) {
      const n = o[0], a = o[1], fx = x / S * n, fy = y / S * n, ix = Math.floor(fx), iy = Math.floor(fy); let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const i1 = (ix + 1) % n, j1 = (iy + 1) % n; v += w * ((a[iy * n + ix] * (1 - tx) + a[iy * n + i1] * tx) * (1 - ty) + (a[j1 * n + ix] * (1 - tx) + a[j1 * n + i1] * tx) * ty); w *= 0.5;
    }
    const q = (y * S + x) * 4, b = Math.round(v / 0.9375 * 255); im.data[q] = im.data[q + 1] = im.data[q + 2] = b; im.data[q + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
/* from a facade photo: which pixels are glass. Gives lit windows for the evening and a gloss map so the glass reflects the sky */
function facadeMaps(img, style, seed) {
  const S = 512, c = cv(S, S), g = c.getContext('2d'); g.drawImage(img, 0, 0, S, S);
  const d = g.getImageData(0, 0, S, S).data, e = cv(S, S), eg = e.getContext('2d'), ei = eg.createImageData(S, S), m = cv(S, S), mg = m.getContext('2d'), mi = mg.createImageData(S, S), r = mulberry32(seed);
  const TH = { a: 0.5, b: 0.24, c: 0.42, d: 0.2, e: 0.62 }[style], cell = S / 4, lights = [[255, 217, 160], [255, 233, 196], [255, 201, 138], [207, 228, 255], [255, 243, 214]], lit = [];
  for (let k = 0; k < 16; k++) lit.push(r() < (style === 'c' || style === 'd' ? 0.5 : 0.4) ? lights[Math.floor(r() * 5)] : null);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4, l = (d[o] * 0.2126 + d[o + 1] * 0.7152 + d[o + 2] * 0.0722) / 255;
    const glass = style === 'd' ? clamp((l - TH) / 0.08, 0, 1) : clamp((TH - l) / 0.07, 0, 1), li = lit[Math.floor(y / cell) * 4 + Math.floor(x / cell)];
    if (li) { const k = glass * (style === 'd' ? 0.5 + 0.5 * l : 0.72 + 0.5 * l / TH); ei.data[o] = li[0] * Math.min(1, k); ei.data[o + 1] = li[1] * Math.min(1, k); ei.data[o + 2] = li[2] * Math.min(1, k); }
    ei.data[o + 3] = 255;
    mi.data[o] = 0; mi.data[o + 1] = Math.round((0.92 - 0.82 * glass) * 255); mi.data[o + 2] = Math.round(glass * 0.5 * 255); mi.data[o + 3] = 255;
  }
  eg.putImageData(ei, 0, 0); mg.putImageData(mi, 0, 0);
  const rm = new T.CanvasTexture(m); rm.wrapS = rm.wrapT = T.RepeatWrapping; rm.anisotropy = 4;
  return { emi: PN.canvasTex(e), rm };
}
/* from a shopfront photo: only the bright parts (neon, lit interiors), so they glow after dark */
function glowMap(img) {
  const c = cv(2048, 512), g = c.getContext('2d'); g.drawImage(img, 0, 0, 2048, 512);
  const im = g.getImageData(0, 0, 2048, 512), d = im.data;
  for (let o = 0; o < d.length; o += 4) { const mx = Math.max(d[o], d[o + 1], d[o + 2]) / 255; let k = clamp((mx - 0.42) / 0.36, 0, 1); k = k * k * (3 - 2 * k); d[o] *= k; d[o + 1] *= k; d[o + 2] *= k; }
  g.putImageData(im, 0, 0); return PN.canvasTex(c);
}
function kerbTexture() { const c = cv(64, 16), g = c.getContext('2d'); R(g, '#b6b3aa', 0, 0, 32, 16); R(g, '#aaa79e', 32, 0, 32, 16); return PN.canvasTex(c); }
function zebraTexture() { const c = cv(64, 16), g = c.getContext('2d'); R(g, '#3a3a40', 0, 0, 64, 16); R(g, '#e9e6da', 6, 0, 30, 16); return PN.canvasTex(c); }
function waterNormal() {
  const S = 256, c = cv(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), r = mulberry32(8), waves = [];
  for (let i = 0; i < 7; i++) waves.push([Math.round(1 + r() * 7) * (r() < 0.5 ? -1 : 1), Math.round(1 + r() * 7), r() * 6.28, 0.5 + r()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let dx = 0, dy = 0; for (const w of waves) { const ph = 2 * Math.PI * (w[0] * x + w[1] * y) / S + w[2], cs = Math.cos(ph) * w[3]; dx += cs * w[0]; dy += cs * w[1]; }
    const nx = -dx * 0.06, ny = -dy * 0.06, l = Math.hypot(nx, ny, 1), o = (y * S + x) * 4;
    im.data[o] = (nx / l * 0.5 + 0.5) * 255; im.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; im.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

/* ---------- vertex builder for boxy static geometry ---------- */
class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, nx, ny, nz, cl, uv) {
    const base = this.p.length / 3;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 4; k++) { this.n.push(nx, ny, nz); this.c.push(cl.r, cl.g, cl.b); }
    for (let k = 0; k < 8; k++) this.u.push(uv[k]);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  sides(x0, x1, z0, z1, y0, y1, cl, U, V, vo) {
    U = U || 1; V = V || 1; const v0 = (y0 - (vo || 0)) / V, v1 = (y1 - (vo || 0)) / V, lx = (x1 - x0) / U, lz = (z1 - z0) / U;
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, cl, [0, v0, lz, v0, lz, v1, 0, v1]);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, cl, [0, v0, lz, v0, lz, v1, 0, v1]);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, cl, [0, v0, lx, v0, lx, v1, 0, v1]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, cl, [0, v0, lx, v0, lx, v1, 0, v1]);
  }
  top(x0, x1, z0, z1, y, cl, U) { U = U || 1; this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 0, 1, 0, cl, [x0 / U, z1 / U, x1 / U, z1 / U, x1 / U, z0 / U, x0 / U, z0 / U]); }
  bottom(x0, x1, z0, z1, y, cl) { this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], 0, -1, 0, cl, [0, 0, 1, 0, 1, 1, 0, 1]); }
  box(x0, x1, z0, z1, y0, y1, cl, under) { this.sides(x0, x1, z0, z1, y0, y1, cl); this.top(x0, x1, z0, z1, y1, cl); if (under) this.bottom(x0, x1, z0, z1, y0, cl); }
  mesh(mat, shadow) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    const m = new T.Mesh(g, mat); m.receiveShadow = true; m.castShadow = shadow !== false; scene.add(m); return m;
  }
}

/* ---------- materials ---------- */
const STY = {};
['a', 'b', 'c', 'd', 'e'].forEach((k, i) => {
  const f = facade(k, 11 + i), glass = k === 'd';
  const m = new T.MeshStandardMaterial({ map: f.map, emissiveMap: f.emi, emissive: new T.Color(0xffffff), emissiveIntensity: 0, vertexColors: true, roughness: glass ? 0.16 : 0.9, metalness: glass ? 0.6 : 0, envMapIntensity: glass ? 1.1 : 0.4 });
  STY[k] = { mat: m, b: new Builder() };
  PN.slot('facade_' + k + '.jpg', (t, img) => {
    t.wrapS = t.wrapT = T.RepeatWrapping; m.map = t;
    try { const fm = facadeMaps(img, k, 61 + i); m.emissiveMap = fm.emi; if (!glass) { m.roughnessMap = m.metalnessMap = fm.rm; m.roughness = 1; m.metalness = 1; m.envMapIntensity = 0.75; } } catch (e) {}
    m.needsUpdate = true;
  });
});
const SHOP = [0, 1].map(i => {
  const t = shopsTexture(41 + i), m = new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new T.Color(0xffffff), emissiveIntensity: 0, vertexColors: true, roughness: 0.85, envMapIntensity: 0.4 });
  /* a photo strip: use the part between the roof line and the pavement, at the photo's own proportions */
  PN.slot('shops_' + 'ab'[i] + '.jpg', (tx, img) => { tx.wrapS = T.RepeatWrapping; tx.repeat.set(0.857, 0.857); tx.offset.y = 0.104; m.map = tx; m.emissiveMap = tx; try { m.emissiveMap = glowMap(img); } catch (e) {} m.needsUpdate = true; });
  return { mat: m, b: new Builder() };
});
const std = o => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.4 }, o));
const roofMat = std({ map: roofTexture() }), paveMat = std({ map: paverTexture() }), roadMat = std({ map: roadTexture(true), roughness: 0.94 }), asphMat = std({ map: roadTexture(false), roughness: 0.94 });
const kerbMat = std({ map: kerbTexture() }), plainMat = std({}), zebraMat = std({ map: zebraTexture(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), markMat = std({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
PN.slot('roof_concrete.jpg', t => { t.wrapS = t.wrapT = T.RepeatWrapping; roofMat.map = t; roofMat.needsUpdate = true; });
PN.slot('pavement.jpg', t => { t.wrapS = t.wrapT = T.RepeatWrapping; paveMat.map = t; paveMat.needsUpdate = true; });
PN.slot('road_asphalt.jpg', (t, img) => { t.wrapS = t.wrapT = T.RepeatWrapping; asphMat.map = t; asphMat.needsUpdate = true; roadMat.map = roadTexture(true, img); roadMat.needsUpdate = true; });
/* roads: a soft sheen toward the sun, worn smoother patches, and a few puddles that mirror the sky */
const glossU = { value: noiseTex() }, wetU = { value: 0.66 };
[roadMat, asphMat].forEach(mat => {
  mat.onBeforeCompile = sh => {
    sh.uniforms.tGloss = glossU; sh.uniforms.uWet = wetU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D tGloss; uniform float uWet;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat gn = texture2D(tGloss, vWP.xz * 0.011).r * 0.65 + texture2D(tGloss, vWP.xz * 0.043 + 0.37).r * 0.35;\nfloat puddle = smoothstep(uWet, uWet + 0.06, gn);\nroughnessFactor = mix(mix(0.55, 0.85, gn), 0.05, puddle);\ndiffuseColor.rgb *= mix(1.0, 0.45, puddle);');
  };
});
const roofB = new Builder(), paveB = new Builder(), roadB = new Builder(), asphB = new Builder(), kerbB = new Builder(), plainB = new Builder(), zebraB = new Builder(), markB = new Builder();

/* ---------- palettes ---------- */
const PASTEL = ['#f6f2ea', '#efe6d6', '#f5d8c6', '#cfe8e0', '#d3e6f2', '#f2d2cf', '#e9dcc4', '#faf7f1', '#dde8e3', '#f0c7ae', '#f7f3ec', '#e4eef2'].map(col);
const GLASS = ['#8fb9d6', '#a9cfe6', '#6f9fc4', '#9fd0d0', '#c9b08a', '#7c8fa8', '#b5d9e8'].map(col);
const CONC = ['#d9d5cc', '#cfc9bd', '#e2ddd2', '#c4c7c9', '#d6cdb9'].map(col);
const MODERN = ['#f1efea', '#e6e2d8', '#dfe5e8', '#efe4d2', '#e9ded9'].map(col);
const ROOFS = ['#ffffff', '#e9e4da', '#d8c2a6', '#cf9a80', '#c9d0d4'].map(col);
const WH = col('#ffffff'), GRASS = col('#5fa245'), PITCHC = col('#d9c48f'), STONE = col('#d8b170'), STONE2 = col('#c29a5b'), BUFF = col('#cdb58a'), SAFFRON = col('#ff8f1f'), CREAM = col('#f6ead0'), PROM = col('#efe6d2');
const dishes = [], solars = [], acs = [], trees = [], palms = [], lamps = [], boards = [], murals = [], maidans = [];
let tallest = null;

function parapet(x0, x1, z0, z1, y, cl) {
  const t = 0.3, h = 0.55;
  plainB.box(x0, x1, z0, z0 + t, y, y + h, cl); plainB.box(x0, x1, z1 - t, z1, y, y + h, cl);
  plainB.box(x0, x0 + t, z0 + t, z1 - t, y, y + h, cl); plainB.box(x1 - t, x1, z0 + t, z1 - t, y, y + h, cl);
}
/* The walk-in burger shop: a room cut into the ground floor of one building, open to the street on its +x side. This file only makes
   the hole (walls you can walk between, and no shop photo over the opening); js/burger.js builds what is in it.
   half: half the width of the cut. deep: how far in it goes. top: the ceiling, as a height above the road. */
const BURGER = { x0: -285, x1: -261, z0: 289, zc: 296, half: 3, deep: 9.8, top: 3.75 };
function burgerLot(x0, x1, z0, y0) { return y0 === 0 && Math.abs(x0 - BURGER.x0) < 0.5 && Math.abs(x1 - BURGER.x1) < 0.5 && Math.abs(z0 - BURGER.z0) < 0.5; }
function cutSides(b, x0, x1, z0, z1, y0, y1, cl, U, V, vo) {
  const v0 = (y0 - vo) / V, v1 = (y1 - vo) / V, lx = (x1 - x0) / U, lz = (z1 - z0) / U, za = BURGER.zc - BURGER.half, zb = BURGER.zc + BURGER.half;
  const px = (zh, zl) => b.quad([x1, y0, zh], [x1, y0, zl], [x1, y1, zl], [x1, y1, zh], 1, 0, 0, cl, [(z1 - zh) / U, v0, (z1 - zl) / U, v0, (z1 - zl) / U, v1, (z1 - zh) / U, v1]);
  px(z1, zb); px(za, z0);                                               /* the street side, either side of the shop front */
  b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, cl, [0, v0, lz, v0, lz, v1, 0, v1]);
  b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, cl, [0, v0, lx, v0, lx, v1, 0, v1]);
  b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, cl, [0, v0, lx, v0, lx, v1, 0, v1]);
}
function building(x0, x1, z0, z1, y0, y1, sty, wc, rc, shop) {
  const cut = burgerLot(x0, x1, z0, y0);
  let yb = y0; const vo = y0 === 0 ? GF : y0;
  if (cut) {
    const xb = x1 - BURGER.deep, za = BURGER.zc - BURGER.half, zb = BURGER.zc + BURGER.half;
    addBox(x0, xb, z0, z1, 0, y1, 'bld'); addBox(xb, x1, z0, za, 0, y1, 'bld'); addBox(xb, x1, zb, z1, 0, y1, 'bld'); addBox(xb, x1, za, zb, BURGER.top, y1, 'bld');
    BURGER.y1 = y1; BURGER.z1 = z1;
    if (shop >= 0) cutSides(SHOP[shop].b, x0, x1, z0, z1, 0, GF, WH, 16, GF, 0); else cutSides(STY[sty].b, x0, x1, z0, z1, 0, GF, wc, 16, 14, vo);
    yb = GF;
  } else {
    addBox(x0, x1, z0, z1, y0, y1, 'bld');
    if (shop >= 0) { SHOP[shop].b.sides(x0, x1, z0, z1, 0, GF, WH, 16, GF, 0); yb = GF; }
  }
  STY[sty].b.sides(x0, x1, z0, z1, yb, y1, wc, 16, 14, vo);
  roofB.top(x0, x1, z0, z1, y1, rc, 10);
  parapet(x0, x1, z0, z1, y1, wc.clone().multiplyScalar(0.8));
  if (!tallest || (!tallest.lock && y1 > tallest.y)) tallest = { x: (x0 + x1) / 2, y: y1, z: (z0 + z1) / 2 };
}
function balconies(x0, x1, z0, z1, floors, wc) {
  const cl = wc.clone().multiplyScalar(0.86), d = 0.85, hh = 1.0;
  for (let k = 1; k <= floors - 1; k++) {
    const y = GF + k * FL;
    plainB.box(x0 + 1, x1 - 1, z0 - d, z0, y, y + hh, cl, true); plainB.box(x0 + 1, x1 - 1, z1, z1 + d, y, y + hh, cl, true);
    plainB.box(x0 - d, x0, z0 + 1, z1 - 1, y, y + hh, cl, true); plainB.box(x1, x1 + d, z0 + 1, z1 - 1, y, y + hh, cl, true);
  }
}
function roofProps(x0, x1, z0, z1, y, wc) {
  const w = x1 - x0, d = z1 - z0; if (w < 16 || d < 16) return;
  const sx = rnd() < 0.5 ? x0 + 2 : x1 - 6, sz = rnd() < 0.5 ? z0 + 2 : z1 - 6;
  addBox(sx, sx + 4, sz, sz + 4, y, y + 3, 'prop'); plainB.box(sx, sx + 4, sz, sz + 4, y, y + 3, wc.clone().multiplyScalar(0.92));
  if (rnd() < 0.12) dishes.push([rr(x0 + 2, x1 - 2), y, rr(z0 + 2, z1 - 2), rr(0, 6.28)]);
  if (rnd() < 0.3) { const px = rr(x0 + 4, x1 - 8), pz = rr(z0 + 4, z1 - 6); for (let k = 0; k < 3; k++) solars.push([px + k * 2.2, y, pz]); }
  const na = 2 + Math.floor(rnd() * 5); for (let k = 0; k < na; k++) acs.push([rr(x0 + 2, x1 - 2), y, rr(z0 + 2, z1 - 2), rr(0, 6.28)]);
}
function lot(x0, x1, z0, z1, bi) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, d = Math.hypot(cx - 90, cz + 70);
  let fl;
  if (bi === 0) fl = 5 + Math.floor(rnd() * 3);
  else { let h = (24 + 122 * Math.exp(-(d / 290) * (d / 290))) * rr(0.55, 1.3); if (rnd() < 0.1) h *= 1.4; fl = clamp(Math.round((h - GF) / FL), 4, 52); }
  const h = GF + fl * FL, q = rnd();
  let sty;
  if (bi === 0) sty = 'b';
  else if (h >= 70) sty = q < 0.62 ? 'd' : q < 0.9 ? 'e' : 'c';
  else if (h >= 40) sty = q < 0.35 ? 'e' : q < 0.5 ? 'c' : q < 0.7 ? 'a' : 'd';
  else sty = q < 0.4 ? 'a' : q < 0.75 ? 'b' : q < 0.9 ? 'e' : 'c';
  const wc = sty === 'd' ? pick(GLASS) : sty === 'c' ? pick(CONC) : sty === 'e' ? pick(MODERN) : pick(PASTEL), rc = pick(ROOFS);
  const shop = (sty === 'a' || sty === 'b' || sty === 'c') && h < 62 && rnd() < 0.85 ? (rnd() < 0.5 ? 0 : 1) : -1;
  if (fl >= 11 && rnd() < 0.5 && x1 - x0 >= 24 && z1 - z0 >= 24) {
    const f0 = Math.max(2, Math.round(fl * rr(0.2, 0.38))), h0 = GF + f0 * FL, ps = sty === 'd' ? 'c' : sty;
    building(x0, x1, z0, z1, 0, h0, ps, sty === 'd' ? pick(CONC) : wc, rc, ps === 'e' ? -1 : (rnd() < 0.5 ? 0 : 1));
    building(x0 + 4, x1 - 4, z0 + 4, z1 - 4, h0, h, sty, wc, rc, -1);
    roofProps(x0 + 4, x1 - 4, z0 + 4, z1 - 4, h, wc);
  } else {
    building(x0, x1, z0, z1, 0, h, sty, wc, rc, shop);
    if ((sty === 'a' || sty === 'e') && fl <= 16 && rnd() < 0.45) balconies(x0, x1, z0, z1, fl, wc);
    roofProps(x0, x1, z0, z1, h, wc);
    if (h > 20 && h < 75 && rnd() < 0.16) boards.push(rnd() < 0.5 ? [cx, h, z0 + 0.8, 0] : [x0 + 0.8, h, cz, Math.PI / 2]);
    if ((sty === 'a' || sty === 'c') && h >= 24 && x1 - x0 >= 24 && rnd() < 0.12) murals.push([cx, GF + (h - GF) / 2, z0 - 0.06, Math.PI, Math.min(x1 - x0 - 4, h - GF - 3, 22)]);
  }
}
function furniture(x0, x1, z0, z1, treeP) {
  for (const t of [15, 45]) {
    lamps.push([x0 + t, z0 + 1, 0, -1], [x0 + t, z1 - 1, 0, 1], [x0 + 1, z0 + t, -1, 0], [x1 - 1, z0 + t, 1, 0]);
  }
  for (const t of [6, 30, 54]) {
    if (rnd() < treeP) (rnd() < 0.6 ? palms : trees).push([x0 + t, z0 + 1.7]); if (rnd() < treeP) (rnd() < 0.6 ? palms : trees).push([x0 + t, z1 - 1.7]);
    if (rnd() < treeP) (rnd() < 0.6 ? palms : trees).push([x0 + 1.7, z0 + t]); if (rnd() < treeP) (rnd() < 0.6 ? palms : trees).push([x1 - 1.7, z0 + t]);
  }
}
/* Home: your house stands on one of the parks, facing the street on its -x side. This file clears the lawn where the house, garage
   and drive go and keeps the trees to the edges; js/home.js builds the house. Places on the plot are given as
   [across (+ = to your right as you look in from the street), into the plot (negative)], in metres from the middle of its street edge.
   cars: what is kept in the garage: kind, across, in, colour. */
const HOME = { x0: -235, z0: 175, fx: -235, cz: 205, on: false, cars: [['sport', 6.0, -15.8, '#050506'], ['muscle', 9.3, -15.8, '#f4f4f2'], ['bike', 12.2, -15.4, '#b0121c']] };
function maidan(x0, x1, z0, z1) {
  const home = Math.abs(x0 - HOME.x0) < 0.5 && Math.abs(z0 - HOME.z0) < 0.5;
  if (home) {
    HOME.on = true; const lawn = (xa, xb, za, zb) => plainB.box(HOME.fx - zb, HOME.fx - za, HOME.cz + xa, HOME.cz + xb, 0.25, 0.32, GRASS);
    lawn(-27, 27, -57, -23); lawn(-27, -15, -23, -12); lawn(14, 27, -23, -12); lawn(-27, -5.9, -12, -3); lawn(-4.1, 3.5, -12, -3); lawn(13.7, 27, -12, -3);
    for (const q of [[-23, -7.5], [-22, -30], [-24, -50], [9, -51], [23, -50], [21.5, -7.5], [20, -30]]) palms.push([HOME.fx - q[1], HOME.cz + q[0]]);
  } else {
    plainB.box(x0 + 3, x1 - 3, z0 + 3, z1 - 3, 0.25, 0.32, GRASS);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; plainB.box(cx - 1.6, cx + 1.6, cz - 10, cz + 10, 0.32, 0.36, PITCHC);
  }
  maidans.push([x0 + 3, x1 - 3, z0 + 3, z1 - 3]);
  for (let k = 0; k < 9; k++) {
    const tx = rr(x0 + 6, x1 - 6); let tz = rnd() < 0.5 ? rr(z0 + 5, z0 + 12) : rr(z1 - 12, z1 - 5);
    if (home) { const a = tz - HOME.cz; tz = HOME.cz + (a < 0 ? -1 : 1) * Math.max(22.5, Math.abs(a)); if (HOME.fx - tx > -27) continue; }   /* trees only down the sides of the back garden */
    trees.push([tx, tz]);
  }
}
const solid = (a, b, c, d, e, f, cl) => { addBox(a, b, c, d, e, f, 'bld'); plainB.box(a, b, c, d, e, f, cl, e > 0.3); };
let wheelAt = null;
const GLASSW = col('#bfe3ea'), WHITE2 = col('#f4f2ec'), STEEL = col('#d5d9dd');
const special = {
  '0,6'(x0, x1, z0, z1) {                                               /* sea-front plaza with an observation wheel */
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    plainB.sides(x0 + 3, x1 - 3, z0 + 3, z1 - 3, 0.25, 0.4, col('#d9d2c2')); paveB.top(x0 + 3, x1 - 3, z0 + 3, z1 - 3, 0.4, col('#f3e6cf'), 4);
    for (const sx of [-1, 1]) solid(cx + sx * 3.2 - 0.6, cx + sx * 3.2 + 0.6, cz - 1.2, cz + 1.2, 0.25, 31, STEEL);
    wheelAt = [cx, 31, cz];
    for (let k = 0; k < 6; k++) palms.push([x0 + 6 + k * 9.5, z0 + 5], [x0 + 6 + k * 9.5, z1 - 5]);
  },
  '5,4'(x0, x1, z0, z1) {                                               /* park with a slim observation tower */
    maidan(x0, x1, z0, z1); const cx = (x0 + x1) / 2 - 16, cz = (z0 + z1) / 2 - 14;
    solid(cx - 3, cx + 3, cz - 3, cz + 3, 0.25, 118, WHITE2); solid(cx - 7, cx + 7, cz - 7, cz + 7, 118, 124, GLASSW); solid(cx - 5, cx + 5, cz - 5, cz + 5, 124, 128, WHITE2);
    tallest = { x: cx, y: 128, z: cz, lock: true };
  },
  '9,10'(x0, x1, z0, z1) {                                              /* terraced resort hotel */
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; solid(cx - 24, cx + 24, cz - 24, cz + 24, 0.25, 4, WHITE2);
    let y = 4; for (let k = 0; k < 8; k++) { const s = 21 - k * 2.2; solid(cx - s, cx + s, cz - s, cz + s, y, y + 1.2, WHITE2); solid(cx - s + 0.8, cx + s - 0.8, cz - s + 0.8, cz + s - 0.8, y + 1.2, y + 6.5, GLASSW); y += 6.5; }
    solid(cx - 4, cx + 4, cz - 4, cz + 4, y, y + 1, WHITE2);
  }
};

/* ---------- generate blocks ---------- */
for (let bi = 0; bi < N; bi++) for (let bj = 0; bj < N; bj++) {
  const x0 = sLine(bi) + RI, z0 = sLine(bj) + RI, x1 = x0 + BLOCK, z1 = z0 + BLOCK;
  addBox(x0, x1, z0, z1, 0, 0.25, 'pave'); paveB.top(x0, x1, z0, z1, 0.25, WH, 4); kerbB.sides(x0, x1, z0, z1, 0, 0.25, WH, 2, 0.25, 0);
  const sp = special[bi + ',' + bj];
  if (sp) { sp(x0, x1, z0, z1); furniture(x0, x1, z0, z1, 0.25); continue; }
  if (rnd() < 0.055 && bi > 0) { maidan(x0, x1, z0, z1); furniture(x0, x1, z0, z1, 0.9); continue; }
  furniture(x0, x1, z0, z1, 0.5);
  const s = rnd();
  if (s < 0.2) lot(x0 + 4, x1 - 4, z0 + 4, z1 - 4, bi);
  else if (s < 0.58) {
    if (rnd() < 0.5) { lot(x0 + 4, x0 + 28, z0 + 4, z1 - 4, bi); lot(x0 + 32, x1 - 4, z0 + 4, z1 - 4, bi); }
    else { lot(x0 + 4, x1 - 4, z0 + 4, z0 + 28, bi); lot(x0 + 4, x1 - 4, z0 + 32, z1 - 4, bi); }
  } else for (const ax of [4, 32]) for (const az of [4, 32]) lot(x0 + ax, x0 + ax + 24, z0 + az, z0 + az + 24, bi);
}
/* outer pavements, promenade, sea wall */
(function () {
  const E = HALF + RI, o = 7;
  const strip = (x0, x1, z0, z1, cl) => { addBox(x0, x1, z0, z1, 0, 0.25, 'pave'); paveB.top(x0, x1, z0, z1, 0.25, cl || WH, 4); kerbB.sides(x0, x1, z0, z1, 0, 0.25, WH, 2, 0.25, 0); };
  strip(-E, E + o, -E - o, -E); strip(-E, E + o, E, E + o); strip(E, E + o, -E, E);
  strip(X_SEA, -E, -E - o, E + o, PROM);
  addBox(X_SEA, X_SEA + 1, -E - o, E + o, 0.25, 1.1, 'prop'); plainB.box(X_SEA, X_SEA + 1, -E - o, E + o, 0.25, 1.1, col('#bdb39d'));
  for (let z = -HALF; z < HALF; z += 21) palms.push([X_SEA + 4, z + 6]);
})();
/* streets */
(function () {
  const Y = 0;
  for (let a = 0; a <= N; a++) {
    const s = sLine(a);
    for (let b = 0; b <= N; b++) asphB.top(sLine(b) - RI, sLine(b) + RI, s - RI, s + RI, Y, WH, 12);
    for (let b = 0; b < N; b++) {
      const p0 = sLine(b) + RI, p1 = sLine(b + 1) - RI;
      /* street running along x at z = s */
      roadB.quad([p0, Y, s + RI], [p1, Y, s + RI], [p1, Y, s - RI], [p0, Y, s - RI], 0, 1, 0, WH, [1, p0 / 12, 1, p1 / 12, 0, p1 / 12, 0, p0 / 12]);
      for (const e of [[p0 + 0.6, p0 + 4.2], [p1 - 4.2, p1 - 0.6]]) zebraB.quad([e[0], 0.02, s + 9], [e[1], 0.02, s + 9], [e[1], 0.02, s - 9], [e[0], 0.02, s - 9], 0, 1, 0, WH, [s + 9, 0, s + 9, 1, s - 9, 1, s - 9, 0]);
      markB.top(p1 - 5.3, p1 - 4.9, s + 0.4, s + 7.7, 0.02, WH); markB.top(p0 + 4.9, p0 + 5.3, s - 7.7, s - 0.4, 0.02, WH);
      /* street running along z at x = s */
      roadB.quad([s - RI, Y, p1], [s + RI, Y, p1], [s + RI, Y, p0], [s - RI, Y, p0], 0, 1, 0, WH, [0, p1 / 12, 1, p1 / 12, 1, p0 / 12, 0, p0 / 12]);
      for (const e of [[p0 + 0.6, p0 + 4.2], [p1 - 4.2, p1 - 0.6]]) zebraB.quad([s - 9, 0.02, e[1]], [s + 9, 0.02, e[1]], [s + 9, 0.02, e[0]], [s - 9, 0.02, e[0]], 0, 1, 0, WH, [s - 9, 0, s + 9, 0, s + 9, 1, s - 9, 1]);
      markB.top(s - 7.7, s - 0.4, p1 - 5.3, p1 - 4.9, 0.02, WH); markB.top(s + 0.4, s + 7.7, p0 + 4.9, p0 + 5.3, 0.02, WH);
    }
  }
})();

/* ---------- static meshes ---------- */
Object.keys(STY).forEach(k => STY[k].b.mesh(STY[k].mat));
SHOP.forEach(s => s.b.mesh(s.mat));
roofB.mesh(roofMat); paveB.mesh(paveMat, false); kerbB.mesh(kerbMat, false); plainB.mesh(plainMat);
roadB.mesh(roadMat, false); asphB.mesh(asphMat, false); zebraB.mesh(zebraMat, false); markB.mesh(markMat, false);

/* ground beyond the city, sea, bridge */
let seaNormal, seaMat;
const SEA = { afternoon: ['#0b6278', 1], dusk: ['#262c4c', 1.25], night: ['#040a15', 0.45] };
(function () {
  const gnd = new T.Mesh(new T.PlaneGeometry(12000, 12000), new T.MeshStandardMaterial({ color: col('#8f8873'), roughness: 1, envMapIntensity: 0.3 }));
  gnd.rotation.x = -Math.PI / 2; gnd.position.set(X_SEA + 6000, -0.4, 0);   /* well below the roads: 4 cm under them, this sheet and the roads flickered against each other when seen from high up */ gnd.receiveShadow = true; scene.add(gnd);
  seaNormal = waterNormal();
  seaMat = new T.ShaderMaterial({
    fog: true,
    uniforms: { tN: { value: seaNormal }, uTime: { value: 0 }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color(1, 1, 1) }, uDeep: { value: new T.Color() }, uHor: { value: new T.Color() }, uZen: { value: new T.Color() }, uShore: { value: X_SEA }, uGlit: { value: 1 },
      fogColor: { value: new T.Color() }, fogNear: { value: 1 }, fogFar: { value: 2000 } },
    vertexShader: 'varying vec3 vW; varying float vDepth; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform sampler2D tN; uniform float uTime; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uDeep; uniform vec3 uHor; uniform vec3 uZen; uniform float uShore; uniform float uGlit;
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vW; varying float vDepth;
void main(){
  vec2 p = vW.xz; float dist = length(cameraPosition - vW); float nf = 1.0 / (1.0 + dist * 0.0035);
  vec2 n = (texture2D(tN, p * 0.021 + uTime * vec2(0.011, 0.006)).xy - 0.5) * 1.1 + (texture2D(tN, p * 0.0057 - uTime * vec2(0.004, 0.007)).xy - 0.5) * 1.5 + (texture2D(tN, p * 0.083 + uTime * vec2(-0.03, 0.018)).xy - 0.5) * 0.9 * nf;
  vec3 N = normalize(vec3(n.x, 1.5 + 2.5 * (1.0 - nf), n.y));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 sky = mix(uHor, uZen, pow(clamp(R.y, 0.0, 1.0), 0.55));
  float sd = max(dot(R, uSun), 0.0);
  vec3 c = mix(uDeep, sky, fres) + uSunCol * (pow(sd, 600.0) * 8.0 + pow(sd, 36.0) * 0.4) * uGlit;
  float foam = smoothstep(7.0 + 2.5 * sin(vW.z * 0.09 + uTime * 0.7), 0.0, uShore - vW.x) * (0.5 + 0.5 * texture2D(tN, p * 0.05 + uTime * 0.02).z);
  c = mix(c, (uHor + uZen) * 0.6 + 0.12, foam * 0.6);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vDepth));
}`
  });
  const sea = new T.Mesh(new T.PlaneGeometry(12000, 12000), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(X_SEA - 6000, -0.6, 0); scene.add(sea);
  const bm = new T.MeshStandardMaterial({ color: col('#e9e4d8'), roughness: 0.8 }), bx = X_SEA - 260;
  const deck = new T.Mesh(new T.BoxGeometry(14, 2.5, 1500), bm); deck.position.set(bx, 18, 0); scene.add(deck);
  const pts = [];
  for (const tz of [-190, 190]) {
    const tw = new T.Mesh(new T.BoxGeometry(7, 125, 7), bm); tw.position.set(bx, 62, tz); scene.add(tw);
    for (let k = 1; k <= 9; k++) for (const sd of [-1, 1]) pts.push(bx, 122 - k * 5, tz, bx, 19, tz + sd * k * 19);
  }
  for (let z = -700; z <= 700; z += 100) { const pr = new T.Mesh(new T.BoxGeometry(5, 20, 5), bm); pr.position.set(bx, 8, z); scene.add(pr); }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  scene.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: col('#f6f1e4') })));
})();

/* ---------- Bayline Expressway: a fast road round the north, east and south of the city. On the east side it climbs onto a flyover and a street passes underneath ---------- */
const HW = { D: HALF + 66, W: 10, R: 70, z0: -250, z1: 250, ramp: 100, top: 7.4 }, EDGE = HALF + RI;
/* raised roads. ax is the direction they run; c is where they sit across it; r0 and r1 say which ends come down to the ground on a ramp */
const DECKS = [
  { ax: 'z', c: HW.D, a0: HW.z0, a1: HW.z1, W: HW.W, top: HW.top, ramp: HW.ramp, r0: true, r1: true, built: true },                 /* expressway flyover, east side */
  { ax: 'z', c: sLine(5), a0: -(HW.D - HW.W), a1: HW.D - HW.W, W: 4.6, top: 7.2, ramp: 85, r0: true, r1: true },                    /* Skyline Crosstown: north to south, right over the city */
  { ax: 'x', c: sLine(12), a0: sLine(5) + 4.6, a1: HW.D - HW.W, W: 4.6, top: 7.2, ramp: 85, r0: false, r1: true }                    /* east branch, meets the Crosstown at a raised junction */
];
const dh = (d, a) => d.top * Math.min(d.r0 ? PN.smooth(0, d.ramp, a - d.a0) : 1, d.r1 ? PN.smooth(0, d.ramp, d.a1 - a) : 1);
const onDeck = (d, x, z, pad) => { const a = d.ax === 'z' ? z : x, l = (d.ax === 'z' ? x : z) - d.c, p = pad || 0; return Math.abs(l) <= d.W + p && a > d.a0 - p * 3 && a < d.a1 + p * 3; };
function deckH(x, z) { let h = 0; for (const d of DECKS) if (onDeck(d, x, z)) h = Math.max(h, dh(d, clamp(d.ax === 'z' ? z : x, d.a0, d.a1))); return h; }
/* parapets: a car up on a raised road is kept on it, except where two of them meet */
function deckGuard(c) {
  if (c.y < 1.3) return; let on = null, n = 0; for (const d of DECKS) if (onDeck(d, c.x, c.z, 2)) { n++; on = d; }
  if (n !== 1) return; const lim = on.W - 1.25, key = on.ax === 'z' ? 'x' : 'z', vk = on.ax === 'z' ? 'vx' : 'vz', o = c[key] - on.c;
  if (Math.abs(o) > lim) { c[key] = on.c + Math.sign(o) * lim; c[vk] *= -0.2; }
}
const outside = (x, z) => x > EDGE || z < -EDGE || z > EDGE;
/* height of the surface a car (or, with foot set, a person) stands on; y is where they are now, so driving under the flyover stays on the ground */
function groundY(x, z, y, foot) {
  let g = outside(x, z) ? 0.25 : foot ? 0 : inBlock(x, z) ? 0.25 : 0; const h = deckH(x, z);
  if (h > 0 && y > h - 1.5) g = 0.25 + h; return g;
}
(function () {
  const { D, W, R } = HW, Mg = PN.Merge, Mx = PN.M, concrete = new Mg(), CON = col('#cfcabd');
  /* verges: the land outside the grid sits level with the pavements */
  const vm = new T.MeshStandardMaterial({ color: col('#74815a'), roughness: 1, envMapIntensity: 0.25 });
  PN.slot('grass.jpg', t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(150, 150); vm.map = t; vm.color.set(0xffffff); vm.needsUpdate = true; });
  for (const r of [[-EDGE, EDGE + 900, -EDGE - 900, -EDGE - 7], [-EDGE, EDGE + 900, EDGE + 7, EDGE + 900], [EDGE + 7, EDGE + 900, -EDGE - 7, EDGE + 7]]) { const m = new T.Mesh(new T.PlaneGeometry(r[1] - r[0], r[3] - r[2]), vm); m.rotation.x = -Math.PI / 2; m.position.set((r[0] + r[1]) / 2, 0.235, (r[2] + r[3]) / 2); m.receiveShadow = true; scene.add(m); }
  /* centre line: north straight, corner, east straight (with the flyover), corner, south straight */
  const pts = [], Y = (x, z) => 0.27 + deckH(x, z);
  for (let x = -HALF - 11; x < D - R; x += 6) pts.push([x, 0.27, -D]);
  for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI / 2; pts.push([D - R + R * Math.sin(a), 0.27, -D + R - R * Math.cos(a)]); }
  for (let z = -D + R + 5; z < D - R; z += 5) pts.push([D, Y(D, z), z]);
  for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI / 2; pts.push([D - R + R * Math.cos(a), 0.27, D - R + R * Math.sin(a)]); }
  for (let x = D - R - 6; x >= -HALF - 11; x -= 6) pts.push([x, 0.27, D]);
  const pos = [], uv = [], cl = [], nr = [], Ls = []; let s = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i]; let tx = b[0] - a[0], tz = b[2] - a[2]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]); Ls.push([p[0] - tz * W, p[1], p[2] + tx * W, p[0] + tz * W, p[2] - tx * W, s / 12]); }
  const vtx = (x, y, z, u, v) => { pos.push(x, y, z); uv.push(u, v); cl.push(1, 1, 1); nr.push(0, 1, 0); };
  for (let i = 0; i < Ls.length - 1; i++) { const a = Ls[i], b = Ls[i + 1]; vtx(a[0], a[1], a[2], 0, a[5]); vtx(b[0], b[1], b[2], 0, b[5]); vtx(a[3], a[1], a[4], 1, a[5]); vtx(a[3], a[1], a[4], 1, a[5]); vtx(b[0], b[1], b[2], 0, b[5]); vtx(b[3], b[1], b[4], 1, b[5]); }
  const geo = (p, u, c, n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g; };
  /* the raised roads through the city: surface, slab, parapets, and single piers down the middle of the street below */
  const P3 = (d, a, l, y) => d.ax === 'z' ? [d.c + l, y, a] : [a, y, d.c + l], other = (d, x, z, pad) => DECKS.some(e => e !== d && onDeck(e, x, z, pad));
  for (const d of DECKS) {
    if (d.built) continue;
    const u0 = 0.5 - d.W / 22, u1 = 0.5 + d.W / 22, bx = (w, hg, len) => d.ax === 'z' ? new T.BoxGeometry(w, hg, len) : new T.BoxGeometry(len, hg, w);
    for (let a = d.a0; a < d.a1 - 0.01; a += 5) {
      const b = Math.min(d.a1, a + 5), ha = 0.27 + dh(d, a), hb = 0.27 + dh(d, b), A = P3(d, a, -d.W, ha), B = P3(d, a, d.W, ha), C2 = P3(d, b, -d.W, hb), D2 = P3(d, b, d.W, hb);
      for (const q of d.ax === 'z' ? [[A, u0, a], [C2, u0, b], [B, u1, a], [B, u1, a], [C2, u0, b], [D2, u1, b]] : [[A, u0, a], [B, u1, a], [C2, u0, b], [B, u1, a], [D2, u1, b], [C2, u0, b]]) vtx(q[0][0], q[0][1], q[0][2], q[1], q[2] / 12);
      const am = (a + b) / 2, h = dh(d, am), sl = dh(d, Math.min(d.a1, am + 0.5)) - dh(d, Math.max(d.a0, am - 0.5)), an = Math.atan(sl), rx = d.ax === 'z' ? -an : 0, rz = d.ax === 'z' ? 0 : an, len = (b - a + 0.06) / Math.cos(an);
      if (h < 0.15) continue;
      const ctr = P3(d, am, 0, 0.27 + h - 0.36); concrete.add(bx(2 * d.W + 0.7, 0.6, len), Mx(ctr[0], ctr[1], ctr[2], rx, 0, rz), CON);
      for (const sd of [-1, 1]) { const q = P3(d, am, sd * (d.W + 0.2), 0.27 + h + 0.4); if (!other(d, q[0], q[2], 0.4)) concrete.add(bx(0.32, 0.9, len), Mx(q[0], q[1], q[2], rx, 0, rz), CON); }
      if (h <= 2.4) { const q = P3(d, am, 0, 0.25 + h / 2 - 0.33); concrete.add(bx(2 * d.W + 0.7, h, len), Mx(q[0], q[1], q[2]), CON); continue; }
      const m = ((am + HALF) % PITCH + PITCH) % PITCH, crossing = Math.abs(am) < EDGE + 4 && Math.min(m, PITCH - m) < 15;
      if (Math.round(am / 5) % 5 !== 0 || crossing || other(d, ctr[0], ctr[2], 1)) continue;
      const hh = 0.27 + h - 0.66, q = P3(d, am, 0, hh / 2), cq = P3(d, am, 0, hh - 0.3);
      concrete.add(bx(1.0, hh, 1.6), Mx(q[0], q[1], q[2]), CON); concrete.add(bx(2 * d.W - 1.2, 0.6, 1.9), Mx(cq[0], cq[1], cq[2]), CON);
      if (d.ax === 'z') addBox(d.c - 0.5, d.c + 0.5, am - 0.8, am + 0.8, 0, hh, 'prop'); else addBox(am - 0.8, am + 0.8, d.c - 0.5, d.c + 0.5, 0, hh, 'prop');
    }
  }
  const road = new T.Mesh(geo(pos, uv, cl, nr), roadMat); road.receiveShadow = true; scene.add(road);
  /* link roads from the grid out to the expressway; the middle one on the east side runs on under the flyover */
  const lp = [], lu = [], lc = [], ln = [], quad = (x0, x1, z0, z1) => { for (const q of [[x0, z0], [x0, z1], [x1, z0], [x1, z0], [x0, z1], [x1, z1]]) { lp.push(q[0], 0.262, q[1]); lu.push(q[0] / 12, q[1] / 12); lc.push(1, 1, 1); ln.push(0, 1, 0); } };
  for (const i of [0, 4, 7, 10, 14]) { const x = sLine(i); quad(x - 11, x + 11, -D + W, -EDGE); quad(x - 11, x + 11, EDGE, D - W); }
  for (const i of [3, 11]) { const z = sLine(i); quad(EDGE, D - W, z - 11, z + 11); }
  quad(EDGE, D - W, -11, 11); quad(D - W, D + W + 8, -11, 11); quad(D + W + 8, D + W + 64, -34, 34);                      /* under the flyover to a lookout lot */
  const links = new T.Mesh(geo(lp, lu, lc, ln), asphMat); links.receiveShadow = true; scene.add(links);
  /* flyover structure: slab, parapets, piers */
  for (let z = HW.z0; z < HW.z1; z += 6) {
    const zm = z + 3, h = deckH(D, zm), sl = (deckH(D, zm + 0.5) - deckH(D, zm - 0.5)), a = -Math.atan(sl), len = 6.06 / Math.cos(a);
    if (h < 0.15) continue;
    concrete.add(new T.BoxGeometry(2 * W + 0.9, 0.7, len), Mx(D, 0.27 + h - 0.4, zm, a, 0, 0), CON);
    for (const sx of [-1, 1]) concrete.add(new T.BoxGeometry(0.36, 0.95, len), Mx(D + sx * (W + 0.27), 0.27 + h + 0.42, zm, a, 0, 0), CON);
    if (h > 2.4 && Math.round((z - HW.z0) / 6) % 4 === 0 && Math.abs(zm) > 16) { for (const sx of [-1, 1]) concrete.add(new T.BoxGeometry(1.5, h, 1.5), Mx(D + sx * 5.5, 0.25 + h / 2 - 0.3, zm), CON); concrete.add(new T.BoxGeometry(2 * W, 0.8, 2.1), Mx(D, 0.27 + h - 1.1, zm), CON); }
    else if (h <= 2.4) concrete.add(new T.BoxGeometry(2 * W + 0.9, h, len), Mx(D, 0.25 + h / 2 - 0.35, zm), CON);              /* solid under the low end of each ramp */
  }
  /* sign gantries */
  const sc2 = document.createElement('canvas'); sc2.width = 1024; sc2.height = 320; const g2 = sc2.getContext('2d');
  g2.fillStyle = '#0e5a3c'; g2.fillRect(0, 0, 1024, 320); g2.strokeStyle = '#fff'; g2.lineWidth = 8; g2.strokeRect(14, 14, 996, 292); g2.fillStyle = '#fff'; g2.textAlign = 'center';
  g2.font = '700 96px "Barlow Condensed", "Arial Narrow", sans-serif'; g2.fillText('BAYLINE EXPRESSWAY', 512, 126); g2.font = '600 62px "Barlow Condensed", "Arial Narrow", sans-serif'; g2.fillText('Downtown  ·  Ocean Front  ·  Harbor Lookout', 512, 232);
  const st = PN.canvasTex(sc2), sm = new T.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0.35, roughness: 0.7 }), sg = new Mg();
  for (const q of [[-260, -D, 0], [330, -D, 0], [D, -400, Math.PI / 2], [D, 400, Math.PI / 2], [260, D, 0], [-330, D, 0]]) {
    const along = q[2] ? [0, 1] : [1, 0], across = q[2] ? [1, 0] : [0, 1];
    for (const sx of [-1, 1]) concrete.add(new T.BoxGeometry(0.5, 7.6, 0.5), Mx(q[0] + across[0] * sx * (W + 1.2), 4.05, q[1] + across[1] * sx * (W + 1.2)), col('#8d9198'));
    concrete.add(new T.BoxGeometry(q[2] ? 2 * W + 3 : 0.4, 0.4, q[2] ? 0.4 : 2 * W + 3), Mx(q[0], 7.7, q[1]), col('#8d9198'));
    for (const sd of [-1, 1]) sg.add(new T.PlaneGeometry(9, 2.8), Mx(q[0] + across[0] * sd * 5 + along[0] * sd * 0.25, 6.3, q[1] + across[1] * sd * 5 + along[1] * sd * 0.25, 0, (q[2] ? 0 : Math.PI / 2) + (sd > 0 ? 0 : Math.PI), 0));
  }
  const cgeo = concrete.geometry(), cmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, envMapIntensity: 0.4 });
  { const ps = cgeo.attributes.position, ns = cgeo.attributes.normal, uv = new Float32Array(ps.count * 2);                       /* lay the concrete photo on by position, so long beams are not smeared */
    for (let i = 0; i < ps.count; i++) { const ax = Math.abs(ns.getX(i)), ay = Math.abs(ns.getY(i)), az = Math.abs(ns.getZ(i)), x = ps.getX(i), y = ps.getY(i), z = ps.getZ(i); uv[2 * i] = (ay >= ax && ay >= az ? x : ax >= az ? z : x) / 6; uv[2 * i + 1] = (ay >= ax && ay >= az ? z : y) / 6; }
    cgeo.setAttribute('uv', new T.BufferAttribute(uv, 2)); }
  PN.slot('concrete.jpg', t => { t.wrapS = t.wrapT = T.RepeatWrapping; cmat.map = t; cmat.needsUpdate = true; });
  const cm = new T.Mesh(cgeo, cmat); cm.castShadow = cm.receiveShadow = true; scene.add(cm);
  scene.add(new T.Mesh(sg.geometry(), sm));
  PN.slot('sign_highway.jpg', tx => { sm.map = tx; sm.emissiveMap = tx; sm.needsUpdate = true; });
  /* lamps and palms along the ground-level stretches */
  for (let x = -HALF + 20; x < D - R; x += 64) { lamps.push([x, -D - W - 1.4, 0, 1], [x + 32, -D + W + 1.4, 0, -1], [x, D + W + 1.4, 0, -1], [x + 32, D - W - 1.4, 0, 1]); }
  for (let z = -D + R; z < D - R; z += 64) if (Math.abs(z) > HW.z1 + 6) lamps.push([D + W + 1.4, z, -1, 0], [D - W - 1.4, z + 32, 1, 0]);
  for (let x = -HALF + 40; x < D - R - 20; x += 27) { palms.push([x, -D + W + 6]); palms.push([x + 13, D - W - 6]); }
})();

/* ---------- instanced props ---------- */
const dummy = new T.Object3D();
function instanced(geo, mat, list, place, shadow) {
  if (!list.length) return null;
  const im = new T.InstancedMesh(geo, mat, list.length); im.frustumCulled = false; im.castShadow = shadow !== false; im.receiveShadow = true;
  list.forEach((it, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); const c = place(it, i, dummy); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c || WH); });
  scene.add(im); return im;
}
const propMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.5 });
(function () {
  const cyl = (rt, rb, h, s) => new T.CylinderGeometry(rt, rb, h, s || 12), box = (w, h, d) => new T.BoxGeometry(w, h, d), sph = (r, a, b) => new T.SphereGeometry(r, a || 12, b || 8);
  const W1 = col('#ffffff');
  /* satellite dish */
  let m = new Merge(); m.add(cyl(0.04, 0.04, 0.9, 6), M(0, 0.45, 0), col('#777777')).add(new T.SphereGeometry(0.55, 14, 6, 0, 6.3, 0, 1.1), M(0, 0.95, 0.1, 2.2, 0, 0), col('#d9dcdf'));
  instanced(m.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }), dishes, (t, i, d) => { d.position.set(t[0], t[1], t[2]); d.rotation.y = t[3]; });
  /* solar panel */
  m = new Merge(); m.add(box(2, 0.06, 1.2), M(0, 0.75, 0, 0.42, 0, 0), col('#1c2f5e')).add(box(0.06, 0.9, 0.06), M(-0.8, 0.5, -0.4), col('#888888')).add(box(0.06, 0.9, 0.06), M(0.8, 0.5, -0.4), col('#888888'));
  instanced(m.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.5 }), solars, (t, i, d) => { d.position.set(t[0], t[1], t[2]); });
  /* AC outdoor unit */
  m = new Merge(); m.add(box(0.95, 0.7, 0.4), M(0, 0.45, 0), col('#dfe2e5')).add(cyl(0.26, 0.26, 0.42, 12), M(-0.12, 0.45, 0, 1.57, 0, 0), col('#3a3d42'));
  instanced(m.geometry(), propMat, acs, (t, i, d) => { d.position.set(t[0], t[1], t[2]); d.rotation.y = t[3]; });
  /* street tree */
  m = new Merge(); const tr = col('#5b4030');
  m.add(cyl(0.2, 0.3, 3.6, 7), M(0, 1.8, 0), tr).add(new T.IcosahedronGeometry(2.1, 1), M(0, 4.9, 0, 0, 0, 0, 1, 0.85, 1), col('#4c9a4a')).add(new T.IcosahedronGeometry(1.5, 1), M(1.1, 4.1, 0.5), col('#3f8a42')).add(new T.IcosahedronGeometry(1.4, 0), M(-1, 4.3, -0.6), col('#5aa850'));
  const treeIM = instanced(m.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.3, flatShading: false }), trees, (t, i, d) => { const s = rr(0.8, 1.3); d.position.set(t[0], 0.25, t[1]); d.scale.set(s, s * rr(0.9, 1.2), s); d.rotation.y = rr(0, 6.28); const v = rr(0.75, 1.1); return new T.Color(v, v, v * rr(0.8, 1)); });
  /* palm */
  m = new Merge(); m.add(cyl(0.15, 0.27, 10, 7), M(0, 5, 0), col('#8a7860')).add(sph(0.45, 8, 6), M(0, 10, 0), col('#5a4a36'));
  const frond = (a, p, rad, y) => new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeRotationX(p)).setPosition(Math.sin(a) * rad, y, Math.cos(a) * rad);
  for (let k = 0; k < 11; k++) { const a = k * 0.5712, cl = col(k % 2 ? '#2f7d3a' : '#3f9a48'); m.add(box(0.55, 0.04, 2.3), frond(a, 0.2, 1.1, 10.1), cl).add(box(0.42, 0.04, 2.1), frond(a, 0.85, 2.94, 9.08), cl); }
  const palmIM = instanced(m.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide }), palms, (t, i, d) => { const s = rr(0.9, 1.25); d.position.set(t[0], 0.25, t[1]); d.scale.set(s, s, s); d.rotation.y = rr(0, 6.28); d.rotation.z = rr(-0.06, 0.06); });
  /* photo foliage. When leaf pictures are in assets/, tree crowns become crossed leaf cards and palm fronds become leaf strips, in the same places */
  const share = (geo, mat, from, depthMat) => { const im = new T.InstancedMesh(geo, mat, from.count); im.instanceMatrix = from.instanceMatrix; im.instanceColor = from.instanceColor; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; if (depthMat) im.customDepthMaterial = depthMat; scene.add(im); return im; };
  const cutout = tx => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tx, alphaTest: 0.5 });
  const leafMat = (tx, cut) => { const lm = new T.MeshStandardMaterial({ map: tx, alphaTest: cut, side: T.DoubleSide, roughness: 0.88, envMapIntensity: 0.35 }); lm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 geometryNormal = normal;'); }; return lm; };   /* leaves are lit the same from both sides */
  if (treeIM) PN.slot('leaf_tree.png', tx => {
    const tk = new Merge(); tk.add(cyl(0.2, 0.3, 3.9, 7), M(0, 1.95, 0), tr).add(cyl(0.08, 0.16, 1.7, 5), M(0.5, 3.9, 0.1, 0, 0, -0.5), tr).add(cyl(0.08, 0.16, 1.7, 5), M(-0.45, 3.9, -0.2, 0.2, 0, 0.5), tr);
    const bark = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.3 }); share(tk.geometry(), bark, treeIM);
    PN.slot('bark_tree.jpg', bt => { bt.wrapS = bt.wrapT = T.RepeatWrapping; bt.repeat.set(2, 2); bark.map = bt; bark.vertexColors = false; bark.color.setRGB(0.82, 0.78, 0.72); bark.needsUpdate = true; });
    const cg = new Merge(), wh = col('#ffffff');
    for (const q of [[5.4, 0, 4.9, 0, 0, 0], [5.4, 0, 4.9, 0, 0, 1.05], [5.4, 0, 4.9, 0, 0, 2.09], [4.4, 0.5, 5.2, 0.3, -0.9, 0.5], [4.4, -0.4, 4.6, -0.3, 0.9, 2.2], [4.6, 0, 5.3, 0, -1.5708, 0]]) cg.add(new T.PlaneGeometry(q[0], q[0]), M(q[1], q[2], q[3], q[4], q[5], 0), wh);
    const g = cg.geometry(), ps = g.attributes.position, ns = g.attributes.normal, v = new T.Vector3();
    for (let i = 0; i < ps.count; i++) { v.fromBufferAttribute(ps, i); v.y -= 3.2; v.normalize(); ns.setXYZ(i, v.x, v.y, v.z); }                 /* rounded shading, like a ball of leaves */
    const lm = leafMat(tx, 0.5); lm.vertexColors = false; share(g, lm, treeIM, cutout(tx)); treeIM.visible = false;
  });
  if (palmIM) PN.slot('leaf_palm.png', tx => {
    const tk = new Merge(); tk.add(cyl(0.15, 0.27, 10, 7), M(0, 5, 0), col('#8a7860')).add(sph(0.42, 8, 6), M(0, 10, 0), col('#5a4a36'));
    share(tk.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), palmIM);
    const fg = new Merge(), wh = col('#ffffff');
    for (let k = 0; k < 15; k++) {
      const a = k * 2.399, L = 3.7 + (k % 3) * 0.55, up = 1.5 - (k % 5) * 0.42, droop = 2.0 + (k % 3) * 0.6, w = 1.7, n = 6, pos = [], uv = [], idx = [];
      for (let i = 0; i <= n; i++) { const t = i / n, r = 0.2 + L * t, y = 10.05 + up * t - droop * t * t; pos.push(-w / 2, y + 0.16, r, 0, y, r, w / 2, y + 0.16, r); uv.push(t, 0, t, 0.5, t, 1); }
      for (let i = 0; i < n; i++) { const b = i * 3; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      fg.add(g, new T.Matrix4().makeRotationY(a), wh);
    }
    share(fg.geometry(), leafMat(tx, 0.35), palmIM, cutout(tx)); palmIM.visible = false;
  });
})();

/* street lamps: post, bulb and a night light pool */
const lampBulbMat = new T.MeshBasicMaterial({ color: 0x888888 });
/* the light a lamp throws on the road: brightest under the lamp and fading smoothly to nothing, never a hard-edged disc */
const lampPoolTex = (function () { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 255], [0.18, 190], [0.42, 92], [0.7, 26], [1, 0]].forEach(s => { r.addColorStop(s[0], 'rgb(' + s[1] + ',' + s[1] + ',' + s[1] + ')'); }); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = r; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill();
  const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; })();
const lampPoolMat = new T.MeshBasicMaterial({ map: lampPoolTex, color: col('#ffcf8a'), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
let lampPools, lampGlow = null, sunFlare = null;
function flareLook(name) { if (!sunFlare) return; const q = { afternoon: [1500, '#fff4dc', 0.85], dusk: [2100, '#ffb070', 0.9], night: [620, '#aebfff', 0.5] }[name] || [1500, '#ffffff', 0.8]; sunFlare.scale.set(q[0], q[0], 1); sunFlare.material.color.copy(col(q[1])); sunFlare.material.opacity = q[2]; }
(function () {
  const m = new Merge(), g = col('#3b3d44');
  m.add(new T.CylinderGeometry(0.07, 0.11, 7.6, 8), M(0, 3.8, 0), g).add(new T.BoxGeometry(0.09, 0.09, 2.4), M(0, 7.5, 1.1), g).add(new T.BoxGeometry(0.34, 0.12, 0.7), M(0, 7.44, 2.2), g);
  const rot = l => Math.atan2(l[2], l[3]);
  instanced(m.geometry(), propMat, lamps, (l, i, d) => { d.position.set(l[0], 0.25, l[1]); d.rotation.y = rot(l); }, false);
  instanced(new T.BoxGeometry(0.26, 0.06, 0.56), lampBulbMat, lamps, (l, i, d) => { d.position.set(l[0] + l[2] * 2.2, 0.25 + 7.36, l[1] + l[3] * 2.2); d.rotation.y = rot(l); }, false);
  const pg = new T.CircleGeometry(10.5, 24); pg.rotateX(-Math.PI / 2);
  lampPools = instanced(pg, lampPoolMat, lamps, (l, i, d) => { d.position.set(l[0] + l[2] * 3.2, 0.05, l[1] + l[3] * 3.2); }, false);
  lampPools.receiveShadow = false; lampPools.visible = false;
  /* a soft glow round every lamp head after dark, from one picture, in one draw */
  PN.slot('glow_lamp.png', tx => {
    const pos = []; lamps.forEach(l => pos.push(l[0] + l[2] * 2.2, 7.3, l[1] + l[3] * 2.2)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    lampGlow = new T.Points(g, new T.PointsMaterial({ map: tx, size: 4.6, sizeAttenuation: true, color: col('#ffd7a0'), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
    lampGlow.frustumCulled = false; scene.add(lampGlow); const p = PN.sky; lampGlow.visible = !!p && p.lamps > 0; if (p) lampGlow.material.opacity = 0.75 * p.lamps;
  });
  /* the sun (or the moon) as a soft flare where the light comes from */
  PN.slot('flare_sun.png', tx => {
    sunFlare = new T.Sprite(new T.SpriteMaterial({ map: tx, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sunFlare.frustumCulled = false; sunFlare.renderOrder = 3; scene.add(sunFlare);
    sunFlare.onBeforeRender = (r, s, cam) => { sunFlare.position.copy(cam.position).addScaledVector(PN.sunTrue || PN.sunDir, 3000); };
    flareLook(PN.skyName);
  });
})();

/* traffic signals. cycle: z-axis green, amber, all red, x-axis green, amber, all red */
const CYCLE = 26, sigNodes = [];
let sigLamps;
const SIG = [col('#ff2a1a'), col('#22e05a'), col('#ffb020')];
function signalState(i, j, alongX, clock) {
  const t = (clock + ((i * 7 + j * 13) % 6) * 4.3) % CYCLE;
  if (alongX) return t >= 13 && t < 23 ? 1 : t >= 23 && t < 25 ? 2 : 0;
  return t < 10 ? 1 : t < 12 ? 2 : 0;
}
(function () {
  const posts = [], heads = [], DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const node = { i, j, first: heads.length, sx: -1, sz: -1 }; sigNodes.push(node);
    for (const d of DIRS) {
      const lx = -d[1], lz = d[0], px = sLine(i) - d[0] * (RI + 0.9) + lx * (RI + 0.9), pz = sLine(j) - d[1] * (RI + 0.9) + lz * (RI + 0.9);
      posts.push([px, pz, Math.atan2(lz, -lx)]); heads.push([px - lx * 5.6, 5.9, pz - lz * 5.6, d[0] !== 0]);
    }
  }
  const m = new Merge(), g = col('#2f3138');
  m.add(new T.CylinderGeometry(0.09, 0.12, 6.4, 8), M(0, 3.2, 0), g).add(new T.BoxGeometry(5.8, 0.12, 0.12), M(2.9, 6.3, 0), g).add(new T.BoxGeometry(0.5, 1.1, 0.5), M(5.6, 5.9, 0), col('#17181c'));
  instanced(m.geometry(), propMat, posts, (p, i, d) => { d.position.set(p[0], 0.25, p[1]); d.rotation.y = p[2]; }, false);
  sigLamps = instanced(new T.SphereGeometry(0.3, 10, 8), new T.MeshBasicMaterial(), heads, (h, i, d) => { d.position.set(h[0], h[1] + 0.25, h[2]); return SIG[0]; }, false);
  sigNodes.forEach(n => { n.axes = [0, 1, 2, 3].map(k => heads[n.first + k][3]); });
})();
function updateSignals(clock) {
  let dirty = false;
  for (const n of sigNodes) {
    const sx = signalState(n.i, n.j, true, clock), sz = signalState(n.i, n.j, false, clock);
    if (sx === n.sx && sz === n.sz) continue; n.sx = sx; n.sz = sz; dirty = true;
    for (let k = 0; k < 4; k++) sigLamps.setColorAt(n.first + k, SIG[n.axes[k] ? sx : sz]);
  }
  if (dirty) sigLamps.instanceColor.needsUpdate = true;
}

/* ---------- landmarks ---------- */
let wheel = null;
if (wheelAt) {
  const R0 = 26, wm = new T.MeshStandardMaterial({ color: col('#f1f3f5'), roughness: 0.5, metalness: 0.3 }), neonM = new T.MeshBasicMaterial({ color: col('#ff4fa3') });
  wheel = new T.Group(); wheel.rotation.order = 'YXZ'; wheel.rotation.y = Math.PI / 2; wheel.position.set(wheelAt[0], wheelAt[1], wheelAt[2]); wheel.cabins = [];
  for (const sz of [-1.6, 1.6]) { const ring = new T.Mesh(new T.TorusGeometry(R0, 0.28, 8, 64), wm); ring.position.z = sz; ring.castShadow = true; wheel.add(ring); const neon = new T.Mesh(new T.TorusGeometry(R0 - 1.3, 0.11, 6, 64), neonM); neon.position.z = sz; wheel.add(neon); }
  const sp = new Merge(), cab = new Merge();
  const cabM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, envMapIntensity: 0.6 });
  cab.add(new T.BoxGeometry(2.3, 2.1, 2.3), M(0, -1.6, 0), col('#f1f3f5')).add(new T.BoxGeometry(2.36, 0.9, 2.36), M(0, -1.35, 0), col('#1f3340')).add(new T.CylinderGeometry(0.06, 0.06, 0.6, 5), M(0, -0.3, 0), col('#888888'));
  const cg = cab.geometry();
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, cx = Math.cos(a) * R0, cy = Math.sin(a) * R0;
    for (const sz of [-1.6, 1.6]) sp.add(new T.CylinderGeometry(0.09, 0.09, R0, 5), M(cx / 2, cy / 2, sz, 0, 0, a - Math.PI / 2));
    sp.add(new T.CylinderGeometry(0.1, 0.1, 3.2, 5), M(cx, cy, 0, Math.PI / 2, 0, 0));
    const c = new T.Mesh(cg, cabM); c.position.set(cx, cy, 0); c.castShadow = true; wheel.add(c); wheel.cabins.push(c);
  }
  sp.add(new T.CylinderGeometry(1.1, 1.1, 4.4, 12), M(0, 0, 0, Math.PI / 2, 0, 0));
  const spm = new T.Mesh(sp.geometry(), wm); spm.castShadow = true; wheel.add(spm); scene.add(wheel);
}
/* aviation beacon on the tallest tower */
const beacon = new T.Mesh(new T.SphereGeometry(0.6, 10, 8), new T.MeshBasicMaterial({ color: 0xff2a1a }));
if (tallest) { beacon.position.set(tallest.x, tallest.y + 4.6, tallest.z); const mast = new T.Mesh(new T.CylinderGeometry(0.12, 0.2, 4, 6), new T.MeshStandardMaterial({ color: col('#c9c9c9') })); mast.position.set(tallest.x, tallest.y + 2, tallest.z); scene.add(mast, beacon); }

/* ---------- hoardings and murals ---------- */
const boardMats = [];
(function () {
  const signs = [['FLY MARLIN AIR', '#0b1d3a', '#ffd166'], ['TIDE FM 98.6', '#ff2e88', '#ffffff'], ['SOLARA COLA', '#ff7a1a', '#ffffff'], ['RIDE THE COAST', '#111318', '#2de2e6'], ['HOTEL CORALINE', '#f3ece0', '#e0457b'], ['WAVE ENERGY', '#14c8b0', '#0c1220']];
  signs.forEach((s, i) => {
    const c = cv(1024, 384), t = PN.canvasTex(c, false), mat = new T.MeshBasicMaterial({ map: t, side: T.DoubleSide });
    const draw = () => {
      const g = c.getContext('2d'); R(g, s[1], 0, 0, 1024, 384); g.strokeStyle = s[2]; g.lineWidth = 14; g.strokeRect(20, 20, 984, 344);
      g.fillStyle = s[2]; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 190; do { g.font = 'italic 800 ' + fs + 'px "Barlow Condensed","Arial Narrow",sans-serif'; fs -= 10; } while (g.measureText(s[0]).width > 880 && fs > 50);
      g.fillText(s[0], 512, 208); t.needsUpdate = true;
    };
    draw(); redraws.push(draw); boardMats.push(mat);
    PN.slot('billboard_' + (i + 1) + '.jpg', tx => { mat.map = tx; mat.needsUpdate = true; redraws.splice(redraws.indexOf(draw), 1); });
  });
  const pg = new T.PlaneGeometry(13, 4.9), posts = [];
  boards.forEach(b => {
    const m = new T.Mesh(pg, pick(boardMats)); m.position.set(b[0], b[1] + 4.6, b[2]); m.rotation.y = b[3]; scene.add(m);
    for (const s of [-4.5, 4.5]) posts.push([b[0] + Math.cos(b[3]) * s, b[1] + 1.1, b[2] - Math.sin(b[3]) * s]);
  });
  instanced(new T.BoxGeometry(0.3, 2.3, 0.3), propMat, posts, (p, i, d) => { d.position.set(p[0], p[1], p[2]); return col('#4a4650'); }, false);
  const mm = [1, 2, 3].filter(i => PN.has('mural_' + i + '.jpg')).map(i => { const mat = new T.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.4 }); PN.slot('mural_' + i + '.jpg', t => { mat.map = t; mat.needsUpdate = true; }); return mat; });
  if (mm.length) murals.forEach((u, i) => { const m = new T.Mesh(new T.PlaneGeometry(u[4], u[4]), mm[i % mm.length]); m.position.set(u[0], u[1], u[2]); m.rotation.y = u[3]; scene.add(m); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => redraws.slice().forEach(d => d())).catch(() => {});
})();

/* ---------- a loop of points through the city, used only to pick where the player starts and which way they face ---------- */
const cps = [], spawn = { x: 0, y: 0, z: 0, yaw: 0 };
(function () {
  const r = mulberry32(4242); let i = 3, j = 11, d = [1, 0]; const start = [sLine(i), sLine(j)];
  for (let k = 0; k < 14; k++) {
    const opts = [[d[0], d[1], 2.2], [d[1], d[0], 1.4], [-d[1], -d[0], 1.4]].filter(o => { const a = i + o[0], b = j + o[1]; return a >= 1 && a <= N - 1 && b >= 1 && b <= N - 1; });
    opts.forEach(o => { const a = i + o[0], b = j + o[1]; if (Math.hypot(a - 8, b - 6) < Math.hypot(i - 8, j - 6) && k < 8) o[2] += 1.3; });
    let tot = opts.reduce((s, o) => s + o[2], 0), x = r() * tot, ch = opts[0]; for (const o of opts) { x -= o[2]; if (x <= 0) { ch = o; break; } }
    d = [ch[0], ch[1]];
    let steps = 1; if (r() < 0.5) { const a = i + d[0] * 2, b = j + d[1] * 2; if (a >= 1 && a <= N - 1 && b >= 1 && b <= N - 1) steps = 2; }
    const pi = i + d[0] * (steps - 1), pj = j + d[1] * (steps - 1), ni = i + d[0] * steps, nj = j + d[1] * steps;
    const px = (sLine(pi) + sLine(ni)) / 2, pz = (sLine(pj) + sLine(nj)) / 2;
    let mh = 0; query(px, pz, 46, b => { if (b.y1 > mh) mh = b.y1; });
    cps.push({ x: px, y: clamp(mh * 0.5, 14, 56), z: pz, dx: d[0], dz: d[1], pop: 0 });
    i = ni; j = nj;
  }
  let best = null, bd = 1e9;
  for (const b of boxes) {
    if (b.kind !== 'bld' || b.y0 !== 0 || b.y1 < 24 || b.y1 > 75 || b.x1 - b.x0 < 20 || b.z1 - b.z0 < 20) continue;
    const dd = Math.hypot((b.x0 + b.x1) / 2 - start[0], (b.z0 + b.z1) / 2 - start[1]); if (dd < bd) { bd = dd; best = b; }
  }
  spawn.x = (best.x0 + best.x1) / 2; spawn.z = (best.z0 + best.z1) / 2; spawn.y = best.y1;
  spawn.yaw = Math.atan2(-(cps[0].x - spawn.x), -(cps[0].z - spawn.z));
})();

/* ---------- sky dependent looks ---------- */
PN.onSky(p => {
  Object.keys(STY).forEach(k => { STY[k].mat.emissiveIntensity = p.emissive * (k === 'd' || k === 'c' ? 0.75 : 1); });
  SHOP.forEach(s => { s.mat.emissiveIntensity = p.emissive * 0.9; });
  lampBulbMat.color.copy(p.lamps > 0 ? col('#ffe2ae') : col('#b9b9b4'));
  lampPools.visible = p.lamps > 0; lampPoolMat.opacity = 0.5 * p.lamps;
  if (lampGlow) { lampGlow.visible = p.lamps > 0; lampGlow.material.opacity = 0.75 * p.lamps; } flareLook(PN.skyName);
  boardMats.forEach(m => { const v = p.lamps > 0 ? 1 : 0.92; m.color.setRGB(v, v, v); });
  const su = seaMat.uniforms, sea = SEA[PN.skyName] || SEA.afternoon;
  su.uSun.value.copy(PN.sunTrue); su.uSunCol.value.copy(col(p.sunCol)); su.uDeep.value.copy(col(sea[0])); su.uGlit.value = sea[1]; su.uHor.value.copy(PN.skyLook.hor); su.uZen.value.copy(PN.skyLook.zen);
  wetU.value = p.lamps >= 1 ? 0.6 : p.lamps > 0 ? 0.63 : 0.69;
});

PN.city = {
  groundY, deckGuard, DECKS, HW, N, BLOCK, STREET, PITCH, W, HALF, RI, LANE, PARK, X_SEA, sLine, boxes, query, addBox, BURGER, HOME, inBlock, maidans, cps, spawn, signalState,
  update(dt, clock) {
    updateSignals(clock);
    seaMat.uniforms.uTime.value = clock;
    if (wheel) { wheel.rotation.z = clock * 0.05; for (const c of wheel.cabins) c.rotation.z = -wheel.rotation.z; }
    beacon.visible = (clock % 1.6) < 0.8;
  }
};
})(window.PN);
