// องก์ 3-5: อบ หั่น จัดจาน กิน (117 -> 176 วินาที)
import * as U from '../../js/engine/util.js';
import { label } from '../../js/engine/overlay.js';
import * as A from '../../js/acting.js';
import { K } from '../../js/sets.js';
import { WASH } from './kitchen.js';
const { seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU } = U, PI = Math.PI, TOP = K.TOP, BT = TOP + .024;
const cook = (S, o) => A.cookStance(S, o), OV = K.OVEN;

/** เวลลิงตันบนถาด b = ความสุก 0-1 */
function welly(S, p, b, ry = 0) {
  const tr = S.prop('tray').at(p[0], p[1], p[2]).rot(0, ry, 0), w = S.food.cook('well', 'tex_baked', { ...WASH, coat: 1, score: 1, cook: b, morph: b, mid: [1.25, .95, .55] }, { mask: 'tex_mask' }).at(0, .0045, 0); tr.o.add(w.o); return tr;
}
const mitts = (S, h, k = 1) => { for (const q of ['L', 'R']) { S.hold(h, q, S.prop('mitt_' + q)).size(k / .4); h.lockFingers(q, ['flat', 'fist', .4], .4); } };      // ย่อมือให้อยู่ในถุงมือ นิ้วไม่ทะลุ
/** ถือถาดด้วยถุงมือ: ชูที่จุด p (โลก) เชฟหันตาม h.p.ry */
function carryTray(S, h, tr, pose = 'cup') { for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, R = h.dir(k, 0, 0), c = tr.world(0, 0, 0); h.hand(q, { p: [c.x + R.x * .222, c.y - .010, c.z + R.z * .222], f: h.dir(-k * .22, .05, 1), d: h.dir(-k * .55, .85, 0), pose, anchor: 'palm' }); } }

// ------------------------------------------------------------ จาน
/** อาหารในจาน: st = ความคืบหน้าของแต่ละอย่าง 0-1 (1 = วางเรียบร้อย) ลูกของจาน จึงย้ายไปโต๊ะได้ทั้งจาน */
const SL = [{ n: 'slice_b', p: [-.034, .050, -.040], lean: -.92, yaw: -PI / 2 + .20 }, { n: 'slice_a', p: [.026, .042, .010], lean: -1.12, yaw: -PI / 2 - .10 }];
const { THREE } = U, V3 = THREE.Vector3;
function slicePose(o, q, ofs = [0, 0, 0]) { const Q = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), q.lean).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), q.yaw)), c = new V3(0, .052, 0).applyQuaternion(Q); o.at(q.p[0] - c.x + ofs[0], q.p[1] - c.y + ofs[1], q.p[2] - c.z + ofs[2]).quat(Q); return o; }
/** สไลซ์เดินทางจากเขียง (k 0) มาลงจาน (k 1): ระยะเลื่อนในพิกัดจาน */
const travel = (i, k) => { const e = E.io(k), a = [.10 - .03 * i, .045, .33 - .02 * i]; return [a[0] * (1 - e), a[1] * (1 - e) + .13 * Math.sin(PI * e), a[2] * (1 - e)]; };
export function plated(S, at, { ry = 0, mash = 1, slices = [1, 1], from = false, veg = 1, vofs = null, sauce = 1, herb = 1, bitten = -1, bite = false, key = '' } = {}) {
  const pl = S.prop('plate', 'plate' + key).at(at).rot(0, ry, 0), add = p => { pl.o.add(p.o); return p; };
  if (mash > 0) add(S.prop('mash')).at(-.056, .0066, -.066).rot(0, .6, 0).size(1.12 * lerp(.3, 1, E.back(mash)), 1.12 * lerp(.1, 1, E.back(mash)), 1.12 * lerp(.3, 1, E.back(mash)));
  SL.forEach((q, i) => { const k = slices[i]; if (k < 0 || (!from && k <= 0)) return; const p = add(S.prop(bitten === i ? 'slice_bitten' : q.n, 'pl_' + i + (bitten === i ? 'b' : ''))); slicePose(p, q, from ? travel(i, k) : [0, .22 * (1 - E.in(k)), 0]); if (bitten === i && bite) p.o.add(S.prop('bite').at(0, .076, -.042).o); });
  if (veg > 0) [[.080, -.052, .50, 0], [.097, -.034, .58, 0], [.089, -.043, .42, .011]].forEach(([x, z, r, y], i) => add(S.prop('asparagus', 'asp' + i)).at(x + (vofs?.[0] ?? 0), .0085 + y + (vofs ? vofs[1] : .20 * (1 - E.in(veg))), z + (vofs?.[2] ?? 0)).rot(0, r + PI / 2, 0).size(.92));
  if (sauce > 0) { const y = .0078; add(S.prop('sauce_pool', 'sp1')).at(.008, y, .050).rot(0, .2, 0).size(1.45 * E.out(sauce), 1, .82 * E.out(sauce)); add(S.prop('sauce_pool', 'sp2')).at(-.050, y, .048).rot(0, 1.0, 0).size(.60 * E.out(seg(sauce, .3, 1)), 1, .50 * E.out(seg(sauce, .3, 1))); for (let i = 0; i < 3; i++) { const k = E.back(seg(sauce, .5 + i * .14, .66 + i * .14)); if (k > 0) add(S.prop('sauce_pool', 'sd' + i)).at(.070 + .006 * i, y, .034 - i * .020).size(.17 * k * (1 - .18 * i), 1, .17 * k * (1 - .18 * i)); } }
  if (herb > 0) { const k = E.in(herb); add(S.prop('thyme', 'gar')).at(-.022 + .02 * (1 - k), .080 + .05 * (1 - k), -.020).rot(.12, 2.6, .06).size(.55); }
  return pl;
}
/** เนื้อที่เหลือบนเขียง (วางไกลออกไป) */
function leftover(S, at, ry = 0, s = 1) { const b = S.prop('board').at(at).rot(0, ry, 0).size(s), m = S.prop('cut_main').at(-.075, .024, 0), e = S.prop('cut_end').at(.035, .024, .030).rot(0, -.55, 0); b.o.add(m.o, e.o); return b; }

/** บีฟเวลลิงตันหั่นแล้วบนเขียง (โชว์ไส้) */
export function sliced(S, at) {
  const [x, y, z] = at, t = y + .024; S.prop('board').at(x, y, z); S.prop('cut_main').at(x - .051, t, z); S.prop('cut_end').at(x + .171, t, z + .010).rot(0, -.30, 0);
  [['slice_a', .092, 0, .012], ['slice_b', .054, .030, -.006]].forEach(([n, dx, dy, dz]) => S.prop(n).at(x + dx + .014, t + .015 + dy, z + dz).rot(0, -.12, -PI / 2 * .985, 'YXZ'));
}
export const finale = [
  // 19) เข้าเตา
  {
    id: 'bake', clock: 17.5, name: 'อบจนเหลืองทอง', dur: 16, set: 'kitchen', mood: 'day', mood2: 'night', moodK: t => smooth(seg(t, 3.4, 8.6)),
    act(S, t) {
      S.clock(17.45 + .6 * smooth(seg(t, 3.2, 8.8))); const b = smooth(seg(t, 3.3, 8.7)), x0 = OV[0], hot = t < 12;
      if (hot) { S.lamp.position.set(x0 - .18, .95, -1.12); S.lamp.color.set(0xffa04a); S.lamp.intensity = .34 + .03 * Math.sin(t * 7) * Math.sin(t * 13); S.lamp.distance = 1.3; }
      if (t < 9) {
        const h = cook(S, { x: x0, z: -.30, ry: PI, lean: .10 }), inn = E.io(seg(t, .35, 1.05)), cl = E.io(seg(t, 1.95, 2.4)); S.node('oven_door').rotation.x += 1.50 * (1 - cl);
        const tr = welly(S, [x0, OV[1] + .004, lerp(-.62, OV[2], inn)], b); S.shadowBox([x0, .9, -.8], 1.0);
        if (t < 3) {
          mitts(S, h); const rl = E.io(seg(t, 1.12, 1.45)), g = E.io(seg(t, 1.55, 1.95)); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, w = tr.world(-k * .150, .02, .165); h.hand(q, { p: [w.x, lerp(w.y + .03 * rl, .70 + .30 * cl, g), lerp(w.z + .30 * rl, lerp(-.50, -.86, cl), g)], f: h.dir(-k * .1, -.05, 1), d: h.dir(-k * .5, -.8, 0), pose: 'cup', anchor: 'palm' }); const lo = E.io(seg(t, 2.52, 2.95)); if (lo > 0) { const was = h.snap(q); h.hand(q, { p: [x0 - k * .30, .70, -.62], f: h.dir(-k * .2, .55, 1), d: h.dir(0, -.6, 1), pose: 'open', anchor: 'palm' }).ease(q, was, lo); } }
          const lo = E.io(seg(t, 2.52, 2.95)); h.at(x0, lerp(-.25, -.30, lo), lerp(-.30, -.38, lo), PI).face(t < 1.3 ? 'smile' : 'happy').lookAt([x0, .80, -1.2], .45);
        } else {
          // ไทม์แลปส์: ท่ารอเปลี่ยนทุกหนึ่งวินาที
          const i = clamp(Math.floor(t - 3), 0, 5), u = t - 3 - i, h2 = h.at(x0, -.26, -.36, PI); h2.p.look = null;
          if (i === 0) { h2.at(x0, -.30, -.44, PI).face('focus').lookAt([x0, .78, -1.2], .8); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1; h2.hand(q, { p: [x0 - k * .225, .785, -.80], f: [0, 1, -.1], d: [0, 0, -1], pose: 'press', anchor: 'palm' }); } }
          else if (i === 1) { h2.at(x0 - .06, -.26, -.30, PI - .30).face({ ...U.FACE_BORED }).body({ head: [.10, 0, .16] }); h2.hand('R', { p: h2.local(-.16, .93, .17), f: h2.dir(.2, 1, .1), d: h2.dir(.5, .1, -.8), pose: 'fist' }); h2.hand('L', { p: h2.local(.02, .78, .18), f: h2.dir(-1, 0, .1), d: h2.dir(0, -1, -.2), pose: 'relax' }); }
          else if (i === 2) { const w = Math.sin(u * 12.56); h2.at(x0 + .05 * w, -.25 + .03 * Math.abs(w), -.24, PI + .22 * w).face('joy').body({ hips: [0, 0, .10 * w], chest: [0, 0, -.12 * w], head: [0, 0, .10 * w] }); for (const q of ['L', 'R']) A.pump(h2, q, .5 + .5 * (q === 'L' ? w : -w)); }
          else if (i === 3) { h2.at(x0, -.22, -.34, PI).face({ ...U.FACE_SLEEP }).body({ head: [.26 + .05 * Math.sin(u * 5), 0, .14], chest: [.10, 0, 0], squash: .012 * Math.sin(u * 5) }); S.text((x, { h: H }) => { for (let n = 0; n < 3; n++) { const w = (u * .9 + n * .33) % 1; label(x, 'z', 150 + 110 * w + 14 * Math.sin(w * 9), -H * .20 - 190 * w, 60 + 60 * w, { font: 'Fredoka', weight: 700, fill: '#ffffff', stroke: '#5a7fb5', sw: 14, alpha: Math.sin(w * PI) }); } }); }
          else if (i === 4) { h2.at(x0, -.30, -.44, PI).face('tongue').lookAt([x0, .78, -1.2], .9).body({ head: [0, 0, .10 * Math.sin(u * 6.28)] }); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1; h2.hand(q, { p: [x0 - k * .225, .785, -.80], f: [0, 1, -.1], d: [0, 0, -1], pose: 'press', anchor: 'palm' }); } }
          else { h2.at(x0, -.29 + .02 * Math.abs(Math.sin(u * 12.56)), -.42, PI).face('stars').lookAt([x0, .80, -1.2], .7); A.cheeks(h2); S.fx.sparkle(t, [x0, .80, -1.18], .24, { n: 14, size: .03 }); }
        }
        if (t > 3.4) S.fx.steam(t, [x0, OV[1] + .10, OV[2]], { n: 8, r: .09, rise: .20, size: .035, alpha: .07 * b });
      } else if (t < 12) {
        const fp = t >= 10, h = cook(S, fp ? { x: x0, z: -.32, ry: PI, lean: .16 } : { x: .95, z: -.12, ry: .0, lean: .0 }), op = E.io(seg(t, 10.05, 10.45)), out = E.io(seg(t, 10.95, 11.7)); S.node('oven_door').rotation.x += 1.50 * op; const tr = welly(S, [x0, lerp(OV[1] + .004, .845, out), lerp(OV[2], -.74, out)], 1);
        if (!fp) {
          const u = t - 9, on = u > .45; h.face(u < .5 ? 'wow' : 'joy').body({ hy: u < .3 ? .05 * Math.sin(PI * seg(u, 0, .3)) : 0, squash: -.03 * pulse(u, 0, .4, .1) }); if (u < .45) h.lookAt([1.4, 1.0, .2], .5); for (const q of ['L', 'R']) A.pump(h, q, on ? .85 + .15 * Math.sin(u * 20) : .25); if (on) { mitts(S, h, E.back(seg(u, .45, .68))); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1; h.hand(q, { p: h.local(k * .27, lerp(.86, 1.12, E.back(seg(u, .45, .7))), .20), f: h.dir(k * .10, 1, 0), d: h.dir(0, 0, 1), pose: 'open' }); S.fx.puff(t, 9.45, h.local(k * .27, 1.05, .22), { n: 10, r: .16, size: .05, alpha: .6, life: .6, seed: k }); } }
        } else {
          mitts(S, h); const rch = E.io(seg(t, 10.55, 10.95)); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, w = tr.world(-k * .222, -.006, .06), a = h.local(k * lerp(.10, .20, rch), lerp(1.0, .86, op), .40); const p = U.mix3([a.x, lerp(.98, .74, op), lerp(-.86, -.52, op)], [w.x, w.y, w.z], rch), D0 = U.mix3([0, -1, 0], U.arr(h.dir(-k * .6, .8, 0)), rch); h.hand(q, { p, f: h.dir(-k * .12, -.05, 1), d: D0, pose: 'cup', anchor: 'palm' }); }
          for (const q of [10.2, 10.35]) S.fx.puff(t, q, [x0, .92, -.85], { n: 12, r: .40, size: .075, alpha: .10, rise: .40, life: .9, seed: q * 7 }); S.fx.steam(t, tr.world(0, .11, 0), { n: 12, r: .10, rise: .34, size: .05, alpha: .08 }); S.fx.sparkle(t, tr.world(0, .08, 0), .20, { n: 12, size: .028, k: seg(t, 11.2, 11.5) });
        }
        S.shadowBox([1.2, .9, -.5], 1.2);
      } else {
        const u = t - 12, dn = E.io(seg(t, 14.9, 15.3)), h = cook(S, { lean: .02 + .08 * dn, z: .03 }).body({ hy: .010 * Math.abs(Math.sin(u * 6.28)) * (1 - dn), hips: [0, 0, .03 * Math.sin(u * 6.28)] }), p = [0, lerp(.90 + .012 * Math.sin(u * 6.28), TOP, dn), lerp(.40, .50, dn)], tr = welly(S, p, 1, 0); mitts(S, h);
        carryTray(S, h, tr); if (t > 15.32) for (const q of ['L', 'R']) { const was = h.snap(q); A.pump(h, q, .5 + .4 * Math.abs(Math.sin(t * 6.28))).ease(q, was, E.io(seg(t, 15.32, 15.56))); }
        h.face(t < 13.2 ? 'stars' : 'joy').body({ head: [0, 0, .07 * Math.sin(u * 3.14)] }); if (t < 13.2) h.lookAt([0, 1.0, 1], .4); S.fx.steam(t, [p[0], p[1] + .12, p[2]], { n: 16, r: .10, rise: .45, size: .055, alpha: .12 }); S.fx.sparkle(t, [p[0], p[1] + .08, p[2]], .28, { n: 16, size: .034, k: pulse(t, 12.1, 15.6, .3) }); S.shadowBox([0, .95, .35], .9);
      }
    },
    cams: [
      [0, (S, t) => S.camera([OV[0] + .13 - .02 * t, .885, -1.425], [OV[0] - .01, .850, -.55], 72, { aperture: .008, focus: .75 })],
      [3, (S, t, l) => S.camera([OV[0] + .13 - .012 * l, .880, -1.425], [OV[0] - .01, .822, -.70], 68, { aperture: .006, focus: .46, hand: .1 })],
      [9, (S, t, l) => S.camera([1.02 - .05 * l, 1.08, 1.86 - .14 * E.out(l / .3)], [.95, 1.10, -.1], 44, { aperture: .012 })],
      [10, (S, t, l) => S.fpv(S.chars.chef, [OV[0], lerp(.80, .84, seg(t, 11, 11.7)), lerp(-1.05, -.80, seg(t, 11, 11.7))], 60, { aperture: .010 })],
      [12, (S, t, l) => S.camera([.30 - .10 * l, lerp(.98, 1.06, seg(l, 0, 3)), 1.62 + .03 * l], [0, 1.06, .22], 44, { aperture: .014, focus: 1.20 })],
    ],
    cues: [[.3, 'scrape', { gain: .6 }], [1.05, 'clack', { gain: .5 }], [2.38, 'thud'], [2.6, 'oven', { dur: 6.4, gain: .45 }], ...Array.from({ length: 12 }, (_, i) => [3 + i * .5, 'tick', { rate: 1 + (i % 2) * .15, gain: .8 }]), [6.1, 'snore'], [8.0, 'sparkle', { gain: .7 }], [9.0, 'ding'], [9.45, 'pop', { rate: 1.2 }], [10.05, 'clack'], [10.2, 'steam'], [11.0, 'scrape', { gain: .5 }], [12.0, 'chime'], [12.05, 'sparkle'], [15.3, 'thud', { gain: .6 }]],
  },
  // 20) หั่น จัดจาน
  {
    id: 'slice', clock: 18.2, name: 'หั่น และจัดจาน', dur: 20, set: 'kitchen', mood: 'night', out: { type: 'fade', dur: .3 },
    act(S, t) {
      const P = [0, TOP, .47];
      if (t < 6.5) {
        const h = cook(S, { x: -.02, look: [.05, .82, .48], w: .7 }), Z = .46, C = [[.0875, .35, 1.15], [.058, 1.65, 2.35], [.030, 2.75, 3.4]], f = i => E.bounce(seg(t, C[i][2] + .04, C[i][2] + .50)); S.prop('board').at(0, TOP, Z);
        S.prop('cut_main').at(-.051, BT, Z);
        // ชิ้นหัวเลื่อนออก สองชิ้นล้มโชว์หน้าตัด
        const e = E.out(seg(t, C[0][2], C[0][2] + .35)); S.prop('cut_end').at(.109 + .062 * e, BT, Z + .010 * e).rot(0, -.30 * e, 0);
        const lay = (n, x, k, dx, dz) => { const a = PI / 2 * .985 * k, hh = .014; S.prop(n).at(x + dx * k + hh * Math.sin(a), BT + hh * Math.sin(a) + .001 * k, Z + dz * k).rot(0, -.12 * k, -a, 'YXZ'); }; lay('slice_a', .072, f(1), .020, .012); lay('slice_b', .044, f(2), .010, -.006); if (f(2) > .05) S.items.slice_b.o.position.y += .030 * f(2);
        const ci = C.findIndex(c => t < c[2] + .02), c = C[ci < 0 ? 2 : ci];
        if (t < 3.5) { const k = seg(t, c[1], c[2]), app = E.io(seg(t, c[1] - .28, c[1])), pv = C[(ci < 0 ? 2 : ci) - 1], li = pv ? E.io(seg(t, pv[2] + .02, pv[2] + .27)) : 1, y = lerp(BT + .022, lerp(BT + .135, BT + .022, E.io(k)) + .05 * (1 - app), li), sw = Math.sin(t * 25) * .026 * U.pulse(t, c[1], c[2], .08), kn = A.aimTool(S.prop('knife'), [pv ? lerp(pv[0], c[0], li) : c[0], y, Z + .115 + sw], [-.06, .10 + .12 * (1 - k) * li, -1], .215); S.grab(h, 'R', kn, 'knife', { pole: [-.7, -.4, -.4] }); h.hand('L', { p: [-.095, BT + .112, Z - .012], f: h.dir(-.35, -.20, 1), d: h.dir(-.2, -1, 0), pose: 'cup', anchor: 'palm', pole: [.7, .2, -.5] }); h.face(t < 2.4 ? 'focus' : 'tongue'); }
        else if (t < 4.5) { for (const q of ['L', 'R']) A.pump(h, q, .2); h.face('wow'); }
        else { h.at(-.02, 0, .02).lookAt([.06, .9, .55], .25).face(t < 5.6 ? 'stars' : 'joy').body({ spine: [0, 0, 0], chest: [0, 0, 0], hy: .012 * Math.abs(Math.sin(t * 6.28)) }); A.cheeks(h); S.fx.sparkle(t, h.local(0, 1.15, .22), .42, { n: 18, size: .045 }); }
        if (t > 3.4) { S.fx.steam(t, [.06, BT + .06, Z], { n: 12, r: .07, rise: .30, size: .04, alpha: .09 * seg(t, 3.4, 3.8), color: [1, .97, .92] }); S.fx.sparkle(t, [.05, BT + .06, Z + .03], .18, { n: 12, size: .024, k: pulse(t, 3.6, 4.5, .15) }); }
      } else if (t < 15) {
        const h = cook(S, { look: [0, .78, .48], w: t < 13 ? .8 : .55 }), fp = t < 10.5;
        const s1 = seg(t, 7.45, 8.0), s2 = seg(t, 8.35, 8.9), vg = seg(t, 9.335, 9.75), ve = E.out(vg), vo = [-.50 * (1 - ve), .17 * (1 - ve) + .05 * Math.sin(PI * ve), .06 * (1 - ve)]; plated(S, P, { mash: seg(t, 6.98, 7.2), slices: [s1, s2], from: true, veg: vg, vofs: vo, sauce: seg(t, 11.0, 12.6), herb: seg(t, 13.9, 14.15) });
        if (fp) { leftover(S, [.045, TOP, .86], .06); S.prop('gravy').at(-.27, TOP, .70).rot(0, 1.2, 0); for (const q of [7.2, 8.0, 8.9, 9.75]) S.shake = Math.max(S.shake, A.thump(t, q, .14, 12)); }
        if (t < 7.30) { const a = E.io(seg(t, 6.55, 6.98)), up = E.in(seg(t, 7.06, 7.30)), tip = arc([-.26, TOP + .16, .56], [P[0] - .056, TOP + .052, P[2] - .066], .05, a); tip[1] += .14 * up; tip[0] -= .24 * up; const sp = A.aimTool(S.prop('spoon'), tip, [-.80, .55, -.25], .104, 0); S.grab(h, 'R', sp, 'spoon', { pole: [-.6, -.5, -.5] }); if (t < 7.02) S.prop('mash', 'mb').at(tip[0], tip[1] + .004, tip[2]).size(.62); A.restHand(h, 'L', [.215, .765, .36]); }
        else if (fp) {
          // ที่คีบ: สไลซ์ 1, 2 แล้วหน่อไม้ฝรั่ง
          let tip, op, bk = 0; const hold = i => { const o = travel(i, i ? s2 : s1), q = SL[i]; return [P[0] + q.p[0] + o[0] - .062, P[1] + q.p[1] + o[1] + .012, P[2] + q.p[2] + o[2] - .010]; }, home = [-.24, TOP + .20, .52];
          if (t < 8.18) { const g = E.out(seg(t, 7.28, 7.47)), b = E.io(seg(t, 8.02, 8.18)), a = hold(0); tip = U.mix3(U.mix3(U.add(a, [-.44, .12, -.06]), a, g), U.add(a, [-.10, .10, .06]), b); op = lerp(.040, .020, E.io(seg(t, 7.40, 7.47))) + .016 * b; }
          else if (t < 9.08) { const g = E.io(seg(t, 8.18, 8.36)), b = E.io(seg(t, 8.92, 9.08)), a = hold(1); tip = U.mix3(U.mix3(U.add(hold(0), [-.10, .10, .06]), a, g), U.add(a, [-.12, .10, .06]), b); op = .036 - .016 * g + .016 * b; }
          else { const g = E.in(seg(t, 9.08, 9.33)), b = E.io(seg(t, 9.80, 10.10)), a = [P[0] + .089 + vo[0], TOP + .022 + vo[1], P[2] - .043 + vo[2]], off = [-.46, TOP + .22, .50]; tip = t < 9.335 ? U.mix3(U.add(hold(1), [-.12, .10, .06]), off, g) : U.mix3(a, home, b); op = t < 9.335 ? .036 : .014 + .022 * E.io(seg(t, 9.76, 9.86)); bk = E.io(seg(t, 9.2, 9.33)); }
          A.tongs(S, h, tip, [lerp(-.84, -.52, bk), lerp(.56, .82, bk), -.26], op, { pole: [-.6, -.5, -.5] }); A.restHand(h, 'L', [.215, .765, .36]); h.face('smile');
        } else if (t < 13) {
          const pr = E.io(seg(t, 10.7, 11.0)) * (1 - E.io(seg(t, 12.55, 12.85))), x = lerp(-.045, .050, E.io(seg(t, 11.0, 12.5))), g = S.prop('gravy').at(x - .115, .915, .545); g.rot(.95 * pr, 1.35, 0, 'YXZ'); const sp = g.world(0, .062, .080); S.grab(h, 'R', g, 'gravy', { pole: [-.7, -.3, -.4] });
          S.food.stream('gravy', sp, [x + .012, TOP + .009, .530], { r: .0042, k0: seg(t, 12.6, 12.78), k1: seg(t, 10.95, 11.12), dir: [.5, 0, 0], bow: .012 }); A.restHand(h, 'L', [.215, .765, .40]); h.face('smile');
        } else { const k = seg(t, 13.9, 14.15), a = E.io(seg(t, 13.1, 13.85)), rl = E.io(seg(t, 14.3, 14.7)), w = [P[0] + .010, P[1] + .112 + .05 * (1 - E.in(k)) + .06 * rl, P[2] - .035 - .10 * rl], p = U.mix3([-.38, .90, .52], w, a); h.hand('R', { p, f: h.dir(.55, -.70, .45), d: h.dir(.3, -.5, -.8), pose: rl > .2 ? 'open' : 'pinch', anchor: 'tip', pole: [-.9, .1, -.4] }); A.restHand(h, 'L', [.215, .765, .38]); if (t < 13.9) S.prop('thyme', 'gar2').at(p[0] - .022, p[1] - .020, p[2] + .012).rot(.12, 2.6, .06).size(.55); h.face(t < 14.2 ? 'tongue' : 'joy'); S.fx.burst(t, 14.2, [P[0], P[1] + .10, P[2]], { n: 14, r: .22, size: .028 }); }
      } else {
        // โชว์จาน เชฟโผล่มองข้างหลังโต๊ะ
        const bo = .012 * Math.abs(Math.sin(t * 6.28)), h = cook(S, { z: .02, lean: 0 }).body({ y: -.235 + bo, head: [.02, 0, .07 * Math.sin(t * 3.14)] }).lookAt([0, .80, .47], .5).face(t < 17.5 ? 'stars' : 'joy'); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [m * .300, TOP + .020, .275], f: h.dir(-m * .10, -.10, 1), d: [0, -1, 0], pose: 'relax', anchor: 'palm' }); }
        plated(S, P); S.prop('napkin').at(.215, TOP + .003, .47).rot(0, .10, 0); S.prop('fork').at(.215, TOP + .010, .47).rot(0, .10 + PI, 0); S.prop('gravy').at(-.225, TOP, .42).rot(0, .8, 0);
        S.fx.steam(t, [P[0], P[1] + .06, P[2]], { n: 11, r: .06, rise: .26, size: .035, alpha: .09, color: [1, .96, .9] }); S.fx.sparkle(t, [P[0], P[1] + .05, P[2]], .21, { n: 10, size: .022, k: pulse(t, 15.2, 19.8, .3) });
      }
      S.shadowBox([0, .85, .45], .8);
    },
    cams: [
      [0, (S, t) => S.camera([.56 - .02 * t, 1.10, 1.18], [.03, .955, .36], 42, { aperture: .010, focus: .86 })],
      [3.5, (S, t, l) => S.camera([lerp(.46, .38, l), lerp(.98, .93, l), lerp(.88, .74, l)], [.055, .805, .46], 33, { aperture: .012 })],
      [4.5, (S, t, l) => S.camera([.16 - .04 * l, 1.08, 1.62 - .06 * l], [0, 1.10, .1], 43, { aperture: .014 })],
      [6.5, (S, t) => S.fpv(S.chars.chef, [0, .755, .565], 54, { aperture: .009, focus: .66 })],
      [10.5, (S, t, l) => S.camera([.22 - .04 * l, 1.03, 1.16], [-.015, .815, .46], 34, { aperture: .012, focus: .73 })],
      [13, (S, t, l) => S.camera([.24 - .03 * l, 1.32, 1.34], [0, .935, .34], 43, { aperture: .014, focus: 1.05 })],
      [15, (S, t, l) => { const a = lerp(-.50, .46, E.io(l / 5)), r = lerp(1.02, .80, l / 5); S.camera([Math.sin(a) * r, TOP + lerp(.44, .34, E.io(l / 5)), .47 + Math.cos(a) * r], [0, TOP + lerp(.135, .115, l / 5), .43], 36, { aperture: .012, focus: r * 1.06, hand: .1 }); }],
    ],
    cues: [[.35, 'saw', { dur: .8 }], [1.2, 'clack', { gain: .5 }], [1.65, 'saw', { dur: .7, rate: 1.05 }], [2.7, 'plop', { rate: .8 }], [2.75, 'saw', { dur: .65, rate: 1.1 }], [3.7, 'plop', { rate: .85 }], [3.6, 'sparkle'], [4.5, 'chime'], [7.2, 'plop'], [8.0, 'plop', { rate: .85 }], [8.9, 'plop', { rate: .9 }], [9.75, 'tick', { rate: 1.2 }], [9.8, 'tick', { rate: 1.4 }], [11.0, 'pour', { dur: 1.6 }], [14.15, 'pop', { rate: 1.4 }], [14.2, 'sparkle', { gain: .7 }], [15.0, 'chime']],
  },
  // 21) กิน!
  {
    id: 'dinner', clock: 18.75, name: 'ลงมือกิน', dur: 23, set: 'kitchen', mood: 'night', in: { type: 'fade', dur: .3 }, out: { type: 'iris', dur: 1.25, y: .40 },
    act(S, t) {
      const Tb = K.TABLE[1], PL = [0, Tb, 3.205], h = S.char('chef').at(0, 0, 3.60, PI).body({ sit: 1 }), bt = Math.abs(Math.sin(t * 6.28)), sway = Math.sin(t * 6.28);
      // โต๊ะ
      const cd = [.285, Tb, 2.93]; S.prop('candle').at(cd); for (let i = 0; i < 3; i++) S.fx.sprite('flame', [cd[0] + .002, cd[1] + .163 + .003 * i, cd[2]], (.020 - .004 * i) * (1 + .10 * Math.sin(t * 17 + i) * Math.sin(t * 11)), [[1.6, .62, .14], [1.8, .95, .30], [1.8, 1.5, .9]][i], .9, 0, .8, i);
      S.lamp.position.set(cd[0], cd[1] + .24, cd[2] + .02); S.lamp.color.set(0xff9d4d); S.lamp.intensity = .30 + .03 * Math.sin(t * 9) * Math.sin(t * 14.3); S.lamp.distance = 2.6;
      S.prop('glass').at(-.245, Tb, 3.06); leftover(S, [.0, Tb, 2.71], -.10, .86); S.shadowBox([0, .85, 3.25], 1.0);
      const fork = S.prop('fork'), knife = S.prop('tableknife'), food = { ry: PI, slices: [1, 1], bitten: -1 };
      const upright = (sides = ['L', 'R'], dy = 0) => { for (const q of sides) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [-m * .205, Tb + .052 + dy, 3.33], f: h.dir(-m * .25, 0, 1), d: h.dir(-m, 0, -.25), pose: 'fist' }); S.carry(h, q, q === 'L' ? fork : knife, 'upright'); } };
      if (t < 4) {
        // พนมมือ ขอบคุณอาหาร แล้วคว้าส้อมกับมีด
        plated(S, PL, food); S.fx.steam(t, [PL[0], Tb + .06, PL[2]], { n: 12, r: .06, rise: .30, size: .04, alpha: .10, color: [1, .95, .88] });
        const get = E.io(seg(t, 1.80, 2.10)); if (t < 2.12) { const c = 1 - E.in(seg(t, .15, .5)), bow = E.io(seg(t, .75, 1.05)) * (1 - E.io(seg(t, 1.5, 1.8))); h.body({ head: [.22 * bow, 0, 0], chest: [.12 * bow, 0, 0] }).face(t < .5 ? 'happy' : t < 1.95 ? 'bliss' : 'stars');
          for (const q of ['L', 'R']) {
            const m = q === 'L' ? 1 : -1, it = q === 'L' ? fork : knife, tp = [-m * .190, Tb + .0085, 3.20], tq = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), PI); h.hand(q, { p: h.local(m * (.013 + .16 * c), .87 - .02 * bow, .285), f: h.dir(-m * .06, 1, .20), d: h.dir(-m, 0, 0), pose: 'flat', anchor: 'palm' });
            if (t < 1.62) { it.at(tp).quat(tq); continue; }
            const up = S.poseInHand(q, { p: [-m * .205, Tb + .052 + .10 * (1 - E.back(seg(t, 1.95, 2.25))), 3.33], f: h.dir(-m * .25, 0, 1), d: h.dir(-m, 0, -.25) }, 'upright'), was = h.snap(q); it.at(U.arc(tp, U.arr(up.p), .04, get)).quat(tq.slerp(up.q, get)); S.grab(h, q, it, 'upright', { pose: ['open', 'fist', E.io(seg(t, 1.74, 1.86))] }); h.ease(q, was, E.io(seg(t, 1.62, 1.86)));
          } S.fx.burst(t, .5, h.local(0, .93, .32), { n: 10, r: .16, size: .022 }); }
        else { const k = E.back(seg(t, 1.95, 2.25)); const go = E.io(seg(t, 2.1, 2.5)); upright(['L', 'R'], .10 * (1 - k) + .022 * bt * seg(t, 2.4, 2.6)); h.body({ hy: .012 * bt * go, chest: [0, 0, .04 * sway * go], head: [0, 0, .07 * sway * go] }).face(t < 3 ? 'stars' : 'tongue').lookAt([0, .75, 2.9], .45); }
      } else if (t < 8.5) {
        // มุมมองเชฟ: จิ้ม หั่น ยก
        const lift = t >= 6.2, pl = plated(S, PL, { ...food, bitten: 1 }), sl = S.items.pl_1b, w = sl.world(0, .076, -.042), b = S.prop('bite'), q0 = sl.o.getWorldQuaternion(new THREE.Quaternion());
        const e = [0, 1.25, 3.40], H = [-.012, .985, 3.225], M = [0, 1.02, 3.40], stab = E.in(seg(t, 4.15, 4.42)), u1 = E.io(seg(t, 6.2, 6.85)), u2 = E.in(seg(t, 7.75, 8.35)); let c = [w.x, w.y, w.z]; c = U.mix3(c, H, u1); c = U.mix3(c, M, u2); c[1] += .006 * Math.sin(t * 5) * u1 * (1 - u2);
        const n = new V3(e[0] - H[0], e[1] - H[1], e[2] - H[2]).normalize(), X = n, Z = new V3(1, .15, 0).addScaledVector(n, -new V3(1, .15, 0).dot(n)).normalize(), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, new V3().crossVectors(Z, X), Z)); if (q0.dot(q1) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
        b.at(c).quat(q0.clone().slerp(q1, E.io(seg(t, 6.2, 6.75))));
        const fb = U.norm(U.mix3([-.62, .62, .48], [-.62, -.42, .66], E.io(seg(t, 6.2, 6.9)))), tip = [c[0], c[1] + .17 * (1 - stab), c[2] + .03 * (1 - stab)]; A.aimTool(fork, tip, fb, .090, lift ? .3 * u1 : 0); S.grab(h, 'L', fork, 'fork', { pole: [-.7, -.5, .3] });
        const cut = t >= 4.55 && t < 5.95, on = E.io(seg(t, 4.35, 4.6)) * (1 - E.io(seg(t, 5.95, 6.25))), s = Math.sin((t - 4.5) * TAU * 1.5), kp = sl.world(.016, .052 + .022 * s, -.012), kt = U.mix3([.25, .80, 3.24], [kp.x, kp.y + .004 - .022 * seg(t, 4.6, 5.9), kp.z], on); A.aimTool(knife, kt, [.58, .52, .62], .100, 0); S.grab(h, 'R', knife, 'tableknife', { pole: [.7, -.5, .3] });
        if (u1 > 0) { const g = u1 * (1 - u2); S.lamp.position.set(...U.mix3([cd[0], cd[1] + .24, cd[2] + .02], [c[0] + .03, c[1] + .13, c[2] + .05], u1)); S.lamp.color.lerp(new THREE.Color(0xffd9ae), u1); S.lamp.intensity = lerp(S.lamp.intensity, .085, u1); }
        S.fx.steam(t, [c[0], c[1] + .035, c[2] - .02], { n: 8, r: .025, rise: .14, size: .022, alpha: .09 * u1 * (1 - u2), color: [1, .95, .88] }); S.fx.sparkle(t, c, .085, { n: 9, size: .014, k: pulse(t, 6.9, 8.0, .2) }); h.face('happy');
      } else if (t < 14) {
        // คำแรก! เคี้ยว ตาโต ฟิน
        plated(S, PL, { ...food, bitten: 1 }); const inn = E.io(seg(t, 8.5, 9.2)), out = E.io(seg(t, 9.32, 9.8)), ch = t >= 9.32 && t < 10.75, w = (t * 2) % 1, cw = Math.sin(w * TAU);
        if (t < 9.32) h.body({ head: [-.06, 0, 0], neck: [-.05, 0, 0] }).face({ open: .95, happy: 0, mw: .86, mo: lerp(.9, 1.25, inn), mr: .55, ms: .15, bu: .9, gy: -.6, teeth: .8 });
        else if (ch) h.body({ head: [.03 + .03 * cw, .05 * Math.sin(t * 6.28), .04 * sway] }).face({ open: 0, happy: 1, mw: .40 + .06 * cw, mo: 0, ms: .5, pl: .75 + .35 * cw, pr: .75 - .35 * cw, bu: .3, blush: .3 });
        else if (t < 11.75) { const z = seg(t, 10.75, 10.95); h.body({ head: [-.05 * z, 0, 0], squash: -.02 * pulse(t, 10.75, 11.2, .1) }).face({ open: 1.18, pupil: 1.30, sparkle: 1, mw: .30, mo: 0, ms: .3, pl: .8 * (1 - seg(t, 11.35, 11.5)), pr: .8 * (1 - seg(t, 11.35, 11.5)), bu: 1.15, blush: .7 }); S.R.look.bloom += .25 * z; }
        else { const k = E.back(seg(t, 11.75, 12.0)); h.body({ hy: .010 * bt, chest: [0, 0, .06 * sway], head: [-.06, 0, .11 * sway], squash: -.03 * pulse(t, 11.75, 12.2, .1) }).face(t < 12.75 ? 'joy' : 'bliss'); S.R.look.bloom += .30; }
        const m = h.mouth(-.005, -.030), far = [m.x - .12, m.y - .17, m.z - .20];
        if (t < 11.75) { const tip = U.mix3(U.mix3(far, [m.x, m.y, m.z], inn), [-.175, Tb + .20, 3.30], out), back = U.norm(U.mix3([-.42, -.52, -.55], [-.10, -1, .10], out)); A.aimTool(fork, tip, back, .092, 0); S.grab(h, 'L', fork, 'fork', { pole: [-.8, -.6, .1] }); if (t < 9.30) S.prop('bite').at(tip).quat(new THREE.Quaternion().setFromEuler(new THREE.Euler(.3, 1.2, .2))).size(lerp(1, .62, seg(t, 9.0, 9.28))); upright(['R']); }
        else { A.cheeks(h); fork.at(-.190, Tb + .009, 3.20).rot(0, PI, 0); knife.at(.190, Tb + .008, 3.20).rot(0, PI, 0); const c = h.local(0, 1.20, -.05); S.fx.hearts(t, c, { n: 12, r: .42, rise: .55, size: .040, k: seg(t, 11.8, 12.1) }); S.fx.burst(t, 11.78, h.local(0, 1.10, -.05), { kind: 'heart', n: 16, r: .60, size: .050, life: 1.1, color: [[1, .16, .28], [1, .45, .55], [1, .30, .40]], add: 0 }); S.fx.sparkle(t, c, .45, { n: 14, size: .040, k: seg(t, 11.8, 12.1) }); }
        if (t > 10.75 && t < 11.75) S.fx.sparkle(t, h.local(0, 1.16, .10), .42, { n: 16, size: .04 });
      } else if (t < 17) {
        // กินไม่หยุด
        const u = t - 14, i = Math.min(2, Math.floor(u)), f = u - i, up = f < .5 ? E.io(seg(f, .12, .46)) : 1 - E.io(seg(f, .58, .92)); plated(S, PL, [{ ...food, bitten: 1 }, { ...food, slices: [1, 0], veg: 1 }, { ...food, slices: [1, 0], bitten: 0, veg: 0, herb: 0, mash: .6 }][i + (f > .10 && i < 2 && f > .12 ? 0 : 0)]);
        h.body({ hy: .012 * bt, hips: [0, 0, .04 * sway], chest: [.02, 0, -.06 * sway], head: [.02 + .05 * up, 0, .08 * sway] }).face(f > .30 && f < .50 ? { open: 0, happy: 1, mw: .8, mo: 1.0, mr: .5, ms: .2, bu: .6, blush: 1 } : { open: 0, happy: 1, mw: .46, mo: 0, ms: .7, pl: .7 + .3 * Math.sin(t * 25), pr: .7 - .3 * Math.sin(t * 25), bu: .5, blush: 1 });
        const m = h.mouth(-.005, -.020), a = [-.03, Tb + .085, 3.20], tip = U.mix3(a, [m.x, m.y, m.z], up); tip[2] -= .10 * Math.sin(PI * up); A.aimTool(fork, tip, U.norm(U.mix3([-.55, .55, .30], [-.42, -.52, -.55], up)), .092, 0); S.grab(h, 'L', fork, 'fork', { pole: [-.8, -.6, .1] }); if (f > .10 && f < .49) S.prop('bite').at(tip).quat(new THREE.Quaternion().setFromEuler(new THREE.Euler(.3, 1.2, .2))).size(.8); upright(['R'], .02 * bt);
        S.fx.hearts(t, h.local(0, 1.30, 0), { n: 7, r: .30, rise: .35, size: .030, seed: 9 }); for (let k = 0; k < 3; k++) S.fx.burst(t, 14.5 + k, [m.x, m.y, m.z - .02], { kind: 'drop', n: 7, r: .09, size: .004, life: .35, color: [.85, .55, .25], add: 0, g: .8 });
      } else {
        // อิ่ม! จานเกลี้ยง ลูบพุง แล้วขยิบตาบ๊ายบาย
        plated(S, PL, { ry: PI, slices: [0, 0], mash: 0, veg: 0, herb: 0, sauce: .42 }); fork.at(-.045, Tb + .016, 3.215).rot(.02, PI + .30, 0); knife.at(.030, Tb + .016, 3.215).rot(.02, PI - .10, 0); const bye = seg(t, 19.0, 19.3), a = t * 7;
        h.body({ spine: [-.05 * (1 - bye), 0, 0], chest: [-.03, 0, .03 * sway * bye], head: [-.04, 0, .06 * Math.sin(t * 3.14)], hy: .008 * bt * bye }).face(t < 19 ? 'bliss' : t < 20.5 ? 'joy' : t < 21.4 ? { ...U.FACE_WINK } : 'joy');
        h.hand('R', { p: h.local(-.035 + .035 * Math.cos(a), .60 + .030 * Math.sin(a), .185), f: h.dir(1, .15, .10), d: h.dir(.1, 0, -1), pose: 'relax', anchor: 'palm' }); h.hand('L', { p: h.local(.205, .66, .25), f: h.dir(-.2, -.05, 1), d: [0, -1, 0], pose: 'relax', anchor: 'palm' }); A.during(h, 'L', t, 18.9, 99, () => A.wave(h, 'L', t, 1, { h: 1.10, out: .34, fwd: .14 }), .26);
        S.fx.hearts(t, h.local(0, 1.40, 0), { n: 6, r: .35, rise: .35, size: .034, seed: 5, k: 1 - seg(t, 18.6, 19.0) }); S.fx.sparkle(t, h.local(0, 1.2, 0), .7, { n: 12, size: .04, k: seg(t, 19, 19.3) * .8 });
        S.text((x, { t: q, h: H }) => { const k = E.back(seg(q, 19.0, 19.35)) * (1 - seg(q, 22.2, 22.5)); if (k <= 0) return; x.save(); x.translate(0, H * .235); x.rotate(-.035 + .012 * Math.sin(q * 3)); x.scale(k, k); label(x, 'The End', 0, 0, 190, { font: 'Fredoka', weight: 700, fill: '#fff6e2', stroke: '#8e2320', sw: 34, shadow: [0, 12, 'rgba(60,15,10,.55)'] }); x.restore(); });
      }
    },
    cams: [
      [0, (S, t, l) => S.camera([lerp(.62, .34, E.io(l / 4)), lerp(1.24, 1.16, l / 4), lerp(1.55, 1.92, E.io(l / 4))], [.02, .905, 3.36], 42, { aperture: .014, focus: lerp(1.75, 1.45, l / 4) })],
      [4, (S, t, l) => S.fpv(S.chars.chef, [0, .64, lerp(3.06, 3.04, l / 4.5)], 54, { up: .25, back: -.10, aperture: .010, focus: lerp(.62, .29, E.io(seg(t, 6.3, 6.9))) })],
      [8.5, (S, t, l) => S.camera([lerp(.42, .30, l / 3), 1.12, lerp(2.42, 2.50, l / 3)], [-.01, 1.075, 3.42], 42, { aperture: .014, focus: .95 })],
      [11.75, (S, t, l) => S.camera([-.10, 1.16, lerp(2.22, 2.05, E.io(l / 2.25))], [0, 1.09, 3.45], 44, { aperture: .014, focus: 1.25 })],
      [14, (S, t, l) => S.camera([lerp(-.98, -.86, l / 3), 1.10, 2.36], [-.02, .955, 3.36], 43, { aperture: .014, focus: 1.30 })],
      [17, (S, t, l) => { const k = E.ioo(l / 5.2); S.camera([0, lerp(1.14, 1.42, k), lerp(1.95, .28, k)], [0, lerp(1.0, 1.02, k), 3.4], 42, { aperture: .012, focus: lerp(1.45, 3.1, k) }); }],
    ],
    cues: [[.5, 'clap'], [.52, 'chime', { gain: .6 }], [1.95, 'pop'], [2.0, 'clink'], ...[2.5, 3, 3.5].map(x => [x, 'thud', { gain: .35, rate: 1.4 }]), [4.4, 'stab'], [4.6, 'cutlery', { dur: 1.3 }], [6.2, 'whoosh', { gain: .5 }], [6.9, 'sparkle'], [7.8, 'whoosh', { rate: 1.2, gain: .6 }], [9.28, 'chomp'], ...[9.5, 10, 10.5].map(x => [x, 'chew']), [10.75, 'ding', { rate: 1.3, gain: .7 }], [10.8, 'sparkle'], [11.45, 'gulp'], [11.75, 'chime'], [11.78, 'pop', { rate: 1.3 }], ...[14.47, 15.47, 16.47].map((x, i) => [x, 'chomp', { rate: 1.1 + .06 * i, gain: .8 }]), ...[14.1, 15.1, 16.1].map(x => [x, 'clink', { gain: .5 }]), [17.0, 'sigh'], [19.0, 'pop'], [19.05, 'chime'], [20.5, 'ting']],
  },
];
