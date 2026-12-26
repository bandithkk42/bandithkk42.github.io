// ตอนตัวอย่างลายเส้นอนิเมะ (12 วินาที): คัดลอกโฟลเดอร์นี้เป็น episodes/<ชื่อตอน>/ แล้วแก้เป็นเรื่องใหม่
//   ดูตัวอย่างเต็ม ๆ ได้ที่ episodes/wellington-anime/  (ท่าหั่น ผัด โรยเกลือ ม้วน ฯลฯ หยิบมาใช้ได้เลย เหมือน sliceMushroom ข้างล่าง)
//   กติกาเดียวที่ต้องจำ: ทุกอย่างคิดจากเวลา t เท่านั้น ห้ามจำค่าจากเฟรมก่อน (เฟรมไหนก็ถ่ายเดี่ยว ๆ ได้)
import { U, A, seg, lerp, E, TOP, BT, slab, cook, table, eyes, front, rest } from '../../js/ink/kit.js';      // ชุดครัวกลาง: ท่ายืน จัดโต๊ะ มุมกล้อง
import { waveHand } from '../../js/ink/emotes.js';
import { sliceMushroom } from '../wellington-anime/veg.js';

export default {
  id: '_template', style: 'ink', title: 'ชื่อคลิปใหม่', bpm: 120, fps: 30,
  step: 0,                      // วาดท่าใหม่ทุกเฟรม = ลื่น (ใส่ 1 / 12 ถ้าอยากได้จังหวะการ์ตูน 12 ภาพ/วินาที)
  speed: 1.3,                   // เร่งทุกท่า 1.3 เท่า เสียงเลื่อนตามให้เอง  เวลาทุกตัวข้างล่าง (dur act cams cues) ยังเขียนแบบความเร็วปกติ  ฉากไหนอยากช้า/เร็วกว่าให้ใส่ speed ในฉากนั้น
  music: null, loud: -18,       // เสียงธรรมชาติล้วน: ใช้เสียงชื่อ n_* กับเสียงบรรยากาศ amb_home / amb_village
  lead: 'girl', menuSound: 'amb_home',
  load: { sets: ['kitchen'], chars: { girl: 'girl' }, models: ['goods', 'props', 'wellington', 'ink_props'] },
  scenes: [
    // ฉาก 1: แม่ครัวโบกมือทักทาย (กล้องหันหาแม่ครัว)
    {
      id: 'hello', name: 'ทักทาย', dur: 4, set: 'kitchen', in: { type: 'fade', dur: .4 },
      act(S, t) {
        table(S, t); slab(S); S.sit(S.prop('mush', 'm0').at(-.05, BT, .47).size(1.08), BT); S.sit(S.prop('mush', 'm1').at(.05, BT, .50).rot(0, 1.3, .1), BT);      // sit = วางให้ก้นของแตะเขียงพอดี (ของทับของใช้ S.settle  มือแตะของใช้ touch: ของ)
        const h = cook(S, { look: null, lean: .03, face: t < 3 ? 'happy' : 'smile' }).body({ head: [-.02, 0, .05 * Math.sin(t * 2)] });
        for (const q of ['L', 'R']) rest(h, q, [(q === 'L' ? 1 : -1) * .235, TOP + .018, .33]);      // มือซ้ายของตัวละครอยู่ฝั่ง +x
        A.during(h, 'R', t, .5, 3.0, () => h.hand('R', waveHand(h, 'R', t)));      // โบกมือช่วง .5-3 วินาที เข้า-ออกนุ่มเอง (ท่าอื่นที่มีให้ ดูใน js/ink/emotes.js)
        S.shadowBox([0, 1.05, .30], .72); S.light([-.85, .9, .6]);      // แสงเข้าข้าง ๆ ตัวละครจะดูมีมิติ (ถ้าแสงมาจากหลังกล้อง ใส่ตัวที่สองบอกข้างด้วย: S.light([...], -1) = แสงบนเสื้อมาจากซ้ายจอ, 1 = ขวาจอ)
      },
      cams: [[0, (S, t, l) => { S.R.look.soft = 2; return S.camera([.06 - .04 * l, 1.42, 1.98 - .03 * l], [-.03, 1.16, .1], 41, { hand: .4 }); }]],
      cues: [[0, 'amb_home', { dur: 12.5, gain: 1 }], [.5, 'n_cloth', { gain: .5 }]],
    },
    // ฉาก 2: หั่นเห็ด (มุมมองบุคคลที่หนึ่ง แล้วตัดไปมุมหันหาคนทำ)
    {
      id: 'chop', name: 'หั่น', dur: 4, set: 'kitchen',
      act(S, t) { table(S, t, { near: true, hide: ['stove'] }); sliceMushroom(S, t, { period: .8, pre: 2 }); S.shadowBox([0, .9, .42], .55); },
      cams: [[0, S => eyes(S, [.03, BT + .01, .50], 48)], [2, (S, t, l) => front(S, [.02, BT + .05, .40], { a: .25, d: .72, h: .36, fov: 34, push: .02, l })]],
      cues: [0, 1, 2, 3].map(i => [.15 + (i + .8) * .8, 'n_chop' + (i % 3 + 1)]),
    },
    // ฉาก 3: จบด้วยรอยยิ้ม
    {
      id: 'end', name: 'จบ', dur: 4, set: 'kitchen', out: { type: 'fade', dur: .8 },
      act(S, t) {
        table(S, t); const k = E.io(seg(t, .3, .9)), h = cook(S, { look: null, lean: .03, face: t > .6 ? 'joy' : 'smile' }).body({ head: [.04 * k, 0, .08 * k] });
        for (const q of ['L', 'R']) rest(h, q, [(q === 'L' ? 1 : -1) * .16, TOP + .018, .34]); S.shadowBox([0, 1.05, .30], .72); S.light([-.85, .9, .6]);
      },
      cams: [[0, (S, t, l) => { S.R.look.soft = 2; return S.camera([-.12, 1.38, 1.30 - .03 * l], [0, 1.30, .1], 36, { hand: .4 }); }]],
      cues: [[.5, 'n_sigh', { gain: .7 }]],
    },
  ],
};
