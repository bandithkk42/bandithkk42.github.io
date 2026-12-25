// บีฟเวลลิงตัน แบบลายเส้นอนิเมะ (ตลาด -> ครัว -> กิน) เสียงธรรมชาติล้วน
import { veg } from './veg.js';
export default { id: 'wellington-anime', style: 'ink', title: 'บีฟเวลลิงตัน (อนิเมะ)', bpm: 120, fps: 24, music: null, load: { sets: ['kitchen'], chars: { girl: 'girl' }, models: ['goods', 'props', 'wellington', 'ink_props'] }, scenes: [...veg] };
