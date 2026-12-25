// ตอน: บีฟเวลลิงตัน — จากตลาดสู่จาน (176 วินาที, 120 BPM)
import { market, fill } from './market.js';
import { kitchen } from './kitchen.js';
import { finale } from './finale.js';
export default {
  id: 'beef-wellington', title: 'บีฟเวลลิงตัน จากตลาดสู่จาน', bpm: 120,
  load: { sets: ['kitchen', 'market'], chars: { chef: 'chef', butcher: 'butcher', veggie: 'veggie', baker: 'baker', w1: 'walker1', w2: 'walker2' }, models: ['goods', 'props', 'wellington'] },
  setup(S) { S.fillBasket = (b, n) => fill(S, b, n); },
  scenes: [...market, ...kitchen, ...finale],
};
