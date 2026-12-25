// เปิดเวทีตามลายเส้นของตอน: ep.style = 'ink' คือลายเส้นอนิเมะ (js/ink) ไม่ระบุ = การ์ตูนสามมิติแบบเดิม
import { Assets } from './assets.js';
import { Stage } from './stage.js';

export async function openStage(R, ep, base = 'assets/') {
  if (ep.style === 'ink') { const { InkStage } = await import('../ink/stage.js'); return new InkStage(R, new Assets(base, R.gl)); }
  return new Stage(R, new Assets(base, R.gl));
}
