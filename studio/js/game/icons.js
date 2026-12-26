// ถ่ายรูปพร็อพ 3 มิติเป็นไอคอนกลม ๆ ใช้ในเมนู/รายการซื้อของ (ไม่ต้องเตรียมรูปเอง)
import * as THREE from 'three';
const BG = [.98, .86, .62];
/** list = [{ id, model }] → { id: dataURL } */
export function makeIcons(S, list, px = 176) {
  const out = {}, R = S.R, c = document.createElement('canvas'), x = c.getContext('2d'), B = new THREE.Box3(), V = new THREE.Vector3(); c.width = c.height = px; R.setSize(px, px);
  for (const q of list) {
    S.begin(0); S.use('kitchen' in S.sets ? 'kitchen' : Object.keys(S.sets)[0], 'day'); S.set.group.visible = false; S.scene.background = new THREE.Color(...BG); S.scene.fog = null;
    const p = S.prop(q.model, 'icon_' + q.model).at(0, 0, 0).rot(0, .5, 0); p.o.updateMatrixWorld(true); B.setFromObject(p.o); const m = B.getCenter(V).clone(), r = B.getBoundingSphere(new THREE.Sphere()).radius;
    S.shadowBox([m.x, m.y, m.z], Math.max(.05, r * 1.3)); S.camera([m.x + r * 1.5, m.y + r * 2.1, m.z + r * 3.0], [m.x, m.y, m.z], 34, { hand: 0 }); Object.assign(R.look, { aperture: 0, vignette: 0, grain: 0, ao: .6, aoRadius: r * .5 });
    S.finish(); R.overlay = null; S.render(); x.drawImage(R.canvas, 0, 0, px, px); out[q.id] = c.toDataURL('image/webp', .9);
  }
  return out;
}
