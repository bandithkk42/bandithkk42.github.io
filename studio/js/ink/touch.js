// ผิวสัมผัส: มือกับของ ของกับของ แตะกันพอดี ไม่ลอยห่าง ไม่ทะลุ
//   Skin   = ถามได้ว่าจุดหนึ่งห่างจากผิวโมเดลจริงเท่าไร (+ ข้างนอก - จมอยู่ข้างใน) และผิวตรงนั้นหันไปทางไหน
//   conform = งอนิ้วทีละข้อจนหน้านิ้วแตะผิวพอดี (นิ้วพาดตามความโค้งของของจริง) และดันมือออกไม่ให้จม
//   settle = วางของลงบนของอื่นให้แตะกันพอดี
// ทุกอย่างคิดจากท่าของเฟรมนี้อย่างเดียว (เฟรมเดิมได้ผลเดิมเสมอ)
import * as THREE from 'three';

const { Vector3, Quaternion, Matrix4, Box3 } = THREE;
const FN = ['index', 'middle', 'ring', 'pinky'], SPREAD = [1, .2, -.55, -1.25];
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), clamp = (x, a, b) => x < a ? a : x > b ? b : x;

/** ต้นไม้กล่องของสามเหลี่ยม: หาจุดใกล้สุดบนผิว  รับเมชหลายชิ้นที่ประกอบเป็นก้อนเดียว (คนละวัสดุ) เพื่อให้รู้ว่าตรงไหนคือข้างในจริง ๆ */
const RAY = new THREE.Ray(), HIT = new Vector3(), TRI = [new Vector3(), new Vector3(), new Vector3()];
export class Tree {
  constructor(geos) {
    const v = new Vector3(), T = [], N = [], W = [], par = [], ids = new Map(), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    const weld = (x, y, z) => { const k = Math.round(x * 5e4) * 4194304 * 1024 + Math.round(y * 5e4) * 65536 + Math.round(z * 5e4); let i = ids.get(k); if (i === undefined) { ids.set(k, i = par.length); par.push(i); } return i; };
    for (const g of [geos].flat()) {
      const p = g.attributes.position, I = g.index?.array, all = I ? I.length : p.count, n = Math.min(all, isFinite(g.drawRange.count) ? g.drawRange.count : all), P = new Float32Array(p.count * 3), w = new Int32Array(p.count);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; w[i] = weld(v.x, v.y, v.z); }
      for (let i = 0; i + 2 < n; i += 3) {
        const i0 = I ? I[i] : i, i1 = I ? I[i + 1] : i + 1, i2 = I ? I[i + 2] : i + 2, a = i0 * 3, b = i1 * 3, c = i2 * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, L = Math.hypot(x, y, z);
        if (L > 1e-14) { T.push(P[a], P[a + 1], P[a + 2], ux, uy, uz, vx, vy, vz); N.push(x / L, y / L, z / L); W.push(w[i0], w[i1], w[i2]); const r = find(w[i0]); par[find(w[i1])] = r; par[find(w[i2])] = r; }
      }
    }
    // หันทุกหน้าให้ไปทางเดียวกันทั้งก้อน (โมเดลหลายวัสดุบางช่วงกลับด้าน) แล้วดูทั้งก้อน: ปริมาตรติดลบ = กลับด้านทั้งก้อน ให้หันผิวออก; ขอบเปิดเยอะหรือแบนข้างเดียว = แผ่นบาง (ใบไม้ แอ่งซอส) ไม่มีข้างใน
    const nt = N.length / 3, V = new Map(), E = new Map(), nb = new Int32Array(nt * 3).fill(-1), key = (a, b) => a < b ? a * 2097152 + b : b * 2097152 + a;
    for (let k = 0; k < nt; k++) for (let c = 0; c < 3; c++) { const a = W[k * 3 + c], b = W[k * 3 + (c + 1) % 3]; if (a === b) continue; const q = key(a, b), e = E.get(q); if (!e) E.set(q, { n: 1, k, c, d: a < b }); else { e.n++; if (e.n === 2) { const same = e.d === (a < b) ? 1 : 0; nb[k * 3 + c] = e.k * 2 + same; nb[e.k * 3 + e.c] = k * 2 + same; } } }
    const turn = new Int8Array(nt), todo = []; for (let i = 0; i < nt; i++) { if (turn[i]) continue; turn[i] = 1; todo.push(i); while (todo.length) { const k = todo.pop(); for (let c = 0; c < 3; c++) { const o = nb[k * 3 + c]; if (o < 0 || turn[o >> 1]) continue; turn[o >> 1] = o & 1 ? -turn[k] : turn[k]; todo.push(o >> 1); } } }
    for (let k = 0; k < nt; k++) { if (turn[k] < 0) for (let a = 0; a < 3; a++) N[k * 3 + a] *= -1; const q = k * 9, r = find(W[k * 3]), ar = Math.hypot(T[q + 4] * T[q + 8] - T[q + 5] * T[q + 7], T[q + 5] * T[q + 6] - T[q + 3] * T[q + 8], T[q + 3] * T[q + 7] - T[q + 4] * T[q + 6]); let o = V.get(r); if (!o) V.set(r, o = { v: 0, n: 0, e: 0, a: 0, x: 0, y: 0, z: 0 }); o.n++; o.a += ar; o.x += N[k * 3] * ar; o.y += N[k * 3 + 1] * ar; o.z += N[k * 3 + 2] * ar; o.v += (T[q] * N[k * 3] + T[q + 1] * N[k * 3 + 1] + T[q + 2] * N[k * 3 + 2]) * ar; }
    const rim = new Set(); for (const e of E.values()) if (e.n === 1) { V.get(find(W[e.k * 3])).e++; rim.add(W[e.k * 3 + e.c]).add(W[e.k * 3 + (e.c + 1) % 3]); }
    this.sheet = new Uint8Array(nt); this.open = new Uint8Array(nt); for (let k = 0; k < nt; k++) { const o = V.get(find(W[k * 3])); if (rim.size && (rim.has(W[k * 3]) || rim.has(W[k * 3 + 1]) || rim.has(W[k * 3 + 2]))) this.open[k] = 1; if (o.e > o.n * .12 || (o.e && Math.hypot(o.x, o.y, o.z) > o.a * .7)) this.sheet[k] = 1; else if (o.v < 0) for (let a = 0; a < 3; a++) N[k * 3 + a] *= -1; }
    const K = this.n = N.length / 3; this.T = new Float32Array(T); this.N = new Float32Array(N); const C = new Float32Array(K * 3), S = this.T;
    // ทิศเฉลี่ยที่มุมแหลม (ถ่วงด้วยมุมของแต่ละหน้า): ใช้บอกข้างใน/ข้างนอกเมื่อจุดใกล้สุดเป็นมุมพอดี เช่น มุมผ้า
    const PN = this.P = new Float32Array(par.length * 3), an3 = (ax, ay, az, bx, by, bz) => Math.acos(clamp((ax * bx + ay * by + az * bz) / (Math.sqrt((ax * ax + ay * ay + az * az) * (bx * bx + by * by + bz * bz)) || 1), -1, 1)); this.W = Uint32Array.from(W);
    for (let k = 0; k < K; k++) { const q = k * 9, ux = S[q + 3], uy = S[q + 4], uz = S[q + 5], vx = S[q + 6], vy = S[q + 7], vz = S[q + 8], g = [an3(ux, uy, uz, vx, vy, vz), an3(-ux, -uy, -uz, vx - ux, vy - uy, vz - uz), an3(-vx, -vy, -vz, ux - vx, uy - vy, uz - vz)]; for (let c = 0; c < 3; c++) for (let a = 0; a < 3; a++) PN[W[k * 3 + c] * 3 + a] += g[c] * N[k * 3 + a]; }
    for (let k = 0; k < K; k++) for (let a = 0; a < 3; a++) C[k * 3 + a] = S[k * 9 + a] + (S[k * 9 + 3 + a] + S[k * 9 + 6 + a]) / 3;
    const id = Uint32Array.from({ length: K }, (_, k) => k), B = [], L = [], make = (s, e) => {
      const me = L.length / 2; L.push(0, 0); const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let i = s; i < e; i++) { const k = id[i] * 9; for (let a = 0; a < 3; a++) { const q = S[k + a], r = q + S[k + 3 + a], w = q + S[k + 6 + a], m = C[id[i] * 3 + a]; b[a] = Math.min(b[a], q, r, w); b[a + 3] = Math.max(b[a + 3], q, r, w); c[a] = Math.min(c[a], m); c[a + 3] = Math.max(c[a + 3], m); } }
      B.push(...b); if (e - s <= 6) { L[me * 2] = -s - 1; L[me * 2 + 1] = e; return me; }
      const dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2], a = dx > dy && dx > dz ? 0 : dy > dz ? 1 : 2, mid = (c[a] + c[a + 3]) / 2; let i = s, j = e - 1; while (i <= j) { if (C[id[i] * 3 + a] < mid) i++; else { const q = id[i]; id[i] = id[j]; id[j--] = q; } } if (i === s || i === e) i = (s + e) >> 1;
      const l = make(s, i), r = make(i, e); L[me * 2] = l; L[me * 2 + 1] = r; return me;
    };
    if (K) make(0, K); this.id = id; this.B = new Float32Array(B); this.L = new Int32Array(L); this.stack = new Int32Array(128); this.box = K ? new Box3(new Vector3(B[0], B[1], B[2]), new Vector3(B[3], B[4], B[5])) : new Box3();
  }
  /** จุดใกล้สุดในรัศมี r (หน่วยของโมเดล)  ผลอยู่ที่ this.q (จุดบนผิว) this.f (ทิศหน้าผิว) this.s (+1 ข้างนอก -1 ข้างใน)  คืนระยะ หรือ -1 ถ้าไม่มี */
  near(x, y, z, r) {
    const { T, N, B, L, id, stack } = this; if (!this.n) return -1; let best = r * r, qn = -1, hit = -1, hc = -1, qx = 0, qy = 0, qz = 0, sg = 1, sp = 0; stack[sp++] = 0;
    const far = m => { const b = m * 6, dx = x < B[b] ? B[b] - x : x > B[b + 3] ? x - B[b + 3] : 0, dy = y < B[b + 1] ? B[b + 1] - y : y > B[b + 4] ? y - B[b + 4] : 0, dz = z < B[b + 2] ? B[b + 2] - z : z > B[b + 5] ? z - B[b + 5] : 0; return dx * dx + dy * dy + dz * dz; };
    while (sp) {
      const m = stack[--sp]; if (far(m) > best * 1.00001 + 1e-16) continue; const l = L[m * 2], e = L[m * 2 + 1];
      if (l >= 0) { if (far(l) < far(e)) { stack[sp++] = e; stack[sp++] = l; } else { stack[sp++] = l; stack[sp++] = e; } continue; }
      for (let i = -l - 1; i < e; i++) {
        const k = id[i], t = k * 9, px = x - T[t], py = y - T[t + 1], pz = z - T[t + 2], ux = T[t + 3], uy = T[t + 4], uz = T[t + 5], vx = T[t + 6], vy = T[t + 7], vz = T[t + 8], d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz; let v, w;
        if (d1 <= 0 && d2 <= 0) v = w = 0; else {
          const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv;
          if (d3 >= 0 && d4 <= d3) { v = 1; w = 0; } else { const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); w = 0; } else if (d6 >= 0 && d5 <= d6) { v = 0; w = 1; } else { const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { v = 0; w = d2 / (d2 - d6); } else { const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + d5 - d6); v = 1 - w; } else { const q = 1 / (va + vb + vc); v = vb * q; w = vc * q; } } } }
        }
        const ex = px - ux * v - vx * w, ey = py - uy * v - vy * w, ez = pz - uz * v - vz * w, d = ex * ex + ey * ey + ez * ez; if (d > best * 1.00001 + 1e-16) continue;
        const dn = ex * N[k * 3] + ey * N[k * 3 + 1] + ez * N[k * 3 + 2], an = d > 1e-18 ? Math.abs(dn) / Math.sqrt(d) : 1;      // จุดใกล้สุดอยู่บนขอบร่วมของหลายหน้า: ใช้หน้าที่หันหาจุดตรงที่สุดตัดสินว่าอยู่ข้างในหรือข้างนอก
        if (d < best * .99999 - 1e-16 || an > qn) { best = Math.min(best, d); qn = an; sg = dn < 0 && !this.sheet[k] ? -1 : 1; hit = k; hc = v + w < 1e-6 ? 0 : v > .999999 ? 1 : w > .999999 ? 2 : -1; qx = x - ex; qy = y - ey; qz = z - ez; }
      }
    }
    if (hc >= 0 && !this.sheet[hit] && best > 1e-14) { const c = this.W[hit * 3 + hc] * 3, P = this.P; sg = (x - qx) * P[c] + (y - qy) * P[c + 1] + (z - qz) * P[c + 2] < 0 ? -1 : 1; }
    if (hit >= 0 && this.open[hit] && !this.sheet[hit] && best > 1e-14) {      // ใกล้สุดอยู่ริมขอบเปิดหรือรอยต่อระหว่างวัสดุ: หน้าผิวตรงนั้นบอกไม่ได้ ให้ยิงออกไปทางตรงข้าม ถ้าไปชนด้านหลังของผิว = อยู่ข้างใน
      const d = Math.sqrt(best); RAY.origin.set(x, y, z); RAY.direction.set(x - qx, y - qy, z - qz).normalize(); const g = cast(this, RAY, HIT, TRI); if (g === null) sg = 1; else { const h = this.hit * 3; sg = RAY.direction.x * N[h] + RAY.direction.y * N[h + 1] + RAY.direction.z * N[h + 2] > 0 ? -1 : 1; } if (d < 2e-5) sg = 1;
    }
    if (hit < 0) return -1; this.s = sg; (this.q ??= new Vector3()).set(qx, qy, qz); (this.f ??= new Vector3()).set(N[hit * 3], N[hit * 3 + 1], N[hit * 3 + 2]); return Math.sqrt(best);
  }
}
/** เมชพี่น้องที่วางซ้อนตำแหน่งเดียวกัน (โมเดลเดียวหลายวัสดุ) ใช้ต้นไม้ร่วมกัน */
const treeOf = ms => { const g = ms[0].geometry, v = ms.map(m => m.geometry.uuid + m.geometry.attributes.position.version + '|' + m.geometry.drawRange.count).join(), t = g.userData.tree; return t && t.v === v ? t : Object.assign(g.userData.tree = new Tree(ms.map(m => m.geometry)), { v }); };
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

/** ผิวของพร็อพ/เมชที่เห็นอยู่ตอนนี้ (ตำแหน่งโลกของเฟรมนี้)  thin = แผ่นบาง (ใบตอง แฮม): หนาเท่านี้ ไม่มีข้างใน */
export class Skin {
  constructor(o, { thin = 0, skip = null, prune = null } = {}) {      // skip = ชื่อวัสดุที่ไม่นับ, prune(โหนด) = จริง ข้ามทั้งกิ่ง (เช่นของที่วางอยู่ในจาน)
    const by = new Map(), add = m => {
      if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || !m.geometry.attributes.position || !shown(m) || skip?.test([m.material].flat()[0].name)) return; const k = (m.parent?.uuid ?? '') + m.matrix.elements.map(x => x.toFixed(5)).join(); let L = by.get(k); if (!L) by.set(k, L = []); L.push(m);
    }, walk = n => { add(n); for (const c of n.children) if (!prune?.(c)) walk(c); }; walk(o.o ?? o.m ?? o);
    this.L = []; this.thin = thin; for (const ms of by.values()) { const m = ms[0], t = treeOf(ms); if (!t.n) continue; const e = m.matrixWorld.elements, s = Math.cbrt(Math.abs(m.matrixWorld.determinant())) || Math.hypot(e[0], e[1], e[2]); this.L.push({ m, t, M: m.matrixWorld.clone(), I: m.matrixWorld.clone().invert(), s, box: t.box.clone().applyMatrix4(m.matrixWorld) }); }
  }
  /** ยิงจาก a ไปทาง d (โลก) ชนผิวแรกตรงไหน -> { p, n, t ระยะ } หรือ null */
  ray(a, d, far = 1) {
    const D = d.clone().normalize(), r = new THREE.Ray(), h = new Vector3(), tri = [new Vector3(), new Vector3(), new Vector3()]; let o = null;
    for (const q of this.L) { r.origin.copy(a).applyMatrix4(q.I); r.direction.copy(D).transformDirection(q.I); if (cast(q.t, r, h, tri) === null) continue; const p = h.clone().applyMatrix4(q.M), t = p.distanceTo(a); if (t > far || (o && t >= o.t)) continue; const n = new Vector3(q.t.N[q.t.hit * 3], q.t.N[q.t.hit * 3 + 1], q.t.N[q.t.hit * 3 + 2]).transformDirection(q.M); if (n.dot(D) > 0) n.negate(); o = { p, n, t }; } return o;
  }
  /** ระยะจากจุดโลก p ถึงผิว (ไกลกว่า r = null) -> { d, n } */
  at(p, r = .06) {
    let o = null; for (const q of this.L) { const R = o ? Math.min(r, Math.abs(o.d)) : r; if (q.box.distanceToPoint(p) > R) continue; A.copy(p).applyMatrix4(q.I); const d = q.t.near(A.x, A.y, A.z, R / q.s * 1.02); if (d < 0) continue; const w = q.t.q.clone().applyMatrix4(q.M), n = p.clone().sub(w), L = n.length(), sg = this.thin ? 1 : q.t.s; if (L > r || (o && L >= Math.abs(o.d))) continue; if (L > 1e-6) n.multiplyScalar(sg / L); else n.copy(q.t.f).transformDirection(q.M); o = { d: sg * L - this.thin / 2, n, q: w }; } return o;
  }
}
const A = new Vector3();
/** ผิวบนของโต๊ะ/เคาน์เตอร์ (กล่องขอบโค้งนิดเดียว) */
export class Deck {
  constructor({ y, x0, x1, z0, z1, h = .05 }) { this.c = new Vector3((x0 + x1) / 2, y - h / 2, (z0 + z1) / 2); this.e = new Vector3((x1 - x0) / 2, h / 2, (z1 - z0) / 2); }
  at(p, r = .06) {
    const x = p.x - this.c.x, y = p.y - this.c.y, z = p.z - this.c.z, a = Math.abs(x) - this.e.x, b = Math.abs(y) - this.e.y, c = Math.abs(z) - this.e.z, n = new Vector3();
    if (a <= 0 && b <= 0 && c <= 0) { const d = y - this.e.y, e = Math.max(a, c); if (d > e) n.set(0, 1, 0); else if (a > c) n.set(Math.sign(x), 0, 0); else n.set(0, 0, Math.sign(z)); return { d: Math.max(d, e), n }; }      // จมอยู่ในโต๊ะ: ขึ้นข้างบนหรือออกข้าง ไม่มีวันทะลุลงใต้โต๊ะ
    n.set(Math.max(a, 0) * Math.sign(x), Math.max(b, 0) * Math.sign(y), Math.max(c, 0) * Math.sign(z)); const d = n.length(); return d > r ? null : { d, n: n.divideScalar(d || 1) };
  }
}

/** ก้อนกลมยาวแนว X แบบคำนวณตรง ๆ (ก้อนที่กำลังม้วน ซึ่งแผ่นเปลี่ยนรูปทุกเฟรม หรือหางฟิล์มที่บิด)
 *  c = [x, y, z] กลางก้อน, r = รัศมี, half = ครึ่งความยาว, core = รัศมีไส้ตรงที่แผ่นยังพันไปไม่ถึง, cover = พันไปแล้วกี่เรเดียน (นับจากใต้ก้อน ขึ้นหลัง ข้ามหัว) */
export class Rod {
  constructor({ c, r, half = .11, core = r, cover = 99, blend = 1 }) { Object.assign(this, { c, r, half, core, cover, blend }); }
  at(p, far = .06) {
    const y = p.y - this.c[1], z = p.z - this.c[2], q = Math.hypot(y, z), x = p.x - this.c[0], e = Math.abs(x) - this.half; let R = this.r; if (this.core !== R) { let a = Math.atan2(-z, -y); if (a < -.6) a += Math.PI * 2; const k = clamp((this.cover - a) / this.blend + 1, 0, 1); R = this.core + (R - this.core) * k * k * (3 - 2 * k); }
    const d = q - R, n = new Vector3(0, y / (q || 1), z / (q || 1)); if (e > 0) { if (d <= 0) return e > far ? null : { d: e, n: n.set(Math.sign(x), 0, 0) }; const L = Math.hypot(d, e); return L > far ? null : { d: L, n: n.multiplyScalar(d / L).setX(Math.sign(x) * e / L) }; } return d > far ? null : { d, n };
  }
}

/** ก้อนรีแบบคำนวณตรง ๆ (แก้ม หน้าผาก ไหล่ ที่ขยับตามโครงกระดูก)  c = กลาง (โลก), q = การหมุน, r = [รัศมี x, y, z] */
export class Ball {
  constructor({ c, q, r }) { this.c = c.clone(); this.q = q.clone(); this.i = q.clone().invert(); this.r = r; }
  at(p, far = .06) { const [a, b, c] = this.r, v = p.clone().sub(this.c).applyQuaternion(this.i), k0 = Math.hypot(v.x / a, v.y / b, v.z / c), n = new Vector3(v.x / (a * a), v.y / (b * b), v.z / (c * c)), k1 = n.length() || 1, d = k0 * (k0 - 1) / k1; return d > far ? null : { d, n: n.divideScalar(k1).applyQuaternion(this.q) }; }
}

/** ลูกกลมตามนิ้วและฝ่ามือ วัดจากเนื้อมือจริงตอนโหลด (มือซ้าย เมตรจากข้อมือ X ปลายนิ้ว Y หลังมือ Z โป้ง)  g = ท่อน (0 ฝ่ามือ, 1-3 ข้อนิ้ว)  w = แรงดูดเข้าหาผิว */
export function handBalls(ch) {
  const m = ch.m.limb_L?.[0], w0 = ch.rp.hand_L, out = { palm: [] }; if (!m?.isSkinnedMesh) return null; const g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, by = {}, v = new Vector3(); m.updateWorldMatrix(true, false);
  for (let i = 0; i < si.count; i++) { let b = 0, w = 0; for (let j = 0; j < 4; j++) { const q = sw.getComponent(i, j); if (q > w) { w = q; b = si.getComponent(i, j); } } const n = m.skeleton.bones[b].name; if (!/^(hand|thumb|index|middle|ring|pinky)/.test(n)) continue; m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).sub(w0); (by[n.replace('_L', '')] ??= []).push(v.toArray()); }
  for (const n of ['thumb', ...FN]) {
    const J = [1, 2, 3].map(k => ch.rp[`${n}${k}_L`].clone().sub(w0)); J.push(new Vector3(...ch.rig.tip[n])); const up = new Vector3(...ch.rig.up[n]).normalize(), L = out[n] = []; L.J = J;
    for (const [k, u, w] of n === 'thumb' ? [[2, .55, .15], [3, .02, .30], [3, .52, 1], [3, .84, .4]] : [[1, .55, .14], [2, .02, .16], [2, .52, .34], [3, .02, .30], [3, .52, 1], [3, .84, .4]]) {
      const a = J[k - 1], al = J[k].clone().sub(a), len = al.length(); al.divideScalar(len); const s0 = new Vector3().crossVectors(al, up).normalize(), u0 = new Vector3().crossVectors(s0, al), B = [1e9, -1e9, 1e9, -1e9], near = [...(by[n + k] ?? []), ...(by[n + (k - 1)] ?? []), ...(by[n + (k + 1)] ?? [])];
      for (const [x, y, z] of near) { v.set(x, y, z).sub(a); if (Math.abs(v.dot(al) - u * len) > .0028) continue; const p = v.dot(u0), q = v.dot(s0); if (Math.hypot(p, q) > .016) continue; B[0] = Math.min(B[0], p); B[1] = Math.max(B[1], p); B[2] = Math.min(B[2], q); B[3] = Math.max(B[3], q); }
      if (B[0] > 1) continue; const r = Math.min(B[1] - B[0], B[3] - B[2]) / 2; L.push({ g: k, c: a.clone().addScaledVector(al, u * len).addScaledVector(u0, B[0] + r).addScaledVector(s0, (B[2] + B[3]) / 2), r, w });      // แนบด้านหน้านิ้ว (ฝั่งฝ่ามือ)
    }
  }
  // ฝ่ามือ: ช่องละ 1.6 ซม. ใช้ผิวด้านล่างจริง
  const P = [...(by.hand ?? []), ...(by.thumb1 ?? [])]; for (const n of FN) P.push(...(by[n + 1] ?? []).filter(p => p[0] < out[n].J[0].x + .012));
  for (let x = .006; x < .092; x += .016) for (let z = -.040; z < .046; z += .016) { let lo = 1e9, hi = -1e9, n = 0; for (const p of P) if (Math.abs(p[0] - x) < .008 && Math.abs(p[2] - z) < .008) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); n++; } if (n < 3 || hi - lo < .008) continue; const r = Math.min(.012, (hi - lo) / 2); out.palm.push({ g: 0, c: new Vector3(x, lo + r, z), r, w: 0 }); }
  return out;
}

// ขอบเขตข้อ [โคน, กลาง, ปลาย] / โป้ง [หุบ, ชิด, กลาง, ปลาย] (เรเดียน)  FAR = ห่างจากท่าตั้งต้นได้ไม่เกินเท่าไร  SOFT = ข้อไหนยอมขยับง่าย (โคนนิ้วขยับก่อน ข้อกลางกับปลายคงรูปมือไว้)
const LIM = { f: [[-.40, 1.62], [-.03, 1.95], [-.05, 1.25]], t: [[-.60, 1.35], [-.60, .60], [-.25, 1.0], [-.30, 1.15]] }, FAR = { f: [[-9, 9], [-.55, .75], [-.40, .50]], t: [[-.7, .7], [-.5, .5], [-.4, .5], [-.4, .5]] }, SOFT = { f: [.50, .26, .13], t: [.36, .30, .26, .20] };
/** แก้สมการเชิงเส้นเล็ก ๆ */
function solve(M, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; [b[i], b[p]] = [b[p], b[i]]; const d = M[i][i] || 1e-9; for (let j = i + 1; j < n; j++) { const f = M[j][i] / d; for (let k = i; k < n; k++) M[j][k] -= f * M[i][k]; b[j] -= f * b[i]; } } for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= M[i][k] * b[k]; b[i] = s / (M[i][i] || 1e-9); } return b; }

const FAR_K = 1.25, ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, PRESS = -.0007;      // หน้านิ้วยุบเข้าหาของนิดเดียว เส้นขอบจะได้ชนกันสนิท
/**
 * งอนิ้วให้แตะผิว + ดันมือออกถ้าจม
 *  W = ข้อมือ (โลก), q = ทิศมือ (แกน F N F×N), P = ท่านิ้วเดิม, on = ผิวที่อยากแตะ [{ at, k แรง 0-1, reach ระยะเอื้อม, palm ฝ่ามือแตะด้วย, fingers }], solids = ผิวที่ห้ามทะลุ
 *  around = ของอื่นใกล้มือ นิ้วหลบได้แต่ฝ่ามือไม่ขยับ   คืน { P ท่านิ้วใหม่, w ข้อมือใหม่ }
 */
export function conform(ch, side, W, q, P, on, solids, { move = true, around = [] } = {}) {
  const H = ch.balls, s = side === 'L' ? 1 : -1, k = ch.p.scale, qi = q.clone().invert(), w = W.clone(), up = Y.clone().applyQuaternion(q), out = { f: P.f.map(a => [...a]), th: [...P.th], sp: P.sp }, c = new Vector3(), n = new Vector3(), t = new Vector3();
  const world = p => c.set(p.x * k, p.y * k, p.z * s * k).applyQuaternion(q).add(w), local = v => { n.copy(v).applyQuaternion(qi); n.z *= s; return n; };
  /** ผิวใกล้สุดของลูกกลม: { g ช่องว่าง, n ทิศในแกนมือ, a แรงดูด } */
  const ask = (b, p, who) => {
    world(p); let o = null; const r = b.r * k; for (const S of on) { const R = who ? S.reach ?? .03 : S.fall ?? S.reach ?? .03, h = S.at(c, r + (who ? FAR_K * R : R)); if (h && (!o || h.d - r < o.g)) o = { g: h.d - r, v: h.n, R, D: S.drape ?? 1, a: S.fingers && !S.fingers.includes(who) ? 0 : S.k ?? 1, w: Math.min(1, (S.k ?? 1) * 2) }; } for (const S of solids) { const h = S.at(c, r + .002); if (h && h.d - r < PRESS && (!o || h.d - r < o.g)) o = { g: h.d - r, v: h.n, R: 1, a: 0, w: 1 }; }
    if (who) for (const S of around) { const h = S.at(c, r + .002); if (h && h.d - r < PRESS && h.d > -r * 1.3 && (!o || h.d - r < o.g)) o = { g: h.d - r, v: h.n, R: 1, a: 0, soft: 1 }; } return o;
  };
  // ฝ่ามือ: จมอยู่ = ดันออก (หลังมือหันออกจากผิว = ดันตามแนวหลังมือ มือตะแคง = ดันตามแนวผิว มือจึงไม่กระเด็นไปข้าง ๆ)  palm = ให้แตะพอดีด้วย ยิ่งไกลยิ่งดูดเบา มือที่กำลังลงจึงไม่กระตุก
  const palm = Math.max(0, ...on.map(S => S.palm ? (S.palm === true ? 1 : S.palm) * (S.k ?? 1) : 0)), PR = Math.max(.001, ...on.map(S => S.palm ? S.fall ?? S.reach ?? .03 : 0)); let fade = null; if (move) for (let i = 0; i < 6; i++) {
    let far = 0, dir = null, gap = -1e9; for (const b of H.palm) { const o = ask(b, b.c); if (!o) continue; const u = o.v.dot(up), e = PRESS * 1.5 - o.g; if (e > 0) { const x = clamp((u - .3) / .5, 0, 1), m = o.v.clone().lerp(up, x * x * (3 - 2 * x)).normalize(), a = e * o.w / Math.max(.3, m.dot(o.v)); if (a > far) { far = a; dir = m; } } else if (u >= .25) gap = Math.max(gap, e / u); }
    if (far > 1e-5) { w.addScaledVector(dir, Math.min(far, .04)); continue; } if (!palm || gap < -1) break;
    if (fade === null) { const x = clamp(-gap / PR * 2 - 1, 0, 1); fade = palm * (1 - x * x * (3 - 2 * x)); } else if (fade < .9999) break; gap *= fade; if (gap > -1e-5) break; w.addScaledVector(up, Math.max(gap, -.03));
  }
  const ax = ch.ax.L, R = [new Quaternion(), new Quaternion(), new Quaternion()], Q = new Quaternion(), J = [new Vector3(), new Vector3(), new Vector3()];
  const aims = {};      // แต่ละจุดบนนิ้วควรเหลือช่องว่างเท่าไร คิดครั้งเดียวจากท่าตั้งต้น (ใกล้ = แตะสนิท ไกล = เข้าหาบางส่วน เกินเอื้อม = ไม่ดูด) นิ้วจึงเข้าหาผิวต่อเนื่อง ไม่ดีดติดเหมือนแม่เหล็ก
  const finger = (who, near) => {      // near = นิ้วข้าง ๆ ขยับไปเท่าไร นิ้วที่ไม่โดนอะไรจะตามเพื่อน มือจึงยังเป็นรูปมือ
    const th = who === 'thumb', i = FN.indexOf(who), b0 = th ? P.th : P.f[i], base = b0.map((x, a) => x + (near?.[a] ?? 0)), x = th ? out.th : out.f[i], soft = th ? SOFT.t : SOFT.f, S = H[who], N = x.length, ay = SPREAD[i] * (P.sp + ch.sp0), lim = (th ? LIM.t : LIM.f).map(([lo, hi], a) => { const r = (th ? FAR.t : FAR.f)[a]; return [Math.max(Math.min(lo, b0[a]), b0[a] + r[0]), Math.min(Math.max(hi, b0[a]), b0[a] + r[1])]; }), tie = th ? [3, 2, .5] : [2, 1, .55]; let deep = 0, lam = 1, pd = null;
    for (let it = 0; it < 20; it++) {
      if (th) { R[0].setFromAxisAngle(X, x[0]).multiply(Q.setFromAxisAngle(Y, x[1])); R[1].copy(R[0]).multiply(Q.setFromAxisAngle(ax.thumb2, x[2])); R[2].copy(R[1]).multiply(Q.setFromAxisAngle(ax.thumb3, x[3])); }
      else { R[0].setFromAxisAngle(Y, ay).multiply(Q.setFromAxisAngle(ax[who + 1], x[0])); R[1].copy(R[0]).multiply(Q.setFromAxisAngle(ax[who + 2], x[1])); R[2].copy(R[1]).multiply(Q.setFromAxisAngle(ax[who + 3], x[2])); }
      J[0].copy(S.J[0]); J[1].copy(S.J[1]).sub(S.J[0]).applyQuaternion(R[0]).add(J[0]); J[2].copy(S.J[2]).sub(S.J[1]).applyQuaternion(R[1]).add(J[1]);
      // แกนหมุนของแต่ละข้อ กับจุดหมุน
      const AX = th ? [[X.clone(), J[0]], [Y.clone().applyQuaternion(Q.setFromAxisAngle(X, x[0])), J[0]], [ax.thumb2.clone().applyQuaternion(R[0]), J[1]], [ax.thumb3.clone().applyQuaternion(R[1]), J[2]]] : [[ax[who + 1].clone().applyQuaternion(Q.setFromAxisAngle(Y, ay)), J[0]], [ax[who + 2].clone().applyQuaternion(R[0]), J[1]], [ax[who + 3].clone().applyQuaternion(R[1]), J[2]]];
      const M = Array.from({ length: N }, () => new Array(N).fill(0)), g = new Array(N).fill(0); deep = 0; const first = !aims[who], aim = (aims[who] ??= []);
      for (let bi = 0; bi < S.length; bi++) {
        const b = S[bi], p = b.c.clone().sub(S.J[b.g - 1]).applyQuaternion(R[b.g - 1]).add(J[b.g - 1]), o = ask(b, p, who); let e = o ? o.g - PRESS : 0, W2;
        if (first) { const f = o?.a ? o.a * (1 - ease((e / o.R - .70) / (FAR_K - .70))) : 0; aim[bi] = [f > 0 ? Math.max(0, e) * (1 - f) : 0, f > 0 ? ease(f / .25) * (b.w > .35 ? b.w : b.w * o.D) / .0045 ** 2 : 0]; }
        if (!o) continue; if (e < 0) { W2 = 1 / .0012 ** 2; if (!o.soft) deep = Math.min(deep, e); e = Math.max(e, -.012); } else { e -= aim[bi][0]; W2 = aim[bi][1]; if (!W2 || e <= 0) continue; }
        const nl = local(o.v), jr = AX.map(([a, pv], j) => (th ? [0, 0, 1, 2][j] : j) < b.g ? k * t.copy(p).sub(pv).cross(a).negate().dot(nl) : 0); for (let a = 0; a < N; a++) { g[a] += W2 * jr[a] * e; for (let d = 0; d < N; d++) M[a][d] += W2 * jr[a] * jr[d]; }
      }
      const [l, f, c] = tie; for (let a = 0; a < N; a++) { if (a === l) continue; const r = 1 / soft[a] ** 2; M[a][a] += r + 1; g[a] += r * (x[a] - base[a]); }      // ท่าเดิมเป็นหลักยึด นิ้วจึงยังเป็นท่าธรรมชาติ
      { const e = (x[l] - base[l]) - c * (x[f] - base[f]), r = 1 / soft[l] ** 2; g[l] += r * e; g[f] -= c * r * e; M[l][l] += r + 1; M[f][f] += c * c * r; M[l][f] -= c * r; M[f][l] -= c * r; }      // ข้อปลายงอตามข้อกลาง
      const dx = solve(M, g.slice()).map(v => clamp(v, -.22, .22)); if (pd && dx.reduce((q, v, a) => q + v * pd[a], 0) < 0) lam = Math.max(.06, lam * .5); pd = dx;      // แกว่งกลับไปกลับมา: ก้าวสั้นลงครึ่งหนึ่ง จึงหยุดตรงผิวพอดี ไม่ดีดสลับสองท่า
      let mx = 0; for (let a = 0; a < N; a++) { const v = clamp(x[a] - lam * dx[a], lim[a][0], lim[a][1]); mx = Math.max(mx, Math.abs(v - x[a])); x[a] = v; } if (mx < .0015) break;
    } return deep;
  };
  for (let pass = 0; pass < 3; pass++) {
    const was = out.f.map((x, i) => x.map((v, a) => v - P.f[i][a])); let deep = finger('thumb'); FN.forEach((f, i) => { const L = pass ? [was[i - 1], was[i + 1]].filter(Boolean) : []; deep = Math.min(deep, finger(f, L.length ? P.f[i].map((_, a) => .45 * L.reduce((s, x) => s + x[a], 0) / L.length) : null)); }); if (!pass) continue; if (deep > -.0015 || !move) break; w.addScaledVector(up, -deep * .8);      // นิ้วเหยียดสุดแล้วยังจม: ยกมือขึ้น
  }
  return { P: out, w };
}

/** จุดยอดไม่ซ้ำของต้นไม้ (หน่วยโมเดล) */
function points(t) {
  if (t.pts) return t.pts; const seen = new Set(), L = [], T = t.T; for (let k = 0; k < t.n; k++) for (let c = 0; c < 3; c++) { const i = k * 9, x = T[i] + (c ? T[i + c * 3] : 0), y = T[i + 1] + (c ? T[i + c * 3 + 1] : 0), z = T[i + 2] + (c ? T[i + c * 3 + 2] : 0), key = Math.round(x * 2e4) * 73856093 ^ Math.round(y * 2e4) * 19349663 ^ Math.round(z * 2e4) * 83492791; if (seen.has(key)) continue; seen.add(key); L.push(x, y, z); } return t.pts = new Float32Array(L);
}
/** จุดต่ำสุดของของ (โลก) ตามทิศ dir ปกติคือลงล่าง: คืนระยะตามทิศนั้น */
export function lowest(skin, dir = new Vector3(0, -1, 0)) { let m = -1e9; for (const f of skin.L) { const P = points(f.t), e = f.M.elements, a = e[0] * dir.x + e[1] * dir.y + e[2] * dir.z, b = e[4] * dir.x + e[5] * dir.y + e[6] * dir.z, c = e[8] * dir.x + e[9] * dir.y + e[10] * dir.z, d = e[12] * dir.x + e[13] * dir.y + e[14] * dir.z; for (let i = 0; i < P.length; i += 3) m = Math.max(m, P[i] * a + P[i + 1] * b + P[i + 2] * c + d); } return m; }
/** ของชิ้น a (Skin) เลื่อนตามทิศ d ได้อีกเท่าไรจึงแตะ b: + = ยังห่าง, - = จมอยู่แล้ว, null = ไม่เจอกันในระยะ reach  (ยิงจากจุดผิวของทั้งสองชิ้น) */
export function gapAlong(a, b, d = new Vector3(0, -1, 0), reach = .12) {
  let best = null; const ray = new THREE.Ray(), hit = new Vector3(), tri = [new Vector3(), new Vector3(), new Vector3()], v = new Vector3(), D = d.clone().normalize();
  const shoot = (from, to, dir) => { for (const f of from.L) for (const o of to.L) {
    const P = points(f.t), box = o.box.clone(); box.expandByPoint(box.min.clone().addScaledVector(dir, -reach)); box.expandByPoint(box.max.clone().addScaledVector(dir, -reach)); box.expandByPoint(box.min.clone().addScaledVector(dir, reach)); box.expandByPoint(box.max.clone().addScaledVector(dir, reach)); if (!box.intersectsBox(f.box)) continue; const dl = dir.clone().transformDirection(o.I);
    for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(f.M); if (!box.containsPoint(v)) continue; ray.origin.copy(v).addScaledVector(dir, -reach).applyMatrix4(o.I); ray.direction.copy(dl); if (cast(o.t, ray, hit, tri) === null) continue; const g = hit.applyMatrix4(o.M).sub(v).dot(dir); if (best === null || g < best) best = g; }
  } };
  shoot(a, b, D); shoot(b, a, D.clone().negate()); return best;
}
/** จุดของ a ที่จมในเนื้อ b ลึกสุด (เมตร, 0 = ไม่จม) */
export function sunk(a, b, max = .03) { let m = 0, at = null; const v = new Vector3(); for (const f of a.L) { const P = points(f.t); for (const o of b.L) { if (!o.box.intersectsBox(f.box)) continue; for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(f.M); if (!o.box.containsPoint(v)) continue; const p = v.clone().applyMatrix4(o.I), d = o.t.near(p.x, p.y, p.z, max / o.s); if (d > 0 && o.t.s < 0 && d * o.s > m) { m = d * o.s; at = v.clone(); } } } } return { d: m, at }; }
/** ยิงรังสีเข้าต้นไม้กล่อง: หน้าผิวที่หันสวนรังสีอันสุดท้ายก่อนถึงเนื้อ (ผิวแรกที่เจอ) */
function cast(t, ray, hit, tri) {
  const { T, B, L, id, stack } = t; let sp = 0, best = Infinity; const o = ray.origin, d = ray.direction, ix = 1 / d.x, iy = 1 / d.y, iz = 1 / d.z; stack[sp++] = 0;
  while (sp) {
    const m = stack[--sp], b = m * 6, x0 = (B[b] - o.x) * ix, x1 = (B[b + 3] - o.x) * ix, y0 = (B[b + 1] - o.y) * iy, y1 = (B[b + 4] - o.y) * iy, z0 = (B[b + 2] - o.z) * iz, z1 = (B[b + 5] - o.z) * iz, a = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), c = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)); if (!(a <= c + 1e-9) || a > best) continue; const l = L[m * 2], e = L[m * 2 + 1]; if (l >= 0) { stack[sp++] = l; stack[sp++] = e; continue; }
    for (let i = -l - 1; i < e; i++) { const k = id[i] * 9; tri[0].set(T[k], T[k + 1], T[k + 2]); tri[1].set(T[k + 3], T[k + 4], T[k + 5]).add(tri[0]); tri[2].set(T[k + 6], T[k + 7], T[k + 8]).add(tri[0]); const p = ray.intersectTriangle(tri[0], tri[1], tri[2], false, A); if (!p) continue; const q = p.distanceTo(o); if (q < best) { best = q; hit.copy(p); t.hit = id[i]; } }
  }
  return best < Infinity ? best : null;
}
