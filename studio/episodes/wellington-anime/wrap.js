// ปูแฮม ปาดเห็ด วางเนื้อ ม้วนฟิล์ม บิดปลาย
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, cook, table, front, eyes, rest, pinch, rolled, Rod } from './common.js';

const R0 = { x0: 0, y0: TOP + .0005, z0: .30, R: .0545, T: .0062 }, CY = R0.y0 + R0.T + R0.R, FLAT = { ...R0, s: -1 };
// วางแฮม: สองมือคีบปลายแผ่นละข้าง หยิบจากจานนอกจอ วางเกยแผ่นก่อนหน้า สามแผ่นสุดท้ายวางให้เห็นทีละแผ่น
const LT = [.52, 1.42, 2.32], LAY = 9, ham = i => { const r = i >> 1, c = i % 2; return { x: (c - .5) * .112 + (r % 2 - .5) * .012, d: .035 + r * .052, h: .0004, tile: [.0014, .0032], ry: (((i * 7) % 5) - 2) * .03 }; };
const AWAY = [-.07, .06, -.42], IN = [[0, AWAY], [.60, [-.006, .078, -.030]], [1, [0, 0, 0]]], OUT = [[0, [0, .004, 0]], [.28, [-.006, .050, -.040]], [1, AWAY]];
/** มือ (และแผ่นแฮมที่ถือ) ห่างจากที่วางเท่าไร ณ เวลา t: j = แผ่นที่เท่าไรของมือ, held = ยังถืออยู่ */
const layAt = t => { let j = 0; while (j < LT.length - 1 && t >= LT[j] + .46) j++; const held = t < LT[j], o = held ? path(seg(t, LT[j] - .44, LT[j]), IN) : path(seg(t, LT[j] + .10, LT[j] + .46), OUT); return { j, held, o }; };
const hams = (S, t, roll) => { const a = t === null ? null : layAt(t), it = []; for (let i = 0; i < 12; i++) { const j = i - LAY, q = ham(i); if (a && j > a.j) continue; if (a && j === a.j && a.held) q.lift = [...a.o, .020 * smooth(a.o[1] / .03)]; it.push(q); } S.food.slices('ham_slice', it, roll); };
const base = (S, t, sb = [0, .95, .48], hide = []) => { table(S, t, { hide }); S.shadowBox(sb, .66); S.light([-.85, .9, .6]); };
const PASTE = { w: .235, d: .300, colors: ['#4a2714', '#6f4122', '#96613a'] };

export const wrap = [
  {
    id: 'ham', name: 'ปูพาร์มาแฮม', dur: 3.25, speed: 1.35, set: 'kitchen',
    act(S, t) {
      const { j, held, o } = layAt(t), q = ham(LAY + j), far = smooth(seg(R0.z0 + q.d + o[2], .34, .60)), h = cook(S, { z: .05 + .07 * far, lean: .12 + .16 * far, look: [0, TOP, .50], face: 'down' });      // เอื้อมไกลก็โน้มตัวตาม แขนไม่ยืด
      base(S, t); S.food.film({ w: .46, d: .46, k: 1 }, FLAT); hams(S, t, FLAT); const c = Math.cos(q.ry), n = Math.sin(q.ry), op = held ? 0 : smooth(seg(t, LT[j], LT[j] + .16));
      for (const g of ['L', 'R']) { const m = g === 'L' ? 1 : -1, x = m * .054, z = -.006; h.hand(g, { p: [q.x + x * c + z * n + o[0] + m * .010 * op, TOP + .0085 + o[1], R0.z0 + q.d - x * n + z * c + o[2]], f: h.dir(-m * .75, .30, .65), d: h.dir(-m * .20, -1, .15), pose: ['nip', 'relax', .55 * op], anchor: 'nip', pole: h.dir(m * .9, -.3, -.3) }); }      // มือเข้าจากด้านข้าง ข้อมือกระดกเบา ๆ เห็นนิ้วเรียงกัน
    },
    cams: [[0, (S, t) => eyes(S, [0, TOP + .01, .475], 47)]],
    cues: [[0, 'n_film', { gain: .5 }], ...LT.map((x, i) => [x - .02, 'n_slap', { rate: 1 + .05 * (i % 3) }])],
  },
  {
    id: 'spread', name: 'ปาดเห็ดลงบนแฮม', dur: 3.5, speed: 1.5, set: 'kitchen',
    act(S, t) {
      base(S, t); const h = cook(S, { x: -.03, look: [0, TOP, .50], face: 'down' }); S.food.film({ w: .46, d: .46, k: 1 }, FLAT); hams(S, null, FLAT); const k = lerp(.16, 1, smooth(seg(t, .2, 3.1))); S.food.spread({ ...PASTE, k }, { ...FLAT, pad: .030 });
      const a = t * 5.6, w = lerp(.02, .092, k), tip = [w * Math.sin(a), TOP + .0135, .30 + .030 + .150 + lerp(0, .110, k) * Math.sin(a * .5)], sp = A.aimTool(S.prop('spatula'), tip, [-.64, .50, -.58], .185, -.25 * Math.cos(a)); S.grab(h, 'R', sp, 'spatula', { pole: h.dir(-.8, -.5, -.3) }); rest(h, 'L', [.262, TOP + .018, .40]);
    },
    cams: [[0, (S, t, l) => front(S, [0, TOP + .045, .46], { a: .18, d: .88, h: .50, fov: 35, push: .08, l: l / 3.5 })]],
    cues: [.28, .84, 1.40, 1.96, 2.52, 3.08].map((x, i) => [x, 'n_smear', { rate: .94 + .05 * (i % 3) }]),
  },
  {
    id: 'roll', name: 'วางเนื้อ แล้วม้วน', dur: 6, speed: [[0, 1.35], [1.75, 1.4], [3.75, 1.45]], set: 'kitchen',
    act(S, t) {
      const F = S.food, s = kf(t, [[1.9, .045], [2.3, .070], [4.9, .410]]), roll = { ...R0, s: t >= .75 ? s : -1 }; base(S, t); const ln = seg(s, .07, .410), h = cook(S, { z: .05 + .08 * ln, lean: .12 + .22 * ln, look: [0, TOP + .03, R0.z0 + s], face: t > 3 ? 'calm' : 'down' });
      F.film({ w: .46, d: .46, k: 1 }, roll); hams(S, null, roll); F.spread({ ...PASTE, k: 1 }, { ...roll, pad: .030 });
      const dn = E.in(seg(t, .15, .75)), c = [0, CY + .17 * (1 - dn), R0.z0 + s - .05 * (1 - dn)], b = F.cook('beef_raw', 'beef_seared', { sides: [.96, .96, .96, .96], ends: .9, coat: 1, coatC: [.60, .315, .032] }, { sides: true }); A.rollAt(b, c, (s - .045) / R0.R, {}); if (t > .75 && t < 1.3) b.size(1, 1 - .05 * A.thump(t, .75, 1, 9), 1);
      const st = Math.sin(t * 5.4) * .006 * seg(t, 2, 2.4);
      if (t < 1.75) { const rl = E.io(seg(t, .95, 1.45)); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1; h.hand(q, { p: [k * (.122 + .045 * rl), c[1] + .010 + .055 * rl, c[2] + .004], f: h.dir(-k * .20, -.30, 1), d: h.dir(-k, -.18, -.10), pose: ['cup', 'relax', rl], anchor: 'palm', pole: h.dir(k * .8, -.5, -.3), touch: { on: b, palm: 1, k: 1 - rl, fall: .03 } }); } }
      else { const g = E.io(seg(t, 1.75, 2.1)); for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1, al = 1.10 - .25 * g; h.hand(q, { p: [k * lerp(.13, .084, g), lerp(CY + .06, CY + R0.R * Math.sin(al) + .020, g), c[2] - lerp(.06, (R0.R + .014) * Math.cos(al), g) + st], f: h.dir(-k * .06, -.02, 1), d: h.dir(0, -.85, .45), pose: 'roll', anchor: 'palm', pole: h.dir(k * .8, -.5, -.3), touch: { on: rolled(roll, { core: .0470, half: .124, lead: .06 }), palm: g, k: g, fall: .05, reach: .06 } }); } }
    },
    cams: [
      [0, (S, t, l) => front(S, [0, TOP + .075, .44], { a: -.20, d: .84, h: .44, fov: 35, push: .08, l: l / 1.75 })],
      [1.75, (S, t) => eyes(S, [0, TOP + .02, lerp(.44, .56, smooth(seg(t, 2, 4.9)))], 48)],
      [3.75, (S, t, l) => front(S, [0, TOP + .060, .60], { a: .34, d: .78, h: .34, fov: 36, push: .06, l: l / 2.2 })],
    ],
    cues: [[.74, 'n_pat', { rate: .82 }], [.74, 'n_thud', { gain: .35 }], [1.95, 'n_film', { gain: .7 }], [2.3, 'n_press', { gain: .9 }], [3.1, 'n_press', { gain: .9, rate: 1.05 }], [3.25, 'n_film', { gain: .6, rate: 1.05 }], [3.9, 'n_press', { gain: .9, rate: .96 }], [4.45, 'n_film', { gain: .75, rate: .95 }]],
  },
  {
    id: 'twist', name: 'บิดปลายฟิล์มให้แน่น', dur: 2.75, speed: 1.35, set: 'kitchen',
    act(S, t) {
      base(S, t, [0, .95, .48], ['salt', 'pepper']); const tw = E.io(seg(t, .1, 2.5)), sp = tw * TAU * 2.5, C = .0535, y = TOP + C + .002, z = .47, hx = .196 - .010 * tw, h = cook(S, { look: [0, y, z], face: 'down' }); S.prop('filmlog').at(0, y - Math.cos(sp) * C, z - Math.sin(sp) * C).rot(sp, 0, 0).hide(/film/);
      S.food.candy({ y, z, spin: sp, twist: lerp(.45, 1.35, tw), neck: [hx - .040, hx + .042], end: hx + .068, r1: lerp(.0105, .0082, tw) });
      for (const q of ['L', 'R']) {      // กำปลายฟิล์มทั้งสองข้าง บิดแล้วคลายมือจับใหม่ สลับกันซ้ายขวา
        const k = q === 'L' ? 1 : -1, u = (t * 1.25 + (k > 0 ? .5 : 0)) % 1, a = smooth(u < .72 ? u / .72 : 1 - (u - .72) / .28) - .5, op = Math.sin(PI * seg(u, .72, 1));
        h.hand(q, { p: [k * hx, y, z], f: h.dir(-k * .16, -.36 - .62 * a, .90), d: h.dir(-k * .10, -.90, -.30 - .55 * a), pose: ['grip', 'hold', op * .45], anchor: 'grip', pole: h.dir(k, .10, -.1), touch: { on: new Rod({ c: [k * hx, y, z], r: lerp(.0118, .0096, tw), half: .040 }), reach: .03, k: 1 - op } });
      }
      S.shadowBox([0, .95, .42], .62);
    },
    cams: [[0, (S, t, l) => front(S, [0, TOP + .230, .42], { a: .20, d: 1.32, h: .56, fov: 40, push: .07, l: l / 2.75 })]],
    cues: [.08, .46, .84, 1.24, 1.62, 2.02].map((x, i) => [x, 'n_twist', { rate: 1 + .05 * (i % 3), pan: i % 2 ? .25 : -.25 }]),
  },
];
