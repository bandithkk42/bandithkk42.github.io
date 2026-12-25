// มุมกล้องที่ผู้เล่น/ผู้กำกับเลือกเองได้ ใช้กับทุกฉากทุกตอน
import * as U from '../engine/util.js';
const { clamp, lerp } = U;
export const VIEWS = [
  { id: 'auto', th: 'ผู้กำกับ', sub: 'ตัดมุมให้เอง' }, { id: 'fpv', th: 'ตาเชฟ', sub: 'บุคคลที่หนึ่ง' }, { id: 'face', th: 'หน้าเชฟ', sub: 'หันเข้าหาคนทำ' },
  { id: 'top', th: 'มุมบน', sub: 'เห็นทั้งเขียง' }, { id: 'side', th: 'ด้านข้าง', sub: 'เห็นทั้งตัว' }, { id: 'free', th: 'หมุนเอง', sub: 'ลากนิ้วหมุน' },
];
/** จุดที่ตัวละครกำลังทำงานอยู่ (ตรงที่มอง หรือหน้าลำตัว) */
export function workPoint(h) {
  const d = h.local(0, .80, .45), l = h.p.look; if (!l || h.p.lookW < .3) return U.arr(d);
  const o = h.local(0, .9, 0), v = l.clone().sub(o), m = v.length(); return U.arr(m > .85 ? o.addScaledVector(v, .85 / m) : l);
}
/** สร้างกล้องตามชื่อมุม: เรียกหลังตัวละครได้ท่าแล้ว (เหมือน cams ของช็อต) */
export function useView(S, id, { who = S.lead, orbit = { yaw: .5, pitch: .22, dist: 2.2 }, W = null, full = false } = {}) {
  const h = S.chars[who]; if (!h?.visible) return false; W ??= workPoint(h);
  const B = S.set.def.cam, inside = (x, z) => !B || (x > B[0] && x < B[1] && z > B[2] && z < B[3]), tl = S.isInk ? 1.22 : 1, at = (a, r, y) => { const p = h.local(Math.sin(a) * r, y * tl, Math.cos(a) * r); return [p.x, p.y, p.z]; }, sit = h.p.sit ? .05 : 0;
  if (id === 'fpv') { S.fpv(h, W, 58, { aperture: .008 }); return true; }
  if (id === 'top') { if (!inside(W[0], W[2])) return false; const b = h.dir(0, 0, -1); S.camera([W[0] + b.x * .10, W[1] + .95, W[2] + b.z * .10], [W[0], W[1], W[2]], 42, { aperture: .005, hand: .1 }); S.fpvOn = h; return true; }      // มุมบนแบบคลิปสูตรอาหาร: ซ่อนหัวไม่ให้บัง
  if (id === 'free') { const c = h.local(0, .95 * tl, .15), y = h.p.ry + orbit.yaw, q = Math.cos(orbit.pitch); let p = [c.x + Math.sin(y) * q * orbit.dist, c.y + Math.sin(orbit.pitch) * orbit.dist, c.z + Math.cos(y) * q * orbit.dist]; if (B) p = [clamp(p[0], B[0], B[1]), clamp(p[1], .15, 2.35), clamp(p[2], B[2], B[3])]; S.camera(p, [c.x, c.y, c.z], 44, { aperture: .010, hand: .1 }); return true; }
  // หน้า/ข้าง: ลองหลายองศา เลือกอันแรกที่ไม่ทะลุกำแพง
  const L = id === 'side' ? [1.15, -1.15, .8, -.8, 1.6, -1.6, 2.2] : [.16, .5, -.5, .9, -.9, 1.3, -1.3, 1.8, -1.8], r = full ? 2.7 : id === 'side' ? 1.95 : 1.78; let a = L.find(q => { const p = at(q, r, 1.15); return inside(p[0], p[2]); }) ?? L[0];
  const p = at(a, r, id === 'side' ? 1.14 : 1.22), t = h.local(0, (full ? .80 : id === 'side' ? .88 : .98) * tl - sit, full ? 0 : .14); S.camera(p, [t.x, t.y, t.z], id === 'side' ? 46 : 43, { aperture: .014, hand: .25 }); return true;
}
/** คุมมุมหมุนเองด้วยการลาก/ซูม */
export function dragOrbit(o, dx, dy, zoom = 0) { o.yaw -= dx * .006; o.pitch = clamp(o.pitch + dy * .005, -.12, 1.35); o.dist = clamp(o.dist * (1 + zoom), .9, 4.2); }
