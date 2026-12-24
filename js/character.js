/* Character. A jointed humanoid with procedural, physically paced motion.
   PLACEHOLDER LOOK: the outfit and proportions live in the constructor. A rigged GLB can replace this class
   as long as it exposes the same update(dt, state), hand(side, out) and setVisible(flag) methods. */
(function (PN) {
'use strict';
if (!PN || PN.failed) return;
const T = PN.T, { clamp, lerp, damp, smooth, col, Merge, M } = PN;
const HIP = 0.94, TAU = Math.PI * 2;
const DOWN = new T.Vector3(0, -1, 0), _v = new T.Vector3(), _v2 = new T.Vector3(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _e = new T.Euler();

function capsule(rTop, rBot, len) {
  return new Merge().add(new T.CylinderGeometry(rTop, rBot, len, 14, 1, true), M(0, -len / 2, 0)).add(new T.SphereGeometry(rTop, 14, 10), M(0, 0, 0)).add(new T.SphereGeometry(rBot, 14, 10), M(0, -len, 0)).geometry();
}
function ellipsoid(rx, ry, rz) { const g = new T.SphereGeometry(1, 20, 14); g.scale(rx, ry, rz); return g; }
const CH = ['rigY', 'rigRX', 'rigRZ', 'pelY', 'pelRY', 'pelRZ', 'spRX', 'spRY', 'spRZ', 'hdRX', 'hdRY', 'shLx', 'shLz', 'elL', 'shRx', 'shRz', 'elR', 'hpLx', 'hpLz', 'knL', 'anL', 'hpRx', 'hpRz', 'knR', 'anR'];

PN.Character = class {
  constructor() {
    const mat = (h, r, o) => new T.MeshStandardMaterial(Object.assign({ color: col(h), roughness: r === undefined ? 0.8 : r, envMapIntensity: 0.5 }, o || {}));
    const skin = mat('#a8744f', 0.6), hair = mat('#1a1411', 0.45), jacket = mat('#12857f', 0.5), rib = mat('#f2efe8', 0.8), tee = mat('#f6f4ee', 0.9),
      jeans = mat('#34527c', 0.86), shoe = mat('#f4f3ef', 0.55), sole = mat('#14161b', 0.6), shades = mat('#07080b', 0.12, { metalness: 0.85, envMapIntensity: 1.3 }), eyeW = mat('#f4f1ec', 0.35), eyeD = mat('#140d0b', 0.3);
    const root = new T.Group(), rig = new T.Group(), inner = new T.Group();
    root.add(rig); rig.position.y = HIP; rig.add(inner); inner.position.y = -HIP;
    const add = (parent, geo, m, x, y, z, rx, ry, rz) => { const me = new T.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); if (rx || ry || rz) me.rotation.set(rx || 0, ry || 0, rz || 0); me.castShadow = true; parent.add(me); return me; };
    const grp = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };

    /* torso */
    const pelvis = grp(inner, 0, HIP, 0);
    add(pelvis, ellipsoid(0.165, 0.115, 0.115), jeans, 0, -0.01, 0);
    const spine = grp(pelvis, 0, 0.07, 0);
    add(spine, ellipsoid(0.148, 0.15, 0.104), tee, 0, 0.08, 0);
    const chest = grp(spine, 0, 0.18, 0);
    add(chest, ellipsoid(0.19, 0.172, 0.126), jacket, 0, 0.12, 0);
    add(chest, ellipsoid(0.085, 0.15, 0.03), tee, 0, 0.11, 0.104);
    add(chest, ellipsoid(0.186, 0.042, 0.124), rib, 0, -0.03, 0);
    add(chest, new T.SphereGeometry(0.075, 12, 10), jacket, 0.2, 0.2, 0); add(chest, new T.SphereGeometry(0.075, 12, 10), jacket, -0.2, 0.2, 0);
    /* back emblem (procedural sunset mark, or emblem.png) */
    const ec = document.createElement('canvas'); ec.width = ec.height = 128; const eg = ec.getContext('2d');
    const sg = eg.createLinearGradient(0, 14, 0, 114); sg.addColorStop(0, '#ffd166'); sg.addColorStop(1, '#ff2e88');
    eg.fillStyle = sg; eg.beginPath(); eg.arc(64, 64, 50, 0, 7); eg.fill();
    eg.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 4; k++) eg.fillRect(0, 68 + k * 12, 128, 3 + k * 1.6); eg.globalCompositeOperation = 'source-over';
    const emMat = new T.MeshStandardMaterial({ map: PN.canvasTex(ec, false), transparent: true, roughness: 0.8, alphaTest: 0.3 });
    PN.slot('emblem.png', t => { emMat.map = t; emMat.needsUpdate = true; });
    const em = new T.Mesh(new T.PlaneGeometry(0.2, 0.2), emMat); em.position.set(0, 0.14, -0.129); em.rotation.y = Math.PI; chest.add(em);

    /* neck, head, hair, face */
    const neck = grp(chest, 0, 0.26, 0);
    add(neck, new T.CylinderGeometry(0.048, 0.055, 0.1, 12), skin, 0, 0.03, 0);
    const head = grp(neck, 0, 0.06, 0);
    add(head, ellipsoid(0.098, 0.118, 0.108), skin, 0, 0.1, 0);
    add(head, ellipsoid(0.08, 0.06, 0.085), skin, 0, 0.035, 0.014);
    add(head, ellipsoid(0.105, 0.088, 0.116), hair, 0, 0.15, -0.01);
    add(head, ellipsoid(0.1, 0.1, 0.062), hair, 0, 0.1, -0.066);
    add(head, ellipsoid(0.088, 0.045, 0.07), hair, 0.008, 0.207, 0.028, -0.25, 0, 0.1);
    for (const sx of [-1, 1]) {
      add(head, ellipsoid(0.013, 0.026, 0.018), skin, sx * 0.098, 0.095, 0);
      add(head, new T.SphereGeometry(0.0145, 8, 6), eyeW, sx * 0.036, 0.108, 0.095);
      add(head, new T.SphereGeometry(0.0085, 8, 6), eyeD, sx * 0.036, 0.108, 0.105);
      add(head, new T.BoxGeometry(0.036, 0.008, 0.012), hair, sx * 0.037, 0.132, 0.098, 0, 0, -sx * 0.12);
    }
    add(head, new T.BoxGeometry(0.172, 0.036, 0.03), shades, 0, 0.108, 0.1);
    for (const sx of [-1, 1]) add(head, new T.BoxGeometry(0.012, 0.014, 0.1), shades, sx * 0.09, 0.108, 0.05);
    add(head, ellipsoid(0.013, 0.022, 0.02), skin, 0, 0.082, 0.108);
    add(head, new T.BoxGeometry(0.036, 0.005, 0.006), eyeD, 0, 0.047, 0.096);


    /* arms. L is the character's left, which is +x for a model facing +z */
    const arm = sx => {
      const sh = grp(chest, sx * 0.21, 0.2, 0);
      add(sh, capsule(0.054, 0.046, 0.27), jacket);
      const fore = grp(sh, 0, -0.27, 0);
      add(fore, new T.SphereGeometry(0.05, 10, 8), rib);
      add(fore, capsule(0.042, 0.033, 0.25), skin);
      add(fore, ellipsoid(0.034, 0.056, 0.022), skin, 0, -0.3, 0);
      const hand = new T.Object3D(); hand.position.set(0, -0.33, 0); fore.add(hand);
      return { sh, fore, hand };
    };
    const leg = sx => {
      const th = grp(pelvis, sx * 0.09, -0.03, 0);
      add(th, capsule(0.078, 0.062, 0.42), jeans);
      const shin = grp(th, 0, -0.42, 0);
      add(shin, capsule(0.058, 0.042, 0.42), jeans);
      const foot = grp(shin, 0, -0.42, 0);
      add(foot, ellipsoid(0.048, 0.045, 0.12), shoe, 0, -0.025, 0.055);
      add(foot, new T.BoxGeometry(0.086, 0.022, 0.235), sole, 0, -0.062, 0.055);
      return { th, shin, foot };
    };
    this.armL = arm(1); this.armR = arm(-1); this.legL = leg(1); this.legR = leg(-1);
    root.scale.setScalar(1.06);
    Object.assign(this, { root, rig, pelvis, spine, chest, neck, head, tails: [] });
    this.cur = {}; this.tgt = {}; CH.forEach(k => { this.cur[k] = 0; this.tgt[k] = 0; });
    this.phase = 0; this.time = 0; this.ropeSide = 1; this.flip = null; this.roll = null; this.landK = 0; this.lastCos = 1; this.spin = 0;
    PN.scene.add(root);
  }
  setVisible(f) { this.root.visible = f; }
  get hipHeight() { return HIP * this.root.scale.y; }   /* how far the hips are above the feet */
  hand(side, out) { if (this.sk) return (side > 0 ? this.sk.handL : this.sk.handR).getWorldPosition(out); return (side > 0 ? this.armL : this.armR).hand.getWorldPosition(out); }

  /* s: { pos, vel, yaw, speed, vy, grounded, rope, dive, accel, turn, ev:{land,attach,flip}, onStep } */
  update(dt, s) {
    const c = this.cur, t = this.tgt; CH.forEach(k => { t[k] = 0; });
    this.time += dt; const time = this.time, sp = s.speed, run = clamp((sp - 2.2) / 7, 0, 1);
    if (s.ev.attach) this.ropeSide = s.hand || -this.ropeSide;
    if (s.ev.flip && !PN.reduceMotion) this.flip = { t: 0, dur: 0.62 };
    if (s.ev.land) {
      this.flip = null; this.landK = clamp(s.ev.land / 18, 0.2, 1);
      if (s.ev.land > 15 && sp > 6 && !PN.reduceMotion) this.roll = { t: 0, dur: 0.52 };
    }
    let rate = 16; this.airT = s.grounded ? 0 : (this.airT || 0) + dt;
    t.shLz = t.shRz = 0.09; t.elL = t.elR = 0.15;

    if (s.ride) {
      /* on a motorbike: sat forward over the tank, knees in, hands on the bars, leaning with the machine */
      t.hpLx = t.hpRx = 1.3; t.hpLz = t.hpRz = 0.2; t.knL = t.knR = 1.62; t.anL = t.anR = 0.2;
      t.rigRX = 0.2; t.spRX = 0.5 + clamp(s.accel * 0.004, -0.06, 0.08); t.hdRX = -0.6; t.hdRY = clamp(-(s.turn || 0) * 0.5, -0.3, 0.3);
      t.shLx = t.shRx = 1.5; t.shLz = t.shRz = 0.2; t.elL = t.elR = 0.14; t.rigRZ = s.lean || 0; rate = 20;
    } else if (s.rope) {
      /* On the web. Swinging: one hand holds, the body hangs in line with the web, legs trail on the way down, the lead knee drives
         through at the bottom and both legs throw forward on the way up. Hauled up to a roof: both hands on the web, legs together.
         Every pose is held steady: nothing wobbles on its own. */
      const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), ax = s.rope.x - s.pos.x, az = s.rope.z - s.pos.z, up = Math.max(1, s.rope.y - s.pos.y - 1.3);
      const along = ax * fx + az * fz, side = ax * fz - az * fx, a = Math.atan2(along, up);
      t.rigRX = clamp(a, -1.25, 1.25) * 0.74; t.rigRZ = clamp(-Math.atan2(side, up) * 0.7, -0.7, 0.7);
      const early = smooth(0.05, 0.6, a), late = smooth(0.05, 0.6, -a), mid = 1 - early - late;
      const free = this.ropeSide > 0 ? 'R' : 'L', held = free === 'R' ? 'L' : 'R', sg = this.ropeSide > 0 ? 1 : -1;
      if (s.rope.roof) {
        t.hpLx = 0.22; t.hpRx = 0.5; t.knL = 0.3; t.knR = 0.95; t.hpLz = t.hpRz = 0.05; t.anL = t.anR = 0.7;
        t.spRX = -0.12; t.hdRX = -0.35 - t.rigRX * 0.4; t.elL = t.elR = 0.12; rate = 14;
      } else {
        t['hp' + free + 'x'] = -0.25 * early + 0.95 * mid + 1.15 * late; t['kn' + free] = 0.7 * early + 1.45 * mid + 0.3 * late;
        t['hp' + held + 'x'] = -0.55 * early - 0.2 * mid + 0.85 * late; t['kn' + held] = 0.35 * early + 0.45 * mid + 0.2 * late;
        t.hpLz = t.hpRz = 0.09; t.anL = t.anR = 0.6;
        t.spRX = -0.2 * early - 0.08 * mid + 0.22 * late; t.spRY = sg * 0.22; t.pelRY = -sg * 0.1 * mid;
        t.hdRX = -t.rigRX * 0.5 - 0.06; t.hdRY = -sg * 0.12;
        t['sh' + free + 'x'] = -0.75 * early - 0.15 * mid + 0.95 * late; t['sh' + free + 'z'] = 0.7 * early + 0.9 * mid + 0.5 * late; t['el' + free] = 0.4;
        t['el' + held] = 0.1; rate = 12;
      }
    } else if (s.dive) {
      /* head first along the velocity, arms swept back */
      t.rigRX = clamp(Math.atan2(sp, s.vy), 0.2, 2.75);
      t.shLx = t.shRx = -0.38; t.shLz = t.shRz = 0.16; t.elL = t.elR = 0.05;
      t.hpLx = -0.06; t.hpRx = -0.02; t.knL = 0.06; t.knR = 0.1; t.anL = t.anR = 0.75; t.hdRX = -0.25; rate = 9;
    } else if (s.grounded) {
      /* a person's cadence: about one full stride a second strolling, 1.5 jogging, 2.2 sprinting. Faster legs than that read as a wind-up toy */
      const w = clamp(sp / 1.2, 0, 1), jog = clamp((sp - 2.2) / 3.4, 0, 1), spr = clamp((sp - 6.2) / 3.6, 0, 1), idle = 1 - w;
      const stride = sp < 5.8 ? lerp(1.35, 3.6, clamp((sp - 1) / 4.8, 0, 1)) : lerp(3.6, 4.5, clamp((sp - 5.8) / 4.5, 0, 1));
      this.phase += sp * dt / stride * TAU;
      const ph = this.phase, sL = Math.sin(ph), cL = Math.cos(ph);
      const Ah = (lerp(0.44, 0.66, jog) + 0.22 * spr) * w, bias = (lerp(0.05, 0.17, jog) + 0.12 * spr) * w, Ak = (lerp(1.0, 1.55, jog) + 0.45 * spr) * w, Kl = lerp(0.2, 0.42, jog) * w, k0 = lerp(0.05, 0.16, jog) * w;
      const leg = (sd, sn, cs, a) => {                                  /* sn > 0: this thigh is forward */
        const swing = Math.pow(Math.max(0, Math.cos(a + 0.42)), 1.3), load = Math.pow(Math.max(0, Math.cos(a - Math.PI / 2 - 0.8)), 2), back = Math.max(0, -sn);
        t['hp' + sd + 'x'] = Ah * (sn + 0.12 * Math.sin(2 * a)) + bias;      /* the leg comes through quicker than it pushes back */
        t['kn' + sd] = k0 + Ak * swing + Kl * load;                       /* heel kicks up behind, knee gives as the weight lands */
        t['an' + sd] = (-0.34 * Math.max(0, sn) + 0.62 * back * back + 0.3 * swing * jog) * w;   /* heel first, then push off the toes */
        t['hp' + sd + 'z'] = 0.1 * idle + lerp(0.095, 0.04, jog) * w;        /* a wide, easy stance walking; feet come under the body running */
      };
      leg('L', sL, cL, ph); leg('R', -sL, -cL, ph + Math.PI);
      t.pelY = (lerp(0.022, -0.05, jog) * Math.cos(2 * ph) - lerp(0.01, 0.045, jog)) * w;   /* walking rises over the standing leg; running drops onto it and flies between */
      t.pelRY = -lerp(0.11, 0.17, jog) * sL * w; t.spRY = lerp(0.22, 0.38, jog) * sL * w; t.pelRZ = lerp(0.055, 0.04, jog) * cL * w;
      const Aa = (lerp(0.4, 0.82, jog) + 0.22 * spr) * w, aL = -Math.sin(ph - 0.22), aR = -aL, eb = lerp(0.42, 1.42, jog) + 0.1 * spr;
      t.shLx = Aa * aL - 0.3 * jog * w; t.shRx = Aa * aR - 0.3 * jog * w;         /* arms answer the opposite leg, a beat late. Running, the elbow drives well back behind the ribs */
      t.elL = lerp(0.34, eb + lerp(0.3, 0.26, jog) * aL, w); t.elR = lerp(0.34, eb + lerp(0.3, 0.26, jog) * aR, w);
      t.shLz = t.shRz = lerp(0.27, lerp(0.36, 0.15, jog), w);              /* arms carried out from the body walking, tucked in running */
      t.spRZ = 0.05 * cL * w * (1 - jog);                               /* the shoulders roll a little with each step */
      t.rigRX = (lerp(0.025, 0.13, jog) + 0.09 * spr) * w + clamp(s.accel * 0.012, -0.1, 0.16); t.hdRX = -t.rigRX * 0.7; t.spRX = 0.03 * jog * w;
      t.hdRY = -(t.pelRY + t.spRY) * 0.85;                              /* the head stays on where he is going while the shoulders turn */
      t.rigRZ = clamp(-s.turn * 0.05 * clamp(sp / 10, 0, 1), -0.28, 0.28) + 0.03 * cL * w * (1 - jog);
      /* standing: weight on one leg, breathing, a look around */
      const sh = Math.sin(time * 0.31), br = Math.sin(time * 1.5);
      t.spRX += br * 0.014 * idle; t.hdRY += (Math.sin(time * 0.37) * 0.3 + Math.sin(time * 0.11) * 0.2) * idle; t.pelRZ += (0.035 * sh) * idle; t.spRY += 0.05 * sh * idle;
      t.knL += Math.max(0, sh) * 0.16 * idle; t.knR += Math.max(0, -sh) * 0.16 * idle; t.hpLx += Math.max(0, sh) * 0.07 * idle; t.hpRx += Math.max(0, -sh) * 0.07 * idle;
      t.shLz += br * 0.012 * idle; t.shRz += br * 0.012 * idle; t.elL += 0.04 * sh * idle; t.elR -= 0.04 * sh * idle;
      if (s.work) {                                                     /* at the griddle: forearms out over the plate, one hand pressing and turning, eyes on the job */
        const a = time * 2.6, press = Math.max(0, Math.sin(a)), turn = Math.max(0, Math.sin(a * 0.5 + 1.2));
        t.shLx = 0.46 + 0.08 * Math.sin(a * 0.5); t.shRx = 0.4 + 0.24 * press; t.shLz = 0.1; t.shRz = 0.14;
        t.elL = 1.1 + 0.14 * turn; t.elR = 0.95 + 0.4 * press; t.hdRX = 0.34; t.hdRY = 0.14 * Math.sin(time * 0.45); t.spRX = 0.09; t.spRY = 0.05 * Math.sin(a * 0.5);
      }
      if (w > 0.5 && (cL > 0) !== (this.lastCos > 0) && s.onStep) s.onStep(run);
      this.lastCos = cL; rate = lerp(17, 30, jog);
    } else {
      /* airborne: drive one knee up on the way up, reach for the ground on the way down */
      const u = (clamp(s.vy / 9, -1, 1) + 1) / 2, fl = Math.sin(time * 9) * 0.14 * (1 - u);
      t.hpLx = lerp(0.42, 1.0, u); t.knL = lerp(0.65, 1.45, u); t.hpRx = lerp(0.14, -0.3, u); t.knR = lerp(0.42, 0.6, u);
      t.shRx = lerp(0.12, 1.25, u) + fl; t.shLx = lerp(0.12, -0.6, u) - fl; t.shLz = t.shRz = lerp(1.05, 0.32, u);
      t.elL = t.elR = lerp(0.35, 0.9, u); t.anL = t.anR = 0.35;
      t.rigRX = clamp(0.12 - s.vy * 0.012, -0.15, 0.5); t.hdRX = -0.1; rate = 10;
      /* push-off: legs drive straight for a moment before the knee comes up */
      const push = s.vy > 2 ? 1 - smooth(0.02, 0.2, this.airT || 0) : 0;
      /* sailing after letting go of a web: stretched out along the flight path, chest forward, arms swept back and out, legs long
         and together. It gives way to the reach-for-the-ground pose as the fall steepens */
      const soar = PN.reduceMotion ? 0 : clamp((sp - 8) / 6, 0, 1) * smooth(0.08, 0.35, this.airT || 0) * clamp((s.vy + 19) / 8, 0, 1) * (1 - push);
      if (soar > 0.01) {
        const m = (k, v) => { t[k] = lerp(t[k], v, soar); };
        m('rigRX', clamp(1.12 - s.vy * 0.03, 0.62, 1.38)); m('rigRZ', clamp(-s.turn * 0.07, -0.35, 0.35));
        m('shLx', -0.5); m('shRx', -0.5); m('shLz', 0.82); m('shRz', 0.82); m('elL', 0.18); m('elR', 0.18);
        m('hpLx', -0.16); m('hpRx', -0.04); m('knL', 0.12); m('knR', 0.34); m('hpLz', 0.07); m('hpRz', 0.07); m('anL', 0.8); m('anR', 0.8);
        m('spRX', -0.22); m('hdRX', -0.72); rate = lerp(rate, 11, soar);
      }
      if (push > 0) { t.hpLx = lerp(t.hpLx, -0.12, push); t.knL = lerp(t.knL, 0.08, push); t.hpRx = lerp(t.hpRx, -0.3, push); t.knR = lerp(t.knR, 0.2, push); t.anL = t.anR = lerp(0.35, 0.9, push); t.rigRX -= 0.1 * push; rate = 16; }
    }

    /* overlays: release somersault, landing compression, parkour roll */
    let spin = 0;
    const tuck = k => { t.hpLx = lerp(t.hpLx, 1.45, k); t.hpRx = lerp(t.hpRx, 1.35, k); t.knL = lerp(t.knL, 2.0, k); t.knR = lerp(t.knR, 1.9, k); t.shLx = lerp(t.shLx, 0.7, k); t.shRx = lerp(t.shRx, 0.7, k); t.elL = lerp(t.elL, 1.6, k); t.elR = lerp(t.elR, 1.6, k); t.shLz = lerp(t.shLz, 0.15, k); t.shRz = lerp(t.shRz, 0.15, k); t.spRX = lerp(t.spRX, 0.35, k); t.hdRX = lerp(t.hdRX, 0.3, k); };
    if (this.flip) {
      this.flip.t += dt; const u = this.flip.t / this.flip.dur;
      if (u >= 1 || s.rope) this.flip = null; else { spin = TAU * smooth(0, 1, u); tuck(Math.sin(Math.PI * u)); rate = 22; }
    }
    if (this.roll) {
      this.roll.t += dt; const u = this.roll.t / this.roll.dur;
      if (u >= 1 || !s.grounded) this.roll = null; else { spin = TAU * smooth(0, 1, u); t.rigY -= 0.45 * Math.sin(Math.PI * u); tuck(Math.sin(Math.PI * u)); rate = 24; }
    }
    if (this.landK > 0.01) {
      const k = this.landK; this.landK *= Math.exp(-6.5 * dt);
      if (!this.roll) { t.pelY -= 0.3 * k; t.knL += 1.15 * k; t.knR += 1.15 * k; t.hpLx += 0.62 * k; t.hpRx += 0.62 * k; t.rigRX += 0.28 * k; t.shLz += 0.3 * k; t.shRz += 0.3 * k; t.anL -= 0.35 * k; t.anR -= 0.35 * k; }
    }
    /* springs instead of plain easing: limbs overshoot a little and settle, which reads as weight rather than a machine */
    const vel = this.vel || (this.vel = {}), n = Math.max(1, Math.ceil(dt * 120)), hh = dt / n, w0 = rate * 1.2, zeta = s.grounded ? 0.7 : 1;   /* off the ground nothing overshoots: limbs go to their pose and stay there */
    for (const k of CH) { let x = c[k], v = vel[k] || 0; const tg = t[k]; for (let i = 0; i < n; i++) { v += (w0 * w0 * (tg - x) - 2 * zeta * w0 * v) * hh; x += v * hh; } c[k] = x; vel[k] = v; }
    this.spin = spin;

    /* apply to the joints */
    const R = this;
    R.root.position.copy(s.pos); R.root.rotation.y = s.yaw;
    R.rig.position.y = HIP + c.rigY; R.rig.rotation.set(c.rigRX + spin, 0, c.rigRZ);
    R.pelvis.position.y = HIP + c.pelY; R.pelvis.rotation.set(0, c.pelRY, c.pelRZ);
    R.spine.rotation.set(c.spRX, c.spRY, c.spRZ); R.chest.rotation.set(c.spRX * 0.5, 0, 0); R.head.rotation.set(c.hdRX, c.hdRY, 0);
    R.legL.th.rotation.set(-c.hpLx, 0, c.hpLz); R.legL.shin.rotation.x = c.knL; R.legL.foot.rotation.x = c.anL;
    R.legR.th.rotation.set(-c.hpRx, 0, -c.hpRz); R.legR.shin.rotation.x = c.knR; R.legR.foot.rotation.x = c.anR;
    R.armL.fore.rotation.x = -c.elL; R.armR.fore.rotation.x = -c.elR;
    const k = 1 - Math.exp(-20 * dt);
    R.root.updateMatrixWorld(true);
    for (const side of [1, -1]) {
      const a = side > 0 ? R.armL : R.armR;
      if (s.rope && (side === R.ropeSide || s.rope.roof)) {             /* the web hand reaches for the anchor; both hands when he is hauled up to a roof */
        a.sh.getWorldPosition(_v); _v2.set(s.rope.x, s.rope.y, s.rope.z).sub(_v).normalize();
        R.chest.getWorldQuaternion(_q2).invert(); _v2.applyQuaternion(_q2); _q.setFromUnitVectors(DOWN, _v2);
      } else { _e.set(side > 0 ? -c.shLx : -c.shRx, 0, side > 0 ? c.shLz : -c.shRz); _q.setFromEuler(_e); }
      a.sh.quaternion.slerp(_q, k);
    }
    R.root.updateMatrixWorld(true);
    if (R.sk) R.drive();
  }

  /* A rigged model with no animation clips of its own: wear it over this jointed figure. The built-in motion keeps running on the
     hidden joints, and each frame the model's bones are turned to match them. Bone names: Character Creator or Mixamo. */
  skin(gltf, opt) {
    opt = opt || {}; const model = gltf.scene, holder = new T.Group(), R = this;
    const get = names => { for (const n of names) { const b = model.getObjectByName(n); if (b) return b; } return null; };
    const B = (cc, mx) => get(['CC_Base_' + cc, 'mixamorig' + mx, 'mixamorig:' + mx, mx]);
    const bones = { hip: B('Hip', 'Hips'), waist: B('Waist', 'Spine'), chest: B('Spine02', 'Spine2'), head: B('Head', 'Head') };
    for (const sd of ['L', 'R']) { const S = sd === 'L' ? 'Left' : 'Right'; Object.assign(bones, { ['th' + sd]: B(sd + '_Thigh', S + 'UpLeg'), ['sh' + sd]: B(sd + '_Calf', S + 'Leg'), ['ft' + sd]: B(sd + '_Foot', S + 'Foot'), ['ua' + sd]: B(sd + '_Upperarm', S + 'Arm'), ['fa' + sd]: B(sd + '_Forearm', S + 'ForeArm'), ['hd' + sd]: B(sd + '_Hand', S + 'Hand') }); }
    const missing = Object.keys(bones).filter(k => !bones[k]); if (missing.length) throw new Error('the skeleton is missing bones: ' + missing.join(', '));
    let tris = 0; model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.envMapIntensity = 0.45; if (m.alphaTest > 0) m.alphaToCoverage = false; }); } });
    if (opt.suit) suitUp(model);
    /* clothes: the four pieces share one picture. jacket: a replacement picture for the jacket alone (the hero's has CEO on the back).
       grey: a grey copy that each pedestrian tints in their own colours with dress() */
    const pieces = {}, piece = n => { if (n in pieces) return pieces[n]; let f = null; model.traverse(o => { if (!f && o.isMesh && (o.name === n || (o.parent && o.parent.name === n))) f = o; }); if (f) f.material = f.material.clone(); return pieces[n] = f ? f.material : null; };
    model.traverse(o => { if (o.isMesh && o.material && o.material.name === 'Hair') o.castShadow = false; });
    /* hair: 'fade' trims the hair strands off the sides and back, leaving the short scalp layer there and the length on top */
    if (opt.hair === 'fade') model.traverse(o => {
      if (!o.isMesh || !o.material || o.material.name !== 'Hair') return;
      const m = o.material = o.material.clone();
      m.onBeforeCompile = sh => {
        sh.vertexShader = 'varying vec3 vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = position;');
        sh.fragmentShader = 'varying vec3 vRest;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { float cut = 1.772 - 0.03 * smoothstep(-0.07, -0.15, vRest.z), n = fract(sin(dot(floor(vRest.xz * 900.0), vec2(12.9898, 78.233))) * 43758.5453);
    bool fringe = vRest.z > 0.02 && abs(vRest.x) < 0.062;
    if (!fringe && vRest.y < cut + (n - 0.5) * 0.014) discard; }`);
      };
      m.customProgramCacheKey = () => 'hair-fade';
    });
    if (opt.jacket) { const m = piece('Mont'); if (m) new T.TextureLoader().load('assets/models/' + opt.jacket, tx => { tx.flipY = false; tx.encoding = T.sRGBEncoding; tx.anisotropy = 4; m.map = tx; m.needsUpdate = true; }); }
    /* trousers: a plain colour over the grey cloth picture. tee: a plain colour, no picture. boots: a tint */
    if (opt.trousers) { const m = piece('Pant'); if (m) { m.color.copy(col(opt.trousers)); new T.TextureLoader().load('assets/models/hero_clothes_grey.jpg', tx => { tx.flipY = false; tx.encoding = T.sRGBEncoding; m.map = tx; m.needsUpdate = true; }); } }
    if (opt.tee) { const m = piece('T__rt__n_'); if (m) { m.map = null; m.color.copy(col(opt.tee)); m.needsUpdate = true; } }
    if (opt.jacket) { const m = piece('Mont'); if (m) { m.roughness = 0.9; m.envMapIntensity = 0.25; m.side = T.DoubleSide; } }   /* both sides: with an arm raised you see into the sleeve, and it must not look like a hole */
    if (opt.grey) {
      const c = { jacket: piece('Mont'), pants: piece('Pant'), shirt: piece('T__rt__n_'), boots: piece('Bot') };
      for (const k in c) if (c[k]) { c[k].map = opt.grey; c[k].needsUpdate = true; }
      model.traverse(o => { if (o.isMesh) { o.castShadow = false; if (o.material && o.material.name === 'Hair') o.visible = false; } });
      R.dress = (top, legs) => { if (c.jacket) c.jacket.color.copy(top); if (c.pants) c.pants.color.copy(legs).multiplyScalar(1.5); if (R.underCol) R.underCol.copy(legs).multiplyScalar(0.7); if (c.shirt) c.shirt.color.setRGB(0.25 + 0.75 * (1 - top.r), 0.25 + 0.75 * (1 - top.g), 0.25 + 0.75 * (1 - top.b)).multiplyScalar(0.85); if (c.boots) c.boots.color.setRGB(0.35, 0.33, 0.32); };
    }
    /* hide: parts of a mesh left out by height (the T-shirt's ragged tail). under: parts of the body that sit under the trousers
       are painted the trousers' colour instead of skin, so when a pose pulls the cloth apart or the body pokes through,
       you see dark cloth, never skin and never a hole */
    if (opt.hide || opt.under) {
      const under = { value: new T.Color(0.02, 0.02, 0.024) }; R.underCol = under.value;
      if (opt.trousers) under.value.copy(col(opt.trousers)).multiplyScalar(0.6);
      const band = (m, lo, hi, paint) => {
        if (!m || m.userData.band) return; m.userData.band = true; const prev = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
        m.onBeforeCompile = (sh, r) => {
          if (prev) prev.call(m, sh, r);
          if (paint) sh.uniforms.uUnder = under;
          sh.vertexShader = 'varying float vBandY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBandY = position.y;');
          sh.fragmentShader = 'varying float vBandY;\n' + (paint ? 'uniform vec3 uUnder;\n' : '') + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  if (vBandY > ' + lo.toFixed(3) + ' && vBandY < ' + hi.toFixed(3) + ') ' + (paint ? 'diffuseColor.rgb = uUnder;' : 'discard;'));
        };
        m.customProgramCacheKey = () => key + '|band' + (paint ? 'P' : 'D') + lo + ',' + hi; m.needsUpdate = true;
      };
      const todo = [], own = new Map(); model.traverse(o => { if (o.isMesh && o.material) todo.push(o); });
      for (const o of todo) {
        const h = opt.hide || {}, u = opt.under || {}, n = h[o.name] ? o.name : o.parent && h[o.parent.name] ? o.parent.name : null;
        if (n) band(piece(n), h[n][0], h[n][1], false);
        else if (u[o.material.name]) { const k = o.material.name; let m = own.get(k); if (!m) { m = o.material.clone(); m.userData = {}; own.set(k, m); band(m, u[k][0], u[k][1], true); } o.material = m; }   /* this character's own copy: its trousers may be another colour */
      }
    }
    holder.scale.setScalar((opt.scale || 1) / R.root.scale.x); holder.rotation.y = (opt.rotate || 0) * Math.PI / 180; holder.add(model); holder.updateMatrixWorld(true);
    /* measure the rest pose while the model stands alone, facing +z */
    const wq = b => b.getWorldQuaternion(new T.Quaternion()), wp = b => b.getWorldPosition(new T.Vector3()), DOWNQ = (a, b) => new T.Quaternion().setFromUnitVectors(wp(b).sub(wp(a)).normalize(), DOWN);
    const link = (g, b, child) => ({ g, b, c: child ? DOWNQ(b, child).multiply(wq(b)) : wq(b) });
    const map = [link(R.pelvis, bones.hip), link(R.spine, bones.waist), link(R.chest, bones.chest), link(R.head, bones.head)];
    for (const sd of ['L', 'R']) { const leg = sd === 'L' ? R.legL : R.legR, arm = sd === 'L' ? R.armL : R.armR;
      map.push(link(leg.th, bones['th' + sd], bones['sh' + sd]), link(leg.shin, bones['sh' + sd], bones['ft' + sd]), link(leg.foot, bones['ft' + sd]), link(arm.sh, bones['ua' + sd], bones['fa' + sd]), link(arm.fore, bones['fa' + sd], bones['hd' + sd])); }
    const hipOff = wp(bones.hip).multiplyScalar(R.root.scale.x).sub(new T.Vector3(0, HIP * R.root.scale.x, 0));
    /* relaxed fingers instead of flat open hands */
    model.traverse(o => { const m = /_(L|R)_(Index|Mid|Ring|Pinky)([123])$/.exec(o.name) || /(Left|Right)Hand(Index|Middle|Ring|Pinky)([123])$/.exec(o.name); if (!m || !o.children.length || !o.parent) return;
      const d = wp(o.children[0]).sub(wp(o)).normalize(), ax = new T.Vector3().crossVectors(d, DOWN); if (ax.lengthSq() < 1e-6) return; ax.normalize();
      const pq = wq(o.parent), q = new T.Quaternion().setFromAxisAngle(ax, [0.42, 0.5, 0.32][m[3] - 1]); o.userData.curl = pq.clone().invert().multiply(q).multiply(pq); });
    model.traverse(o => { if (o.userData.curl) o.quaternion.premultiply(o.userData.curl); });
    if (opt.suit) {                                                      /* a one-piece visor over the mask's eye band, placed from the eye bones */
      const eL = get(['CC_Base_L_Eye', 'mixamorigLeftEye', 'LeftEye']), eR = get(['CC_Base_R_Eye', 'mixamorigRightEye', 'RightEye']);
      if (eL && eR) {
        holder.updateMatrixWorld(true); const a = wp(eL), b = wp(eR), mid = a.add(b).multiplyScalar(0.5);
        const V = opt.visor || {}, r = V.r || 0.108, vis = new T.Mesh(new T.SphereGeometry(r, 28, 6, Math.PI / 2 - 1.25, 2.5, Math.PI / 2 - 0.2, 0.4),
          new T.MeshStandardMaterial({ color: col('#07080b'), roughness: 0.1, metalness: 0.9, envMapIntensity: 1.0, side: T.DoubleSide }));
        vis.scale.set(V.sx || 0.8, 1, 1); vis.position.set(mid.x, mid.y + (V.dy || 0), mid.z + (V.dz === undefined ? -0.075 : V.dz)); vis.castShadow = false; vis.updateMatrixWorld(true); bones.head.attach(vis); R.visor = vis;
      }
    } else if (opt.shades) {                                             /* the hero's sunglasses, placed from the eye bones */
      const eL = get(['CC_Base_L_Eye', 'mixamorigLeftEye', 'LeftEye']), eR = get(['CC_Base_R_Eye', 'mixamorigRightEye', 'RightEye']);
      if (eL && eR) {
        holder.updateMatrixWorld(true); const a = wp(eL), b = wp(eR), mid = a.clone().add(b).multiplyScalar(0.5), half = Math.abs(a.x - b.x) / 2, k = half / 0.031, fz = mid.z + 0.03 * k, g = new T.Group();
        const dark = new T.MeshStandardMaterial({ color: col('#050608'), roughness: 0.1, metalness: 0.85, envMapIntensity: 0.9 }), frame = new T.MeshStandardMaterial({ color: col('#0b0c0f'), roughness: 0.35, envMapIntensity: 0.4 });
        for (const sx of [-1, 1]) { const lens = new T.Mesh(ellipsoid(0.027 * k, 0.021 * k, 0.0045 * k), dark); lens.position.set(mid.x + sx * half * 1.04, mid.y - 0.001, fz); lens.rotation.y = sx * 0.13; g.add(lens);
          const rim = new T.Mesh(new T.TorusGeometry(0.024 * k, 0.0026 * k, 6, 22), frame); rim.scale.set(1.12, 0.88, 1); rim.position.copy(lens.position); rim.rotation.y = lens.rotation.y; g.add(rim);
          const tmp = new T.Mesh(new T.BoxGeometry(0.003 * k, 0.005 * k, 0.1 * k), frame); tmp.position.set(mid.x + sx * (half + 0.03 * k), mid.y + 0.004, fz - 0.052 * k); tmp.rotation.y = sx * 0.1; g.add(tmp); }
        const br = new T.Mesh(new T.BoxGeometry(half * 0.5, 0.004 * k, 0.004 * k), frame); br.position.set(mid.x, mid.y + 0.006 * k, fz + 0.002); g.add(br);
        g.traverse(o => { if (o.isMesh) o.castShadow = false; }); g.updateMatrixWorld(true); bones.head.attach(g);   /* built in world space, then handed to the head bone */
      }
    }
    R.root.traverse(o => { if (o.isMesh) o.visible = false; });           /* the old figure stays as the hidden skeleton */
    R.root.add(holder); R.sk = { holder, map, hip: bones.hip, hipOff, handL: get(['CC_Base_L_Mid1', 'mixamorigLeftHandMiddle1']) || bones.hdL, handR: get(['CC_Base_R_Mid1', 'mixamorigRightHandMiddle1']) || bones.hdR }; R.report = 'worn over the built-in motion, ' + Math.round(tris) + ' triangles';
  }
  drive() {
    const sk = this.sk, sc = this.root.scale.x;
    this.pelvis.getWorldQuaternion(_q); this.pelvis.getWorldPosition(_v); _v.add(_v2.copy(sk.hipOff).applyQuaternion(_q));
    sk.hip.parent.updateWorldMatrix(true, false); sk.hip.position.copy(sk.hip.parent.worldToLocal(_v));
    for (const m of sk.map) { m.g.getWorldQuaternion(_q).multiply(m.c); m.b.parent.getWorldQuaternion(_q2).invert(); m.b.quaternion.copy(_q2.multiply(_q)); }
    sk.holder.updateMatrixWorld(true);
  }
};

/* ---------- the hero's suit: an original design drawn by a shader straight onto the body, so it needs no painted texture ----------
   Crimson yoke, mask, gauntlets and greaves over charcoal, gold piping where they meet, a double chevron on the chest and a dark band
   across the eyes. It is laid out in the model's rest pose (metres, y up, facing +z), so it stays put however the body moves. */
const SUIT_FRAG = `
uniform vec3 uSuitA, uSuitB, uSuitC;
varying vec3 vRest;
vec3 suitMix(vec3 p, out float trim) {
  float ax = abs(p.x), y = p.y, red, d;
  if (y > 1.0) {
    float f = ax - (0.07 + 0.23 * smoothstep(1.08, 1.44, y));          /* a panel that widens from the waist into the shoulders */
    float g = (0.5 + 0.3 * p.z) - ax;                                  /* gauntlets, cut on a slant */
    red = max(step(f, 0.0), step(g, 0.0) * step(0.34, ax));
    d = min(abs(f), ax > 0.34 ? abs(g) : 1.0);
    if (y > 1.56) {                                                    /* the mask */
      if (ax < 0.017 && (y > 1.765 || p.z < -0.045)) red = 0.0;
      float band = max(abs(y - 1.716) - 0.03, -0.035 - p.z);
      if (band < 0.0) red = 0.0;
      d = min(d, abs(band));
    }
    if (p.z > 0.0 && ax < 0.072 && y > 1.2 && y < 1.45) {              /* chest mark */
      float c = min(abs(y - (1.392 - 0.62 * ax)), abs(y - (1.35 - 0.62 * ax)));
      d = min(d, max(0.0, c - 0.005));
    }
  } else {
    float h = y - (0.43 + 0.35 * p.z);                                 /* greaves */
    red = step(h, 0.0); d = abs(h);
    if (y < 0.03) red = 0.0;
  }
  d = min(d, abs(y - 1.0));                                            /* belt line */
  trim = 1.0 - smoothstep(0.0042, 0.0042 + max(fwidth(d), 0.0004), d);
  return mix(mix(uSuitB, uSuitA, red), uSuitC, trim);
}
`;
function suitMaterial(src) {
  const m = src.clone(); m.map = null; m.color.setRGB(1, 1, 1); m.transparent = false; m.alphaTest = 0; m.side = T.FrontSide; m.roughness = 0.56; m.metalness = 0; m.envMapIntensity = 0.5;
  if (m.normalMap) m.normalScale.set(0.7, 0.7);
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    sh.uniforms.uSuitA = { value: col('#b5121f') }; sh.uniforms.uSuitB = { value: col('#101116') }; sh.uniforms.uSuitC = { value: col('#f2a93b') };
    sh.vertexShader = 'varying vec3 vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = position;');
    sh.fragmentShader = SUIT_FRAG + sh.fragmentShader
      .replace('#include <map_fragment>', 'float sTrim; diffuseColor.rgb = suitMix(vRest, sTrim);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.32, sTrim);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uSuitC * sTrim * 0.1;');
  };
  m.customProgramCacheKey = () => 'hero-suit';
  return m;
}
/* body and boots take the suit; hair, street clothes, eyes and lashes are put away */
function suitUp(model) {
  model.traverse(o => {
    if (!o.isMesh) return;
    const one = m => /^Std_(Skin|Nails)/.test(m.name) || /^Bot/.test(o.name) || (o.parent && /^Bot/.test(o.parent.name));
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.every(one)) { o.visible = false; o.castShadow = false; return; }
    const made = mats.map(suitMaterial); o.material = Array.isArray(o.material) ? made : made[0];
  });
}

/* ---------- a rigged .glb character. Same interface as PN.Character ---------- */
const CLIPS = { idle: ['idle', 'stand', 'breath'], walk: ['walk'], run: ['run', 'jog'], sprint: ['sprint', 'fastrun'], jump: ['jump'], fall: ['fall', 'air'], land: ['land'], roll: ['roll'], hang: ['hang', 'swing', 'rope'], dive: ['dive'] };
const FALLBACK = { idle: [], walk: ['run', 'idle'], run: ['sprint', 'walk', 'idle'], sprint: ['run', 'walk', 'idle'], jump: ['fall', 'idle'], fall: ['jump', 'idle'], hang: ['fall', 'jump', 'idle'], dive: ['fall', 'jump', 'idle'] };
const REF = { walk: 1.6, run: 6.2, sprint: 12.5 };                       /* ground speed each clip is authored for, m/s */
const _q3 = new T.Quaternion(), _b = new T.Box3();

PN.ModelCharacter = class {
  constructor(gltf, opt) {
    const root = new T.Group(), tilt = new T.Group(), model = gltf.scene, bones = [];
    model.rotation.y = (opt.rotate || 0) * Math.PI / 180; model.updateMatrixWorld(true);
    let skinned = false; model.traverse(o => { if (o.isSkinnedMesh) skinned = true; if (o.isBone) bones.push(o); if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    /* size it to 1.8 m with the feet on the ground. A skinned mesh is measured by its bones, because its raw geometry can be in other units */
    let minY, maxY, cx, cz;
    if (skinned && bones.length) {
      minY = 1e9; maxY = -1e9; let sx = 0, sz = 0, top = false;
      for (const b of bones) { b.getWorldPosition(_v); minY = Math.min(minY, _v.y); maxY = Math.max(maxY, _v.y); sx += _v.x; sz += _v.z; if (/top|end/i.test(b.name) && /head/i.test(b.name)) top = true; }
      cx = sx / bones.length; cz = sz / bones.length; if (!top) maxY = minY + (maxY - minY) * 1.1;
    } else { _b.setFromObject(model); minY = _b.min.y; maxY = _b.max.y; cx = (_b.min.x + _b.max.x) / 2; cz = (_b.min.z + _b.max.z) / 2; }
    const k = (opt.height || 1.8) / Math.max(1e-6, maxY - minY), holder = new T.Group();
    holder.scale.setScalar(k); holder.position.set(-cx * k, -minY * k - HIP, -cz * k); holder.add(model);
    tilt.position.y = HIP; tilt.add(holder); root.add(tilt); PN.scene.add(root);
    Object.assign(this, { root, tilt, model, ropeSide: 1, time: 0, dist: 0, flip: null, lock: 0, cur: null, rx: 0, rz: 0 });

    /* animation clips, matched by name */
    this.mixer = new T.AnimationMixer(model); this.act = {}; this.kind = {};
    const norm = n => n.toLowerCase().replace(/[^a-z]/g, ''), own = {};
    for (const key in CLIPS) { const clip = gltf.animations.find(a => CLIPS[key].some(w => norm(a.name).includes(w))); if (clip) own[key] = clip; }
    for (const clip of gltf.animations) for (const tr of clip.tracks) {     /* keep every clip in place: the game moves the character */
      if (!/\.position$/.test(tr.name) || !/hips|pelvis|root/i.test(tr.name)) continue;
      const v = tr.values; for (let i = 3; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
    }
    for (const key in CLIPS) {
      let use = own[key] ? key : null; if (!use) for (const f of (FALLBACK[key] || [])) if (own[f]) { use = f; break; }
      if (!use) continue; this.kind[key] = use;
      this.act[key] = this.act[use] || this.mixer.clipAction(own[use]);
    }
    this.clipNames = Object.keys(own);

    /* hands, found by name, with the arm bones above them for aiming the rope arm */
    let hands = []; model.traverse(o => { if (/hand/i.test(o.name) && !/thumb|index|middle|ring|pinky|finger/i.test(o.name)) hands.push(o); });
    if (hands.some(o => o.isBone)) hands = hands.filter(o => o.isBone);
    root.updateMatrixWorld(true);
    const arm = h => { if (!h) return null; const fore = h.parent, upper = fore && fore.parent; return { hand: h, fore, upper, rest: fore ? fore.quaternion.clone() : null }; };
    if (hands.length >= 2) { hands.sort((a, b) => a.getWorldPosition(_v).x - b.getWorldPosition(_v2).x); this.armR = arm(hands[0]); this.armL = arm(hands[hands.length - 1]); }
    this.report = this.clipNames.length ? 'animations: ' + this.clipNames.join(', ') : 'no animations found, so it will not move its limbs';
  }
  setVisible(f) { this.root.visible = f; }
  hand(side, out) { const a = side > 0 ? this.armL : this.armR; if (a) return a.hand.getWorldPosition(out); return out.copy(this.root.position).setY(this.root.position.y + 1.75); }
  play(key, fade) {
    const a = this.act[key]; if (!a || a === this.cur) return;
    a.reset(); a.setLoop(T.LoopRepeat, Infinity); a.clampWhenFinished = false; a.fadeIn(fade).play(); if (this.cur) this.cur.fadeOut(fade); this.cur = a;
  }
  once(key, fade) {
    const a = this.act[key]; if (!a || this.kind[key] !== key) return false;
    a.reset(); a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.fadeIn(fade).play(); if (this.cur && this.cur !== a) this.cur.fadeOut(fade);
    this.cur = a; this.lock = Math.min(0.9, a.getClip().duration * 0.85); return true;
  }
  update(dt, s) {
    this.time += dt; const sp = s.speed, run = clamp((sp - 3) / 9, 0, 1);
    if (s.ev.attach) this.ropeSide = s.hand || -this.ropeSide;
    if (s.ev.flip && !PN.reduceMotion) this.flip = { t: 0, dur: 0.62 };
    if (s.ev.land) { this.flip = null; if (s.ev.land > 15 && sp > 6) this.once('roll', 0.08) || this.once('land', 0.08); else if (s.ev.land > 8) this.once('land', 0.08); }
    let st, ts = 1, rx = 0, rz = 0;
    if (s.rope) {
      st = 'hang'; const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), ax = s.rope.x - s.pos.x, az = s.rope.z - s.pos.z, up = Math.max(1, s.rope.y - s.pos.y - 1.3);
      rx = clamp(Math.atan2(ax * fx + az * fz, up), -1.25, 1.25) * 0.8; rz = clamp(-Math.atan2(ax * fz - az * fx, up) * 0.7, -0.7, 0.7);
    } else if (s.dive) { st = 'dive'; if (this.kind.dive !== 'dive') rx = clamp(Math.atan2(sp, s.vy), 0.2, 2.75); }
    else if (!s.grounded) { st = s.vy > 1.5 ? 'jump' : 'fall'; rx = clamp(0.1 - s.vy * 0.01, -0.12, 0.4); }
    else {
      st = sp < 0.6 ? 'idle' : sp < 4.2 ? 'walk' : sp < 9.5 ? 'run' : 'sprint';
      const kind = this.kind[st]; if (REF[kind]) ts = clamp(sp / REF[kind], 0.5, 1.9);
      rz = clamp(-s.turn * 0.05 * clamp(sp / 10, 0, 1), -0.28, 0.28); rx = clamp(s.accel * 0.01, -0.08, 0.12);
      this.dist += sp * dt; if (sp > 1.5 && this.dist > lerp(0.75, 1.9, run)) { this.dist = 0; if (s.onStep) s.onStep(run); }
    }
    if (this.lock > 0) { this.lock -= dt; if (!s.grounded || s.rope) this.lock = 0; }
    if (this.lock <= 0) this.play(st, st === 'hang' || st === 'jump' ? 0.12 : 0.2);
    if (this.cur) this.cur.timeScale = this.lock > 0 ? 1 : ts;
    let spin = 0;
    if (this.flip) { this.flip.t += dt; const u = this.flip.t / this.flip.dur; if (u >= 1 || s.rope) this.flip = null; else spin = TAU * smooth(0, 1, u); }
    this.rx = damp(this.rx, rx, 10, dt); this.rz = damp(this.rz, rz, 10, dt);
    this.tilt.rotation.set(this.rx + spin, 0, this.rz);
    this.root.position.copy(s.pos); this.root.rotation.y = s.yaw;
    this.mixer.update(dt); this.root.updateMatrixWorld(true);
    /* point the rope arm at the anchor and straighten the elbow */
    const a = s.rope ? (this.ropeSide > 0 ? this.armL : this.armR) : null;
    if (a && a.upper && a.fore && a.upper.parent) {
      a.upper.getWorldPosition(_v); a.fore.getWorldPosition(_v2); _v2.sub(_v);
      if (_v2.lengthSq() > 1e-8) {
        _v2.normalize(); const tx = s.rope.x - _v.x, ty = s.rope.y - _v.y, tz = s.rope.z - _v.z, tl = Math.hypot(tx, ty, tz) || 1;
        _q.setFromUnitVectors(_v2, _v.set(tx / tl, ty / tl, tz / tl)); a.upper.getWorldQuaternion(_q2); _q.multiply(_q2);
        a.upper.parent.getWorldQuaternion(_q3).invert(); a.upper.quaternion.copy(_q3.multiply(_q)); a.fore.quaternion.slerp(a.rest, 0.85);
        this.root.updateMatrixWorld(true);
      }
    }
  }
};
})(window.PN);
