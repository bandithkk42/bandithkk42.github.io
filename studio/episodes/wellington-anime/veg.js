// เห็ด หอมแดง กระเทียม: หั่น สับ ผัด
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, slab, cook, table, front, V } from './common.js';

// ------------------------------------------------------------ หั่นเห็ด
const MC = [.035, BT, .470], MA = V(-.62, 0, .78).normalize(), MK = V(.78, 0, .62).normalize(), MS = 1.08, STEP = .0062, S0 = .016, RY = Math.atan2(MA.x, MA.z);
const on = (s, y = 0, k = 0) => [MC[0] + MA.x * s + MK.x * k, MC[1] + y, MC[2] + MA.z * s + MK.z * k];
/** แผ่นเห็ดที่หน้าตัดห่างกลางดอก s */
const wide = s => Math.sqrt(Math.max(.12, 1 - (s / (.0385 * MS)) ** 2));
export function sliceMushroom(S, t, { period = .8, pre = 3, t0 = .15 } = {}) {
  slab(S); const h = cook(S, { x: -.11, z: .06, look: [.02, BT, .47], face: 'down', turn: .10 }), u = (t - t0) / period, n = Math.max(0, Math.floor(u)), f = u - Math.floor(u), up = u < 0 ? .7 : f < .42 ? E.io(f / .42) : 1 - E.in(seg(f, .52, .82)), down = f > .82 || u < 0 ? 1 : 0, cuts = n + (f > .80 && u > 0 ? 1 : 0);
  const sc = S0 - cuts * STEP, sk = S0 - (n + (f > .80 ? 1 : f < .42 ? smooth(f / .42) : 1)) * STEP;
  // ดอกที่กำลังหั่น: ตัวดอกถูกตัดด้วยระนาบ + หน้าตัดขาว
  S.food.cut(S.prop('mush').at(...MC).rot(0, .5, 0).size(MS), on(sc), MA); S.prop('mush_cut', 'cap').at(on(sc - .0002)).rot(0, RY, 0).size(MS * wide(sc), MS * (.90 + .10 * wide(sc)), .10);
  // แผ่นที่หั่นแล้วล้มซ้อนกัน
  for (let j = -pre; j < cuts; j++) {
    const T = t0 + (j + .80) * period, a = j < 0 ? 1 : E.out(seg(t, T, T + .34)), sj = S0 - Math.max(j, 0) * STEP + (j < 0 ? .006 : 0), rest = S0 + .052 - j * .0150, q = lerp(sj + .003, rest, a), b = a < 1 ? 0 : .03 * Math.exp(-(t - T - .34) * 9) * Math.cos((t - T) * 40), w = wide(sj);
    S.prop('mush_cut', 'ms' + (j + pre)).at(on(q, .004 * a, .004 * Math.sin(j * 2.3))).rot((1.32 + b) * a, RY + .10 * Math.sin(j * 1.7), 0).size(MS * w, MS * (.90 + .10 * w), 1);
  }
  [[.150, .575, .4, 1.02], [.105, .625, 1.6, .94], [.190, .640, 2.9, 1.05], [.200, .500, .2, .96]].forEach(([x, z, r, s], i) => S.prop('mush', 'mw' + i).at(x, BT, z).rot(.08 * (i % 3), r, .10 * (i % 2)).size(s));
  // มีด: ใบขนานระนาบตัด ปลายชี้มาทางกล้อง
  const pit = lerp(.07, .36, up), tip = on(sk + .0012, .004 + .050 * up, .092 + .012 * (1 - up)), kn = A.aimTool(S.prop('knife'), tip, [-MK.x, Math.tan(pit), -MK.z], .215, 0); S.grab(h, 'R', kn, 'knife', { pole: h.dir(-.7, -.6, -.3) });
  // มือซ้าย: ปลายนิ้วกดหลังดอก ถอยตามมีด
  const back = Math.min(sk - .016, -.002);
  h.hand('L', { p: on(back - .012, .047, .016), f: h.dir(.30, -.42, .80), d: h.dir(.06, -.86, -.46), pose: 'claw', anchor: 'touch', pole: h.dir(.8, -.5, -.2) });
  return h;
}
export const veg = [
  { id: 'mush', name: 'หั่นเห็ด', dur: 4, set: 'kitchen', act(S, t) { table(S, { near: true }); sliceMushroom(S, t); S.shadowBox([.05, .92, .42], .62); S.light([-.55, 1, .62]); },
    cams: [[0, (S, t, l) => front(S, [.040, BT + .050, .45], { a: .10, d: .66, h: .25, fov: 35, push: .10, l: l / 4 })]] },
];
