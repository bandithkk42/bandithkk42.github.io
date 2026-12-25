// แปลงโมเดลของกิน/อุปกรณ์ทุกชิ้นเป็นวัสดุภาพวาดลายเส้น (ชื่อวัสดุ -> หน้าตา)
import * as THREE from 'three';
import { toon, tag } from './toon.js';

/** หน้าตาตามชื่อวัสดุ (regex, ค่าของ toon) ตัวแรกที่ตรงชนะ */
export const LOOKS = [
  [/^steel|^tray/, { shadeK: [.46, .50, .60], spec: [.9, .90, .02, 0], th: .22 }],
  [/^castiron/, { shadeK: [.42, .40, .46], spec: [.35, .90, .03, 0] }],
  [/^brass|^gold/, { shadeK: [.60, .46, .36], spec: [.9, .90, .02, 0] }],
  [/^ceramic|^eggshell|^mash/, { shadeK: [.72, .66, .70], spec: [.8, .965, .008, 0] }],
  [/^bot_|^jar_|glass|^juice/, { shadeK: [.55, .45, .48], spec: [.9, .95, .012, 0] }],
  [/^vcGloss/, { shadeK: [.62, .44, .46], spec: [.75, .955, .012, 0] }],
  [/^vcMatte|^kraft|^paper|^label|^napkin|^carton/, { shadeK: [.64, .54, .54] }],
  [/^beef_raw/, { shadeK: [.60, .36, .42], spec: [.7, .93, .02, 60] }],
  [/^beef_seared|^cross/, { shadeK: [.56, .40, .40], spec: [.6, .93, .02, 60] }],
  [/^wood|^redwood|^boardwood/, { shadeK: [.62, .48, .46] }],
  [/^pastry_baked/, { shadeK: [.62, .44, .38], spec: [.45, .93, .03, 40] }],
];
const look = n => (LOOKS.find(([r]) => r.test(n)) ?? [0, { shadeK: [.64, .50, .50] }])[1];

const done = new Map();
export function inkMaterial(m) {
  if (m.userData.toon) return m; if (done.has(m.uuid)) return done.get(m.uuid);
  const L = look(m.name), c = m.color ?? new THREE.Color(1, 1, 1), clear = m.transparent;
  const t = toon({ name: m.name, base: c, map: m.map ?? null, vcol: !!m.vertexColors, side: clear ? THREE.FrontSide : m.side, ...(clear ? { glass: Math.max(.18, m.opacity), glassLine: 1 } : {}), ...L });
  done.set(m.uuid, t); return t;
}
/** แปลงทั้งไฟล์ */
export function inkify(root) {
  root.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.color; if (a && a.itemSize === 4 && 0) a.itemSize = 4; o.material = Array.isArray(o.material) ? o.material.map(inkMaterial) : inkMaterial(o.material); o.castShadow = !o.material.transparent; tag(o); });
  return root;
}
