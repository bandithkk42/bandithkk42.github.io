// เห็ด หอมแดง กระเทียม: หั่น สับ ผัด
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, slab, cook, table, stove, front, eyes, rest, pinch, STOVE, PAN, INPAN, MUSH, DUX, V, pool, OIL, BUTTER } from './common.js';

// ------------------------------------------------------------ หั่นเห็ด
const MC = [.035, BT, .470], MA = V(-.62, 0, .78).normalize(), MK = V(.78, 0, .62).normalize(), MS = 1.08, STEP = .0062, S0 = .016, RY = Math.atan2(MA.x, MA.z);
const on = (s, y = 0, k = 0) => [MC[0] + MA.x * s + MK.x * k, MC[1] + y, MC[2] + MA.z * s + MK.z * k];
const GUIDE = { f: [[.20, 1.0, .55], [.18, 1.05, .60], [.26, 1.08, .60], [.60, 1.14, .62]], th: [.45, .20, .35, .30], sp: 0 };      // ก้อยงุ้มเข้าใต้มือ ประคองข้างของชิ้นเล็ก
/** มือซ้ายจับของที่หั่น: นิ้วชี้ตรงเข้าหาใบมีด ปลายนิ้วหลบหลังข้อนิ้ว ทั้งสี่นิ้วห่างใบมีดเท่ากัน (ไม่มีนิ้วล้ำระนาบมีด)  p = จุดที่ปลายนิ้วกด */
const guide = (h, p, what, dip = .25) => h.hand('L', { touch: [{ on: what, reach: .022 }, { on: 'deck', reach: .02 }], p, f: [MA.x * .9, -dip, MA.z * .9], d: [-MA.x * dip, -.9, -MA.z * dip], pose: GUIDE, anchor: ['middle', 'ring'], pole: h.dir(.8, -.35, -.3) });
/** ความสูงผิวบน (เมตรจากเขียง) ที่ห่างกลางลูก s */
const top = (T, s) => { s = Math.abs(s); let i = 1; while (i < T.length - 1 && s > T[i][0]) i++; const [a, b] = [T[i - 1], T[i]]; return lerp(a[1], b[1], clamp((s - a[0]) / (b[0] - a[0]), 0, 1)); }, GAP = .0290;      // ข้อนิ้วกลางแตะใบมีดพอดี ปลายนิ้วอยู่หลังข้อนิ้ว
const CAP = [[0, .061], [.010, .060], [.020, .058], [.030, .054], [.035, .048], [.040, .041], [.046, .026]], BULB = [[0, .055], [.010, .055], [.020, .052], [.030, .048], [.035, .044], [.040, .040], [.046, .031]];
/** กองแผ่นที่ล้มทับกันแบบกระเบื้อง: แผ่นแรกนอนราบ แผ่นต่อไปพิงแผ่นก่อนหน้าพอดี  T = ความหนา, d = ระยะระหว่างขอบล่าง  คืนมุมจากพื้นของแผ่นที่ i */
const shingle = (T, d, i) => { let a = 0; for (let k = 0; k < Math.min(i, 9); k++) a = Math.atan2(T * Math.cos(a), d - T * Math.sin(a)); return a; };
/** แผ่นที่หั่นแล้วในกอง */
const wide = s => Math.sqrt(Math.max(.12, 1 - (s / (.0385 * MS)) ** 2));
export function sliceMushroom(S, t, { period = .8, pre = 3, t0 = .15 } = {}) {
  slab(S); const h = cook(S, { x: -.11, z: .06, look: [.02, BT, .47], face: 'down', turn: .10 }), u = (t - t0) / period, n = Math.max(0, Math.floor(u)), f = u < 0 ? 0 : u - Math.floor(u), up = f < .42 ? E.io(f / .42) : 1 - E.in(seg(f, .52, .82)), down = f > .82 || u < 0 ? 1 : 0, cuts = n + (f > .80 && u > 0 ? 1 : 0);
  const sc = S0 - cuts * STEP, sk = S0 - (n + (f > .80 ? 1 : f < .42 ? smooth(f / .42) : 1)) * STEP;
  // ดอกที่กำลังหั่น: ตัวดอกถูกตัดด้วยระนาบ + หน้าตัดขาว
  S.food.cut(S.prop('mush').at(...MC).rot(0, .5, 0).size(MS), on(sc), MA); S.prop('mush_cut', 'cap').at(on(sc - .0002)).rot(0, RY, 0).size(MS * wide(sc), MS * (.90 + .10 * wide(sc)), .10);
  // แผ่นที่หั่นแล้วล้มซ้อนกัน
  const TH = STEP - .0004;      // แผ่นหนาเท่าระยะที่มีดขยับ
  for (let j = -pre; j < cuts; j++) {
    const T = t0 + (j + .80) * period, a = j < 0 ? 1 : seg(t, T, T + .36), sj = S0 - Math.max(j, 0) * STEP + (j < 0 ? .006 : 0), w = wide(sj), e = .0019 * MS * (.90 + .10 * w), al = shingle(TH, .0150, j + pre), b = a < 1 ? 0 : .05 * Math.exp(-(t - T - .36) * 9) * Math.abs(Math.cos((t - T - .36) * 22));
    const th = (PI / 2 - al) * a ** 1.8 - (j < 0 ? 0 : b), q = lerp(sj + TH / 2 + .0004, S0 + .052 - j * .0150 + e * Math.cos(al) - TH / 2 * Math.sin(al), E.io(a));      // ไถลออกจากมีดแล้วล้มลงพิงแผ่นก่อนหน้า
    S.prop('mush_cut', 'ms' + (j + pre)).at(on(q, e * Math.cos(th) + TH / 2 * Math.sin(th), .004 * Math.sin(j * 2.3))).rot(th, RY, 0).size(MS * w, MS * (.90 + .10 * w), TH / .0048);
  }
  [[.150, .572, .4, 1.02], [.099, .632, 1.6, .94], [.190, .644, 2.9, 1.05], [.202, .496, .2, .96]].forEach(([x, z, r, s], i) => S.sit(S.prop('mush', 'mw' + i).at(x, BT, z).rot(.08 * (i % 3), r, .10 * (i % 2)).size(s), BT));
  // มีด: ใบขนานระนาบตัด ปลายชี้มาทางกล้อง
  const pit = lerp(.07, .36, up), tip = on(sk + .0012, .0185 + .040 * up, .092 + .012 * (1 - up)), kn = A.aimTool(S.prop('knife'), tip, [-MK.x, Math.tan(pit), -MK.z], .215, 0); S.grab(h, 'R', kn, 'knife', { pole: h.dir(-.7, -.6, -.3) });
  // มือซ้าย: ปลายนิ้วกดหลังดอก ถอยตามมีด
  guide(h, on(sk - GAP, top(CAP, sk - GAP) - .001), S.items.mush);
  return h;
}
// ------------------------------------------------------------ หั่นหอมแดงเป็นแว่น (แกนนอนตามแนวตัด)
const SC = [.030, BT + .0265, .470], SK = 1.28, sR = [[-.034, 0], [-.0325, .006], [-.026, .014], [-.012, .0212], [.002, .0225], [.016, .0195], [.027, .0125], [.0345, .0055], [.043, 0]];
const shR = s => { s /= SK; for (let i = 1; i < sR.length; i++) if (s <= sR[i][0]) { const [a, b] = [sR[i - 1], sR[i]]; return lerp(a[1], b[1], (s - a[0]) / (b[0] - a[0])) / .0225; } return .1; };
const os = (s, y = 0, k = 0) => [SC[0] + MA.x * s + MK.x * k, SC[1] + y, SC[2] + MA.z * s + MK.z * k];
function sliceShallot(S, t, { period = .5, pre = 4, t0 = .1, step = .0050, s0 = .017 } = {}) {
  slab(S); const h = cook(S, { x: -.11, z: .06, look: [.02, BT, .47], face: 'down', turn: .10 }), u = (t - t0) / period, n = Math.max(0, Math.floor(u)), f = u < 0 ? 0 : u - Math.floor(u), up = f < .42 ? E.io(f / .42) : 1 - E.in(seg(f, .52, .82)), cuts = n + (f > .80 && u > 0 ? 1 : 0), sc = s0 - cuts * step, sk = s0 - (n + (f > .80 ? 1 : f < .42 ? smooth(f / .42) : 1)) * step;
  S.food.cut(S.prop('shal').at(...SC).rot(0, RY, 0).size(SK), os(sc), MA); S.prop('shal_cut', 'scap').at(os(sc - .0002)).rot(0, RY, 0).size(SK * shR(sc), SK * shR(sc), .12);
  const TH = step - .0004; for (let j = -pre; j < cuts; j++) {
    const T = t0 + (j + .80) * period, a = j < 0 ? 1 : seg(t, T, T + .24), sj = s0 - Math.max(j, 0) * step, w = SK * shR(sj), R = .0225 * w, al = shingle(TH, .0098, j + pre), th = (PI / 2 - al) * a ** 1.7, y1 = R * Math.sin(al) + TH / 2 * Math.cos(al);
    S.prop('shal_cut', 'sr' + (j + pre)).at(os(lerp(sj + TH / 2 + .0004, s0 + .036 - j * .0098 + R * Math.cos(al) - TH / 2 * Math.sin(al), E.io(a)), lerp(0, y1 - .0265, a ** 1.7), .003 * Math.sin(j * 2.1) * a)).rot(th, RY, 0).size(w, w, TH / .0034);
  }
  [[.150, .560, 1.9], [.118, .612, 2.7], [.178, .628, .4]].forEach(([x, z, r], i) => S.prop('shallot', 'sw' + i).at(x, BT + .019, z).rot(1.35, r, 0).size(1.02));
  [[.196, .500], [.214, .528], [.186, .530]].forEach(([x, z], i) => S.prop('garlic', 'gc' + i).at(x, BT, z).rot(.3 * i, i * 1.7, 0).size(.62));
  const pit = lerp(.05, .30, up), tip = os(sk + .0012, -.0265 + .0203 + .032 * up, .092), kn = A.aimTool(S.prop('knife'), tip, [-MK.x, Math.tan(pit), -MK.z], .215, 0); S.grab(h, 'R', kn, 'knife', { pole: h.dir(-.7, -.6, -.3) });
  guide(h, os(sk - GAP, top(BULB, sk - GAP) - .0275), S.items.shal);
}
// ------------------------------------------------------------ สับให้ละเอียด
function mince(S, t) {
  const h = cook(S, { x: -.05, look: [0, BT, .48], face: 'down' }); slab(S); const P = .22, [up, hit] = A.chop(t, P), kx = .055 * Math.sin(t * 2.3), sz = lerp(.0135, .0085, seg(t, 0, 2.6));
  S.food.pile([.005, BT, .475], { n: Math.floor(lerp(460, 820, seg(t, 0, 2.6))), r: .078, h: .034, size: sz, colors: MUSH, hit, sx: 1.35 });
  const kn = A.aimTool(S.prop('knife'), [kx + .050, BT + .0200 - .0050 * up, .580], [-.50, .05 + .30 * up, -.86], .215, 0); S.grab(h, 'R', kn, 'knife', { pole: h.dir(-.8, -.4, -.3) });
  h.hand('L', { p: kn.world(0, .013, .150), f: h.dir(-.42, -.30, .86), d: h.dir(-.10, -.94, -.32), pose: 'press', anchor: 'touch', pole: h.dir(.8, -.5, -.2), touch: { on: kn, reach: .018 } }); S.shake = .05 * hit; S.shadowBox([0, .92, .44], .60); S.light([-.95, .9, .6]);
}
// ------------------------------------------------------------ ผัดเห็ดให้แห้ง
function saute(S, t) {
  const h = cook(S, { x: -.46, look: [PAN[0], INPAN, PAN[2]], face: t > 5.6 ? 'smile' : 'down' }), pan = stove(S, t), ck = .92 * smooth(seg(t, 2.6, 6.6)); table(S, t, { hide: ['stove', 'salt', 'pepper'] });
  pool(S, 'oil', [PAN[0], INPAN - .001, PAN[2]], .20, .20, BUTTER, { opacity: .55 });
  if (t < 2.4) {
    // เทเห็ดสับจากชามเหลือง
    const pour = E.io(seg(t, .15, .7)) * (1 - E.io(seg(t, 1.95, 2.4))), k = lerp(.42, 1, pour), B = [PAN[0] + .126 - .011 * pour, INPAN + .190, PAN[2] + .005], b = S.prop('bowl_yellow', 'by').at(B).rot(0, 0, 1.25 * k), fall = .30, N = 640, d0 = b.world(-.082, .055, 0);
    S.grab(h, 'L', b, 'bowl', { pole: h.dir(.8, -.6, -.2), spin: -.2 }); S.grab(h, 'R', pan, 'pan', { pole: h.dir(-.85, .26, -.47), elbow: 0 });      // อีกมือจับด้ามกระทะไว้
   
    for (let i = 0; i < N; i++) { const s = .55 + 1.35 * (i + hash(i, 1)) / N, u = (t - s) / fall, c = MUSH[i % MUSH.length], z = .0095 * (.6 + .75 * hash(i, 7)); if (u < 0) { const a = hash(i, 2) * TAU, r = Math.sqrt(hash(i, 3)) * .066, lv = .018 + (.028 + .024 * (1 - (r / .066) ** 2) * (1 - pour)) * clamp(1 - i / N + (hash(i, 4) - .5) * .3), sl = 1 - .3 * pour, ex = Math.cos(a) * r * sl - .026 * pour, ez = Math.sin(a) * r * sl, q = Math.min(1, (.052 + (Math.min(lv, .050) - .018) * .62) / Math.hypot(ex, ez)), e = b.world(ex * q, lv, ez * q);      // กองพูนกลางชาม อยู่ในผนังชามเสมอ ตอนเอียงไหลไปข้างต่ำ
        S.fx.bit('chunk', e, [z, z * .7, z * .8], c, [i, i * 2, i * 3]); }
      else if (u < 1) { const e = [d0.x + (hash(i, 5) - .5) * .03 - .035 * u, lerp(d0.y, INPAN + .02, u * u), d0.z + (hash(i, 6) - .5) * .06]; S.fx.bit('chunk', e, [z, z * .7, z * .8], c, [i + u * 6, i * 2, i * 3 + u * 5]); } }
    const got = Math.floor(760 * seg(t, .75, 2.1)); if (got > 5) S.food.panStir(0, pan, { n: got, cook: 0, raw: MUSH, done: DUX, stir: 0, size: .0125, r: .085 + .015 * seg(t, .75, 2.1) });
  } else {
    const a = (t - 2.4) * 4.6, w = [.050 * Math.cos(a), .044 * Math.sin(a)], sp = A.aimTool(S.prop('spatula'), [PAN[0] + w[0], INPAN + .008, PAN[2] + w[1]], [-.52, .70, -.50], .180, .3 * Math.sin(a)); S.grab(h, 'R', sp, 'spatula', { pole: h.dir(-.8, -.5, -.3) });
    S.food.panStir(t, pan, { cook: ck, raw: MUSH, done: DUX, tool: w, stir: 1, size: .0125 });
    // โรยใบไทม์จากปลายนิ้วมือซ้าย แล้ววางมือพัก
    const HP = [PAN[0] + .012 + .030 * Math.sin(t * 9), INPAN + .270 + .008 * Math.sin(t * 24), PAN[2] - .010]; if (t >= 4.6 && t < 6.3) { pinch(h, 'L', HP); if (t > 5.65) { const was = h.snap('L'); rest(h, 'L', [-.24, TOP + .018, .36]); h.ease('L', was, E.io(seg(t, 5.65, 6.25))); } } else rest(h, 'L', [-.24, TOP + .018, .36]);
    if (t > 4.7) for (let i = 0; i < 46; i++) { const s = 4.75 + .8 * hash(i, 21), u = clamp((t - s) / .35); if (t < s) continue; const r = .072 * Math.sqrt(hash(i, 22)), q = hash(i, 23) * TAU + (u >= 1 ? (t - s - .35) * 1.1 : 0), k = smooth(u); S.fx.bit('leaf', [lerp(PAN[0] + .012 + .030 * Math.sin(s * 9), PAN[0] + Math.cos(q) * r, k), lerp(INPAN + .262, INPAN + .026, u * u), lerp(PAN[2] - .010, PAN[2] + Math.sin(q) * r, k)], .0065, [.20, .42, .10], [i, i * 2 + u * 5, i * 3]); }
  }
  const on = seg(t, .9, 1.6); S.fx.sizzle(t, [PAN[0], INPAN + .004, PAN[2]], .095, .7 * on, { h: .035 }); S.fx.steam(t, [PAN[0], INPAN + .03, PAN[2]], { n: 12, r: .08, rise: .36, size: .034, alpha: .20 * on });
  S.shadowBox([-.45, 1.0, .40], .66); S.light([-.72, .9, .62]);
}
const chops = (n, p, t0 = .1, g = 1, kind = 'chop') => Array.from({ length: n }, (_, i) => [t0 + (i + .80) * p - .02, 'n_' + kind + (1 + i % (kind === 'chop' ? 3 : 2)), { rate: .97 + .06 * hash(i), gain: g }]);
export const veg = [
  { id: 'mush', name: 'หั่นเห็ด', dur: 4, speed: 1.6, set: 'kitchen', act(S, t) { table(S, t, { near: true, hide: ['stove'] }); sliceMushroom(S, t); S.shadowBox([.05, .92, .42], .62); S.light([-.95, .9, .6]); },
    cams: [[0, (S, t, l) => front(S, [.040, BT + .050, .45], { a: .10, d: .66, h: .25, fov: 35, push: .10, l: l / 4 })]], cues: chops(4, .8, .15) },
  { id: 'mince', name: 'สับเห็ดให้ละเอียด', dur: 2.75, speed: 1.15, set: 'kitchen', act(S, t) { table(S, t, { hide: ['stove'] }); mince(S, t); },
    cams: [[0, (S, t) => eyes(S, [.01, BT + .01, .485], 44)]], cues: Array.from({ length: 12 }, (_, i) => [Math.max(0, i * .22 - .04), 'n_chop' + (1 + i % 3), { rate: 1.02 + .08 * hash(i), gain: .55 + .3 * hash(i, 2) }]) },
  { id: 'aroma', name: 'หั่นหอมแดง กระเทียม', dur: 3.5, speed: 1.35, set: 'kitchen', act(S, t) { table(S, t, { near: true, hide: ['stove'] }); sliceShallot(S, t); S.shadowBox([.05, .92, .42], .62); S.light([-.95, .9, .6]); },
    cams: [[0, (S, t, l) => front(S, [.040, BT + .030, .47], { a: -.16, d: .52, h: .24, fov: 34, push: .08, l: l / 3.5 })]], cues: chops(6, .5, .1, 1, 'onion') },
  { id: 'saute', name: 'ผัดเห็ดให้แห้ง', dur: 7, speed: [[0, 1.35], [2.4, 1.55], [4.6, 1.45]], set: 'kitchen', act: saute,
    cams: [
      [0, (S, t, l) => front(S, [PAN[0] + .050, INPAN + .115, PAN[2] - .02], { a: .16, d: .92, h: .54, fov: 36, push: .08, l: l / 2.4 })],
      [2.4, (S, t) => eyes(S, [PAN[0] - .026, INPAN + .01, PAN[2] + .005], 50)],
      [4.6, (S, t, l) => front(S, [PAN[0] - .020, INPAN + .070, PAN[2] - .02], { a: -.24, d: .72, h: .50, fov: 37, push: .06, l: l / 2.4 })],
    ],
    cues: [[0, 'n_fire', { dur: 7, gain: .55 }], [.78, 'n_dump', { gain: .9 }], [1.45, 'n_dump', { gain: .6, rate: 1.08 }], [.92, 'n_sizzle_hit', { gain: .8 }], [1.0, 'n_sizzle', { dur: 6, gain: .7 }], ...[0, 1, 2, 3, 4, 5].map(i => [2.55 + i * .683, 'n_scrape', { gain: .75, rate: 1 + .06 * (i % 3) }])]},
];
