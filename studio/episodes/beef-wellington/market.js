// องก์ 1: ตลาดเช้า (40 วินาที)
import * as U from '../../js/engine/util.js';
import { label } from '../../js/engine/overlay.js';
import * as A from '../../js/acting.js';
const { seg, smooth, lerp, clamp, E, kf, ease, arc, path } = U, PI = Math.PI;

/** เชฟตอนอยู่ตลาด: ยังไม่ใส่หมวก/ผ้ากันเปื้อน */
const chef = S => S.char('chef').show('hat', false).show('apron', false);
/** คนในตลาด */
function crowd(S, T, skip = '', { z1 = 3.4, z2 = -8.2, x1 = .95, x2 = -.75 } = {}) {
  if (!skip.includes('b')) S.char('butcher').at(-3.02, 0, .02, PI / 2).face('smile').body({ seed: 1.3 });
  if (!skip.includes('v')) S.char('veggie').at(3.02, 0, -.1, -PI / 2).face('smile').body({ seed: 2.1 });
  if (!skip.includes('k')) S.char('baker').at(-3.0, 0, -3.3, PI / 2).face('smile').body({ seed: .6 });
  const w = (k, x, z0, v, d) => { let z = z0 + v * T * d; const h = S.char(k); A.stroll(h, x, z, d > 0 ? 0 : PI, v * T, .72).face('smile'); return h; };
  if (!skip.includes('1')) w('w1', x1, z1, .62, -1);
  if (!skip.includes('2')) w('w2', x2, z2, .60, 1);
}
/** ของในตะกร้า ตามที่ซื้อมาแล้ว: n = จำนวนรายการ */
export const IN_BASKET = [
  ['beef_pack', 0, .075, .0, 1.35, 1, 0, 0], ['mushroom', -.12, .115, .06, .3, 1.1], ['mushroom', -.07, .13, .085, 1.2, 1.1], ['mushroom', -.13, .13, .0, 2.2, 1.1], ['garlic', .12, .115, .07, 0, 1], ['shallot', .075, .13, .09, 1, 1.1], ['shallot', .105, .13, .015, 2, 1.1],
  ['thyme', -.02, .165, -.02, .5, 1.2], ['rosemary', .03, .165, .03, 2.4, 1.1], ['pastry_roll', .0, .185, -.075, .06, .95], ['egg_tray', .07, .18, .04, .3, .72], ['bacon', -.08, .19, .03, -.2, .95], ['mustard_jar', -.14, .15, -.06, 0, 1.05], ['baguette', .02, .235, -.05, .12, .86, 0, .55],
];
export function fill(S, b, n, tag = 'q') { IN_BASKET.slice(0, n).forEach(([m, x, y, z, ry, s = 1, rx = 0, rz = 0], i) => { const p = S.prop(m, tag + i).at(x, y, z).rot(rx, ry, rz).size(s); b.o.add(p.o); }); }

const title = S => S.text((x, { t, w, h }) => {
  const a = E.back(seg(t, .9, 1.5)), o = 1 - smooth(seg(t, 3.35, 3.8)), y = -h * .24;
  if (a <= 0) return; x.globalAlpha = o;
  x.save(); x.translate(0, y); x.scale(a, a); x.rotate(-.035 * a);
  label(x, 'Beef', 0, -92, 176, { font: 'Fredoka', weight: 700, fill: '#fff8ea', stroke: '#c9392f', sw: 34, shadow: [0, 12, 'rgba(70,20,10,.35)'] });
  label(x, 'Wellington', 0, 78, 176, { font: 'Fredoka', weight: 700, fill: '#ffd766', stroke: '#c9392f', sw: 34, shadow: [0, 12, 'rgba(70,20,10,.35)'] });
  x.restore();
  const b = E.back(seg(t, 1.4, 1.9)); if (b > 0) { x.save(); x.translate(0, y + 232); x.scale(b, b); x.fillStyle = '#c9392f'; x.beginPath(); x.roundRect(-265, -46, 530, 92, 46); x.fill(); label(x, 'จากตลาด…สู่จาน', 0, 3, 54, { weight: 500, fill: '#fff8ea' }); x.restore(); }
});

export const market = [
  // 1) เปิดเรื่อง: เครนลงมาเห็นทั้งตลาด + ชื่อเรื่อง
  {
    id: 'open', name: 'เปิดเรื่อง', dur: 4, set: 'market',
    act(S, t) { crowd(S, t, '', { z1: -.6, x1: 1.15 }); const d = .82 * t, h = A.stroll(chef(S), .05, -5.2 + d, 0, d, .8).face('happy'); fill(S, A.basketSide(S, h, t), 0); S.shadowBox([0, 1, -2.5], 8.5); title(S); },
    cams: [[0, (S, t) => { const k = E.io(t / 4.2); S.camera(path(t, [[-.6, [2.7, 5.9, 9.9]], [.6, [2.2, 5.0, 8.4]], [1.5, [1.65, 3.7, 6.7]], [2.5, [1.1, 2.2, 5.3]], [4.3, [.65, 1.62, 3.3]]]), [lerp(-.5, -.05, k), lerp(1.3, 1.2, k), -4.5], lerp(54, 44, k), { hand: .1 }); }]],
    cues: [[0, 'amb_market', { dur: 40, gain: .5 }], [.2, 'birds', { gain: .5 }], [.95, 'pop'], [1.1, 'sparkle', { gain: .6 }], [1.45, 'pop', { rate: 1.3 }]],
  },
  // 2) เดินยิ้มถือตะกร้า หันมาโบกมือ
  {
    id: 'stroll', name: 'เดินตลาด', dur: 4, set: 'market',
    act(S, t) {
      crowd(S, t + 4); const d = .82 * t, z = -3.4 + d, h = A.stroll(chef(S), 0, z, 0, d, .8), k = U.pulse(t, 1.5, 3.4, .25); fill(S, A.basketSide(S, h, t), 0);
      h.face(t < 1.4 ? 'smile' : 'happy').body({ head: [0, .28 * Math.sin(t * 1.5) * (1 - k), .05 * Math.sin(t * 6.3)] });
      A.during(h, 'R', t, 1.5, 3.45, () => A.wave(h, 'R', t, 1), .30); if (t < 2.4) h.lookAt([Math.sin(t * 1.7) * 3, 1.2, z + 2.4], .55 * (1 - k)); S.shadowBox([0, 1, z], 3.2);
    },
    cams: [
      [0, (S, t) => S.camera([.18, 1.12, -3.4 + .82 * t + 2.25], [0, 1.02, -3.4 + .82 * t], 40, { aperture: .02, hand: .5 })],
      [2.5, (S, t) => S.camera([-1.15, .62, -3.4 + .82 * t + 1.62], [.02, .94, -3.4 + .82 * t], 46, { aperture: .016, hand: .5 })],
    ],
    cues: [...[0, .5, 1, 1.5, 2, 2.5, 3, 3.5].map((x, i) => [x + .02, 'step', { rate: 1 + .06 * (i % 2), gain: .55 }]), [1.7, 'pop', { rate: 1.5, gain: .5 }]],
  },
  // 3) FPV ดูรายการของที่ต้องซื้อ
  {
    id: 'list', name: 'ดูรายการซื้อของ', dur: 4, set: 'market',
    act(S, t) {
      crowd(S, t + 9, 'b'); const d = .6 * Math.min(t, 3.2), h = A.stroll(chef(S), -.1, 2.6 - d, PI, d, .62), k = E.back(seg(t, .15, .65)), dn = E.in(seg(t, 3.45, 3.9));
      const L = S.prop('list_paper'), y = lerp(.80, 1.18, k) - dn * .4, p = h.local(.035, y, .44); L.at(p).rot(PI / 2 - .42 + Math.sin(t * 2.4) * .015, PI, .03 + Math.sin(t * 1.9) * .02, 'YXZ');
      h.hand('L', { p: L.world(.050, .002, .052), f: h.dir(-.55, .75, .35), d: h.dir(0, .35, 1), pose: 'pinch', anchor: 'tip' });
      const tz = kf(t, [[1, -.058], [1.5, -.036], [2, -.014], [2.5, .030], [3, .072]], 'io'), tap = Math.abs(Math.sin((t - 1) * 2 * PI)) * (t > .9 && t < 3.1 ? 1 : 0), sl = E.io(seg(t, 3.1, 3.4)) + 1 - E.out(seg(t, .55, .95));
      if (t > .55 && t < 3.4) h.hand('R', { p: L.world(-.052 - .010 * tap - .12 * sl, .010 + tap * .020, tz + .06 * sl), f: h.dir(.86, .34, .30), d: h.dir(.10, -.50, .86), pose: 'point', anchor: 'tip', pole: [-.8, -.6, -.1] });
      S.butcher = S.char('butcher').at(-3.02, 0, .02, PI / 2).face('smile'); S.shadowBox([0, 1, 1.2], 3);
    },
    cams: [[0, (S, t) => { const h = S.chars.chef, e = h.local(.02, 1.12, .6), k = E.io(seg(t, 3.3, 3.95)); S.fpv(h, [e.x - 1.4 * k, e.y + .02 * k, e.z], 56, { aperture: .03, focus: lerp(.32, 2.4, k), back: -.04, up: .30, bob: 1.6 }); }]],
    cues: [[.1, 'paper'], ...[1, 1.5, 2, 2.5, 3].map((x, i) => [x, 'tick', { rate: 1 + i * .12 }]), [3.4, 'whoosh', { gain: .4 }]],
  },
  // 4) ร้านเนื้อ
  {
    id: 'butcher', name: 'ซื้อเนื้อสันใน', dur: 8, set: 'market',
    act(S, t) {
      crowd(S, t + 13, 'b2'); const b = S.char('butcher').at(-3.0, 0, .02, PI / 2), h = chef(S).at(-1.44, 0, .02, -PI / 2), eye = [-1.6, 1.25, .02];
      // คนขายยกเนื้อก้อนงามมาโชว์ ห่อ แล้วส่งให้
      if (t > 4.5 && t < 6) b.visible = false;
      const up = E.back(seg(t, 1.1, 1.7)), pk = t >= 3.0, give = E.io(seg(t, 3.2, 3.9)), took = E.io(seg(t, 4.0, 4.5));
      b.face(t < 1 ? 'smile' : t < 6 ? 'happy' : 'joy').lookAt(eye, .8).body({ hy: .01 * Math.sin(t * 6.28), chest: [.05, 0, .05 * Math.sin(t * 3.14)] });
      if (t < 4.5) {
        const p = [lerp(-2.52, -2.20, give) + .55 * took, lerp(.80, .96, up) - (t > 2.7 ? .09 * E.io(seg(t, 2.7, 3.0)) : 0) + .05 * took, .02];
        const o = pk ? S.prop('beef_pack').at(p[0], p[1] + .004, p[2]).rot(0, PI / 2, .02 * Math.sin(t * 9)) : S.prop('beef_whole', 'hero').at(p).rot(.05 * Math.sin(t * 5), PI / 2 + .10 * Math.sin(t * 3), 0).size(1.12);
        if (t < 4.0) for (const s of ['L', 'R']) { const k = s === 'L' ? -1 : 1; b.hand(s, { p: [p[0] - .01, p[1] - .012, p[2] + k * .085], f: b.dir(0, .1, 1), d: [0, 1, 0], pose: 'cup', anchor: 'palm' }); }
        if (t > 3.0 && t < 3.25) S.fx.puff(t, 3.0, p, { r: .2, size: .06 });
        if (t > 3.5) for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, r = 1 - E.out(seg(t, 3.5, 3.98)); h.hand(s, { p: [p[0] + .012 + .46 * r, p[1] + .04 - .26 * r, p[2] + k * (.125 + .10 * r)], f: h.dir(-k * .25, 0, 1), d: h.dir(-k, 0, .1), pose: 'cup', anchor: 'palm' }); }
        else if (t < 2) {
          h.hand('R', { p: h.local(-.14, .98, .42), f: h.dir(.05, .05, 1), d: h.dir(.4, -1, 0), pose: 'point' }); const a = h.snap('R');
          h.hand('R', { p: h.local(-.21, .60, .10), f: h.dir(0, -1, .22), d: h.dir(1, 0, .1), pose: 'relax' }).ease('R', a, E.io(seg(t, 1.05, 1.40))); A.basketSide(S, h, t, { swing: 0 });
        }
      } else if (t < 6) {
        // กอดเนื้อ ตาเป็นประกาย
        const p = h.local(.0, .74 + .012 * Math.sin(t * 12.56), .21), o = S.prop('beef_pack').at(p).rot(.35, -PI / 2, 0); h.face('stars').body({ hy: .01 * Math.abs(Math.sin(t * 6.28)), head: [0, 0, .09 * Math.sin(t * 6.28)] });
        for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; h.hand(s, { p: h.local(k * .10, .775, .285), f: h.dir(-k * .8, .25, .45), d: h.dir(-k * .25, 0, -1), pose: 'cup', anchor: 'palm' }); }
        S.fx.sparkle(t, h.local(0, .92, .24), .30, { n: 14, size: .035 });
      } else {
        // ใส่ตะกร้า
        const k = E.io(seg(t, 6.35, 6.95)), dn = E.in(seg(t, 6.95, 7.15)), bp = h.local(.05, .60, .40), b2 = S.prop('basket').at(bp).rot(0, -PI / 2, 0); fill(S, b2, 0);
        const a = h.local(-.10, .98, .34), z = [bp.x, bp.y + lerp(.30, .075, dn), bp.z], pos = U.arc([a.x, a.y, a.z], z, .05, k); const q = S.prop('beef_pack').at(pos).rot(0, -PI / 2 + .18 * (1 - k), 0);
        const rel = E.io(seg(t, 7.1, 7.5)), hp = [pos[0], Math.max(pos[1] + .055, bp.y + .22) + .12 * rel, pos[2]]; h.hand('R', { p: [hp[0], hp[1] + .01, hp[2]], f: h.dir(.45, -.55, .7), d: h.dir(.1, -1, -.2), pose: rel > .3 ? 'open' : 'claw', anchor: 'palm' });
        h.hand('L', { p: b2.world(.17, .165, 0), f: h.dir(-.2, -.3, 1), d: h.dir(-1, 0, 0), pose: 'grip' });
        if (t > 7.1) S.fx.burst(t, 7.12, [bp.x, bp.y + .2, bp.z], { n: 12, r: .2 });
        if (t > 6.2) A.wave(b, 'R', t, 1);
      }
      S.shadowBox([-2.0, 1, 0], 2.6); S.lamp.position.set(-2.3, 1.75, 0); S.lamp.intensity = .9; S.lamp.distance = 3;
    },
    cams: [
      [0, (S, t) => { S.chars.chef.face('happy').lookAt([-2.6, .95, .3], .8); S.camera([.72 - .16 * t, 1.34, 1.66 - .08 * t], [-2.16, 1.0, .02], 42, { aperture: .014 }); }],
      [2, (S, t, l) => S.fpv(S.chars.chef, [-2.55, lerp(1.0, .93, smooth(l / 1.6)), .02], 60, { aperture: .010, up: .15, back: -.02 })],
      [4.5, (S, t, l) => S.camera([-2.88, .97, .20 - .14 * l], [-1.44, .975, .02], 46, { aperture: .026 })],
      [6, (S, t) => S.fpv(S.chars.chef, [-1.95, .66, .0], 62, { aperture: .008 })],
    ],
    cues: [[.3, 'hop', { gain: .5 }], [1.1, 'whoosh', { gain: .5 }], [1.6, 'sparkle', { gain: .7 }], [3.0, 'paper'], [3.02, 'puff'], [3.95, 'hop', { rate: 1.2 }], [4.5, 'sparkle'], [4.52, 'chime'], [6.4, 'whoosh', { gain: .4 }], [7.12, 'plop']],
  },
  // 5) ร้านผัก: เก็บเห็ด ดมสมุนไพร
  {
    id: 'veg', name: 'เลือกเห็ดและผัก', dur: 8, set: 'market',
    act(S, t) {
      crowd(S, t + 21, 'v1'); const v = S.char('veggie').at(3.0, 0, -.45, -PI / 2).face(t > 2.5 ? 'happy' : 'smile'), h = chef(S).at(1.36, 0, -.70, PI / 2); v.lookAt([1.5, 1.2, -.62], .8); if (t > 1.5 && t < 5) v.visible = false;
      const bp = h.local(.27, .52, .22);
      if (t < 2.5) {
        // หยิบเห็ดทีละดอกตามจังหวะ
        const b = S.prop('basket').at(bp).rot(0, .15, 0); fill(S, b, 1); h.hand('L', { p: b.world(0, .315, 0), f: h.dir(-.35, -1, .25), d: h.dir(0, .25, 1), pose: 'grip', pole: h.dir(.8, -.2, -.6) }); h.body({ spine: [.10, 0, 0], chest: [.08, 0, 0] }); h.face('happy').lookAt([1.85, .5, -.78], .9);
        const T0 = [.15, .85], src = [[1.84, .520, -.74], [1.93, .560, -.84], [1.80, .505, -.86]]; let hand = h.local(-.12, .86, .40), pose = 'open';
        T0.forEach((q, i) => {
          const a = src[i], u = t - q, dst = [bp.x + [-.02, .05, .0][i], bp.y + .155 + i * .012, bp.z + [.05, .02, -.05][i]]; if (u < -.05) return;
          const grab = E.io(seg(u, 0, .22)), go = E.io(seg(u, .26, .58)), m = S.prop('mushroom', 'pick' + i).size(1.25), pos = go > 0 ? arc(a, dst, .16, go) : a; m.at(pos).rot(go * 1.2, i * 2, go * .8);
          if (u < .62) { const st = i ? [bp.x, bp.y + .34, bp.z] : [hand.x, hand.y, hand.z]; const p = u < .26 ? U.mix3(st, [a[0], a[1] + .05, a[2]], grab) : [pos[0], pos[1] + .045, pos[2]]; hand = { x: p[0], y: p[1], z: p[2] }; pose = u > .18 && u < .55 ? 'pinch' : 'open'; }
          else if (i === 1 || t < T0[i + 1]) { hand = { x: dst[0] + .04, y: dst[1] + .12, z: dst[2] + .06 }; pose = 'open'; }
        });
if (t > 1.5) {
          const u = t - 1.5, k = E.back(seg(u, 0, .3)), p = h.local(-.17, lerp(.86, 1.02, k), .34), m = S.prop('mushroom', 'pick2').size(1.5).at([p.x, p.y, p.z]).rot(.25, h.p.ry + .6 * Math.sin(u * 5), .15); hand = m.world(0, .004, 0); pose = 'pinch';
          h.body({ spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, .10 * Math.sin(u * 6.28)] }).face('stars').lookAt([p.x, p.y, p.z], .55); S.fx.sparkle(t, [p.x, p.y + .02, p.z], .13, { n: 9, size: .026, k: seg(u, .15, .4) });
        }
        h.hand('R', { p: [hand.x, hand.y, hand.z], f: t > 1.5 ? h.dir(.30, .85, .30) : h.dir(.25, -.62, .75), d: t > 1.5 ? h.dir(.5, .2, -.8) : h.dir(.1, -.75, -.6), pose, anchor: 'tip' });
      } else if (t < 5) {
        // ดมไทม์
        const u = t - 2.5, k = E.io(seg(u, .1, .6)), s = U.pulse(u, .65, 2.2, .2), p = h.local(-.015, lerp(.90, .995, k), lerp(.34, .325, k)); for (let i = 0; i < 3; i++) { const q = S.prop(i < 2 ? 'thyme' : 'rosemary', 'sm' + i).at([p.x, p.y, p.z + (i - 1) * .012]).rot(0, PI + (i - 1) * .3, PI / 2 + .12 - (i - 1) * .16, 'YXZ').size(1.25); q.rot(0, h.p.ry + (i - 1) * .25, PI / 2 + (i - 1) * .22); }
        h.hand('R', { p: [p.x, p.y + .004, p.z], f: h.dir(.75, .45, .10), d: h.dir(.25, 0, -1), pose: 'pinch', anchor: 'tip' }); h.hand('L', { p: h.local(.13, .86, .30), f: h.dir(-.7, .55, .1), d: h.dir(-.2, .2, -1), pose: 'relax', anchor: 'palm' });
        h.face(u < .6 ? 'smile' : 'sniff').body({ head: [-.10 * s + .06 * (1 - k), 0, .04 * Math.sin(u * 5)], chest: [-.05 * s, 0, 0], squash: -.012 * s });
        if (u > .7) for (let i = 0; i < 5; i++) { const w = (u * .9 + i / 5) % 1, a = h.local(-.01 + .05 * Math.sin(w * 6 + i), 1.02 + w * .10, .33 - w * .07); S.fx.sprite('soft', [a.x, a.y, a.z], .022 + .03 * w, [.65, 1, .55], .30 * Math.sin(w * PI) * s, i, .3, i); }
        if (u > 1.6) h.face('bliss'); S.fx.sparkle(t, h.local(0, 1.15, .25), .34, { n: 8, size: .028, color: [.7, 1, .5], k: seg(u, 1.4, 1.9) });
      } else {
        // ของร่วงลงตะกร้าตามจังหวะ (มุมบน)
        const b = S.prop('basket').at(1.30, .30, -.62).rot(0, .15, 0); h.at(1.30, 0, -1.08, 0); fill(S, b, 3);
        const L = [['mushroom', 5.0], ['garlic', 5.5], ['shallot', 5.75], ['shallot', 6.0], ['thyme', 6.5], ['rosemary', 7.0]]; const it = [3, 4, 5, 6, 7, 8];
        L.forEach(([m, q], i) => { const [, x, y, z, ry, s = 1] = IN_BASKET[it[i]], u = t - q; if (u < 0) return; const k = seg(u, 0, .30), p = S.prop(m, 'd' + i); b.o.add(p.o); p.at(x * (1 + .6 * (1 - k)), y + .75 * (1 - k * k), z * (1 + .5 * (1 - k))).rot((1 - k) * 5, ry + (1 - k) * 3, 0); A.land(p, u - .30, .22, s); });
        const w = Math.max(...L.map(([, q]) => { const u = t - q - .3; return u > 0 ? Math.exp(-u * 12) : 0; })); b.size(1 + w * .02, 1 - w * .05, 1 + w * .02);
        for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; h.hand(s, { p: b.world(k * .185, .15, -.03), f: h.dir(-k * .1, -.25, 1), d: h.dir(-k, 0, 0), pose: 'hold', anchor: 'palm' }); }
      }
      S.shadowBox([1.8, .9, -.5], 2.0); S.lamp.position.set(2.0, 1.6, -.5); S.lamp.intensity = .5; S.lamp.distance = 2.6;
    },
    cams: [
      [0, (S, t) => S.fpv(S.chars.chef, [1.80, .52, -.72], 60, { aperture: .008 })],
      [1.5, (S, t, l) => S.camera([2.62 - .06 * l, 1.04, -.44], [1.38, .98, -.70], 46, { aperture: .022 })],
      [2.5, (S, t, l) => S.camera([2.78, 1.14, -.46 - .08 * l], [1.36, 1.05, -.70], 43, { aperture: .026 })],
      [5, (S, t, l) => S.camera([1.34, 1.62 - .05 * l, -.44], [1.30, .38, -.66], 40, { aperture: .006, roll: .05 * (l - 1.5) })],
    ],
    cues: [...[.4, 1.1].map((x, i) => [x, 'pop', { rate: 1 + .15 * i }]), ...[.72, 1.42].map(x => [x, 'plop', { rate: 1.3, gain: .7 }]), [1.55, 'pop', { rate: 1.5 }], [1.7, 'sparkle', { gain: .7 }], [3.15, 'sniff'], [3.9, 'sparkle', { gain: .7 }], ...[5, 5.5, 5.75, 6, 6.5, 7].map((x, i) => [x + .28, 'plop', { rate: 1 + .09 * i }])],
  },
  // 6) ร้านของแห้ง: แป้งพัฟ ไข่ แฮม มัสตาร์ด แล้วจ่ายเงิน
  {
    id: 'deli', name: 'ร้านของแห้ง', dur: 7, set: 'market',
    act(S, t) {
      crowd(S, t + 29, 'k2'); const b = S.char('baker').at(-3.0, 0, -3.3, PI / 2).face('smile').body({ hy: .008 * Math.sin(t * 12.56) }), h = chef(S).at(-1.44, 0, -3.3, -PI / 2); b.lookAt([-1.5, 1.2, -3.3], .8);
      if (t < 2.5) {
        // ของกระโดดลงตะกร้าเรียงจังหวะ
        const bp = h.local(-.02, .54, .37), K = S.prop('basket').at(bp).rot(0, -PI / 2, 0); fill(S, K, 9);
        const L = [['pastry_roll', 9, .1, [-2.20, .762, -3.12], 0], ['egg_tray', 10, .6, [-2.18, .762, -3.42], 0], ['bacon', 11, 1.1, [-2.24, .785, -3.27], 0], ['mustard_jar', 12, 1.6, [-2.22, .762, -3.56], 0]];
        L.forEach(([m, i, q, a]) => { const [, x, y, z, ry, s = 1, rx = 0, rz = 0] = IN_BASKET[i], u = t - q, w = K.world(x, y, z), k = seg(u, .12, .50), an = E.out(seg(u, 0, .12)) * (1 - seg(u, .12, .2)); const p = S.prop(m, 'j' + i); A.hop(p, a, [w.x, w.y, w.z], k, { h: .30, spin: [4, 3, 0], rot: [rx, -PI / 2 + ry, rz], s }); if (k <= 0) p.size(s * (1 + an * .12), s * (1 - an * .2), s * (1 + an * .12)).rot(0, PI / 2 + ry, 0); });
        for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; h.hand(s, { p: K.world(-k * .0 + 0, .15, 0).add(h.dir(k * .165, 0, 0)), f: h.dir(-k * .1, -.15, 1), d: h.dir(-k, 0, 0), pose: 'hold', anchor: 'palm' }); }
      } else if (t < 4.5) {
        // เหรียญลงถาด
        const tr = S.prop('coin_tray').at(-2.12, .742, -3.30), C = [[-.02, 2.7], [.026, 3.2], [-.004, 3.45], [.02, 3.7]];
        const aw = E.io(seg(t, 3.84, 4.28)), hp = [-2.12 + .015 * Math.sin(t * 6) + .26 * aw, .742 + .20 - .02 * Math.abs(Math.sin(t * 6.28)) + .10 * aw, -3.30 + .06 * aw]; h.hand('R', { p: hp, f: h.dir(.35, -.35, .9), d: h.dir(.1, -1, -.2), pose: ['pinch', 'relax', E.io(seg(t, 3.74, 3.96))], anchor: 'tip' });
        C.forEach(([o, q], i) => { const u = t - q; if (u < 0) return; const k = seg(u, 0, .22), y = .749 + i * .0042; S.prop('coin', 'c' + i).at(-2.12 + o * .8, lerp(.90, y, k * k) + (u > .22 ? .012 * Math.abs(Math.sin((u - .22) * 22)) * Math.exp(-(u - .22) * 11) : 0), -3.30 + (i % 2 ? .02 : -.018)).rot((1 - k) * 9, i, (1 - k) * 5); if (u > .2) S.fx.burst(t, q + .2, [-2.12, .77, -3.3], { n: 7, r: .10, size: .016, life: .5, seed: i }); });
      } else {
        // บ๊ายบาย
        const u = t - 4.5; h.at(-1.34, 0, -3.70, .35).lookAt([.6, 1.15, -2.6], .5); b.at(-2.86, 0, -3.02, PI / 2).lookAt([-1.3, 1.2, -3.5], .7);
        fill(S, A.basketSide(S, h, t, { swing: 0 }), 14); A.wave(h, 'R', t, 1); A.wave(b, 'L', t + .3, 1); h.face('joy').body({ hy: A.bounce(u, .5, .035) }); b.face('joy');
      }
      S.shadowBox([-2, .9, -3.3], 2.0); S.lamp.position.set(-2.1, 1.65, -3.3); S.lamp.intensity = .7; S.lamp.distance = 2.8;
    },
    cams: [
      [0, (S, t) => S.fpv(S.chars.chef, [-2.06, .70, -3.3], 66, { aperture: .006 })],
      [2.5, (S, t) => S.camera([-1.92, 1.22, -3.12], [-2.12, .78, -3.31], 32, { aperture: .012 })],
      [4.5, (S, t, l) => S.camera([.92 - .10 * l, 1.10, -3.10], [-2.0, .98, -3.47], 42, { aperture: .014 })],
    ],
    cues: [...[.12, .62, 1.12, 1.62].map((x, i) => [x, 'boing', { rate: 1 + .12 * i, gain: .7 }]), ...[.5, 1, 1.5, 2].map((x, i) => [x, 'plop', { rate: 1 + .1 * i }]), ...[2.92, 3.42, 3.67, 3.92].map((x, i) => [x, 'coin', { rate: 1 + .08 * i }]), [4.55, 'chime', { gain: .7 }], [4.6, 'pop']],
  },
  // 7) หิ้วของกลับบ้าน
  {
    id: 'home', name: 'กลับบ้าน', dur: 5, set: 'market', out: { type: 'iris', dur: .7, x: .5, y: .5 },
    act(S, t) {
      crowd(S, t + 36); const k = seg(t, 2.6, 3.0), d = .82 * Math.min(t, 2.9), z = -2.2 - d, turn = E.back(k), j = t > 3 ? A.bounce(t - 3, .5, .10) * (t < 4 ? 1 : 0) : 0; const h = chef(S);
      if (t < 2.9) A.stroll(h, .05, z, PI, d, .8); else h.at(.05, j, z, PI + PI * turn); if (t >= 2.6 && t < 2.9) h.at(.05, 0, z, PI + PI * turn);
      h.p.y = j; fill(S, A.basketSide(S, h, t, { swing: t < 2.9 ? 1 : 0 }), 14); if (t > 3) { A.pump(h, 'R', E.back(seg(t, 3, 3.3))); h.face('joy'); if (t > 3) S.fx.sparkle(t, [.05, 1.2, z], .55, { n: 14, size: .05, k: seg(t, 3, 3.3) }); }
      S.shadowBox([0, 1, z], 4.5);
    },
    cams: [[0, (S, t) => { const z = -2.2 - .82 * Math.min(t, 2.9); S.camera([.45, lerp(1.0, 1.15, t / 5), lerp(1.2, z + 2.75, E.io(seg(t, .2, 3.1)))], [.03, .95, z], lerp(50, 42, t / 5), { aperture: .010, hand: .4 }); }]],
    cues: [...[0, .5, 1, 1.5, 2, 2.5].map((x, i) => [x + .02, 'step', { rate: 1 + .06 * (i % 2), gain: .55 }]), [2.7, 'whoosh', { gain: .5 }], [3.0, 'boing'], [3.05, 'sparkle'], [3.5, 'boing', { rate: 1.2 }], [4.35, 'whoosh', { rate: .8 }]],
  },
];
