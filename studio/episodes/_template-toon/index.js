// ตอนตัวอย่าง (12 วินาที): แบบการ์ตูนหัวโต (แบบอนิเมะอยู่ที่ _template) คัดลอกโฟลเดอร์นี้เป็น episodes/<ชื่อตอน>/ แล้วแก้เป็นเรื่องใหม่
//   ดูตัวอย่างเต็ม ๆ ได้ที่ episodes/beef-wellington/
//   กติกาเดียวที่ต้องจำ: ทุกอย่างคิดจากเวลา t เท่านั้น ห้ามจำค่าจากเฟรมก่อน (เฟรมไหนก็ถ่ายเดี่ยว ๆ ได้)
import * as U from '../../js/engine/util.js';
import * as A from '../../js/acting.js';
import { K } from '../../js/sets.js';
import { label } from '../../js/engine/overlay.js';
const { seg, lerp, E } = U, TOP = K.TOP;      // seg(t, เริ่ม, จบ) = 0..1, E.io/E.out/E.back = ความนุ่ม

export default {
  id: '_template-toon', title: 'ชื่อคลิปใหม่', short: 'ตัวอย่าง', bpm: 120, music: null,      // 120 BPM: ตัดภาพทุก .5 วินาทีจะตรงจังหวะ · มีเพลงแล้วลบ music: null ออก (เกมจะใช้ music.mp3 ในโฟลเดอร์ตอน)
  load: { sets: ['kitchen'], chars: { chef: 'chef' }, models: ['goods', 'props', 'wellington'] },
  scenes: [
    // ฉาก 1: เชฟทักทาย (กล้องหันหาเชฟ)
    {
      id: 'hello', name: 'ทักทาย', dur: 4, set: 'kitchen', clock: 9.5, in: { type: 'fade', dur: .4 },
      act(S, t) {
        const h = S.char('chef').at(0, 0, .03, 0).face('happy'); A.groove(h, S.T);
        for (const q of ['L', 'R']) A.restHand(h, q, [q === 'L' ? .27 : -.27, TOP + .022, .30]);      // มือซ้ายของเชฟอยู่ฝั่ง +x
        A.during(h, 'R', t, .4, 3.0, () => A.wave(h, 'R', t));      // โบกมือช่วง .4-3 วินาที เข้า-ออกนุ่มเอง
        S.prop('board').at(0, TOP, .48);
        for (let i = 0; i < 3; i++) A.land(S.prop('tomato', 'tom' + i).at(-.10 + i * .10, TOP + .024 + .5 * (1 - E.in(seg(t, .2 + i * .25, .6 + i * .25))), .48), t - (.6 + i * .25));
        S.text((x, { w, h: H }) => { const k = E.back(seg(t, .6, 1.0)) * (1 - seg(t, 3.5, 3.8)); if (k > 0) label(x, 'ชื่อคลิป', 0, -H * .30, 150, { fill: '#fff', stroke: '#c9392f', sw: 34, scale: k }); });
      },
      cams: [[0, (S, t, l) => S.camera([.25 - .05 * l, 1.15, 2.05], [0, 1.02, .1], 46, { aperture: .012 })]],
      cues: [[.6, 'plop'], [.85, 'plop', { rate: 1.1 }], [1.1, 'plop', { rate: 1.2 }], [.6, 'pop'], [1.6, 'chime']],
    },
    // ฉาก 2: หั่นมะเขือเทศ (มุมมองบุคคลที่หนึ่ง แล้วตัดไปมุมข้าง)
    {
      id: 'chop', name: 'หั่น', dur: 4, set: 'kitchen', clock: 9.6,
      act(S, t) {
        const h = A.cookStance(S, { look: [0, .78, .5], w: .8 }).face('focus'), [up, hit] = A.chop(t, .25), x = lerp(-.05, .06, seg(t, 0, 4)); S.prop('board').at(0, TOP, .46);
        S.prop('tomato').at(.02, TOP + .024, .46).size(1.3); const kn = A.aimTool(S.prop('knife'), [x, TOP + .06 + .06 * up, .55], [-.16, .10 + .26 * up, -1], .215); S.grab(h, 'R', kn, 'knife', { pole: [-.7, -.4, -.4] });      // พร็อพขยับก่อน แล้วมือตามไปจับ
        h.hand('L', { p: [.11, TOP + .075, .45], f: h.dir(-.62, -.42, .75), d: h.dir(-.55, -.65, -.15), pose: 'claw', anchor: 'palm' }); S.shake = .08 * hit; S.shadowBox([0, .85, .4], .9);
      },
      cams: [[0, S => S.fpv(S.chars.chef, [0, .765, .52], 54, { aperture: .010 })], [2, (S, t, l) => S.camera([-.46 + .05 * l, 1.0, 1.16], [0, .90, .36], 41, { aperture: .014 })]],
      cues: Array.from({ length: 15 }, (_, i) => [.125 + i * .25, 'chop']),
    },
    // ฉาก 3: จบด้วยท่าดีใจ
    {
      id: 'end', name: 'จบ', dur: 4, set: 'kitchen', clock: 10, out: { type: 'iris', dur: .8 },
      act(S, t) {
        const h = S.char('chef').at(0, A.bounce(t, .5, .05), .03, 0).face('joy'); for (const q of ['L', 'R']) A.pump(h, q, 1); S.fx.sparkle(t, [0, 1.2, .3], .6, { n: 18, size: .05 }); S.fx.hearts(t, h.local(0, 1.35, 0), { n: 7 });
      },
      cams: [[0, (S, t) => S.camera([-.2, 1.1, 1.95 - .05 * t], [0, 1.04, .1], 46, { aperture: .012 })]],
      cues: [[0, 'boing'], [.1, 'sparkle'], [3.2, 'whoosh']],
    },
  ],
};
