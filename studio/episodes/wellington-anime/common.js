// ของใช้ร่วมของตอนนี้: ท่ายืน การจัดโต๊ะ มุมกล้อง
import * as U from '../../js/engine/util.js';
import * as A from '../../js/acting.js';
import { IK } from '../../js/ink/sets.js';
export { U, A };
export const { seg, smooth, lerp, clamp, E, kf, arc, path, pulse, hash, TAU } = U;
export const PI = Math.PI, TOP = IK.TOP, BT = TOP + .042, V = (x, y, z) => new U.THREE.Vector3(x, y, z);
/** เขียงไม้หนากลางโต๊ะ */
export const SLAB = [0, TOP, .47];
export const slab = (S, x = 0, z = .47, ry = 0) => S.prop('slab').at(x, TOP, z).rot(0, ry, 0);
/** แม่ครัวยืนหลังโต๊ะ ก้มมองงาน */
export function cook(S, { x = 0, z = .05, ry = 0, lean = .12, look = [0, BT, .47], w = .8, face = 'down', turn = 0 } = {}) {
  const h = S.char('girl').at(x, 0, z, ry).body({ spine: [lean * .6, turn * .5, 0], chest: [lean * .5, turn * .5, 0], neck: [-lean * .3, 0, 0] }); if (look) h.lookAt(look, w); h.face(face); return h;
}
/** ของแต่งโต๊ะรอบเขียง: ชุดเดียวกันทุกช็อต ของจะได้ไม่กระโดด */
export function table(S, { left = true, right = true, front = false, near = false } = {}) {
  // near = ขยับชามเข้ามาใกล้มือ ให้เห็นในช็อตใกล้
  const dx = near ? -.135 : 0, dz = near ? -.11 : 0;
  if (right) {
    S.prop('bowl_red').at(.41 + dx, TOP, .335 + dz); S.prop('bowl_pink', 'bp2').at(.62 + dx * 1.3, TOP, .30 + dz * .3); S.prop('bowl_teal').at(.60, TOP, .54);
    [[.385, .335, .3], [.435, .315, 1.9], [.42, .375, 3.6], [.40, .355, 5]].forEach(([x, z, r], i) => S.prop('tomato', 'tm' + i).at(x + dx, TOP + .045 + (i === 3 ? .032 : 0), z + dz).rot(.2 * (i % 3), r, .15 * (i % 2)).size(.92));
    S.prop('herbs', 'hb1').at(.57, TOP + .062, .50).rot(-.25, .5, 0).size(1.05); S.prop('herbs2', 'hb2').at(.63, TOP + .070, .485).rot(-.3, -.5, .1).size(1.05); S.prop('lettuce', 'lt1').at(.62 + dx * 1.3, TOP + .03, .30 + dz * .3).size(1.05);
  }
  if (left) {
    S.prop('saltdish').at(-.345, TOP, .36); S.prop('pepperdish').at(-.435, TOP, .40); S.prop('jar_g', 'jj1').at(-.52, TOP, .31); S.prop('jar_y', 'jj2').at(-.62, TOP, .36); S.prop('garlic', 'gg0').at(-.60, TOP, .52).rot(0, 1, 0); S.prop('garlic', 'gg1').at(-.66, TOP, .47).rot(.1, 2.4, 0); S.prop('towel').at(-.50, TOP, .62).rot(0, .35, 0);
  }
  if (front) { S.prop('bowl_yellow').at(-.36, TOP, .80); S.prop('shallot', 'sh8').at(-.37, TOP + .02, .80).rot(.5, 0, .4); S.prop('shallot', 'sh9').at(-.34, TOP + .02, .82).rot(-.4, 1, .8); }
}
/** กล้องหันหาแม่ครัว: d = ระยะ, a = มุมรอบโต๊ะ (0 = ตรงหน้า + = ขวาของจอ), h = สูงจากโต๊ะ */
export const front = (S, look, { a = 0, d = .9, h = .34, fov = 36, push = 0, l = 0, hand = .35, soft = 3, ...o } = {}) => { S.R.look.soft = soft; const D = d * (1 - push * l), P = [look[0] + Math.sin(a) * D, TOP + h, look[2] + Math.cos(a) * D]; return S.camera(P, look, fov, { hand, ...o }); };
