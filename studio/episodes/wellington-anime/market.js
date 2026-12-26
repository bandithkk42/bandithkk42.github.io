// ตลาดเช้า: เดินเลือกของ เห็ด สมุนไพร เนื้อ แล้วเดินกลับบ้าน
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, eyes, faces, EDGE } from './common.js';
import { IM } from '../../js/ink/sets.js';
import { basket } from './start.js';
const { THREE } = U, V3 = THREE.Vector3;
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
    S.grab(u, 'R', n, 'knife', { pole: u.dir(-.8, -.4, -.4) }); u.hand('L', { p: [c[0] + .01, c[1] + .088, c[2] + .075], f: u.dir(-.5, -.35, 1), d: [0, -1, 0], pose: 'claw', anchor: 'palm', pole: u.dir(.8, -.4, -.4) });
  }
  return u;
}
/** ตะกร้าคล้องท่อนแขน: หูหิ้วพาดขวางบนแขนล่าง ปากตะกร้าหันตามแนวแขน */
function onArm(S, h, has, { side = 'L', key = 'bk', s = .80, k = .42, ry = 0, sw = 0 } = {}) {
  h.apply(); const a = h.b['fore_' + side].getWorldPosition(new V3()), b = h.b['hand_' + side].getWorldPosition(new V3()), p = a.clone().lerp(b, k), d = b.sub(a);
  return basket(S, key, has).at(p.x, p.y + .034 - .302 * s, p.z).rot(sw, Math.atan2(d.x, d.z) + ry, 0, 'YXZ').size(s);
}
const walk = (S, t, z, v = .80) => { const h = A.stroll(girl(S), 0, z, 0, v * t, .95); return h.hand('L', { p: h.local(.205, 1.02 + .010 * Math.cos(t * 8), .235), f: h.dir(-.45, .25, 1), d: h.dir(-.75, .1, -.3), pose: 'relax', anchor: 'palm', pole: h.dir(.7, -1, -.4) }); };
const others = (S, t, z1 = -4.6, z2 = -6.4) => { A.stroll(S.char('walker1'), .62, z1 + .50 * t, 0, .50 * t + .4, .75).face('smile').body({ seed: 4 }); A.stroll(S.char('walker2'), -.55, z2 + 5 - .55 * t, PI, .55 * t, .80).face('smile').body({ seed: 5 }); };

// เห็ดบนกระด้ง
const TR = [-CX - .235, CY + .016, 0], MU = [];
[[0, 0], ...Array.from({ length: 6 }, (_, i) => [.075, i * 1.047 + .2]), ...Array.from({ length: 11 }, (_, i) => [.148, i * .571])].forEach(([r, a], i) => MU.push([TR[0] + Math.sin(a) * r, TR[1] + .002, TR[2] + Math.cos(a) * r, a * 2 + i, i % 3 === 1 ? 1.25 : .12 * (i % 4), 1.0 + .16 * hash(i + 3)]));
[...Array.from({ length: 5 }, (_, i) => [.058, i * 1.257 + .8])].forEach(([r, a], i) => MU.push([TR[0] + Math.sin(a) * r, TR[1] + .040, TR[2] + Math.cos(a) * r, a * 3, .35 * (i % 2 ? 1 : -1), 1.08]));
const tray = (S, skip = []) => MU.forEach(([x, y, z, r, tilt, s], i) => { if (!skip.includes(i)) S.prop('mushroom', 'tray' + i).at(x, y + (tilt > 1 ? .018 : 0), z).rot(tilt, r, 0, 'YXZ').size(s); });

/** เสียงก้าวเท้า: เวลาที่ส้นแตะพื้นจริง */
const STEP_W = [.34, .94, 1.54, 2.13, 2.73, 3.33, 3.93], STEP_H = [.33, .88, 1.45, 2.01, 2.58, 3.13], steps = T => T.map((x, i) => [x, i % 2 ? 'n_step2' : 'n_step1', { gain: .8, rate: 1 + .04 * (i % 3) }]);

export const market = [
  {
    id: 'walk', name: 'เดินตลาดเช้า', dur: 4, speed: 1.25, set: 'market',
    act(S, t) {
      const z = -2.0 + .8 * t, h = walk(S, t, z).face(faces(t, [[0, 'smile'], [2, 'happy']])), g = kf(t, [[0, .2], [1.1, -1], [2.3, -1], [3.1, .9], [4, .9]], 'io'); h.lookAt([g * 2.4, 1.25, z + 2.2], .7); others(S, t); auntie(S, t); uncle(S, t);
      onArm(S, h, '', { sw: Math.sin(h.p.walk.phase) * .07 }); S.shadowBox([0, 1, z], 1.25); S.light([.55, 1, .62]);
    },
    cams: [[0, (S, t) => { S.R.look.soft = 1.3; const z = -2.0 + .8 * t; return S.camera([.42 - .05 * t, 1.30, z + 2.55 - .10 * t], [.03, 1.09, z], 40, { hand: .5 }); }]],
    cues: [[0, 'amb_village', { dur: 22.6 }], ...steps(STEP_W)],
  },
  {
    id: 'pick', name: 'เลือกเห็ด', dur: 4, speed: 1.3, set: 'market',
    act(S, t) {
      const rc = E.io(seg(t, 2.02, 2.46)) * (1 - E.io(seg(t, 2.66, 3.2))), h = girl(S).at(-1.02 - .035 * rc, 0, .04, -PI / 2).body({ spine: [.10 + .10 * rc, 0, 0], chest: [.10 + .10 * rc, 0, 0] }).lookAt([TR[0], .9, 0], .8).face('down'), a = auntie(S, t, false).lookAt([-1.05, 1.4, 0], .8); a.face('happy');
      for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; a.hand(q, { p: a.local(m * .045, 1.04, m > 0 ? .185 : .205), f: a.dir(-m * .95, -.15, .30), d: a.dir(0, -.1, -1), pose: 'relax', anchor: 'palm' }); }      // ประสานมือหน้าผ้ากันเปื้อน (วางบนแผงแล้วมือจมลังข้าวโพด)
      const B = basket(S, 'bk', 'ablt').at(-1.215, .615, .135).rot(0, PI / 2 + .12, 0).size(.80); h.hand('L', { p: B.world(0, .309, 0), f: h.dir(-.45, -.55, .6), d: h.dir(-.6, -.7, -.2), pose: 'grip', pole: h.dir(.9, -.3, -.4) });
      const I = [19, 20], at = i => [MU[i][0], MU[i][1] + .034, MU[i][2]], home = [TR[0] + .10, 1.02, -.16], show = [TR[0] + .10, 1.10, .035], bx = [[-1.265, .935, .088], [-1.255, .935, .157]], in1 = [[-1.268, .816, .069], [-1.236, .814, .150]];
      const T = [[.45, 1.95], [2.55, 3.35]]; let p = path(t, [[0, home], [.42, at(I[0])], [.55, at(I[0])], [1.05, show], [1.45, show], [1.90, bx[0]], [2.02, bx[0]], [2.48, at(I[1])], [2.60, at(I[1])], [3.0, [show[0], show[1] - .05, .06]], [3.32, bx[1]], [3.45, bx[1]], [4, [TR[0] + .16, 1.04, -.14]]]);
      tray(S, I); const up = E.io(seg(t, .6, 1.05)) * (1 - E.io(seg(t, 1.45, 1.9))), tw = up * .5 * Math.sin((t - 1) * 4.2);
      I.forEach((i, j) => { const [t0, t1] = T[j], m = MU[i], q = S.prop('mushroom', 'pk' + j).size(m[5]); if (t < t0) q.at(m[0], m[1], m[2]).rot(m[4], m[3], 0, 'YXZ'); else if (t < t1) q.at(p[0], p[1] - .034, p[2]).rot(m[4] * (1 - up) + .9 * up, m[3] + tw, 0, 'YXZ'); else { const k = E.in(seg(t, t1, t1 + .14)), a0 = [bx[j][0], bx[j][1] - .034, bx[j][2]]; q.at(U.mix3(a0, in1[j], k)).rot(lerp(m[4], .9, k), m[3], .3 * k, 'YXZ'); } });
      const cl = T.some(([a0, a1]) => t > a0 && t < a1) ? 1 : 0; h.hand('R', { p, f: h.dir(.22, -.80 + .35 * up, .56), d: h.dir(.55, -.42, -.55), pose: ['dust', 'cup', cl ? 0 : .30], anchor: 'pinch3', pole: h.dir(-.9, -.35, -.2) });
      S.shadowBox([-1.45, .95, .05], .70); S.light([.55, 1, .30]);
    },
    cams: [[0, (S, t) => { const k = E.io(seg(t, 1.35, 1.95)) * (1 - E.io(seg(t, 2.10, 2.55))) + E.io(seg(t, 2.85, 3.4)); return eyes(S, [lerp(-1.60, -1.40, k), lerp(.86, .82, k), lerp(-.020, .080, k)], 58); }]],
    cues: [[.40, 'n_pick', { gain: .8 }], [1.98, 'n_drop', { gain: .8 }], [2.44, 'n_pick', { gain: .8, rate: 1.06 }], [3.38, 'n_drop', { gain: .8, rate: 1.08 }]],
  },
  {
    id: 'herb', name: 'ดมสมุนไพร', dur: 3.5, speed: 1.2, set: 'market',
    act(S, t) {
      const up = E.io(seg(t, .0, .75)), dn = E.io(seg(t, 2.65, 3.3)), h = girl(S).at(-.86, 0, -1.72, -PI / 2).body({ spine: [.03, 0, 0], neck: [.06 * up * (1 - dn), 0, 0], head: [.05 * up * (1 - dn), 0, .05 * Math.sin(t * 1.5)] }); h.face(faces(t, [[0, 'smile'], [.75, 'smell'], [2.55, 'happy']])); if (t > 2.5) h.lookAt([-2.0, 1.35, -.9], .8 * E.io(seg(t, 2.5, 2.9)));
      const n = h.mouth(.0, .070), hi = U.arr(n), lo = U.arr(h.local(-.06, 1.10, .33)), g = U.mix3(U.mix3(lo, hi, up), U.arr(h.local(-.03, 1.18, .30)), dn), b = S.prop('herbs', 'nose'), ax = h.dir(.10 - .25 * (1 - up), 1, .10);
      const z = ax.clone().normalize(), y = h.dir(0, 0, 1).addScaledVector(z, -h.dir(0, 0, 1).dot(z)).normalize(), x = new V3().crossVectors(y, z), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), st = new V3(...g).addScaledVector(z, -.195); b.at(st).quat(q).size(.95);
      h.hand('R', { p: U.arr(st.clone().addScaledVector(z, .018)), f: h.dir(.80, .20, .35), d: h.dir(.25, .10, -1), pose: 'fist', anchor: 'grip', pole: h.dir(-.75, -1, -.2) }); h.hand('L', { p: h.local(.205, 1.02, .235), f: h.dir(-.45, .25, 1), d: h.dir(-.75, .1, -.3), pose: 'relax', anchor: 'palm', pole: h.dir(.7, -1, -.4) });
      onArm(S, h, 'ablmt'); uncle(S, t); others(S, t + 3, -3.0, -8); S.shadowBox([-.95, 1.15, -1.72], .62); S.light([-.45, 1, .62]);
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
      S.shadowBox([1.7, 1.05, 0], .85); S.light([-.55, 1, .35]);
    },
    cams: [[0, (S, t) => { const k = E.io(seg(t, 1.5, 2.7)); return eyes(S, [lerp(2.12, 1.52, k), lerp(1.27, 1.03, k), 0], lerp(62, 60, k)); }]],
    cues: [[.30, 'n_leaf', { gain: .7 }], [1.55, 'n_leaf', { gain: .8, rate: .92 }], [2.5, 'n_cloth', { gain: .5 }]],
  },
  {
    id: 'thanks', name: 'ขอบคุณค่ะ', dur: 3, speed: 1.15, set: 'market',
    act(S, t) {
      const k = E.io(seg(t, .15, .60)) * (1 - E.io(seg(t, 1.95, 2.45))), bow = E.io(seg(t, .5, .95)) * (1 - E.io(seg(t, 1.5, 1.95))), h = girl(S).at(.80, 0, 0, PI / 2).body({ spine: [.03 + .08 * bow, 0, 0], chest: [.02 + .08 * bow, 0, 0], neck: [.20 * bow, 0, 0], head: [.20 * bow, 0, .04 * Math.sin(t * 2) * (1 - bow)] }).face(['happy', 'joy', smooth(seg(bow, .25, .80))]).lookAt([2.3, 1.45, .1], .6 * (1 - bow));
      for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1, lo = q === 'L' ? h.local(.275, 1.03, .235) : h.local(-.275, .80, .05); h.hand(q, { p: lo, f: q === 'L' ? h.dir(-.45, .25, 1) : h.dir(.02, -1, .16), d: q === 'L' ? h.dir(-.75, .1, -.3) : h.dir(1, 0, .15), pose: 'relax', anchor: 'palm', pole: q === 'L' ? h.dir(1, -.7, -.3) : h.dir(-.5, 0, -1) }); const was = h.snap(q); h.hand(q, { p: h.local(m * .004, 1.255 - .02 * bow, .175), f: h.dir(-m * .02, 1, .16), d: h.dir(-m, 0, 0), pose: 'flat', anchor: [.075, -.0135, 0], pole: h.dir(m * .8, -1, -.1), elbow: 0 }).ease(q, was, k); }      // ไหว้: ศอกอยู่ต่ำข้างตัว ปลายนิ้วถึงคาง
      onArm(S, h, 'ablmthp', { k: .30, sw: .05 * Math.sin(t * 3) }); auntie(S, t); others(S, t + 1, -5, -8); S.shadowBox([.8, 1.1, 0], .75); S.light([.62, 1, .30]);
    },
    cams: [[0, (S, t, l) => { S.R.look.soft = 2.4; return S.camera([2.02 - .05 * l, 1.38, .36], [.80, 1.215, -.005], 38, { hand: .35 }); }]],
    cues: [[.25, 'n_cloth', { gain: .7 }], [.55, 'n_creak', { gain: .35 }], [1.95, 'n_cloth', { gain: .5, rate: .94 }]],
  },
  {
    id: 'gohome', name: 'หิ้วตะกร้ากลับบ้าน', dur: 3.5, speed: 1.25, set: 'market',
    act(S, t) { const z = -.9 + .85 * t, h = walk(S, t, z, .85).face('happy').lookAt([.3, 1.3, z + 3], .5); onArm(S, h, 'ablmthp', { sw: Math.sin(h.p.walk.phase) * .08 }); auntie(S, t); uncle(S, t); others(S, t + 2, -4.2, -7); S.shadowBox([.1, .95, z], 1.2); S.light([.60, 1, .50]); },
    cams: [
      [0, (S, t) => { S.R.look.soft = 2.2; const z = -.9 + .85 * t; return S.camera([.80, 1.20, z + 1.62], [.10, 1.04, z + .05], 38, { hand: .5 }); }],
      [1.75, (S, t) => { S.R.look.soft = 1; const z = -.9 + .85 * t; return S.camera([-.35, 1.42, z - 2.3 - .15 * (t - 1.75)], [.10, 1.22, z + .5], 42, { hand: .5 }); }],
    ],
    cues: [...steps(STEP_H), [.3, 'n_creak', { gain: .3 }], [1.6, 'n_creak', { gain: .25, rate: .93 }]],
  },
];
