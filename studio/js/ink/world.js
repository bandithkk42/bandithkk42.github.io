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
/** ฉากที่ไม่มีโมเดล: พื้นกับฉากหลังสีเดียวกัน (def.floor = สีที่เห็นบนจอ) มองไม่เห็นรอยต่อ เห็นแต่เงาใต้เท้า  def.marks = เส้นขวางบนพื้นทุกกี่เมตร จะได้เห็นว่าเดินไปข้างหน้า */
export function plainSet(def) {
  const M = Object.values(def.moods)[0], lin = def.floor.map((x, i) => x ** 2.2 / M.key[i]), mat = (shade, side, k = 1) => toon({ name: 'bg_paper', base: lin.map(x => x * k), shade: shade.map(x => x * k), form: [0, 0, 0, 1], bg: true, line: 0, side }), g = new THREE.Group();
  const dark = lin.map((x, i) => x * [.70, .68, .72][i]), put = (geo, m) => { const o = tag(new THREE.Mesh(geo, m)); o.frustumCulled = false; g.add(o); return o; };
  put(new THREE.CircleGeometry(15, 48).rotateX(-Math.PI / 2).translate(0, -.008, 0), mat(dark)); put(new THREE.SphereGeometry(15, 32, 16), mat(lin.map((x, i) => x * M.key[i] / M.dark[i]), THREE.BackSide));
  if (def.marks) {
    const P = [], I = [], bar = (x0, x1, z0, z1) => { const n = P.length / 3; P.push(x0, -.004, z0, x1, -.004, z0, x1, -.004, z1, x0, -.004, z1); I.push(n, n + 2, n + 1, n, n + 3, n + 2); }, w = .62, e = .009, L = 7;
    for (let z = -L; z <= L + 1e-6; z += def.marks) bar(-w, w, z - e, z + e); for (const x of [-w, w]) bar(x - e, x + e, -L, L);
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); put(q, mat(dark, undefined, .80));
  }
  return g;
}
/** ตั้งช่องให้แดดส่องเข้า: หน้าต่าง [{x|z: ตำแหน่งผนัง, r:[u0,u1,y0,y1], bar, soft}] หรือช่องฟ้าระหว่างกันสาด {y: สูง, r:[x0,x1,z0,z1]} */
export function setWindows(list = []) {
  inkU.uWinN.value = Math.min(3, list.length);
  list.slice(0, 3).forEach((w, i) => { const ax = w.x !== undefined ? 0 : w.y !== undefined ? 2 : 1; inkU.uWin.value[i].set(...w.r); inkU.uWinK.value[i].set(ax, [w.x, w.z, w.y][ax], w.bar ?? (ax > 1 ? 0 : .014), w.soft ?? .008); });
}
