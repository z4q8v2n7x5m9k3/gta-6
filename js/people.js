/* People on the pavements: walkers going round the blocks, people standing at the shop fronts, people sitting on benches.
   Every body part is an instanced mesh, and only the people near the camera are drawn, so a busy street stays cheap. */
(function (PN) {
'use strict';
if (!PN || PN.failed) return;
const T = PN.T, { clamp, lerp, col, Merge, M, scene, camera } = PN, C = PN.city, { N, BLOCK, RI, sLine } = C;
const rnd = PN.mulberry32(4711), TAU = Math.PI * 2, HIP = 0.9, GROUND = 0.25, SHOW = 125, MAXV = 150;
const pick = a => a[Math.floor(rnd() * a.length)];
const WHITE = new T.Color(1, 1, 1), SHOE = new T.Color(0.16, 0.15, 0.15), EYE = new T.Color(0.05, 0.04, 0.04), LIP = new T.Color(0.62, 0.4, 0.38);

/* ---------- body parts, each hanging from its own joint ---------- */
function capsule(rTop, rBot, len, color) {
  return new Merge().add(new T.CylinderGeometry(rTop, rBot, len, 9, 1, true), M(0, -len / 2, 0), color).add(new T.SphereGeometry(rTop, 9, 6), M(0, 0, 0), color).add(new T.SphereGeometry(rBot, 9, 6), M(0, -len, 0), color);
}
const ball = (rx, ry, rz) => { const g = new T.SphereGeometry(1, 12, 9); g.scale(rx, ry, rz); return g; };
const GEO = {
  torso: new Merge().add(new T.CylinderGeometry(0.152, 0.128, 0.5, 12, 1), M(0, 0.24, 0, 0, 0, 0, 1, 1, 0.62), WHITE).add(ball(0.19, 0.075, 0.105), M(0, 0.47, 0), WHITE).add(ball(0.13, 0.09, 0.085), M(0, 0, 0), WHITE).geometry(),
  head: new Merge().add(new T.CylinderGeometry(0.043, 0.05, 0.1, 9), M(0, 0.04, 0), WHITE).add(ball(0.083, 0.104, 0.093), M(0, 0.185, 0.004), WHITE).add(ball(0.012, 0.02, 0.016), M(0, 0.165, 0.094), WHITE).add(ball(0.011, 0.0075, 0.006), M(0.031, 0.2, 0.086), EYE).add(ball(0.011, 0.0075, 0.006), M(-0.031, 0.2, 0.086), EYE).add(ball(0.02, 0.004, 0.005), M(0, 0.142, 0.09), LIP).geometry(),
  hair: new Merge().add(ball(0.089, 0.078, 0.099), M(0, 0.225, -0.008), WHITE).add(ball(0.084, 0.085, 0.06), M(0, 0.185, -0.05), WHITE).geometry(),
  upper: capsule(0.045, 0.038, 0.27, WHITE).geometry(),
  fore: capsule(0.036, 0.03, 0.24, WHITE).add(ball(0.03, 0.05, 0.022), M(0, -0.285, 0), WHITE).geometry(),
  thigh: capsule(0.074, 0.056, 0.42, WHITE).geometry(),
  shin: capsule(0.053, 0.04, 0.4, WHITE).add(new T.BoxGeometry(0.088, 0.075, 0.25), M(0, -0.437, 0.052), SHOE).geometry()
};
const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, envMapIntensity: 0.35 }), skinM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.35 }), hairM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, envMapIntensity: 0.35 });
const mesh = (geo, mat, per) => { const im = new T.InstancedMesh(geo, mat, MAXV * per); im.frustumCulled = false; im.castShadow = true; im.receiveShadow = false; im.setColorAt(0, WHITE); im.count = 0; scene.add(im); return im; };   /* the colour buffer is sized from count, so it is made before count drops to 0 */
const IM = { torso: mesh(GEO.torso, cloth, 1), head: mesh(GEO.head, skinM, 1), hair: mesh(GEO.hair, hairM, 1), upper: mesh(GEO.upper, cloth, 2), fore: mesh(GEO.fore, skinM, 2), thigh: mesh(GEO.thigh, cloth, 2), shin: mesh(GEO.shin, cloth, 2) };

const SHIRTS = ['#f2efe8', '#1d2530', '#c8553d', '#2a6f97', '#e9c46a', '#3d5a45', '#8d99ae', '#e76f51', '#f4a7b9', '#264653', '#ffffff', '#6d597a', '#b5c99a', '#101114'].map(col);
const PANTS = ['#27364f', '#1b1c20', '#3f4f6b', '#5b5346', '#c2b59b', '#2f3b33', '#6a7686', '#14161b', '#8a6f52'].map(col);
const SKINS = ['#f1c9a5', '#e0ac85', '#c68e63', '#a8744f', '#8a5a3c', '#6b432b', '#f5d5ba', '#b98058'].map(col);
const HAIRS = ['#15100d', '#2a1b12', '#4a2f1d', '#7a5533', '#c9a66b', '#0c0c0e', '#5c5c60', '#8b3a22'].map(col);

/* ---------- who is where ---------- */
const people = [], benches = [];
const person = o => { people.push(Object.assign({ x: 0, z: 0, yaw: 0, sc: lerp(0.93, 1.07, rnd()), shirt: pick(SHIRTS), pants: pick(PANTS), skin: pick(SKINS), hair: pick(HAIRS), ph: rnd() * TAU, ox: 0, oz: 0, hold: 0, t0: rnd() * 50, pose: rnd() }, o)); };
/* a spot on the pavement of a block: side 0..3 (the -z, +x, +z, -x edge), t metres along it, d metres in from the kerb */
const spot = (b, side, t, d) => side === 0 ? [b.x0 + t, b.z0 + d] : side === 1 ? [b.x1 - d, b.z0 + t] : side === 2 ? [b.x0 + t, b.z1 - d] : [b.x0 + d, b.z0 + t];
const OUT = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];                       /* facing the street from each side */
for (let bi = 0; bi < N; bi++) for (let bj = 0; bj < N; bj++) {
  const b = { x0: sLine(bi) + RI, z0: sLine(bj) + RI }; b.x1 = b.x0 + BLOCK; b.z1 = b.z0 + BLOCK;
  const walkers = 2 + Math.floor(rnd() * 5);
  for (let k = 0; k < walkers; k++) { const dir = rnd() < 0.5 ? 1 : -1, d = dir > 0 ? 2.35 : 3.0; person({ kind: 0, b, d, L: BLOCK - 2 * d, s: rnd() * 4 * (BLOCK - 2 * d), dir, sp: lerp(1.15, 1.75, rnd()), v: 0 }); }
  for (let side = 0; side < 4; side++) {
    if (rnd() < 0.5) {                                                   /* someone at a shop window, or two people talking */
      const t = lerp(9, 51, rnd()), two = rnd() < 0.45, p = spot(b, side, t, 3.45);
      if (two) { const q = spot(b, side, t + 0.85, 3.45), along = side === 0 || side === 2 ? Math.PI / 2 : 0; person({ kind: 1, x: p[0], z: p[1], yaw: along + 0.25, talk: 1 }); person({ kind: 1, x: q[0], z: q[1], yaw: along + Math.PI - 0.25, talk: 1 }); }
      else person({ kind: 1, x: p[0], z: p[1], yaw: OUT[side] + (rnd() < 0.6 ? Math.PI : 0) + (rnd() - 0.5) * 0.7 });
    }
    if (rnd() < 0.2) {                                                   /* a bench against the wall, with one or two people on it */
      const t = rnd() < 0.5 ? 22 : 38, p = spot(b, side, t, 3.62), yaw = OUT[side]; benches.push([p[0], p[1], yaw]);
      const ax = Math.cos(yaw), az = -Math.sin(yaw), n = rnd() < 0.45 ? 2 : 1, first = n === 2 ? -0.36 : (rnd() - 0.5) * 0.6;
      for (let k = 0; k < n; k++) { const o = first + k * 0.72; person({ kind: 2, x: p[0] + ax * o, z: p[1] + az * o, yaw: yaw + (rnd() - 0.5) * 0.2 }); }
    }
  }
}
/* benches: one instanced mesh */
(function () {
  const WOOD = col('#6b4a31'), IRON = col('#1c1e22'), g = new Merge();
  for (let k = 0; k < 4; k++) g.add(new T.BoxGeometry(1.55, 0.035, 0.1), M(0, 0.45, -0.14 + k * 0.115), WOOD);
  for (let k = 0; k < 3; k++) g.add(new T.BoxGeometry(1.55, 0.1, 0.03), M(0, 0.6 + k * 0.125, -0.235 - k * 0.022, -0.17, 0, 0), WOOD);
  for (const sx of [-0.68, 0.68]) { g.add(new T.BoxGeometry(0.05, 0.45, 0.05), M(sx, 0.225, 0.2), IRON); g.add(new T.BoxGeometry(0.05, 0.92, 0.05), M(sx, 0.46, -0.24, -0.1, 0, 0), IRON); g.add(new T.BoxGeometry(0.05, 0.04, 0.5), M(sx, 0.43, -0.02), IRON); g.add(new T.BoxGeometry(0.05, 0.035, 0.42), M(sx, 0.66, -0.02), IRON); }
  const im = new T.InstancedMesh(g.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, envMapIntensity: 0.3 }), Math.max(1, benches.length)), d = new T.Object3D();
  benches.forEach((b, i) => { d.position.set(b[0], GROUND, b[1]); d.rotation.y = b[2]; d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.count = benches.length; scene.add(im);
})();

/* ---------- drawing one person ---------- */
const root = new T.Matrix4(), tor = new T.Matrix4(), a1 = new T.Matrix4(), a2 = new T.Matrix4(), loc = new T.Matrix4(), fwd = new T.Vector3();
const L = (rx, x, y, z) => { loc.makeRotationX(rx); const e = loc.elements; e[12] = x; e[13] = y; e[14] = z; return loc; };
const P = { bob: 0, lean: 0, hL: 0, kL: 0, hR: 0, kR: 0, sL: 0, eL: 0, sR: 0, eR: 0, hd: 0 };
function draw(p, k) {
  const c = Math.cos(p.yaw) * p.sc, s = Math.sin(p.yaw) * p.sc, e = root.elements;
  e[0] = c; e[1] = 0; e[2] = -s; e[3] = 0; e[4] = 0; e[5] = p.sc; e[6] = 0; e[7] = 0; e[8] = s; e[9] = 0; e[10] = c; e[11] = 0; e[12] = p.x + p.ox; e[13] = GROUND; e[14] = p.z + p.oz; e[15] = 1;
  tor.multiplyMatrices(root, L(P.lean, 0, HIP + P.bob, 0)); IM.torso.setMatrixAt(k, tor); IM.torso.setColorAt(k, p.shirt);
  a1.multiplyMatrices(tor, L(P.hd - P.lean * 0.6, 0, 0.52, 0)); IM.head.setMatrixAt(k, a1); IM.head.setColorAt(k, p.skin); IM.hair.setMatrixAt(k, a1); IM.hair.setColorAt(k, p.hair);
  for (let i = 0; i < 2; i++) {
    const sx = i ? -1 : 1, j = k * 2 + i;
    a1.multiplyMatrices(tor, L(-(i ? P.sR : P.sL), sx * 0.212, 0.455, 0)); IM.upper.setMatrixAt(j, a1); IM.upper.setColorAt(j, p.shirt);
    a2.multiplyMatrices(a1, L(-(i ? P.eR : P.eL), 0, -0.27, 0)); IM.fore.setMatrixAt(j, a2); IM.fore.setColorAt(j, p.skin);
    a1.multiplyMatrices(tor, L(-(i ? P.hR : P.hL) - P.lean, sx * 0.086, -0.02, 0)); IM.thigh.setMatrixAt(j, a1); IM.thigh.setColorAt(j, p.pants);
    a2.multiplyMatrices(a1, L(i ? P.kR : P.kL, 0, -0.42, 0)); IM.shin.setMatrixAt(j, a2); IM.shin.setColorAt(j, p.pants);
  }
}
/* a soft dark patch under every pair of feet, so people sit on the ground in shade too, where the sun casts no shadow of its own */
const blobs = (function () {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.5, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const geo = new T.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const tex = new T.CanvasTexture(c); tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;   /* smaller copies of the picture would average the patch away to nothing at a distance */
  const im = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), MAXV + 12);
  im.frustumCulled = false; im.renderOrder = 1; im.count = 0; scene.add(im); return im;
})();
const bm = new T.Matrix4(), hero = { x: 0, y: 0, z: 0, on: false };
/* detailed people: a few full models that stand in for the nearest walkers and bystanders, each dressed in that person's colours */
const extras = [], cand = [];
const blobAt = (i, x, y, z, s) => { bm.makeScale(s, 1, s); bm.setPosition(x, y, z); blobs.setMatrixAt(i, bm); };
const SIDE_YAW = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

PN.people = {
  count: people.length, shown: 0, detailed: extras,
  /* who: { x, z, r, vx, vz } things people get out of the way of (the player on foot, the car being driven) */
  /* where the player's feet are, and whether they are on the ground */
  foot(x, y, z, on) { hero.x = x; hero.y = y; hero.z = z; hero.on = on; },
  addExtra(ch) { ch.setVisible(false); extras.push({ ch, p: null, st: { pos: new T.Vector3(), vel: new T.Vector3(), yaw: 0, speed: 0, vy: 0, grounded: true, rope: null, dive: false, accel: 0, turn: 0, hand: 0, ev: {}, onStep: null } }); },
  update(dt, time, who) {
    const cx = camera.position.x, cz = camera.position.z; camera.getWorldDirection(fwd);
    let k = 0; cand.length = 0;
    for (const p of people) {
      if (p.kind === 0) {                                               /* keeps walking even when out of sight, so streets are never the same twice */
        let want = p.sp;
        for (const w of who) { const dx = p.x + p.ox - w.x, dz = p.z + p.oz - w.z, d2 = dx * dx + dz * dz, R = w.r + 0.45;
          if (d2 < R * R) { const d = Math.sqrt(d2) || 0.01, push = (R - d) * Math.min(1, 14 * dt); p.ox += dx / d * push; p.oz += dz / d * push; p.hold = 0.5; }
          else if (d2 < (R + 2.6) * (R + 2.6) && (w.vx * w.vx + w.vz * w.vz) > 9) p.hold = Math.max(p.hold, 0.35); }
        if (p.hold > 0) { p.hold -= dt; want = 0; }
        p.v += (want - p.v) * Math.min(1, 5 * dt); p.s = (p.s + p.dir * p.v * dt + 4 * p.L) % (4 * p.L);
        const side = Math.floor(p.s / p.L), t = p.s - side * p.L, b = p.b, d = p.d;
        if (side === 0) { p.x = b.x0 + d + t; p.z = b.z0 + d; } else if (side === 1) { p.x = b.x1 - d; p.z = b.z0 + d + t; } else if (side === 2) { p.x = b.x1 - d - t; p.z = b.z1 - d; } else { p.x = b.x0 + d; p.z = b.z1 - d - t; }
        p.yaw += wrap(SIDE_YAW[side] + (p.dir < 0 ? Math.PI : 0) - p.yaw) * Math.min(1, 6 * dt);
        p.ph += p.v * dt / (1.32 * p.sc) * TAU; const back = Math.exp(-1.6 * dt); p.ox *= back; p.oz *= back;
      }
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (p.ex) {
        const e = p.ex;
        if (d2 > 36 * 36) { e.ch.setVisible(false); e.p = null; p.ex = null; }
        else { const front = !(dx * fwd.x + dz * fwd.z < -4 && d2 > 64); e.ch.setVisible(front);
          if (front) { e.st.pos.set(p.x + p.ox, GROUND, p.z + p.oz); e.st.yaw = p.yaw; e.st.speed = p.kind === 0 ? p.v : 0; e.ch.update(dt, e.st); }
          continue; }
      } else if (extras.length && p.kind < 2 && d2 < 26 * 26 && dx * fwd.x + dz * fwd.z > 0) cand.push(p, d2);
      if (d2 > SHOW * SHOW || k >= MAXV || (dx * fwd.x + dz * fwd.z < -6 && d2 > 100)) continue;
      const tt = time + p.t0;
      if (p.kind === 0) {
        const w = clamp(p.v / 1.1, 0, 1), sn = Math.sin(p.ph), leg = (a, s1) => { const sw = Math.pow(Math.max(0, Math.cos(a + 0.42)), 1.3), ld = Math.pow(Math.max(0, Math.cos(a - Math.PI / 2 - 0.8)), 2); return [(0.42 * (s1 + 0.12 * Math.sin(2 * a)) + 0.04) * w, (0.05 + 0.95 * sw + 0.18 * ld) * w]; };
        const l = leg(p.ph, sn), r = leg(p.ph + Math.PI, -sn), arm = -Math.sin(p.ph - 0.22);
        P.hL = l[0]; P.kL = l[1]; P.hR = r[0]; P.kR = r[1]; P.bob = 0.02 * Math.cos(2 * p.ph) * w - 0.012 * w; P.lean = 0.03 * w;
        P.sL = 0.36 * arm * w; P.sR = -0.36 * arm * w; P.eL = 0.28 + 0.24 * Math.max(0, arm) * w; P.eR = 0.28 + 0.24 * Math.max(0, -arm) * w; P.hd = 0;
      } else if (p.kind === 1) {
        const sh = Math.sin(tt * 0.33); P.bob = -0.006 * Math.abs(sh); P.lean = 0.02 + 0.012 * Math.sin(tt * 1.4);
        P.hL = 0.05 * Math.max(0, sh); P.kL = 0.14 * Math.max(0, sh); P.hR = 0.05 * Math.max(0, -sh); P.kR = 0.14 * Math.max(0, -sh); P.hd = 0.05 * Math.sin(tt * 0.6);
        if (p.pose < 0.3) { P.sL = 0.55; P.eL = 2.05 + 0.04 * Math.sin(tt * 2.1); P.sR = 0.02; P.eR = 0.22; P.hd = 0.3; }                /* looking at a phone */
        else if (p.talk) { const gv = Math.max(0, Math.sin(tt * 1.3 + p.pose * 9)); P.sL = 0.08 + 0.14 * gv; P.eL = 0.95 + 0.55 * gv; P.sR = 0.04; P.eR = 0.3; P.hd = -0.04; }
        else if (p.pose < 0.6) { P.sL = P.sR = 0.42; P.eL = P.eR = 1.55; }                                                          /* arms folded */
        else { P.sL = P.sR = 0.03 + 0.02 * sh; P.eL = P.eR = 0.24; }
      } else {
        P.bob = 0.56 - HIP; P.lean = -0.12 + 0.01 * Math.sin(tt * 1.3); P.hL = 1.48; P.hR = 1.5; P.kL = 1.42; P.kR = p.pose < 0.5 ? 1.42 : 1.1;
        if (p.pose < 0.35) { P.sL = 0.7; P.eL = 1.75; P.sR = 0.25; P.eR = 1.0; P.hd = 0.28; } else { P.sL = P.sR = 0.28; P.eL = P.eR = 1.05; P.hd = 0.04 * Math.sin(tt * 0.5); }
      }
      draw(p, k); blobAt(k, p.x + (p.ox || 0), 0.262, p.z + (p.oz || 0), p.kind === 2 ? 0.95 : 0.7); k++;
    }
    this.shown = k;
    let kb = k;
    for (const e of extras) {
      if (!e.p) { let bi = -1, bd = 1e9; for (let i = 0; i < cand.length; i += 2) if (cand[i] && cand[i + 1] < bd) { bd = cand[i + 1]; bi = i; }
        if (bi >= 0) { const p = cand[bi]; cand[bi] = null; e.p = p; p.ex = e; if (e.ch.dress) e.ch.dress(p.shirt, p.pants); } }
      else if (e.ch.root.visible) blobAt(kb++, e.p.x + e.p.ox, 0.262, e.p.z + e.p.oz, 0.7);
    }
    if (hero.on) blobAt(kb, hero.x, hero.y + 0.014, hero.z, 0.78); blobs.count = kb + (hero.on ? 1 : 0); blobs.instanceMatrix.needsUpdate = true;
    for (const n in IM) { const im = IM[n], per = n === 'torso' || n === 'head' || n === 'hair' ? 1 : 2; im.count = k * per; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }
};
})(window.PN);
