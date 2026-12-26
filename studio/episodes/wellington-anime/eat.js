// ยกมาเสิร์ฟริมหน้าต่าง ตัดคำแรก กิน แล้วอิ่มใจ
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, table, eyes, front, rest, faces } from './common.js';
import { plated } from './finale.js';
const { THREE } = U, V3 = THREE.Vector3, Qn = THREE.Quaternion;

const X = .47, PL = [X, TOP, .43], TEA = [X + .235, TOP, .33], KN = [X - .180, TOP + .0245, .43];      // KN = มีดวางบนผ้าเช็ดปาก
const sit = (S, o = {}) => S.char('girl').at(X, -.15, .02, o.ry ?? 0).body({ spine: [.05, 0, 0], chest: [.05, 0, 0], ...(o.body ?? {}) });
/** โต๊ะกินข้าวริมหน้าต่าง */
function setting(S, t, { cut = false, tea = true } = {}) {
  table(S, t, { hide: ['stove', 'salt', 'pepper', 'red', 'pink', 'teal', 'garlic', 'towel'] }); S.prop('napkin').at(X - .185, TOP + .002, .43).rot(0, .06, 0); if (tea) S.prop('icedtea').at(TEA);
  if (cut) { S.prop('fork').at(X + .175, TOP + .0045, .43); S.prop('tableknife').at(KN); }
  S.prop('bowl_red').at(X + .46, TOP, .36); [[.44, .36, .3], [.49, .34, 1.9], [.47, .40, 3.6]].forEach(([x, z, r], i) => S.prop('tomato', 'tm' + i).at(X + x, TOP + .045, z).rot(.2 * (i % 3), r, .1).size(.92));
  S.shadowBox([X, 1.0, .32], .72); S.light([-.85, .88, .7]);
}
const FOOD = { slices: [1, 1] };
/** ถือส้อม/มีดตั้งพักบนโต๊ะ */
const upright = (S, h, sides, dy = 0) => { for (const q of sides) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [X + m * .195, TOP + .060 + dy, .30], f: h.dir(-m * .30, .06, 1), d: h.dir(-m, 0, -.15), pose: 'fist', pole: h.dir(m * .8, -.5, -.2) }); S.carry(h, q, S.prop(q === 'L' ? 'fork' : 'tableknife'), 'upright'); } };

const LINE = 1.12, OFF = 1.70;      // วินาทีที่เห็นรอยตัด / คำแรกขาดจากชิ้น
export const eat = [
  {
    id: 'serve', name: 'ยกมาเสิร์ฟ', dur: 3.5, speed: 1.25, set: 'kitchen',
    act(S, t) {
      const dn = E.io(seg(t, .2, 1.25)), sd = E.io(seg(t, 1.7, 2.5)), h = S.char('girl').at(X, -.15 * sd, .02 - .02 * (1 - sd)).body({ spine: [.05 + .10 * dn * (1 - sd), 0, 0], chest: [.05 + .08 * dn * (1 - sd), 0, 0], neck: [-.04, 0, 0] }).face(faces(t, [[0, 'smile'], [2.3, 'happy']])); h.lookAt([X, TOP + .05, .43], lerp(.75, .55, sd));
      const p = [PL[0], lerp(1.02, TOP, dn), lerp(.36, PL[2], dn)]; setting(S, t, { cut: true }); plated(S, p, FOOD); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1, w = q === 'L' ? .50 : .84; h.hand(q, { p: [p[0] + m * .130 * Math.cos(w), p[1] + .014, p[2] - .130 * Math.sin(w)], f: h.dir(-m * .30, -.05, 1), d: h.dir(-m * .78, .62, 0), pose: 'hold', anchor: 'grip', pole: h.dir(m * .8, -.5, -.3) });      // w = มุมที่จับขอบจาน เยื้องไปด้านหลัง ไม่โดนมันบดกับหน่อไม้ฝรั่ง
        if (t > 1.35) { const was = h.snap(q); rest(h, q, [q === 'L' ? X + .205 : X - .288, TOP + .018, .30]); h.ease(q, was, E.io(seg(t, 1.35, 1.9))); } }
      S.fx.steam(t, [p[0], p[1] + .08, p[2]], { n: 10, r: .06, rise: .30, size: .028, alpha: .22 });
    },
    cams: [[0, (S, t, l) => { S.R.look.soft = 2.5; return S.camera([.02 + .03 * l, 1.34, 1.56 - .05 * l], [X + .012, 1.10, .16], 37, { hand: .35 }); }]],
    cues: [[1.22, 'n_plate'], [1.7, 'n_cloth', { gain: .6 }], [2.35, 'n_creak', { gain: .35, rate: .8 }]],
  },
  {
    id: 'bite', name: 'ตัดคำแรก', dur: 4.25, speed: 1.3, set: 'kitchen',
    act(S, t) {
      const h = sit(S).lookAt([X, TOP, .43], .8).face('down'), off = t >= LINE; setting(S, t); plated(S, PL, { ...FOOD, bitten: off ? 1 : -1 }); const sl = S.items[off ? 'pl_1b' : 'pl_1'], gp = off ? lerp(.0009, .0034, E.io(seg(t, OFF - .12, OFF + .20))) : 0, w = sl.world(.001, .076 + .5 * gp, -.042 - gp), fork = S.prop('fork'), knife = S.prop('tableknife'), q0 = sl.o.getWorldQuaternion(new Qn());
      const ey = h.eye(0, 0), e = [ey.x, ey.y, ey.z], H = [e[0] - .005, e[1] - .115, e[2] + .235], M = [e[0], e[1] - .085, e[2] + .06], stab = E.in(seg(t, .10, .36)), u1 = E.io(seg(t, 2.15, 2.85)), u2 = E.in(seg(t, 3.65, 4.25)); let c = [w.x, w.y, w.z]; c = U.mix3(c, H, u1); c = U.mix3(c, M, u2); c[1] += .005 * Math.sin(t * 4) * u1 * (1 - u2);
      const n = new V3(e[0] - H[0], e[1] - H[1], e[2] - H[2]).normalize(), Z = new V3(-1, .15, 0).addScaledVector(n, -new V3(-1, .15, 0).dot(n)).normalize(), q1 = new Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(n, new V3().crossVectors(Z, n), Z)); if (q0.dot(q1) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); if (off) S.prop('bite').at(c).quat(q0.clone().slerp(q1, E.io(seg(t, 2.15, 2.75))));
      const fb = U.norm(U.mix3([.62, .62, -.48], [.62, -.42, -.66], E.io(seg(t, 2.15, 2.9)))), tip = [c[0], c[1] + .14 * (1 - stab), c[2] - .03 * (1 - stab)]; A.aimTool(fork, tip, fb, .090, .3 * u1); S.grab(h, 'L', fork, 'fork', { pole: h.dir(.8, -.5, -.3) });
      // มีดกดลงตามแนวตัด (ด้านในของชิ้น bite) ชักไปมาแล้วจมลึกขึ้นจนขาด
      const on = E.io(seg(t, .22, .55)) * (1 - E.io(seg(t, 2.0, 2.45))), s = Math.sin((t - .5) * TAU * 1.5), k = seg(t, .55, OFF), at = (y, d) => { const q = sl.world(.014 - d, .0724 + .939 * y, -.0229 + .343 * y); return new V3(q.x, q.y, q.z); };
      const N = at(0, 0).sub(at(0, 1)).normalize(), L = at(1, 0).sub(at(0, 0)).normalize(), bk = L.addScaledVector(N, lerp(.36, .10, k)).normalize(), pose = (Y, B) => { const z = B.clone().negate(), x = new V3().crossVectors(Y, z).normalize(); return new Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new V3().crossVectors(z, x), z)); };
      const kt = at(-.036 - .008 * s, lerp(.002, .026, k)), kr = new V3(X - .20, TOP + .035, .40), kq = pose(new V3(0, 1, 0), new V3(-.58, .52, -.62).normalize()).slerp(pose(N, bk), on), kp = kr.lerp(kt, on).addScaledVector(new V3(0, 1, 0), .16 * on * (1 - on)); knife.at(kp.add(new V3(0, 0, -.100).applyQuaternion(kq))).quat(kq); S.grab(h, 'R', knife, 'tableknife', { pole: h.dir(-.8, -.5, -.3) });
      S.fx.steam(t, [c[0], c[1] + .03, c[2]], { n: 7, r: .02, rise: .14, size: .016, alpha: .20 * u1 * (1 - u2) });
    },
    cams: [
      [0, (S, t, l) => front(S, [X + .034, TOP + .058, .432], { a: .75 - .05 * l, d: .46, h: .30, fov: 34, push: .07, l: l / 2, soft: 2.4 })],
      [2.0, (S, t) => { const k = E.io(seg(t, 2.1, 2.85)); return eyes(S, [X + .022 * (1 - k), lerp(TOP + .02, TOP + .255, k), lerp(.445, .52, k)], 48, { up: .02 }); }],
    ],
    cues: [[.29, 'n_stab'], [.62, 'n_cut'], [1.29, 'n_cut', { rate: 1.03 }], [3.55, 'n_sniff', { gain: .4, rate: 1.15 }]],
  },
  {
    id: 'eat', name: 'คำแรก', dur: 5, speed: [[0, 1.2], [3, 1.1]], set: 'kitchen',
    act(S, t) {
      // โน้มเข้าหาส้อม -> งับ -> เอนกลับพร้อมเคี้ยว ต่อเนื่องไม่กระโดด
      setting(S, t); plated(S, PL, { ...FOOD, bitten: 1 }); const inn = E.io(seg(t, .15, .95)), out = E.io(seg(t, 1.12, 1.65)), h = sit(S), cw = Math.sin(t * TAU * 1.45), bk = E.io(seg(t, 1.10, 1.70));
      if (t < 3.0) h.body({ spine: [lerp(.06 + .05 * inn, .05, bk), 0, 0], neck: [.04 * inn * (1 - bk), 0, 0], head: [bk * (.03 + .015 * cw), bk * .03 * Math.sin(t * 2.2), 0] }).face([{ b: .30, gy: -.35, gx: .55, o: .85, s: .3, w: 1.0, r: .35, bl: .7, by: 1.5 }, 'chew', smooth(seg(t, 1.05, 1.19))]); else { const k = E.io(seg(t, 3.0, 3.35)); h.body({ head: [-.10 * k, 0, .07 * k], neck: [-.04 * k, 0, 0], chest: [.05 - .05 * k, 0, 0] }).face('savor'); }
      const m = h.mouth(-.002, .012), far = [m.x + .10, m.y - .19, m.z + .20], tip = U.mix3(U.mix3(far, [m.x, m.y, m.z], inn), [X + .16, TOP + .17, .36], out), back = U.norm(U.mix3([.42, -.52, .55], [.25, -.86, -.35], out)); A.aimTool(S.prop('fork'), tip, back, .092, 0); S.grab(h, 'L', S.prop('fork'), 'fork', { pole: h.dir(.8, -.6, .1) });
      if (t < 1.08) S.prop('bite').at(tip).quat(new Qn().setFromEuler(new THREE.Euler(.3, 1.2, .2))).size(lerp(1, .72, seg(t, .75, 1.05)));
      S.prop('tableknife').at(KN); rest(h, 'R', [X - .288, TOP + .018, .30]); if (t > 3.0) { const was = h.snap('R'); h.hand('R', { p: h.local(-.062, 1.330, .118), f: h.dir(.26, .95, .06), d: h.dir(.60, .10, -.78), pose: ['relax', 'cup', .5], anchor: 'palm', pole: h.dir(-.8, -.6, .1) }).ease('R', was, E.io(seg(t, 3.0, 3.5))); }
      S.shadowBox([X, 1.12, .22], .55);
    },
    cams: [
      [0, (S, t, l) => { S.R.look.soft = 3; return S.camera([.16 + .02 * l, 1.33, .98], [X + .012, 1.265, .10], 33, { hand: .3 }); }],
      [3.0, (S, t, l) => { S.R.look.soft = 3; return S.camera([.40, 1.30, .98 - .03 * l], [X - .003, 1.265, .08], 33, { hand: .3 }); }],
    ],
    cues: [[1.0, 'n_bite'], [1.44, 'n_chew1'], [2.13, 'n_chew2'], [2.80, 'n_chew1', { rate: .94, gain: .8 }], [3.35, 'n_sigh']],
  },
  {
    id: 'end', name: 'อิ่มใจ', dur: 5, speed: 1.1, set: 'kitchen',
    act(S, t) {
      setting(S, t); plated(S, PL, { ...FOOD, bitten: 1 }); const h = sit(S), k = E.io(seg(t, .3, 1.2)); h.body({ head: [-.02, -.10 * k, .05 * Math.sin(t * 1.4)], chest: [.03, 0, .02 * Math.sin(t * 1.4)] }).face(faces(t, [[0, 'chew'], [2.4, 'joy']], .26)); upright(S, h, ['L']); S.prop('tableknife').at(KN); rest(h, 'R', [X - .288, TOP + .018, .30]); S.fx.steam(t, [PL[0], TOP + .08, PL[2]], { n: 9, r: .06, rise: .30, size: .028, alpha: .20 });
    },
    cams: [[0, (S, t, l) => { S.R.look.soft = 1.6; return S.camera([lerp(.10, -.12, smooth(l / 5)), lerp(1.36, 1.46, smooth(l / 5)), lerp(1.40, 2.05, smooth(l / 5))], [X + lerp(0, .06, l / 5), lerp(1.14, 1.20, l / 5), .08], 40, { hand: .3 }); }]],
    cues: [[.35, 'n_chew2', { gain: .55 }], [1.04, 'n_chew1', { gain: .5, rate: .95 }], [1.73, 'n_chew2', { gain: .45 }], [2.9, 'n_cloth', { gain: .4 }]], out: { type: 'fade', dur: .8 },
  },
];
