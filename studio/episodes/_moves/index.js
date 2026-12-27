// ท่าทดสอบตัวละคร: ก้มหัวแบบไหว้ หันหัวเร็ว ๆ เอนตัวไปข้างหน้า  ดูจากเฉียงหน้าแล้วดูจากข้างหลัง (ใช้ตอนปรับผมหรือเสื้อผ้า ไม่อยู่ในหน้าเลือกตอน)
//   ผมที่พาดไหล่ต้องไหลลงเหมือนม่าน ปลายไม่ดีด ไม่ม้วนเป็นห่วง   เปลี่ยนตัวละคร: แก้ WHO
import { seg, E } from '../../js/ink/kit.js';
const WHO = 'girl', up = (t, a, b) => E.io(seg(t, a, b));
const MOVES = {
  bow: t => { const b = up(t, .43, .83) * (1 - up(t, 1.3, 1.7)); return { spine: [.03 + .08 * b, 0, 0], chest: [.02 + .08 * b, 0, 0], neck: [.20 * b, 0, 0], head: [.20 * b, 0, 0] }; },
  turn: t => { const b = up(t, .4, .75) - 2 * up(t, 1.3, 1.7) + up(t, 2.2, 2.6); return { spine: [.02, .12 * b, 0], chest: [.02, .12 * b, 0], neck: [0, .35 * b, 0], head: [0, .45 * b, 0] }; },
  lean: t => { const b = up(t, .4, 1) * (1 - up(t, 1.9, 2.5)); return { spine: [.03 + .25 * b, 0, 0], chest: [.02 + .22 * b, 0, 0], neck: [.12 * b, 0, 0], head: [.14 * b, 0, 0] }; },
};
const TH = { bow: 'ก้มหัว', turn: 'หันหัว', lean: 'เอนตัว' }, VIEW = { front: .4, back: 2.6 };

export default {
  id: '_moves', style: 'ink', title: 'ท่าทดสอบตัวละคร', bpm: 120, fps: 30, step: 0, music: null, loud: -20, lead: WHO,
  load: { sets: ['paper'], chars: { [WHO]: WHO }, models: [] },
  scenes: Object.keys(VIEW).flatMap(v => Object.keys(MOVES).map(m => ({
    id: m + '-' + v, name: TH[m], dur: 3, set: 'paper',
    act(S, t) { S.char(WHO).at(0, 0, 0, 0).body(MOVES[m](t)).face('smile'); S.shadowBox([0, 1.1, 0], .8); },
    cams: [[0, S => S.camera([Math.sin(VIEW[v]) * 2.1, 1.36, Math.cos(VIEW[v]) * 2.1], [0, 1.20, 0], 28, { hand: 0 })]],
    cues: [],
  }))),
};
