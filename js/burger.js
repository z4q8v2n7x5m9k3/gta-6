/* Burger Bazaar: a burger shop you can walk into, built in the room that js/city.js cuts into one building's ground floor.
   Outside: cream sign band with the red stripe and the logo, yellow awning, black framed glass front, the cup box by the door.
   Inside: terrazzo floor, banquettes down both walls, round tables and stools, the ribbed counter, menu screens, the poster wall,
   the mural, hanging lamps, and a kitchen behind the counter where the cook works the griddle.
   The pictures (assets/burger/) are cut from the reference photos by tools outside the game.

   Everything is laid out in the shop's own frame and the whole group is turned to face the street:
   x = to your right as you look in from the street, y = up from the pavement, z = towards the street (0 at the shop front, negative inside).
   The room lights itself (unlit materials with the shading painted in), so it looks the same at noon and at midnight; one warm
   lamp lights the people in it. */
(function (PN) {
'use strict';
const T = THREE, C = PN.city, B = C && C.BURGER; if (!B || B.y1 === undefined) return;
const col = PN.col, M = PN.M, HALF = B.half, W = 2.8, H = 3.5, ZF = -0.25, ZC = -6.6, ZK = -7.3, ZB = -B.deep;
const root = new T.Group(); root.position.set(B.x1, 0.25, B.zc); root.rotation.y = Math.PI / 2; PN.scene.add(root);
const room = new T.Group(); root.add(room);                             /* everything inside: hidden when you are far away */

/* ---------- geometry helpers ---------- */
const _v = new T.Vector3(), _nm = new T.Matrix3();
const shade = (nx, ny, nz) => 0.82 + 0.14 * ny + 0.05 * nz + 0.02 * Math.abs(nx);     /* painted-in light: tops bright, undersides dim */
class Bake {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  add(geo, m, c, flat) {
    const g = geo.index ? geo.toNonIndexed() : geo, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv; _nm.getNormalMatrix(m);
    for (let i = 0; i < pa.count; i++) {
      _v.fromBufferAttribute(pa, i).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(na, i).applyMatrix3(_nm).normalize(); this.n.push(_v.x, _v.y, _v.z);
      const k = flat ? 1 : shade(_v.x, _v.y, _v.z); this.c.push(c.r * k, c.g * k, c.b * k);
      if (ua) this.u.push(ua.getX(i), ua.getY(i)); else this.u.push(0, 0);
    }
    return this;
  }
  mesh(mat, parent, shadow) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    const me = new T.Mesh(g, mat); me.castShadow = me.receiveShadow = !!shadow; (parent || room).add(me); return me;
  }
}
const UNIT = new T.BoxGeometry(1, 1, 1), DISC = new T.CircleGeometry(1, 20);
const box = (bk, x0, x1, y0, y1, z0, z1, c, flat) => bk.add(UNIT, M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, x1 - x0, y1 - y0, z1 - z0), c, flat);
const cyl = (bk, x, y0, y1, z, r, c, flat, r2, seg) => bk.add(new T.CylinderGeometry(r2 === undefined ? r : r2, r, y1 - y0, seg || 18), M(x, (y0 + y1) / 2, z), c, flat);
const rollZ = (bk, x, y, z0, z1, r, c) => bk.add(new T.CylinderGeometry(r, r, z1 - z0, 14), M(x, y, (z0 + z1) / 2, Math.PI / 2), c);   /* a bolster lying along the wall */
const disc = (bk, x, y, z, r, c, up) => bk.add(DISC, M(x, y, z, up ? -Math.PI / 2 : Math.PI / 2, 0, 0, r), c, true);

const aniso = Math.min(8, (PN.renderer && PN.renderer.capabilities.getMaxAnisotropy()) || 4), loader = new T.TextureLoader();
const tex = f => { const t = loader.load('assets/burger/' + f); t.encoding = T.sRGBEncoding; t.anisotropy = aniso; return t; };
function canvasTex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso; return t;
}
/* a picture on a wall. k: how bright (1 = glows like a screen; a wall picture takes the shade of its wall) */
function pic(file, w, h, x, y, z, ry, k, parent) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: typeof file === 'string' ? tex(file) : file, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  m.material.color.setScalar(k === undefined ? 1 : k); m.position.set(x, y, z); m.rotation.y = ry || 0; (parent || room).add(m); return m;
}

/* ---------- colours ---------- */
const CREAM = col('#ecd3ae'), CEIL = col('#f6e6c8'), GLOW = col('#ffdf9c'), RED = col('#9a1c1a'), RED2 = col('#b7261f'), SEAT = col('#efdfc2'),
  MARBLE = col('#f1e8da'), BLACK = col('#131313'), STEEL = col('#a9aeb2'), STEEL2 = col('#7d8388'), WOOD = col('#b98b52'), WHITE = col('#fff8e6'),
  PIER = col('#d6ccb4'), YELLOW = col('#e9b52c'), FASCIA = col('#cfc7b0');
const SIDE = shade(1, 0, 0);

/* ================= outside: lit by the sun like the rest of the street ================= */
const ext = new Bake();
box(ext, -HALF, -2.75, 0, 2.95, ZF, 0.02, PIER, true); box(ext, 2.18, HALF, 0, 2.95, ZF, 0.02, PIER, true);            /* piers */
box(ext, -HALF, HALF, 2.75, 3.75, ZF, 0, PIER, true);                                                                    /* wall above the glass */
box(ext, -2.75, 0.62, 0, 0.5, -0.22, 0.03, BLACK, true);                                                                 /* plinth under the window */
box(ext, -2.75, -2.68, 0.5, 2.75, -0.16, -0.04, BLACK, true); box(ext, 0.55, 0.70, 0, 2.75, -0.18, -0.02, BLACK, true);  /* window frame, door post */
box(ext, 2.10, 2.18, 0, 2.75, -0.18, -0.02, BLACK, true);
box(ext, -2.75, 2.18, 2.68, 2.75, -0.16, -0.04, BLACK, true); box(ext, -2.75, 0.55, 0.5, 0.57, -0.16, -0.04, BLACK, true);
box(ext, 0.70, 2.10, 2.30, 2.37, -0.16, -0.04, BLACK, true);                                                             /* bar over the door */
box(ext, -1.0, -0.985, 0.57, 2.68, -0.11, -0.09, BLACK, true);                                                           /* the joint between the two panes */
box(ext, 0.70, 2.10, 0, 0.015, ZF, 0.03, BLACK, true);                                                                   /* threshold */
/* the door stands open, swung in against the wall */
box(ext, 2.03, 2.09, 0.02, 0.14, -1.50, -0.14, BLACK, true); box(ext, 2.03, 2.09, 2.18, 2.27, -1.50, -0.14, BLACK, true);
box(ext, 2.03, 2.09, 0.02, 2.27, -0.21, -0.14, BLACK, true); box(ext, 2.03, 2.09, 0.02, 2.27, -1.50, -1.43, BLACK, true);
box(ext, 1.93, 1.96, 0.80, 1.70, -1.33, -1.30, BLACK, true); box(ext, 1.96, 2.03, 0.86, 0.89, -1.33, -1.30, BLACK, true); box(ext, 1.96, 2.03, 1.61, 1.64, -1.33, -1.30, BLACK, true);
/* awning: a sloped sheet, its hanging edge, the white bar */
ext.add(UNIT, M(0, 2.92, 0.62, 0.24, 0, 0, 6.5, 0.035, 1.26), YELLOW, true);
box(ext, -3.25, 3.25, 2.5, 2.78, 1.215, 1.235, YELLOW, true);
ext.add(new T.CylinderGeometry(0.028, 0.028, 6.56, 8), M(0, 2.78, 1.23, 0, 0, Math.PI / 2), col('#e8e8e4'), true);
/* the sign band's backing, and the cup box on its shelf */
box(ext, -3.2, 3.2, 3.08, 4.9, 0, 0.1, FASCIA, true);
box(ext, 2.37, 2.83, 1.25, 2.18, 0.02, 0.32, col('#dfe4e6'), true); box(ext, 2.33, 2.87, 1.19, 1.25, 0.02, 0.36, BLACK, true);
box(ext, 2.42, 2.45, 0.93, 1.19, 0.02, 0.05, BLACK, true); box(ext, 2.75, 2.78, 0.93, 1.19, 0.02, 0.05, BLACK, true);
const extMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.35, side: T.DoubleSide });
ext.mesh(extMat, root, true);
/* the sign: lit from inside, so it holds its colour after dark */
const signT = tex('fascia.jpg'), signMat = new T.MeshStandardMaterial({ map: signT, emissiveMap: signT, emissive: new T.Color(0xffffff), emissiveIntensity: 0.2, roughness: 0.7, envMapIntensity: 0.25 });
const sign = new T.Mesh(new T.PlaneGeometry(6.4, 1.8), signMat); sign.position.set(0, 3.99, 0.106); sign.receiveShadow = true; root.add(sign);
const cupT = tex('chaos.jpg'), cupMat = new T.MeshStandardMaterial({ map: cupT, emissiveMap: cupT, emissive: new T.Color(0xffffff), emissiveIntensity: 0.15, roughness: 0.25, envMapIntensity: 0.9 });
const cups = new T.Mesh(new T.PlaneGeometry(0.46, 0.93), cupMat); cups.position.set(2.6, 1.715, 0.325); root.add(cups);
PN.onSky(p => { signMat.emissiveIntensity = 0.2 + 0.75 * p.emissive; cupMat.emissiveIntensity = 0.12 + 0.5 * p.emissive; });
/* glass: the window, the strip over the door, the open door's pane */
const glassMat = new T.MeshStandardMaterial({ color: col('#bfd4d6'), transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0.2, envMapIntensity: 1.5, depthWrite: false, side: T.DoubleSide });
const pane = (w, h, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), glassMat); m.position.set(x, y, z); m.rotation.y = ry || 0; m.renderOrder = 3; root.add(m); };
pane(3.23, 2.11, -1.065, 1.625, -0.1); pane(1.4, 0.31, 1.4, 2.525, -0.1); pane(1.22, 2.04, 2.06, 1.16, -0.82, Math.PI / 2);

/* ================= inside ================= */
const int = new Bake();
/* shell: side walls, the inside of the front wall, the wall behind the counter with its two serving windows */
box(int, -HALF, -W, 0, H, ZB, ZF, CREAM); box(int, W, HALF, 0, H, ZB, ZF, CREAM);
box(int, -HALF, -2.68, 0, 2.75, ZF - 0.012, ZF, CREAM); box(int, 2.18, HALF, 0, 2.75, ZF - 0.012, ZF, CREAM); box(int, -HALF, HALF, 2.75, H, ZF - 0.012, ZF, CREAM);
box(int, -2.75, 0.62, 0, 0.5, ZF - 0.012, ZF, RED);
const WL = [-2.62, -0.86], WR = [-0.62, 1.14], SILL = 1.09, WTOP = 2.0;          /* the two windows: left and right edges, bottom, top */
box(int, -W, WL[0], SILL, WTOP, ZK - 0.12, ZK, CREAM); box(int, WL[1], WR[0], SILL, WTOP, ZK - 0.12, ZK, CREAM);
box(int, WR[1], W, 0, WTOP, ZK - 0.12, ZK, CREAM); box(int, -W, W, WTOP, H, ZK - 0.12, ZK, CREAM); box(int, -W, WR[1], 0, SILL, ZK - 0.12, ZK, CREAM);
for (const w of [WL, WR]) {                                             /* red window frames with a warm edge */
  box(int, w[0] - 0.05, w[1] + 0.05, WTOP, WTOP + 0.05, ZK - 0.13, ZK + 0.02, RED2); box(int, w[0] - 0.05, w[0], SILL, WTOP, ZK - 0.13, ZK + 0.02, RED2); box(int, w[1], w[1] + 0.05, SILL, WTOP, ZK - 0.13, ZK + 0.02, RED2);
  box(int, w[0], w[1], WTOP - 0.025, WTOP, ZK - 0.1, ZK - 0.02, GLOW, true);
}
/* ceiling: a raised tray down the middle, lit round its edge, with the neon scribble hanging in it */
const TX = 1.3, TZ0 = -5.6, TZ1 = -1.2;
box(int, -HALF, -TX, H, H + 0.05, ZK, ZF, CEIL, true); box(int, TX, HALF, H, H + 0.05, ZK, ZF, CEIL, true);
box(int, -TX, TX, H, H + 0.05, TZ1, ZF, CEIL, true); box(int, -TX, TX, H, H + 0.05, ZK, TZ0, CEIL, true);
box(int, -TX - 0.2, TX + 0.2, H + 0.2, H + 0.24, TZ0 - 0.2, TZ1 + 0.2, col('#fff1d2'), true);
box(int, -TX - 0.2, -TX - 0.16, H, H + 0.2, TZ0 - 0.2, TZ1 + 0.2, GLOW, true); box(int, TX + 0.16, TX + 0.2, H, H + 0.2, TZ0 - 0.2, TZ1 + 0.2, GLOW, true);
box(int, -TX - 0.2, TX + 0.2, H, H + 0.2, TZ0 - 0.2, TZ0 - 0.16, GLOW, true); box(int, -TX - 0.2, TX + 0.2, H, H + 0.2, TZ1 + 0.16, TZ1 + 0.2, GLOW, true);
(function () {
  const pts = []; for (let i = 0; i < 90; i++) { const t = i / 90 * Math.PI * 2; pts.push(new T.Vector3(0.78 * Math.sin(2 * t) + 0.3 * Math.sin(5 * t + 0.6), H + 0.02 + 0.03 * Math.sin(3 * t), -3.4 + 1.75 * Math.cos(t) + 0.22 * Math.cos(4 * t))); }
  int.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 220, 0.028, 6, true), M(0, 0, 0), col('#ffb52a'), true);
})();
for (const x of [-2.1, 2.1]) for (const z of [-1.0, -2.8, -4.6, -6.4]) { disc(int, x, H - 0.004, z, 0.085, col('#fffbe6')); cyl(int, x, H - 0.012, H, z, 0.11, col('#d9cdb6'), true); }
/* banquettes: cream seat, red and cream bolsters, a red ledge with a strip of light on it */
function banquette(s, z0, z1) {
  const xw = s * W, xi = s * (W - 0.62), a = Math.min(xw, xi), b = Math.max(xw, xi);
  box(int, Math.min(xw, s * (W - 0.56)), Math.max(xw, s * (W - 0.56)), 0, 0.2, z0, z1, RED); box(int, a, b, 0.2, 0.46, z0, z1, SEAT);
  rollZ(int, s * (W - 0.15), 0.62, z0, z1, 0.15, RED2); rollZ(int, s * (W - 0.13), 0.89, z0, z1, 0.15, SEAT);
  box(int, Math.min(xw, s * (W - 0.2)), Math.max(xw, s * (W - 0.2)), 1.04, 1.1, z0, z1, RED); box(int, Math.min(xw, s * (W - 0.03)), Math.max(xw, s * (W - 0.03)), 1.1, 1.125, z0, z1, GLOW, true);
  for (const z of [z0, z1]) box(int, Math.min(xw, s * (W - 0.66)), Math.max(xw, s * (W - 0.66)), 0, 0.62, Math.min(z, z + (z === z0 ? -0.06 : 0.06)), Math.max(z, z + (z === z0 ? -0.06 : 0.06)), RED);
}
const BL = [-6.1, -0.55], BR = [-5.3, -1.9]; banquette(-1, BL[0], BL[1]); banquette(1, BR[0], BR[1]);
/* tables and stools */
const TABLES = [[-1.72, -1.3], [-1.72, -3.0], [-1.72, -4.7], [1.72, -2.7], [1.72, -4.4]], STOOLS = TABLES.map(t => [t[0] > 0 ? 1.02 : -1.02, t[1] + 0.05]);
for (const t of TABLES) {
  cyl(int, t[0], 0.012, 0.035, t[1], 0.23, RED); cyl(int, t[0], 0.035, 0.72, t[1], 0.034, RED2); cyl(int, t[0], 0.72, 0.765, t[1], 0.37, MARBLE, false, 0.37, 28);
  box(int, t[0] - 0.05, t[0] + 0.03, 0.765, 0.86, t[1] - 0.16, t[1] - 0.09, STEEL); cyl(int, t[0] + 0.07, 0.765, 0.87, t[1] - 0.13, 0.022, col('#c22a1c'), false, 0.016, 8); cyl(int, t[0] + 0.12, 0.765, 0.86, t[1] - 0.1, 0.022, col('#e2a81e'), false, 0.016, 8);
}
for (const s of STOOLS) { cyl(int, s[0], 0.012, 0.37, s[1], 0.185, RED); cyl(int, s[0], 0.37, 0.4, s[1], 0.2, RED2); cyl(int, s[0], 0.4, 0.47, s[1], 0.2, SEAT, false, 0.185); }
/* counter: a stone top over the ribbed front, a red band round it, light under the lip */
const CX1 = 1.3;
box(int, -W, CX1, 1.04, SILL, ZK, ZC + 0.08, MARBLE); box(int, -W, CX1 - 0.05, 0, 1.04, ZK, ZC, col('#f0d9ae'));
box(int, -W, CX1 - 0.04, 0.36, 0.5, ZC, ZC + 0.012, RED2); box(int, CX1 - 0.05, CX1 - 0.038, 0.36, 0.5, ZK, ZC + 0.012, RED2); box(int, -W, CX1 - 0.05, 0, 0.09, ZC, ZC + 0.012, RED);
box(int, -W, CX1 - 0.05, 1.01, 1.04, ZC, ZC + 0.02, GLOW, true);
/* the till on the counter, in the right window */
box(int, -0.34, 0.1, 1.3, 1.58, ZK - 0.02, ZK + 0.02, BLACK); box(int, -0.16, -0.08, SILL, 1.3, ZK - 0.03, ZK + 0.01, BLACK); box(int, -0.27, 0.03, SILL, 1.105, ZK - 0.1, ZK + 0.08, BLACK);
box(int, -0.56, -0.42, SILL, 1.24, ZK - 0.04, ZK + 0.1, col('#2a2a2c'));
/* hanging lamps: red dome, bright underneath */
const LAMPS = [[-1.72, -2.15], [-1.72, -3.85], [1.72, -2.7], [1.72, -4.4]];
for (const l of LAMPS) {
  int.add(new T.SphereGeometry(0.31, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(l[0], 2.2, l[1], 0, 0, 0, 1, 0.62, 1), RED2);
  disc(int, l[0], 2.215, l[1], 0.3, col('#fff2c8')); cyl(int, l[0], 2.38, 2.46, l[1], 0.05, RED, false, 0.03, 10);
  cyl(int, l[0], 2.46, H, l[1], 0.007, col('#5a1010'), true, 0.007, 5); cyl(int, l[0], H - 0.03, H, l[1], 0.07, RED, false, 0.07, 12);
}
/* the two light boxes sticking out from the walls by the window */
for (const s of [-1, 1]) box(int, Math.min(s * W, s * (W - 0.3)), Math.max(s * W, s * (W - 0.3)), 2.28, 3.12, -1.07, -0.93, WOOD);
/* kitchen: steel back wall and bench, shelves of bowls, the griddle the cook stands at, an extractor hood */
box(int, -W, W, 0, H, ZB, ZB + 0.08, STEEL, true); box(int, -HALF, HALF, H, H + 0.05, ZB, ZK - 0.12, col('#d9d9d4'), true);
box(int, -2.7, 1.2, 0, 0.92, ZB + 0.08, ZB + 0.62, STEEL2); box(int, -2.72, 1.22, 0.92, 0.95, ZB + 0.06, ZB + 0.66, STEEL);
for (const y of [1.5, 1.92]) { box(int, -2.5, 1.0, y, y + 0.03, ZB + 0.08, ZB + 0.36, STEEL); for (let k = 0; k < 7; k++) cyl(int, -2.3 + k * 0.5, y + 0.03, y + (k % 3 ? 0.13 : 0.2), ZB + 0.22, 0.07, WHITE, false, k % 3 ? 0.11 : 0.09, 12); }
cyl(int, 0.6, 0.95, 1.2, ZB + 0.34, 0.15, STEEL, false, 0.15, 14); cyl(int, -0.2, 0.95, 1.12, ZB + 0.36, 0.12, STEEL2, false, 0.12, 14);
const GX = [-1.9, -0.72], GZ = [-8.22, -7.46];                          /* the griddle, just behind the left window */
box(int, GX[0], GX[1], 0, 0.97, GZ[0], GZ[1], STEEL2); box(int, GX[0] + 0.04, GX[1] - 0.04, 0.97, 1.0, GZ[0] + 0.04, GZ[1] - 0.04, col('#26262a'));
for (const q of [[-1.55, -7.72], [-1.32, -7.68], [-1.1, -7.75], [-1.42, -7.95]]) cyl(int, q[0], 1.0, 1.028, q[1], 0.058, col('#4b2a18'), false, 0.058, 10);
for (const q of [[-0.92, -7.98], [-0.9, -7.66]]) { cyl(int, q[0], 1.0, 1.03, q[1], 0.062, col('#d39a4c'), false, 0.062, 10); cyl(int, q[0], 1.03, 1.065, q[1], 0.06, col('#c98a3a'), false, 0.04, 10); }
box(int, GX[0] - 0.05, GX[1] + 0.05, 2.35, 2.75, GZ[0] - 0.1, GZ[1], STEEL2); box(int, -0.5, 1.1, 0, 0.9, -8.05, ZK - 0.14, STEEL2);
int.mesh(new T.MeshBasicMaterial({ vertexColors: true }));

/* floor: terrazzo */
(function () {
  let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e9dfce'; g.fillRect(0, 0, w, h);
    const tones = ['#cdbca2', '#f6f0e6', '#b9ab98', '#d8c3a6', '#a8553f', '#8f877c'];
    for (let i = 0; i < 520; i++) { g.fillStyle = tones[Math.floor(r() * (r() < 0.12 ? 6 : 4))]; const x = r() * w, y = r() * h, a = 1.5 + r() * 4.5; g.beginPath(); g.moveTo(x + a * Math.cos(0), y); for (let k = 1; k < 5; k++) { const q = k / 5 * 6.283 + r() * 0.8, d = a * (0.55 + r() * 0.6); g.lineTo(x + d * Math.cos(q), y + d * Math.sin(q)); } g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(120,104,84,.55)'; g.lineWidth = 1.5; g.strokeRect(0.5, 0.5, w - 1, h - 1);
  }, HALF * 2 / 1.5, B.deep / 1.5);
  const m = new T.Mesh(new T.PlaneGeometry(HALF * 2, B.deep), new T.MeshBasicMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.material.color.setScalar(0.94); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.012, -B.deep / 2); room.add(m);
})();
/* ribs: the counter front and the frosted halves of the serving windows */
const ribs = (n, a, b) => canvasTex(32, 4, (g, w, h) => { for (let x = 0; x < w; x++) { const k = Math.sin((x + 0.5) / w * Math.PI), v = c => Math.round(a[c] + (b[c] - a[c]) * k); g.fillStyle = 'rgb(' + v(0) + ',' + v(1) + ',' + v(2) + ')'; g.fillRect(x, 0, 1, h); } }, n, 1);
pic(ribs(88, [196, 164, 120], [252, 228, 186]), W + CX1 - 0.05, 0.51, (CX1 - 0.05 - W) / 2, 0.755, ZC + 0.004);
pic(ribs(88, [196, 164, 120], [252, 228, 186]), W + CX1 - 0.05, 0.27, (CX1 - 0.05 - W) / 2, 0.225, ZC + 0.004);
pic(ribs(22, [150, 168, 170], [222, 232, 230]), 0.86, WTOP - SILL - 0.04, WL[0] + 0.45, (SILL + WTOP) / 2, ZK - 0.05);
pic(ribs(22, [150, 168, 170], [222, 232, 230]), 0.86, WTOP - SILL - 0.04, WR[1] - 0.45, (SILL + WTOP) / 2, ZK - 0.05);
/* the pictures */
pic('counter_logo.jpg', 1.72, 0.85, -0.85, 0.58, ZC + 0.016, 0, 1);
pic('menu.jpg', 2.6, 1.083, -0.1, 2.9, ZK + 0.012, 0, 1);
pic('sign_take.jpg', 0.95, 0.25, (WL[0] + WL[1]) / 2, 2.2, ZK + 0.012, 0, 1); pic('sign_bill.jpg', 0.69, 0.25, (WR[0] + WR[1]) / 2, 2.2, ZK + 0.012, 0, 1);
pic('door.jpg', 1.06, 2.28, 2.0, 1.14, ZK + 0.012, 0, 0.95);
const LW = -W + 0.006, LR = Math.PI / 2;                                /* the poster wall, on your left as you come in */
pic('poster_cheese.jpg', 0.55, 0.95, LW, 2.5, -1.95, LR, SIDE); pic('poster_bun.jpg', 0.55, 0.73, LW, 1.57, -1.95, LR, SIDE);
pic('poster_lovers.jpg', 0.95, 1.44, LW, 2.0, -2.95, LR, SIDE); pic('poster_fradel.jpg', 0.62, 0.95, LW, 2.26, -3.98, LR, SIDE);
pic('poster_mini.jpg', 0.34, 0.34, LW, 1.5, -3.98, LR, SIDE); pic('poster_sun.jpg', 0.52, 0.9, LW, 1.97, -4.8, LR, SIDE);
pic('mural.jpg', 3.9, 2.4, W - 0.006, 2.3, -3.6, -Math.PI / 2, SIDE);   /* the mural, on your right */
const lb = tex('lightbox.jpg'); for (const s of [-1, 1]) { pic(lb, 0.2, 0.78, s * (W - 0.15), 2.7, -0.925, 0, 1); pic(lb, 0.2, 0.78, s * (W - 0.15), 2.7, -1.075, Math.PI, 1); }

/* one warm lamp for the people in the room (the room itself needs no light) */
root.updateMatrixWorld(true);
const lamp = new T.PointLight(col('#ffd7a3'), 1.25, 13, 1.6), lampAt = root.localToWorld(new T.Vector3(0, 2.7, -3.6)); lamp.position.copy(lampAt); PN.scene.add(lamp);
PN.roomLamp = { light: lamp, spots: [lampAt] };                        /* one lamp for every room: it sits in whichever room is nearest to you */
PN.build = { Bake, box, cyl, rollZ, disc, shade, canvasTex, UNIT, DISC };

/* ================= what you can and cannot walk through ================= */
const solid = (xa, xb, za, zb, top, kind) => C.addBox(B.x1 + za, B.x1 + zb, B.zc - xb, B.zc - xa, 0, top, kind || 'bld');
solid(-HALF, 0.70, ZF, 0.03, B.top); solid(2.10, HALF, ZF, 0.03, B.top);                        /* the front wall either side of the doorway */
solid(-HALF, CX1, ZB, ZC + 0.08, B.top); solid(CX1, HALF, ZB, ZK, B.top);                        /* counter and kitchen */
/* furniture stops you but not the camera ('furn'): tall enough that you walk round it, not up onto it */
solid(-W, -W + 0.66, BL[0], BL[1], 2.7, 'furn'); solid(W - 0.66, W, BR[0], BR[1], 2.7, 'furn'); solid(1.98, 2.14, -1.52, ZF, 2.7, 'furn');
for (const t of TABLES) solid(t[0] - 0.33, t[0] + 0.33, t[1] - 0.33, t[1] + 0.33, 2.7, 'furn');
for (const s of STOOLS) solid(s[0] - 0.17, s[0] + 0.17, s[1] - 0.17, s[1] + 0.17, 2.7, 'furn');

/* ================= the cook ================= */
const cookAt = new T.Vector3(-1.3, 0.012, GZ[0] - 0.33); root.updateMatrixWorld(true); root.localToWorld(cookAt);
const cook = { ch: null, st: { pos: cookAt, vel: new T.Vector3(), yaw: Math.PI / 2, speed: 0, vy: 0, grounded: true, rope: null, dive: false, accel: 0, turn: 0, hand: 0, ev: {}, onStep: null, work: true } };
const tool = new T.Group(), toolB = new Bake();                         /* the spatula in his hand */
box(toolB, -0.011, 0.011, -0.008, 0.008, -0.04, 0.2, col('#1c1c1e'), true); box(toolB, -0.045, 0.045, -0.003, 0.003, 0.2, 0.32, STEEL, true);
toolB.mesh(new T.MeshBasicMaterial({ vertexColors: true }), tool); tool.rotation.order = 'YXZ'; tool.rotation.set(0.55, Math.PI / 2, 0); tool.visible = false; PN.scene.add(tool);

const here = new T.Vector3(B.x1 - 3.5, 1.5, B.zc);
PN.burger = {
  name: 'Burger Bazaar', x: B.x1 + 1.2, z: B.zc - 1.4,                  /* the doorway, for the map */
  /* the cook is a copy of the character model in work clothes, handed over once that model has loaded */
  setCook(ch) { cook.ch = ch; if (ch.dress) ch.dress(col('#b3251e'), col('#141417')); ch.setVisible(false); },
  inside(x, y, z) { const lz = x - B.x1, lx = B.zc - z; return lz < -0.1 && lz > ZB && Math.abs(lx) < HALF && y < B.top + 0.2; },
  update(dt) {
    const d2 = PN.camera.position.distanceToSquared(here); room.visible = d2 < 170 * 170;
    const near = d2 < 45 * 45;
    if (cook.ch) {
      cook.ch.setVisible(near);
      if (near) { cook.ch.update(dt, cook.st); cook.ch.hand(-1, tool.position); tool.rotation.x = 0.55 + 0.25 * Math.sin(cook.ch.time * 2.6); }
      tool.visible = near;
    }
  }
};
})(window.PN);
