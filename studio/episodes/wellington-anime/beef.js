// เนื้อ: โรยเกลือพริกไทย ตั้งเตา จี่ ทามัสตาร์ด
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, slab, cook, table, stove, front, eyes, rest, pinch, onTop, onSkin, tongsOn, SALT, PEP, STOVE, PAN, INPAN, V, pool, OIL, BUTTER, faces, fallTo } from './common.js';
import piles from './piles.js';

const BC = [0, BT + .0428, .47];
// ------------------------------------------------------------ โรยเกลือ พริกไทย นวด
const TS = [.35, 2.2], TP = [2.55, 4.3];
function seasoned(S, t) {
  const G = onTop(S, S.food.cook('beef_raw', 'beef_seared', {}, { sides: true }).at(0, BT, .47));
  if (t > TS[0]) S.fx.sprinkle(t, TS[0], TS[1], s => [.075 * Math.sin(s * 4.2), BT + .205, .470], { n: 420, spreadX: .030, spreadZ: .036, ground: G, fall: .30, ...SALT });
  if (t > TP[0]) S.fx.sprinkle(t + 100, TP[0] + 100, TP[1] + 100, s => [-.024 + .050 * Math.sin((s - 100) * 3.4), BT + .140, .49], { n: 330, spreadX: .046, spreadZ: .036, ground: G, ...PEP });
}
// ------------------------------------------------------------ จี่เนื้อ
const PC = [PAN[0], INPAN, PAN[2]], TURN = [3.1, 4.45], HIT = 1.0, YAW = -.20, BS = .90, BR = .0428 * BS;
function searState(t) {
  let a = 0; for (const q of TURN) a -= PI / 2 * E.io(seg(t, q, q + .5));
  const st = [HIT, TURN[0] + .5, TURN[1] + .5, 99], en = [TURN[0], TURN[1], 99, 99], sides = st.map((s, i) => .96 * E.out(seg(Math.min(t, en[i]), s, s + 1.5)));
  return { a, sides, ends: .9 * seg(t, HIT + .3, 5.5), hop: Math.max(...TURN.map(q => Math.sin(PI * seg(t, q, q + .5)))) };
}
export function searing(S, t, h) {
  const q = searState(t), hv = 1 - E.in(seg(t, .45, HIT)); stove(S, t);
  const c = [PC[0], PC[1] + BR + .030 * q.hop + .17 * hv, PC[2] - .05 * hv], b = S.food.cook('beef_raw', 'beef_seared', { sides: q.sides, ends: q.ends, gloss: t > 5.3 ? .030 : 0 }, { sides: true }); A.rollAt(b, c, q.a, { yaw: YAW, s: BS }); { const y = b.o.position.y; S.sit(b, PC[1] + .030 * q.hop + .17 * hv, .0022); c[1] += b.o.position.y - y; }      // ก้อนไม่กลมเป๊ะ พลิกด้านไหนก็ให้ผิวล่างแตะกระทะพอดี
  pool(S, 'oil', [PC[0], PC[1] - .001, PC[2]], .215, .215, OIL);
  if (t > HIT) { S.fx.sizzle(t, [c[0], PC[1] + .002, c[2]], .105, 1 + .8 * A.thump(t, HIT, 1, 2.5), { h: .045 + .05 * A.thump(t, HIT, 1, 3) }); S.fx.steam(t, [c[0], c[1] + .03, c[2]], { n: 12, r: .08, rise: .34, size: .032, alpha: .20 * seg(t, HIT, HIT + .5) }); }
  // เนยละลาย ไทม์ กระเทียม
  if (t > 5.3) {
    const m = seg(t, 5.75, 8), y = PC[1] + .0028, pat = S.prop('butter', 'pat').hide(/foil/).rot(0, .5, 0).size(.44 * (1 - .60 * m), .44 * (1 - .88 * m), .44 * (1 - .60 * m)).at(PC[0] + .060, y + .30 * (1 - seg(t, 5.30, 5.62) ** 2) + .006 * pulse(t, 5.62, 5.74, .06), PC[2] + .078); if (t > 5.74) S.settle(pat, S.items.pan);
    if (m > 0) pool(S, 'butter', [PC[0] + lerp(.045, .004, m), PC[1] + .0002, PC[2] + lerp(.066, .006, m)], lerp(.014, .196, m), lerp(.012, .190, m), BUTTER, { opacity: .85, seed: 2 });      // ยิ่งละลายยิ่งไหลเข้ากลางกระทะ ขอบไม่ทะลุก้นกระทะ
    fallTo(S, piles.herbs, 'g1', PC, t, [5.86, 6.15], { spin: [3, 0, 2] }); fallTo(S, piles.herbs, 'h0', PC, t, [6.22, 6.51], { spin: [2, 1, 0] }); fallTo(S, piles.herbs, 'h1', PC, t, [6.33, 6.62], { spin: [2, -1, 0] });      // ตกข้างเนื้อ วางพิงกันตามน้ำหนักจริง
  }
  const g = Math.max(q.hop, 1 - E.io(seg(t, HIT, HIT + .45))), idle = 1 - g, up = smooth(seg(t, 5.2, 5.6)), tip = [c[0] - .02 - .05 * idle - .10 * up, c[1] + .012 + .075 * idle + .14 * up, c[2] - .012 - .02 * idle];
  if (t < 5.3) tongsOn(S, h, b, tip, [-.81, .56, -.33], { k: smooth(seg(g, .25, .85)), pole: h.dir(-.7, -.5, -.4) });
  return { c, q };
}
export const beef = [
  {
    id: 'season', name: 'โรยเกลือ พริกไทย', dur: 6.5, speed: 1.45, set: 'kitchen',
    act(S, t) {
      table(S, t, { hide: ['stove'] }); slab(S); seasoned(S, t); const h = cook(S, { x: t < 4.5 ? -.03 : 0, look: BC, face: t < 4.5 ? 'down' : 'calm' });
      if (t < 2.45) { const w = E.io(seg(t, 0, .35)), x = .075 * Math.sin(t * 4.2); pinch(h, 'R', [lerp(-.16, x, w), BT + .215 + .012 * Math.sin(t * 26) * w, .470]); rest(h, 'L', [.205, BT + .038, .400]); }
      else if (t < 4.5) { const x = -.024 + .050 * Math.sin(t * 3.4); pinch(h, 'R', [x, BT + .150 + .010 * Math.sin(t * 26), .490]); rest(h, 'L', [.205, BT + .038, .400]); }
      else { const u = t - 4.5, f = (u * 5.2 / PI + .5) % 1, up = Math.max(0, (4 * f * (1 - f) - .22) / .78), n = Math.sin(u * 2.6), q = S.items.beef_raw;      // ตบเบา ๆ: ช้าตรงยอด คมตอนแตะ แล้วแนบเนื้อไว้แวบหนึ่ง
        for (const s of ['L', 'R']) { const m = s === 'L' ? 1 : -1; h.hand(s, { p: [m * (.072 + .008 * n), BC[1] + .049 + .030 * up, .455 + .012 * m * n], f: h.dir(-m * .22, -.18, 1), d: h.dir(0, -1, -.22), pose: 'press', anchor: 'palm', pole: h.dir(m * .8, -.5, -.3), touch: { on: q, reach: .022, palm: 1, fall: .02, k: 1 - smooth(seg(up, .10, .55)) } }); } q.size(1, 1 - .035 * (1 - smooth(seg(up, 0, .35))), 1); }
      S.shadowBox([0, .95, .42], .62); S.light([-.85, .9, .6]);
    },
    cams: [
      [0, (S, t, l) => front(S, [.01, BT + .105, .45], { a: .16, d: .84, h: .33, fov: 35, push: .08, l: l / 2.4 })],
      [2.45, (S, t) => eyes(S, [-.015, BT + .035, .47], 50)],
      [4.5, (S, t, l) => front(S, [0, BT + .055, .45], { a: -.22, d: .70, h: .30, fov: 35, push: .08, l: l / 2 })],
    ],
    cues: [[.42, 'n_salt', { dur: 1.85 }], [2.62, 'n_salt', { dur: 1.75, rate: .8, gain: .85 }], ...[4.79, 5.395, 6.0].map((x, i) => [x, 'n_pat', { rate: 1 + .05 * (i % 2) }])],
  },
  {
    id: 'fire', name: 'ตั้งเตาถ่าน ใส่น้ำมัน', dur: 5, speed: 1.35, set: 'kitchen',
    act(S, t) {
      const po = t >= 2.4, h = cook(S, { x: po ? -.50 : -.46, z: po ? .10 : .05, lean: po ? .18 : .12, look: [STOVE[0], TOP + .15, STOVE[2]], face: 'calm' }); table(S, t, { hide: ['stove', 'salt', 'pepper'] }); const pan = stove(S, t, { fire: 1 });
      if (t < 2.4) { const k = E.io(seg(t, .35, 1.15)), up = 1 - k; pan.at(PAN[0] - .06 * up, PAN[1] + .12 * up, PAN[2] - .06 * up).rot(.10 * up, .62 + .2 * up, .06 * up); S.grab(h, 'R', pan, 'pan', { pole: h.dir(-.85, .26, -.47), elbow: 0 }); rest(h, 'L', [-.22, TOP + .018, .36]); }
      else {
        const til = E.io(seg(t, 2.5, 3.0)) * (1 - E.io(seg(t, 4.55, 5))), sw = .030 * Math.sin(t * 2.6), o = S.prop('oil_open').at(0, 0, 0); A.aimTool(o, [PAN[0] - .010 + sw, INPAN + lerp(.246, .145, til), PAN[2] - .02], [-.86, lerp(-.42, .30, til), .22], .205); o.o.rotateX(PI / 2); const m = o.world(0, .212, 0);
        S.grab(h, 'R', o, 'bottle', { pole: h.dir(-.95, -.40, -.25), spin: -1.95, elbow: .5 });      // มืออยู่หลังขวด ศอกห้อยลง แขนจึงไม่ชนก้นขวด
        const s0 = seg(t, 2.95, 3.1), s1 = seg(t, 4.5, 4.65), at = [m.x + .035, INPAN + .001, m.z + .004]; S.food.stream('oilp', m, at, { r: .0042, color: [.98, .66, .12], k0: s1, k1: s0, dir: [.5, 0, .1], bow: .03, opacity: .92 });
        const g = smooth(seg(t, 3.05, 4.6)), w = .06 * E.out(seg(t, 3.08, 3.40)) + .155 * g; if (t > 3.08) pool(S, 'oil', [lerp(at[0], PAN[0], g), INPAN - .001, lerp(at[2], PAN[2], g)], w, w, OIL); rest(h, 'L', [-.22, TOP + .018, .36]);
        S.fx.steam(t, [PAN[0], INPAN + .02, PAN[2]], { n: 6, r: .07, rise: .22, size: .024, alpha: .14 * seg(t, 3.8, 4.6) });
      }
      S.shadowBox([-.45, .98, .42], .62); S.light([-.72, .9, .62]);
    },
    cams: [
      [0, (S, t, l) => front(S, [STOVE[0] + .01, TOP + .125, STOVE[2]], { a: .30, d: .78, h: .30, fov: 36, push: .08, l: l / 2.4 })],
      [2.4, (S, t) => eyes(S, [PAN[0] - .026, INPAN + .02, PAN[2] + .012], 54)],
    ],
    cues: [[0, 'n_fire', { dur: 5, gain: 1 }], [1.12, 'n_pan'], [3.02, 'n_pour', { dur: 1.6, gain: .75 }], [3.7, 'n_sizzle', { dur: 1.3, gain: .16 }]],
  },
  {
    id: 'sear', name: 'จี่เนื้อ', dur: 9, speed: [[0, 1.35], [2.5, 1.45], [5.3, 1.3], [7.2, 1.2]], set: 'kitchen',
    act(S, t) {
      const sm = t >= 7.2, h = cook(S, { x: -.44, z: .05, look: sm ? null : [PC[0], PC[1] + .04, PC[2]], lean: sm ? .22 : .12, face: 'down' }); table(S, t, { hide: ['stove', 'salt', 'pepper'] }); searing(S, t, h);
      if (t < 7.2) rest(h, 'L', [-.20, TOP + .018, .36]); if (t >= 5.3 && t < 7.2) rest(h, 'R', [-.72, TOP + .10, .20]);      // ตัดภาพแล้ววางที่คีบ ไม่ให้ปลายแวบเข้ามาที่มุมจอ
      if (sm) { const u = t - 7.2, s = pulse(u, .25, 1.35, .3), w = Math.sin(u * 5); h.body({ head: [.10 - .16 * s, -.05, 0], neck: [.10, 0, 0] }).face(faces(u, [[0, 'smell'], [1.3, 'smile']])); h.hand('L', { p: [-.40 + .04 * w, 1.13 + .02 * w, .36], f: h.dir(-.72, .30 + .16 * w, .35), d: h.dir(-.35, .15, -1), pose: 'relax', anchor: 'palm', pole: h.dir(.8, -.5, .1) }); rest(h, 'R', [-.70, TOP + .018, .26]); }
      S.shadowBox([-.45, 1.0, .40], .68); S.light([-.72, .9, .62]);
    },
    cams: [
      [0, (S, t, l) => front(S, [PC[0] + .015, PC[1] + .045, PC[2]], { a: .20, d: .74, h: .42, fov: 36, push: .10, l: l / 2.5 })],
      [2.5, (S, t) => eyes(S, [PC[0] - .022, PC[1] + .012, PC[2] + .010], 52)],
      [5.3, (S, t, l) => front(S, [PC[0], PC[1] + .012, PC[2] + .018], { a: -.28, d: .47, h: .51, fov: 40, push: .06, l: l / 1.9 })],
      [7.2, (S, t, l) => S.camera([-.36 - .02 * l, 1.24, 1.32], [-.44, 1.275, .14], 34, { hand: .35 }) && (S.R.look.soft = 3)],
    ],
    cues: [[0, 'n_fire', { dur: 9, gain: .55 }], [HIT, 'n_sizzle_hit'], [HIT + .1, 'n_sizzle', { dur: 8.9 - HIT, gain: .8 }], ...TURN.map((x, i) => [x + .5, 'n_sizzle_hit', { gain: .65, rate: 1 + .06 * (i % 2) }]), [5.65, 'n_sizzle_hit', { gain: .4, rate: 1.12 }], [6.15, 'n_sizzle_hit', { gain: .35, rate: 1.18 }], [7.5, 'n_sniff', { gain: .7 }]],
  },
  {
    id: 'mustard', name: 'ทามัสตาร์ด', dur: 4.5, speed: 1.45, set: 'kitchen',
    act(S, t) {
      const h = cook(S, { x: -.05, look: BC, face: 'down' }); table(S, t, { hide: ['stove'] }); slab(S); const k = E.lin(seg(t, .5, 4.2)), b = S.food.cook('beef_raw', 'beef_seared', { sides: [.96, .96, .96, .96], ends: .9, coat: k, coatC: [.60, .315, .032] }, { sides: true }).at(0, BT, .47);
      const r = S.prop('ramekin').at(.165, BT, .555); S.food.decal('must', r.world(0, .025, 0), { w: .068, d: .068, color: [.66, .36, .04], opacity: 1, hard: .05, k: 1.42, nz: .2 });
      const a = t * 10.5, x = lerp(.100, -.100, k) + .010 * Math.sin(a), th = .74 * Math.sin(a * .5); let tip = onSkin(S, b, [x, BC[1] + .12 * Math.cos(th), .47 + .12 * Math.sin(th)], [x, BC[1], .47]); const dip = 1 - seg(t, .22, .5); if (dip > 0) tip = arc(tip, [.165, BT + .030, .555], .05, E.io(dip));
      const br = A.aimTool(S.prop('brush'), tip, [-.52, .72, -.38 + .34 * Math.sin(th) * (1 - E.io(dip > 0 ? dip : 0))], .104, .3 * Math.sin(a * .5));      // ด้ามเอนตามความโค้ง ขนแปรงจึงลูบผิวตลอด
      S.grab(h, 'R', br, 'brush', { pole: h.dir(-.7, -.5, -.4) });
      rest(h, 'L', [.190, BT + .038, .395]); S.fx.steam(t, [0, BT + .09, .46], { n: 6, r: .07, rise: .22, size: .026, alpha: .16 }); S.shadowBox([0, .95, .42], .62); S.light([-.85, .9, .6]);
    },
    cams: [
      [0, (S, t, l) => front(S, [.0, BT + .070, .46], { a: .16, d: .78, h: .34, fov: 35, push: .10, l: l / 2.4 })],
      [2.4, (S, t) => eyes(S, [.012 - .058 * E.io(seg(t, 2.6, 3.9)), BT + .01, .50], 45)],      // ตามแปรงไปทางขวา ให้เห็นมือตลอด
    ],
    cues: [.50, .90, 1.50, 2.09, 2.69, 3.29, 3.89].map((x, i) => [x, 'n_brush', { rate: .92 + .07 * (i % 2) }]),
  },
];
