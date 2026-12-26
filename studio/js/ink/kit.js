// ชุดครัวลายเส้นอนิเมะที่ทุกตอนใช้ร่วมกัน: ท่ายืน การจัดโต๊ะ เตา มุมกล้อง มือวางพัก/หยิบ/โปรย แอ่งน้ำมัน
//   ใช้ในตอนใหม่:  import { cook, table, stove, eyes, front, rest, pinch, slab, TOP, BT, U, A, seg, lerp, E } from '../../js/ink/kit.js';
import * as U from '../engine/util.js';
import * as A from '../acting.js';
import { IK } from './sets.js';
import { HANDS, EDGE } from './hands.js';
export { U, A, HANDS, EDGE };
export const { seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU } = U;
export const PI = Math.PI, TOP = IK.TOP, BT = TOP + .042, V = (x, y, z) => new U.THREE.Vector3(x, y, z);
/** เขียงไม้หนากลางโต๊ะ */
export const SLAB = [0, TOP, .47];
export const slab = (S, x = 0, z = .47, ry = 0) => S.prop('slab').at(x, TOP, z).rot(0, ry, 0);
/** แม่ครัวยืนหลังโต๊ะ ก้มมองงาน */
export function cook(S, { x = 0, z = .05, ry = 0, lean = .12, look = [0, BT, .47], w = .8, face = 'down', turn = 0 } = {}) {
  const h = S.char('girl').at(x, 0, z, ry).body({ spine: [lean * .6, turn * .5, 0], chest: [lean * .5, turn * .5, 0], neck: [-lean * .3, 0, 0], follow: 1 }); if (look) h.lookAt(look, w); h.face(face); return h;
}
/** เตาถ่านดินบนโต๊ะ กับก้นกระทะ */
export const STOVE = [-.50, TOP, .52], PAN = [STOVE[0], TOP + .144, STOVE[2]], INPAN = PAN[1] + .0075;
export function stove(S, t, { fire = 1, pan = true, ry = .62, p = STOVE } = {}) {
  S.prop('stove').at(p); S.prop('coals').at(p); if (fire > 0) S.fx.flames(t, [p[0], p[1] + .088, p[2]], .062, fire, { n: 9, size: .020, depth: .045 });
  return pan ? S.prop('pan').at(p[0], p[1] + .144, p[2]).rot(0, ry, 0) : null;
}
/** ของแต่งโต๊ะรอบเขียง: ชุดเดียวกันทุกช็อต ของจะได้ไม่กระโดด  hide = ชื่อกลุ่มที่ช็อตนี้หยิบไปใช้ */
export function table(S, t = 0, { hide = [], near = false, fire = 0, pan = false } = {}) {
  const on = k => !hide.includes(k), dx = near ? -.135 : 0, dz = near ? -.11 : 0;   // near = ขยับชามเข้ามาใกล้มือ ให้เห็นในช็อตใกล้
  if (on('red')) { S.prop('bowl_red').at(.41 + dx, TOP, .335 + dz); [[.385, .335, .3], [.435, .315, 1.9], [.42, .375, 3.6], [.40, .355, 5]].forEach(([x, z, r], i) => S.prop('tomato', 'tm' + i).at(x + dx, TOP + .045 + (i === 3 ? .032 : 0), z + dz).rot(.2 * (i % 3), r, .15 * (i % 2)).size(.92)); }
  if (on('pink')) { S.prop('bowl_pink', 'bp2').at(.62 + dx * 1.3, TOP, .30 + dz * .3); S.prop('lettuce', 'lt1').at(.62 + dx * 1.3, TOP + .03, .30 + dz * .3).size(1.05); }
  if (on('teal')) { S.prop('bowl_teal').at(.60, TOP, .54); S.prop('herbs', 'hb1').at(.57, TOP + .062, .50).rot(-.25, .5, 0).size(1.05); S.prop('herbs2', 'hb2').at(.63, TOP + .070, .485).rot(-.3, -.5, .1).size(1.05); }
  if (on('salt')) S.prop('saltdish').at(-.285, TOP, .345); if (on('pepper')) S.prop('pepperdish').at(-.355, TOP, .265);
  if (on('jars')) { S.prop('jar_g', 'jj1').at(-.76, TOP, .31); S.prop('jar_y', 'jj2').at(-.86, TOP, .36); }
  if (on('garlic')) { S.prop('garlic', 'gg0').at(-.72, TOP, .43).rot(0, 1, 0); S.prop('garlic', 'gg1').at(-.79, TOP, .46).rot(.1, 2.4, 0); }
  if (on('towel')) S.prop('towel').at(-.80, TOP, .68).rot(0, .35, 0);
  if (on('stove')) stove(S, t, { fire, pan });
}
/** สีหน้าที่ค่อย ๆ เปลี่ยน ไม่สลับทันที: faces(t, [[0, 'smile'], [.75, 'smell'], [2.55, 'happy']])  ใช้ได้ทั้ง h.face(...) และ cook({ face })  r = ช่วงเปลี่ยน (วินาทีของท่า) */
export const faces = (t, keys, r = .22) => { let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0] - r / 2) i++; const k = i ? smooth(seg(t, keys[i][0] - r / 2, keys[i][0] + r / 2)) : 1; return k < 1 ? [keys[i - 1][1], keys[i][1], k] : keys[i][1]; };
/** ตาแม่ครัว */
export const eyes = (S, look, fov = 50, { soft = 1.5, ...o } = {}) => { S.R.look.soft = soft; return S.fpv(S.chars.girl, look, fov, o); };
/** มือวางพัก */
export const rest = (h, side, p, { pose = 'relax', f, d } = {}) => { const k = side === 'L' ? -1 : 1; return h.hand(side, { p, f: f ?? h.dir(k * .35, -.12, 1), d: d ?? [0, -1, -.1], pose, anchor: 'palm' }); };
/** หยิบ/โปรยด้วยปลายนิ้วสามนิ้ว ชี้ลง ข้อมือห้อยสบาย ๆ เห็นหลังมือ */
export const pinch = (h, side, p, { pose = 'dust', f, d, pole } = {}) => { const k = side === 'L' ? -1 : 1; return h.hand(side, { p, f: f ?? h.dir(k * .38, -.62, .68), d: d ?? h.dir(-k * .20, -.70, -.62), pose, anchor: 'pinch3', pole: pole ?? h.dir(-k * .9, -.25, -.2) }); };
/** ผิวบนของก้อนเนื้อแนว X */
export const over = (c, r = .046, half = .108, base = BT) => (x, z) => Math.abs(z - c[2]) < r && Math.abs(x - c[0]) < half ? c[1] + Math.sqrt(r * r - (z - c[2]) ** 2) : base;
export const SALT = { kind: 'grain', color: [1, .99, .97], size: .0029 }, PEP = { kind: 'grain', color: [.075, .05, .035], size: .0030, vary: .4 };
/** น้ำมัน / เนยละลาย / ซอส ขังเป็นแอ่ง ขอบคมใส */
export const pool = (S, key, p, w, d, color, o = {}) => S.food.decal(key, p, { w, d, color, opacity: .62, hard: .035, k: 1.42, scale: 2.2, nz: .30, rim: .45, ...o });
export const OIL = [.80, .47, .12], BUTTER = [.98, .74, .26];
/** กล้องหันหาแม่ครัว: d = ระยะ, a = มุมรอบโต๊ะ (0 = ตรงหน้า + = ขวาของจอ), h = สูงจากโต๊ะ */
export const front = (S, look, { a = 0, d = .9, h = .34, fov = 36, push = 0, l = 0, hand = .35, soft = 3, ...o } = {}) => { S.R.look.soft = soft; const D = d * (1 - push * l), P = [look[0] + Math.sin(a) * D, TOP + h, look[2] + Math.cos(a) * D]; return S.camera(P, look, fov, { hand, ...o }); };
