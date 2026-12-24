/* Vehicles. Car models, right-hand traffic that obeys signals, parked cars, and a drivable car. */
(function (PN) {
'use strict';
if (!PN || PN.failed) return;
const T = PN.T, { rnd, rr, pick, clamp, lerp, damp, col, Merge, M, scene } = PN, C = PN.city, { N, PITCH, RI, LANE, PARK, HALF, sLine } = C;
const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (r, h, s) => new T.CylinderGeometry(r, r, h, s || 16), I = new T.Matrix4();

/* ---------- materials ---------- */
const paintMat = new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.15 });
const detailMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.7 });
const glassMat = new T.MeshStandardMaterial({ color: col('#0b1118'), roughness: 0.07, metalness: 0.9, envMapIntensity: 1.4 });
const lampMat = new T.MeshBasicMaterial({ vertexColors: true });
const DARK = col('#1a1b1f'), SILVER = col('#b9bcc2'), HEAD = col('#fff6d8'), TAIL = col('#ff2a1a'), PLATE_W = col('#f4f4f0'), PLATE_Y = col('#f2c200'), TYRE = col('#141416');

/* round the corners of a side profile */
function fillet(pts, r, n) {
  if (!r) return pts; const out = [], L = pts.length;
  for (let i = 0; i < L; i++) {
    const p = pts[i], a = pts[(i + L - 1) % L], b = pts[(i + 1) % L], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ra = Math.min(r, la * 0.42), rb = Math.min(r, lb * 0.42);
    const s0 = p[0] + (a[0] - p[0]) / la * ra, s1 = p[1] + (a[1] - p[1]) / la * ra, e0 = p[0] + (b[0] - p[0]) / lb * rb, e1 = p[1] + (b[1] - p[1]) / lb * rb;
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * s0 + 2 * u * t * p[0] + t * t * e0, u * u * s1 + 2 * u * t * p[1] + t * t * e1]); }
  }
  return out;
}
/* where an outline crosses a given height (axis 1) or length position (axis 0): the furthest crossing in direction dir */
function cut(pts, v, axis, dir) {
  let best = null; const o = 1 - axis;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if (a[axis] === b[axis] || (a[axis] - v) * (b[axis] - v) > 0) continue; const x = a[o] + (b[o] - a[o]) * (v - a[axis]) / (b[axis] - a[axis]); if (best === null || (x - best) * dir > 0) best = x; }
  return best;
}
/* side profile (x forward, y up) extruded across the width; result faces +z */
function profile(pts, width, bevel, round) {
  pts = fillet(pts, round, 3);
  const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.closePath();
  const d = width - 2 * bevel, g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 4, steps: 1 });
  g.translate(0, 0, -d / 2); g.rotateY(-Math.PI / 2); return g;
}
/* pull a car in toward the nose and tail, and lean the cabin sides inward, so it is not a straight-sided block */
function sculpt(g, o) {
  const p = g.attributes.position, hl = o.len / 2, span = Math.max(0.1, o.roof[2] - o.belt); let c0 = 1e9, c1 = -1e9; o.cabin.forEach(q => { c0 = Math.min(c0, q[0]); c1 = Math.max(c1, q[0]); });
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i), k = clamp((Math.abs(z) / hl - 0.5) / 0.5, 0, 1), u = z > c0 - 0.12 && z < c1 + 0.12 ? clamp((y - o.belt) / span, 0, 1.15) : 0;
    p.setX(i, p.getX(i) * (1 - o.taper * k * k) * (1 - o.tumble * u));
  }
}
/* smooth shading across gentle bends, hard edges kept where the surface really turns */
function crease(g, deg) {
  const p = g.attributes.position, n = p.count, fn = new Float32Array(n * 3), out = new Float32Array(n * 3), cosT = Math.cos(deg * Math.PI / 180), map = new Map(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const vs = [a.clone(), b.clone(), c.clone()]; b.sub(a); c.sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) { const j = (i + k) * 3, v = vs[k], key = Math.round(v.x * 400) + '_' + Math.round(v.y * 400) + '_' + Math.round(v.z * 400); fn[j] = b.x; fn[j + 1] = b.y; fn[j + 2] = b.z; let l = map.get(key); if (!l) map.set(key, l = []); l.push(i + k); }
  }
  map.forEach(l => { for (const i of l) { const nx = fn[i * 3], ny = fn[i * 3 + 1], nz = fn[i * 3 + 2], nl = Math.hypot(nx, ny, nz); let sx = 0, sy = 0, sz = 0; for (const j of l) { const mx = fn[j * 3], my = fn[j * 3 + 1], mz = fn[j * 3 + 2]; if (nx * mx + ny * my + nz * mz >= cosT * nl * Math.hypot(mx, my, mz) - 1e-12) { sx += mx; sy += my; sz += mz; } } const sl = Math.hypot(sx, sy, sz) || 1; out[i * 3] = sx / sl; out[i * 3 + 1] = sy / sl; out[i * 3 + 2] = sz / sl; } });
  g.setAttribute('normal', new T.BufferAttribute(out, 3)); return g;
}
/* tyre with rounded shoulders, a recessed rim and spokes */
function wheelGeo(r, w, rim, spokes) {
  const m = new Merge(), R = Math.PI / 2; rim = rim || SILVER; spokes = spokes || 5;
  m.add(cyl(r, w * 0.62, 20), M(0, 0, 0, 0, 0, R), TYRE);
  for (const s of [-1, 1]) { m.add(new T.CylinderGeometry(s > 0 ? r : r * 0.9, s > 0 ? r * 0.9 : r, w * 0.19, 20), M(s * w * 0.405, 0, 0, 0, 0, R), TYRE); m.add(new T.TorusGeometry(r * 0.67, 0.02, 6, 20), M(s * w * 0.5, 0, 0, 0, R, 0), rim); }
  m.add(cyl(r * 0.67, w + 0.004, 18), M(0, 0, 0, 0, 0, R), DARK);
  for (let k = 0; k < spokes; k++) { const a = k / spokes * Math.PI * 2; m.add(box(w + 0.03, r * 0.6, r * (spokes > 6 ? 0.08 : 0.13)), M(0, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, a, 0, 0), rim); }
  m.add(cyl(r * 0.17, w + 0.05, 10), M(0, 0, 0, 0, 0, R), rim).add(cyl(r * 0.07, w + 0.065, 8), M(0, 0, 0, 0, 0, R), DARK);
  return m.geometry();
}
function parts() { return { paint: new Merge(), detail: new Merge(), glass: new Merge(), lamps: new Merge() }; }

/* a four-wheel car from a body profile and a cabin profile, with the trim that sets one kind apart from another */
function carParts(o) {
  const P = parts(), hl = o.len / 2, hw = o.wid / 2, r0 = o.roof[0], r1 = o.roof[1], ry = o.roof[2], rc = (r0 + r1) / 2, R = Math.PI / 2;
  const B = fillet(o.body, o.round, 3), zF = y => { const v = cut(B, y, 1, 1); return v === null ? hl : v; }, zB = y => { const v = cut(B, y, 1, -1); return v === null ? -hl : v; }, top = x => { const v = cut(B, x, 0, 1); return v === null ? o.belt : v; };
  const TRIM = o.chrome ? SILVER : DARK, hy = o.hy, ty = o.ty;
  P.paint.add(profile(o.body, o.wid, 0.09, o.round), I);
  P.glass.add(profile(o.cabin, o.wid - 0.3, 0.06, 0.08), I);
  const roofT = o.roofCol ? P.detail : P.paint;
  roofT.add(box(o.wid - 0.38, 0.07, r1 - r0), M(0, ry + 0.025, rc), o.roofCol);
  roofT.add(box(o.wid - 0.27, ry - o.belt + 0.04, 0.1), M(0, (ry + o.belt) / 2, rc + 0.1), o.roofCol);                                    /* B pillar */
  P.detail.add(box(o.wid + 0.012, 0.1, o.len * 0.5), M(0, o.gc + 0.07, 0), DARK);                                                         /* sills */
  const bh = o.chrome ? 0.12 : 0.2, bY = o.gc + (o.chrome ? 0.2 : 0.12);
  P.detail.add(box(o.wid + 0.03, bh, 0.24), M(0, bY, zF(bY) - 0.07), TRIM).add(box(o.wid + 0.03, bh, 0.24), M(0, bY, zB(bY) + 0.07), TRIM);   /* bumpers */
  const gr = o.grille || [o.wid * 0.5, 0.15, o.belt - 0.3];
  P.detail.add(box(gr[0], gr[1], 0.1), M(0, gr[2], zF(gr[2]) - 0.02), DARK); if (o.frame) P.detail.add(box(gr[0] + 0.07, gr[1] + 0.07, 0.08), M(0, gr[2], zF(gr[2]) - 0.035), SILVER);
  P.detail.add(box(0.5, 0.13, 0.03), M(0, bY, zF(bY) + 0.06), o.plate || PLATE_W).add(box(0.5, 0.13, 0.05), M(0, o.gc + 0.32, zB(o.gc + 0.32) - 0.01), o.plate || PLATE_W);
  for (const w of o.wheels) if (w[0] > 0) P.detail.add(cyl(o.wr + 0.075, o.wid + 0.015, 16), M(0, o.wr, w[1], 0, 0, R), DARK);          /* wheel arches */
  for (const sx of [-1, 1]) {
    if (o.head === 'quad') for (const k of [0, 1]) P.lamps.add(cyl(0.085, 0.08, 12), M(sx * (hw - 0.24 - k * 0.22), hy, zF(hy) + 0.012, R, 0, 0), HEAD);
    else { const hs = o.head === 'slim' ? [0.5, 0.075] : o.head === 'tall' ? [0.26, 0.24] : o.head === 'pop' ? [0.42, 0.08] : [0.36, 0.14]; P.lamps.add(box(hs[0], hs[1], 0.1), M(sx * (hw - 0.1 - hs[0] / 2), hy, zF(hy) - 0.01), HEAD); }
    if (o.tail === 'tri') for (const k of [0, 1, 2]) P.lamps.add(box(0.13, 0.15, 0.08), M(sx * (hw - 0.2 - k * 0.17), ty, zB(ty)), TAIL);
    else if (o.tail !== 'bar') { const ts = o.tail === 'tall' ? [0.15, 0.38] : [0.34, 0.13]; P.lamps.add(box(ts[0], ts[1], 0.1), M(sx * (hw - 0.09 - ts[0] / 2), ty, zB(ty) + 0.01), TAIL); }
    P.paint.add(box(0.16, 0.1, 0.09), M(sx * (hw + 0.04), o.belt + 0.08, r1 + 0.42)); P.detail.add(box(0.1, 0.03, 0.05), M(sx * (hw - 0.03), o.belt + 0.05, r1 + 0.42), DARK);          /* mirrors */
    P.detail.add(box(0.05, 0.03, 0.14), M(sx * (hw + 0.005), o.belt - 0.08, rc - 0.15), SILVER);                                           /* door handles */
    P.detail.add(box(0.05, 0.03, 0.14), M(sx * (hw + 0.005), o.belt - 0.08, rc + 0.75), SILVER);
    for (const zz of [r1 + 0.5, rc + 0.1].concat(o.doors4 ? [r0 + 0.05] : [])) P.detail.add(box(0.014, o.belt - o.gc - 0.24, 0.02), M(sx * (hw + 0.001), (o.belt + o.gc) / 2 + 0.04, zz), DARK);   /* door gaps */
    if (o.exhaust) P.detail.add(cyl(0.05, 0.2, 10), M(sx * 0.48, o.gc + 0.07, -hl + 0.04, R, 0, 0), SILVER);
  }
  if (o.tail === 'bar') { P.detail.add(box(o.wid - 0.24, 0.2, 0.08), M(0, ty, zB(ty) + 0.02), DARK); P.lamps.add(box(o.wid - 0.36, 0.06, 0.1), M(0, ty, zB(ty) + 0.02), TAIL); }
  if (o.spoiler) {                                                                                                                       /* wing, side intakes, splitter, engine louvres */
    const wy = o.belt + 0.36, wz = -hl + 0.3;
    P.paint.add(box(o.wid - 0.06, 0.045, 0.42), M(0, wy, wz, -0.09, 0, 0));
    for (const sx of [-1, 1]) { P.paint.add(box(0.04, 0.32, 0.46), M(sx * (hw - 0.05), wy - 0.12, wz)); P.detail.add(box(0.08, 0.2, 0.5), M(sx * hw, 0.52, -0.72), DARK); }
    P.detail.add(box(o.wid - 0.36, 0.045, 0.36), M(0, o.gc + 0.02, hl - 0.1), DARK);
    for (const k of [0, 1, 2, 3]) P.detail.add(box(o.wid * 0.44, 0.02, 0.09), M(0, top(-1.72 + k * 0.07) + 0.012, -1.02 - k * 0.2), DARK);
  }
  if (o.scoop) { const sy = top(1.35); P.paint.add(box(0.56, 0.1, 0.85), M(0, sy + 0.03, 1.35)); P.detail.add(box(0.48, 0.055, 0.04), M(0, sy + 0.045, 1.775), DARK); }
  if (o.sign) { P.detail.add(box(0.72, 0.05, 0.3), M(0, ry + 0.08, rc + 0.1), DARK); P.lamps.add(box(0.62, 0.2, 0.22), M(0, ry + 0.2, rc + 0.1), col('#ffd84a')); }
  if (o.bed) { P.detail.add(box(o.wid - 0.3, 0.05, o.bed[1] - o.bed[0]), M(0, o.belt + 0.03, (o.bed[0] + o.bed[1]) / 2), DARK); P.detail.add(box(o.wid - 0.5, 0.3, 0.06), M(0, o.belt + 0.2, o.bed[1] + 0.05), DARK); }
  if (o.rack) { for (const sx of [-1, 1]) P.detail.add(box(0.04, 0.05, r1 - r0 - 0.2), M(sx * (hw - 0.25), ry + 0.12, rc), SILVER); for (const k of [0.2, 0.8]) P.detail.add(box(o.wid - 0.46, 0.04, 0.04), M(0, ry + 0.14, lerp(r0, r1, k)), SILVER); }
  return P;
}
const TYPES = {};
function reg(name, o, P) {
  if (o.body) { o.round = o.round == null ? 0.15 : o.round; o.taper = o.taper == null ? 0.1 : o.taper; o.tumble = o.tumble == null ? 0.14 : o.tumble; o.hy = o.hy || o.belt - 0.22; o.ty = o.ty || o.belt - 0.14; }
  P = P || carParts(o); o.name = name; o.P = P; o.wheelGeo = wheelGeo(o.wr, o.ww || 0.22, o.rim && col(o.rim), o.spokes);
  const wm = new Merge(); o.wheels.forEach(w => wm.add(o.wheelGeo, M(w[0], o.wr, w[1])));
  const geo = k => { const g = P[k].geometry(); if (o.body && g.attributes.position.count) { sculpt(g, o); if (k === 'paint' || k === 'glass') crease(g, 38); } return g; };
  o.parts = [['paint', geo('paint'), paintMat], ['detail', geo('detail'), detailMat], ['glass', geo('glass'), glassMat], ['lamps', geo('lamps'), lampMat]].filter(p => p[1].attributes.position.count > 0);
  o.wheelsGeo = wm.geometry(); o.cars = []; o.heroGroup = null; TYPES[name] = o;
}
const W4 = (x, zf, zr) => [[x, zf], [-x, zf], [x, -zr], [-x, -zr]];
reg('hatch', { len: 3.9, wid: 1.72, roofH: 1.5, wr: 0.31, wb: 2.45, gc: 0.3, belt: 0.95, top: 42, acc: 9, wheels: W4(0.78, 1.22, 1.22), hy: 0.72, ty: 0.88, tail: 'tall', doors4: true, grille: [0.8, 0.12, 0.5],
  body: [[-1.85, 0.3], [1.88, 0.3], [1.97, 0.52], [1.9, 0.78], [0.95, 0.95], [-1.77, 0.98], [-1.9, 0.62]], cabin: [[0.95, 0.93], [0.3, 1.45], [-1.42, 1.45], [-1.8, 0.96]], roof: [-1.38, 0.26, 1.45],
  colors: ['#f2f2f0', '#d9dbde', '#c2262f', '#1f4fa8', '#a9adb3', '#2a2c31', '#18a7a0', '#e9e4d8'] });
/* modern saloon: long sloping screen, full-width tail light */
reg('sedan', { len: 4.5, wid: 1.8, roofH: 1.45, wr: 0.33, wb: 2.7, gc: 0.3, belt: 0.97, top: 50, acc: 10, wheels: W4(0.8, 1.36, 1.36), hy: 0.71, ty: 0.87, head: 'slim', tail: 'bar', doors4: true, grille: [1.0, 0.17, 0.56], frame: true, spokes: 10, taper: 0.12, tumble: 0.17,
  body: [[-2.2, 0.3], [2.12, 0.3], [2.25, 0.5], [2.18, 0.78], [1.1, 0.94], [-1.3, 1.0], [-2.12, 0.98], [-2.25, 0.64]], cabin: [[1.15, 0.92], [0.25, 1.42], [-0.75, 1.42], [-1.75, 0.98]], roof: [-0.7, 0.2, 1.42],
  colors: ['#c9ccd1', '#c9ccd1', '#f2f2f0', '#6f747b', '#22242a', '#7a1f2b', '#1f3f7a', '#0f1114'] });
reg('suv', { len: 4.75, wid: 1.95, roofH: 1.8, wr: 0.39, ww: 0.27, wb: 2.85, gc: 0.42, belt: 1.17, top: 46, acc: 9.5, rack: true, wheels: W4(0.86, 1.45, 1.45), hy: 0.98, ty: 1.02, tail: 'tall', doors4: true, grille: [1.15, 0.24, 0.88], frame: true, taper: 0.07, tumble: 0.11,
  body: [[-2.32, 0.42], [2.28, 0.42], [2.38, 0.7], [2.3, 1.07], [1.15, 1.17], [-2.28, 1.17], [-2.38, 0.75]], cabin: [[1.1, 1.14], [0.55, 1.74], [-2.05, 1.74], [-2.3, 1.16]], roof: [-2.0, 0.5, 1.74],
  colors: ['#f2f2f0', '#16181c', '#6f747b', '#d9dbde', '#2a2f36', '#1d3b2f', '#0f1114'] });
/* low wedge: nose near the ground, cabin far forward, tall wing */
reg('sport', { len: 4.45, wid: 1.94, roofH: 1.14, wr: 0.34, ww: 0.3, wb: 2.65, gc: 0.2, belt: 0.8, top: 64, acc: 17, spoiler: true, exhaust: true, wheels: W4(0.85, 1.36, 1.38), hy: 0.42, ty: 0.7, head: 'pop', tail: 'bar', grille: [1.0, 0.07, 0.29], rim: '#2b2d33', spokes: 10, round: 0.09, taper: 0.17, tumble: 0.24,
  body: [[-2.2, 0.2], [2.22, 0.2], [2.27, 0.34], [2.05, 0.5], [0.7, 0.72], [-0.9, 0.84], [-2.1, 0.86], [-2.24, 0.62]], cabin: [[0.95, 0.67], [-0.05, 1.1], [-0.75, 1.1], [-1.5, 0.84]], roof: [-0.72, -0.1, 1.1],
  colors: ['#ff2e88', '#19c8c0', '#ff7a1a', '#f6d21c', '#f4f4f2', '#101216', '#7a3cf0', '#d21f2b', '#2f7df6'] });
/* long bonnet, fastback, chrome bumpers, four round lamps */
reg('muscle', { len: 4.85, wid: 1.92, roofH: 1.34, wr: 0.35, ww: 0.3, wb: 2.9, gc: 0.27, belt: 0.93, top: 60, acc: 14.5, chrome: true, scoop: true, exhaust: true, wheels: W4(0.85, 1.5, 1.42), hy: 0.68, ty: 0.74, head: 'quad', tail: 'tri', grille: [1.72, 0.2, 0.68], round: 0.11, taper: 0.08, tumble: 0.2,
  body: [[-2.4, 0.27], [2.38, 0.27], [2.43, 0.5], [2.4, 0.86], [0.5, 0.95], [-1.3, 0.97], [-2.36, 0.93], [-2.43, 0.6]], cabin: [[0.45, 0.93], [-0.2, 1.3], [-0.95, 1.3], [-2.0, 0.95]], roof: [-0.92, -0.24, 1.3],
  colors: ['#101216', '#101216', '#d21f2b', '#f47b12', '#1f3f9a', '#f4f4f2', '#5b2a86', '#1f6f46'] });
reg('pickup', { len: 5.3, wid: 1.98, roofH: 1.82, wr: 0.41, ww: 0.29, wb: 3.3, gc: 0.46, belt: 1.18, top: 44, acc: 9, bed: [-2.5, -0.85], wheels: W4(0.87, 1.68, 1.6), hy: 0.98, ty: 1.0, head: 'tall', tail: 'tall', doors4: true, grille: [1.3, 0.34, 0.9], frame: true, rim: '#4a4d54', spokes: 6, round: 0.12, taper: 0.05, tumble: 0.1,
  body: [[-2.6, 0.46], [2.55, 0.46], [2.65, 0.76], [2.6, 1.1], [1.3, 1.18], [-2.6, 1.18], [-2.65, 0.8]], cabin: [[1.25, 1.15], [0.78, 1.76], [-0.62, 1.76], [-0.78, 1.16]], roof: [-0.58, 0.72, 1.76],
  colors: ['#f2f2f0', '#f2f2f0', '#16181c', '#8a1f1f', '#3a5a7a', '#a9adb3', '#c9b58a'] });
/* upright old-style saloon in cab yellow, chrome bumpers, lit roof sign */
reg('taxi', { len: 4.5, wid: 1.8, roofH: 1.45, wr: 0.32, wb: 2.7, gc: 0.3, belt: 0.97, top: 46, acc: 9, sign: true, chrome: true, wheels: W4(0.8, 1.36, 1.36), hy: 0.72, ty: 0.8, tail: 'tall', doors4: true, grille: [0.95, 0.18, 0.72], frame: true, rim: '#3a3c41', spokes: 8, round: 0.1, taper: 0.06, tumble: 0.12,
  body: [[-2.2, 0.3], [2.18, 0.3], [2.25, 0.5], [2.22, 0.86], [1.0, 0.96], [-1.35, 0.98], [-2.2, 0.95], [-2.25, 0.6]], cabin: [[0.95, 0.94], [0.45, 1.42], [-0.9, 1.42], [-1.45, 0.96]], roof: [-0.86, 0.41, 1.42],
  colors: ['#f6c61c'] });
/* city bus */
(function () {
  const P = parts(), o = { len: 10.6, wid: 2.5, roofH: 3.15, wr: 0.5, ww: 0.3, wb: 6.2, gc: 0.45, belt: 1.5, top: 26, acc: 4.5, slow: 0.8, turnV: 4.6, circ: [4, 0, -4], wheels: [[1.08, 3.3], [-1.08, 3.3], [1.08, -2.9], [-1.08, -2.9]], colors: ['#f1f3f4', '#f1f3f4', '#12b5ad'] };
  P.paint.add(profile([[-5.2, 0.45], [5.2, 0.45], [5.3, 1.0], [5.25, 3.0], [5.0, 3.1], [-5.1, 3.1], [-5.25, 2.9]], 2.5, 0.08), I);
  for (const sx of [-1, 1]) { P.glass.add(box(0.05, 0.95, 9.3), M(sx * 1.26, 2.05, -0.2)); P.detail.add(box(0.03, 0.2, 10.2), M(sx * 1.262, 1.36, 0), col('#ff2e88')).add(box(0.03, 0.2, 10.2), M(sx * 1.262, 1.14, 0), col('#2de2e6')); }
  P.detail.add(cyl(0.6, 2.52, 12), M(0, 0.5, 3.3, 0, 0, Math.PI / 2), DARK).add(cyl(0.6, 2.52, 12), M(0, 0.5, -2.9, 0, 0, Math.PI / 2), DARK);
  P.glass.add(box(2.2, 1.25, 0.05), M(0, 1.95, 5.31)).add(box(2.0, 0.8, 0.05), M(0, 2.2, -5.24));
  P.detail.add(box(0.05, 2.1, 1.0), M(1.265, 1.5, 3.9), DARK).add(box(0.05, 2.1, 1.0), M(1.265, 1.5, -0.9), DARK).add(box(2.52, 0.3, 0.2), M(0, 0.6, 5.27), DARK).add(box(2.52, 0.3, 0.2), M(0, 0.6, -5.2), DARK).add(box(2.3, 0.1, 10), M(0, 3.14, 0), col('#e9e6df'));
  P.lamps.add(box(1.5, 0.28, 0.05), M(0, 2.82, 5.3), col('#ffd166'));
  for (const sx of [-1, 1]) P.lamps.add(box(0.3, 0.18, 0.06), M(sx * 0.9, 0.95, 5.32), HEAD).add(box(0.24, 0.3, 0.06), M(sx * 0.95, 1.1, -5.25), TAIL);
  if (PN.has('bus_ad.jpg')) { const am = new T.MeshBasicMaterial({ color: 0xffffff }), ag = new Merge(); for (const sx of [-1, 1]) ag.add(new T.PlaneGeometry(5.6, 0.9), M(sx * 1.275, 1.1, 0.6, 0, sx * Math.PI / 2, 0)); P.ad = [ag.geometry(), am]; PN.slot('bus_ad.jpg', t => { am.map = t; am.needsUpdate = true; }); }
  reg('bus', o, P); if (P.ad) TYPES.bus.parts.push(['ad', P.ad[0], P.ad[1]]);
})();

/* motorbike: two wheels, the rider stays in view (seat: height and how far back he sits) */
(function () {
  const P = parts(), R = Math.PI / 2, o = { len: 2.05, wid: 0.78, roofH: 1.12, wr: 0.32, ww: 0.15, wb: 2.2, gc: 0.2, belt: 0.95, top: 60, acc: 16, bike: true, seat: [0.95, -0.36], hy: 0.8, ty: 0.89, rim: '#1d1e22', spokes: 6, circ: [0.5, -0.5], wheels: [[0, 0.72], [0, -0.7]], colors: ['#d21f2b'] };
  P.paint.add(profile([[-0.14, 0.8], [0.0, 0.98], [0.36, 1.0], [0.62, 0.96], [0.84, 0.82], [0.88, 0.7], [0.78, 0.56], [0.5, 0.46], [0.3, 0.44], [0.22, 0.62], [-0.1, 0.66]], 0.36, 0.06, 0.05), I);   /* tank and nose fairing */
  P.paint.add(profile([[-0.98, 0.92], [-0.6, 0.8], [-0.14, 0.78], [-0.14, 0.67], [-0.6, 0.69], [-0.96, 0.84]], 0.25, 0.04, 0.03), I);                                                                  /* tail */
  P.paint.add(box(0.15, 0.035, 0.42), M(0, 0.67, 0.72, -0.12), null).add(box(0.14, 0.03, 0.3), M(0, 0.7, -0.74, 0.2), null);            /* mudguards */
  P.paint.add(profile([[-0.16, 0.24], [0.4, 0.22], [0.52, 0.4], [-0.1, 0.36]], 0.26, 0.03, 0.03), I);                                   /* belly pan */
  P.detail.add(box(0.28, 0.3, 0.5), M(0, 0.5, 0.06), DARK).add(box(0.2, 0.2, 0.3), M(0, 0.56, -0.02, 0.5), SILVER);                     /* engine */
  P.detail.add(box(0.25, 0.05, 0.46), M(0, 0.815, -0.36, -0.03), col('#0c0c0e')).add(box(0.2, 0.04, 0.26), M(0, 0.9, -0.74, 0.2), col('#0c0c0e'));   /* seat, pillion pad */
  for (const sx of [-1, 1]) {
    P.detail.add(box(0.045, 0.72, 0.055), M(sx * 0.11, 0.66, 0.62, -0.36), SILVER);                                                      /* forks */
    P.detail.add(box(0.045, 0.06, 0.66), M(sx * 0.1, 0.36, -0.4, 0.06), DARK);                                                           /* swing arm */
    P.detail.add(box(0.04, 0.04, 0.6), M(sx * 0.1, 0.62, -0.46, -0.3), DARK);                                                            /* frame under the tail */
    P.detail.add(box(0.13, 0.04, 0.04), M(sx * 0.3, 1.04, 0.36), col('#0c0c0e'));                                                        /* grips */
    P.detail.add(box(0.1, 0.02, 0.06), M(sx * 0.18, 0.3, -0.14), SILVER);                                                                /* foot pegs */
    P.detail.add(box(0.03, 0.07, 0.1), M(sx * 0.33, 1.13, 0.42, -0.3), DARK);                                                            /* mirrors */
  }
  P.detail.add(box(0.5, 0.03, 0.03), M(0, 1.04, 0.36), SILVER).add(cyl(0.05, 0.66, 10), M(0.17, 0.42, -0.52, R + 0.12), SILVER).add(cyl(0.062, 0.2, 10), M(0.17, 0.46, -0.84, R + 0.12), DARK);
  P.detail.add(box(0.16, 0.1, 0.02), M(0, 0.66, -1.0), PLATE_W);
  P.glass.add(box(0.28, 0.2, 0.02), M(0, 1.07, 0.6, -0.75));
  P.lamps.add(box(0.19, 0.08, 0.04), M(0, 0.8, 0.865), HEAD).add(box(0.13, 0.045, 0.04), M(0, 0.89, -0.975), TAIL);
  reg('bike', o, P);
})();

/* ---------- car records ---------- */
const cars = [];
function mk(type) { const t = TYPES[type], c = { id: cars.length, t, type, inst: t.cars.length, x: 0, y: 0, z: 0, th: 0, v: 0, vx: 0, vz: 0, pitch: 0, roll: 0, steer: 0, color: col(pick(t.colors)), mode: 'parked', ai: null, len: t.len, wid: t.wid, fvx: 0, fvz: 0, fw: 0, honkT: -9 }; t.cars.push(c); cars.push(c); return c; }
const lanePos = (a, out) => { const off = -LANE[a.lane]; out.x = sLine(a.i) + a.dx * a.s + a.dz * off; out.z = sLine(a.j) + a.dz * a.s - a.dx * off; };
function spawnAI(c) {
  for (let tries = 0; tries < 40; tries++) {
    const alongX = rnd() < 0.5, d = rnd() < 0.5 ? 1 : -1, line = Math.floor(rnd() * (N + 1)), from = d > 0 ? Math.floor(rnd() * N) : 1 + Math.floor(rnd() * N);
    const a = { i: alongX ? from : line, j: alongX ? line : from, dx: alongX ? d : 0, dz: alongX ? 0 : d, s: rr(RI + 7, PITCH - RI - 14), lane: c.type === 'bus' || rnd() < 0.45 ? 1 : 0, turn: null, next: null, cruise: rr(9, 14.5) * (c.t.slow || 1), wait: 0, ghost: 0 };
    lanePos(a, c); if (cars.some(o => o !== c && o.ai && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 12)) continue;
    c.ai = a; c.mode = 'ai'; c.th = Math.atan2(a.dx, a.dz); c.v = a.cruise * 0.8; return;
  }
}
[['hatch', 18], ['sedan', 20], ['suv', 15], ['sport', 10], ['muscle', 9], ['pickup', 10], ['taxi', 12], ['bus', 5]].forEach(e => { for (let k = 0; k < e[1]; k++) spawnAI(mk(e[0])); });
(function () {                                                           /* parked cars along the kerbs */
  const kinds = ['hatch', 'hatch', 'sedan', 'sedan', 'suv', 'suv', 'sport', 'muscle', 'pickup'];
  for (let line = 0; line <= N; line++) for (let seg = 0; seg < N; seg++) for (const alongX of [true, false]) for (const d of [1, -1]) for (let s = RI + 10; s < PITCH - RI - 10; s += 6.5) {
    if (rnd() > 0.021) continue;
    const c = mk(pick(kinds)), dx = alongX ? d : 0, dz = alongX ? 0 : d, i = alongX ? (d > 0 ? seg : seg + 1) : line, j = alongX ? line : (d > 0 ? seg : seg + 1);
    c.x = sLine(i) + dx * s - dz * PARK; c.z = sLine(j) + dz * s + dx * PARK; c.th = Math.atan2(dx, dz);
  }
  /* a sports car waiting at the kerb below the start roof */
  const h = mk('sport'), sp = C.spawn, j = Math.round((sp.z + HALF) / PITCH); h.x = sp.x; h.z = sLine(j) + PARK; h.th = Math.PI / 2; h.color = col('#ff2e88'); C.startCar = h;
  for (const o of cars) if (o !== h && o.mode === 'parked' && Math.abs(o.x - h.x) < 7 && Math.abs(o.z - h.z) < 3) { o.x += 9; }
  /* your own cars and bike, in the garage at home, noses to the street */
  if (C.HOME && C.HOME.on) for (const e of C.HOME.cars) { const c = mk(e[0]); c.x = C.HOME.fx - e[2]; c.z = C.HOME.cz + e[1]; c.y = 0.26; c.th = -Math.PI / 2; c.color = col(e[3]); c.home = true; }
})();

/* ---------- instanced meshes ---------- */
const dummy = new T.Object3D(); dummy.rotation.order = 'YXZ';
Object.keys(TYPES).forEach(k => {
  const t = TYPES[k], n = t.cars.length; t.meshes = [];
  t.wheelSets = [{ im: new T.InstancedMesh(t.wheelGeo, detailMat, n * t.wheels.length), per: t.wheels.length, at: t.wheels.map(w => [w[0], t.wr, w[1]]) }]; t.wheelSets.forEach(ws => { ws.im.frustumCulled = false; ws.im.castShadow = true; scene.add(ws.im); });
  const all = t.parts;
  all.forEach(p => { const im = new T.InstancedMesh(p[1], p[2], n); im.frustumCulled = false; im.castShadow = p[0] === 'paint' || p[0] === 'detail'; im.receiveShadow = p[0] === 'paint'; if (p[0] === 'paint') t.cars.forEach(c => im.setColorAt(c.inst, c.color)); scene.add(im); t.meshes.push(im); });
});
/* a soft pool that fades out at every edge, in place of a hard-edged patch */
const beamTex = (function () { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), d = g.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const u = (x - 31.5) / 32, v = y / 127, a = Math.max(0, 1 - u * u * (1.6 - v * 0.5)) * Math.pow(Math.sin(Math.min(1, v * 1.15) * Math.PI), 1.4) * (0.4 + 0.6 * (1 - v)), i = (y * 64 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = Math.round(255 * Math.min(1, a * a * 1.6)); } g.putImageData(d, 0, 0); return new T.CanvasTexture(c); })();
const beamMat = new T.MeshBasicMaterial({ color: col('#fff0c8'), map: beamTex, transparent: true, opacity: 0.34, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const beamGeo = new T.PlaneGeometry(5.2, 17); beamGeo.rotateX(-Math.PI / 2); beamGeo.translate(0, 0.06, 10.2);
const beams = new T.InstancedMesh(beamGeo, beamMat, cars.length); beams.frustumCulled = false; beams.visible = false; scene.add(beams);
/* a soft dark patch under every car, so they sit on the road even where the sun shadow does not reach */
const shadeTex = (function () { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.shadowColor = '#000'; g.shadowBlur = 11; g.fillStyle = '#000'; g.fillRect(15, 18, 34, 92); g.fillRect(15, 18, 34, 92); return new T.CanvasTexture(c); })();
const shadeGeo = new T.PlaneGeometry(1, 1); shadeGeo.rotateX(-Math.PI / 2);
const shadeMat = new T.MeshBasicMaterial({ map: shadeTex, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const shades = new T.InstancedMesh(shadeGeo, shadeMat, cars.length); shades.frustumCulled = false; scene.add(shades);
/* sun shadows of modelled traffic come from a plain car-shaped block, not from the detailed body: the shadow looks the same and costs a thousandth as much */
const hullGeo = (function () { const a = new T.BoxGeometry(0.9, 0.52, 0.95).toNonIndexed(); a.translate(0, 0.38, 0); const b = new T.BoxGeometry(0.8, 0.4, 0.5).toNonIndexed(); b.translate(0, 0.8, -0.04); const g = new T.BufferGeometry(), pa = a.attributes.position.array, pb = b.attributes.position.array, out = new Float32Array(pa.length + pb.length); out.set(pa); out.set(pb, pa.length); g.setAttribute('position', new T.BufferAttribute(out, 3)); return g; })();
const hulls = new T.InstancedMesh(hullGeo, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), cars.length); hulls.frustumCulled = false; hulls.castShadow = true; scene.add(hulls);
/* the driven car's headlights: one real light on the road ahead, plus glows on the lamps */
const headLight = new T.SpotLight(col('#fff0d2'), 0, 80, 0.86, 1, 1.5); scene.add(headLight, headLight.target);
const flareTex = (function () { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
let lightsMode = 'auto';
const lightsOn = () => lightsMode === 'on' || (lightsMode === 'auto' && PN.sky && PN.sky.lamps > 0);
let beamK = 0.34;
PN.slot('headlight.png', t => { t.flipY = false; t.needsUpdate = true; beamMat.map = t; beamMat.color.setRGB(1, 1, 1); beamMat.needsUpdate = true; beamK = 0.42; if (PN.sky) beamMat.opacity = beamK * (PN.sky.lamps || 0); });   /* a photo of real beams on tarmac */
PN.onSky(p => { beams.visible = p.lamps > 0; beamMat.opacity = beamK * p.lamps; });
const wLoc = new T.Matrix4(), wMat = new T.Matrix4();
const spinStep = (v, r, dt) => clamp(v / r * dt, -0.2, 0.2);   /* past this the spokes strobe on screen and seem to stand still or run backwards */
let near = null, nearT = 0;   /* the car close to you on foot, drawn with its full-detail model */
function sync(c) {
  const hide = c.mode === 'hero' || c === near;
  dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(c.pitch, c.th, c.roll);
  if (c.t.pack) {   /* modelled cars: remember where the car is; pack() draws only the ones in view */
    dummy.scale.setScalar(1); dummy.updateMatrix(); (c.mx || (c.mx = new T.Matrix4())).copy(dummy.matrix); c.hide = hide;
    dummy.scale.set(hide ? 0.0001 : c.wid, hide ? 0.0001 : c.t.roofH, hide ? 0.0001 : c.len); dummy.updateMatrix(); hulls.setMatrixAt(c.id, dummy.matrix);
  } else {
  dummy.scale.setScalar(0.0001); dummy.updateMatrix(); hulls.setMatrixAt(c.id, dummy.matrix);
  dummy.scale.setScalar(hide ? 0.0001 : 1); dummy.updateMatrix();
  for (const m of c.t.meshes) m.setMatrixAt(c.inst, dummy.matrix); c.t.dirty = true;
  for (const ws of c.t.wheelSets) for (let i = 0; i < ws.at.length; i++) { const a = ws.at[i]; wLoc.makeRotationX(c.spin || 0); wLoc.elements[12] = a[0]; wLoc.elements[13] = a[1]; wLoc.elements[14] = a[2]; wMat.multiplyMatrices(dummy.matrix, wLoc); ws.im.setMatrixAt(ws.per > 1 ? c.inst * ws.per + i : c.inst, wMat); }
  }
  dummy.rotation.set(0, c.th, 0); dummy.scale.setScalar(c.mode === 'parked' ? 0.0001 : 1); dummy.updateMatrix(); beams.setMatrixAt(c.id, dummy.matrix);
  dummy.position.y = c.y + 0.035; dummy.scale.set(c.wid * 1.55, 1, c.len * 1.28); dummy.updateMatrix(); shades.setMatrixAt(c.id, dummy.matrix);
}
cars.forEach(sync);
/* draw only the modelled cars the camera can see: the rest of the city's traffic is skipped instead of being sent to the graphics card every frame */
const packF = new T.Frustum(), packM = new T.Matrix4(), packS = new T.Sphere();
function pack(t) {
  const cam = PN.camera, cp = cam.position; let k = 0;
  packM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); packF.setFromProjectionMatrix(packM);
  for (const c of t.cars) {
    if (c.hide || !c.mx) continue;
    const dx = c.x - cp.x, dy = c.y - cp.y, dz = c.z - cp.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    packS.center.set(c.x, c.y + 0.6, c.z); packS.radius = 5 + d * 0.1;   /* generous, so a fast turn of the camera never shows a gap */
    if (d > 650 || !packF.intersectsSphere(packS)) continue;
    for (const m of t.meshes) { m.setMatrixAt(k, c.mx); if (m.instanceColor) m.setColorAt(k, c.color); }
    for (const ws of t.wheelSets) for (let i = 0; i < ws.at.length; i++) { const a = ws.at[i]; wLoc.makeRotationX(c.spin || 0); wLoc.elements[12] = a[0]; wLoc.elements[13] = a[1]; wLoc.elements[14] = a[2]; wMat.multiplyMatrices(c.mx, wLoc); ws.im.setMatrixAt(ws.per > 1 ? k * ws.per + i : k, wMat); }
    k++;
  }
  for (const m of t.meshes) { m.count = k; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  for (const ws of t.wheelSets) { ws.im.count = k * ws.per; ws.im.instanceMatrix.needsUpdate = true; }
  t.shown = k;
}

/* ---------- the full-detail model for the car you are standing next to ----------
   Traffic is drawn from a much lighter copy of each car. Up close that copy looks dented, so the nearest modelled car on foot borrows the detailed one. */
function showNear(c) {
  if (near === c) return;
  const old = near; near = c;
  if (old) { if ((!c || c.t !== old.t) && old.t.heroGroup && !(hero && hero.t === old.t)) old.t.heroGroup.visible = false; sync(old); }
  if (c) {
    const g = heroGroup(c.t); g.visible = true; g.paints.forEach(m => paintTo(m, c.color)); g.brake.visible = g.head.visible = g.tail.visible = false;
    for (const w of g.wheels) { w.rotation.y = 0; if (w.blur) w.blur.visible = false; }
    if (g.lampMats) for (const l of g.lampMats) l.m.emissiveIntensity = l.head ? 0.06 : 0.22;
    g.position.set(c.x, c.y, c.z); g.rotation.set(c.pitch || 0, c.th, c.roll || 0); sync(c);
  }
}
function nearStep(dt) {
  nearT -= dt;
  if (nearT <= 0) {
    nearT = 0.2; let best = null, bd = 24 * 24; const p = PN.camera.position;
    if (!hero) for (const c of cars) { if (!c.t.model) continue; const dx = c.x - p.x, dz = c.z - p.z, d = dx * dx + dz * dz - (c === near ? 90 : 0); if (d < bd) { bd = d; best = c; } }   /* the current one is favoured, so two cars side by side do not swap back and forth */
    showNear(best);
  }
  if (near) { const g = near.t.heroGroup; g.position.set(near.x, near.y, near.z); g.rotation.set(near.pitch || 0, near.th, near.roll || 0); for (const w of g.wheels) w.children[0].rotation.x = near.spin || 0; }
}

/* ---------- traffic AI ---------- */
function chooseNext(a, t) {
  const ni = a.i + a.dx, nj = a.j + a.dz, opts = [[a.dx, a.dz, t.name === 'bus' ? 6 : 3, true], [a.dz, -a.dx, 1.3, false], [-a.dz, a.dx, 1.3, false]].filter(o => { const x = ni + o[0], z = nj + o[1]; return x >= 0 && x <= N && z >= 0 && z <= N; });
  let tot = opts.reduce((s, o) => s + o[2], 0), x = rnd() * tot, ch = opts[0]; for (const o of opts) { x -= o[2]; if (x <= 0) { ch = o; break; } }
  a.next = { dx: ch[0], dz: ch[1], straight: ch[3] };
}
function aiStep(c, dt, clock) {
  const a = c.ai, t = c.t, end = PITCH - RI, tv = t.turnV || 6.5; let target = a.cruise, blocker = null;
  if (a.turn) { if (!a.turn.straight) target = Math.min(target, tv); }
  else {
    if (!a.next) chooseNext(a, t);
    const sStop = end - 5.6 - c.len / 2, sig = C.signalState(a.i + a.dx, a.j + a.dz, a.dx !== 0, clock);
    if (sig !== 1 && a.s < sStop + 0.8) { const gap = sStop - a.s; target = Math.min(target, gap <= 0.25 ? 0 : Math.sqrt(10 * gap) * 0.9 + 0.3); }
    if (!a.next.straight) { const gap = end - a.s; if (gap < 16) target = Math.min(target, tv + gap * 0.45); }
  }
  const hx = Math.sin(c.th), hz = Math.cos(c.th); let lim = 1e9;
  if (a.ghost > 0) a.ghost -= dt;
  else {
    for (const o of cars) {
      if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) + Math.abs(dz) > 36) continue;
      const fwd = dx * hx + dz * hz; if (fwd <= 0) continue; if (Math.abs(dx * hz - dz * hx) > (c.wid + o.wid) / 2 + 0.35) continue;
      const gap = fwd - (c.len + o.len) / 2, l = gap <= 1.2 ? 0 : Math.sqrt(12 * (gap - 1.2)); if (l < lim) { lim = l; blocker = o; }
    }
    const pl = PN.player;
    if (pl && pl.mode === 'foot' && pl.pos.y < 1.6) {
      const dx = pl.pos.x - c.x, dz = pl.pos.z - c.z, fwd = dx * hx + dz * hz;
      if (fwd > 0 && fwd < 30 && Math.abs(dx * hz - dz * hx) < c.wid / 2 + 0.7) { const gap = fwd - c.len / 2 - 0.4, l = gap <= 1 ? 0 : Math.sqrt(12 * (gap - 1)); if (l < lim) { lim = l; blocker = pl; } }
    }
  }
  target = Math.min(target, lim);
  if (c.v < target) c.v = Math.min(target, c.v + (t.name === 'bus' ? 2 : 3.2) * dt); else c.v = Math.max(target, c.v - 9 * dt);
  if (c.v < 0.25 && lim < 0.5) {
    a.wait += dt; const human = blocker === PN.player || (blocker && blocker.mode === 'hero');
    if (human && a.wait > 2.2 && clock - c.honkT > 3.5) { c.honkT = clock; if (PN.audio) PN.audio.honk(c.x, c.z, t.name); }
    if (!human && a.wait > 5) { a.ghost = 2.2; a.wait = 0; }
  } else a.wait = 0;
  const d = c.v * dt;
  if (a.turn) {
    const u = a.turn; u.u += d / u.len;
    if (u.u >= 1) { a.i += a.dx; a.j += a.dz; a.dx = u.ndx; a.dz = u.ndz; a.s = RI; a.turn = null; a.next = null; lanePos(a, c); c.th = Math.atan2(a.dx, a.dz); }
    else { const k = u.u, m = 1 - k; c.x = m * m * u.p0[0] + 2 * m * k * u.p1[0] + k * k * u.p2[0]; c.z = m * m * u.p0[1] + 2 * m * k * u.p1[1] + k * k * u.p2[1]; c.th = Math.atan2(m * (u.p1[0] - u.p0[0]) + k * (u.p2[0] - u.p1[0]), m * (u.p1[1] - u.p0[1]) + k * (u.p2[1] - u.p1[1])); }
  } else {
    a.s += d;
    if (a.s >= end) {
      const n = a.next, nx = sLine(a.i + a.dx), nz = sLine(a.j + a.dz), off = -LANE[a.lane], l1x = a.dz, l1z = -a.dx, l2x = n.dz, l2z = -n.dx;
      const p0 = [nx - a.dx * RI + l1x * off, nz - a.dz * RI + l1z * off], p2 = [nx + n.dx * RI + l2x * off, nz + n.dz * RI + l2z * off];
      const p1 = n.straight ? [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] : [nx + (l1x + l2x) * off, nz + (l1z + l2z) * off];
      const len = (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) * (n.straight ? 1 : 0.88);
      a.turn = { p0, p1, p2, u: 0, len, ndx: n.dx, ndz: n.dz, straight: n.straight }; c.x = p0[0]; c.z = p0[1];
    } else { lanePos(a, c); c.th = Math.atan2(a.dx, a.dz); }
  }
  c.vx = Math.sin(c.th) * c.v; c.vz = Math.cos(c.th) * c.v;
}

/* ---------- the car the player drives ---------- */
let hero = null; const HERO_MATS = {};
/* lacquered paint mirrors the sky. Dark colours get less of it, or black turns silver */
/* dark paint mirrors much less of the sky, or black would read as grey in daylight */
function paintTo(m, c) { m.color.copy(c); if (m.clearcoat) m.envMapIntensity = lerp(0.09, 1.1, clamp(Math.max(c.r, c.g, c.b) * 4, 0, 1)); }
/* what a fast wheel looks like: the spokes smear into a soft grey disc */
const blurGeo = new T.CircleGeometry(0.7, 28), blurMat = (function () { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, 'rgba(70,72,78,.95)'); r.addColorStop(0.22, 'rgba(96,99,106,.9)'); r.addColorStop(0.8, 'rgba(60,62,68,.85)'); r.addColorStop(1, 'rgba(40,42,46,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(150,154,162,.35)'; for (const rr of [18, 30, 41, 52]) { g.lineWidth = 2.5; g.beginPath(); g.arc(64, 64, rr, 0, 7); g.stroke(); } return new T.MeshStandardMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, roughness: 0.45, metalness: 0.5, envMapIntensity: 0.4 }); })();
function heroGroup(t) {
  if (t.heroGroup) return t.heroGroup;
  const g = new T.Group(); g.rotation.order = 'YXZ'; g.paints = [];
  const part = (parent, geo, mat, paint, shadow) => { const m = new T.Mesh(geo, mat); if (paint) g.paints.push(mat); m.castShadow = shadow; m.receiveShadow = paint; parent.add(m); return m; };
  if (t.model) {
    g.lampMats = []; const mp = (parent, p) => { const m = part(parent, p.geo, p.mat.clone(), p.paint, p.paint || /gloss|carbon|tyre|rim/.test(p.mat.name)); if (p.lamp) g.lampMats.push({ m: m.material, head: p.lamp === 'head' }); };
    t.model.body.forEach(p => mp(g, p));
    g.wheels = t.model.wheels.map(w => { const piv = new T.Group(), spin = new T.Group(); piv.position.set(w.x, w.y, w.z); w.parts.forEach(p => mp(spin, p)); piv.add(spin); piv.front = w.front; piv.r = w.r; g.add(piv); return piv; });
  } else {
    t.parts.forEach(p => part(g, p[1], p[0] === 'paint' ? paintMat.clone() : HERO_MATS[p[0]] || (HERO_MATS[p[0]] = p[2].clone()), p[0] === 'paint', p[0] === 'paint' || p[0] === 'detail'));
    g.wheels = t.wheels.map(w => { const piv = new T.Group(); piv.position.set(w[0], t.wr, w[1]); const m = new T.Mesh(t.wheelGeo, HERO_MATS.detail || (HERO_MATS.detail = detailMat.clone())); m.castShadow = true; piv.add(m); piv.front = w[1] > 0; piv.r = t.wr; g.add(piv); return piv; });
  }
  g.wheels.forEach((w, i) => { const hw = t.model ? t.model.wheels[i].hw : (t.ww || 0.22) / 2, sx = w.position.x > 0 ? 1 : -1, d = new T.Mesh(blurGeo, blurMat.clone()); d.scale.setScalar(w.r); d.position.x = sx * (hw * 0.9); d.rotation.y = sx * Math.PI / 2; d.visible = false; d.renderOrder = 2; w.add(d); w.blur = d; });
  const bg = new Merge(), by = t.model ? (t.model.tail ? t.model.tail.y : t.roofH * 0.52) : t.ty || t.belt - (t.name === 'bus' ? 0.4 : 0.14), hy = t.model ? (t.model.head ? t.model.head.y : by) : t.hy || by;
  for (const sx of [-1, 1]) bg.add(new T.PlaneGeometry(0.5, 0.26), M(sx * (t.wid / 2 - 0.27), by, -t.len / 2 - 0.09, 0, Math.PI, 0));
  g.brake = new T.Mesh(bg.geometry(), new T.MeshBasicMaterial({ color: col('#ff2414'), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); g.brake.visible = false; g.add(g.brake);
  const hg = new Merge(), tg = new Merge();
  for (const sx of [-1, 1]) { hg.add(new T.PlaneGeometry(1.1, 1.1), M(sx * (t.wid / 2 - 0.3), hy, t.len / 2 + 0.06)); tg.add(new T.PlaneGeometry(0.5, 0.32), M(sx * (t.wid / 2 - 0.27), by, -t.len / 2 - 0.07, 0, Math.PI, 0)); }
  const glow = c2 => new T.MeshBasicMaterial({ map: flareTex, color: col(c2), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  g.head = new T.Mesh(hg.geometry(), glow('#fff3da')); g.tail = new T.Mesh(tg.geometry(), glow('#ff1d10')); g.head.visible = g.tail.visible = false; g.add(g.head, g.tail);
  scene.add(g); t.heroGroup = g; return g;
}

/* ---------- swap a car type's built-in body for a .glb model ---------- */
function useModel(t, gltf, opt, lod) {
  const model = gltf.scene; model.rotation.y = (opt.rotate || 0) * Math.PI / 180; model.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(model), size = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3());
  if (!(size.z > 0)) throw new Error('the model has no visible meshes');
  const k = t.len / size.z, norm = new T.Matrix4().makeScale(k, k, k).multiply(new T.Matrix4().makeTranslation(-ctr.x, -box.min.y + (opt.lift === undefined ? 0.045 : opt.lift) / k, -ctr.z));
  const into = (map, mat, geo, m) => { let e = map.get(mat); if (!e) { e = new Merge(); map.set(mat, e); } e.add(geo, m); };
  /* sort a model's meshes: everything, the body alone, and each wheel. Also note where its lamps are */
  const gather = root => {
    const mm = new T.Matrix4(), all = new Map(), body = new Map(), wheels = new Map(), lamps = { head: new T.Box3(), tail: new T.Box3() };
    const wheelOf = o => { let hit = null; for (let n = o; n && n !== root; n = n.parent) if (/wheel|tyre|tire/i.test(n.name)) hit = n; return hit; };
    root.traverse(o => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const geo = o.geometry.attributes.normal ? o.geometry : (o.geometry.computeVertexNormals(), o.geometry), mat = Array.isArray(o.material) ? o.material[0] : o.material, w = wheelOf(o);
      mm.multiplyMatrices(norm, o.matrixWorld); into(all, mat, geo, mm);
      const lk = lampKind(mat); if (lk) lamps[lk].union(new T.Box3().setFromBufferAttribute(geo.attributes.position).applyMatrix4(mm));
      if (w) { if (!wheels.has(w)) wheels.set(w, new Map()); into(wheels.get(w), mat, geo, mm); } else into(body, mat, geo, mm);
    });
    return { all, body, wheels, lamps };
  };
  const A = gather(model); let L = A;
  if (lod) { lod.scene.rotation.y = model.rotation.y; lod.scene.updateMatrixWorld(true); L = gather(lod.scene); }
  const decal = Array.from(A.all.keys()).some(m => /^gloss/.test(m.name || ''));   /* this model's paint is stripes laid over a black body */
  const isPaint = m => /paint|body|exterior/i.test(m.name || ''), flat = m => { m = m.clone(); m.vertexColors = false; return m; };
  const list = (map, far) => Array.from(map, e => { const paint = isPaint(e[0]), mat = flat(e[0]); if (paint) { mat.color.setRGB(1, 1, 1); mat.envMapIntensity = mat.clearcoat ? 0.6 : 1.2; } else if (mat.clearcoat) mat.envMapIntensity = 0.28;
    /* black gloss: a mirror-smooth coat, so the sun is a small glint instead of a grey sheen over the whole panel */
    if (/^gloss/.test(mat.name || '')) { mat.color.setRGB(0.004, 0.004, 0.005); mat.roughness = 0.1; mat.clearcoatRoughness = 0.03; mat.envMapIntensity = 0.07; }
    if (paint && decal) { mat.roughness = 0.14; mat.clearcoatRoughness = 0.04; mat.metalness = 0.2; }
    if (paint && opt.oneColor && opt.color) { const k = col(opt.color); mat.envMapIntensity = lerp(0.09, 0.6, clamp(Math.max(k.r, k.g, k.b) * 4, 0, 1)); }
    /* carbon fibre that the file marks as bare metal would mirror the whole sky and read as pale grey */
    if (!paint && mat.map && mat.metalness > 0.8 && !mat.clearcoat && !lampKind(e[0])) { mat.metalness = 0.3; mat.roughness = 0.34; mat.envMapIntensity = 0.3; }
    /* the lighter copy used for distant cars has coarser panels: a softer shine keeps them from glinting facet by facet */
    if (far && mat.clearcoat) { mat.roughness = Math.max(mat.roughness, 0.34); mat.clearcoatRoughness = 0.16; }
    if (paint && decal) { mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -6; } return { geo: e[1].geometry(), mat, paint, lamp: lampKind(e[0]) }; });
  const wheelList = src => { const out = []; src.wheels.forEach(map => {
    const parts = list(map), bb = new T.Box3(); parts.forEach(p => { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); });
    const c = bb.getCenter(new T.Vector3()); parts.forEach(p => p.geo.translate(-c.x, -c.y, -c.z));
    out.push({ x: c.x, y: c.y, z: c.z, r: (bb.max.y - bb.min.y) / 2, hw: (bb.max.x - bb.min.x) / 2, front: c.z > 0, parts });
  }); return out; };
  const wl = wheelList(A), wlT = L === A ? wl : wheelList(L), split = wlT.length >= 2;
  const spot = b => b.isEmpty() ? null : { x: Math.max(0.2, b.max.x - (b.max.x - b.min.x) * 0.14), y: (b.min.y + b.max.y) / 2 };
  t.model = { inst: list(split ? L.body : L.all, !!lod), body: list(A.body), wheels: wl, painted: Array.from(A.all.keys()).some(isPaint), head: spot(A.lamps.head), tail: spot(A.lamps.tail) };
  t.wid = size.x * k; t.roofH = size.y * k; t.cars.forEach(c => { c.wid = t.wid; });
  if (opt.color && C.startCar && C.startCar.t === t) { C.startCar.color = col(opt.color); if (hero === C.startCar) hero.color = C.startCar.color; }
  if (opt.color && opt.oneColor) { const cc = col(opt.color); t.cars.forEach(c => { c.color = cc; }); }   /* every car of this model wears the one colour */
  t.wheelSets.forEach(ws => scene.remove(ws.im)); t.wheelSets = [];
  if (split) wlT.forEach(w => w.parts.forEach(p => { const im = new T.InstancedMesh(p.geo, p.mat, t.cars.length); im.frustumCulled = false; im.castShadow = false; scene.add(im); t.wheelSets.push({ im, per: 1, at: [[w.x, w.y, w.z]] }); }));
  if (wlT[0]) t.wr = wlT[0].r;
  t.meshes.forEach(m => { scene.remove(m); }); t.meshes = t.model.inst.map(p => {
    const im = new T.InstancedMesh(p.geo, p.mat, t.cars.length); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = p.paint;
    if (p.paint) t.cars.forEach(c => im.setColorAt(c.inst, c.color)); scene.add(im); return im;
  });
  if (near && near.t === t) near = null;
  t.pack = true; t.wheelSets.forEach(ws => { ws.im.castShadow = false; });
  t.cars.forEach(sync); lampLevel(t);
  if (t.heroGroup) { scene.remove(t.heroGroup); t.heroGroup = null; if (hero && hero.t === t) { const g = heroGroup(t); g.paints.forEach(m => paintTo(m, hero.color)); } }
}
/* lamps on a model are found by material name. Traffic lamps follow the time of day; the driven car's follow its switch and brake */
function lampKind(m) { const n = (m && m.name) || ''; return /lamp_head|headl/i.test(n) ? 'head' : /lamp_tail|taill|brake/i.test(n) ? 'tail' : null; }
let lampSky = 0;
function lampLevel(t) { if (t.model) t.model.inst.forEach(p => { if (p.lamp) p.mat.emissiveIntensity = p.lamp === 'head' ? 0.08 + 2.6 * lampSky : 0.25 + 1.3 * lampSky; }); }
PN.onSky(p => { lampSky = p.lamps || 0; Object.keys(TYPES).forEach(k => lampLevel(TYPES[k])); });
function circles(c, out) { const offs = c.t.circ || [c.len * 0.27, -c.len * 0.27], fx = Math.sin(c.th), fz = Math.cos(c.th); out.length = 0; for (const o of offs) out.push(c.x + fx * o, c.z + fz * o); return c.wid / 2 + 0.12; }
const cA = [], cB = [];
const GEARS = [0.17, 0.3, 0.45, 0.62, 0.8, 1], GMUL = [1, 0.74, 0.56, 0.43, 0.34, 0.27]; let shiftAsk = 0;
function heroStep(dt, inp) {
  const c = hero, t = c.t;
  let fx = Math.sin(c.th), fz = Math.cos(c.th), vf = c.vx * fx + c.vz * fz;
  const ms = lerp(0.6, 0.09, clamp(Math.abs(vf) / 38, 0, 1));
  c.steer = damp(c.steer, inp.steer * ms, inp.steer ? 6 : 10, dt);
  const yawRate = -(vf / t.wb) * Math.tan(c.steer); c.th += yawRate * dt;
  fx = Math.sin(c.th); fz = Math.cos(c.th); const rx = -fz, rz = fx;
  vf = c.vx * fx + c.vz * fz; let vl = c.vx * rx + c.vz * rz; const v0 = vf;
  c.thr = damp(c.thr || 0, inp.gas, inp.gas ? 5 : 9, dt);                                   /* pedal travel, so power comes in progressively */
  /* gearbox: six ratios. Each gear pulls hardest in the middle of its rev range and runs out at its own top speed */
  if (!c.gear) { c.gear = 1; c.rev = 0; c.shiftT = 0; }
  const gv = g => GEARS[g - 1] * t.top; c.shiftT = Math.max(0, c.shiftT - dt);
  if (shiftAsk) { if (shiftAsk === 9) { c.manual = !c.manual; } else { c.manual = true; const g2 = clamp(c.gear + shiftAsk, 1, GEARS.length); if (g2 !== c.gear) { c.gear = g2; c.shiftT = 0.16; if (PN.audio && PN.audio.shift) PN.audio.shift(); } } shiftAsk = 0; }
  if (!c.manual && c.shiftT <= 0) {
    if (c.gear < GEARS.length && inp.gas > 0 && vf > gv(c.gear) * 0.95) { c.gear++; c.shiftT = 0.15; if (PN.audio && PN.audio.shift) PN.audio.shift(); }
    else if (c.gear > 1 && vf < gv(c.gear - 1) * 0.62) { c.gear--; c.shiftT = 0.07; }
  }
  const rr = Math.abs(vf) / gv(c.gear), pull = rr >= 1 ? 0 : (0.62 + rr - 0.75 * rr * rr) * (c.gear === 1 ? 1 : clamp(0.3 + rr * 2.4, 0, 1)) * (c.shiftT > 0 ? 0 : 1);
  if (inp.gas > 0) vf += (vf < -0.5 ? 20 : t.acc * 1.12 * GMUL[c.gear - 1] * pull) * Math.max(0, c.thr) * dt;
  else if (inp.gas < 0) vf -= (vf > 0.8 ? 24 : t.acc * 0.55 * (1 - clamp(-vf / (t.top * 0.3), 0, 1))) * Math.max(0, -c.thr) * dt;
  if (rr > 1 && vf > 0) vf -= Math.min(vf, (rr - 1) * 26 * dt);                                     /* over the limiter: the engine holds the car back */
  vf -= vf * Math.abs(vf) * (0.62 * t.acc * 1.12 * GMUL[GEARS.length - 1] * 0.87 / (t.top * t.top)) * dt;   /* air drag, sized so top gear just reaches top speed */
  if (!inp.gas) vf -= vf * 0.07 * dt; vf -= Math.sign(vf) * Math.min(Math.abs(vf), (inp.gas ? 0.25 : 0.9) * dt);
  c.rev = damp(c.rev, Math.abs(vf) < 0.4 && !inp.gas ? 0.1 : clamp(c.shiftT > 0 ? rr * 0.7 : Math.max(rr, inp.gas > 0 && c.gear === 1 ? 0.3 : 0.12), 0.1, 1), 14, dt);
  c.gearLabel = vf < -0.4 ? 'R' : Math.abs(vf) < 0.3 && !inp.gas ? 'N' : String(c.gear);
  if (inp.hand) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 11 * dt);
  const grip = inp.hand ? 1.5 : Math.abs(vl) > 5 ? 4.5 : 10; vl *= Math.exp(-grip * dt);
  c.slip = Math.abs(vl);
  c.vx = fx * vf + rx * vl; c.vz = fz * vf + rz * vl; c.x += c.vx * dt; c.z += c.vz * dt; c.v = vf;
  /* buildings and walls */
  let rad = circles(c, cA), hit = 0;
  for (let k = 0; k < cA.length; k += 2) {
    C.query(cA[k], cA[k + 1], rad + 1, b => {
      if (b.y1 < c.y + 0.7 || b.y0 > c.y + 1.3) return;
      const px = clamp(cA[k], b.x0, b.x1), pz = clamp(cA[k + 1], b.z0, b.z1); let nx = cA[k] - px, nz = cA[k + 1] - pz, d = Math.hypot(nx, nz), pen;
      if (d > 1e-4) { if (d >= rad) return; nx /= d; nz /= d; pen = rad - d; }
      else { const e = [cA[k] - b.x0, b.x1 - cA[k], cA[k + 1] - b.z0, b.z1 - cA[k + 1]], m = Math.min(e[0], e[1], e[2], e[3]); nx = m === e[0] ? -1 : m === e[1] ? 1 : 0; nz = m === e[2] ? -1 : m === e[3] ? 1 : 0; pen = m + rad; }
      c.x += nx * pen; c.z += nz * pen; for (let q = 0; q < cA.length; q += 2) { cA[q] += nx * pen; cA[q + 1] += nz * pen; }
      const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= nx * vn * 1.3; c.vz -= nz * vn * 1.3; hit = Math.max(hit, -vn); c.vx *= 0.97; c.vz *= 0.97; }
    });
  }
  /* other vehicles */
  for (const o of cars) {
    if (o === c) continue; if (Math.abs(o.x - c.x) + Math.abs(o.z - c.z) > 12) continue;
    const rb = circles(o, cB); rad = circles(c, cA);
    for (let k = 0; k < cA.length; k += 2) for (let q = 0; q < cB.length; q += 2) {
      let nx = cA[k] - cB[q], nz = cA[k + 1] - cB[q + 1]; const d = Math.hypot(nx, nz), pen = rad + rb - d; if (pen <= 0 || d < 1e-4) continue; nx /= d; nz /= d;
      const share = o.mode === 'parked' ? 0.5 : 1; c.x += nx * pen * share; c.z += nz * pen * share;
      const vn = (c.vx - o.vx) * nx + (c.vz - o.vz) * nz;
      if (vn < 0) {
        if (share === 1) { const on = o.vx * nx + o.vz * nz, cn = c.vx * nx + c.vz * nz, want = on * 0.6 + Math.min(-vn * 0.3, 3); c.vx += nx * (want - cn); c.vz += nz * (want - cn); }   /* a moving car shoves you, it does not fire you back */
        else { c.vx -= nx * vn * 0.75; c.vz -= nz * vn * 0.75; }
        hit = Math.max(hit, -vn); if (o.mode === 'parked') { o.fvx -= nx * vn * 0.45; o.fvz -= nz * vn * 0.45; o.fw += (rnd() - 0.5) * vn * 0.08; } }
      if (o.mode === 'parked') { o.x -= nx * pen * 0.5; o.z -= nz * pen * 0.5; sync(o); }
    }
  }
  if (hit > 2.5 && PN.audio) PN.audio.crash(hit);
  { const sp = Math.hypot(c.vx, c.vz), cap = t.top * 1.05; if (sp > cap) { c.vx *= cap / sp; c.vz *= cap / sp; } }
  c.z = clamp(c.z, -HALF - 150, HALF + 150); c.x = clamp(c.x, C.X_SEA + 2, HALF + 150);
  C.deckGuard(c);                                                                                      /* parapets on the raised roads */
  c.y = damp(c.y, C.groundY(c.x, c.z, c.y), 24, dt);
  c.slope = damp(c.slope || 0, -Math.atan((C.groundY(c.x + fx * 1.3, c.z + fz * 1.3, c.y + 0.6) - C.groundY(c.x - fx * 1.3, c.z - fz * 1.3, c.y + 0.6)) / 2.6), 9, dt);
  const acc = (c.v - v0) / dt;
  c.pitch = damp(c.pitch, clamp(-acc * 0.006, -0.05, 0.06), 5, dt); c.roll = damp(c.roll, t.bike ? clamp(-yawRate * vf * 0.034, -0.55, 0.55) : clamp(yawRate * vf * 0.006, -0.09, 0.09), t.bike ? 7 : 5, dt);   /* a car rolls out of a bend, a bike leans into it */
  const g = heroGroup(t); g.position.set(c.x, c.y, c.z); g.rotation.set(c.pitch + (c.slope || 0), c.th, c.roll);
  const blurK = clamp((Math.abs(vf) - 7) / 16, 0, 1) * 0.62;
  for (const w of g.wheels) { w.children[0].rotation.x += spinStep(vf, w.r, dt); if (w.front) w.rotation.y = -c.steer; if (w.blur) { w.blur.visible = blurK > 0.02; w.blur.material.opacity = blurK; } }   /* spin tops out, or fast spokes strobe and seem to turn backwards */
  g.brake.visible = inp.hand || (inp.gas < 0 && vf > 0.5);
  const lit = lightsOn(), hx = Math.sin(c.th), hz = Math.cos(c.th); g.head.visible = g.tail.visible = lit; if (g.lampMats) for (const l of g.lampMats) l.m.emissiveIntensity = l.head ? (lit ? 3.2 : 0.06) : g.brake.visible ? 3 : lit ? 1.5 : 0.22;
  headLight.intensity = lit ? (PN.sky && PN.sky.lamps >= 1 ? 2.1 : PN.sky && PN.sky.lamps > 0 ? 1.3 : 0.5) : 0;
  headLight.position.set(c.x + hx * c.len * 0.4, c.y + 0.8, c.z + hz * c.len * 0.4); headLight.target.position.set(c.x + hx * 30, c.y - 2.2, c.z + hz * 30);
  sync(c);
}

PN.vehicles = {
  shift(d) { shiftAsk = d; },
  cars, TYPES,
  get hero() { return hero; },
  get lights() { return lightsMode; },
  cycleLights() { lightsMode = lightsMode === 'auto' ? 'on' : lightsMode === 'on' ? 'off' : 'auto'; return lightsMode; },
  update(dt, clock, inp) {
    for (const c of cars) {
      if (c.mode === 'ai') { aiStep(c, dt, clock); c.spin = ((c.spin || 0) + spinStep(c.v, c.t.wr, dt)) % 6.2832; sync(c); }
      else if (c.mode === 'parked' && (c.fvx || c.fvz || c.fw)) {
        c.x += c.fvx * dt; c.z += c.fvz * dt; c.th += c.fw * dt; c.vx = c.fvx; c.vz = c.fvz; const k = Math.exp(-3.2 * dt); c.fvx *= k; c.fvz *= k; c.fw *= k;
        if (Math.abs(c.fvx) + Math.abs(c.fvz) + Math.abs(c.fw) < 0.05) { c.fvx = c.fvz = c.fw = c.vx = c.vz = 0; } sync(c);
      }
    }
    if (hero) { const n = dt > 0.02 ? 2 : 1; for (let k = 0; k < n; k++) heroStep(dt / n, inp); }
    nearStep(dt);
    for (const k in TYPES) { const t = TYPES[k]; if (t.pack) pack(t); else if (t.dirty) { t.meshes.forEach(m => { m.instanceMatrix.needsUpdate = true; }); t.wheelSets.forEach(ws => { ws.im.instanceMatrix.needsUpdate = true; }); t.dirty = false; } }
    beams.instanceMatrix.needsUpdate = true; shades.instanceMatrix.needsUpdate = true; hulls.instanceMatrix.needsUpdate = true;
    if (!hero && headLight.intensity) headLight.intensity = 0;
  },
  /* closest car the player on foot could get into */
  nearest(pos) {
    let best = null, bd = 1e9;
    for (const c of cars) {
      const dx = pos.x - c.x, dz = pos.z - c.z; if (Math.abs(dx) + Math.abs(dz) > 14) continue;
      const fx = Math.sin(c.th), fz = Math.cos(c.th), lf = Math.abs(dx * fx + dz * fz), ls = Math.abs(dx * fz - dz * fx);
      if (lf < c.len / 2 + 1.7 && ls < c.wid / 2 + 1.7 && pos.y < c.y + c.t.roofH + 0.6) { const d = lf + ls; if (d < bd) { bd = d; best = c; } }
    }
    return best;
  },
  enter(c) {
    if (near) { const o = near; near = null; if (o !== c) { if (o.t !== c.t && o.t.heroGroup) o.t.heroGroup.visible = false; sync(o); } }
    c.ai = null; c.mode = 'hero'; hero = c; c.vx = Math.sin(c.th) * c.v; c.vz = Math.cos(c.th) * c.v; c.fvx = c.fvz = c.fw = 0; c.steer = 0;
    const g = heroGroup(c.t); g.visible = true; g.paints.forEach(m => paintTo(m, c.color)); g.position.set(c.x, c.y, c.z); g.rotation.set(0, c.th, 0); sync(c);
  },
  exit() {
    const c = hero; if (!c) return null; hero = null; c.mode = 'parked'; c.fvx = c.vx; c.fvz = c.vz; c.pitch = c.roll = 0; c.v = 0;
    near = null; showNear(c); nearT = 0.5; return c;   /* the car you just left keeps its detailed model */
  },
  /* on-foot collision with cars: stand on roofs, get nudged by bumpers. returns true when standing on a car */
  footCollide(P, h, R) {
    const p = P.pos, v = P.vel; let on = false;
    for (const c of cars) {
      if (c.mode === 'hero' && P.mode === 'drive') continue;
      const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) + Math.abs(dz) > 9) continue;
      const fx = Math.sin(c.th), fz = Math.cos(c.th), lf = dx * fx + dz * fz, ls = dx * fz - dz * fx, hl = c.len / 2 + R, hw = c.wid / 2 + R, roof = c.y + c.t.roofH;
      if (Math.abs(lf) >= hl || Math.abs(ls) >= hw || p.y > roof + 0.3) continue;
      if (p.y >= roof - 0.45 && v.y <= 0) { p.y = roof; v.y = 0; p.x += c.vx * h; p.z += c.vz * h; P.platVX = c.vx; P.platVZ = c.vz; on = true; continue; }
      const pl = hl - Math.abs(lf), pw = hw - Math.abs(ls);
      if (pw < pl) { const s = Math.sign(ls) || 1; p.x += fz * s * pw; p.z -= fx * s * pw; }
      else { const s = Math.sign(lf) || 1; p.x += fx * s * pl; p.z += fz * s * pl; }
      const sp = Math.hypot(c.vx, c.vz); if (sp > 2) { v.x += (c.vx * 0.9 - v.x) * 0.5; v.z += (c.vz * 0.9 - v.z) * 0.5; if (P.grounded && sp > 6) v.y = 4; }
    }
    return on;
  }
};

/* car models switched on in js/assets.js */
const CM = (PN.MODELS && PN.MODELS.cars) || {};
Object.keys(CM).forEach(k => { if (TYPES[k]) PN.loadModel(CM[k], (g, o) => { if (o.traffic) PN.loadModel({ file: o.traffic }, g2 => useModel(TYPES[k], g, o, g2)); else useModel(TYPES[k], g, o); }); else { PN.modelIssues.push('"' + k + '" is not a car type. Use one of: ' + Object.keys(TYPES).join(', ')); console.warn('[models] unknown car type ' + k); } });
})(window.PN);
