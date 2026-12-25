// ฉากลายเส้น: โหลด ink_<ฉาก>.glb (เมชชื่อ <ฉาก>__<พื้นผิว> มีแสงอบในจุด _LIGHT) แล้วใส่วัสดุภาพวาด
import * as THREE from 'three';
import { toon, tag, inkU } from './toon.js';

/** พื้นผิวของชิ้นในฉาก: ชื่อไฟล์ภาพ assets/textures/ink_<..>.webp */
export const SURF = {
  flat: {}, label: { map: 'labels', line: .5 }, wall: { map: 'wall', line: .5 }, plank: { map: 'plank', line: .8 }, floor: { map: 'floor', line: .5 }, weave: { map: 'weave', line: .7 }, gingham: { map: 'gingham', line: .8 }, thaicloth: { map: 'thaicloth', line: .8 },
  brick: { map: 'brick', line: .5 }, clay: { map: 'clay', line: .9 }, garden: { map: 'garden', sky: true }, foliage: { map: 'foliage', line: 0 }, table: { map: 'table', line: .7 }, board: { map: 'board', line: 1 }, ground: { map: 'ground', line: 0 }, roof: { map: 'roof', line: .6 },
};
const cache = {};
export function surfaceMap(n, base = 'assets/') {
  return cache[n] ??= new THREE.TextureLoader().loadAsync(`${base}textures/ink_${n}.webp`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; });
}
/** ใส่วัสดุให้ทุกเมชของฉาก คืนรายการวัสดุ */
export async function dressSet(root, base) {
  const mats = {}, jobs = [];
  root.traverse(o => {
    if (!o.isMesh) return; const k = (o.name.match(/__([a-z]+)/) ?? o.material.name.match(/bg_([a-z]+)/) ?? [])[1] ?? 'flat', S = SURF[k] ?? {};
    jobs.push((async () => {
      const map = S.map ? await surfaceMap(S.map, base) : null, lit = !!o.geometry.attributes._light;
      const m = mats[k] ??= toon({ name: 'bg_' + k, base: '#ffffff', shade: '#ffffff', map, vcol: true, vl: lit, bg: true, line: S.line ?? 1, side: k === 'flat' || S.sky ? THREE.FrontSide : THREE.DoubleSide });
      o.material = m; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = true; tag(o);
      if (S.sky) { o.renderOrder = 5; m.uniforms.uShade.value.set(1, 1, 1); m.userData.sky = true; }
    })());
  });
  await Promise.all(jobs); return mats;
}
/** ตั้งช่องให้แดดส่องเข้า: หน้าต่าง [{x|z: ตำแหน่งผนัง, r:[u0,u1,y0,y1], bar, soft}] หรือช่องฟ้าระหว่างกันสาด {y: สูง, r:[x0,x1,z0,z1]} */
export function setWindows(list = []) {
  inkU.uWinN.value = Math.min(3, list.length);
  list.slice(0, 3).forEach((w, i) => { const ax = w.x !== undefined ? 0 : w.y !== undefined ? 2 : 1; inkU.uWin.value[i].set(...w.r); inkU.uWinK.value[i].set(ax, [w.x, w.z, w.y][ax], w.bar ?? (ax > 1 ? 0 : .014), w.soft ?? .008); });
}
