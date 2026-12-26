// ตลาดเช้า: เดินเลือกของ เห็ด สมุนไพร เนื้อ แล้วเดินกลับบ้าน
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, eyes, faces, pile, EDGE } from './common.js';
import { IM } from '../../js/ink/sets.js';
import { basket } from './start.js';
import piles from './piles.js';
const { THREE } = U, V3 = THREE.Vector3, Qn = THREE.Quaternion;
const { CX, CY, SX } = IM, girl = S => S.char('girl');

/** คนขาย: ป้าจัดผัก ลุงหั่นเนื้อ */
function auntie(S, t, busy = true) {
  const a = S.char('auntie').at(-SX + .10, 0, -.05, PI / 2).body({ seed: 2.1, spine: [.10, 0, 0], chest: [.06, 0, 0] }).face('smile').lookAt(busy ? [-1.9, .9, .15] : [-.6, 1.4, -.3], .7);
  if (busy) for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1, u = t * 2.2 + (m > 0 ? 0 : 2); a.hand(q, { p: a.local(m * .14 + .02 * Math.sin(u), CY + .27 + .025 * Math.max(0, Math.sin(u)), .40), f: a.dir(-m * .3, -.35, 1), d: [0, -1, 0], pose: 'cup', anchor: 'palm' }); }
  return a;
}
function uncle(S, t, chop = true) {
  const u = S.char('uncle').at(SX - .16, 0, 0, -PI / 2).body({ seed: 1.3, spine: [.12, 0, 0], chest: [.10, 0, 0], scale: 1.05 }).face('smile').lookAt(chop ? [1.77, .95, 0] : [.8, 1.4, 0], .7);
  if (chop) {
    const c = [1.78, CY + .105, -.02], k = Math.max(0, Math.sin(t * TAU * 1.2)) ** .7, b = S.prop('beef_raw', 'ub').at(c).rot(0, PI / 2, 0).size(.9), n = S.prop('knife', 'uk').at(c[0] - .06, c[1] + .080 + .12 * k, c[2] - .055).rot(.25 * k, PI / 2 + .0, 0, 'YXZ');
    S.grab(u, 'R', n, 'knife', { pole: u.dir(-.8, -.4, -.4) }); u.hand('L', { p: [c[0] + .01, c[1] + .088, c[2] + .075], f: u.dir(-.5, -.35, 1), d: [0, -1, 0], pose: 'claw', anchor: 'palm', pole: u.dir(.8, -.4, -.4), touch: { on: b, palm: 1, reach: .014 } });
  }
  return u;
}
/** ตะกร้าคล้องท่อนแขน: หูหิ้วพาดขวางบนแขนล่าง ปากตะกร้าหันตามแนวแขน  k = พาดตรงไหนของแขนล่าง (0 ศอก 1 ข้อมือ)  out = แขนอยู่ค่อนไปด้านในของหูกี่เมตร (ตะกร้าพิงข้างตัว ไม่จมเข้าไปในตัว)  tilt = ก้นเหวี่ยงออก */
function onArm(S, h, has, { side = 'L', key = 'bk', s = .80, k = .42, ry = 0, sw = 0, out = .080, tilt = .06 } = {}) {
  h.apply(); const m = side === 'L' ? 1 : -1, a = h.b['fore_' + side].getWorldPosition(new V3()), b = h.b['hand_' + side].getWorldPosition(new V3()), p = a.clone().lerp(b, k), d = b.sub(a), up = (.0465 - .024 * k + .0105 * s) * Math.min(1.5, d.length() / Math.hypot(d.x, d.z));
  const B = basket(S, key, has).size(s).rot(sw, Math.atan2(d.x, d.z) + ry, m * tilt, 'YXZ'), c = new V3(-m * out, .148 + .165 * (1 - (out / .188) ** 2) ** .425, 0).multiplyScalar(s).applyQuaternion(B.o.quaternion); p.y += up; return B.at(p.sub(c));
}
/** แขนที่คล้องตะกร้า: งอศอกพาดหน้าตัว กางออกพอให้ตะกร้าห้อยข้างลำตัวได้ */
const ARM = { x: .245, y: 1.02, z: .225 }, bent = (h, q, o = {}) => { const m = q === 'L' ? 1 : -1, a = { ...ARM, ...o }; return h.hand(q, { p: h.local(m * a.x, a.y, a.z), f: h.dir(-m * .35, .25, 1), d: h.dir(-m * .75, .1, -.3), pose: 'relax', anchor: 'palm', pole: h.dir(m * 1.1, -1, -.3) }); };
const walk = (S, t, z, v = .80) => { const h = A.stroll(girl(S), 0, z, 0, v * t, .95); return bent(h, 'L', { y: 1.02 + .010 * Math.cos(t * 8) }); };
const others = (S, t, z1 = -4.6, z2 = -6.4) => { A.stroll(S.char('walker1'), .62, z1 + .50 * t, 0, .50 * t + .4, .75).face('smile').body({ seed: 4 }); A.stroll(S.char('walker2'), -.55, z2 + 5 - .55 * t, PI, .55 * t, .80).face('smile').body({ seed: 5 }); };

// เห็ดบนกระด้ง กองทับกันตามน้ำหนักจริง (piles.js)
const TR = [-CX - .235, CY + .002, 0], tray = (S, skip = []) => pile(S, piles.tray, TR, { only: k => !skip.includes(k) }), PICK = ['tray18', 'tray17'];      // PICK = สองดอกบนยอดกองที่หยิบ

/** เสียงก้าวเท้า: เวลาที่ส้นแตะพื้นจริง */
const STEP_W = [.34, .94, 1.54, 2.13, 2.73, 3.33, 3.93], STEP_H = [.33, .88, 1.45, 2.01, 2.58, 3.13], steps = T => T.map((x, i) => [x, i % 2 ? 'n_step2' : 'n_step1', { gain: .8, rate: 1 + .04 * (i % 3) }]);

export const market = [
  {
    id: 'walk', name: 'เดินตลาดเช้า', dur: 4, speed: 1.25, set: 'market',
    act(S, t) {
      const z = -2.0 + .8 * t, h = walk(S, t, z).face(faces(t, [[0, 'smile'], [2, 'happy']])), g = kf(t, [[0, .2], [1.1, -1], [2.3, -1], [3.1, .9], [4, .9]], 'io'); h.lookAt([g * 2.4, 1.25, z + 2.2], .7); others(S, t); auntie(S, t); uncle(S, t);
      onArm(S, h, '', { sw: Math.sin(h.p.walk.phase) * .07 }); S.shadowBox([0, 1, z], 1.25); S.light([.95, .9, .6]);
    },
    cams: [[0, (S, t) => { S.R.look.soft = 1.3; const z = -2.0 + .8 * t; return S.camera([.42 - .05 * t, 1.30, z + 2.55 - .10 * t], [.03, 1.09, z], 40, { hand: .5 }); }]],
    cues: [[0, 'amb_village', { dur: 22.6 }], ...steps(STEP_W)],
  },
  {
    id: 'pick', name: 'เลือกเห็ด', dur: 4, speed: 1.3, set: 'market',
    act(S, t) {
      const yaw = -PI / 2 + .70, rc = 1 - E.io(seg(t, .60, 1.05)) + E.io(seg(t, 1.98, 2.44)) * (1 - E.io(seg(t, 2.64, 3.1))), h = girl(S).at(-.925, 0, .06, yaw).body({ spine: [.12 + .12 * rc, .06 + .14 * rc, 0], chest: [.12 + .08 * rc, .08 + .24 * rc, 0], neck: [-.12 * rc, -.16 * rc, 0] }).lookAt([TR[0], .9, 0], .8).face('down'), a = auntie(S, t, false).lookAt([-1.05, 1.4, 0], .8); a.face('happy');
      for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; a.hand(q, { p: a.local(m * .045, 1.04, m > 0 ? .185 : .205), f: a.dir(-m * .95, -.15, .30), d: a.dir(0, -.1, -1), pose: 'relax', anchor: 'palm' }); }      // ประสานมือหน้าผ้ากันเปื้อน (วางบนแผงแล้วมือจมลังข้าวโพด)
      const B = basket(S, 'bk', 'ablt').at(-1.112, .615, .222).rot(0, yaw, 0).size(.80);      // ยืนหันข้างให้แผง ตะกร้าอยู่ระหว่างตัวกับแผงพอดี ไม่จมทั้งสองฝั่ง
       h.hand('L', { p: B.world(.052, .3035, 0), f: h.dir(-.45, -.55, .6), d: h.dir(-.6, -.7, -.2), pose: 'grip', pole: h.dir(.9, -.3, -.4), touch: { on: B, reach: .02 } });
      // เห็ดสองดอก: จากกองบนกระด้ง (ตำแหน่งจริงในกอง) -> ยกดู -> ปล่อยลงที่ของมันในตะกร้า   c = กลางหมวกเห็ดที่นิ้วจับ
      const cap = (p, q, s) => new V3(0, .028 * s, 0).applyQuaternion(q).add(p), qB = B.o.getWorldQuaternion(new Qn()), M = PICK.map((k, j) => { const [, p, q, s] = piles.tray[k], [, bp, bq, bs] = piles.basket[['m1', 'm3'][j]], q0 = new Qn(...q), q1 = qB.clone().multiply(new Qn(...bq)), s1 = bs * .8; return { s, s1, q0, q1, c0: cap(new V3(TR[0] + p[0], TR[1] + p[1], TR[2] + p[2]), q0, s), c1: cap(B.world(...bp), q1, s1) }; });
      const home = [TR[0] + .16, 1.02, -.16], show = [TR[0] + .10, 1.10, .035], drop = M.map(m => [m.c1.x, m.c1.y + .060, m.c1.z]), at = j => U.arr(M[j].c0), T = [[.50, 1.98], [2.55, 3.40]];
      const p = path(t, [[0, home], [.42, at(0)], [.55, at(0)], [1.05, show], [1.45, show], [1.90, drop[0]], [2.02, drop[0]], [2.48, at(1)], [2.60, at(1)], [3.0, [show[0], show[1] - .05, .06]], [3.32, drop[1]], [3.45, drop[1]], [4, [TR[0] + .16, 1.04, -.14]]]);
      tray(S, PICK); const up = E.io(seg(t, .6, 1.05)) * (1 - E.io(seg(t, 1.45, 1.9))), qh = new Qn().setFromEuler(new THREE.Euler(.15 + .75 * up, .5 * up * Math.sin((t - 1) * 4.2) + 1.2, 0, 'YXZ')); let held = null;
      M.forEach((m, j) => { const [t0, t1] = T[j], q = S.prop('mushroom', 'pk' + j), k = E.in(seg(t, t1, t1 + .12)), g = E.io(seg(t, t0 + .05, t0 + .45)), Q = m.q0.clone().slerp(qh, g).slerp(m.q1, E.io(seg(t, t1 - .35, t1 + .10))), s = lerp(m.s, m.s1, seg(t, t0 + .1, t1)), c = t < t0 ? m.c0 : t < t1 ? new V3(...p) : new V3(...drop[j]).lerp(m.c1, k); q.quat(t < t0 ? m.q0 : Q).size(s).at(c.clone().sub(new V3(0, .028 * s, 0).applyQuaternion(q.o.quaternion))); if (t > t0 - .12 && t < t1) held = [q, smooth(seg(t, t0 - .12, t0)) * (1 - smooth(seg(t, t1 - .05, t1)))]; });
      h.hand('R', { p, f: h.dir(lerp(.22, -.30, rc), -.80 + .35 * up, .56), d: h.dir(.55, -.42, -.55), pose: ['cup', 'dust', held ? .35 * held[1] : 0], anchor: 'pinch3', pole: h.dir(-.9, -.35, -.2), ...(held && { touch: { on: held[0], k: held[1], reach: .045, fingers: ['thumb', 'index', 'middle', 'ring'] } }) });
      S.shadowBox([-1.45, .95, .05], .70); S.light([.95, .9, .34], 1);
    },
    cams: [[0, (S, t) => { const k = E.io(seg(t, 1.35, 1.95)) * (1 - E.io(seg(t, 2.10, 2.55))) + E.io(seg(t, 2.85, 3.4)); return eyes(S, [lerp(-1.60, -1.35, k), lerp(.86, .80, k), lerp(-.020, .120, k)], 58); }]],
    cues: [[.40, 'n_pick', { gain: .8 }], [1.98, 'n_drop', { gain: .8 }], [2.44, 'n_pick', { gain: .8, rate: 1.06 }], [3.38, 'n_drop', { gain: .8, rate: 1.08 }]],
  },
  {
    id: 'herb', name: 'ดมสมุนไพร', dur: 3.5, speed: 1.2, set: 'market',
    act(S, t) {
      const up = E.io(seg(t, .0, .75)), dn = E.io(seg(t, 2.65, 3.3)), h = girl(S).at(-.86, 0, -1.72, -PI / 2).body({ spine: [.03, 0, 0], neck: [.06 * up * (1 - dn), 0, 0], head: [.05 * up * (1 - dn), 0, .05 * Math.sin(t * 1.5)] }); h.face(faces(t, [[0, 'smile'], [.75, 'smell'], [2.55, 'happy']])); if (t > 2.5) h.lookAt([-2.0, 1.35, -.9], .8 * E.io(seg(t, 2.5, 2.9)));
      const n = h.mouth(.0, .070), hi = U.arr(n), lo = U.arr(h.local(-.06, 1.10, .33)), g = U.mix3(U.mix3(lo, hi, up), U.arr(h.local(-.03, 1.18, .30)), dn), b = S.prop('herbs', 'nose'), ax = h.dir(.10 - .25 * (1 - up), 1, .10);
      const z = ax.clone().normalize(), y = h.dir(0, 0, 1).addScaledVector(z, -h.dir(0, 0, 1).dot(z)).normalize(), x = new V3().crossVectors(y, z), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), st = new V3(...g).addScaledVector(z, -.195); b.at(st).quat(q).size(.95);
      h.hand('R', { p: U.arr(st.clone().addScaledVector(z, .018)), f: h.dir(.80, .20, .35), d: h.dir(.25, .10, -1), pose: 'fist', anchor: 'grip', pole: h.dir(-.75, -1, -.2) }); bent(h, 'L');
      onArm(S, h, 'ablmt'); uncle(S, t); others(S, t + 3, -3.0, -8); S.shadowBox([-.95, 1.15, -1.72], .62); S.light([-.85, .9, .6]);
    },
    cams: [[0, (S, t, l) => { S.R.look.soft = 2.6; return S.camera([-2.02 + .04 * l, 1.33, -1.40], [-.86, 1.235, -1.735], 35, { hand: .35 }); }]],
    cues: [[.05, 'n_rustle', { gain: .8 }], [.95, 'n_sniff', { gain: .8 }], [2.6, 'n_rustle', { gain: .45, rate: .94 }]],
  },
  {
    id: 'meat', name: 'รับเนื้อสันใน', dur: 4, speed: 1.3, set: 'market',
    act(S, t) {
      const k1 = E.io(seg(t, .25, 1.25)), k2 = E.io(seg(t, 2.35, 3.2)), h = girl(S).at(1.10, 0, .0, PI / 2).body({ spine: [.12 - .08 * k2, 0, 0], chest: [.12 - .08 * k2, 0, 0] }).lookAt([1.6, 1.05, 0], .6), u = uncle(S, t, false); u.face(faces(t, [[0, 'smile'], [1.5, 'happy']])).body({ spine: [.12 + .06 * k1, 0, 0], chest: [.10 + .08 * k1, 0, 0] }).lookAt(U.mix3([1.5, 1, 0], [.9, 1.42, 0], E.io(seg(t, .85, 1.30))), .8);
      const c = U.mix3(U.mix3([1.80, CY + .135, 0], [1.62, 1.055, 0], k1), [1.43, 1.01, 0], k2); c[1] += .004 * Math.sin(t * 5); const L = S.prop('bleaf').at(c).size(1, 1, .92), b = S.prop('beef_raw').at(c[0], c[1] + .003, c[2]).rot(0, .05, 0).size(.98);
      // จับใบตองคนละด้าน: นิ้วประคองใต้ใบ โป้งพาดบน เห็นมือทั้งสี่ข้างในจอ
      const hold = (who, q, x, side) => { const m = q === 'L' ? 1 : -1, w = L.world(x, .0135, side * m * .121); return { p: [w.x, w.y, w.z], f: who.dir(-m * .16, -.10, 1), d: who.dir(-m * .92, .40, 0), pose: 'edge', anchor: EDGE, pole: who.dir(m * .8, -.7, -.3) }; };
      const off = E.io(seg(t, 2.05, 2.7)), r = E.io(seg(t, 1.05, 1.85));
      for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1, g = hold(u, q, .095, 1); if (k2 > 0) { g.p[0] = Math.max(g.p[0], 1.62 + .095 - .05 * k2); } g.p[0] += .17 * off; g.p[1] -= .02 * off; g.p[2] += m * .035 * off; g.d = u.dir(-m * lerp(.92, .62, off), lerp(.40, -.78, off), 0); g.pose = ['edge', 'relax', off]; u.hand(q, g); }
      for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1, g = hold(h, q, -.090, -1); g.p = U.mix3([1.30, .86, -m * .20], g.p, r); g.pose = ['relax', 'edge', r]; h.hand(q, g); }
      S.shadowBox([1.7, 1.05, 0], .85); S.light([-.95, .9, .38]);
    },
    cams: [[0, (S, t) => { const k = E.io(seg(t, 1.5, 2.7)); return eyes(S, [lerp(2.12, 1.52, k), lerp(1.27, 1.03, k), 0], lerp(62, 60, k)); }]],
    cues: [[.30, 'n_leaf', { gain: .7 }], [1.55, 'n_leaf', { gain: .8, rate: .92 }], [2.5, 'n_cloth', { gain: .5 }]],
  },
  {
    id: 'thanks', name: 'ขอบคุณค่ะ', dur: 3, speed: 1.15, set: 'market',
    act(S, t) {
      const k = E.io(seg(t, .15, .60)) * (1 - E.io(seg(t, 1.95, 2.45))), bow = E.io(seg(t, .5, .95)) * (1 - E.io(seg(t, 1.5, 1.95))), h = girl(S).at(.80, 0, 0, PI / 2).body({ spine: [.03 + .08 * bow, 0, 0], chest: [.02 + .08 * bow, 0, 0], neck: [.20 * bow, 0, 0], head: [.20 * bow, 0, .04 * Math.sin(t * 2) * (1 - bow)] }).face(['happy', 'joy', smooth(seg(bow, .25, .80))]).lookAt([2.3, 1.45, .1], .6 * (1 - bow));
      for (const q of ['L', 'R']) {      // ไหว้: ศอกอยู่ต่ำข้างตัว (ซ้ายกางนิดหนึ่งให้ตะกร้า) ปลายนิ้วถึงคาง  ก่อนและหลังไหว้แขนห้อยสบาย ๆ
        const m = q === 'L' ? 1 : -1, p0 = q === 'L' ? [1.1, -1, -.3] : [-.5, 0, -1], p1 = q === 'L' ? [1.3, -1, -.05] : [-.8, -1, -.1]; if (q === 'L') bent(h, q, { y: 1.045 }); else h.hand(q, { p: h.local(-.232, .742, .055), f: h.dir(.02, -1, .16), d: h.dir(1, 0, .15), pose: 'relax', anchor: 'palm', pole: h.dir(...p0) });
        if (k > 0) { const was = h.snap(q); h.hand(q, { p: h.local(m * .004, 1.255 - .02 * bow, .175 + .06 * Math.sin(PI * k) / Math.max(k, .3)), f: h.dir(-m * .02, 1, .16), d: h.dir(-m, 0, 0), pose: 'flat', anchor: [.075, -.0135, 0], pole: h.dir(...U.mix3(U.norm(p0), U.norm(p1), k)), elbow: 1 - k }).ease(q, was, k); }
      }
      onArm(S, h, 'ablmthp', { k: lerp(.42, .15, k), sw: .05 * Math.sin(t * 3) });      // ยกมือไหว้ หูตะกร้าไหลลงไปที่ข้อพับศอก
      auntie(S, t); others(S, t + 1, -5, -8); S.shadowBox([.8, 1.1, 0], .75); S.light([1, .9, .34], -1);
    },
    cams: [[0, (S, t, l) => { S.R.look.soft = 2.4; return S.camera([2.02 - .05 * l, 1.38, .36], [.80, 1.215, -.005], 38, { hand: .35 }); }]],
    cues: [[.25, 'n_cloth', { gain: .7 }], [.55, 'n_creak', { gain: .35 }], [1.95, 'n_cloth', { gain: .5, rate: .94 }]],
  },
  {
    id: 'gohome', name: 'หิ้วตะกร้ากลับบ้าน', dur: 3.5, speed: 1.25, set: 'market',
    act(S, t) { const z = -.9 + .85 * t, h = walk(S, t, z, .85).face('happy').lookAt([.3, 1.3, z + 3], .5); onArm(S, h, 'ablmthp', { sw: Math.sin(h.p.walk.phase) * .08 }); auntie(S, t); uncle(S, t); others(S, t + 2, -4.2, -7); S.shadowBox([.1, .95, z], 1.2); S.light([1, .9, .5]); },
    cams: [
      [0, (S, t) => { S.R.look.soft = 2.2; const z = -.9 + .85 * t; return S.camera([.80, 1.20, z + 1.62], [.10, 1.04, z + .05], 38, { hand: .5 }); }],
      [1.75, (S, t) => { S.R.look.soft = 1; const z = -.9 + .85 * t; return S.camera([-.35, 1.42, z - 2.3 - .15 * (t - 1.75)], [.10, 1.22, z + .5], 42, { hand: .5 }); }],
    ],
    cues: [...steps(STEP_H), [.3, 'n_creak', { gain: .3 }], [1.6, 'n_creak', { gain: .25, rate: .93 }]],
  },
];
