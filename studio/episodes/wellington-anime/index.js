// บีฟเวลลิงตัน แบบลายเส้นอนิเมะ (ตลาด -> ครัว -> กิน) เสียงธรรมชาติล้วน
import { TOP, cook, table, rest } from './common.js';
import { beef } from './beef.js';
import { veg } from './veg.js';
import { wrap } from './wrap.js';
import { pastry } from './pastry.js';
import { finale, plated } from './finale.js';
import { eat } from './eat.js';
import { start } from './start.js';
import { market } from './market.js';

/** หน้าแรกของเกม: แม่ครัวยิ้มอยู่หลังจานที่ทำเสร็จ  คืนตัวละครไว้ให้เกมสั่งท่าตอนแตะ */
function menu(S, t, wide) {
  S.use('kitchen', 'day'); table(S, t, { hide: ['stove', 'salt', 'pepper'] }); plated(S, [0, TOP, .50], { slices: [1, 1] }); S.fx.steam(t, [0, TOP + .10, .48], { n: 10, r: .06, rise: .30, size: .028, alpha: .22 });
  const h = cook(S, { look: null, lean: .03, face: 'smile' }).body({ head: [-.02, .04 * Math.sin(t * .5), .045 * Math.sin(t * .9)], chest: [.02, 0, .012 * Math.sin(t * .9)] }); for (const q of ['L', 'R']) rest(h, q, [(q === 'L' ? 1 : -1) * .235, TOP + .018, .33]);
  S.shadowBox([0, 1.02, .30], .78); S.light([-.85, .9, .6]); S.R.look.soft = 1.6; const s = Math.sin(t * .22);
  S.camera([.12 * s + (wide ? .10 : 0), wide ? 1.42 : 1.44, wide ? 1.98 : 2.42], wide ? [-.46, 1.17, .1] : [.0, 1.13, .1], wide ? 47 : 42, { hand: .4 }); return h;
}

export default {
  id: 'wellington-anime', style: 'ink', title: 'บีฟเวลลิงตัน (อนิเมะ)', bpm: 120, fps: 30,
  step: 0, speed: 1.35,               // วาดท่าใหม่ทุกเฟรม (ลื่น 30 ภาพ/วินาที) และเร่งทุกท่า 1.35 เท่า  แต่ละฉากตั้ง speed เองได้ (ดู pace ใน js/engine/director.js)
  music: null, loud: -18,             // ไม่มีเพลง: เสียงธรรมชาติ (n_*, amb_*) ดังพอดีแบบคลิปทำอาหาร
  lead: 'girl', menu, menuSound: 'amb_home',
  load: { sets: ['kitchen', 'market'], chars: { girl: 'girl', auntie: 'auntie', uncle: 'uncle', walker1: 'walker1', walker2: 'walker2' }, models: ['goods', 'props', 'wellington', 'ink_props'] },
  scenes: [...market, ...start, ...beef, ...veg, ...wrap, ...pastry, ...finale, ...eat],
};
