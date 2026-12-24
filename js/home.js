/* Home: your house, on the plot that js/city.js clears on one of the parks.
   Outside: a white flat-roofed ground floor with a dark upper storey that overhangs the front, an open three-bay garage,
   a paved drive and path, a low front wall with gate posts, high walls round the garden, and a pool at the back.
   Inside (ground floor): a living room with a kitchen, and a bedroom. Sleep in the bed and it is morning when you get up.
   The upper storey is a shell: there are no stairs.

   Everything is laid out in the plot's own frame and the whole group is turned to face the street:
   x = to your right as you look in from the street, y = up from the pavement, z = towards the street (0 at the kerb edge of the
   plot, negative going in). Rooms light themselves (unlit materials with the shading painted in), like the burger shop. */
(function (PN) {
'use strict';
const T = THREE, C = PN.city, HM = C && C.HOME, K = PN.build; if (!HM || !HM.on || !K) return;
const { Bake, box, cyl, disc, canvasTex, UNIT } = K, col = PN.col, M = PN.M;
const root = new T.Group(); root.position.set(HM.fx, 0.25, HM.cz); root.rotation.y = -Math.PI / 2; PN.scene.add(root); root.updateMatrixWorld(true);
const room = new T.Group(); root.add(room);                             /* the insides: hidden when you are far away */
const world = (x, y, z) => root.localToWorld(new T.Vector3(x, y, z));

/* ---------- the plan (metres) ---------- */
const HX0 = -15, HX1 = 3.5, GX1 = 14, ZF = -12, ZB = -23, ZG = -20.5, TH = 0.3, H1 = 3.3, CE = 3.0;   /* house, garage, front, back, garage back, wall thickness, storey height, ceiling */
const PX0 = -8.8, PX1 = -8.5;                                                                          /* the wall between living room and bedroom */
const DOOR = [-5.75, -4.25, 0, 2.3], WIN_L = [-3.2, 2.6, 0.15, 2.7], WIN_B = [-13.4, -10.2, 0.9, 2.5]; /* front door, living room window, bedroom window: x0, x1, y0, y1 */
const GDOOR = [-14.4, -13.0, 0, 2.2], PDOOR = [-16.4, -14.9, 0, 2.2];                                  /* door to the garage, door to the bedroom: z0, z1, y0, y1 */
const UX0 = -11, UX1 = 9.5, UZ0 = -23, UZ1 = -10.8, UY1 = 6.5;                                         /* upper storey */
const WX = 27.3, WZ = -57.3, FZ = -3;                                                                  /* garden walls, front wall line */

/* ---------- colours ---------- */
const RENDER = col('#ecebe6'), CHAR = col('#2b2d31'), CAP = col('#3a3b3f'), TIMBER = col('#8f5f3a'), TIMBER2 = col('#b98b5e'), STONE = col('#c9c4b8'), PAVER = col('#a9a59c'), DROP = col('#8d8a83'),
  HEDGE = col('#2f6b3a'), HEDGE2 = col('#3d7d45'), WALL = col('#f2ede4'), CEIL = col('#fbf8f2'), SKIRT = col('#3a3632'), FEAT = col('#33373d'), SAGE = col('#56635b'), SOFA = col('#4a4f57'), SOFA2 = col('#5c626c'),
  GOLD = col('#e0a83a'), LINEN = col('#ded8cb'), WHITE = col('#f7f5f0'), NAVY = col('#39424e'), TAN = col('#b9a58c'), STEEL = col('#b5b9bd'), BLACK = col('#121214'), GLOW = col('#ffe2ad'), RUG = col('#c9c2b4'),
  GFLOOR = col('#85878c'), GWALL = col('#dcdad5'), TOOLRED = col('#b3251e'), LEAF = col('#3f8a4c'), LEAF2 = col('#2f6f3c'), POT = col('#d8d3c8'), COPING = col('#e9e6df');

/* a wall along x with openings cut in it. ops: [x0, x1, y0, y1], left to right */
function wallX(bk, a, b, y0, y1, z0, z1, c, flat, ops) {
  let x = a;
  for (const o of ops || []) { if (o[0] > x) box(bk, x, o[0], y0, y1, z0, z1, c, flat); if (o[2] > y0) box(bk, o[0], o[1], y0, o[2], z0, z1, c, flat); if (o[3] < y1) box(bk, o[0], o[1], o[3], y1, z0, z1, c, flat); x = o[1]; }
  if (b > x) box(bk, x, b, y0, y1, z0, z1, c, flat);
}
/* the same for a wall along z. ops: [z0, z1, y0, y1], back to front */
function wallZ(bk, x0, x1, y0, y1, a, b, c, flat, ops) {
  let z = a;
  for (const o of ops || []) { if (o[0] > z) box(bk, x0, x1, y0, y1, z, o[0], c, flat); if (o[2] > y0) box(bk, x0, x1, y0, o[2], o[0], o[1], c, flat); if (o[3] < y1) box(bk, x0, x1, o[3], y1, o[0], o[1], c, flat); z = o[1]; }
  if (b > z) box(bk, x0, x1, y0, y1, z, b, c, flat);
}

/* ================= outside: lit by the sun like the rest of the city ================= */
const ext = new Bake();
/* ground floor: white walls */
box(ext, HX0, GX1, 0, 3.05, ZB, ZB + TH, RENDER, true);                                                 /* back */
box(ext, HX1, GX1, 0, 3.05, ZB + TH, ZG, RENDER, true);                                                 /* the store room behind the garage */
box(ext, HX0, HX0 + TH, 0, 3.05, ZB + TH, ZF, RENDER, true);                                            /* left */
box(ext, GX1 - TH, GX1, 0, 3.05, ZG, ZF, RENDER, true);                                                 /* garage, right */
wallZ(ext, HX1 - TH, HX1, 0, 3.05, ZB + TH, ZF, RENDER, true, [GDOOR]);                                 /* between house and garage */
wallX(ext, HX0 + TH, HX1 - TH, 0, 3.05, ZF - TH, ZF, RENDER, true, [WIN_B, DOOR, WIN_L]);               /* front */
/* the flat roof over the ground floor and garage: a dark slab that sticks out past the walls */
box(ext, HX0 - 0.25, GX1 + 0.25, 3.05, H1, ZB - 0.25, ZF + 0.9, CHAR, true);
/* window and door frames */
const frame = (o, z) => { box(ext, o[0], o[0] + 0.06, o[2], o[3], z - 0.1, z + 0.02, BLACK, true); box(ext, o[1] - 0.06, o[1], o[2], o[3], z - 0.1, z + 0.02, BLACK, true); box(ext, o[0], o[1], o[3] - 0.06, o[3], z - 0.1, z + 0.02, BLACK, true); if (o[2] > 0.05) box(ext, o[0], o[1], o[2], o[2] + 0.06, z - 0.1, z + 0.02, BLACK, true); };
frame(WIN_B, ZF - 0.1); frame(DOOR, ZF - 0.1); frame(WIN_L, ZF - 0.1);
box(ext, -0.33, -0.27, WIN_L[2], WIN_L[3], ZF - 0.19, ZF - 0.11, BLACK, true); box(ext, -11.83, -11.77, WIN_B[2], WIN_B[3], ZF - 0.19, ZF - 0.11, BLACK, true);   /* the joints between panes */
/* the front door stands open, swung in against the wall */
box(ext, DOOR[1] - 0.12, DOOR[1] - 0.06, 0.02, 2.24, ZF - 1.72, ZF - 0.3, TIMBER, true); box(ext, DOOR[1] - 0.2, DOOR[1] - 0.12, 0.95, 1.25, ZF - 1.62, ZF - 1.58, STEEL, true);
box(ext, DOOR[0], DOOR[1], 0, 0.02, ZF - TH, ZF + 0.5, CHAR, true);                                     /* threshold and step */
/* upper storey: a dark box that overhangs the front, timber slats over the garage end */
box(ext, UX0, UX1, H1, UY1, UZ0, UZ1, CHAR, true);
box(ext, UX0 - 0.06, UX1 + 0.06, UY1, UY1 + 0.14, UZ0 - 0.06, UZ1 + 0.06, CAP, true);
for (let x = 3.5; x < UX1 - 0.1; x += 0.2) box(ext, x, x + 0.11, H1 + 0.1, UY1 - 0.1, UZ1, UZ1 + 0.05, TIMBER, true);
for (let x = UX0 + 0.1; x < -10.0; x += 0.2) box(ext, x, x + 0.11, H1 + 0.1, UY1 - 0.1, UZ1, UZ1 + 0.05, TIMBER, true);
const UW = [-9.8, 3.0, 4.0, 5.9];                                                                       /* the long upstairs window */
box(ext, UW[0] - 0.08, UW[1] + 0.08, UW[3], UW[3] + 0.08, UZ1, UZ1 + 0.06, BLACK, true); box(ext, UW[0] - 0.08, UW[1] + 0.08, UW[2] - 0.08, UW[2], UZ1, UZ1 + 0.06, BLACK, true);
for (let k = 0; k <= 5; k++) { const x = UW[0] + (UW[1] - UW[0]) * k / 5; box(ext, x - 0.04, x + 0.04, UW[2], UW[3], UZ1, UZ1 + 0.06, BLACK, true); }
/* roof terrace on the left: steel rail (the glass goes in below) */
for (const r of [[HX0, HX0 + 0.04, ZB, ZF], [HX0, UX0, ZF - 0.04, ZF], [HX0, UX0, ZB, ZB + 0.04]]) box(ext, r[0], r[1], H1 + 1.0, H1 + 1.04, r[2], r[3], STEEL, true);
/* lamps by the front door and along the garage (they glow: see the lights mesh below) */
/* drive, path and the pool terrace */
box(ext, HX1, GX1 - TH, -0.05, 0.012, ZF, FZ, PAVER, true); box(ext, HX1 - 0.3, GX1, -0.05, 0.014, FZ, 0, DROP, true);
for (let z = ZF + 1.5; z < FZ; z += 1.5) box(ext, HX1, GX1 - TH, 0.012, 0.016, z - 0.02, z + 0.02, DROP, true);
box(ext, -5.9, -4.1, -0.05, 0.012, ZF, FZ, STONE, true); box(ext, -5.9, -4.1, -0.05, 0.014, FZ, 0, STONE, true);
const POOL = [-10, 0, -40.5, -32.5];
box(ext, -13.5, 3.5, 0.06, 0.1, -43.5, -29.5, STONE, true);
for (const r of [[POOL[0] - 0.3, POOL[1] + 0.3, POOL[2] - 0.3, POOL[2]], [POOL[0] - 0.3, POOL[1] + 0.3, POOL[3], POOL[3] + 0.3], [POOL[0] - 0.3, POOL[0], POOL[2], POOL[3]], [POOL[1], POOL[1] + 0.3, POOL[2], POOL[3]]]) box(ext, r[0], r[1], 0.1, 0.16, r[2], r[3], COPING, true);
for (const z of [-38.6, -35.6]) {                                                                       /* two sun loungers */
  box(ext, 1.2, 1.9, 0.28, 0.34, z, z + 1.35, WHITE, true); ext.add(UNIT, M(1.55, 0.5, z - 0.22, -0.7, 0, 0, 0.7, 0.06, 0.75), WHITE, true);
  box(ext, 1.24, 1.86, 0.34, 0.39, z + 0.04, z + 1.3, GOLD, true); for (const lx of [1.24, 1.82]) for (const lz of [z + 0.1, z + 1.2]) box(ext, lx, lx + 0.04, 0.1, 0.28, lz, lz + 0.04, STEEL, true);
}
/* garden walls: high at the sides and back, low along the street with posts at the gates */
box(ext, -WX, WX, 0, 2.1, WZ, WZ + 0.3, RENDER, true); box(ext, -WX, -WX + 0.3, 0, 2.1, WZ, FZ, RENDER, true); box(ext, WX - 0.3, WX, 0, 2.1, WZ, FZ, RENDER, true);
box(ext, -WX - 0.03, WX + 0.03, 2.1, 2.17, WZ - 0.03, WZ + 0.33, CAP, true); box(ext, -WX - 0.03, -WX + 0.33, 2.1, 2.17, WZ, FZ, CAP, true); box(ext, WX - 0.33, WX + 0.03, 2.1, 2.17, WZ, FZ, CAP, true);
const FRONT = [[-WX, -6.2], [-3.8, 3.2], [GX1, WX]];
for (const f of FRONT) { box(ext, f[0], f[1], 0, 0.9, FZ - 0.3, FZ, RENDER, true); box(ext, f[0], f[1], 0.9, 0.96, FZ - 0.33, FZ + 0.03, CAP, true); box(ext, f[0] + 0.3, f[1] - 0.3, 0.07, 0.8, FZ - 1.0, FZ - 0.4, HEDGE, true); box(ext, f[0] + 0.4, f[1] - 0.4, 0.8, 0.88, FZ - 0.92, FZ - 0.48, HEDGE2, true); }
const POSTS = [-6.45, -3.55, 2.95, GX1 + 0.25];
for (const x of POSTS) { box(ext, x - 0.25, x + 0.25, 0, 1.5, FZ - 0.4, FZ + 0.1, CHAR, true); box(ext, x - 0.3, x + 0.3, 1.5, 1.56, FZ - 0.45, FZ + 0.15, CAP, true); }
/* planting by the house */
for (const p of [[-7.2, ZF + 0.7, 0.42], [-2.6, ZF + 0.8, 0.5], [2.4, ZF + 0.8, 0.44], [-13.9, ZF + 0.8, 0.5], [-9.6, ZF + 0.7, 0.4]]) { ext.add(new T.SphereGeometry(p[2], 10, 8), M(p[0], 0.07 + p[2] * 0.8, p[1], 0, 0, 0, 1, 0.85, 1), HEDGE, true); ext.add(new T.SphereGeometry(p[2] * 0.7, 9, 7), M(p[0] + p[2] * 0.6, 0.07 + p[2] * 0.6, p[1] + 0.1), HEDGE2, true); }
ext.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.35 }), root, true);

/* glass: clear on the ground floor so the rooms show through, dark upstairs and lit from inside after dark */
const glassMat = new T.MeshStandardMaterial({ color: col('#bfd4d6'), transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.2, envMapIntensity: 1.5, depthWrite: false, side: T.DoubleSide });
const upMat = new T.MeshStandardMaterial({ color: col('#0d1319'), roughness: 0.08, metalness: 0.85, envMapIntensity: 1.5, emissive: col('#ffc98a'), emissiveIntensity: 0, side: T.DoubleSide });
const pane = (mat, w, h, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry || 0; if (mat === glassMat) m.renderOrder = 3; root.add(m); return m; };
for (const o of [WIN_L, WIN_B]) pane(glassMat, o[1] - o[0], o[3] - o[2], (o[0] + o[1]) / 2, (o[2] + o[3]) / 2, ZF - 0.15);
pane(glassMat, ZF - ZB, 1.0, HX0 + 0.02, H1 + 0.5, (ZF + ZB) / 2, Math.PI / 2); pane(glassMat, UX0 - HX0, 1.0, (HX0 + UX0) / 2, H1 + 0.5, ZF - 0.02); pane(glassMat, UX0 - HX0, 1.0, (HX0 + UX0) / 2, H1 + 0.5, ZB + 0.02);
pane(upMat, UW[1] - UW[0], UW[3] - UW[2], (UW[0] + UW[1]) / 2, (UW[2] + UW[3]) / 2, UZ1 + 0.012);
pane(upMat, 14, 1.6, -1, 5.0, UZ0 - 0.012, Math.PI); pane(upMat, 3.4, 2.3, UX0 - 0.012, H1 + 1.2, -17.2, -Math.PI / 2); pane(upMat, 5, 1.6, UX1 + 0.012, 5.0, -17, Math.PI / 2);

/* things that glow: door lamps, gate lamps, the pool, the name plate */
const lights = new Bake();
for (const x of [DOOR[0] - 0.45, DOOR[1] + 0.45]) box(lights, x - 0.05, x + 0.05, 1.85, 2.15, ZF, ZF + 0.07, GLOW, true);
for (const x of POSTS) box(lights, x - 0.12, x + 0.12, 1.56, 1.72, FZ - 0.27, FZ - 0.03, GLOW, true);
for (const x of [5.2, 8.6, 12.0]) box(lights, x - 0.5, x + 0.5, 3.0, 3.045, ZF + 0.3, ZF + 0.45, GLOW, true);       /* under the garage canopy */
lights.mesh(new T.MeshBasicMaterial({ vertexColors: true }), root);
const water = canvasTex(256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#39c6e0'); gr.addColorStop(1, '#1f9fc4'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = PN.mulberry32 ? PN.mulberry32(7) : Math.random; g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2;
  for (let k = 0; k < 46; k++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 14, y - 9, x + 26, y + 9, x + 40, y); g.stroke(); }
}, 3, 2.4);
const pool = new T.Mesh(new T.PlaneGeometry(POOL[1] - POOL[0], POOL[3] - POOL[2]), new T.MeshBasicMaterial({ map: water })); pool.rotation.x = -Math.PI / 2; pool.position.set((POOL[0] + POOL[1]) / 2, 0.13, (POOL[2] + POOL[3]) / 2); root.add(pool);
const plate = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1d9a2'; g.font = '700 46px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('K R I S H', w / 2, h / 2 + 3); }, 1, 1);
const pm = new T.Mesh(new T.PlaneGeometry(0.8, 0.3), new T.MeshBasicMaterial({ map: plate })); pm.position.set(-2.9, 0.55, FZ + 0.012); root.add(pm);

/* ================= inside: self-lit ================= */
const int = new Bake(), IX0 = HX0 + TH, IX1 = HX1 - TH, IZ0 = ZB + TH, IZ1 = ZF - TH;                    /* the inside faces of the house walls */
/* wall linings, ceiling */
box(int, PX1, IX1, 0, CE, IZ0, IZ0 + 0.02, WALL); box(int, IX0, PX0, 0, CE, IZ0, IZ0 + 0.02, SAGE);     /* back: the bedroom's is the green wall behind the bed */
box(int, IX0, IX0 + 0.02, 0, CE, IZ0, IZ1, WALL);
wallZ(int, IX1 - 0.02, IX1, 0, CE, IZ0, IZ1, WALL, false, [GDOOR]);
wallX(int, IX0, IX1, 0, CE, IZ1 - 0.02, IZ1, WALL, false, [WIN_B, DOOR, WIN_L]);
wallZ(int, PX0, PX1, 0, CE, IZ0, IZ1, WALL, false, [PDOOR]);                                            /* the wall between the rooms */
box(int, IX0, IX1, CE, 3.05, IZ0, IZ1, CEIL);
for (const p of [[-6, -20], [-2, -20], [1.5, -20], [-6, -15], [-2, -15], [1.5, -15], [-11.7, -20], [-11.7, -15]]) disc(int, p[0], CE - 0.004, p[1], 0.11, GLOW);   /* downlights */
box(int, PX1, IX1 - 0.02, 0, 0.09, IZ0 + 0.02, IZ0 + 0.035, SKIRT); box(int, IX0 + 0.02, PX0, 0, 0.09, IZ0 + 0.02, IZ0 + 0.035, SKIRT);
/* --- living room --- */
box(int, -4.6, 2.3, 0.013, 0.028, -22.4, -18.1, RUG, true);
box(int, -4.15, -2.9, 0.1, 0.44, -22.2, -18.4, SOFA); box(int, -4.15, -3.85, 0.44, 0.86, -22.2, -18.4, SOFA);                                  /* sofa facing the screen */
box(int, -3.85, -2.9, 0.44, 0.62, -22.2, -22.0, SOFA); box(int, -3.85, -2.9, 0.44, 0.62, -18.6, -18.4, SOFA);
for (let k = 0; k < 3; k++) box(int, -3.83, -2.92, 0.44, 0.55, -21.98 + k * 1.13, -20.87 + k * 1.13, SOFA2);
box(int, -2.9, -1.1, 0.1, 0.44, -22.2, -21.2, SOFA); box(int, -2.9, -1.1, 0.44, 0.86, -22.45, -22.2, SOFA); box(int, -2.88, -1.12, 0.44, 0.55, -22.18, -21.22, SOFA2);   /* the return along the back wall */
int.add(UNIT, M(-3.7, 0.72, -21.6, 0, 0.3, 0.35, 0.14, 0.42, 0.42), GOLD); int.add(UNIT, M(-3.7, 0.72, -19.0, 0, -0.2, 0.3, 0.14, 0.42, 0.42), LINEN); int.add(UNIT, M(-1.6, 0.72, -22.05, 0.3, 0.2, 0, 0.42, 0.42, 0.14), GOLD);
box(int, -1.9, -0.5, 0.36, 0.41, -20.6, -19.5, TIMBER2); box(int, -1.8, -1.72, 0.03, 0.36, -20.5, -19.6, BLACK); box(int, -0.68, -0.6, 0.03, 0.36, -20.5, -19.6, BLACK);       /* coffee table */
box(int, -1.5, -1.15, 0.41, 0.45, -20.3, -20.0, NAVY); cyl(int, -0.95, 0.41, 0.5, -19.85, 0.13, POT, false, 0.16, 14);
box(int, IX1 - 0.07, IX1 - 0.02, 0, CE, -22.5, -18.3, FEAT);                                                                                   /* the dark wall panel, the unit, the screen */
box(int, 2.72, IX1 - 0.07, 0.28, 0.62, -22.0, -18.8, TIMBER2); box(int, IX1 - 0.13, IX1 - 0.07, 1.05, 2.4, -21.6, -19.2, BLACK);
/* kitchen: units down the bedroom wall, an island with stools, lamps over it */
box(int, PX1, -7.86, 0, 0.9, -22.68, -18.25, FEAT); box(int, PX1, -7.82, 0.9, 0.94, -22.68, -18.22, WHITE);
box(int, -8.42, -7.94, 0.94, 0.95, -21.4, -20.6, BLACK, true); box(int, -8.38, -7.98, 0.93, 0.945, -19.9, -19.2, STEEL, true);                 /* hob, sink */
box(int, PX1, -8.16, 1.5, 2.3, -22.68, -19.2, TIMBER2); box(int, PX1, -8.47, 0.94, 1.5, -22.68, -19.2, LINEN);
box(int, PX1, -7.8, 0, 2.02, -18.22, -17.42, STEEL); box(int, -7.8, -7.78, 0.2, 1.9, -17.83, -17.81, BLACK, true);                             /* fridge */
box(int, -6.9, -6.1, 0, 0.9, -22.0, -19.4, FEAT); box(int, -6.95, -5.95, 0.9, 0.95, -22.05, -19.35, WHITE);
const STOOLS = [-21.5, -20.7, -19.9];
for (const z of STOOLS) { cyl(int, -5.6, 0.64, 0.7, z, 0.17, TIMBER2, false, 0.17, 16); cyl(int, -5.6, 0.02, 0.64, z, 0.025, BLACK, false, 0.025, 8); cyl(int, -5.6, 0, 0.02, z, 0.15, BLACK, false, 0.15, 14); }
for (const z of [-21.5, -20.7, -19.9]) { cyl(int, -6.5, 2.05, CE, z, 0.006, BLACK, true, 0.006, 5); cyl(int, -6.5, 1.85, 2.05, z, 0.11, GLOW, true, 0.05, 14); }
/* plants */
const plant = (x, z, s) => { cyl(int, x, 0, 0.42 * s, z, 0.17 * s, POT, false, 0.21 * s, 14); int.add(new T.SphereGeometry(0.36 * s, 9, 7), M(x, 0.42 * s + 0.36 * s, z, 0, 0, 0, 1, 1.25, 1), LEAF); int.add(new T.SphereGeometry(0.26 * s, 8, 6), M(x + 0.14 * s, 0.42 * s + 0.75 * s, z - 0.08 * s, 0, 0, 0, 1, 1.3, 1), LEAF2); };
plant(-7.9, -12.9, 1.15); plant(2.6, -17.6, 1); plant(-9.5, -12.9, 0.9);
box(int, -5.6, -4.4, 0.013, 0.03, -13.5, -12.7, SKIRT, true);                                                                                  /* door mat */
/* --- bedroom --- */
box(int, -13.1, -10.4, 0.1, 1.28, IZ0 + 0.02, IZ0 + 0.14, TAN);                                                                                /* headboard */
box(int, -12.95, -10.55, 0.08, 0.32, -22.56, -20.2, TIMBER); box(int, -12.85, -10.65, 0.32, 0.56, -22.5, -20.28, WHITE);                       /* frame, mattress */
box(int, -12.88, -10.62, 0.5, 0.61, -21.75, -20.25, NAVY); box(int, -12.88, -10.62, 0.6, 0.63, -21.95, -21.7, LINEN);                          /* duvet, its turned-back edge */
box(int, -12.65, -11.9, 0.56, 0.72, -22.45, -22.0, WHITE); box(int, -11.6, -10.85, 0.56, 0.72, -22.45, -22.0, WHITE);                          /* pillows */
for (const x of [-13.5, -10.0]) { box(int, x - 0.27, x + 0.27, 0, 0.5, -22.64, -22.14, TIMBER2); cyl(int, x, 0.5, 0.62, -22.4, 0.05, BLACK, false, 0.03, 10); cyl(int, x, 0.62, 0.86, -22.4, 0.13, GLOW, true, 0.09, 14); }
box(int, -13.6, -9.9, 0.013, 0.028, -21.2, -19.0, RUG, true);
box(int, IX0 + 0.02, -14.08, 0, 2.5, -19.0, -15.2, TIMBER2); for (const z of [-17.74, -16.47]) box(int, -14.08, -14.07, 0.05, 2.45, z - 0.01, z + 0.01, SKIRT, true);   /* wardrobe */
for (const z of [-18.37, -17.1, -15.84]) box(int, -14.08, -14.05, 1.0, 1.3, z + 0.5, z + 0.53, STEEL, true);
box(int, -13.4, -11.4, 0.72, 0.76, -13.05, IZ1 - 0.02, TIMBER2); for (const x of [-13.36, -11.48]) box(int, x, x + 0.04, 0, 0.72, -13.0, -12.4, BLACK);   /* desk */
box(int, -12.85, -11.95, 0.98, 1.5, -12.6, -12.56, BLACK); box(int, -12.45, -12.35, 0.76, 0.98, -12.6, -12.56, BLACK); box(int, -12.81, -11.99, 1.02, 1.46, -12.605, -12.6, col('#9fd0ff'), true);
box(int, -12.65, -12.15, 0.44, 0.5, -14.0, -13.5, FEAT); box(int, -12.65, -12.15, 0.5, 0.95, -14.05, -14.0, FEAT); cyl(int, -12.4, 0.02, 0.44, -13.75, 0.03, BLACK, false, 0.03, 8);   /* chair */
/* --- garage --- */
const GX0 = HX1, GXR = GX1 - TH;
box(int, GX0, GXR, 0.0, 0.013, ZG, ZF, GFLOOR, true);
for (const x of [7.65, 10.9]) box(int, x - 0.05, x + 0.05, 0.013, 0.016, ZG + 0.4, ZF - 0.3, WHITE, true);
box(int, GX0, GXR, 0, 3.05, ZG, ZG + 0.02, GWALL); box(int, GXR - 0.02, GXR, 0, 3.05, ZG, ZF, GWALL); wallZ(int, GX0, GX0 + 0.02, 0, 3.05, ZG, ZF, GWALL, false, [GDOOR]);
box(int, GX0, GXR, 3.03, 3.05, ZG, ZF + 0.85, CEIL);
for (const x of [6.0, 9.3, 12.2]) box(int, x - 0.06, x + 0.06, 3.0, 3.03, ZG + 1.2, ZF - 1.2, GLOW, true);                                     /* strip lights */
box(int, GX0, GXR, 0, 1.0, ZG + 0.02, ZG + 0.03, TOOLRED, true); box(int, GX0, GXR, 1.0, 1.06, ZG + 0.02, ZG + 0.03, WHITE, true);             /* a painted band round the back wall */
box(int, 4.4, 8.4, 0, 0.86, ZG + 0.03, ZG + 0.62, TOOLRED); box(int, 4.35, 8.45, 0.86, 0.91, ZG + 0.03, ZG + 0.66, TIMBER2);                   /* tool chest and bench top */
for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) box(int, 4.48 + k, 5.32 + k, 0.1 + j * 0.26, 0.11 + j * 0.26 + 0.2, ZG + 0.62, ZG + 0.63, STEEL, true);
box(int, 4.6, 8.2, 1.25, 2.3, ZG + 0.03, ZG + 0.06, FEAT);                                                                                     /* tool board */
for (const t of [[4.9, 1.5, 0.06, 0.6, TOOLRED], [5.3, 1.55, 0.05, 0.5, STEEL], [5.7, 1.45, 0.08, 0.7, GOLD], [6.3, 1.6, 0.3, 0.3, STEEL], [7.0, 1.5, 0.06, 0.55, STEEL], [7.4, 1.5, 0.06, 0.62, TOOLRED], [7.85, 1.65, 0.22, 0.22, GOLD]]) box(int, t[0], t[0] + t[2], t[1], t[1] + t[3], ZG + 0.06, ZG + 0.075, t[4], true);
for (const y of [0.5, 1.15, 1.8]) box(int, 9.4, 11.6, y, y + 0.04, ZG + 0.03, ZG + 0.5, STEEL);                                                /* shelves */
for (const x of [9.4, 11.56]) box(int, x, x + 0.04, 0, 1.84, ZG + 0.03, ZG + 0.5, STEEL);
for (const b of [[9.5, 0.54, 0.5, 0.32, TIMBER2], [10.2, 0.54, 0.6, 0.4, NAVY], [10.95, 0.54, 0.5, 0.28, TOOLRED], [9.6, 1.19, 0.7, 0.35, GOLD], [10.6, 1.19, 0.8, 0.3, TIMBER2], [9.5, 1.84, 0.9, 0.3, NAVY], [10.7, 1.84, 0.6, 0.36, TIMBER2]]) box(int, b[0], b[0] + b[2], b[1], b[1] + b[3], ZG + 0.06, ZG + 0.46, b[4]);
for (let k = 0; k < 3; k++) int.add(new T.CylinderGeometry(0.33, 0.33, 0.24, 18), M(12.9, 0.12 + k * 0.245, ZG + 0.45), BLACK);                /* spare tyres */
int.mesh(new T.MeshBasicMaterial({ vertexColors: true }), room);

/* floor boards, the picture over the sofa, the screen */
const boards = canvasTex(512, 512, (g, w, h) => {
  const r = PN.mulberry32 ? PN.mulberry32(11) : Math.random;
  for (let row = 0; row < 8; row++) { let x = -r() * 200; while (x < w) { const len = 190 + r() * 200, v = 166 + r() * 20; g.fillStyle = 'rgb(' + Math.round(v + 8) + ',' + Math.round(v - 14) + ',' + Math.round(v - 44) + ')'; g.fillRect(x, row * 64, len - 1, 63); g.fillStyle = 'rgba(80,55,35,0.3)'; g.fillRect(x + len - 1, row * 64, 1, 64); x += len; } g.fillStyle = 'rgba(80,55,35,0.3)'; g.fillRect(0, row * 64 + 63, w, 1); }
}, 10, 12);
const flat = (t, w, d, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: t })); m.material.color.setScalar(k || 1); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); room.add(m); return m; };
flat(boards, IX1 - IX0, IZ1 - IZ0, (IX0 + IX1) / 2, 0.012, (IZ0 + IZ1) / 2, 0.9);
const hang = (t, w, h, x, y, z, ry, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); m.material.color.setScalar(k || 1); m.position.set(x, y, z); m.rotation.y = ry || 0; room.add(m); return m; };
const art = seed => canvasTex(384, 256, (g, w, h) => {
  const r = PN.mulberry32 ? PN.mulberry32(seed) : Math.random; g.fillStyle = '#efe9dd'; g.fillRect(0, 0, w, h);
  const cs = ['#5a2a82', '#e0457b', '#f39a2c', '#22262c', '#d8cfbf'];
  for (let k = 0; k < 7; k++) { g.fillStyle = cs[Math.floor(r() * cs.length)]; g.globalAlpha = 0.9; g.beginPath(); g.arc(40 + r() * (w - 80), 40 + r() * (h - 80), 26 + r() * 62, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = '#17181b'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
}, 1, 1);
hang(art(3), 1.8, 1.2, -2.0, 1.75, IZ0 + 0.03, 0, 0.9); hang(art(9), 1.2, 0.8, PX0 - 0.012, 1.7, -19.6, -Math.PI / 2, 0.86);
/* the screen shows the game's own logo */
const tv = canvasTex(512, 288, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3a1b5e'); gr.addColorStop(0.55, '#c83d7c'); gr.addColorStop(1, '#f39a2c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 1, 1);
hang(tv, 2.3, 1.26, IX1 - 0.135, 1.725, -20.4, -Math.PI / 2, 1);
(function () { const im = new Image(); im.onload = () => { const c = tv.image, g = c.getContext('2d'), hh = c.height * 0.84, ww = hh * im.width / im.height; g.drawImage(im, (c.width - ww) / 2, (c.height - hh) / 2, ww, hh); tv.needsUpdate = true; }; im.src = 'assets/logo.png'; })();

PN.onSky(p => { upMat.emissiveIntensity = 0.85 * p.emissive; });

/* ================= what you can and cannot walk through ================= */
const Y = 0.25, solid = (xa, xb, za, zb, y0, y1, kind) => C.addBox(HM.fx - zb, HM.fx - za, HM.cz + xa, HM.cz + xb, y0, y1, kind || 'bld'), TOP = H1 + Y;
solid(HX0, GX1, ZB, ZB + TH, 0, TOP); solid(HX1, GX1, ZB + TH, ZG, 0, TOP); solid(HX0, HX0 + TH, ZB + TH, ZF, 0, TOP); solid(GX1 - TH, GX1, ZG, ZF, 0, TOP);
solid(HX1 - TH, HX1, ZB + TH, GDOOR[0], 0, TOP); solid(HX1 - TH, HX1, GDOOR[1], ZF, 0, TOP);
solid(HX0 + TH, DOOR[0], ZF - TH, ZF, 0, TOP); solid(DOOR[1], HX1 - TH, ZF - TH, ZF, 0, TOP);
solid(PX0, PX1, IZ0, PDOOR[0], 0, TOP); solid(PX0, PX1, PDOOR[1], IZ1, 0, TOP);
solid(HX0 - 0.25, GX1 + 0.25, ZB - 0.25, ZF + 0.9, CE + Y, TOP);                                        /* the roof slab: a ceiling from below, a terrace from above */
solid(UX0, UX1, UZ0, UZ1, TOP, UY1 + 0.14 + Y);                                                         /* upper storey */
solid(-WX, WX, WZ, WZ + 0.3, 0, 2.17 + Y); solid(-WX, -WX + 0.3, WZ, FZ, 0, 2.17 + Y); solid(WX - 0.3, WX, WZ, FZ, 0, 2.17 + Y);
for (const f of FRONT) solid(f[0], f[1], FZ - 0.3, FZ, 0, 0.96 + Y);
for (const x of POSTS) solid(x - 0.25, x + 0.25, FZ - 0.4, FZ + 0.1, 0, 1.56 + Y);
/* furniture stops you but not the camera ('furn'): tall enough that you walk round it, not up onto it */
const furn = (xa, xb, za, zb) => solid(xa, xb, za, zb, 0, 2.7, 'furn');
furn(-4.15, -2.9, -22.2, -18.4); furn(-2.9, -1.1, -22.45, -21.2); furn(-1.9, -0.5, -20.6, -19.5); furn(2.72, IX1, -22.0, -18.8);
furn(PX1, -7.8, IZ0, -17.42); furn(-6.95, -5.95, -22.05, -19.35); for (const z of STOOLS) furn(-5.77, -5.43, z - 0.17, z + 0.17);
furn(-13.1, -10.4, IZ0, -20.2); furn(-13.77, -13.23, IZ0, -22.14); furn(-10.27, -9.73, IZ0, -22.14); furn(IX0, -14.08, -19.0, -15.2); furn(-13.4, -11.4, -13.05, IZ1); furn(-12.65, -12.15, -14.05, -13.5);
furn(-8.1, -7.7, -13.1, -12.7); furn(2.4, 2.8, -17.8, -17.4); furn(-9.7, -9.3, -13.1, -12.7);
furn(4.35, 8.45, ZG, ZG + 0.66); furn(9.4, 11.6, ZG, ZG + 0.5); furn(12.55, 13.25, ZG + 0.1, ZG + 0.8);
furn(POOL[0], POOL[1], POOL[2], POOL[3]); furn(1.2, 1.9, -39.0, -37.2); furn(1.2, 1.9, -36.0, -34.2);

/* ================= the room lamp, sleeping, the map ================= */
const SPOTS = [world(-2.5, 2.6, -17.5), world(-11.7, 2.6, -17.5), world(8.6, 2.7, -16)];
if (PN.roomLamp) for (const s of SPOTS) PN.roomLamp.spots.push(s);
const here = world(-3, 1.5, -17.5), bed = world(-11.75, 0, -20.6), wakeAt = world(-11.75, 0.02, -19.2), doorAt = world(-5, 0.02, -1.2), pinAt = world(-5, 0, ZF);
const local = (x, z) => [z - HM.cz, HM.fx - x];                         /* world -> [across, in] */
PN.home = {
  name: 'Home', x: pinAt.x, z: pinAt.z,
  wake: { x: wakeAt.x, y: wakeAt.y, z: wakeAt.z, yaw: Math.PI / 2 },    /* where you get up: by the bed, facing the window */
  door: { x: doorAt.x, y: doorAt.y, z: doorAt.z, yaw: -Math.PI / 2 },   /* at the front gate, facing the house */
  inside(x, y, z) { const q = local(x, z); return q[0] > IX0 && q[0] < IX1 && q[1] > IZ0 && q[1] < IZ1 && y < TOP; },
  nearBed(p) { return p.y < 2 && Math.abs(p.x - bed.x) < 2.3 && Math.abs(p.z - bed.z) < 2.0 && this.inside(p.x, p.y, p.z); },
  update() {
    const cp = PN.camera.position; room.visible = cp.distanceToSquared(here) < 220 * 220;
    const L = PN.roomLamp; if (L) { let best = L.spots[0], bd = 1e9; for (const s of L.spots) { const d = s.distanceToSquared(cp); if (d < bd) { bd = d; best = s; } } L.light.position.copy(best); }
  }
};
})(window.PN);
