// บีฟเวลลิงตัน แบบลายเส้นอนิเมะ (ตลาด -> ครัว -> กิน) เสียงธรรมชาติล้วน
import { beef } from './beef.js';
import { veg } from './veg.js';
import { wrap } from './wrap.js';
import { pastry } from './pastry.js';
import { finale } from './finale.js';
import { eat } from './eat.js';
import { start } from './start.js';
import { market } from './market.js';
export default { id: 'wellington-anime', style: 'ink', title: 'บีฟเวลลิงตัน (อนิเมะ)', bpm: 120, fps: 24, step: 1 / 12, music: null, load: { sets: ['kitchen', 'market'], chars: { girl: 'girl', auntie: 'auntie', uncle: 'uncle', walker1: 'walker1', walker2: 'walker2' }, models: ['goods', 'props', 'wellington', 'ink_props'] }, scenes: [...market, ...start, ...beef, ...veg, ...wrap, ...pastry, ...finale, ...eat] };
