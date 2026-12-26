// องก์ 2: ในครัว (40 -> 117 วินาที)
import * as U from '../../js/engine/util.js';
import { label } from '../../js/engine/overlay.js';
import * as A from '../../js/acting.js';
import { K } from '../../js/sets.js';
const { seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU } = U, PI = Math.PI, TOP = K.TOP, BT = TOP + .024;
const cook = (S, o) => A.cookStance(S, o);
const board = S => S.prop('board').at(K.BOARD);
/** ผิวบนของก้อนเนื้อที่วางแนว X */
const over = (c, r = .046, half = .108, base = BT) => (x, z) => Math.abs(z - c[2]) < r && Math.abs(x - c[0]) < half ? c[1] + Math.sqrt(r * r - (z - c[2]) ** 2) : base;
const SALT = { color: [1, 1, 1], size: .0034 }, PEP = { color: [.10, .07, .05], size: .0030, vary: .4 };

/** สีเห็ดสับ ดิบ/ผัดแล้ว (linear) */
const MUSH = [[.74, .56, .36], [.62, .38, .19], [.40, .18, .07], [.80, .66, .46], [.50, .27, .12], [.72, .53, .34], [.76, .62, .42], [.56, .33, .16], [.36, .16, .07], [.70, .50, .31], [.78, .64, .45], [.58, .30, .27], [.46, .24, .10], [.66, .45, .26], [.18, .25, .07]];
const DUX = [[.20, .085, .030], [.15, .060, .022], [.27, .125, .048], [.11, .042, .016], [.24, .105, .038], [.33, .17, .070], [.18, .075, .028], [.30, .14, .055], [.13, .052, .020], [.22, .10, .040], [.06, .10, .025]];
// ------------------------------------------------------------ เนื้อปรุงรสแล้ว
const BC = [0, BT + .0428, .46];
function seasoned(S, t, ts, tp) {
  const F = S.food; F.cook('beef_raw', 'beef_seared', {}, { sides: true }).at(0, BT, .46); const g = over(BC);
  if (t > ts[0]) S.fx.sprinkle(t, ts[0], ts[1], s => [.085 * Math.sin(s * 5.2), 1.0, .455], { n: 230, spreadX: .035, spreadZ: .045, ground: g, ...SALT });
  if (t > tp[0]) S.fx.sprinkle(t + 100, tp[0] + 100, tp[1] + 100, s => [.080 * Math.sin((s - 100) * 4.0), .93, .46], { n: 210, spreadX: .035, spreadZ: .040, ground: g, kind: 'chunk', ...PEP });
}

// ------------------------------------------------------------ เวลลิงตันบนถาด + ทาไข่
export const WASH = { coatC: [1, .70, .24], coatO: .6, coatR: .14, coatMul: 1, coatB: .0003 };
function eggwash(S, t, t0, t1) {
  const h = cook(S, { look: [0, .84, .5], w: .8 }), k = seg(t, t0, t1), W = [0, TOP + .0045, .50]; S.prop('tray').at(0, TOP, .50); S.food.cook('well', 'tex_baked', { ...WASH, coat: k }, { mask: 'tex_mask' }).at(W);
  const a = t * 12.56, th = .95 * Math.sin(a * .5), x = lerp(-.125, .125, k) - .012, tip = [x + .012 * Math.sin(a), W[1] + .048 + .060 * Math.cos(th), .50 + .068 * Math.sin(th)], br = A.aimTool(S.prop('brush'), tip, [-.78, .66, -.26], .104, .3 * Math.sin(a * .5)); S.grab(h, 'R', br, 'brush', { pole: [-.6, -.5, -.5] });
  S.prop('bowl').at(.31, TOP, .36).size(.8); S.prop('eggwash').at(.31, TOP + .013, .36).size(.68, 1, .68); h.hand('L', { p: [.205, .80, .42], f: h.dir(-.5, -.1, 1), d: h.dir(-.5, -1, 0), pose: 'relax', anchor: 'palm' }); h.face(t > t1 - .4 ? 'happy' : 'smile').body({ head: [0, 0, .06 * Math.sin(t * 3.14)] }); if (t > t1 - .1) S.fx.sparkle(t, [0, .85, .5], .20, { n: 9, size: .024, k: seg(t, t1 - .1, t1 + .2) });
}

// ------------------------------------------------------------ จี่เนื้อ: เวลาพลิก และด้านที่สุก
const PC = [.66, K.PAN[1] + .006, .50], TURN = [3.75, 5.0, 6.25];
function searState(t) {
  let a = 0; for (const q of TURN) a -= PI / 2 * E.io(seg(t, q, q + .4));
  const st = [2.0, 4.15, 5.4, 6.65], en = [3.75, 5.0, 6.25, 99], sides = st.map((s, i) => .96 * E.out(seg(Math.min(t, en[i]), s, s + 1.35)));
  const hop = Math.max(...TURN.map(q => Math.sin(PI * seg(t, q, q + .4)))); return { a, sides, ends: .9 * seg(t, 2.2, 7.5), hop };
}
function searing(S, t) {
  const h = S.chars.chef, q = searState(t), dn = E.in(seg(t, 1.55, 2.0)), hv = 1 - dn;
  S.node; const pan = S.prop('pan').at(K.PAN[0], K.PAN[1], K.PAN[2]).rot(0, .55, 0);
  const c = [PC[0] - .02, PC[1] + .0445 + .030 * q.hop + .20 * hv, PC[2] - .06 * hv], b = S.food.cook('beef_raw', 'beef_seared', { sides: q.sides, ends: q.ends }, { sides: true }); A.rollAt(b, c, q.a, { yaw: .12 });
  // เนยละลาย + ไทม์ + กระเทียม
  if (t > 6.9) { const m = seg(t, 7.1, 9.2), y = PC[1] + .004, bu = arc([.52, 1.02, .34], [.735, y, .425], .05, seg(t, 6.75, 7.05)); S.prop('butter').at(bu).rot(0, .7, 0).size(.52 * (1 - .75 * m), .52 * (1 - .95 * m), .52 * (1 - .75 * m)); if (m > 0) S.food.decal('butter', [.70, y - .0025, .455], { w: .19 * m + .02, d: .15 * m + .02, color: [1, .74, .22], rough: .08, opacity: .75, hard: .16, k: 1 }); }
  if (t > 7.0) A.hop(S.prop('garlic', 'g1'), [.5, 1.0, .30], [.745, PC[1] + .001, .565], seg(t, 7.25, 7.55), { rot: [.4, 1, .3], spin: [4, 0, 3], s: .82 });
  if (t > 7.0) for (let i = 0; i < 2; i++) A.hop(S.prop(i ? 'rosemary' : 'thyme', 'h' + i), [.5, 1.0, .30], [.575 + i * .03, PC[1] + .004, .585 + i * .012], seg(t, 7.5 + i * .12, 7.8 + i * .12), { rot: [0, .5 + i * .4, 0], spin: [3, 2, 0], s: .9 });
  S.food.decal('oil', [PC[0], PC[1] + .0006, PC[2]], { w: .235, d: .235, color: [.95, .72, .25], rough: .05, opacity: .30, hard: .10, k: .98, scale: 2 });
  const on = seg(t, 2.0, 2.1);
  if (on) { S.fx.sizzle(t, [c[0], PC[1] + .002, c[2]], .10, .75 + .6 * A.thump(t, 2.0, 1, 2.5), { h: .07 + .07 * A.thump(t, 2, 1, 3) }); S.fx.steam(t, [c[0], c[1] + .03, c[2]], { n: 13, r: .08, rise: .50, size: .050, alpha: .095 * on }); for (const q0 of TURN) if (t > q0 + .4) S.fx.burst(t, q0 + .4, [c[0], PC[1] + .01, c[2]], { kind: 'drop', n: 16, r: .13, size: .0055, life: .5, color: [1, .85, .5], add: .3, g: .25, seed: q0 }); S.fx.puff(t, 2.0, [c[0], PC[1] + .02, c[2]], { r: .24, size: .055, alpha: .22, rise: .2, life: .8 }); }
  if (t > 7.2) S.fx.steam(t + 5, [c[0], c[1] + .04, c[2]], { n: 8, r: .06, rise: .45, size: .045, alpha: .10, color: [1, .95, .8] });
  S.fx.fire(t, [K.BURNER[0], TOP + .013, K.BURNER[2]], .058, 1, { n: 20, size: .012 });
  // มือขวาถือที่คีบ
  const g = Math.max(q.hop, hv > .02 ? 1 : 0), idle = 1 - g, back = [-.88, .52, -.30], tip = [c[0] - .035 - .05 * idle, c[1] + .010 + .070 * idle, c[2] - .02 * idle];
  A.tongs(S, h, tip, back, lerp(.049, .030, idle), { pole: [-.6, -.5, -.5] }); return c;
}

export const kitchen = [
  // 8) กลับถึงครัว
  {
    id: 'enter', clock: 15.0, name: 'กลับถึงครัว', dur: 3, set: 'kitchen', in: { type: 'iris', dur: .55, x: .5, y: .45 },
    act(S, t) {
      const h = S.char('chef').show('hat', false).show('apron', false);
      if (t < 1.5) { S.node('door_main').rotation.y += 1.75 * E.out(seg(t, .0, .45)); const d = .86 * t; A.stroll(h, -2.72 + d, .98 + .10 * t, PI / 2 - .12, d, .82).face('joy'); S.fillBasket(A.basketSide(S, h, t), 14); A.during(h, 'R', t, .42, 9, () => A.wave(h, 'R', t, 1), .28); S.shadowBox([-1.9, .8, 1], 1.5); return; }
      const dn = E.in(seg(t, 1.5, 1.9)), u = t - 1.9, y = lerp(1.10, TOP, dn); h.at(-.16, .04 * (1 - dn), .0, 0).body({ squash: .03 * A.thump(t, 1.9, 1, 9), spine: [.10, 0, 0] }).face(t < 1.9 ? 'happy' : 'joy').lookAt([-.05, .9, .6], .35);
      const b = S.prop('basket').at(-.16, y, .52).rot(0, .06, 0); S.fillBasket(b, 14); A.land(b, u, .22); const L = E.io(seg(t, 2.2, 2.55));
      for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; if (L < 1) h.hand(s, { p: b.world(k * .205, .15 + .06 * L, -.01 - .05 * L), f: h.dir(-k * .15, -.1, 1), d: h.dir(-k, 0, 0), pose: L > .3 ? 'open' : 'hold', anchor: 'palm' }); else A.pump(h, s, .3 + .35 * Math.abs(Math.sin(t * 6.28))); }
      S.fx.puff(t, 1.9, [-.16, TOP + .01, .52], { r: .30, size: .05, alpha: .35 }); S.shake = A.thump(t, 1.9, .8);
    },
    cams: [
      [0, (S, t) => S.camera([-.30 + .04 * t, 1.10, 1.66], [-2.0 + .3 * t, .98, 1.02], 44, { aperture: .012 })],
      [1.5, (S, t, l) => S.camera([.34 - .06 * l, 1.50, 1.86], [-.13, 1.02, .22], 42, { aperture: .014 })],
    ],
    cues: [[.02, 'door'], [.35, 'step', { gain: .5 }], [.8, 'step', { gain: .5, rate: 1.06 }], [1.25, 'step', { gain: .5 }], [1.9, 'thud'], [2.0, 'sparkle', { gain: .5 }]],
  },
  // 9) ใส่หมวก-ผ้ากันเปื้อน
  {
    id: 'apron', clock: 15.03, name: 'สวมผ้ากันเปื้อน', dur: 3, set: 'kitchen',
    act(S, t) {
      const T0 = 1.0, on = t >= T0, sq = .06 * pulse(t, .45, .78, .15), j = .26 * 4 * seg(t, .72, 1.28) * (1 - seg(t, .72, 1.28)), h = S.char('chef').at(0, j, .05, TAU * E.io(seg(t, .72, 1.28))).show('hat', on).show('apron', on);
      h.body({ squash: sq + .05 * A.thump(t, 1.28, 1, 10) * (t > 1.28 ? 1 : 0) }).face(t < .72 ? 'happy' : 'joy'); S.fillBasket(S.prop('basket').at(-.62, TOP, .52).rot(0, .35, 0), 14);
      // เท้าโต๊ะ -> กระโดดหมุนกางแขน -> เท้าเอว -> ชูนิ้วโป้ง (ทุกท่าต่อกันนุ่ม)
      const turn = (s, k, fn) => { const was = h.snap(s); fn(); h.ease(s, was, k); };
      for (const s of ['L', 'R']) {
        const k = s === 'L' ? 1 : -1, fly = () => h.hand(s, { p: h.local(k * .36, 1.02, .05), f: h.dir(k, .6, 0), d: h.dir(0, 0, 1), pose: 'open' }); if (t < 1.28) { A.pump(h, s, .1); if (t >= .70) turn(s, E.io(seg(t, .70, .90)), fly); }
        else { fly(); turn(s, E.io(seg(t, 1.28, 1.46)), () => h.hand(s, { p: h.local(k * .205, .60, .10), f: h.dir(-k * .55, -.55, .35), d: h.dir(-k, 0, -.2), pose: 'fist', pole: h.dir(k, .1, -.35) })); }
      }
      if (t >= 1.28 && t < 2.0) h.face('happy').body({ head: [0, 0, .06 * E.io(seg(t, 1.28, 1.42))] });
      else if (t >= 2.0) { const k = E.back(seg(t, 1.98, 2.25)); turn('R', E.io(seg(t, 1.98, 2.16)), () => h.hand('R', { p: h.local(lerp(-.20, -.21, k), lerp(.7, 1.0, k), lerp(.12, .32, k)), f: h.dir(.75, .15, .35), d: h.dir(.2, 0, -1), pose: 'thumbup' })); h.face(t < 2.3 ? 'happy' : { ...U.FACE_WINK }).body({ head: [0, 0, -.09 * k], hips: [0, 0, .04 * k] }); }
      S.fx.puff(t, T0 - .02, h.local(0, .85, 0), { n: 22, r: .42, size: .13, alpha: .85, rise: .06, life: .7 }); S.fx.burst(t, T0, h.local(0, .95, .1), { n: 20, r: .62, size: .05, life: .8 }); S.fx.burst(t, 2.12, h.local(-.21, 1.10, .36), { n: 9, r: .16, size: .03 });
    },
    cams: [[0, (S, t) => S.camera([.12 - .03 * t, 1.02, 2.18 - .08 * t], [0, 1.13 + .04 * pulse(t, .72, 1.28, .2), .05], 41, { aperture: .014, hand: .2 })]],
    cues: [[.72, 'boing'], [.98, 'puff'], [1.0, 'chime'], [1.28, 'thud', { gain: .5 }], [2.05, 'pop', { rate: 1.3 }], [2.12, 'sparkle']],
  },
  // 10) เรียงวัตถุดิบ
  {
    id: 'lay', clock: 15.1, name: 'เตรียมวัตถุดิบ', dur: 4, set: 'kitchen',
    act(S, t) {
      cook(S, { lean: .02, z: -.05 }); const L = [
        [0, 'beef_whole', 0, BT, .60, .10, 1, 'b0'], ...[[-.235, .83], [-.180, .85], [-.215, .895], [-.150, .90], [-.165, .80]].map(([x, z], i) => [.25, 'mushroom', x, TOP, z, i, 1.05 + .1 * hash(i)]), [.5, 'garlic', .165, TOP, .89, 0, 1], [.75, 'shallot', .225, TOP, .86, 1, 1.05], [.75, 'shallot', .195, TOP, .815, 2, 1.05],
        [1.0, 'thyme', -.268, TOP + .003, .715, PI / 2 - .1, 1.05], [1.0, 'rosemary', -.268, TOP + .003, .560, PI / 2 + .1, 1.0], [1.25, 'mustard_jar', .262, TOP, .385, -.2, 1.15], [1.5, 'pastry_roll', .055, TOP, .365, .04, 1], [1.75, 'egg', -.175, TOP, .350, 0, 1.05], [1.75, 'egg', -.225, TOP, .365, 1, 1.05], [1.75, 'egg', -.185, TOP, .405, 2, 1.05],
        [2.0, 'butter', .01, TOP, .87, .1, 1.05], [2.5, 'salt', .275, TOP, .745, 0, 1],
      ]; board(S).at(0, TOP, .60);
      const src = [-.62, 1.10, .50]; let sh = 0;
      L.forEach(([q, n, x, y, z, ry, s, k], i) => { const u = t - q - .05; if (u < 0) return; const e = seg(u, 0, .28), p = S.prop(n, k ?? 'l' + i); A.hop(p, src, [x, y, z], e, { h: .16, spin: [5, 3, 2], rot: [0, ry, 0], s }); if (e >= 1) A.land(p, u - .28, .24, s); if (u > .28) sh = Math.max(sh, A.thump(u, .28, .25, 14)); if (u > .28 && u < 1) S.fx.puff(t, q + .33, [x, y + .004, z], { n: 7, r: .07, size: .016, life: .45, alpha: .35, seed: i }); });
      for (let i = 0; i < 6; i++) { const u = t - 2.25 - i * .035 - .05; if (u < 0) continue; const e = seg(u, 0, .28), p = S.prop('ham_slice', 'hs' + i); A.hop(p, src, [.262 - i * .010, TOP + .003 + i * .0035, .545 + i * .024], e, { h: .16, spin: [4, 2, 1], rot: [0, .30 + i * .09, 0], s: .92 }); }
      S.shake = sh; S.shadowBox([0, .8, .6], .75);
      if (t > 2.9) S.fx.sparkle(t, [0, TOP + .06, .62], .34, { n: 16, size: .022, k: pulse(t, 2.9, 4, .15), flat: true });
    },
    cams: [[0, (S, t) => S.camera([.02, 2.36 - .05 * t, .42], [.02, TOP, .632], 43, { aperture: 0, hand: .1, roll: lerp(.04, -.02, t / 4) })]],
    cues: [...[0, .25, .5, .75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5].map((x, i) => [x + .33, 'plop', { rate: .9 + i * .06 }]), [3.0, 'sparkle']],
  },
  // 11) ปรุงรส
  {
    id: 'season', clock: 15.2, name: 'ปรุงรสเนื้อ', dur: 6, set: 'kitchen',
    act(S, t) {
      const mid = t >= 2 && t < 4, h = cook(S, mid ? { look: BC, w: .42, z: -.03, lean: .02 } : { look: BC, w: .75 }); board(S); seasoned(S, t, [.15, 1.95], [2.2, 3.9]); S.prop('salt').at(.29, TOP, .60); 
      if (t < 2) { const x = .070 * Math.sin(t * 5.2); h.hand('R', { p: [x, .975 + .010 * Math.sin(t * 38), .485], f: h.dir(.72, -.62, .32), d: h.dir(.45, -.55, -.7), pose: 'pinch', anchor: 'tip', pole: h.dir(-1, .30, .25) }); h.hand('L', { p: [.175, .80, .435], f: h.dir(-.45, -.25, 1), d: h.dir(-.3, -1, 0), pose: 'relax', anchor: 'palm' }); h.face('smile'); S.prop('pepper_mill').at(.29, TOP, .34); }
      else if (t < 4) {
        const w = Math.sin(t * 12.56), m = S.prop('pepper_mill').at(.080 * Math.sin(t * 4.0) + .012, .895, .452).rot(.12, 0, -.28); S.grab(h, 'R', m, 'mill', { ofs: [0, .062, 0] });
        h.hand('L', { p: m.world(0, .170, 0), f: h.dir(-.75 + .35 * w, -.25, .55 + .45 * w), d: m.dir(0, -1, 0), pose: 'claw', anchor: 'palm', pole: h.dir(.9, .1, -.4) }); h.face('tongue').body({ head: [0, 0, .07 * w], spine: [.06, 0, .02 * w] });
      } else { const u = t - 4, k = Math.abs(Math.sin(u * 6.28)), q = S.items.beef_raw; S.prop('pepper_mill').at(.29, TOP, .34); A.handsOn(h, [BC[0], BC[1], BC[2]], { r: .046, dx: .082 + .012 * Math.sin(u * 6.28), dz: .022 * Math.sin(u * 12.56), lift: .055 * (1 - k) ** 1.5, pose: 'press', f: .3 }); q.size(1, 1 - .035 * k ** 6, 1); h.face('happy'); }
      S.shadowBox([0, .85, .4], .85);
    },
    cams: [
      [0, (S, t) => S.fpv(S.chars.chef, [0, .76, .53], 56, { aperture: .010 })],
      [2, (S, t, l) => S.camera([.34 - .05 * l, 1.24, 1.62], [0, 1.01, .24], 43, { aperture: .014, focus: 1.22 })],
      [4, (S, t) => S.fpv(S.chars.chef, [0, .76, .52], 52, { aperture: .010 })],
    ],
    cues: [[.15, 'salt', { dur: 1.7 }], ...[2.2, 2.7, 3.2, 3.7].map(x => [x, 'grind']), ...[4.25, 4.75, 5.25, 5.75].map((x, i) => [x, 'pat', { rate: 1 + .05 * (i % 2) }])],
  },
  // 12) จี่เนื้อ
  {
    id: 'sear', clock: 15.35, name: 'จี่เนื้อให้หอม', dur: 10, set: 'kitchen',
    act(S, t) {
      const fp = (t >= 1.5 && t < 3.5) || (t >= 6 && t < 8), h = cook(S, { x: fp ? .60 : .40, look: [.62, .85, .5], w: .8 });
      if (t < 1.5) {
        // จุดไฟ เทน้ำมัน
        S.prop('pan').at(...K.PAN).rot(0, .55, 0); const k = E.back(seg(t, .12, .30)); S.fx.fire(t, [K.BURNER[0], TOP + .013, K.BURNER[2]], .058, k, { n: 20, size: .012 + .010 * A.thump(t, .15, 1, 7) });
        const til = E.io(seg(t, .30, .60)), o = S.prop('oil_open').at(.60, 1.02, .47).rot(0, 0, 0); A.aimTool(o, [.655, .965, .50], [-.72, lerp(.9, .28, til), -.15], .20); o.o.rotateX(PI / 2); const m = o.world(0, .195, 0);
        S.grab(h, 'R', o, 'salt', { ofs: [0, .055, 0], pose: 'hold' }); const s0 = seg(t, .58, .72), s1 = seg(t, 1.42, 1.6); S.food.stream('oilp', m, [.665, PC[1] + .001, .505], { r: .0040, color: [1, .72, .16], k0: s1, k1: s0, dir: [.5, 0, .2], bow: .03, rough: .06, opacity: .85 });
        S.food.decal('oil', [PC[0], PC[1] + .0006, PC[2]], { w: .235 * smooth(seg(t, .7, 1.6)) + .03, d: .235 * smooth(seg(t, .7, 1.6)) + .03, color: [.95, .72, .25], rough: .05, opacity: .42 * seg(t, .68, .8), hard: .10, k: .98, scale: 2 }); h.face('focus');
      } else {
        searing(S, t); h.face(t < 3.5 ? 'focus' : 'happy');
        if (t > 5.8 && t < 8) A.restHand(h, 'L', [.98, .77, .36], { pose: 'relax' });
        if (t >= 8) { const s = pulse(t, 8.25, 9.5, .25), sw = Math.sin(t * 3.4); h.at(.40, 0, .12).body({ spine: [.16, 0, 0], chest: [.10, 0, 0], neck: [-.08, 0, 0], head: [-.12 * s, .22, .05 * sw], squash: -.012 * s }).face(t < 8.35 ? 'smile' : 'bliss'); h.p.look = null; const k = Math.sin(t * 7); h.hand('L', { p: h.local(.20, .90 + .02 * k, .34), f: h.dir(-.75, .25 + .3 * k, -.15), d: h.dir(-.25, .3, -1), pose: 'open', anchor: 'palm' }); S.fx.sparkle(t, h.local(0, 1.15, .22), .36, { n: 9, size: .03, k: seg(t, 8.5, 8.8) }); for (let i = 0; i < 7; i++) { const w = (t * .55 + i / 7) % 1; S.fx.sprite('soft', [lerp(.64, .46, w) + .05 * Math.sin(w * 7 + i), lerp(.90, 1.10, w), lerp(.50, .36, w)], .035 + .05 * w, [1, .97, .9], .22 * Math.sin(w * PI) * seg(t, 8, 8.3), i, .1, i); } }
      }
      S.shadowBox([.5, .85, .4], .95); S.lamp.position.set(.66, .80, .60); S.lamp.color.set(0x6fa0ff); S.lamp.intensity = .04; S.lamp.distance = .8;
    },
    cams: [
      [0, (S, t) => S.camera([1.12 - .05 * t, .93, 1.10], [.645, .83, .49], 40, { aperture: .012 })],
      [1.5, (S, t) => S.fpv(S.chars.chef, [.645, .775, .53], 56, { aperture: .010 })],
      [3.5, (S, t, l) => S.camera([.98 - .05 * l, .90, 1.12], [.55, .98, .32], 47, { aperture: .014, focus: .72 })],
      [6, (S, t) => S.fpv(S.chars.chef, [.650, .775, .52], 50, { aperture: .010 })],
      [8, (S, t, l) => S.camera([.70 - .03 * l, 1.06, 1.42 - .05 * l], [.47, 1.03, .20], 44, { aperture: .016, focus: 1.18 })],
    ],
    cues: [[.12, 'stove'], [.6, 'pour', { dur: .9, gain: .6 }], [2.0, 'sizzle_hit'], [2.0, 'sizzle', { dur: 8, gain: .7 }], ...TURN.map(x => [x + .4, 'sizzle_hit', { gain: .7, rate: 1.1 }]), ...TURN.map(x => [x, 'clack', { gain: .5 }]), [7.05, 'plop'], [7.55, 'plop', { rate: 1.2 }], [7.8, 'plop', { rate: 1.35 }], [8.3, 'sniff'], [8.9, 'sparkle', { gain: .7 }]],
  },
  // 13) ทามัสตาร์ด
  {
    id: 'mustard', clock: 15.5, name: 'ทามัสตาร์ด', dur: 5, set: 'kitchen',
    act(S, t) {
      const h = cook(S, { look: BC, w: .8 }); board(S); const k = E.lin(seg(t, .55, 4.1)), b = S.food.cook('beef_raw', 'beef_seared', { sides: [.96, .96, .96, .96], ends: .9, coat: k }, { sides: true }).at(0, BT, .46);
      const r = S.prop('ramekin').at(.245, TOP, .37); S.food.decal('must', r.world(0, .024, 0), { w: .066, d: .066, color: [.78, .50, .06], rough: .3, opacity: 1, hard: .05, k: 1 });
      const br = S.prop('brush'), a = t * 12.56, x = lerp(-.100, .100, k) - .010, th = .85 * Math.sin(a * .5), R = .050; let tip = [x + .010 * Math.sin(a), BC[1] + R * Math.cos(th), .46 + R * Math.sin(th)];
      const dip = 1 - seg(t, .30, .55); if (dip > 0) tip = arc(tip, [.245, TOP + .030, .37], .05, E.io(dip)); A.aimTool(br, tip, [-.82, .60, -.22], .104, .3 * Math.sin(a * .5)); S.grab(h, 'R', br, 'brush', { pole: [-.6, -.5, -.5] }); h.hand('L', { p: [.160, .815, .405], f: h.dir(-.55, -.15, 1), d: h.dir(-.4, -1, 0), pose: 'relax', anchor: 'palm' });
      h.face(t < 3 ? 'smile' : 'tongue').body({ head: [0, 0, .06 * Math.sin(t * 3.14)] }); S.fx.steam(t, [0, .85, .46], { n: 7, r: .07, rise: .3, size: .04, alpha: .08 }); S.shadowBox([0, .85, .4], .85);
    },
    cams: [
      [0, (S, t) => S.fpv(S.chars.chef, [.02, .76, .52], 52, { aperture: .010 })],
      [3, (S, t, l) => S.camera([.46 - .06 * l, 1.06, 1.36], [.02, .97, .24], 43, { aperture: .014, focus: 1.02 })],
    ],
    cues: [[.15, 'plop', { gain: .6 }], ...[.6, 1.1, 1.6, 2.1, 2.6, 3.1, 3.6, 4.1].map((x, i) => [x, 'brush', { rate: 1 + .06 * (i % 2) }])],
  },
  // 14) เห็ดสับผัด (ดุกแซล)
  {
    id: 'duxelles', clock: 15.7, name: 'สับเห็ด ผัดให้แห้ง', dur: 11, set: 'kitchen',
    act(S, t) {
      if (t < 3) {
        const h = cook(S, { look: [0, .78, .5], w: .8 }); board(S); const kx = lerp(-.150, .165, seg(t, .15, 2.9)), [up, hit] = A.chop(t, .125), Z = .465;
        [-.115, -.052, .012, .076, .138].forEach((x, i) => { const r = .031 * 1.12; if (kx < x - r) { S.prop('mushroom', 'm' + i).at(x, BT + .001, Z).rot(0, i * 1.3, 0).size(1.12); return; }
          for (let j = 0; j < 6; j++) { const sx = x - r + (j + .5) / 6 * 2 * r, cut = kx > sx, ln = cut ? smooth(seg(kx, sx, sx + .035)) : 0, p = S.prop('mushroom_slice', `ms${i}_${j}`), q = Math.sin((j + .5) / 6 * PI) ** .5; p.at(sx - .004 * ln - .006 * ln * (5 - j) * .2, BT + .001 + .004 * ln, Z + (hash(i * 7 + j) - .5) * .014 * ln).rot(-ln * (.75 + .35 * hash(i, j)), PI / 2, 0).size(1.12 * (.62 + .38 * q), 1.12 * (.72 + .28 * q), 1.15); } });
        if (kx < -.13) for (let i = 0; i < 1; i++); const kn = A.aimTool(S.prop('knife'), [kx, BT + .026 + .040 * up, Z + .085], [-.16, .10 + .26 * up, -1], .215); S.grab(h, 'R', kn, 'knife', { pole: [-.7, -.4, -.4] });
        h.hand('L', { p: [Math.max(kx + .062, -.02), BT + .052, Z - .012], f: h.dir(-.62, -.42, .75), d: h.dir(-.55, -.65, -.15), pose: 'claw', anchor: 'palm', pole: [.8, -.4, -.4] }); h.face('focus'); S.shake = .10 * hit;
      } else if (t < 5) {
        const u = t - 3, h = cook(S, { look: [0, .78, .5], w: .7 }); board(S); const [up, hit] = A.chop(t, .125), kx = .050 * Math.sin(u * 3.14 * 1.5), sz = lerp(.0135, .0078, seg(u, 0, 1.8)); S.food.pile([0, BT, .465], { n: Math.floor(lerp(420, 820, seg(u, 0, 1.8))), r: .074, h: .036, size: sz, colors: MUSH, hit, sx: 1.35 });
        for (let i = 0; i < 16; i++) { const q = u * 4 + hash(i) * 2, w = q % 1, c = Math.floor(q) + i * 9; S.fx.bit('chunk', [kx + (hash(c, 1) - .5) * .09, BT + .036 + .05 * 4 * w * (1 - w) * hash(c, 2), .465 + (hash(c, 3) - .5) * .12], sz * .8, MUSH[c % MUSH.length], [q * 5, i, q * 3]); }
        const kn = A.aimTool(S.prop('knife'), [kx + .012, BT + .024 + .004 * up, .575], [-.10, .06 + .24 * up, -1], .215); S.grab(h, 'R', kn, 'knife', { pole: [-.7, -.4, -.4] }); h.hand('L', { p: [.172, BT + .022, .40], f: h.dir(-.55, -.1, 1), d: h.dir(-.2, -1, 0), pose: 'relax', anchor: 'palm' }); h.face('tongue').body({ head: [0, 0, .05 * Math.sin(t * 6.28)] }); S.shake = .08 * hit;
      } else {
        const fp = t < 8, h = cook(S, { x: fp ? .60 : .42, look: [.66, .85, .5], w: .7 }), ck = .85 * smooth(seg(t, 5.3, 9.5)), pan = S.prop('pan').at(...K.PAN).rot(0, .55, 0); S.fx.fire(t, [K.BURNER[0], TOP + .013, K.BURNER[2]], .058, 1, { n: 20, size: .012 });
        if (fp) {
          const a = t * 5.2, w = [.050 * Math.cos(a), .046 * Math.sin(a)], tp = pan.world(0, .010, 0); const sp = A.aimTool(S.prop('spatula'), [tp.x + w[0], tp.y + .010, tp.z + w[1]], [-.80, .62, -.30], .180, .3 * Math.sin(a)); S.grab(h, 'R', sp, 'spatulaF', { pole: [-.6, -.5, -.5] });
          const lx = [w[0] * Math.cos(-.55) + w[1] * Math.sin(-.55), -w[0] * Math.sin(-.55) + w[1] * Math.cos(-.55)]; S.food.panStir(t, pan, { cook: ck, raw: MUSH, done: DUX, tool: w, stir: 1 }); A.restHand(h, 'L', [.985, .77, .36]); h.face('smile'); S.fx.steam(t, [.66, .83, .5], { n: 13, r: .08, rise: .5, size: .055, alpha: .12 }); S.fx.sizzle(t, [.66, PC[1], .5], .10, .5);
        } else {
          let ts = 0, mv = 0; for (const q of [8.5, 9.25, 10.0]) { const u = t - q; if (u > -.12 && u < .55) { ts = seg(u, 0, .46); mv = Math.sin(PI * seg(u, -.12, .14)) - .5 * Math.sin(PI * seg(u, .40, .55)); } }
          pan.at(K.PAN[0] - .02, K.PAN[1] + .085 + .045 * mv, K.PAN[2] - .01 + .02 * mv).rot(.22 * mv, .55, 0); S.grab(h, 'R', pan, 'pan'); h.hand('L', { p: h.local(.205, .60, .10), f: h.dir(-.55, -.55, .35), d: h.dir(-1, 0, -.2), pose: 'fist', pole: h.dir(1, .1, -.35) });
          S.food.panStir(8 + (t - 8) * .3, pan, { cook: ck, raw: MUSH, done: DUX, stir: 1, toss: ts, tossH: .30, tossDir: [-.01, 0, -.03] }); h.face(ts > 0 && ts < 1 ? 'wow' : 'joy').body({ hy: -.012 * mv }); h.lookAt([.64, .95 + .28 * Math.sin(PI * ts), .5], .75); S.fx.steam(t, [.64, .92, .5], { n: 10, r: .08, rise: .45, size: .055, alpha: .10 });
        }
        S.lamp.position.set(.66, .80, .60); S.lamp.color.set(0x6fa0ff); S.lamp.intensity = .04; S.lamp.distance = .8;
      }
      S.shadowBox(t < 5 ? [0, .85, .4] : [.5, .9, .4], .9);
    },
    cams: [
      [0, (S, t) => S.fpv(S.chars.chef, [.0, .765, .52], 54, { aperture: .010 })],
      [3, (S, t, l) => S.camera([-.46 + .05 * l, 1.0, 1.16], [.0, .90, .36], 41, { aperture: .014, focus: .84 })],
      [5, (S, t) => S.fpv(S.chars.chef, [.655, .775, .52], 52, { aperture: .010 })],
      [8, (S, t, l) => S.camera([.92 - .04 * l, 1.22, 1.66], [.52, 1.10, .28], 45, { aperture: .014, focus: 1.30 })],
    ],
    cues: [...Array.from({ length: 22 }, (_, i) => [.18 + i * .125, 'chop', { rate: .96 + .08 * hash(i), gain: .75 }]), ...Array.from({ length: 16 }, (_, i) => [3.02 + i * .125, 'chop', { rate: 1.1 + .08 * hash(i), gain: .65 }]), [5.0, 'sizzle_hit', { gain: .8 }], [5.0, 'sizzle', { dur: 6, gain: .6 }], [5.6, 'scrape'], [6.6, 'scrape'], [7.5, 'scrape'], ...[8.5, 9.25, 10].flatMap((x, i) => [[x - .02, 'whoosh', { gain: .6, rate: 1 + i * .1 }], [x + .47, 'sizzle_hit', { gain: .55, rate: 1.2 }]])],
  },
  // 15) ม้วนแฮม
  {
    id: 'wrap', clock: 16.1, name: 'ม้วนกับพาร์มาแฮม', dur: 12, set: 'kitchen',
    act(S, t) {
      const F = S.food, R0 = { x0: 0, y0: TOP + .0005, z0: .30, R: .0545, T: .0062 }, s = kf(t, [[6.0, .045], [6.7, .045], [8.55, .385]]), roll = { ...R0, s: t >= 5.5 ? s : -1 }, CY = R0.y0 + R0.T + R0.R;
      const h = cook(S, { look: [0, .8, .5], w: .8 });
      if (t < 9) {
        F.film({ w: .46, d: .46, k: E.out(seg(t, .05, .45)) }, roll);
        const items = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) { const i = r * 2 + c; items.push({ x: (c - .5) * .112 + (r % 2 - .5) * .012, d: .035 + r * .052, h: .0006 + .0007 * (r % 3) + .0004 * c, ry: (((i * 7) % 5) - 2) * .03, drop: seg(t, .5 + r * .25, .66 + r * .25) }); } F.slices('ham_slice', items, roll);
        if (t < 1) { const k = E.out(seg(t, .05, .45)), o = E.in(seg(t, .5, .95)); S.prop('film_box').at(-.9 * o, TOP, lerp(.27, .73, k)).rot(0, .02, 0); }
        if (t < 2.5) {
          const v = clamp((t - .5) / .25, -1, 6), r = clamp(Math.floor(v), 0, 5), f = v < 0 ? v + 1 : v >= 6 ? 1 : v - r, on = v >= 0 && v < 6, dn = on ? (f < .64 ? 1 - (f / .64) ** 2 : E.io((f - .64) / .36)) : 1, z = .30 + .035 + (r + (on && f > .64 ? E.io((f - .64) / .36) : 0)) * .052, out = E.io(seg(t, 2.05, 2.4));
          for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [m * (.062 + .12 * out), TOP + .022 + .20 * dn * (v < 0 ? .7 : 1) * (1 - out) + .06 * out, z - .012 - .06 * out], f: h.dir(-m * .28, -.35, 1), d: h.dir(0, -1, -.35), pose: on && f > .64 ? 'relax' : 'pinch', anchor: 'tip' }); }
        }
        if (t > 2.5) {
          const k = lerp(.10, 1, smooth(seg(t, 2.85, 4.75))); F.spread({ w: .235, d: .300, k }, { ...roll, pad: .030 });
          if (t < 5) { const a = t * 6.28, w = lerp(.02, .095, k), bye = E.in(seg(t, 4.70, 4.96)), zc = .30 + .030 + .150 + lerp(.0, .115, k) * Math.sin(a * .5) - .10 * bye, tip = [w * Math.sin(a) - .46 * bye, TOP + .0145 + .12 * bye, zc], sp = A.aimTool(S.prop('spatula'), tip, [-.62, .62, -.48], .185, -.25 * Math.cos(a)); S.grab(h, 'R', sp, 'spatulaF', { pole: [-.6, -.5, -.5] }); A.restHand(h, 'L', [.265 + .16 * bye, .765 + .04 * bye, .36 - .10 * bye]); h.face('smile'); }
        }
        if (t >= 5) {
          const inn = 1 - E.out(seg(t, 4.97, 5.22)), dn = E.in(seg(t, 5.10, 5.5)), c = [0, CY + .20 * (1 - dn) + .05 * inn, R0.z0 + s - .27 * inn], b = F.cook('beef_raw', 'beef_seared', { sides: [.96, .96, .96, .96], ends: .9, coat: 1 }, { sides: true }); A.rollAt(b, c, (s - .045) / R0.R, {}); if (t > 5.5 && t < 6) b.size(1, 1 - .05 * A.thump(t, 5.5, 1, 9), 1);
          if (t < 6.0) { const rl = E.io(seg(t, 5.55, 5.9)); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1; h.hand(q, { p: [k * (.128 + .06 * rl), c[1] + .012 + .05 * rl, c[2] - .012], f: h.dir(-k * .25, -.20, 1), d: h.dir(-k, -.25, 0), pose: rl > .5 ? 'open' : 'cup', anchor: 'palm' }); } h.face('happy'); }
          else { const g = kf(t, [[6.0, 0], [6.35, 1]]), st = Math.sin(t * 9) * .008; for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, a = 1.05 - .25 * g; h.hand(q, { p: [k * .070, lerp(TOP + .03, CY + R0.R * Math.sin(a) + .016, g), c[2] - lerp(.10, (R0.R + .010) * Math.cos(a), g) + st], f: h.dir(-k * .10, .05, 1), d: h.dir(0, -.80, .55), pose: 'press', anchor: 'palm' }); } h.face(t < 7.8 ? 'focus' : 'tongue'); }
        }
        if (t > 8.6) S.fx.burst(t, 8.62, [0, CY + .04, R0.z0 + .385], { n: 14, r: .24, size: .03 });
      } else {
        // บิดปลายฟิล์ม แล้วชูโชว์
        const u = t - 9, up = E.back(seg(t, 10.75, 11.15)), sp = E.io(seg(t, 9.15, 10.6)) * TAU * 3, y = lerp(.90, 1.50, up) + .012 * Math.sin(t * 12.56) * up, z = lerp(.42, .16, up), g = S.prop('filmlog').at(0, y, z), tw = Math.sin(u * 12.56);
        const C = .0535; g.at(0, y - Math.cos(sp) * C, z - Math.sin(sp) * C).rot(sp, 0, 0); S.food.stream; h.at(0, .035 * up, .02).body({ spine: [.02, 0, .03 * tw * (1 - up)], head: [-.10 * up, 0, .05 * tw], hy: .012 * Math.abs(Math.sin(t * 6.28)) * up });
        for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, w = (u * 3 + (k > 0 ? .5 : 0)) % 1, a = (w - .5) * 1.6 * (1 - up); h.hand(q, { p: [k * .158, y + .012 + .012 * Math.sin(a), z - .004], f: up > .5 ? h.dir(-k * .5, .75, .35) : h.dir(-k * .55, .15 + .6 * Math.sin(a), .75), d: up > .5 ? h.dir(-k * .6, .3, .3) : h.dir(-k * .3, -.8, .45), pose: up > .5 ? 'cup' : 'fist' }); }
        h.face(t < 9.9 ? 'tongue' : t < 10.7 ? { ...U.FACE_PUFF } : 'joy'); h.p.look = null; if (t < 10.7) h.lookAt([0, .9, .5], .6); if (t > 11.05) S.fx.burst(t, 11.08, [0, 1.5, .2], { n: 20, r: .5, size: .045 });
      }
      S.shadowBox([0, .85, .45], .85);
    },
    cams: [
      [0, (S, t) => S.fpv(S.chars.chef, [0, .745, .475], 46, { aperture: .006, up: .52, back: -.16, roll: lerp(-.04, .03, t / 2.5) })],
      [2.5, (S, t) => S.fpv(S.chars.chef, [.0, .755, .53], 56, { aperture: .009 })],
      [6, (S, t, l) => S.camera([-.62 + .08 * l, 1.10 - .02 * l, 1.18], [.0, .86, .46], 44, { aperture: .012, focus: .92 })],
      [9, (S, t, l) => S.camera([.08, lerp(1.05, .98, seg(l, 1.7, 2.2)), lerp(1.55, 1.95, E.io(seg(l, 1.6, 2.2)))], [0, lerp(1.06, 1.18, E.io(seg(l, 1.6, 2.2))), .12], 44, { aperture: .014 })],
    ],
    cues: [[.05, 'zip'], ...[0, 1, 2, 3, 4, 5].map(i => [.66 + i * .25, 'slap', { rate: 1 + i * .05 }]), [2.6, 'plop', { rate: .8 }], [3.0, 'scrape'], [3.7, 'scrape', { rate: 1.1 }], [4.4, 'scrape'], [5.5, 'thud', { gain: .6 }], [6.7, 'roll', { dur: 1.9 }], [8.62, 'sparkle', { gain: .7 }], [9.2, 'crinkle'], [9.7, 'crinkle', { rate: 1.1 }], [10.2, 'crinkle', { rate: 1.2 }], [11.05, 'chime']],
  },
  // 16) แช่เย็น
  {
    id: 'chill', clock: 16.4, name: 'แช่เย็นให้เซ็ตตัว', dur: 4, set: 'kitchen',
    act(S, t) {
      if (t < 2.5) {
        const op = E.out(seg(t, .10, .5)) - E.in(seg(t, 2.05, 2.42)), h = cook(S, { x: K.FRIDGE[0], z: -.42, ry: PI, lean: .16 }); S.node('fridge_door').rotation.y -= 1.95 * op;
        const k = E.io(seg(t, .55, 1.15)), g = S.prop('filmlog').at(K.FRIDGE[0] + .01, lerp(1.0, K.SHELF + .004, k), lerp(-.72, -1.13, k)).rot(0, 0, 0), rl = E.io(seg(t, 1.2, 1.5));
        for (const q of ['L', 'R']) { const s = q === 'L' ? 1 : -1, w = g.world(-s * (.120 + .05 * rl), .06, 0); h.hand(q, { p: [w.x, w.y + .05 * rl, w.z + .30 * rl], f: h.dir(-s * .15, 0, 1), d: h.dir(-s, -.1, 0), pose: rl > .3 ? 'open' : 'cup', anchor: 'palm' }); }
        if (t > 1.5) A.wave(h, 'R', t, 1, { h: 1.02, out: .20, fwd: .22 }); h.face(t < 1.2 ? 'smile' : t < 1.6 ? 'happy' : { ...U.FACE_WINK }).lookAt([K.FRIDGE[0], t < 1.3 ? .9 : 1.06, -1.3], .5).body({ head: [0, 0, .10 * seg(t, 1.5, 1.8)] });
        S.lamp.position.set(K.FRIDGE[0], 1.13, -1.05); S.lamp.color.set(0xdff0ff); S.lamp.intensity = .42 * smooth(op * 1.6); S.lamp.distance = 2.2; S.R.look.exposure *= lerp(.16, 1, smooth(op * 1.5)); S.shadowBox([K.FRIDGE[0], .9, -.7], 1.0);
        for (let i = 0; i < 8; i++) { const w = (t * .35 + i / 8) % 1; S.fx.sprite('soft', [K.FRIDGE[0] + (hash(i) - .5) * .6, lerp(1.12, .80, w), -1.0 + .25 * w], .08 + .08 * w, [.85, .95, 1], .13 * Math.sin(w * PI) * op, i, 0, i); }
      } else {
        S.clock(16.4 + .5 * E.io(seg(t, 2.65, 3.7))); cook(S, { x: -.5 }); S.fx.sparkle(t, [.645, 2.06, -1.42], .28, { n: 8, size: .03, k: seg(t, 3.5, 3.8) });
        S.text((x, { t: q, h }) => { const k = E.back(seg(q, 2.7, 3.0)) * (1 - seg(q, 3.85, 4)); if (k <= 0) return; x.save(); x.translate(0, h * .25); x.scale(k, k); x.rotate(-.03); x.fillStyle = '#c9392f'; x.beginPath(); x.roundRect(-300, -74, 600, 148, 74); x.fill(); label(x, 'พัก 30 นาที', 0, 5, 88, { weight: 700, fill: '#fff8ea' }); x.restore(); }); S.shadowBox([.6, 1.8, -1.4], .8);
      }
    },
    cams: [
      [0, (S, t) => S.camera([K.FRIDGE[0] - .10 + .04 * t, 1.055, -1.43], [K.FRIDGE[0] + .02, 1.0, -.55], 66, { aperture: .010, focus: .5 })],
      [2.5, (S, t, l) => S.camera([.645 + .10 - .06 * l, 1.92, .0 - .08 * l], [.645, 2.06, -1.5], 31, { hand: .3 })],
    ],
    cues: [[.1, 'fridge'], [1.15, 'plop', { rate: .8 }], [1.65, 'pop', { rate: 1.4 }], [2.4, 'thud', { gain: .7 }], ...Array.from({ length: 8 }, (_, i) => [2.6 + i * .15, 'tick', { rate: 1 + (i % 2) * .15 }]), [3.8, 'ding', { gain: .6 }]],
  },
  // 17) แป้งพัฟ + ไข่
  {
    id: 'pastry', clock: 16.95, name: 'ห่อแป้งพัฟ ทาไข่', dur: 14, set: 'kitchen',
    act(S, t) {
      const F = S.food, Y0 = TOP + .0005, flour = k => F.decal('flour', [0, TOP + .0008, .52], { w: .70, d: .66, k, opacity: .82 });
      if (t < 5) {
        const h = cook(S, { look: [0, .78, .52], w: .8 }), k = .10 + .90 * smooth(seg(t, .3, 3.0)), w = lerp(.155, .375, k), d = lerp(.145, .375, k), th = lerp(.034, .0048, k), a = TAU * t, zc = .515; flour(.92);
        F.dough({ w, d, th, x: 0, z: zc - d / 2, wave: 1 }, { y0: Y0 }); const roll = t < 3.5, psh = E.io(seg(t, 3.5, 3.86)), lv = E.io(seg(t, 3.64, 3.98)), sw = roll ? Math.sin(a - PI / 2) : 1 - lv, z = roll ? zc + d * .40 * sw : lerp(zc + d * .4, .80, psh), pin = S.prop('rolling_pin').at(0, TOP + lerp(th, 0, E.io(seg(psh, .2, .7))) + .0275, z);
        if (lv < 1) { S.grab(h, 'R', pin, 'pin', { ofs: [-.168, 0, 0] }); S.grab(h, 'L', pin, { x: [0, 0, -1], y: [0, 1, 0], p: [.004, .006, 0], pose: 'grip' }, { ofs: [.168, 0, 0] }); h.body({ hz: .022 * sw, spine: [.06 + .07 * sw, 0, 0], chest: [.05 + .05 * sw, 0, 0] }).face(t < 3 ? 'focus' : 'tongue'); }
        if (lv > 0) { const was = { L: h.snap('L'), R: h.snap('R') }, c = 1 - E.io(seg(t, 4.0, 4.22)) + .85 * E.out(seg(t, 4.3, 4.6)) * (1 - E.io(seg(t, 4.6, 4.72))); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: h.local(m * (.020 + .15 * c), .93, .36), f: h.dir(-m * .12, .62, .8), d: h.dir(-m, 0, 0), pose: 'flat', anchor: 'palm' }).ease(q, was[q], lv); } h.face('tongue', 'joy', lv).body({ head: [0, 0, .06 * Math.sin(t * 9) * lv] }); h.p.lookW *= 1 - lv; }
        pin.rot(z / .0265, 0, 0); if (t < 3.9) S.fx.puff(t, Math.floor(t) + .02, [0, TOP + .02, zc - d * .4], { n: 10, r: .16, size: .028, alpha: .30, life: .7, seed: Math.floor(t) }); for (const q of [4.22, 4.72]) S.fx.puff(t, q, [0, .95, .40], { n: 22, r: .30, size: .075, alpha: .75, rise: .16, life: 1.0, seed: q });
      } else if (t < 8) {
        const h = cook(S, { look: [0, .80, .5], w: .8 }), R = .0585, T = .0048, s = kf(t, [[5.55, .052], [7.15, .400]]), roll = { x0: 0, y0: Y0, z0: .318, R, T, s: t >= 5.2 ? s : -1, pinch: E.io(seg(t, 6.45, 7.12)) }, CY = Y0 + T + R; flour(.92);
        if (t < 7.2) {
          F.dough({ w: .375, d: .375, th: T }, roll); const dn = E.in(seg(t, 5.02, 5.25)), c = [0, CY + .16 * (1 - dn), .318 + s]; A.rollAt(S.prop('hamlog'), c, (s - .052) / R, { r: .0525 });
          const rl = E.io(seg(t, 5.3, 5.5)), g = E.io(seg(t, 5.42, 5.68)); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1, a = .85; h.hand(q, t < 5.42 ? { p: [m * (.132 + .05 * rl), c[1] + .012 + .04 * rl, c[2] - .012], f: h.dir(-m * .25, -.2, 1), d: h.dir(-m, -.25, 0), pose: rl > .5 ? 'open' : 'cup', anchor: 'palm' } : { p: [m * lerp(.150, .082, g), lerp(CY + .04, CY + (R + .012) * Math.sin(a) + .006, g), c[2] - lerp(.05, (R + .012) * Math.cos(a), g)], f: h.dir(-m * .1, .05, 1), d: h.dir(0, -.8, .5), pose: 'press', anchor: 'palm' }); } h.face('focus');
        } else {
          const p = F.cook('well', 'tex_baked', { cook: 0 }, { mask: 'tex_mask' }).at(0, TOP, .70); A.land(p, t - 7.2, .16); const pt = Math.abs(Math.sin((t - 7.25) * 12.56)) * smooth(seg(t, 7.25, 7.45)), was = {};
          for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [m * .082, CY + (R + .012) * Math.sin(.85) + .006, .718 - (R + .012) * Math.cos(.85)], f: h.dir(-m * .1, .05, 1), d: h.dir(0, -.8, .5), pose: 'press', anchor: 'palm' }); was[q] = h.snap(q); }
          A.handsOn(h, [0, TOP + .052, .70], { r: .058, dx: .10, lift: .045 * pt + .05 * pulse(t, 7.18, 7.42, .1), pose: 'cup' }); for (const q of ['L', 'R']) h.ease(q, was[q], E.io(seg(t, 7.2, 7.36))); h.face('happy'); S.fx.burst(t, 7.2, [0, .84, .70], { n: 16, r: .26, size: .03 });
        }
        S.fx.puff(t, 7.12, [.07, TOP + .10, .79], { n: 30, r: .24, size: .085, alpha: .62, rise: .10, life: .60, seed: 4 });
      } else if (t < 10.5) {
        const h = cook(S, { look: [0, .82, .5], w: .8 }), B = [0, TOP, .50]; S.prop('bowl').at(B); 
        if (t < 9.5) {
          const op = E.io(seg(t, 8.62, 8.85)), up = E.io(seg(t, 8.52, 8.66)), tap = Math.abs(Math.sin(PI * seg(t, 8.02, 8.5) * 2)); const e = [lerp(-.086, 0, up) , TOP + lerp(.082 + .05 * tap, .155, up), lerp(.47, .50, up)];
          if (t < 8.62) { S.prop('egg', 'eg').at(e[0], e[1] - .036, e[2]).rot(0, 0, .35 * (1 - up)).size(1.42); h.hand('R', { p: [e[0] - .020, e[1] + .006, e[2] + .004], f: h.dir(.55, -.45, .70), d: h.dir(.75, -.25, -.45), pose: 'pinch', anchor: 'tip' }); h.hand('L', { p: [.145, TOP + .045, .47], f: h.dir(-.35, -.1, 1), d: h.dir(-1, -.1, 0), pose: 'cup', anchor: 'palm' }); const kL = E.io(seg(t, 8.40, 8.62)); if (kL > 0) { const was = h.snap('L'); h.hand('L', { p: [e[0] + .034, e[1] + .004, e[2] + .006], f: h.dir(-.55, -.40, .72), d: h.dir(-.8, -.25, -.4), pose: 'pinch', anchor: 'tip' }).ease('L', was, kL); } }
          else { const g = .050 * op + .006, r = 1.15 * op, a = S.prop('shell_a').at(e[0] - g, e[1], e[2]).rot(0, 0, PI / 2 + r * .62).size(1.5), b = S.prop('shell_b').at(e[0] + g, e[1], e[2]).rot(0, 0, -PI / 2 - r * .62).size(1.5); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [e[0] + m * (g + .028), e[1] + .004, e[2] + .006], f: h.dir(-m * .55, -.40, .72), d: h.dir(-m * .8, -.25, -.4), pose: 'pinch', anchor: 'tip' }); }
            const f = E.in(seg(t, 8.74, 9.0)), y = S.prop('yolk').at(0, lerp(e[1] - .030, TOP + .011, f), .50), ln = 1 - Math.abs(f * 2 - 1); y.size(1.18 * lerp(.62, 1, seg(t, 8.95, 9.05)), 1.18 * (1 + .8 * ln + .25 * A.thump(t, 9.0, 1, 8) * Math.sin((t - 9) * 40)), 1.18 * lerp(.62, 1, seg(t, 8.95, 9.05))); S.fx.burst(t, 9.0, [0, TOP + .03, .5], { kind: 'drop', n: 10, r: .06, size: .004, life: .4, color: [1, .8, .3], add: .1, g: .2, up: .6 }); }
          h.face(t < 8.62 ? 'focus' : 'wow');
        } else { const a = t * 17, R = .034, tip = [R * Math.cos(a), TOP + .012, .50 + R * Math.sin(a)], q = A.aimTool(S.prop('whisk'), tip, [-.74 - .10 * Math.cos(a), .74, -.34 - .10 * Math.sin(a)], .122, 1.22); S.prop('eggwash').at(0, TOP + .0145, .50).size(.84 + .012 * Math.sin(a), 1, .84 + .012 * Math.cos(a)); S.grab(h, 'R', q, 'whisk', { pole: [-.7, -.4, -.4] }); h.hand('L', { p: [.100, TOP + .050, .47], f: h.dir(-.45, -.15, 1), d: h.dir(-1, -.1, 0), pose: 'cup', anchor: 'palm' }); h.face('happy'); S.fx.sizzle(t, [0, TOP + .02, .5], .05, .5, { color: [1, .85, .35], h: .04 }); }
      } else eggwash(S, t, 10.6, 13.3);
      S.shadowBox([0, .85, .5], .85);
    },
    cams: [
      [0, (S, t) => S.fpv(S.chars.chef, [0, .755, .53], 56, { aperture: .008 })],
      [3, (S, t, l) => S.camera([-.30 + .06 * l, 1.24, 1.78 - .04 * l], [0, 1.03, .24], 43, { aperture: .014, focus: 1.40 })],
      [5, (S, t, l) => S.camera([.64 - .10 * l, 1.14 - .02 * l, 1.34], [.0, .87, .50], 42, { aperture: .012, focus: .98 })],
      [8, (S, t, l) => S.camera([.20 - .05 * l, 1.30, 1.22], [0, .945, .40], 46, { aperture: .012, focus: .84 })],
      [9.5, (S, t) => S.fpv(S.chars.chef, [0, .76, .52], 46, { aperture: .010 })],
      [10.5, (S, t) => S.fpv(S.chars.chef, [0, .775, .52], 52, { aperture: .010 })],
      [12.5, (S, t, l) => S.camera([-.40 + .08 * l, .98, 1.16], [0, .92, .38], 43, { aperture: .014, focus: .80 })],
    ],
    cues: [...[0, 1, 2, 3].map(i => [i + .05, 'roll', { dur: i < 3 ? .9 : .5, gain: .8, rate: 1 + .05 * (i % 2) }]), [4.22, 'clap'], [4.22, 'puff', { gain: .6 }], [4.72, 'clap', { rate: 1.1 }], [5.25, 'thud', { gain: .5 }], [5.6, 'roll', { dur: 1.6 }], [7.2, 'puff'], [7.22, 'pop', { rate: 1.2 }], [7.5, 'pat'], [7.75, 'pat', { rate: 1.1 }], [8.26, 'eggtap'], [8.5, 'crack'], [9.0, 'plop'], [9.5, 'whisk', { dur: 1.0 }], ...[10.7, 11.2, 11.7, 12.2, 12.7, 13.2].map((x, i) => [x, 'brush', { rate: 1 + .06 * (i % 2) }]), [13.4, 'sparkle', { gain: .7 }]],
  },
  // 18) กรีดลาย + เกลือเกล็ด
  {
    id: 'score', clock: 17.3, name: 'กรีดลาย', dur: 5, set: 'kitchen',
    act(S, t) {
      const W = [0, TOP + .0045, .50], k = seg(t, .15, 2.85), h = cook(S, { look: [0, .85, .5], w: t < 3 ? .85 : .4 }); S.prop('tray').at(0, TOP, .50); S.food.cook('well', 'tex_baked', { ...WASH, coat: 1, score: k }, { mask: 'tex_mask' }).at(W);
      if (t < 3) { const q = S.food.scorePath()(k), kn = A.aimTool(S.prop('knife'), [q[0], q[1] + W[1] + .001, q[2] + W[2]], [-.62, .66, -.46], .219, 0); S.grab(h, 'R', kn, 'knife', { pole: [-.7, -.4, -.4] }); h.hand('L', { p: [.205, .80, .44], f: h.dir(-.5, -.1, 1), d: h.dir(-.5, -1, 0), pose: 'relax', anchor: 'palm' }); h.face('focus'); }
      else { const u = t - 3, sx = .085 * Math.sin(u * 4.6), top = (x, z) => { const dz = (z - .5) / .064, dx = Math.abs(x) / .132; return dx < 1 && Math.abs(dz) < 1 ? W[1] + .100 * Math.sqrt(Math.max(.02, 1 - dz ** 4 * .75)) : W[1] + .001; }; S.fx.sprinkle(t, 3.1, 4.8, s => [.085 * Math.sin((s - 3) * 4.6), 1.30, .455], { n: 210, spreadX: .035, spreadZ: .050, ground: top, color: [1, 1, 1], size: .0042, len: 1.2, fall: .42 });
        h.hand('R', { p: [sx, 1.30 + .008 * Math.sin(t * 40), .45], f: h.dir(.35, -.85, .30), d: h.dir(.4, -.3, -.85), pose: 'pinch', anchor: 'tip', pole: [-.9, .5, -.2] }); h.hand('L', { p: h.local(.205, .60, .10), f: h.dir(-.55, -.55, .35), d: h.dir(-1, 0, -.2), pose: 'fist', pole: h.dir(1, .1, -.35) }); h.face('bliss').body({ head: [-.06, -.14, .10 + .05 * Math.sin(t * 6.28)] }); h.p.look = null; }
      S.shadowBox([0, .9, .45], .75);
    },
    cams: [
      [0, (S, t) => S.camera([.24 - .05 * t, 1.08, 1.02], [.0, .82, .50], 32, { aperture: .010, roll: -.06 })],
      [3, (S, t, l) => S.camera([.26 - .04 * l, 1.0, 1.72], [0, 1.08, .24], 44, { aperture: .014, focus: 1.35 })],
    ],
    cues: [...Array.from({ length: 11 }, (_, i) => [.2 + i * .25, 'scratch', { rate: 1 + .1 * (i % 3) }]), [3.1, 'salt', { dur: 1.7 }], [3.05, 'chime', { gain: .6 }]],
  },
];
