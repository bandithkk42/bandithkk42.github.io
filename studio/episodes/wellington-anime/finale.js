// เข้าเตาอบ ซอส หน่อไม้ฝรั่ง เอาออกจากเตา หั่น จัดจาน
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, slab, cook, table, stove, front, eyes, rest, pinch, STOVE, PAN, INPAN, pool, OIL, BUTTER, V, faces } from './common.js';
import { WASH } from './pastry.js';

const OV = [-1.99, .806, 1.02], SX = -1.24, MID = [1.06, .72, .30];
/** เวลลิงตันบนถาด b = ความสุก 0-1 */
export function welly(S, p, b, ry = 0) { const tr = S.prop('tray').at(p[0], p[1], p[2]).rot(0, ry, 0), w = S.food.cook('well', 'tex_baked', { ...WASH, coat: 1, score: 1, cook: b, morph: b, mid: MID }, { mask: 'tex_mask' }).at(0, .0045, 0); tr.o.add(w.o); return tr; }
/** สวมถุงมือถือถาดสองข้าง: k = ระยะจับจากกลางถาดตามแกน long/short */
function mitts(S, h, tr, { side = .150, along = .12, up = .012, pole } = {}) {
  for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, R = h.dir(1, 0, 0), F = h.dir(0, 0, 1), c = tr.world(0, 0, 0); S.hold(h, q, S.prop('mitt_' + q + '2')); h.hand(q, { p: [c.x + R.x * k * side - F.x * along, c.y + up, c.z + R.z * k * side - F.z * along], f: h.dir(-k * .10, -.10, 1), d: h.dir(-k * .92, .38, 0), pose: 'mitt', anchor: 'grip', pole: pole ?? h.dir(k * .7, -.7, -.3) }); }
}
const fireGlow = (S, t, k = 1) => { const f = .5 + .5 * Math.sin(t * 9.1) * Math.sin(t * 5.7 + 1); S.tone([lerp(1, 1.10 + .06 * f, k), lerp(.985, .80 + .05 * f, k), lerp(.955, .54 + .04 * f, k)], [lerp(.96, .70, k), lerp(.93, .42, k), lerp(.98, .36, k)]); };
const ovenFire = (S, t) => { S.prop('coals', 'oc').at(-2.19, .752, .875).size(.9, 1, .75); S.prop('coals', 'oc2').at(-2.21, .748, 1.17).size(.7, 1, .62); S.fx.flames(t, [-2.20, .830, .875], .055, 1, { n: 8, size: .036, depth: .03 }); S.fx.flames(t, [-2.22, .826, 1.17], .04, .8, { n: 6, size: .028, depth: .03, seed: 5 }); };

// ------------------------------------------------------------ หั่น: ก้อนหันหน้าตัดไปทางมือขวา (-x)
const Z = .46, KL = 1.32, C = [[-.0875, .30, 1.10], [-.058, 1.85, 2.50], [-.030, 2.80, 3.42]], CUT = 3.7;      // KL = มีดยาวพอให้มือที่จับด้ามอยู่หลังก้อน ไม่จมเข้าเนื้อ  CUT = เวลาตัดไปกล้องสอง
function slicing(S, t) {
  const h = cook(S, { x: .02, look: [-.05, BT + .04, .46], face: t > 4 ? 'happy' : 'down' }), f = i => E.bounce(seg(t, C[i][2] + .05, C[i][2] + .50)); slab(S, -.04, .46);
  const push = .085 * seg(t, 1.12, 1.50) ** 2, go = Math.max(0, push - .0095) + .040 * (1 - (1 - seg(t, 1.50, 1.68)) ** 2);      // มีดดันชิ้นปลายออกไปทางซ้าย ให้มีที่ว่างรับแผ่นที่ล้ม
  S.prop('cut_main').at(.051, BT, Z).rot(0, PI, 0); const e = E.out(seg(t, 1.12, 1.6)), gp = C.map(c => smooth(seg(t, c[1] + .12, c[2]))); S.prop('cut_end').at(-.109 - .013 * gp[0] - go, BT + .002 * gp[0] * (1 - e), Z - .012 * e).rot(0, PI - .08 * e, .10 * gp[0] * (1 - e));
  const lay = (n, x, k, dx, dz, g) => { const a = PI / 2 * .985 * k + .10 * g * (1 - k), hh = .014; return S.prop(n).at(x - .013 * g * (1 - k) - dx * k - hh * Math.sin(a), BT + hh * Math.sin(a) + .001 * k, Z + dz * k).rot(0, PI - .12 * k, -a, 'YXZ'); }; lay('slice_a', -.072, f(1), .016, .016, gp[1]); lay('slice_b', -.044, f(2), .008, -.004, gp[2]); if (f(2) > .05) S.items.slice_b.o.position.y += .030 * f(2);
  const ci = C.findIndex(c => t < c[2] + .02), i = ci < 0 ? 2 : ci, c = C[i], pv = C[i - 1];
  if (t < CUT) {
    const k = seg(t, c[1], c[2]), app = E.io(seg(t, c[1] - .28, c[1])), l0 = i === 1 ? 1.50 : pv?.[2] + .02, li = pv ? E.io(seg(t, l0, l0 + (i === 1 ? .28 : .25))) : 1, lx = i === 1 ? E.io(seg(t, 1.56, 1.82)) : li, off = E.io(seg(t, 3.45, CUT)), y = lerp(BT + .016, lerp(BT + .135, BT + .016, E.io(k)) + .05 * (1 - app), li) + .10 * off, sw = Math.sin(t * 25) * .015 * pulse(t, c[1], c[2], .08);
    const kn = A.aimTool(S.prop('knife').size(1, 1.08, KL), [(pv ? lerp(pv[0] - (i === 1 ? push : 0), c[0], lx) : c[0]) - .06 * off, y, Z + .100 + sw], [-.10, .12 + .14 * (1 - k) * li, -1], .215 * KL); S.grab(h, 'R', kn, 'knife', { pole: h.dir(-.8, -.4, -.3) });
    h.hand('L', { p: [.078, BT + .0976, Z + .0544], f: [-.30, -.174, .985], d: [0, -.985, -.174], pose: 'cup', anchor: 'touch', pole: h.dir(.8, -.4, -.3) });      // ปลายนิ้วแตะผิวก้อนพอดี ไม่จม
  } else { rest(h, 'L', [.245, TOP + .018, .36]); rest(h, 'R', [-.33, TOP + .018, .34]); }
  S.fx.steam(t, [-.06, BT + .06, Z], { n: 9, r: .06, rise: .26, size: .026, alpha: .20 * seg(t, 1.1, 1.8) });
}
// ------------------------------------------------------------ จาน
const { THREE } = U, V3 = THREE.Vector3;
const SL = [{ n: 'slice_b', p: [-.008, .048, -.036], lean: -.92, yaw: -PI / 2 + .20 }, { n: 'slice_a', p: [.044, .040, .012], lean: -1.12, yaw: -PI / 2 - .10 }];
function slicePose(o, q, ofs = [0, 0, 0]) { const Q = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), q.lean).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), q.yaw)), c = new V3(0, .052, 0).applyQuaternion(Q); o.at(q.p[0] - c.x + ofs[0], q.p[1] - c.y + ofs[1], q.p[2] - c.z + ofs[2]).quat(Q); return o; }
const MA = [-.084, .012];
/** ทางเดินของชิ้นที่ i จากเขียงมาที่จาน (k 0-1)  บนเขียงสองชิ้นวางเอนพิงกัน ชิ้นแรกอยู่ด้านนอก */
const travel = (i, k) => { const e = E.io(k), a = i ? [-.325, .040, .020] : [-.27, .040, .128]; return [a[0] * (1 - e), a[1] * (1 - e) + .12 * Math.sin(PI * e), a[2] * (1 - e)]; };
/** อาหารในจาน แต่ละอย่าง 0-1 (1 = วางเรียบร้อย) เป็นลูกของจาน ย้ายไปไหนก็ไปด้วยกัน */
export function plated(S, at, { ry = 0, mash = 1, slices = [1, 1], from = false, veg = 1, vofs = null, sauce = 1, herb = 1, bitten = -1, bite = false, key = '' } = {}) {
  const pl = S.prop('plate', 'plate' + key).at(at).rot(0, ry, 0), add = p => { pl.o.add(p.o); return p; };
  if (mash > 0) add(S.prop('mash')).at(MA[0], .0115, MA[1]).rot(0, .14, -.234).size(1.12 * lerp(.3, 1, E.back(mash)), 1.12 * lerp(.1, 1, E.back(mash)), 1.12 * lerp(.3, 1, E.back(mash)));
  SL.forEach((q, i) => { const k = slices[i]; if (k <= 0) return; const p = add(S.prop(bitten === i ? 'slice_bitten' : q.n, 'pl_' + i + (bitten === i ? 'b' : ''))); slicePose(p, q, from ? travel(i, k) : [0, 0, 0]); if (bitten === i && bite) p.o.add(S.prop('bite').at(0, .076, -.042).o); });
  if (veg > 0) [[.092, -.058, .42, .0005], [.108, -.042, .50, .0015], [.100, -.050, .36, .0115], [.086, -.070, .55, .0010]].forEach(([x, z, r, y], i) => add(S.prop('asparagus', 'asp' + i)).at(x + (vofs?.[0] ?? 0), .0230 + y + (vofs?.[1] ?? 0), z + (vofs?.[2] ?? 0)).rot(0, r + PI / 2, 0).size(.92));
  if (sauce > 0) { const y = .0088; S.food.sauce('pl', [.004, y, .060], .062 * E.out(sauce), S.t * .0, { parent: pl.o, flat: [1.12, .66], ry: .12, boil: 0, spin: 0 }); for (let i = 0; i < 4; i++) { const k = E.back(seg(sauce, .5 + i * .12, .64 + i * .12)); if (k > 0) add(S.prop('sauce_pool', 'sd' + i)).at(.078 + .008 * i, y - .001, .040 - i * .019).size(.17 * k * (1 - .16 * i), 1, .17 * k * (1 - .16 * i)); } }
  if (herb > 0) { const k = E.in(herb); add(S.prop('thyme', 'gar')).at(-.052 + .01 * (1 - k), .083 + .05 * (1 - k), -.034).rot(.10, .30, .04).size(.55); }
  return pl;
}
const P = [0, TOP, .47];
/** เขียงกับก้อนที่หั่นแล้ว วางข้าง ๆ */
const leftover = (S, x = -.44, z = .52) => { const b = S.prop('slab').at(x, TOP, z).rot(0, .25, 0), m = S.prop('cut_main').at(.02, .042, -.02).rot(0, PI, 0), e = S.prop('cut_end').at(-.13, .042, .03).rot(0, PI - .5, 0); b.o.add(m.o, e.o); return b; };

export const finale = [
  {
    id: 'oven', name: 'เข้าเตาอบ', dur: 4.75, speed: 1.3, set: 'kitchen',
    act(S, t) {
      const inn = E.io(seg(t, .45, 1.75)), lo = E.io(seg(t, .35, 1.3)), cr = E.io(seg(t, 1.95, 2.6)), h = S.char('girl').at(SX - .03 * inn, -.20 * lo - .22 * cr, OV[2], -PI / 2), tr = welly(S, [lerp(-1.60, OV[0], inn), lerp(.915, OV[1], E.io(seg(t, .30, .95))), OV[2]], 0);
      h.body({ spine: [.10 + .14 * inn - .06 * cr, 0, 0], chest: [.08 + .10 * inn - .06 * cr, 0, 0], neck: [-.10, 0, 0], hz: .05 * inn }).lookAt([-1.95, lerp(.90, .95, cr), OV[2]], .85).face(faces(t, [[0, 'calm'], [2.6, 'smile']]));
      mitts(S, h, tr, { side: .152, along: .10 }); const off = E.io(seg(t, 1.9, 2.4)); if (off > 0) for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, was = h.snap(q); h.hand(q, { p: [-1.50, .838, OV[2] + k * .185], f: h.dir(-k * .55, .02, 1), d: h.dir(0, -1, 0), pose: 'mitt', anchor: 'grip', pole: h.dir(k * .8, -.5, -.3) }).ease(q, was, off); }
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
      S.shadowBox([-1.98, .95, 1.02], .40); S.light([.60, 1, .62]);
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
      S.fx.steam(t, [PAN[0], INPAN + .04, PAN[2]], { n: 10, r: .08, rise: .34, size: .030, alpha: .20 }); S.shadowBox([-.45, 1.0, .40], .66); S.light([-.35, 1, .66]);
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
      const n = 11, sh = t * 5.2, dx = .010 * Math.sin(sh); for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * .0135, l = Math.sqrt(Math.max(.1, 1 - (z / .092) ** 2)), top = i % 4 === 1; S.prop('asparagus', 'as' + i).at(PAN[0] + dx * (1 + .3 * hash(i, 3)) + (hash(i, 1) - .5) * .012, INPAN + .0055 + (top ? .010 : 0), PAN[2] + z + .003 * Math.sin(sh + i)).rot(sh * .5 + i, (i % 2 ? PI : 0) + (hash(i, 2) - .5) * .22, 0, 'YXZ').size(.92 * l + .10, 1.12, 1.12); }
      const a = t * 5.2, tp = [PAN[0] + .045 * Math.cos(a), INPAN + .020 + .010 * Math.sin(a * 2), PAN[2] + .03 * Math.sin(a)]; A.tongs(S, h, tp, [-.76, .58, -.34], .030 + .010 * Math.sin(a), { pole: h.dir(-.7, -.5, -.4) }); rest(h, 'L', [-.22, TOP + .018, .36]);
      S.fx.sprinkle(t, .9, 2.4, s => [PAN[0] + .05 * Math.sin(s * 5), INPAN + .30, PAN[2] + .03], { n: 110, spreadX: .05, spreadZ: .05, ground: () => INPAN + .016, fall: .30, kind: 'grain', color: [1, .99, .97], size: .0028 });
      S.fx.sizzle(t, [PAN[0], INPAN + .006, PAN[2]], .10, 1, { h: .045 }); S.fx.steam(t, [PAN[0], INPAN + .03, PAN[2]], { n: 10, r: .08, rise: .32, size: .028, alpha: .18 }); S.shadowBox([-.45, 1.0, .40], .66); S.light([-.35, 1, .66]);
    },
    cams: [[0, (S, t, l) => front(S, [PAN[0] - .038, INPAN + .070, PAN[2]], { a: -.20, d: .68, h: .50, fov: 38, push: .10, l: l / 3.5 })]],
    cues: [[0, 'n_fire', { dur: 3.5, gain: .5 }], [0, 'n_sizzle', { dur: 3.5, gain: .75 }], [1.25, 'n_salt', { dur: 2.0, gain: .4 }], ...[.3, 1.5, 2.7].map((x, i) => [x, 'n_scrape', { gain: .35, rate: 1.1 + .05 * i }])],
  },
  {
    id: 'out', name: 'หอมออกจากเตา', dur: 5, speed: [[0, 1.35], [2.25, 1.2]], set: 'kitchen',
    act(S, t) {
      if (t < 2.25) {
        const out = E.io(seg(t, .55, 1.75)), h = S.char('girl').at(SX, -.20 * (1 - E.io(seg(t, .9, 1.9))), OV[2], -PI / 2), tr = welly(S, [lerp(OV[0], -1.60, out), lerp(OV[1], .925, E.io(seg(t, 1.2, 1.9))), OV[2]], 1); h.body({ spine: [.26 - .14 * out, 0, 0], chest: [.20 - .10 * out, 0, 0], neck: [-.10, 0, 0], hz: .05 * (1 - out) }).lookAt([-1.75, .9, OV[2]], .85).face('happy');
        mitts(S, h, tr, { side: .152, along: .10 }); const r = E.io(seg(t, .05, .5)); if (r < 1) for (const q of ['L', 'R']) { const to = h.snap(q), k = q === 'L' ? 1 : -1; h.hand(q, { p: [-1.52, .98, OV[2] + k * .20], f: h.dir(-k * .1, -.2, 1), d: h.dir(-k * .8, -.5, 0), pose: 'mitt', anchor: 'grip' }).ease(q, to, 1 - r); }      // 0 = มือรออยู่หน้าเตา, 1 = จับถาด
        ovenFire(S, t); fireGlow(S, t, .5); S.fx.steam(t, tr.world(0, .11, 0), { n: 14, r: .11, rise: .34, size: .032, alpha: .30 }); S.shadowBox([-1.65, 1.05, 1.02], .85); S.light([.35, 1, .55]);
      } else {
        const u = t - 2.25, dn = E.io(seg(u, .1, .85)), h = cook(S, { lean: .04 + .18 * dn * (1 - .55 * seg(u, 1.0, 1.45)), z: .04 + .05 * dn, look: [0, TOP + .10, .5], w: .7, face: faces(u, [[0, 'smile'], [.9, 'happy']]) }), p = [0, lerp(.99, TOP, dn), lerp(.42, .50, dn)], tr = welly(S, p, 1); table(S, t, { hide: ['stove', 'salt', 'pepper'] }); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1; S.hold(h, q, S.prop('mitt_' + q + '2')); h.hand(q, { p: [k * .222, p[1] + .006, p[2] - .02], f: h.dir(-k * .22, -.10, 1), d: h.dir(-k * .80, .55, 0), pose: 'mitt', anchor: 'grip', pole: h.dir(k * .8, -.5, -.3) }); }
        // วางถาดแล้วยกสองมือขึ้นดีใจ
        if (u > 1.0) for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, was = h.snap(q); h.hand(q, { p: h.local(k * .19, 1.31 + .010 * Math.sin(u * 5.5), .20), f: h.dir(k * .06, .98, .12), d: h.dir(-k * .40, 0, .90), pose: 'mitt', anchor: 'grip', pole: h.dir(k * .5, -.85, -.1) }).ease(q, was, E.io(seg(u, 1.0, 1.55))); }
        { const k = E.io(seg(u, .9, 1.35)); h.body({ head: [-.04 * k, 0, .06 * k * Math.sin(u * 3)] }); } S.fx.steam(t, [p[0], p[1] + .12, p[2]], { n: 16, r: .11, rise: .42, size: .036, alpha: .26 }); S.shadowBox([0, .98, .36], .75); S.light([-.45, 1, .62]);
      }
    },
    cams: [
      [0, (S, t) => eyes(S, [lerp(-1.86, -1.62, seg(t, .5, 1.8)), .88, OV[2]], 59)],
      [2.25, (S, t, l) => front(S, [0, TOP + .27, .30], { a: .10, d: 1.36, h: .46, fov: 40, push: .10, l: l / 2.75 })],
    ],
    cues: [[0, 'n_fire', { dur: 2.25, gain: 1.25 }], [.58, 'n_slide'], [3.08, 'n_thud', { gain: .7 }], [3.09, 'n_pan', { gain: .25, rate: .92 }], [.6, 'n_crackle', { dur: 4.4, gain: 1 }]],
  },
  {
    id: 'slice', name: 'หั่น', dur: 6, speed: [[0, 1.35], [CUT, 1.15]], set: 'kitchen',
    act(S, t) { table(S, t, { hide: ['stove'] }); slicing(S, t); S.shadowBox([0, .95, .42], .62); S.light([-.62, 1, .62]); },
    cams: [
      [0, (S, t, l) => front(S, [-.045, BT + .075, .45], { a: -.46, d: .80, h: .34, fov: 36, push: .08, l: l / CUT })],
      [CUT, (S, t, l) => front(S, [lerp(-.078, -.068, l / 2.3), BT + .040, .46], { a: -.52 + .10 * l / 2.3, d: .56, h: .30, fov: 37, push: .10, l: l / 2.3 })],
    ],
    cues: [[.30, 'n_saw', { dur: .76 }], [1.07, 'n_chop1', { gain: .5 }], [1.16, 'n_scrape', { gain: .45, rate: .9 }], [1.85, 'n_saw', { dur: .62, rate: 1.03 }], [2.46, 'n_chop2', { gain: .5 }], [2.71, 'n_fall'], [2.80, 'n_saw', { dur: .60, rate: .97 }], [2.88, 'n_fall', { gain: .3, rate: 1.1 }], [3.38, 'n_chop3', { gain: .5 }], [3.63, 'n_fall', { rate: .95 }], [3.80, 'n_fall', { gain: .3, rate: 1.05 }], [3.9, 'n_crackle', { dur: 2.1, gain: .7 }]],
  },
  {
    id: 'plate', name: 'จัดจาน', dur: 8.5, speed: [[0, 1.45], [4.75, 1.35], [7, 1.2]], set: 'kitchen',
    act(S, t) {
      const h = cook(S, { x: -.05, look: [0, TOP + .02, .47], face: 'down' }), s1 = seg(t, 1.32, 2.0), s2 = seg(t, 2.40, 3.1), vg = seg(t, 3.7, 4.3), ve = E.io(vg), vo = [-.38 * (1 - ve), .06 * (1 - ve) + .10 * Math.sin(PI * ve), .02 * (1 - ve)]; table(S, t, { hide: ['stove', 'salt', 'pepper', 'red'] }); leftover(S);
      plated(S, P, { mash: seg(t, .50, .75), slices: [Math.max(1e-6, s1), Math.max(1e-6, s2)], from: true, veg: vg, vofs: vo, sauce: seg(t, 5.1, 6.6), herb: seg(t, 7.6, 7.85) }); rest(h, 'L', [.205, TOP + .018, .39]);
      if (t < 1.0) { const a = E.io(seg(t, .05, .48)), up = E.in(seg(t, .62, .98)), tip = arc([-.25, TOP + .19, .47], [P[0] + MA[0], TOP + .052, P[2] + MA[1]], .05, a); tip[1] += .14 * up; tip[0] -= .22 * up; const sp = A.aimTool(S.prop('spoon'), tip, [-.68, .62, -.40], .104, 0); S.grab(h, 'R', sp, 'spoon', { pole: h.dir(-.8, -.5, -.3) }); if (t < .56) S.prop('mash', 'mb').at(tip[0], tip[1] + .004, tip[2]).size(.62); }
      else if (t < 4.75) {
        const hold = i => { const o = travel(i, i ? s2 : s1), q = SL[i]; return [P[0] + q.p[0] + o[0] - .052, P[1] + q.p[1] + o[1] + .020, P[2] + q.p[2] + o[2] - .016]; }, va = [P[0] + .098 + vo[0] - .02, TOP + .039 + vo[1], P[2] - .046 + vo[2]]; let tip, op;
        if (t < 2.18) { const g = E.io(seg(t, 1.0, 1.3)), b = E.io(seg(t, 2.02, 2.18)), a = hold(0); tip = U.mix3(U.mix3(U.add(a, [-.10, .14, -.04]), a, g), U.add(a, [-.08, .10, -.02]), b); op = lerp(.040, .022, E.io(seg(t, 1.2, 1.32))) + .016 * b; }
        else if (t < 3.28) { const g = E.io(seg(t, 2.18, 2.42)), b = E.io(seg(t, 3.12, 3.28)), a = hold(1); tip = U.mix3(U.mix3(U.add(hold(0), [-.08, .10, -.02]), a, g), U.add(a, [-.08, .10, -.02]), b); op = .036 - .014 * E.io(seg(t, 2.34, 2.44)) + .014 * b; }
        else { const g = E.io(seg(t, 3.28, 3.66)), b = E.io(seg(t, 4.36, 4.72)); tip = U.mix3(U.mix3(U.add(hold(1), [-.08, .10, -.02]), va, g), U.add(va, [-.16, .14, -.02]), b); op = .034 - .018 * E.io(seg(t, 3.58, 3.68)) + .018 * E.io(seg(t, 4.30, 4.40)); }
        A.tongs(S, h, tip, U.mix3(U.mix3([-.56, .72, -.40], [-.68, .68, -.20], E.io(seg(t, 2.1, 2.5))), [-.60, .78, -.03], E.io(seg(t, 3.25, 3.7))), op, { pole: h.dir(-.8, -.4, -.3) });      // ยิ่งเอื้อมไปทางซ้าย ที่คีบยิ่งตั้ง ข้อมือไม่หัก
      } else if (t < 7.0) {
        const pr = E.io(seg(t, 4.85, 5.1)) * (1 - E.io(seg(t, 6.6, 6.9))), x = lerp(-.035, .045, E.io(seg(t, 5.1, 6.5))), g = S.prop('gravy').at(x - .118, TOP + .098, .535); g.rot(.95 * pr, 1.35, 0, 'YXZ'); const sp = g.world(0, .062, .080); S.grab(h, 'R', g, 'gravy', { pole: h.dir(-.8, -.4, -.3) });
        S.food.stream('gravy', sp, [x + .010, TOP + .010, .528], { r: .0044, color: [.30, .095, .035], k0: seg(t, 6.5, 6.68), k1: seg(t, 5.05, 5.22), dir: [.5, 0, 0], bow: .012 });
      } else { const a = E.io(seg(t, 7.0, 7.55)), rl = E.io(seg(t, 7.95, 8.3)), k = seg(t, 7.6, 7.85), w = [P[0] - .020, P[1] + .112 + .05 * (1 - E.in(k)) + .08 * rl, P[2] - .042 - .06 * rl], p = U.mix3([-.20, TOP + .20, .44], w, a); h.hand('R', { p, f: h.dir(.34, -.74, .56), d: h.dir(.65, -.35, -.60), pose: rl > .2 ? ['dust', 'relax', rl] : 'dust', anchor: 'pinch3', pole: h.dir(-.8, -.3, -.3) }); if (t < 7.6) S.prop('thyme', 'gar2').at(p[0] - .030, p[1] - .010, p[2] + .010).rot(.12, .35, .06).size(.55); }
      S.fx.steam(t, [P[0], P[1] + .08, P[2]], { n: 8, r: .06, rise: .26, size: .026, alpha: .18 * seg(t, 1.8, 2.6) }); S.shadowBox([0, .95, .42], .62); S.light([-.45, 1, .62]);
    },
    cams: [
      [0, (S, t) => eyes(S, [lerp(-.054, .014, E.io(seg(t, 3.0, 4.0))), TOP + .042, .455], 59)],      // เลื่อนตามไปเห็นหน่อไม้ฝรั่งเต็ม ๆ
      [4.75, (S, t, l) => front(S, [-.030, TOP + .080, .465], { a: .14, d: .80, h: .38, fov: 36, push: .10, l: l / 2.25 })],
      [7.0, (S, t, l) => front(S, [0, TOP + .060, .46], { a: -.24, d: .60, h: .34, fov: 36, push: .06, l: l / 1.5 })],
    ],
    cues: [[.50, 'n_splat'], [1.98, 'n_place'], [3.08, 'n_place', { rate: 1.05 }], [4.28, 'n_tick', { gain: .8 }], [4.31, 'n_tick', { gain: .45, rate: 1.12 }], [5.14, 'n_pour', { dur: 1.48, gain: .8 }], [6.92, 'n_place', { gain: .25, rate: .8 }], [7.84, 'n_pick', { gain: .35, rate: 1.2 }]],
  },
];
