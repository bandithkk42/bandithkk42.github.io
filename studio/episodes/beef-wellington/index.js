// ตอน: บีฟเวลลิงตัน — จากตลาดสู่จาน (176 วินาที, 120 BPM)
import { market, fill } from './market.js';
import { kitchen } from './kitchen.js';
import { finale, sliced } from './finale.js';
import play from './play.js';
export default {
  id: 'beef-wellington', title: 'บีฟเวลลิงตัน จากตลาดสู่จาน', short: 'บีฟเวลลิงตัน', bpm: 120,
  load: { sets: ['kitchen', 'market'], chars: { chef: 'chef', butcher: 'butcher', veggie: 'veggie', baker: 'baker', w1: 'walker1', w2: 'walker2' }, models: ['goods', 'props', 'wellington'] },
  play, menuLoop: [40, 56],
  /** ของบนเคาน์เตอร์หน้าเมนู */
  menuDress(S, T) { sliced(S, [0, .74, .50]); S.fx.steam(T, [.03, .86, .50], { n: 12, r: .09, rise: .34, size: .045, alpha: .09 }); },
  setup(S) { S.fillBasket = (b, n) => fill(S, b, n); },
  scenes: [...market, ...kitchen, ...finale],
};
