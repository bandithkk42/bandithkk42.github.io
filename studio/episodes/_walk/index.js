// คลิปดูตัวละครเดิน 5 วินาที กล้องวนรอบตัวหนึ่งรอบ (ใช้ตอนปรับตัวละคร ไม่อยู่ในหน้าเลือกตอน)
//   เดินปกติก่อน แล้วลมพัดผ่านหนึ่งระลอก จะได้เห็นผมทั้งตอนเดินและตอนโดนลม   เปลี่ยนตัวละคร: แก้ WHO
import { U, A, seg, smooth, lerp, E, kf, faces } from '../../js/ink/kit.js';
const WHO = 'girl', DUR = 5, V = 1.0, AMP = 1.05;              // ความเร็วเดิน (ม./วินาที), ความกว้างก้าว (0-1.2)
const SL = A.stepLen(AMP), PH = 0, Z = t => V * (t - DUR / 2), turn = t => .42 + 2 * Math.PI * t / DUR;      // กล้องอยู่มุมไหนรอบตัว (0 = ข้างหน้า)
const steps = [...Array(12)].map((_, i) => ((1.79 + i * Math.PI - PH) / Math.PI) * SL / V).filter(x => x < DUR - .05);      // วินาทีที่ส้นเท้าแตะพื้น (ดู gait ใน js/ink/char.js)
const gust = t => smooth(seg(t, 1.35, 2.25)) * (1 - smooth(seg(t, 3.3, 4.5)));                     // ลมหนึ่งระลอก: มาจากหน้าขวา แล้วค่อย ๆ วนไปด้านหน้า
const side = t => gust(t) * (1 - smooth(seg(t, 2.6, 3.6)));

export default {
  id: '_walk', style: 'ink', title: 'เดินให้ดูรอบตัว', bpm: 120, fps: 30, step: 0, music: null, loud: -20, lead: WHO,
  load: { sets: ['track'], chars: { [WHO]: WHO }, models: [] },
  scenes: [{
    id: 'walk', name: 'เดิน', dur: DUR, pre: 3, set: 'track',
    act(S, t) {
      const h = S.char(WHO).at(0, 0, Z(t), 0), k = gust(t), a = turn(t); h.walk(PH + V * t / SL * Math.PI, AMP);
      h.face(faces(t, [[-9, 'smile'], [2.0, 'calm'], [3.7, 'happy']], .5));
      const c = kf(t, [[0, .25], [.9, 0], [3.7, 0], [4.7, .55]]); if (c > .01) h.lookAt([Math.sin(a) * 3, 1.46, Z(t) + Math.cos(a) * 3], c);      // เหลือบมองกล้องตอนกล้องอยู่ข้างหน้า
      S.wind([.12 + 1.75 * side(t), 0, -.25 - 1.55 * k], { gust: .30 });
      S.shadowBox([0, .72, Z(t)], 1.12); S.light([Math.sin(a - .95) * .72, 1.15, Math.cos(a - .95) * .72], -1);      // ไฟอยู่ซ้ายบนของภาพเสมอ เหมือนตัวละครอยู่บนแท่นหมุน
    },
    cams: [[0, (S, t) => {
      const a = turn(t), k = gust(t), r = kf(t, [[0, 3.95], [1.9, 3.15], [3.6, 3.15], [5, 2.35]]), y = kf(t, [[0, .82], [1.9, 1.02], [3.6, 1.02], [5, 1.19]]);      // เริ่มเต็มตัว แล้วค่อย ๆ เข้าใกล้
      return S.camera([Math.sin(a) * r, y + .16, Z(t) + Math.cos(a) * r], [.10 * k, y, Z(t) - .06 * k], 30, { hand: .25 });
    }]],
    cues: [[0, 'amb_home', { dur: DUR, gain: .8 }], [.95, 'n_wind', { gain: 1 }], ...steps.map((x, i) => [x, i % 2 ? 'n_step2' : 'n_step1', { gain: .55, rate: 1 + .04 * (i % 3) }])],
  }],
};
