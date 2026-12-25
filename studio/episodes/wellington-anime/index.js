// บีฟเวลลิงตัน แบบลายเส้นอนิเมะ (ตลาด -> ครัว -> กิน) เสียงธรรมชาติล้วน
import { beef } from './beef.js';
import { veg } from './veg.js';
import { wrap } from './wrap.js';
import { pastry } from './pastry.js';
import { finale } from './finale.js';
import { eat } from './eat.js';
import { start } from './start.js';
export default { id: 'wellington-anime', style: 'ink', title: 'บีฟเวลลิงตัน (อนิเมะ)', bpm: 120, fps: 24, music: null, load: { sets: ['kitchen'], chars: { girl: 'girl' }, models: ['goods', 'props', 'wellington', 'ink_props'] }, scenes: [...start, ...beef, ...veg, ...wrap, ...pastry, ...finale, ...eat] };
