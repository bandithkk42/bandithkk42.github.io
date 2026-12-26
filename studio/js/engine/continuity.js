// ตรวจความต่อเนื่องของตอน: หามือหรือของที่กระโดด / โผล่ / หาย กลางช็อต (ไม่ต้องเรนเดอร์ภาพ จึงเร็ว)
import * as THREE from 'three';

/** คืนรายการจุดน่าสงสัย [{t, what, kind, d}]  d = ระยะที่ขยับใน 1 เฟรม คิดเป็นสัดส่วนของความสูงจอ */
export function checkContinuity(D, { fps = 30, from = 0, to = D.duration, jump = .10, ratio = 3 } = {}) {
  const S = D.stage, render = S.render, draw = D.ov.draw, V = new THREE.Vector3(), Q = new THREE.Vector3(), out = [];
  S.render = () => { }; D.ov.draw = () => null; D.smooth = true;      // ตรวจท่าที่ความลื่นเต็ม ไม่ให้จังหวะ 12 ภาพ/วินาทีหลอกว่ากระโดด
  const look = () => {
    const m = new Map(), cam = S.cam; S.scene.updateMatrixWorld(); cam.updateMatrixWorld();
    const put = (k, o, s = 1) => { o.getWorldPosition(V); const z = -Q.copy(V).applyMatrix4(cam.matrixWorldInverse).z; V.project(cam); m.set(k, { x: V.x * cam.aspect / 2, y: V.y / 2, in: z > .05 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1, s }); };
    const shown = o => { for (; o; o = o.parent) { if (!o.visible) return false; if (o === S.scene) return true; } return false; };
    for (const k in S.chars) { const c = S.chars[k]; if (!c.visible || !shown(c.root)) continue; for (const b of ['hand_L', 'hand_R', 'head']) put(k + '.' + b, c.b[b]); }
    for (const k in S.items) { const o = S.items[k].o; if (shown(o)) put(k, o, o.getWorldScale(Q).length() / 1.732); }
    return m;
  };
  const N0 = Math.round(from * fps), N1 = Math.round(to * fps), F = [];
  for (let i = N0; i < N1; i++) { D.frame(i / fps); F.push({ m: look(), shot: D.shot }); }
  const mv = (i, k) => { const a = F[i - 1], b = F[i]; if (!a || !b || a.shot !== b.shot) return null; const p = a.m.get(k), q = b.m.get(k); return p && q ? { d: Math.hypot(p.x - q.x, p.y - q.y), in: p.in || q.in } : null; };
  for (let i = 1; i < F.length; i++) {
    const a = F[i - 1], b = F[i], t = +((i + N0) / fps).toFixed(3); if (a.shot !== b.shot) continue;
    for (const [k, q] of b.m) { const p = a.m.get(k); if (!p) { if (q.in && q.s > .3) out.push({ t, what: k, kind: 'โผล่', shot: b.shot }); continue; } const c = mv(i, k); if (!c.in || c.d < jump) continue; const nb = Math.max(mv(i - 1, k)?.d ?? 0, mv(i + 1, k)?.d ?? 0, .012); if (c.d > ratio * nb) out.push({ t, what: k, kind: 'กระโดด', d: +c.d.toFixed(3), shot: b.shot }); }
    for (const [k, p] of a.m) if (!b.m.has(k) && p.in && p.s > .3) out.push({ t, what: k, kind: 'หาย', shot: b.shot });
  }
  S.render = render; D.ov.draw = draw; D.smooth = false; return out;
}

/** ภาพต้องขึ้นกับเวลาอย่างเดียว: วาดไล่ไปข้างหน้า แล้ววาดซ้ำแบบสลับลำดับ ต้องได้ภาพเดิม
 *  คืนรายการที่ภาพเปลี่ยน [[วินาที, ต่างเฉลี่ย 0-255, จำนวนจุดที่ต่างชัด]]  รายการว่าง = ผ่าน (44 ภาพ ราว 1 นาทีบน CPU) */
export function checkPure(D, { step = 3.7, w = 216, h = 384, mean = .15, dots = w * h * .003 } = {}) {
  const R = D.stage.R, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), T = [], bad = []; R.setSize(w, h);
  const shot = t => { D.frame(t); x.drawImage(R.canvas, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }; for (let t = 1.3; t < D.duration; t += step) T.push(+t.toFixed(2));
  const A = T.map(shot), order = T.map((_, i) => i).sort((a, b) => (a * 7919) % 101 - (b * 7919) % 101);
  for (const i of order) { const a = A[i], b = shot(T[i]); let s = 0, n = 0; for (let k = 0; k < a.length; k += 4) { const d = Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); s += d; if (d > 60) n++; } s /= w * h * 3; if (s > mean || n > dots) bad.push([T[i], +s.toFixed(2), n]); }
  return bad.sort((a, b) => b[1] - a[1]);
}

/** นิ้วที่จมเข้าไปในของ (ตัวละครลายเส้น)  คืน [{ at: 'ฉาก ของ', mm: ลึกกี่มิลลิเมตร, finger, t, n: กี่ครั้ง }] เรียงจากลึกสุด
 *  ดูเฉพาะของที่ผิวปิดมีเนื้อใน  ถุงมือที่สวมอยู่ (mitt) กับมือที่อยู่นอกภาพ ไม่ใช่ข้อผิดพลาด  (ทั้งคลิป 3 นาที ราว 40 วินาที) */
export function checkHands(D, { step = .17, from = 0, to = D.duration, min = 5 } = {}) {
  const S = D.stage, render = S.render, draw = D.ov.draw, V = THREE.Vector3, found = {}, inv = new THREE.Matrix4(), scale = new V();
  const RAYS = [[1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new V(...a).normalize());
  /** ยิงรังสีจาก o ไปทาง d: [ทะลุผิวกี่ครั้ง, ระยะถึงผิวแรก] */
  const cast = (o, d, P, I, n) => {
    let hits = 0, near = 1e9; const c = (i, k) => P[(I ? I[i] : i) * 3 + k];
    for (let i = 0; i < n; i += 3) {
      const ax = c(i, 0), ay = c(i, 1), az = c(i, 2), bx = c(i + 1, 0) - ax, by = c(i + 1, 1) - ay, bz = c(i + 1, 2) - az, cx = c(i + 2, 0) - ax, cy = c(i + 2, 1) - ay, cz = c(i + 2, 2) - az;
      const px = d.y * cz - d.z * cy, py = d.z * cx - d.x * cz, pz = d.x * cy - d.y * cx, det = bx * px + by * py + bz * pz; if (Math.abs(det) < 1e-14) continue;
      const f = 1 / det, tx = o.x - ax, ty = o.y - ay, tz = o.z - az, u = f * (tx * px + ty * py + tz * pz); if (u < 0 || u > 1) continue;
      const qx = ty * bz - tz * by, qy = tz * bx - tx * bz, qz = tx * by - ty * bx, v = f * (d.x * qx + d.y * qy + d.z * qz); if (v < 0 || u + v > 1) continue;
      const t = f * (cx * qx + cy * qy + cz * qz); if (t > 1e-7) { hits++; near = Math.min(near, t); }
    }
    return [hits, near];
  };
  const shown = o => { for (; o; o = o.parent) { if (!o.visible) return false; if (o === S.scene) return true; } return false; };
  const joints = c => {      // ข้อกลาง ข้อปลาย และหน้าปลายนิ้ว ของทุกนิ้วสองมือ
    const J = []; for (const s of ['L', 'R']) for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      const b = c.b[f + '3_' + s], p2 = c.b[f + '2_' + s].getWorldPosition(new V()), p3 = b.getWorldPosition(new V()), tip = new V(...c.rig.tip[f]).sub(c.rp[f + '3_L'].clone().sub(c.rp.hand_L)); if (s === 'R') tip.x *= -1;
      tip.applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).multiply(c.rq[f + '3_' + s].clone().invert())).multiplyScalar(c.p.scale); J.push([s + '.' + f, p2], [s + '.' + f, p3], [s + '.' + f, p3.clone().addScaledVector(tip, .62)]);
    } return J;
  };
  S.render = () => { }; D.ov.draw = () => null; D.smooth = true;
  try {
    for (let t = from + step / 2; t < to; t += step) {
      D.frame(t); S.scene.updateMatrixWorld(true); const scene = D.at(t).id, J = []; for (const k in S.chars) { const c = S.chars[k]; if (c.visible && c.rig?.tip && c.rq) J.push(...joints(c)); }
      const M = new Map(), add = (m, k) => { if (m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && m.geometry?.attributes?.position && !M.has(m) && shown(m)) M.set(m, k); };
      for (const k in S.items) S.items[k].o.traverse(m => add(m, k)); for (const m of S.scene.children) add(m, m.name || m.material?.name || 'sheet');
      for (const [m, k] of M) {
        const g = m.geometry, P = g.attributes.position, I = g.index?.array, n = I ? I.length : P.count; if (!g.boundingBox || g.userData.boxOf !== P.version) { g.computeBoundingBox(); g.userData.boxOf = P.version; }
        inv.copy(m.matrixWorld).invert(); const mm = scale.setFromMatrixScale(m.matrixWorld).x * 1000;
        for (const [finger, w] of J) {
          const o = w.clone().applyMatrix4(inv); if (!g.boundingBox.containsPoint(o) || RAYS.slice(0, 3).some(d => cast(o, d, P.array, I, n)[0] % 2 === 0)) continue;
          const deep = Math.min(...RAYS.map(d => cast(o, d, P.array, I, n)[1])) * mm; if (deep < min || deep > 900) continue;
          const at = scene + ' ' + k, f = found[at] ??= { at, mm: 0, n: 0 }; f.n++; if (deep > f.mm) Object.assign(f, { mm: +deep.toFixed(1), finger, t: +t.toFixed(2) });
        }
      }
    }
  } finally { S.render = render; D.ov.draw = draw; D.smooth = false; }
  return Object.values(found).sort((a, b) => b.mm - a.mm);
}

/** ข้อมือที่บิดหรือหักเกินคน (ตัวละครลายเส้น) = ต้นเหตุของ "มือบิดเบี้ยว"  ดูเฉพาะมือที่อยู่ในภาพ
 *  คืน [{ at: 'ฉาก#ช็อต ใคร.ข้าง', part, deg, t }] ของจุดที่เกินที่สุด (t = วินาทีในคลิป)  part: บิด = หมุนท่อนแขน (คนทำได้ราว 90) งอ = พับขึ้นลง (-55..60) เบน = เอียงซ้ายขวา (32) ยืด = แขนเอื้อมไม่ถึง
 *  แก้ที่ทิศมือ (f, d) ทิศอุปกรณ์ หรือให้ตัวเอนเข้าไปใกล้ ไม่ใช่ที่นิ้ว  เกินนิดเดียวแค่แวบเดียวระหว่างเคลื่อนไหวไม่เป็นไร */
export function checkWrists(D, { step = 1 / 6, from = 0, to = D.duration, twist = 92, bend = [-55, 60], side = 32 } = {}) {
  const S = D.stage, render = S.render, draw = D.ov.draw, V = THREE.Vector3, found = {}, deg = x => x * 180 / Math.PI; S.render = () => { }; D.ov.draw = () => null; D.smooth = true;
  try {
    for (let t = from + .001; t < to; t += step) {
      D.frame(t);
      for (const k in S.chars) {
        const c = S.chars[k]; if (!c.visible || !c.dbg) continue;
        for (const s of ['L', 'R']) {
          if (!c.p[s].ik || !c.dbg[s]) continue; const p = new V().applyMatrix4(c.b['hand_' + s].matrixWorld), z = p.clone().applyMatrix4(S.cam.matrixWorldInverse).z; p.project(S.cam); if (z > -.05 || Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.2) continue;
          const d = c.dbg[s], at = D.shot + ' ' + k + '.' + s, put = (part, v, over) => { if (over <= 0) return; const key = at + part; if (!(found[key]?.over >= over)) found[key] = { at, part, deg: Math.round(v), t: +t.toFixed(2), over }; };
          const tw = deg(d.tw), wf = deg(d.wf), wl = deg(d.wl); put('บิด', tw, Math.abs(tw) - twist); put('งอ', wf, Math.max(wf - bend[1], bend[0] - wf)); put('เบน', wl, Math.abs(wl) - side); put('ยืด', d.st * 100, (d.st - 1.001) * 300);
        }
      }
    }
  } finally { S.render = render; D.ov.draw = draw; D.smooth = false; }
  return Object.values(found).sort((a, b) => b.over - a.over).map(({ over, ...o }) => o);
}
