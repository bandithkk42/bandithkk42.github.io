// กลับถึงครัว: วางตะกร้า เรียงวัตถุดิบ
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, slab, cook, table, front, eyes, rest, pinch, HANDS, faces } from './common.js';

/** ตะกร้าจ่ายตลาด  has = ของที่ซื้อมาแล้ว: b ขนมปัง a หน่อไม้ฝรั่ง l ผักกาด m เห็ด t มะเขือเทศ h สมุนไพร p ห่อเนื้อ */
export function basket(S, key = 'bk', has = 'balmthp') {
  const b = S.prop('basket', key), add = (g, n, k, p, r, s = 1) => { if (has.includes(g)) b.o.add(S.prop(n, k + key).at(...p).rot(...r).size(s).o); };
  b.o.add(S.prop('towel', 'cl' + key).at(0, .104, 0).rot(0, .05, 0).size(.86, .9, .86).o);      // ผ้ารองก้น: ของในตะกร้าวางกองบนผ้า ไม่ลอย
  const p = has.includes('p'); add('b', 'baguette', 'bg', [-.135, .20, -.02], [.25, .3, 1.95]); add('a', 'asparagus', 'a1', [.085, .205, .045], [0, .4, 1.05], 1.25); add('a', 'asparagus', 'a2', [.098, .200, .030], [0, .2, 1.15], 1.25); add('a', 'asparagus', 'a3', [.072, .202, .060], [0, .6, .98], 1.25); add('l', 'lettuce', 'lt', p ? [.015, .095, -.062] : [.02, .100, -.040], [0, 1, 0], p ? 1.05 : 1.15);
  add('m', 'mushroom', 'm1', [-.040, .121, .085], [.2, .3, .1], 1.1); add('m', 'mushroom', 'm2', [.018, .118, .098], [-.1, 1.3, -.2], 1.1); add('m', 'mushroom', 'm3', [-.012, .150, .068], [.1, 2.3, .15], 1.1); add('t', 'tomato', 't1', [-.100, .117, .060], [.1, 0, 0]); add('t', 'tomato', 't2', [.115, .120, -.03], [0, 1, .1]);
  add('h', 'herbs', 'hb', [-.055, .150, -.075], [-.3, .5, .2], 1.1); add('p', 'parcel', 'pc', [.030, .134, -.005], [.24, .16, -.06], .86); return b;
}
const ITEMS = [   // ชื่อ, x, z, หมุน, ขนาด, ตะแคง, ยก   (มุมมองแม่ครัว: +x = ซ้ายของจอ)
  ['beef_raw', .005, .385, .05, .98], ['mushroom', .120, .497, .4, 1.12, 1.15, .018], ['mushroom', .072, .508, 1.9, 1.05], ['mushroom', .127, .578, 2.6, 1.0], ['mushroom', .078, .560, 5.4, 1.1, 1.15, .018],
  ['shallot', .012, .492, .3, 1, 1.35, .017], ['shallot', -.063, .531, 1.9, 1, 1.35, .017], ['garlic', .000, .578, .4, .95], ['thyme', -.140, .470, -.10, .62], ['mustard_jar', -.108, .560, -.4, 1],
  ['butter', .100, .640, .25, .85], ['egg', .010, .650, .6, 1.02, 1.45, .0195], ['egg', -.037, .642, 2, 1.02, 1.45, .0195], ['asparagus', -.136, .655, .20, 1.02], ['asparagus', -.141, .672, .12, 1.02], ['asparagus', -.131, .688, .26, 1.02],
];
export const start = [
  {
    id: 'home', name: 'กลับถึงครัว', dur: 3.5, speed: 1.25, set: 'kitchen',
    act(S, t) {
      table(S, t, { hide: ['stove', 'salt', 'pepper', 'red'] }); const dn = E.io(seg(t, .15, .95)), h = cook(S, { x: 0, z: .02, look: [0, TOP + .2, .45], w: .6, lean: .03 + .06 * dn * (1 - seg(t, 1.4, 1.9)), face: faces(t, [[0, 'smile'], [1.6, 'happy']]) }), b = basket(S).at(0, lerp(.97, TOP, dn), .44).rot(0, .12, 0).size(.86);
      for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1, w = b.world(m * .188, .085, -.02); h.hand(q, { p: w, f: h.dir(-m * .28, -.05, 1), d: h.dir(-m * .90, .20, 0), pose: 'cup', anchor: 'palm', pole: h.dir(m * .8, -.5, -.3), touch: { on: b, palm: 1 } }); if (t > 1.2) { const was = h.snap(q); rest(h, q, [m * .255, TOP + .018, .34]); h.ease(q, was, E.io(seg(t, 1.2, 1.75))); } }
      if (t > 1.9) h.body({ head: [0, 0, .05 * Math.sin(t * 2.4)] }); S.shadowBox([0, 1.02, .38], .72); S.light([-.85, .9, .6]);
    },
    cams: [[0, (S, t, l) => front(S, [0, TOP + .30, .28], { a: -.12, d: 1.42, h: .50, fov: 39, push: .10, l: l / 3.5 })]],
    cues: [[-.35, 'amb_home', { dur: 142.6 }], [.90, 'n_thud', { gain: .8 }], [.92, 'n_creak', { gain: .8 }], [1.35, 'n_cloth', { gain: .5 }]],
  },
  {
    id: 'lay', name: 'เรียงวัตถุดิบ', dur: 3, speed: [[0, 1.4], [1.75, 1]], set: 'kitchen',
    act(S, t) {
      table(S, t, { hide: ['stove', 'salt', 'pepper', 'red', 'garlic'] }); S.prop('slab').at(0, TOP, .515).size(1.0, .55, 1.30); const Y = TOP + .0235, h = cook(S, { look: [0, TOP, .5], face: 'down' });
      ITEMS.forEach(([k, x, z, r, s, tilt, up], i) => { const p = S.prop(k, 'it' + i).at(x, Y, z).size(s); if (tilt) { p.rot(tilt, r, 0, 'YXZ'); p.o.position.y += up; } else p.rot(0, r, 0); });
      // สองมือวางเนื้อลงเขียง แล้วถอยออกให้เห็นของครบ
      const dn = E.io(seg(t, .05, .85)), b = S.items.it0; b.at(.005, Y + .15 * (1 - dn), lerp(.30, .385, dn)).rot(-.25 * (1 - dn), .05, 0);
      for (const q of ['L', 'R']) {
        const m = q === 'L' ? 1 : -1, w = b.world(m * .104, .046, .004); h.hand(q, { p: w, f: h.dir(-m * .34, -.30, 1), d: h.dir(-m * .92, -.42, 0), pose: { ...HANDS.cup, th: [.10, -.22, .12, .22] }, anchor: 'palm', pole: h.dir(m * .8, -.5, -.3), touch: { on: b, palm: 1 } });
        if (t > .90) { const was = h.snap(q), up = .075 * Math.sin(PI * seg(t, .92, 1.75)); was.pose = [was.pose, 'relax', smooth(seg(t, .90, 1.15))]; was.p.y += up; rest(h, q, [m * .285, TOP + .02 + up, .345]); h.ease(q, was, E.io(seg(t, 1.0, 1.75))); }      // กางนิ้ว ยกข้ามเนื้อ แล้วค่อยถอยออก
      }
      S.shadowBox([0, .92, .46], .60); S.light([-.95, .9, .6]);
    },
    cams: [[0, (S, t) => eyes(S, [0, TOP, .515], 50)]],
    cues: [[.82, 'n_pat', { gain: .7, rate: .9 }], [1.1, 'n_cloth', { gain: .5 }]],
  },
];
