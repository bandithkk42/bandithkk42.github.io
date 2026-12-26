// กลับถึงครัว: วางตะกร้า เรียงวัตถุดิบ
import { U, A, seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU, PI, TOP, BT, slab, cook, table, front, eyes, rest, pinch, pile, HANDS, faces } from './common.js';
import piles from './piles.js';

/** ตะกร้าจ่ายตลาดปูผ้า  has = ของที่ซื้อมาแล้ว: b ขนมปัง a หน่อไม้ฝรั่ง l ผักกาด m เห็ด t มะเขือเทศ h สมุนไพร p ห่อเนื้อ   ของกองทับกันตามน้ำหนักจริง (piles.js) */
const CODE = { baguette: 'b', asparagus: 'a', lettuce: 'l', mushroom: 'm', tomato: 't', parcel: 'p' };
export function basket(S, key = 'bk', has = 'balmthp') {
  const b = S.prop('basket', key); b.o.add(S.prop('liner', 'cl' + key).at(0, 0, 0).o); b.goods = pile(S, has.includes('p') ? piles.basketFull : piles.basket, b, { key, only: (k, n) => has.includes(CODE[n]) });
  if (has.includes('h')) b.o.add(S.prop('herbs', 'hb' + key).at(.060, .1476, -.030).rot(-.70, 2.80, 0).o); return b;      // ช่อสมุนไพรเสียบพิงบนเห็ด (หาความสูงด้วย gapAlong)
}
const ITEMS = [   // ชื่อ, x, z, หมุน, ขนาด, ตะแคง   (มุมมองแม่ครัว: +x = ซ้ายของจอ)
  ['beef_raw', .005, .385, .05, .98], ['mushroom', .120, .497, .4, 1.12, 1.15], ['mushroom', .072, .508, 1.9, 1.05], ['mushroom', .127, .578, 2.6, 1.0], ['mushroom', .078, .560, 5.4, 1.1, 1.15],
  ['shallot', .012, .492, .3, 1, 1.35], ['shallot', -.063, .531, 1.9, 1, 1.35], ['garlic', .000, .578, .4, .95], ['thyme', -.140, .470, -.10, .62], ['mustard_jar', -.108, .560, -.4, 1],
  ['butter', .100, .640, .25, .85], ['egg', .010, .650, .6, 1.02, 1.45], ['egg', -.037, .642, 2, 1.02, 1.45], ['asparagus', -.136, .651, .20, 1.02], ['asparagus', -.142, .671, .17, 1.02], ['asparagus', -.133, .691, .21, 1.02],
];
export const start = [
  {
    id: 'home', name: 'กลับถึงครัว', dur: 3.5, speed: 1.25, set: 'kitchen',
    act(S, t) {
      table(S, t, { hide: ['stove', 'salt', 'pepper', 'red'] }); const dn = E.io(seg(t, .15, .95)), h = cook(S, { x: 0, z: .02, look: [0, TOP + .2, .45], w: .6, lean: .03 + .10 * dn * (1 - smooth(seg(t, 1.3, 1.9))), face: faces(t, [[0, 'smile'], [1.6, 'happy']]) }), b = basket(S).at(0, lerp(.97, TOP, dn), .44).rot(0, .12, 0).size(.86);
      for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1, w = b.world(m * .188, .085, -.02); h.hand(q, { p: w, f: h.dir(-m * .22, -.40, 1), d: h.dir(-m * .90, .20, 0), pose: 'cup', anchor: 'palm', pole: h.dir(m * .8, -.5, -.3), touch: { on: b, palm: 1 } }); if (t > 1.2) { const was = h.snap(q), up = .022 * Math.sin(PI * seg(t, 1.2, 1.75)); was.p.y += up; rest(h, q, [m * .255, TOP + .018 + up, .34]); h.ease(q, was, E.io(seg(t, 1.2, 1.75))); } }
      if (t > 1.9) h.body({ head: [0, 0, .05 * Math.sin(t * 2.4)] }); S.shadowBox([0, 1.02, .38], .72); S.light([-.85, .9, .6]);
    },
    cams: [[0, (S, t, l) => front(S, [0, TOP + .30, .28], { a: -.12, d: 1.42, h: .50, fov: 39, push: .10, l: l / 3.5 })]],
    cues: [[-.35, 'amb_home', { dur: 142.6 }], [.90, 'n_thud', { gain: .8 }], [.92, 'n_creak', { gain: .8 }], [1.35, 'n_cloth', { gain: .5 }]],
  },
  {
    id: 'lay', name: 'เรียงวัตถุดิบ', dur: 3, speed: [[0, 1.4], [1.75, 1]], set: 'kitchen',
    act(S, t) {
      table(S, t, { hide: ['stove', 'salt', 'pepper', 'red', 'garlic'] }); S.prop('slab').at(0, TOP, .515).size(1.0, .55, 1.30); const Y = TOP + .0231, h = cook(S, { look: [0, TOP, .5], face: 'down' });
      ITEMS.forEach(([k, x, z, r, s, tilt = 0], i) => S.sit(S.prop(k, 'it' + i).at(x, Y, z).size(s).rot(tilt, r, 0), Y));      // ทุกชิ้นแตะเขียงพอดี ไม่ว่าจะตั้งหรือตะแคง
      // สองมือวางเนื้อลงเขียง แล้วถอยออกให้เห็นของครบ
      const dn = E.io(seg(t, .05, .85)), b = S.items.it0; S.sit(b.at(.005, Y, lerp(.30, .385, dn)).rot(-.25 * (1 - dn), .05, 0), Y + .15 * (1 - dn));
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
