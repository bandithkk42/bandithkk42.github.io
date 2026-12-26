// รีดแป้ง ห่อ ตีไข่ ทาไข่ กรีดลาย โรยเกลือเกล็ด
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, cook, table, front, eyes, rest, pinch } from './common.js';

const Y0 = TOP + .0005, flour = (S, k = .92) => S.food.decal('flour', [0, TOP + .0008, .52], { w: .74, d: .68, k, opacity: .93, hard: .09, nz: 1.15, scale: 5, color: [.90, .85, .77] });
export const WASH = { coatC: [1, .70, .24], coatO: .6, coatR: .14, coatMul: 1 }, W = [0, TOP + .0045, .50];
const base = (S, t, hide = []) => { table(S, t, { hide }); S.shadowBox([0, .95, .48], .66); S.light([-.45, 1, .62]); };
/** ก้อนเวลลิงตันดิบบนถาด */
const raw = (S, o = {}) => { S.prop('tray').at(0, TOP, .50); return S.food.cook('well', 'tex_baked', { ...WASH, ...o }, { mask: 'tex_mask' }).at(W); };
const RT = [.35, 3.9];

export const pastry = [
  {
    id: 'pin', name: 'รีดแป้งพัฟ', dur: 4.5, speed: 1.45, set: 'kitchen',
    act(S, t) {
      base(S, t); flour(S); const k = .06 + .94 * smooth(seg(t, RT[0], RT[1])), w = lerp(.160, .375, k), d = lerp(.150, .375, k), th = lerp(.034, .0048, k), a = TAU * .80 * t, zc = .515, sw = Math.sin(a - PI / 2), z = zc + d * .35 * sw; S.food.dough({ w, d, th, x: 0, z: zc - d / 2, wave: 1 }, { y0: Y0 });
      const pin = S.prop('pinroll').at(0, TOP + th + .0275, z).rot(z / .0265, 0, 0), h = cook(S, { look: [0, TOP, .52], face: 'down', z: .07 + .045 * sw, lean: .20 + .13 * sw });
      const hp = S.prop('pinroll'); hp.rot(0, 0, 0); S.grab(h, 'R', hp, 'pin', { pole: h.dir(-.8, -.4, -.3) }); S.grab(h, 'L', hp, 'pinL', { pole: h.dir(.8, -.4, -.3) }); pin.rot(z / .0265, 0, 0);
      for (let i = 0; i < 6; i++) S.fx.dust(t, .15 + i * .63, [0, TOP + .02, zc + d * .36 * (i % 2 ? 1 : -1)], { n: 9, r: .13, size: .013, alpha: .55, life: .8, seed: i });
    },
    cams: [
      [0, (S, t, l) => front(S, [0, TOP + .050, .48], { a: .22, d: .92, h: .42, fov: 36, push: .06, l: l / 2.25 })],
      [2.25, (S, t) => eyes(S, [0, TOP, .50], 50)],
    ],
    cues: Array.from({ length: 7 }, (_, i) => [i * .625, i % 2 ? 'n_roll2' : 'n_roll1', { rate: 1 + .02 * (i % 3) }]),
  },
  {
    id: 'dough', name: 'ห่อด้วยแป้งพัฟ', dur: 5, speed: 1.4, set: 'kitchen',
    act(S, t) {
      const F = S.food, R = .0585, T = .0048, s = kf(t, [[1.35, .052], [3.55, .400]]), roll = { x0: 0, y0: Y0, z0: .318, R, T, s: t >= .72 ? s : -1, pinch: E.io(seg(t, 2.85, 3.5)) }, C = Y0 + T + R; base(S, t); flour(S); const ln = seg(s, .07, .40), h = cook(S, { z: .05 + .07 * ln, lean: .12 + .22 * ln, look: [0, TOP + .03, .318 + s], face: 'down' });
      if (t < 3.6) {
        F.dough({ w: .375, d: .375, th: T }, roll); const dn = E.in(seg(t, .15, .70)), c = [0, C + .17 * (1 - dn), .318 + s - .05 * (1 - dn)]; A.rollAt(S.prop('hamlog'), c, (s - .052) / R, { r: .0525 });
        // วางก้อนลง -> มือลอยอ้อมปลายก้อนขึ้นไปวางข้างบน เป็นเส้นโค้งเดียว แล้วกดม้วน
        const g = E.io(seg(t, .80, 1.38)), al = .85, bez = (a, b, d) => a * (1 - g) ** 2 + 2 * b * g * (1 - g) + d * g * g; for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [m * bez(.128, .195, .080), bez(c[1] + .010, C + .105, C + (R + .014) * Math.sin(al) + .008), c[2] + bez(.004, -.020, -(R + .014) * Math.cos(al))], f: U.mix3([-m * .20, -.30, 1], [-m * .12, -.02, 1], g), d: U.mix3([-m, -.18, -.1], [0, -.85, .45], g), pose: ['cup', 'press', g], anchor: 'palm', pole: h.dir(m * .8, -.5, -.3) }); }
      } else {
        h.body({ z: .125 }); const p = F.cook('well', 'tex_baked', { cook: 0 }, { mask: 'tex_mask' }).at(0, TOP, .70), u = t - 3.6, pt = Math.abs(Math.sin(u * 6.4)) * smooth(seg(u, .1, .35)); p.size(1, 1 - .02 * (1 - pt), 1); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [m * .085, C + .066 + .030 * pt, .690], f: h.dir(-m * .20, -.22, 1), d: h.dir(0, -1, -.25), pose: 'cup', anchor: 'palm', pole: h.dir(m * .8, -.5, -.3) }); }
      }
      S.fx.dust(t, 3.78, [0, TOP + .015, .74], { n: 9, r: .20, size: .030, alpha: .34, rise: .03, life: .55, seed: 4 });
    },
    cams: [
      [0, (S, t, l) => front(S, [0, TOP + .075, .46], { a: -.22, d: .88, h: .44, fov: 36, push: .06, l: l / 1.5 })],
      [1.5, (S, t) => eyes(S, [0, TOP + .02, lerp(.46, .60, smooth(seg(t, 1.6, 3.5)))], 50)],
      [3.6, (S, t, l) => front(S, [0, TOP + .050, .66], { a: .30, d: .74, h: .36, fov: 36, push: .06, l: l / 1.4 })],
    ],
    cues: [[.69, 'n_thud', { gain: .5 }], [.69, 'n_pat', { gain: .7, rate: .85 }], [1.35, 'n_press', { gain: .9 }], [1.95, 'n_cloth', { gain: .45, rate: .85 }], [2.15, 'n_press', { gain: .9, rate: 1.05 }], [2.85, 'n_press', { gain: .7, rate: .95 }], [3.64, 'n_pat', { gain: .5 }], [4.08, 'n_pat', { rate: 1.08 }], [4.57, 'n_pat', { rate: .95 }]],
  },
  {
    id: 'egg', name: 'ตอกไข่ ตีไข่แดง', dur: 4, speed: [[0, 1.25], [2.1, 1.3]], set: 'kitchen',
    act(S, t) {
      base(S, t); const B = [0, TOP, .47], Y = TOP + .0075; S.prop('steelbowl').at(B); const h = cook(S, { look: [0, TOP + .03, .47], face: 'down' });
      if (t < 2.1) {
        const op = E.io(seg(t, 1.05, 1.35)), up = E.io(seg(t, .80, 1.0)), tap = Math.abs(Math.sin(PI * seg(t, .15, .75) * 2)), e = [lerp(-.142, 0, up), TOP + lerp(.1305 + .034 * tap, .175, up), lerp(.46, .48, up)];
        if (t < 1.05) { S.prop('egg', 'eg').at(e[0], e[1] - .036, e[2]).rot(0, 0, .35 * (1 - up)).size(1.35); h.hand('R', { p: [e[0] - .026, e[1] - .006, e[2] + .006], f: h.dir(.42, -.52, .74), d: h.dir(.80, -.30, -.30), pose: 'hold', anchor: 'pinch3', pole: h.dir(-.8, -.4, -.3) }); rest(h, 'L', [.158, TOP + .085, .42], { pose: 'cup', d: [-.5, -1, 0] }); const k = E.io(seg(t, .80, 1.05)); if (k > 0) { const was = h.snap('L'); h.hand('L', { p: [e[0] + .026, e[1] - .006, e[2] + .006], f: h.dir(-.42, -.52, .74), d: h.dir(-.80, -.30, -.30), pose: 'hold', anchor: 'pinch3', pole: h.dir(.8, -.4, -.3) }).ease('L', was, k); } }
        else { const g = .048 * op + .006, r = 1.1 * op; S.prop('shell_a').at(e[0] - g, e[1], e[2]).rot(0, 0, PI / 2 + r * .62).size(1.42); S.prop('shell_b').at(e[0] + g, e[1], e[2]).rot(0, 0, -PI / 2 - r * .62).size(1.42); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [e[0] + m * (g + .024), e[1] - .004, e[2] + .006], f: h.dir(-m * .42, -.52, .74), d: h.dir(-m * .80, -.30, -.30), pose: 'hold', anchor: 'pinch3', pole: h.dir(m * .8, -.4, -.3) }); }
          const f = E.in(seg(t, 1.18, 1.45)), ln = 1 - Math.abs(f * 2 - 1), q = seg(t, 1.42, 1.55); S.prop('yolk').at(0, lerp(e[1] - .030, Y, f), .475).size(1.3 * lerp(.62, 1, q), 1.3 * (1 + .8 * ln + .25 * A.thump(t, 1.45, 1, 8) * Math.sin((t - 1.45) * 40)), 1.3 * lerp(.62, 1, q)); }
      } else {
        const a = t * 13, R = .042, tip = [R * Math.cos(a), TOP + .010, .47 + R * Math.sin(a)], q = A.aimTool(S.prop('whisk'), tip, [-.60 - .08 * Math.cos(a), .78, -.42 - .08 * Math.sin(a)], .122, 1.22); S.prop('eggwash').at(0, TOP + .0135, .47).size(1.02 + .012 * Math.sin(a), 1, 1.02 + .012 * Math.cos(a)); S.grab(h, 'R', q, 'whisk', { pole: h.dir(-.8, -.4, -.3) }); h.hand('L', { p: [.146, TOP + .088, .455], f: h.dir(-.42, -.30, .86), d: h.dir(-.70, -.70, .0), pose: 'hold', anchor: 'grip', pole: h.dir(.8, -.5, -.2) }); S.fx.sizzle(t, [0, TOP + .02, .47], .05, .35, { color: [1, .85, .35], h: .03 });
      }
    },
    cams: [
      [0, (S, t, l) => front(S, [lerp(-.056, -.006, E.io(seg(t, .72, 1.12))), TOP + .130, .45], { a: -.10, d: .98, h: .50, fov: 35, push: .10, l: l / 2.1 })],
      [2.1, (S, t) => eyes(S, [0, TOP + .02, .475], 42)],
    ],
    cues: [[.44, 'n_eggtap', { gain: .8 }], [.74, 'n_eggtap', { rate: .97 }], [1.03, 'n_crack'], [1.44, 'n_plop'], [2.1, 'n_whisk', { dur: 1.9 }]],
  },
  {
    id: 'wash', name: 'ทาไข่', dur: 4, speed: 1.45, set: 'kitchen',
    act(S, t) {
      base(S, t); const k = seg(t, .3, 3.8), h = cook(S, { x: -.04, look: [0, TOP + .08, .50], face: 'down' }); raw(S, { coat: k }); const a = t * 9.6, th = .95 * Math.sin(a * .5), x = lerp(-.125, .125, k), tip = [x + .012 * Math.sin(a), W[1] + .050 + .060 * Math.cos(th), .50 + .068 * Math.sin(th)], br = A.aimTool(S.prop('brush'), tip, [-.50, .72, -.48], .104, .3 * Math.sin(a * .5)); S.grab(h, 'R', br, 'brush', { pole: h.dir(-.8, -.5, -.3) });
      S.prop('bowl_yellow', 'by').at(.30, TOP, .44); S.prop('eggwash').at(.30, TOP + .022, .44).size(.80, 1, .80); rest(h, 'L', [.236, TOP + .045, .39]);
    },
    cams: [
      [0, (S, t) => eyes(S, [lerp(-.105, -.050, seg(t, .3, 2)), TOP + .05, .500], 52)],
      [2, (S, t, l) => front(S, [0, TOP + .085, .47], { a: -.24, d: .74, h: .34, fov: 36, push: .08, l: l / 2 })],
    ],
    cues: [.33, .98, 1.64, 2.29, 2.95].map((x, i) => [x, 'n_brush', { rate: .84 + .06 * (i % 2) }]),
  },
  {
    id: 'score', name: 'กรีดลาย', dur: 4, speed: 1.25, set: 'kitchen',
    act(S, t) {
      base(S, t); const b = t < 2 ? 0 : 1, q = S.food.scoreAt(b, clamp((t - b * 2 - .06) / .385, 0, 4.999)), h = cook(S, { x: -.06, look: [0, TOP + .08, .50], face: 'focus' }); raw(S, { coat: 1, score: q.score });
      const dn = smooth(clamp(q.p[2] / .052)), kn = A.aimTool(S.prop('knife'), [q.p[0], q.p[1] + W[1] + .001 + q.lift, q.p[2] + W[2]], b ? [-.50, .44, -.74] : U.mix3([-.60, .74, -.30], [-.50, .84, -.20], dn), .219, 0);      // ด้ามเอนไปทางแขน ข้อมือจึงตรง  ปลายจังหวะตั้งมีดชันขึ้นตามความโค้ง ใบไม่ตัดผ่านเนื้อก้อน
      S.grab(h, 'R', kn, 'knifeTip', { pole: h.dir(-.8, -.5, -.3) }); rest(h, 'L', [.232, TOP + .020, .42]);
    },
    cams: [
      [0, (S, t, l) => front(S, [-.012, TOP + .135, .48], { a: .16, d: .78, h: .44, fov: 37, push: .06, l: l / 2 })],
      [2, (S, t) => eyes(S, [-.030, TOP + .04, .465], 45)],
    ],
    cues: Array.from({ length: 10 }, (_, i) => [.07 + (i % 5) * .385 + (i > 4 ? 2 : 0), 'n_scratch', { rate: .96 + .06 * (i % 3) }]),
  },
  {
    id: 'flake', name: 'โรยเกลือเกล็ด', dur: 2.5, speed: 1.25, set: 'kitchen',
    act(S, t) {
      base(S, t); const h = cook(S, { x: -.05, look: [0, TOP + .08, .50], face: 'smile' }); raw(S, { coat: 1, score: 1 }); const x = .085 * Math.sin(t * 3.6), top = (x, z) => { const dz = (z - .5) / .064, dx = Math.abs(x) / .132; return dx < 1 && Math.abs(dz) < 1 ? W[1] + .100 * Math.sqrt(Math.max(.02, 1 - dz ** 4 * .75)) : W[1] + .001; };
      S.fx.sprinkle(t, .1, 2.3, s => [.085 * Math.sin(s * 3.6), TOP + .30, .495], { n: 260, spreadX: .032, spreadZ: .045, ground: top, kind: 'grain', color: [1, 1, 1], size: .0034, len: 1.2, fall: .36 }); pinch(h, 'R', [x, TOP + .312 + .010 * Math.sin(t * 26), .495]); rest(h, 'L', [.232, TOP + .020, .42]);
    },
    cams: [[0, (S, t, l) => front(S, [0, TOP + .165, .46], { a: -.14, d: .84, h: .36, fov: 36, push: .10, l: l / 2.5 })]],
    cues: [[.40, 'n_salt', { dur: 2.05, rate: .9 }]],
  },
];
