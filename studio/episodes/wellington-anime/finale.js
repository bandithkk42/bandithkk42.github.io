// เข้าเตาอบ ซอส หน่อไม้ฝรั่ง เอาออกจากเตา หั่น จัดจาน
import { mittOn, jaws, mixJaws, hold2, tongsOn, U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, slab, cook, table, stove, front, eyes, rest, pinch, STOVE, PAN, INPAN, pool, OIL, BUTTER, V, faces } from './common.js';
import { WASH } from './pastry.js';

const OV = [-1.97, .806, 1.02], SX = -1.27, MID = [1.06, .72, .30], BAR = [.2345, .068];      // BAR = กลางราวหูถาด (ห่างจากกลางถาด, สูง)
/** เวลลิงตันบนถาด b = ความสุก 0-1 */
export function welly(S, p, b, ry = 0) { const tr = S.prop('roaster').at(p[0], p[1], p[2]).rot(0, ry, 0), w = S.food.cook('well', 'tex_baked', { ...WASH, coat: 1, score: 1, cook: b, morph: b, mid: MID }, { mask: 'tex_mask' }).at(0, .0046 + .0038 * b, 0); tr.o.add(w.o); return tr; }
/** สองมือกำหูถาดด้านใกล้ตัว: k = กำ */
const near = (S, h, tr, k = 1) => { for (const [q, m] of [['L', 1], ['R', -1]]) mittOn(S, h, q, { at: tr.world(BAR[0], BAR[1], m * .080), bar: h.dir(-m, 0, 0), to: h.dir(0, -.62, .78), k, pole: h.dir(m * .8, -.6, -.3) }); };
/** สองมือกำหูถาดซ้ายขวา */
const both = (S, h, tr, k = 1) => { for (const [q, m] of [['L', 1], ['R', -1]]) mittOn(S, h, q, { at: tr.world(m * BAR[0], BAR[1], -.012), bar: h.dir(0, 0, 1), to: h.dir(-m * .28, -.95, 0), k, pole: h.dir(m * .9, -.2, -.4) }); };
/** ยกถุงมือขึ้นสองข้าง ฝ่ามือออก */
const upMitt = (h, m, x, y, z) => ({ p: h.local(m * x, y, z), f: h.dir(m * .06, .98, .12), d: h.dir(-m * .40, 0, .90), pose: 'mitt', anchor: 'grip', pole: h.dir(m * .5, -.85, -.1) });
const fireGlow = (S, t, k = 1) => { const f = .5 + .5 * Math.sin(t * 9.1) * Math.sin(t * 5.7 + 1); S.tone([lerp(1, 1.10 + .06 * f, k), lerp(.985, .80 + .05 * f, k), lerp(.955, .54 + .04 * f, k)], [lerp(.96, .70, k), lerp(.93, .42, k), lerp(.98, .36, k)]); };
const ovenFire = (S, t) => { S.prop('coals', 'oc').at(-2.17, .748, .795).size(.9, 1, .62); S.prop('coals', 'oc2').at(-2.19, .744, 1.245).size(.8, 1, .55); S.fx.flames(t, [-2.17, .826, .822], .055, 1, { n: 8, size: .036, depth: .02 }); S.fx.flames(t, [-2.19, .822, 1.222], .04, .8, { n: 6, size: .028, depth: .02, seed: 5 }); };

// ------------------------------------------------------------ หั่น: ก้อนหันหน้าตัดไปทางมือขวา (-x)
const Z = .46, KL = 1.32, C = [[-.0875, .30, 1.10], [-.058, 1.85, 2.50], [-.030, 2.80, 3.42]], CUT = 3.7;      // KL = มีดยาวพอให้มือที่จับด้ามอยู่หลังก้อน ไม่จมเข้าเนื้อ  CUT = เวลาตัดไปกล้องสอง
function slicing(S, t) {
  const h = cook(S, { x: .02, z: 0, look: [-.05, BT + .04, .46], face: t > 4 ? 'happy' : 'down' }), f = i => E.bounce(seg(t, C[i][2] + .05, C[i][2] + .50)); slab(S, -.04, .46);
  const push = .085 * seg(t, 1.12, 1.50) ** 2, go = Math.max(0, push - .0095) + .040 * (1 - (1 - seg(t, 1.50, 1.68)) ** 2);      // มีดดันชิ้นปลายออกไปทางซ้าย ให้มีที่ว่างรับแผ่นที่ล้ม
  const bd = S.items.slab, main = S.settle(S.prop('cut_main').at(.051, BT, Z).rot(0, PI, 0), bd), e = E.out(seg(t, 1.12, 1.6)), gp = C.map(c => smooth(seg(t, c[1] + .12, c[2]))); S.settle(S.prop('cut_end').at(-.109 - .013 * gp[0] - go, BT, Z - .012 * e).rot(0, PI - .08 * e, .10 * gp[0] * (1 - e)), bd);
  const lay = (n, x, k, dx, dz, g, on) => { const a = PI / 2 * k + .10 * g * (1 - k), hh = .014; return S.settle(S.prop(n).at(x - .013 * g * (1 - k) - dx * k - hh * Math.sin(a), BT + hh * Math.sin(a), Z + dz * k).rot(0, PI - .12 * k, -a, 'YXZ'), on); }, sa = lay('slice_a', -.072, f(1), .016, .016, gp[1], bd); lay('slice_b', -.044, f(2), .008, -.004, gp[2], [bd, sa]);      // ล้มลงมาแตะเขียง แผ่นที่สองพาดบนแผ่นแรกพอดี
  const ci = C.findIndex(c => t < c[2] + .02), i = ci < 0 ? 2 : ci, c = C[i], pv = C[i - 1];
  if (t < CUT) {
    const k = seg(t, c[1], c[2]), app = E.io(seg(t, c[1] - .28, c[1])), l0 = i === 1 ? 1.50 : pv?.[2] + .02, li = pv ? E.io(seg(t, l0, l0 + (i === 1 ? .28 : .25))) : 1, lx = i === 1 ? E.io(seg(t, 1.56, 1.82)) : li, off = E.io(seg(t, 3.45, CUT)), y = lerp(BT + .016, lerp(BT + .135, BT + .016, E.io(k)) + .05 * (1 - app), li) + .10 * off, sw = Math.sin(t * 25) * .015 * pulse(t, c[1], c[2], .08);
    const kn = A.aimTool(S.prop('knife').size(1, 1.08, KL), [(pv ? lerp(pv[0] - (i === 1 ? push : 0), c[0], lx) : c[0]) - .06 * off, y, Z + .100 + sw], [-.10, .12 + .14 * (1 - k) * li, -1], .215 * KL); S.grab(h, 'R', kn, 'knife', { pole: h.dir(-.45, -.85, -.2) });
    h.hand('L', { p: [.078, BT + .1022, Z + .0544], f: [-.30, -.174, .985], d: [0, -.985, -.174], pose: 'cup', anchor: 'touch', pole: h.dir(.8, -.4, -.3), touch: { on: main, reach: .034 } });      // นิ้วโอบผิวก้อนพอดี
  } else { rest(h, 'L', [.245, TOP + .018, .36]); rest(h, 'R', [-.33, TOP + .018, .34]); }
  S.fx.steam(t, [-.06, BT + .06, Z], { n: 9, r: .06, rise: .26, size: .026, alpha: .20 * seg(t, 1.1, 1.8) });
}
// ------------------------------------------------------------ จาน
export const FS = .92;
const { THREE } = U, V3 = THREE.Vector3, Qn = THREE.Quaternion, PK = 1.07, AS = .85;      // ขยายจาน ย่อชิ้นเวลลิงตันกับหน่อไม้ฝรั่งนิดเดียว จัดได้ไม่เบียดกัน
// ทุกอย่างวัดจากกลางจาน (เมตร): p ที่ q ทิศ ตอนอยู่ในจาน, b = ตอนยังอยู่บนเขียง  ตัวเลขได้จากการหย่อนโมเดลจริงลงแตะกัน ชิ้นหลังพิงมันบด ชิ้นหน้าพิงชิ้นหลัง
const SL = [
  { n: 'slice_b', p: [-.014, .0220, -.0048], q: [-.3393, -.6016, .3132, .6518], b: { p: [-.3707, .0774, .0032], q: [.6332, .6332, -.3147, -.3147] } },
  { n: 'slice_a', p: [.021, .0213, .0515], q: [-.3166, -.6457, .3362, .6081], b: { p: [-.3613, .0516, -.0298], q: [.6481, .6481, -.2827, -.2827] } },
], SPEAR = [
  { p: [-.0728, .0191, .0408], q: [0, -.3827, 0, .9239], b: { p: [-.2550, .0395, -.1327], q: [0, -.3421, 0, .9397] } },
  { p: [-.0832, .0223, .0512], q: [0, -.3827, 0, .9239], b: { p: [-.2644, .0395, -.1214], q: [0, -.3421, 0, .9397] } },
  { p: [-.0747, .0392, .0428], q: [.7758, -.2093, .3259, .4981], b: { p: [-.2567, .0564, -.1306], q: [.7893, -.1873, .2918, .5068] } },
], MA = [.089, .0224, -.054], HERB = { p: [-.040, .0745, -.0518], q: [.2922, .1428, -.0442, .9446], s: .55 }, BOARD = { p: [-.386, 0, .012], ry: -2.269, loaf: [-.4398, .0435, .0761], lq: [0, .4226, 0, .9063] };
const quat = q => new Qn(q[0], q[1], q[2], q[3]).normalize();
/** ที่และทิศของชิ้นที่ยกจากเขียงมาจาน (k 0-1): ยกขึ้นตรง ๆ ก่อน ค่อยข้ามมาแล้ววางลง */
function carry(q, k, high) { if (k >= 1) return { p: q.p, q: quat(q.q) }; const m = E.io(seg(k, .06, 1)), y = E.io(seg(k, 0, .42)) * (1 - E.io(seg(k, .52, 1))); return { p: [lerp(q.b.p[0], q.p[0], m), lerp(q.b.p[1], q.p[1], m) + high * y, lerp(q.b.p[2], q.p[2], m)], q: quat(q.b.q).slerp(quat(q.q), E.io(seg(k, .12, .92))) }; }
/** อาหารในจาน แต่ละอย่าง 0-1 (1 = วางเรียบร้อย) เป็นลูกของจาน ย้ายไปไหนก็ไปด้วยกัน   slices / veg ต่ำกว่า 1 = กำลังยกมาจากเขียง */
/** ความสูงผิวในจานที่จุด (x, z) ของจาน: ก้นแบน แล้วเชิดขึ้นที่ขอบ */
const WELL = [.0066, .0066, .0066, .0066, .0066, .0066, .0066, .0067, .0070, .0089, .0125, .0163, .0196, .0228, .0240], dish = (x, z) => { const r = Math.min(13.99, Math.hypot(x, z) * 100), i = Math.floor(r); return lerp(WELL[i], WELL[i + 1], r - i) + .0007; };
export function plated(S, at, { ry = 0, mash = 1, slices = [1, 1], veg = 1, sauce = 1, herb = 1, bitten = -1, bite = false, key = '' } = {}) {
  const pl = S.prop('plate', 'plate' + key).at(at).rot(0, ry, 0).size(PK), add = (o, p, q, s) => { pl.o.add(o.o); o.at(p[0] / PK, p[1] / PK, p[2] / PK).size(s / PK); if (q) o.quat(q); return o; };
  if (mash > 0) { const k = E.back(mash); add(S.prop('mash'), MA, null, 1.08).rot(0, .14, 0).size(1.08 / PK * lerp(.3, 1, k), 1.08 / PK * lerp(.1, 1, k), 1.08 / PK * lerp(.3, 1, k)); }
  SL.forEach((q, i) => { const k = slices[i]; if (k < 0) return; const c = carry(q, k, .085), o = add(S.prop(bitten === i ? 'slice_bitten' : q.n, 'pl_' + i + (bitten === i ? 'b' : '')), c.p, c.q, FS); if (bitten === i && bite) o.o.add(S.prop('bite').at(0, .076, -.042).o); });
  if (veg >= 0) SPEAR.forEach((q, i) => { const c = carry(q, veg, .085); add(S.prop('asparagus', 'asp' + i), c.p, c.q, AS); });
  if (sauce > 0) S.food.sauce('pl', [.028 / PK, .0090 / PK, .073 / PK], .054 / PK * E.out(sauce), S.t * .0, { parent: pl.o, flat: [1.12, .62], ry: -.10, boil: 0, spin: 0, on: dish });
  if (herb > 0) add(S.prop('thyme', 'gar'), [HERB.p[0], HERB.p[1] + .040 * (1 - E.in(herb)), HERB.p[2]], quat(HERB.q), HERB.s);
  return pl;
}
const P = [.06, TOP, .47];
/** เขียงกับก้อนที่หั่นแล้ว วางข้างจาน */
const leftover = S => { const b = S.prop('slab').at(U.add(P, BOARD.p)).rot(0, BOARD.ry, 0).size(FS); S.prop('cut_main').at(U.add(P, BOARD.loaf)).quat(quat(BOARD.lq)).size(FS); return b; };
/** ท่าที่คีบของแต่ละอย่าง: ชิ้นเวลลิงตันคีบที่ขอบแป้งบนกับล่างจากทางขวามือ, หน่อไม้ฝรั่งคีบรวบสองข้าง */
const gripSlice = (S, o) => { const n = o.dir(1, 0, 0), H = n.multiplyScalar(-.42).addScaledVector(o.dir(0, 0, 1), -.907), c = o.world(.0065, .052, .024).addScaledVector(H, .014); return jaws(S, o, [c.x, c.y, c.z], [-H.x, -H.y, -H.z], { across: o.dir(0, 1, 0) }); };
const gripSpears = (S, L) => { const d = L[0].dir(1, 0, 0), y = Math.atan2(d.x, d.z) + .26, H = new V3(Math.sin(y) * .80, -.60, Math.cos(y) * .80), a = L[0].world(0, .006, 0), b = L[1].world(0, .006, 0), c = a.add(b).multiplyScalar(.5).addScaledVector(H, .012); c.y += .009; return jaws(S, L.slice(0, 2), [c.x, c.y, c.z], [-H.x, -H.y, -H.z], { across: [d.z, 0, -d.x] }); };

export const finale = [
  {
    id: 'oven', name: 'เข้าเตาอบ', dur: 4.75, speed: 1.3, set: 'kitchen',
    act(S, t) {
      const inn = E.io(seg(t, .45, 1.75)), lo = E.io(seg(t, .35, 1.3)), cr = E.io(seg(t, 1.95, 2.6)), h = S.char('girl').at(lerp(-1.07, SX, inn), -.20 * lo - .22 * cr, OV[2], -PI / 2), tr = welly(S, [lerp(-1.60, OV[0], inn), lerp(.915, OV[1], E.io(seg(t, .30, .95))), OV[2]], 0);
      h.body({ spine: [.10 + .14 * inn - .06 * cr, 0, 0], chest: [.08 + .10 * inn - .06 * cr, 0, 0], neck: [-.10, 0, 0], hz: .05 * inn }).lookAt([-1.95, lerp(.90, .95, cr), OV[2]], .85).face(faces(t, [[0, 'calm'], [2.6, 'smile']]));
      near(S, h, tr, 1 - smooth(seg(t, 1.76, 1.96))); const off = E.io(seg(t, 1.86, 2.5)); if (off > 0) for (const [q, m] of [['L', 1], ['R', -1]]) { const was = h.snap(q); h.hand(q, upMitt(h, m, .175, 1.24, .21)).ease(q, was, off); }
      ovenFire(S, t); fireGlow(S, t, t < 2.25 ? .45 : .85); S.shadowBox([-1.6, 1.05, 1.02], .85); S.light(t < 2.25 ? [.35, 1, .55] : [-.95, .35, .35]);
    },
    cams: [
      [0, (S, t) => eyes(S, [lerp(-1.72, -1.88, seg(t, .4, 1.8)), .88, OV[2]], 59)],
      [2.25, (S, t, l) => { S.R.look.soft = 2; return S.camera([-2.275 + .02 * l, 1.035, 1.02], [-1.30, 1.085, 1.02], 58, { hand: .25 }); }],
    ],
    cues: [[0, 'n_fire', { dur: 4.75, gain: 1.25 }], [.86, 'n_slide'], [1.78, 'n_pan', { gain: .22, rate: 1.35 }], [2.0, 'n_cloth', { gain: .5 }]],
  },
  {
    id: 'bake', name: 'อบจนเหลืองทอง', dur: 4, speed: 1.2, set: 'kitchen',
    act(S, t) {
      const b = smooth(seg(t, .3, 3.4)); welly(S, OV, b); ovenFire(S, t * 1.4); fireGlow(S, t * 1.6, .62); S.fx.steam(t * 1.5, [-1.98, .93, 1.02], { n: 10, r: .09, rise: .20, size: .026, alpha: .16 * b }); if (b > .3) S.fx.sizzle(t, [-1.98, .815, 1.02], .11, .5 * b, { h: .02, color: [1, .86, .5] });
      S.shadowBox([-1.98, .95, 1.02], .40); S.light([1, .9, .6]);
    },
    cams: [[0, (S, t, l) => { S.R.look.soft = 1.5; return S.camera([-1.56 - .05 * l / 4, 1.095, 1.165], [-2.005, .885, 1.01], 44 - 1.2 * l, { hand: .2 }); }]],
    cues: [[0, 'n_fire', { dur: 4, gain: 1.6 }], [1.2, 'n_sizzle', { dur: 2.8, gain: .22 }], [1.8, 'n_crackle', { dur: 2.2, gain: .8 }]],
  },
  {
    id: 'sauce', name: 'เคี่ยวซอส', dur: 4.5, speed: [[0, 1.5], [2.2, 1.35]], set: 'kitchen',
    act(S, t) {
      const h = cook(S, { x: -.46, look: PAN, face: t < 2.2 ? 'down' : 'smile' }); table(S, t, { hide: ['stove', 'salt', 'pepper'] }); stove(S, t);
      const up = E.io(seg(t, 3.1, 3.7)), a = t * 4.2, R = .052 * (1 - up), w = [R * Math.cos(a) - .015 * up, R * Math.sin(a) + .010 * up], sp = A.aimTool(S.prop('spoon'), [PAN[0] + w[0], INPAN + .012 + .105 * up, PAN[2] + w[1]], [-.68, .62, -.40], .104, lerp(0, 0, up)); S.grab(h, 'R', sp, 'spoon', { pole: h.dir(-.8, -.5, -.3) }); rest(h, 'L', [-.22, TOP + .018, .36]);
      S.food.sauce('pan', [PAN[0], INPAN + .010, PAN[2]], .112, t, { tool: w, spin: 1.1 * (1 - .6 * up) });
      if (t > 3.3) { const s = sp.world(0, -.006, .098); S.food.stream('sc', [s.x, s.y, s.z], [s.x + .002, INPAN + .010, s.z], { r: .0040 * (1 - .55 * seg(t, 3.9, 4.5)), color: [.30, .095, .035], k0: 0, k1: seg(t, 3.3, 3.5), bow: 0 }); }
      S.fx.steam(t, [PAN[0], INPAN + .04, PAN[2]], { n: 10, r: .08, rise: .34, size: .030, alpha: .20 }); S.shadowBox([-.45, 1.0, .40], .66); S.light([-.72, .9, .62]);
    },
    cams: [
      [0, (S, t, l) => front(S, [PAN[0] + .010, INPAN + .030, PAN[2]], { a: .22, d: .60, h: .52, fov: 36, push: .08, l: l / 2.2 })],
      [2.2, (S, t) => eyes(S, [PAN[0] - .040, INPAN + .04, PAN[2] - .005], 47)],
    ],
    cues: [[0, 'n_fire', { dur: 4.5, gain: .5 }], [0, 'n_simmer', { dur: 4.5 }], ...[.08, .83, 1.58, 2.33].map((x, i) => [x, 'n_stir', { rate: 1 + .05 * (i % 2) }]), [3.45, 'n_pour', { dur: .95, gain: .35, rate: 1.1 }]],
  },
  {
    id: 'aspa', name: 'ผัดหน่อไม้ฝรั่ง', dur: 3.5, speed: 1.4, set: 'kitchen',
    act(S, t) {
      const h = cook(S, { x: -.46, look: PAN, face: 'down' }); table(S, t, { hide: ['stove', 'salt', 'pepper'] }); const pan = stove(S, t); pool(S, 'butter', [PAN[0], INPAN - .001, PAN[2]], .205, .205, BUTTER, { opacity: .75 });
      // แปดต้นวางเรียงในกระทะ กลิ้งไปกลับพร้อมกันตามแรงที่คีบ อีกต้นที่คีบอยู่ลากผ่านข้างบนแล้วยกกลับ
      const a = t * 5.2, R = .0081, Y = INPAN - .0008 + R, z0 = -.0045 * Math.cos(a), up = Math.max(0, -Math.sin(a)) ** 1.6, spear = (i, c, roll, yaw, l) => { const q = new Qn().setFromAxisAngle(new V3(0, 1, 0), yaw).multiply(new Qn().setFromAxisAngle(new V3(1, 0, 0), roll)), m = new V3(0, -.0057, 0).applyQuaternion(q); return S.prop('asparagus', 'as' + i).at(c[0] + m.x, c[1] + m.y, c[2] + m.z).quat(q).size(l, .95, .95); };
      for (let i = 0; i < 8; i++) { const z = (i - 3.5) * .0168; spear(i, [PAN[0] + .006 * (hash(i, 1) - .5), Y, PAN[2] + z + z0], (i % 2 ? -1 : 1) * z0 / R + i * 1.7, i % 2 ? PI : 0, Math.min(1, Math.sqrt(.0100 - (Math.abs(z) + .0125) ** 2) / .0905)); }
      const c = [PAN[0] + .004 + .014 * Math.sin(a), Y + .0275 + .026 * up, PAN[2] - .030 * Math.cos(a)], yw = -.42 + .10 * Math.sin(a * .5), top = spear(8, c, .4, yw, .92), H = U.norm([.76, -.58, .34]); tongsOn(S, h, top, U.add(c, U.mul(H, .010)), U.mul(H, -1), { across: top.dir(0, 0, 1).setY(0), pole: h.dir(-.7, -.5, -.4) });
      const sk = E.io(seg(t, .35, .85)) * (1 - E.io(seg(t, 2.45, 3.05))), at = s => [PAN[0] + .010 + .045 * Math.sin((s - .9) * 5), INPAN + .275 + .006 * Math.sin(s * 24), PAN[2] + .010]; rest(h, 'L', [-.22, TOP + .018, .36]); if (sk > 0) { const was = h.snap('L'); pinch(h, 'L', at(t)); h.ease('L', was, sk); }
      S.fx.sprinkle(t, .9, 2.4, s => U.add(at(s), [0, -.015, 0]), { n: 110, spreadX: .022, spreadZ: .022, ground: () => INPAN + .016, fall: .30, kind: 'grain', color: [1, .99, .97], size: .0028 });
      S.fx.sizzle(t, [PAN[0], INPAN + .006, PAN[2]], .10, 1, { h: .045 }); S.fx.steam(t, [PAN[0], INPAN + .03, PAN[2]], { n: 10, r: .08, rise: .32, size: .028, alpha: .18 }); S.shadowBox([-.45, 1.0, .40], .66); S.light([-.72, .9, .62]);
    },
    cams: [[0, (S, t, l) => front(S, [PAN[0] - .038, INPAN + .070, PAN[2]], { a: -.20, d: .68, h: .50, fov: 38, push: .10, l: l / 3.5 })]],
    cues: [[0, 'n_fire', { dur: 3.5, gain: .5 }], [0, 'n_sizzle', { dur: 3.5, gain: .75 }], [1.25, 'n_salt', { dur: 2.0, gain: .4 }], ...[.3, 1.5, 2.7].map((x, i) => [x, 'n_scrape', { gain: .35, rate: 1.1 + .05 * i }])],
  },
  {
    id: 'out', name: 'หอมออกจากเตา', dur: 5, speed: [[0, 1.35], [2.25, 1.2]], set: 'kitchen',
    act(S, t) {
      if (t < 2.25) {
        const out = E.io(seg(t, .55, 1.75)), h = S.char('girl').at(lerp(SX, -1.07, out), -.20 * (1 - E.io(seg(t, .9, 1.9))), OV[2], -PI / 2), tr = welly(S, [lerp(OV[0], -1.60, out), lerp(OV[1], .925, E.io(seg(t, 1.2, 1.9))), OV[2]], 1); h.body({ spine: [.26 - .14 * out, 0, 0], chest: [.20 - .10 * out, 0, 0], neck: [-.10, 0, 0], hz: .05 * (1 - out) }).lookAt([-1.75, .9, OV[2]], .85).face('happy');
        near(S, h, tr, smooth(seg(t, .30, .52))); const r = E.io(seg(t, -.10, .36)); if (r < 1) for (const [q, m] of [['L', 1], ['R', -1]]) { const to = h.snap(q); h.hand(q, { ...to, p: tr.world(BAR[0] + .13, BAR[1] + .10, m * .125) }).ease(q, to, 1 - r); }      // 0 = มือรออยู่หน้าเตา, 1 = จับหูถาด
        ovenFire(S, t); fireGlow(S, t, .5); S.fx.steam(t, tr.world(0, .11, 0), { n: 14, r: .11, rise: .34, size: .032, alpha: .30 }); S.shadowBox([-1.65, 1.05, 1.02], .85); S.light([.69, .9, .55]);
      } else {
        const u = t - 2.25, dn = E.io(seg(u, .1, .85)), h = cook(S, { lean: .04 + .18 * dn * (1 - .55 * seg(u, 1.0, 1.45)), z: .04 + .05 * dn, look: [0, TOP + .10, .5], w: .7, face: faces(u, [[0, 'smile'], [.9, 'happy']]) }), p = [0, lerp(.99, TOP, dn), lerp(.40, .47, dn)], tr = welly(S, p, 1); table(S, t, { hide: ['stove', 'salt', 'pepper', 'red'] }); both(S, h, tr, 1 - smooth(seg(u, .92, 1.10)));
        // วางถาดแล้วยกสองมือขึ้นดีใจ
        if (u > 1.0) { const e = E.io(seg(u, 1.0, 1.6)); for (const [q, m] of [['L', 1], ['R', -1]]) { const was = h.snap(q); h.hand(q, upMitt(h, m, .19 + .10 * (1 - e), 1.31 + .010 * Math.sin(u * 5.5), .20)).ease(q, was, e); } }
        { const k = E.io(seg(u, .9, 1.35)); h.body({ head: [-.04 * k, 0, .06 * k * Math.sin(u * 3)] }); } S.fx.steam(t, [p[0], p[1] + .12, p[2]], { n: 16, r: .11, rise: .42, size: .036, alpha: .26 }); S.shadowBox([0, .98, .36], .75); S.light([-.85, .9, .6]);
      }
    },
    cams: [
      [0, (S, t) => eyes(S, [lerp(-1.86, -1.62, seg(t, .5, 1.8)), .88, OV[2]], 59)],
      [2.25, (S, t, l) => front(S, [0, TOP + .255, .30], { a: .08, d: 1.66, h: .50, fov: 41, push: .09, l: l / 2.75 })],
    ],
    cues: [[0, 'n_fire', { dur: 2.25, gain: 1.25 }], [.58, 'n_slide'], [3.08, 'n_thud', { gain: .7 }], [3.09, 'n_pan', { gain: .25, rate: .92 }], [.6, 'n_crackle', { dur: 4.4, gain: 1 }]],
  },
  {
    id: 'slice', name: 'หั่น', dur: 6, speed: [[0, 1.35], [CUT, 1.15]], set: 'kitchen',
    act(S, t) { table(S, t, { hide: ['stove'] }); slicing(S, t); S.shadowBox([0, .95, .42], .62); S.light([-1, .9, .6]); },
    cams: [
      [0, (S, t, l) => front(S, [-.045, BT + .075, .45], { a: -.46, d: .80, h: .34, fov: 36, push: .08, l: l / CUT })],
      [CUT, (S, t, l) => front(S, [lerp(-.078, -.068, l / 2.3), BT + .040, .46], { a: -.52 + .10 * l / 2.3, d: .56, h: .30, fov: 37, push: .10, l: l / 2.3 })],
    ],
    cues: [[.30, 'n_saw', { dur: .76 }], [1.07, 'n_chop1', { gain: .5 }], [1.16, 'n_scrape', { gain: .45, rate: .9 }], [1.85, 'n_saw', { dur: .62, rate: 1.03 }], [2.46, 'n_chop2', { gain: .5 }], [2.71, 'n_fall'], [2.80, 'n_saw', { dur: .60, rate: .97 }], [2.88, 'n_fall', { gain: .3, rate: 1.1 }], [3.38, 'n_chop3', { gain: .5 }], [3.63, 'n_fall', { rate: .95 }], [3.80, 'n_fall', { gain: .3, rate: 1.05 }], [3.9, 'n_crackle', { dur: 2.1, gain: .7 }]],
  },
  {
    id: 'plate', name: 'จัดจาน', dur: 8.5, speed: [[0, 1.45], [4.75, 1.35], [7, 1.2]], set: 'kitchen',
    act(S, t) {
      const h = cook(S, { x: -.04, look: [0, TOP + .02, .47], face: 'down' }), s1 = seg(t, 1.34, 2.0), s2 = seg(t, 2.46, 3.1), vg = seg(t, 3.70, 4.3); table(S, t, { hide: ['stove', 'salt', 'pepper', 'red'] }); leftover(S);
      plated(S, P, { mash: seg(t, .50, .75), slices: [s1, s2], veg: vg, sauce: seg(t, 5.1, 6.6), herb: seg(t, 7.6, 7.85) }); rest(h, 'L', [P[0] + .250, TOP + .018, .36]);
      if (t < 1.0) { const a = E.io(seg(t, .05, .48)), up = E.in(seg(t, .62, .98)), tip = arc([-.20, TOP + .20, .47], [P[0] + MA[0], TOP + .056, P[2] + MA[2]], .05, a); tip[1] += .14 * up; tip[0] -= .22 * up; const sp = A.aimTool(S.prop('spoon'), tip, [-.68, .62, -.40], .104, 0); S.grab(h, 'R', sp, 'spoon', { pole: h.dir(-.8, -.5, -.3) }); if (t < .56) S.prop('mash', 'mb').at(tip[0], tip[1] + .001, tip[2]).size(.62); }
      else if (t < 4.75) {
        // คีบชิ้นแรก -> วาง -> คีบชิ้นสอง -> วาง -> รวบหน่อไม้ฝรั่ง -> วาง   far = ถอยห่างจากของตามแนวที่คีบ
        const AB = E.io(seg(t, 2.12, 2.34)), BC = E.io(seg(t, 3.22, 3.52)), far = AB < .5 ? .17 * (1 - E.io(seg(t, 1.0, 1.27))) + .09 * E.io(seg(t, 2.05, 2.26)) : BC < .5 ? .09 * (1 - E.io(seg(t, 2.20, 2.40))) + .09 * E.io(seg(t, 3.15, 3.37)) : .09 * (1 - E.io(seg(t, 3.37, 3.60))) + .26 * E.io(seg(t, 4.38, 4.75));
        const g = i => i < 2 ? gripSlice(S, S.items['pl_' + i]) : gripSpears(S, [0, 1].map(k => S.items['asp' + k])); let j = AB >= 1 ? null : g(0); if (AB > 0 && BC < 1) j = j ? mixJaws(j, g(1), AB) : g(1); if (BC > 0) j = BC < 1 ? mixJaws(j, g(2), BC) : g(2);
        const shut = (a, b) => E.io(seg(t, a, a + .10)) * (1 - E.io(seg(t, b, b + .10))), b = U.norm(j.back); hold2(S, h, j, { k: shut(1.24, 2.02) + shut(2.36, 3.12) + shut(3.58, 4.32), wide: .010, most: .076, ofs: U.add(U.mul(b, far), [0, .05 * (Math.sin(PI * AB) + Math.sin(PI * BC)) + .25 * far, 0]), pole: h.dir(lerp(-.8, -.35, BC), lerp(-.4, -.9, BC), lerp(-.3, -.2, BC)) });
      } else if (t < 7.0) {
        const pr = E.io(seg(t, 4.85, 5.1)) * (1 - E.io(seg(t, 6.6, 6.9))), x = P[0] + lerp(-.010, .070, E.io(seg(t, 5.1, 6.5))), g = S.prop('gravy').at(x - .118, TOP + .098, P[2] + .078); g.rot(.95 * pr, 1.35, 0, 'YXZ'); const sp = g.world(0, .062, .080); S.grab(h, 'R', g, 'gravy', { pole: h.dir(-.8, -.4, -.3) });
        S.food.stream('gravy', sp, [x + .010, TOP + .010, P[2] + .072], { r: .0044, color: [.30, .095, .035], k0: seg(t, 6.5, 6.68), k1: seg(t, 5.05, 5.22), dir: [.5, 0, 0], bow: .012 });
      } else {
        // โรยไทม์: ถือที่โคนก้าน ปล่อยแล้วตกลงบนชิ้นหลังพอดี
        const a = E.io(seg(t, 7.0, 7.55)), rl = E.io(seg(t, 7.95, 8.3)), q = quat(HERB.q), st = new V3(.016, .002, 0).applyQuaternion(q).multiplyScalar(HERB.s), w = U.add(P, [HERB.p[0] + st.x - .02 * rl, HERB.p[1] + st.y + .040 + .10 * rl, HERB.p[2] + st.z - .06 * rl]), p = U.mix3([-.16, TOP + .22, .44], w, a), held = t < 7.6 ? S.prop('thyme', 'gar2').at(p[0] - st.x, p[1] - st.y, p[2] - st.z).quat(q).size(HERB.s) : null;
        h.hand('R', { p, f: h.dir(.34, -.74, .56), d: h.dir(.65, -.35, -.60), pose: rl > .2 ? ['dust', 'relax', rl] : 'dust', anchor: 'pinch3', pole: h.dir(-.8, -.3, -.3) });
      }
      S.fx.steam(t, [P[0], P[1] + .08, P[2]], { n: 8, r: .06, rise: .26, size: .026, alpha: .18 * seg(t, 1.8, 2.6) }); S.shadowBox([0, .95, .42], .62); S.light([-.85, .9, .6]);
    },
    cams: [
      [0, (S, t) => eyes(S, [lerp(lerp(.045, -.078, E.io(seg(t, .72, 1.35))), -.045, E.io(seg(t, 3.0, 3.9))), TOP + .042, .445], 65)],      // มองจานก่อน แล้วหันไปเห็นเขียงกับจานพร้อมกัน
      [4.75, (S, t, l) => front(S, [P[0] - .015, TOP + .080, .465], { a: .14, d: .80, h: .38, fov: 36, push: .10, l: l / 2.25 })],
      [7.0, (S, t, l) => front(S, [P[0], TOP + .060, .46], { a: -.24, d: .60, h: .34, fov: 36, push: .06, l: l / 1.5 })],
    ],
    cues: [[.50, 'n_splat'], [1.98, 'n_place'], [3.08, 'n_place', { rate: 1.05 }], [4.28, 'n_tick', { gain: .8 }], [4.31, 'n_tick', { gain: .45, rate: 1.12 }], [5.14, 'n_pour', { dur: 1.48, gain: .8 }], [6.92, 'n_place', { gain: .25, rate: .8 }], [7.84, 'n_pick', { gain: .35, rate: 1.2 }]],
  },
];
