// ตัวช่วยทำแอนิเมชันแบบฟังก์ชันของเวลา
import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const smoother = x => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
export const E = {
  lin: x => clamp(x), io: smooth, ioo: smoother,
  in: x => clamp(x) ** 2, in3: x => clamp(x) ** 3,
  out: x => 1 - (1 - clamp(x)) ** 2, out3: x => 1 - (1 - clamp(x)) ** 3, out5: x => 1 - (1 - clamp(x)) ** 5,
  back: x => { x = clamp(x); const c = 1.70158, d = c + 1; return 1 + d * (x - 1) ** 3 + c * (x - 1) ** 2; },
  backin: x => { x = clamp(x); return 2.70158 * x ** 3 - 1.70158 * x ** 2; },
  elastic: x => { x = clamp(x); return x === 0 || x === 1 ? x : 2 ** (-10 * x) * Math.sin((x * 10 - .75) * (2 * Math.PI) / 3) + 1; },
  bounce: x => { x = clamp(x); const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; },
};
export const ease = (t, a, b, e = 'io') => (typeof e === 'function' ? e : E[e])(seg(t, a, b));
/** คีย์เฟรม [[เวลา, ค่า(ตัวเลข|อาร์เรย์), ease เข้าคีย์นี้?], ...] */
export function kf(t, keys, def = 'io') {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, a] = keys[i - 1], [t1, b, e] = keys[i], k = ease(t, t0, t1, e ?? def);
      return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], k)) : lerp(a, b, k);
    }
  }
  return keys[keys.length - 1][1];
}
/** เส้นโค้งผ่านจุด (Catmull) ความเร็วลื่น */
export function path(t, keys) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (t > keys[i][0]) i++;
  const p1 = keys[i - 1][1], p2 = keys[i][1], p0 = (keys[i - 2] ?? keys[i - 1])[1], p3 = (keys[i + 1] ?? keys[i])[1], f = seg(t, keys[i - 1][0], keys[i][0]);
  return p1.map((_, k) => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f ** 3));
}
export const hash = (n, s = 0) => { const x = Math.sin(n * 127.1 + s * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };
export const rnd = (n, s, a, b) => a + (b - a) * hash(n, s);
export function noise(t, s = 0) { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return (hash(i, s) * (1 - u) + hash(i + 1, s) * u) * 2 - 1; }
export const wob = (t, s = 0) => noise(t, s) * .6 + noise(t * 2.1 + 9, s + 1) * .28 + noise(t * 4.3 + 5, s + 2) * .12;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const arr = v => v.isVector3 ? [v.x, v.y, v.z] : v;
export const TAU = Math.PI * 2;
export const pulse = (t, a, b, r = .12) => smooth(seg(t, a, a + r)) * (1 - smooth(seg(t, b - r, b)));
/** จังหวะซ้ำ: คืน [เฟส 0-1, ครั้งที่] */
export const beat = (t, dur) => { const k = t / dur; return [k - Math.floor(k), Math.floor(k)]; };
/** โค้งโยน: จาก a ไป b สูงขึ้น h */
export const arc = (a, b, h, k) => { k = clamp(k); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + h * 4 * k * (1 - k), lerp(a[2], b[2], k)]; };
/** ขยิบตา: ใช้กับ face() */
export const FACE_WINK = { mw: .84, mo: .62, ms: .55, squint: .2, bu: .5, winkL: 1 };
/** ป่องแก้มออกแรง */
export const FACE_PUFF = { open: 0, happy: 1, mw: .22, mo: 0, ms: -.4, bu: -.4, bt: .6, pl: 1, pr: 1, blush: 1 };
export const FACE_BORED = { open: .62, squint: .1, mw: .40, mo: 0, ms: -.15, bu: -.2, gy: -.3 };
export const FACE_SLEEP = { open: 0, happy: 0, mw: .26, mo: .30, mr: 1, ms: 0, bu: .1 };
export { THREE };
