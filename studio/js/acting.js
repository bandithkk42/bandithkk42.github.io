// ท่าทางสำเร็จรูปที่ใช้ซ้ำได้ทุกตอน
import * as U from './engine/util.js';
const { smooth, seg, lerp, clamp, E, wob } = U;

/** ระยะก้าวหนึ่งก้าวที่ความแรง amp (เมตร) */
export const stepLen = amp => .86 * Math.sin(.62 * amp);
/** เดินตามระยะทาง: เท้าไม่ลื่น */
export function stroll(ch, x, z, ry, dist, amp = .8) { ch.at(x, 0, z, ry).walk(dist / stepLen(amp) * Math.PI, amp); return ch; }
/** ยืนทำครัวหลังไอส์แลนด์ โน้มตัวเข้าหางาน */
export function cookStance(S, { x = 0, z = .07, ry = 0, lean = .10, look = null, w = 1 } = {}) {
  const h = S.char('chef').at(x, 0, z, ry).body({ spine: [lean * .6, 0, 0], chest: [lean * .5, 0, 0], neck: [-lean * .4, 0, 0] });
  if (look) h.lookAt(look, w); return h;
}
/** มือพักบนโต๊ะ */
export function restHand(ch, side, p, { pose = 'relax', f } = {}) { const k = side === 'L' ? -1 : 1; ch.hand(side, { p, f: f ?? ch.dir(k * .35, -.05, 1), d: [0, -1, 0], pose, anchor: 'palm' }); return ch; }
/** ท่ามือชั่วคราว เข้า-ออกนุ่ม: during(ch, 'R', t, เริ่ม, จบ, () => wave(ch, 'R', t)) */
export function during(ch, side, t, a, b, fn, r = .24) { const k = smooth(seg(t, a, a + r)) * (1 - smooth(seg(t, b - r, b))); if (k <= 0) return ch; const was = ch.snap(side); fn(); return ch.ease(side, was, k); }
/** โบกมือ */
export function wave(ch, side, t, k = 1, { h = 1.12, out = .30, rate = 9, fwd = .12 } = {}) {
  const s = side === 'L' ? 1 : -1, w = Math.sin(t * rate) * .45 * k, p = ch.local(s * (out + .05 * Math.sin(t * rate)), h, fwd);
  ch.hand(side, { p, f: ch.dir(s * (.25) + w * .9, 1, 0), d: ch.dir(0, 0, 1), pose: 'open', anchor: 'palm' }); return ch;
}
/** กำปั้นชู */
export function pump(ch, side, k = 1) { const s = side === 'L' ? 1 : -1; ch.hand(side, { p: ch.local(s * lerp(.24, .27, k), lerp(.80, 1.16, k), .16), f: ch.dir(-s * .15, 1, .1), d: ch.dir(-s * .4, 0, -1), pose: 'fist' }); return ch; }
/** สองมือประกบแก้ม (ปลื้ม) */
export function cheeks(ch) { for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; ch.hand(s, { p: ch.local(k * .192, .985, .235), f: ch.dir(k * .22, 1, -.05), d: ch.dir(-k * 1, .1, -.60), pose: 'relax', anchor: 'palm' }); } return ch; }
/** กระโดดดีใจตามจังหวะ: คืนค่า y */
export function bounce(t, period = .5, h = .05) { const u = (t / period) % 1; return h * 4 * u * (1 - u); }
/** ตัวเด้งรับจังหวะเพลงเบา ๆ */
export function groove(ch, T, k = 1, bpm = 120) { const b = T * bpm / 60, p = Math.abs(Math.sin(b * Math.PI)); ch.p.hy += -.012 * k * (1 - p); ch.p.hips[2] += .035 * k * Math.sin(b * Math.PI / 1); ch.p.chest[2] -= .045 * k * Math.sin(b * Math.PI / 1); ch.p.head[2] += .05 * k * Math.sin(b * Math.PI); return ch; }
/** ตะกร้าถือข้างตัว: แขวนกับมือซ้าย คืนพร็อพตะกร้า */
export function basketSide(S, ch, t, { side = 'L', out = .30, y = .315, fwd = .05, swing = 1, key = 'basket', ry = Math.PI / 2 } = {}) {
  const s = side === 'L' ? 1 : -1, sw = Math.sin((ch.p.walk?.phase ?? 0)) * .06 * swing, p = ch.local(s * out, y + Math.abs(Math.cos(ch.p.walk?.phase ?? 0)) * .012 * swing, fwd + sw);
  const b = S.prop('basket', key).at(p).rot(sw * .8, ch.p.ry + ry, 0);
  ch.hand(side, { p: b.world(0, .312, 0), f: ch.dir(0, -1, .10), d: ch.dir(-s, 0, 0), pose: 'grip', pole: ch.dir(s * .6, .1, -1) }); return b;
}
/** ของกระโดดโค้งจาก a ไป b พร้อมหมุน; k 0-1 */
export function hop(prop, a, b, k, { h = .18, spin = [0, 0, 0], rot = [0, 0, 0], s = 1, pop = true } = {}) {
  k = clamp(k); const e = E.io(k), sq = pop && k >= 1 ? 1 : 1; prop.at(U.arc(a, b, h, e)).rot(rot[0] + spin[0] * (1 - e), rot[1] + spin[1] * (1 - e), rot[2] + spin[2] * (1 - e)).size(s * sq); return prop;
}
/** เด้งยุบตอนลงพื้น: เรียกหลังวาง dt วินาทีตั้งแต่แตะพื้น */
export function land(prop, dt, k = .18, s = 1) { if (dt < 0 || dt > .5) { prop.size(s); return prop; } const w = Math.cos(dt * 26) * Math.exp(-dt * 9) * k; prop.size(s * (1 + w * .5), s * (1 - w), s * (1 + w * .5)); return prop; }

// ---------------------------------------------------------------- งานครัว
const { THREE } = U, V3 = THREE.Vector3;
/** เล็งอุปกรณ์: ปลาย (0,0,len) อยู่ที่ tip ด้ามชี้ไปทาง back (เวกเตอร์จากปลายกลับมาหามือ) roll = หมุนรอบด้าม */
export function aimTool(p, tip, back, len, roll = 0) {
  const T = U.arr(tip), z = new V3(...U.arr(back)).normalize().negate(), x = new V3(0, 1, 0).cross(z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new V3().crossVectors(z, x), z)); if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), roll));
  p.at(T[0] - z.x * len, T[1] - z.y * len, T[2] - z.z * len).quat(q); return p;
}
/** คีบด้วยที่คีบ: tip = จุดกลางระหว่างปลาย, open = ระยะห่างครึ่งหนึ่งของปลาย (เมตร) */
export function tongs(S, ch, tip, back, open = .03, { side = 'R', key = 'tongs', roll = 0, pole } = {}) {
  const q = aimTool(S.prop('tongs', key), tip, back, .160, roll), a = Math.atan2(open - .008, .26); q.node('tong_a').rotation.y += a; q.node('tong_b').rotation.y -= a;
  S.grab(ch, side, q, 'tongs', { pole }); return q;
}
/** ก้อนกลมยาวที่กลิ้งรอบแกน X: c = จุดศูนย์กลาง, a = มุม, r = ความสูงแกนในโมเดล */
export function rollAt(p, c, a, { r = .0428, yaw = 0, s = 1, sy = 1 } = {}) {
  const cy = Math.cos(yaw), sn = Math.sin(yaw), dy = Math.cos(a) * r * s * sy, dz = Math.sin(a) * r * s * sy;
  p.at(c[0] - sn * dz, c[1] - dy, c[2] - cy * dz).rot(a, yaw, 0, 'YXZ').size(s, s * sy, s); return p;
}
/** แรงสั่นของกล้องตอนของกระแทก */
export const thump = (t, t0, k = 1, d = 8) => t < t0 ? 0 : k * Math.exp(-(t - t0) * d);
/** จังหวะสับ: คืน [ยก 0-1, เพิ่งกระแทก 0-1, ครั้งที่] */
export function chop(t, period = .25, sharp = 2.2) { const u = t / period, i = Math.floor(u), f = u - i; return [Math.pow(Math.sin(f * Math.PI), 1 / sharp) * (f < .5 ? 1 : 1), Math.exp(-f * 7), i, f]; }
/** วางมือสองข้างบนก้อน (ลูบ/กลิ้ง) c = กลางก้อน, r = รัศมี */
export function handsOn(ch, c, { r = .05, dx = .07, z = 0, dz = 0, lift = 0, pose = 'cup', f = .35, twist = 0 } = {}) {
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; ch.hand(s, { p: [c[0] + k * dx * Math.cos(ch.p.ry) , c[1] + r + .012 + lift, c[2] + z + k * dz - .012], f: ch.dir(-k * f, -.25, 1), d: ch.dir(k * twist, -1, -.25), pose, anchor: 'palm' }); }
  return ch;
}
