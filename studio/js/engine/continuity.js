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
