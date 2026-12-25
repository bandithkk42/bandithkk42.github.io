// ปูแฮม ปาดเห็ด วางเนื้อ ม้วนฟิล์ม บิดปลาย
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, cook, table, front, eyes, rest, pinch } from './common.js';

const R0 = { x0: 0, y0: TOP + .0005, z0: .30, R: .0545, T: .0062 }, CY = R0.y0 + R0.T + R0.R, FLAT = { ...R0, s: -1 };
const HK = .36, HT = .45;                                      // วางแฮมแถวละ HK วินาที เริ่มที่ HT
const hams = (S, t, roll) => { const it = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) { const i = r * 2 + c; it.push({ x: (c - .5) * .112 + (r % 2 - .5) * .012, d: .035 + r * .052, h: .0004, tile: [.0014, .0032], ry: (((i * 7) % 5) - 2) * .03, drop: t === null ? 1 : seg(t, HT + r * HK, HT + .20 + r * HK) }); } S.food.slices('ham_slice', it, roll); };
const base = (S, t, sb = [0, .95, .48]) => { table(S, t); S.shadowBox(sb, .66); S.light([-.45, 1, .62]); };
const PASTE = { w: .235, d: .300, colors: ['#4a2714', '#6f4122', '#96613a'] };

export const wrap = [
  {
    id: 'ham', name: 'ปูพาร์มาแฮม', dur: 3.25, set: 'kitchen',
    act(S, t) {
      base(S, t); const h = cook(S, { look: [0, TOP, .50], face: 'down' }); S.food.film({ w: .46, d: .46, k: 1 }, FLAT); hams(S, t, FLAT);
      const v = clamp((t - HT) / HK, -1, 6), r = clamp(Math.floor(v), 0, 5), f = v < 0 ? v + 1 : v >= 6 ? 1 : v - r, on = v >= 0 && v < 6, dn = on ? (f < .56 ? 1 - (f / .56) ** 2 : E.io((f - .56) / .44)) : 1, z = .30 + .035 + (r + (on && f > .56 ? E.io((f - .56) / .44) : 0)) * .052;
      for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [m * .066, TOP + .014 + .15 * dn, z + .010], f: h.dir(-m * .16, -.42, 1), d: h.dir(-m * .10, -1, -.42), pose: on && f > .56 ? ['nip', 'relax', .5] : 'nip', anchor: 'nip', pole: h.dir(m * .8, -.5, -.3) }); }
    },
    cams: [[0, (S, t) => eyes(S, [0, TOP + .01, .475], 47)]],
    cues: [[0, 'n_film', { gain: .7 }], ...[0, 1, 2, 3, 4, 5].map(i => [HT + .20 + i * HK, 'n_slap', { rate: 1 + .05 * (i % 3) }])],
  },
  {
    id: 'spread', name: 'ปาดเห็ดลงบนแฮม', dur: 3.5, set: 'kitchen',
    act(S, t) {
      base(S, t); const h = cook(S, { x: -.03, look: [0, TOP, .50], face: 'down' }); S.food.film({ w: .46, d: .46, k: 1 }, FLAT); hams(S, null, FLAT); const k = lerp(.16, 1, smooth(seg(t, .2, 3.1))); S.food.spread({ ...PASTE, k }, { ...FLAT, pad: .030 });
      const a = t * 5.6, w = lerp(.02, .092, k), tip = [w * Math.sin(a), TOP + .0135, .30 + .030 + .150 + lerp(0, .110, k) * Math.sin(a * .5)], sp = A.aimTool(S.prop('spatula'), tip, [-.50, .66, -.56], .185, -.25 * Math.cos(a)); S.grab(h, 'R', sp, 'spatula', { pole: h.dir(-.8, -.5, -.3) }); rest(h, 'L', [.262, TOP + .018, .40]);
    },
    cams: [[0, (S, t, l) => front(S, [0, TOP + .045, .46], { a: .18, d: .88, h: .50, fov: 35, push: .08, l: l / 3.5 })]],
    cues: [.28, .84, 1.40, 1.96, 2.52, 3.08].map((x, i) => [x, 'n_smear', { rate: .94 + .05 * (i % 3) }]),
  },
  {
    id: 'roll', name: 'วางเนื้อ แล้วม้วน', dur: 6, step: 0, set: 'kitchen',
    act(S, t) {
      const F = S.food, s = kf(t, [[1.9, .045], [2.3, .070], [4.9, .385]]), roll = { ...R0, s: t >= .75 ? s : -1 }; base(S, t); const ln = seg(s, .07, .385), h = cook(S, { z: .05 + .05 * ln, lean: .12 + .20 * ln, look: [0, TOP + .03, R0.z0 + s], face: t > 3 ? 'calm' : 'down' });
      F.film({ w: .46, d: .46, k: 1 }, roll); hams(S, null, roll); F.spread({ ...PASTE, k: 1 }, { ...roll, pad: .030 });
      const dn = E.in(seg(t, .15, .75)), c = [0, CY + .17 * (1 - dn), R0.z0 + s - .05 * (1 - dn)], b = F.cook('beef_raw', 'beef_seared', { sides: [.96, .96, .96, .96], ends: .9, coat: 1, coatC: [.60, .315, .032] }, { sides: true }); A.rollAt(b, c, (s - .045) / R0.R, {}); if (t > .75 && t < 1.3) b.size(1, 1 - .05 * A.thump(t, .75, 1, 9), 1);
      const st = Math.sin(t * 5.4) * .006 * seg(t, 2, 2.4);
      if (t < 1.75) { const rl = E.io(seg(t, .95, 1.45)); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1; h.hand(q, { p: [k * (.122 + .045 * rl), c[1] + .010 + .055 * rl, c[2] + .004], f: h.dir(-k * .20, -.30, 1), d: h.dir(-k, -.18, -.10), pose: ['cup', 'relax', rl], anchor: 'palm', pole: h.dir(k * .8, -.5, -.3) }); } }
      else { const g = E.io(seg(t, 1.75, 2.1)); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, al = 1.10 - .25 * g; h.hand(q, { p: [k * lerp(.13, .072, g), lerp(CY + .06, CY + R0.R * Math.sin(al) + .020, g), c[2] - lerp(.06, (R0.R + .014) * Math.cos(al), g) + st], f: h.dir(-k * .12, -.02, 1), d: h.dir(0, -.85, .45), pose: 'press', anchor: 'palm', pole: h.dir(k * .8, -.5, -.3) }); } }
    },
    cams: [
      [0, (S, t, l) => front(S, [0, TOP + .075, .44], { a: -.20, d: .84, h: .44, fov: 35, push: .08, l: l / 1.75 })],
      [1.75, (S, t) => eyes(S, [0, TOP + .02, lerp(.44, .56, smooth(seg(t, 2, 4.9)))], 48)],
      [3.75, (S, t, l) => front(S, [0, TOP + .060, .60], { a: .34, d: .78, h: .34, fov: 36, push: .06, l: l / 2.2 })],
    ],
    cues: [[.74, 'n_pat', { rate: .82 }], [.74, 'n_thud', { gain: .35 }], [1.95, 'n_film', { gain: .7 }], [2.3, 'n_press', { gain: .9 }], [3.1, 'n_press', { gain: .9, rate: 1.05 }], [3.25, 'n_film', { gain: .6, rate: 1.05 }], [3.9, 'n_press', { gain: .9, rate: .96 }], [4.45, 'n_film', { gain: .75, rate: .95 }]],
  },
  {
    id: 'twist', name: 'บิดปลายฟิล์มให้แน่น', dur: 2.75, set: 'kitchen',
    act(S, t) {
      base(S, t); const sp = E.io(seg(t, .1, 2.5)) * TAU * 2.5, C = .0535, y = TOP + C + .002, z = .47, g = S.food.trim(S.prop('filmlog').at(0, y - Math.cos(sp) * C, z - Math.sin(sp) * C).rot(sp, 0, 0), .127), h = cook(S, { look: [0, y, z], face: 'down' });
      for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, u = (t * 1.25 + (k > 0 ? .5 : 0)) % 1, a = (u < .72 ? u / .72 : 1 - (u - .72) / .28) - .5, op = u > .72 ? .5 : 0; h.hand(q, { p: [k * .152, y + .004 + .010 * Math.sin(a * 2), z - .002], f: h.dir(-k * .62, -.10 - .85 * a, .78), d: h.dir(-k * .35, -.86, .30 - .4 * a), pose: ['grip', 'hold', op], anchor: 'grip', pole: h.dir(k * .9, -.35, -.3) }); }
      S.shadowBox([0, .95, .42], .62);
    },
    cams: [[0, (S, t, l) => front(S, [0, TOP + .125, .42], { a: .10, d: 1.12, h: .44, fov: 36, push: .10, l: l / 2.75 })]],
    cues: [.08, .46, .84, 1.24, 1.62, 2.02].map((x, i) => [x, 'n_twist', { rate: 1 + .05 * (i % 3), pan: i % 2 ? .25 : -.25 }]),
  },
];
