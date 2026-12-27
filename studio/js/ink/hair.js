// ผมยาวที่พลิ้วเอง: เส้นนำจาก blender/ink_mane.py แกว่งตามน้ำหนัก การเดิน และลม ไม่จมหัว คอ เสื้อ แขน แล้วเนื้อผมทุกปอยตามเส้นนำไป
// คิดเป็นช่วงละ 1/30 วินาที (ข้างในซอยย่อย 1/120)  สภาพผม = ตำแหน่งจุดของเส้นนำเทียบกับหัว
//  - ถ่ายคลิป: ผู้กำกับ (Director.#hair) คิดเรียงตั้งแต่ก่อนช็อตเริ่มแล้วจำไว้ ภาพจึงยังขึ้นกับเวลาอย่างเดียว
//  - หน้าที่ไม่มีผู้กำกับ (ดูตัวละคร เมนู เดินเล่น): live() เดินตามเวลาจริง ถ้าเวลากระโดดก็เริ่มจากผมที่ห้อยนิ่งแล้ว
import * as THREE from 'three';

const { Vector3, Quaternion, Matrix4 } = THREE;
export const HAIR_STEP = 1 / 30;
const G9 = 9.81, SS = 4;                          // แรงโน้มถ่วง, ตารางเส้นละเอียดกี่ช่องต่อหนึ่งช่วงจุด
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ramp = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/** นิสัยของผมแต่ละชนิด: bend ความแข็งของเส้น (rad/s) [โคน, ปลาย], hold ดึงกลับทรงที่ปั้นไว้ [โคน, หมดที่ระยะ ม.], air อากาศจับเส้น (1/วินาที ที่ลม 1 ม./วินาที), wave เป็นคลื่นแค่ไหนเมื่ออากาศไหลผ่าน, stick เกาะกลุ่มกับปอยข้าง ๆ */
const KIND = {
  fringe: { bend: [34, 26], hold: [30, .16], air: 1.1, wave: .35, stick: 0 },
  side: { bend: [27, 23], hold: [20, .10], air: 1.35, wave: 1, stick: 1 },
  back: { bend: [27, 23], hold: [20, .10], air: 1.35, wave: 1, stick: 1 },
  mid: { bend: [27, 21], hold: [20, .10], air: 1.2, wave: .8, stick: 1 },
  in: { bend: [26, 18], hold: [16, .08], air: 1.0, wave: .6, stick: 1 },
  thin: { bend: [27, 22], hold: [20, .10], air: 1.35, wave: 1.1, stick: 1 },
};
const RUB = 2.0, DRAG = 2;                         // ผมเสียดสีกันเอง: หน่วงเทียบกับหัวและตัว (1/วินาที) แกว่งแล้วค่อย ๆ หยุด, ยิ่งสะบัดแรงยิ่งหน่วงมาก (ปลายผมจึงไม่ดีด)
const SOFT = .5;                                   // เส้นที่งอเกินทรงนิ่งไปมากกว่านี้ (เรเดียน) เริ่มอ่อนแรง: ผมที่หย่อนจึงพับลงตามน้ำหนัก ไม่ม้วนค้างเป็นห่วง

// ---------------------------------------------------------------- ควอเทอร์เนียนบนอาเรย์ (x, y, z, w)
/** E ที่แกน z = d, แกน y ใกล้ u ที่สุด */
function basisQ(dx, dy, dz, ux, uy, uz, out, o) {
  const m = new Matrix4(), z = new Vector3(dx, dy, dz).normalize(), y = new Vector3(ux, uy, uz); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new Vector3().crossVectors(y, z);
  const q = new Quaternion().setFromRotationMatrix(m.makeBasis(x, y, z)); out[o] = q.x; out[o + 1] = q.y; out[o + 2] = q.z; out[o + 3] = q.w;
}

/** ลมของช็อต: v = ความเร็วลม [x, y, z] เมตร/วินาที (1 = ลมแผ่ว 2.5 = ผมปลิว 4 = ลมแรง), gust = กระโชก 0-1, wave = เป็นลอน 0-1 */
export function makeWind(v = [0, 0, 0], { gust = .35, wave = 1, seed = 0 } = {}) { return { v: [v[0], v[1], v[2]], gust, wave, seed }; }
/** ความแรงลมขึ้นลงเป็นกระโชก */
const gusty = (W, t) => 1 + W.gust * (.6 * Math.sin(t * 1.7 + W.seed) + .4 * Math.sin(t * 3.3 + 1.3 + W.seed * 2.1));

/** จุดตัวอย่างบนผิวตัว (หัว คอ เสื้อ แขน) ที่ผมไปโดนได้ ห่างกันราว 14 มม. พร้อมทิศผิวจริง และน้ำหนักกระดูก */
function surfels(ch) {
  const out = [], bones = [], seen = new Map(), R = .0135, C = .0145;
  const want = { tee: p => p.y > .90, apron: p => p.y > .90, face: p => p.y < 1.56, limb_L: p => p.x < .56, limb_R: p => p.x > -.56, skirt: p => p.y > .84 };
  for (const n in want) for (const o of ch.m[n] ?? []) {
    const g = o.geometry, P = g.attributes.position, I = g.index, N = new Float32Array(P.count * 3), a = new Vector3(), b = new Vector3(), c = new Vector3(), gi = g.attributes.skinIndex, gw = g.attributes.skinWeight, ix = i => I ? I.getX(i) : i, m = I ? I.count : P.count;
    for (let i = 0; i < m; i += 3) { const q = [ix(i), ix(i + 1), ix(i + 2)]; a.fromBufferAttribute(P, q[0]); b.fromBufferAttribute(P, q[1]).sub(a); c.fromBufferAttribute(P, q[2]).sub(a); b.cross(c); for (const j of q) { N[j * 3] += b.x; N[j * 3 + 1] += b.y; N[j * 3 + 2] += b.z; } }
    const grid = new Map(), key = (x, y, z) => x + ',' + y + ',' + z;
    for (let i = 0; i < P.count; i++) {
      a.fromBufferAttribute(P, i); if (!want[n](a)) continue; b.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (b.lengthSq() < 1e-16) continue; b.normalize();
      const X = Math.floor(a.x / C), Y = Math.floor(a.y / C), Z = Math.floor(a.z / C); let ok = true;
      for (let x = X - 1; ok && x <= X + 1; x++) for (let y = Y - 1; ok && y <= Y + 1; y++) for (let z = Z - 1; ok && z <= Z + 1; z++) for (const s of grid.get(key(x, y, z)) ?? []) if (s.p.distanceToSquared(a) < R * R && s.n.dot(b) > .4) { ok = false; break; }
      if (!ok) continue; const s = { p: a.clone(), n: b.clone(), b: [], w: [] }; let sum = 0;
      for (let k = 0; k < 4; k++) { const w = gw.getComponent(i, k); if (w < .02) continue; const bi = gi.getComponent(i, k), bo = o.skeleton.bones[bi]; if (!seen.has(bo.name)) { seen.set(bo.name, bones.length); bones.push({ b: bo, inv: o.skeleton.boneInverses[bi] }); } s.b.push(seen.get(bo.name)); s.w.push(w); sum += w; }
      s.w = s.w.map(w => w / sum); (grid.get(key(X, Y, Z)) ?? grid.set(key(X, Y, Z), []).get(key(X, Y, Z))).push(s); out.push(s);
    }
  }
  const n = out.length, S = { n, bones, p: new Float32Array(n * 3), d: new Float32Array(n * 3), b: new Uint8Array(n * 4), w: new Float32Array(n * 4) };
  out.forEach((s, i) => { s.p.toArray(S.p, i * 3); s.n.toArray(S.d, i * 3); s.b.forEach((b, k) => { S.b[i * 4 + k] = b; S.w[i * 4 + k] = s.w[k]; }); }); return S;
}

export class Mane {
  constructor(ch) {
    this.ch = ch; const src = ch.m.hair[0], sk = src.skeleton; this.inv = sk.boneInverses[sk.bones.indexOf(ch.b.head)].clone();
    this.S = surfels(ch); this.#guides(ch.rig.mane); this.#bind(src); this.#pairs();
    const n = this.S.n; this.sk = [0, 1].map(() => ({ d: null, p: new Float64Array(n * 3), n: new Float64Array(n * 3) })); this.sp = new Float64Array(n * 3); this.sn = new Float64Array(n * 3);
    this.head = new Int32Array(4096); this.next = new Int32Array(n); this.last = null;
    this.bc = Math.max(0, this.S.bones.findIndex(b => b.b.name === 'chest'));
  }

  // ------------------------------------------------------------ เตรียมข้อมูล (ครั้งเดียวตอนโหลด)
  #guides(defs) {
    let n = 0; const G = this.G = defs.map(d => { const g = { t: d.t, c: d.c ?? -1, k: d.k, o: d.o, a: n, n: d.p.length / 3 }; n += g.n; return g; }); this.N = n;
    const P = this.P = new Float64Array(n * 3), U = this.U = new Float64Array(n * 3), E = this.E0 = new Float64Array(n * 4), D = this.dq = new Float64Array(n * 4); this.len = new Float64Array(n); this.kb = new Float64Array(n); this.kh = new Float64Array(n); this.air = new Float64Array(n); this.wv = new Float64Array(n * 2); this.off = new Float64Array(n); this.free = new Uint8Array(n); this.arc = new Float64Array(n); this.gi = new Uint16Array(n);
    defs.forEach((d, i) => { P.set(d.p, G[i].a * 3); U.set(d.u, G[i].a * 3); });
    const q = new Quaternion(), r = new Quaternion();
    G.forEach((g, gi) => {
      const K = KIND[g.t], e = g.a + g.n; let s = 0;
      for (let i = g.a; i < e - 1; i++) { const a = i * 3, b = a + 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2]; this.len[i] = Math.hypot(dx, dy, dz); basisQ(dx, dy, dz, U[a] + U[b], U[a + 1] + U[b + 1], U[a + 2] + U[b + 2], E, i * 4); if (i > g.a) { q.fromArray(E, i * 4 - 4).invert().multiply(r.fromArray(E, i * 4)); q.toArray(D, i * 4); } }
      for (let i = g.a; i < e; i++) { const f = i - g.a; this.gi[i] = gi; this.free[i] = f >= g.k ? 1 : 0; if (f >= g.k) s += this.len[i - 1]; this.arc[i] = s; const c = ramp(0, .30, s); this.kb[i] = K.bend[0] + (K.bend[1] - K.bend[0]) * c; this.kh[i] = K.hold[0] * (1 - ramp(0, K.hold[1], s - .02)); this.air[i] = K.air * (.90 + .20 * (((g.c < 0 ? gi : g.c) * .618034) % 1)); this.off[i] = g.o; }
      g.s = s; const lk = ((g.c < 0 ? gi : g.c) * .618034) % 1, th = Math.atan2(P[(g.a + g.k - 1) * 3], P[(g.a + g.k - 1) * 3 + 2] + .03); for (let i = g.a; i < e; i++) { this.wv[i * 2] = K.wave * (.75 + .5 * (((g.c < 0 ? gi : g.c) * .414214) % 1)) * ramp(0, .34, this.arc[i]); this.wv[i * 2 + 1] = 1.5 * Math.sin(th * 1.35 + .5) + 1.7 * (lk - .5); }
    });
    this.#carry(P, E, D);
    // ทิศออกนอกของแต่ละจุด เทียบกับกรอบของท่อนก่อนหน้าและท่อนถัดไป
    const L = this.ul = new Float64Array(n * 6), v = new Vector3(); for (const g of G) for (let i = g.a; i < g.a + g.n; i++) { const p = Math.max(g.a, i - 1), t = Math.min(g.a + g.n - 2, i); v.fromArray(U, i * 3).applyQuaternion(q.fromArray(E, p * 4).invert()).toArray(L, i * 6); v.fromArray(U, i * 3).applyQuaternion(q.fromArray(E, t * 4).invert()).toArray(L, i * 6 + 3); }
    // ตารางเส้นละเอียด
    let m = 0; for (const g of G) { g.s0 = m; m += (g.n - 1) * SS + 1; } this.tab = new Float32Array(m * 12); this.M = m; this.up = new Float64Array(n * 3); this.CR = []; for (let k = 0; k < SS; k++) { const t = k / SS; this.CR.push([-.5 * t + t * t - .5 * t * t * t, 1 - 2.5 * t * t + 1.5 * t * t * t, .5 * t + 2 * t * t - 1.5 * t * t * t, -.5 * t * t + .5 * t * t * t, -.5 + 2 * t - 1.5 * t * t, -5 * t + 4.5 * t * t, .5 + 4 * t - 4.5 * t * t, -t + 1.5 * t * t]); } this.CR.push([0, 0, 1, 0, 0, -.5, 0, .5]);
  }
  /** ผมทุกเส้นถูกน้ำหนักดึงให้ตรงลง  หามุมข้อ (dg) ที่ทำให้ตอนห้อยนิ่งแล้วได้ทรงที่ปั้นไว้พอดี: ไล่แรงจากปลายขึ้นโคน  จำแรงตึง (t0) กับมุมที่ฝืนไว้ (q0) ตอนนิ่งด้วย */
  #carry(P, E, D) {
    const body = i => { const { n, p, d } = this.S, a = i * 3, q = []; let m = .0018; for (let j = 0; j < n; j++) { const b = j * 3, x = P[a] - p[b], y = P[a + 1] - p[b + 1], z = P[a + 2] - p[b + 2], e = x * x + y * y + z * z; if (e < .0018) { q.push([e, b, x * d[b] + y * d[b + 1] + z * d[b + 2]]); if (e < m) m = e; } } if (!q.length) return null; let D = 0, w = 0; const v = new Vector3(); for (const [e, b, k] of q) { const g = Math.exp(-(e - m) / .000121); D += g * k; w += g; v.x += g * d[b]; v.y += g * d[b + 1]; v.z += g * d[b + 2]; } return { gap: D / w - this.off[i], n: v.normalize() }; };
    const dt = 1 / 120, g = G9 * dt * dt, Z = this.dg = new Float64Array(D), Q = this.q0 = new Float64Array(this.N), T0 = this.t0 = new Float64Array(this.N), q = new Quaternion(), r = new Quaternion(), u = new Vector3(), B = new Vector3(), c = new Vector3(), t = new Vector3();
    for (const o of this.G) {
      B.set(0, -g, 0); const i0 = o.a + o.k - 1;
      for (let i = o.a + o.n - 2; i >= i0; i--) {
        const on = body(i + 1); if (on) { const q = B.dot(on.n); if (q < 0) B.addScaledVector(on.n, -q * (1 - ramp(.003, .010, on.gap))); }      // ตรงที่พาดไหล่หรือแนบหลัง ตัวรับน้ำหนักไว้ เส้นไม่ต้องพยุงตัวเอง
        const w = (this.kb[i + 1] * dt) ** 2, k = w / (1 + w), L = this.len[i], z = i > i0 ? .35 : 0; u.set(P[i * 3 + 3] - P[i * 3], P[i * 3 + 4] - P[i * 3 + 1], P[i * 3 + 5] - P[i * 3 + 2]).normalize();
        const b = B.dot(u); c.copy(B).addScaledVector(u, -b).multiplyScalar(-1 / (1 - z)); let s = c.length() / (k * L); if (s > .80) { c.multiplyScalar(.80 / s); s = .80; } Q[i] = s; const cs = Math.sqrt(1 - s * s);
        t.copy(u).multiplyScalar(cs).addScaledVector(c, 1 / (k * L)).normalize(); r.fromArray(E, i * 4); q.setFromUnitVectors(u, t).multiply(r); r.fromArray(E, i * 4 - 4).invert().multiply(q).toArray(Z, i * 4);      // กรอบของเป้า เทียบกับท่อนก่อนหน้า
        c.addScaledVector(u, k * L * (cs - 1)); const lam = b + (1 - z) * c.dot(u); T0[i] = lam; B.set(0, -g, 0).addScaledVector(c, -z).addScaledVector(u, lam);
      }
    }
  }
  /** ผูกเนื้อผมกับตารางเส้นที่ทรงตั้งต้น: วาดทรงตั้งต้นแล้วได้โมเดลเดิมเป๊ะ */
  #bind(src) {
    const g0 = src.geometry, P = g0.attributes.position, N = g0.attributes.normal, H = g0.attributes._hair, n = P.count; this.#table(this.P);
    const A = this.vi = new Int32Array(n), F = this.vf = new Float32Array(n), O = this.vo = new Float32Array(n * 6), W = [], T = this.tab, m = new THREE.Matrix3(), p = new Vector3(), d = new Vector3();
    const put = (gi, v, i, O, o) => { const g = this.G[gi], x = clamp(v, 0, 1) * (g.n - 1) * SS, j = Math.min(Math.floor(x), (g.n - 1) * SS - 1), f = x - j, a = (g.s0 + j) * 12, L = k => T[a + k] * (1 - f) + T[a + 12 + k] * f; m.set(L(3), L(6), L(9), L(4), L(7), L(10), L(5), L(8), L(11)).invert(); p.set(P.getX(i) - L(0), P.getY(i) - L(1), P.getZ(i) - L(2)).applyMatrix3(m); d.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(m); p.toArray(O, o); d.toArray(O, o + 3); return [g.s0 + j, f]; };
    for (let i = 0; i < n; i++) { const a = Math.round(H.getX(i)), b = Math.round(H.getY(i)), w = H.getZ(i), v = H.getW(i); if (a < 0) { A[i] = -1; continue; } [A[i], F[i]] = put(a, v, i, O, i * 6); if (w > .001 && b !== a) { const o = [], [j, f] = put(b, v, i, o, 0); W.push([i, w, j, f, ...o]); } }
    this.mix = { n: W.length, i: new Int32Array(W.map(w => w[0])), w: new Float32Array(W.map(w => w[1])), j: new Int32Array(W.map(w => w[2])), f: new Float32Array(W.map(w => w[3])), o: new Float32Array(W.flatMap(w => w.slice(4))) };
    const g = this.geo = new THREE.BufferGeometry(); for (const k of ['uv', '_region', '_paint']) if (g0.attributes[k]) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index);
    const dyn = (k, from) => { const a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); a.setUsage(THREE.DynamicDrawUsage); if (from) for (let i = 0; i < n; i++) a.setXYZ(i, from.getX(i), from.getY(i), from.getZ(i)); g.setAttribute(k, a); return a.array; }; this.vp = dyn('position', P); this.vn = dyn('normal', N); this.vt = dyn('_tang');
    for (let i = 0; i < n; i++) if (A[i] < 0) { p.set(0, 0, 1); d.fromBufferAttribute(N, i); const up = new Vector3().fromBufferAttribute(P, i).sub(new Vector3(0, 1.67, -.03)); up.addScaledVector(d, -up.dot(d)).normalize().toArray(this.vt, i * 3); }
    const o = this.mesh = new THREE.Mesh(g, src.material); o.name = 'hair'; o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; o.userData = src.userData; o.onBeforeRender = src.onBeforeRender; o.matrixAutoUpdate = false; o.matrix.copy(this.inv); this.ch.b.head.add(o);
    // เงาที่ผมทอดลงหน้า: เฉพาะโดมกับหน้าม้า ขอบเงาจึงเรียบ (ปอยยาวไม่ทอดเงาเป็นริ้วลงคอกับเสื้อ)
    const I = g0.index.array, S = [], ok = i => A[i] < 0 || this.G[Math.round(H.getX(i))].t === 'fringe'; for (let i = 0; i < I.length; i += 3) if (ok(I[i])) S.push(I[i], I[i + 1], I[i + 2]);
    const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); c.setIndex(S); const s = this.caster = new THREE.Mesh(c, new THREE.MeshBasicMaterial({ colorWrite: false })); s.name = 'hairshadow'; s.castShadow = true; s.frustumCulled = false; s.layers.set(1); s.matrixAutoUpdate = false; s.matrix.copy(this.inv); this.ch.b.head.add(s);
    src.parent.remove(src); this.ch.m.hair = [o];
  }
  /** ปอยข้าง ๆ เกาะกลุ่มกัน: คู่จุดที่อยู่ใกล้กันตอนทรงตั้งต้น */
  #pairs() {
    const L = [], P = this.P, G = this.G, D = (i, j) => Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]);
    G.forEach((g, a) => {
      if (!KIND[g.t].stick) return; const near = []; G.forEach((h, b) => { if (b === a || !KIND[h.t].stick || h.t === 'thin') return; let s = 0, c = 0; for (let i = g.a + g.k; i < g.a + g.n; i += 2) { let m = 9; for (let j = h.a + h.k; j < h.a + h.n; j++) m = Math.min(m, D(i, j)); s += Math.min(m, .12); c++; } near.push([s / c, b]); }); near.sort((x, y) => x[0] - y[0]);
      for (const [d, b] of near.slice(0, g.t === 'thin' ? 1 : 4)) { if (d > .055 && g.t !== 'thin') continue; const h = G[b]; for (let i = g.a + g.k; i < g.a + g.n; i++) { let m = 9, k = -1; for (let j = h.a + h.k; j < h.a + h.n; j++) { const q = D(i, j); if (q < m) { m = q; k = j; } } if (k < 0 || m > .075) continue; const f = Math.min(this.arc[i], this.arc[k]) / Math.min(g.s, h.s); L.push([i, k, m, KIND[g.t].stick * Math.min(1, KIND[h.t].stick) * (g.t === 'thin' ? 1.9 : g.c === h.c ? 1 : g.t === 'back' && h.t === 'back' || g.t === 'side' && h.t === 'side' ? .75 - .45 * f : .8), f]); } }
    });
    this.pr = { n: L.length, a: new Uint16Array(L.map(q => q[0])), b: new Uint16Array(L.map(q => q[1])), d: new Float64Array(L.map(q => q[2])), k: new Float64Array(L.map(q => q[3] * (g => 13 - 9.5 * g)(ramp(.05, .85, q[4])))), c: new Float64Array(L.map(q => q[3] * (g => 5 - 3.2 * g)(ramp(.05, .9, q[4])))) };
  }

  // ------------------------------------------------------------ วาด: จุดของเส้นนำ (เทียบกับหัว) -> เนื้อผม
  /** กรอบของทุกท่อนไล่จากโคน (หมุนน้อยที่สุดให้ตรงเส้น) แล้วทำเส้นละเอียด: ตำแหน่ง, ข้าง, ออกนอก, ตามเส้น */
  #table(X) {
    const { E0, dq, ul, up, tab: T, CR } = this; let ex, ey, ez, ew;
    for (const g of this.G) {
      const a = g.a, e = a + g.n; let lx = 0, ly = 0, lz = 0;
      for (let i = a; i < e; i++) {
        if (i < e - 1) {
          let qx, qy, qz, qw; if (i < a + g.k - 1) { qx = E0[i * 4]; qy = E0[i * 4 + 1]; qz = E0[i * 4 + 2]; qw = E0[i * 4 + 3]; }
          else {
            const o = i * 4, bx = dq[o], by = dq[o + 1], bz = dq[o + 2], bw = dq[o + 3]; qx = ew * bx + ex * bw + ey * bz - ez * by; qy = ew * by - ex * bz + ey * bw + ez * bx; qz = ew * bz + ex * by - ey * bx + ez * bw; qw = ew * bw - ex * bx - ey * by - ez * bz;
            const px = 2 * (qx * qz + qw * qy), py = 2 * (qy * qz - qw * qx), pz = 1 - 2 * (qx * qx + qy * qy), k = i * 3; let dx = X[k + 3] - X[k], dy = X[k + 4] - X[k + 1], dz = X[k + 5] - X[k + 2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
            let sx = py * dz - pz * dy, sy = pz * dx - px * dz, sz = px * dy - py * dx, sw = 1 + px * dx + py * dy + pz * dz; if (sw < 1e-4) { sx = 0; sy = 0; sz = 0; sw = 1; } const n = 1 / Math.hypot(sx, sy, sz, sw); sx *= n; sy *= n; sz *= n; sw *= n;
            const tx = sw * qx + sx * qw + sy * qz - sz * qy, ty = sw * qy - sx * qz + sy * qw + sz * qx, tz = sw * qz + sx * qy - sy * qx + sz * qw, tw = sw * qw - sx * qx - sy * qy - sz * qz; const m = 1 / Math.hypot(tx, ty, tz, tw); qx = tx * m; qy = ty * m; qz = tz * m; qw = tw * m;
          }
          const o = i * 6, r = (vx, vy, vz) => { const cx = 2 * (qy * vz - qz * vy), cy = 2 * (qz * vx - qx * vz), cz = 2 * (qx * vy - qy * vx); return [vx + qw * cx + qy * cz - qz * cy, vy + qw * cy + qz * cx - qx * cz, vz + qw * cz + qx * cy - qy * cx]; };
          const n = r(ul[o + 3], ul[o + 4], ul[o + 5]); if (i === a) { up[i * 3] = n[0]; up[i * 3 + 1] = n[1]; up[i * 3 + 2] = n[2]; } else { up[i * 3] = lx + n[0]; up[i * 3 + 1] = ly + n[1]; up[i * 3 + 2] = lz + n[2]; }
          const f = r(ul[o + 6], ul[o + 7], ul[o + 8]); lx = f[0]; ly = f[1]; lz = f[2]; ex = qx; ey = qy; ez = qz; ew = qw;
        } else { up[i * 3] = lx; up[i * 3 + 1] = ly; up[i * 3 + 2] = lz; }
      }
      for (let i = a; i < e - 1; i++) {
        const b = i * 3, c = b + 3, z = i === e - 2 ? SS : SS - 1; for (let s = 0; s <= z; s++) {
          const w = CR[s], f = s / SS, o = (g.s0 + (i - a) * SS + s) * 12, C = [0, 0, 0], V = [0, 0, 0], N = [0, 0, 0];
          for (let k = 0; k < 3; k++) { const x1 = X[b + k], x2 = X[c + k], x0 = i > a ? X[b - 3 + k] : 2 * x1 - x2, x3 = i < e - 2 ? X[c + 3 + k] : 2 * x2 - x1; C[k] = w[0] * x0 + w[1] * x1 + w[2] * x2 + w[3] * x3; V[k] = w[4] * x0 + w[5] * x1 + w[6] * x2 + w[7] * x3; N[k] = up[b + k] * (1 - f) + up[c + k] * f; }
          let l = 1 / (Math.hypot(V[0], V[1], V[2]) || 1); V[0] *= l; V[1] *= l; V[2] *= l; const h = N[0] * V[0] + N[1] * V[1] + N[2] * V[2]; N[0] -= h * V[0]; N[1] -= h * V[1]; N[2] -= h * V[2]; l = 1 / (Math.hypot(N[0], N[1], N[2]) || 1); N[0] *= l; N[1] *= l; N[2] *= l;
          T[o] = C[0]; T[o + 1] = C[1]; T[o + 2] = C[2]; T[o + 3] = V[1] * N[2] - V[2] * N[1]; T[o + 4] = V[2] * N[0] - V[0] * N[2]; T[o + 5] = V[0] * N[1] - V[1] * N[0]; T[o + 6] = N[0]; T[o + 7] = N[1]; T[o + 8] = N[2]; T[o + 9] = V[0]; T[o + 10] = V[1]; T[o + 11] = V[2];
        }
      }
    }
  }
  /** วาดผมตามสภาพ X (จุดของเส้นนำ เทียบกับหัว) */
  draw(X) {
    if (this.drawn === X) return; this.drawn = X; this.#table(X); const { vi, vf, vo, vp, vn, vt, tab: T, mix: B } = this, n = vi.length;
    for (let i = 0; i < n; i++) {
      const j = vi[i]; if (j < 0) continue; const a = j * 12, b = a + 12, f = vf[i], e = 1 - f, o = i * 6, p = i * 3, sx = T[a + 3] * e + T[b + 3] * f, sy = T[a + 4] * e + T[b + 4] * f, sz = T[a + 5] * e + T[b + 5] * f, ux = T[a + 6] * e + T[b + 6] * f, uy = T[a + 7] * e + T[b + 7] * f, uz = T[a + 8] * e + T[b + 8] * f, tx = T[a + 9] * e + T[b + 9] * f, ty = T[a + 10] * e + T[b + 10] * f, tz = T[a + 11] * e + T[b + 11] * f, x = vo[o], y = vo[o + 1], z = vo[o + 2], q = vo[o + 3], r = vo[o + 4], s = vo[o + 5];
      vp[p] = T[a] * e + T[b] * f + sx * x + ux * y + tx * z; vp[p + 1] = T[a + 1] * e + T[b + 1] * f + sy * x + uy * y + ty * z; vp[p + 2] = T[a + 2] * e + T[b + 2] * f + sz * x + uz * y + tz * z;
      vn[p] = sx * q + ux * r + tx * s; vn[p + 1] = sy * q + uy * r + ty * s; vn[p + 2] = sz * q + uz * r + tz * s; vt[p] = tx; vt[p + 1] = ty; vt[p + 2] = tz;
    }
    for (let k = 0; k < B.n; k++) {      // ผืนหน้าม้า: เฉลี่ยสองเส้นนำข้างกัน
      const p = B.i[k] * 3, w = B.w[k], v = 1 - w, a = B.j[k] * 12, b = a + 12, f = B.f[k], e = 1 - f, o = k * 6, O = B.o, L = c => T[a + c] * e + T[b + c] * f;
      for (let c = 0; c < 3; c++) { const S = L(3 + c), U = L(6 + c), V = L(9 + c); vp[p + c] = vp[p + c] * v + w * (L(c) + S * O[o] + U * O[o + 1] + V * O[o + 2]); vn[p + c] = vn[p + c] * v + w * (S * O[o + 3] + U * O[o + 4] + V * O[o + 5]); vt[p + c] = vt[p + c] * v + w * V; }
    }
    for (const k of ['position', 'normal', '_tang']) this.geo.attributes[k].needsUpdate = true;
  }

  // ------------------------------------------------------------ ฟิสิกส์
  /** ท่าทางตอนนี้ที่ผมต้องรู้: หัว กระดูกใต้ผิวตัว ลม เวลา (เรียกหลัง apply และอัปเดตเมทริกซ์แล้ว) */
  drive(W, t) {
    const B = this.S.bones, m = new Float64Array(16 + B.length * 12), M = new Matrix4(); M.multiplyMatrices(this.ch.b.head.matrixWorld, this.inv).toArray(m, 0);
    B.forEach((b, i) => { const e = M.multiplyMatrices(b.b.matrixWorld, b.inv).elements, o = 16 + i * 12; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[o + c * 3 + r] = e[c * 4 + r]; }); return { m, W, t };
  }
  /** ผิวตัว ณ ท่า d (จำสองท่าล่าสุดไว้) */
  #skin(d) {
    const A = this.sk; if (A[0].d === d.m) return A[0]; if (A[1].d === d.m) return A[1]; const o = A.old = 1 - (A.old ?? 0), K = A[o], { n, p, d: q, b, w } = this.S, m = d.m; K.d = d.m;
    for (let i = 0; i < n; i++) { const a = i * 3, c = i * 4, x = p[a], y = p[a + 1], z = p[a + 2], u = q[a], v = q[a + 1], r = q[a + 2]; let X = 0, Y = 0, Z = 0, U = 0, V = 0, R = 0; for (let k = 0; k < 4; k++) { const g = w[c + k]; if (!g) continue; const e = 16 + b[c + k] * 12; X += g * (m[e] * x + m[e + 3] * y + m[e + 6] * z + m[e + 9]); Y += g * (m[e + 1] * x + m[e + 4] * y + m[e + 7] * z + m[e + 10]); Z += g * (m[e + 2] * x + m[e + 5] * y + m[e + 8] * z + m[e + 11]); U += g * (m[e] * u + m[e + 3] * v + m[e + 6] * r); V += g * (m[e + 1] * u + m[e + 4] * v + m[e + 7] * r); R += g * (m[e + 2] * u + m[e + 5] * v + m[e + 8] * r); } const l = 1 / (Math.hypot(U, V, R) || 1); K.p[a] = X; K.p[a + 1] = Y; K.p[a + 2] = Z; K.n[a] = U * l; K.n[a + 1] = V * l; K.n[a + 2] = R * l; }
    return K;
  }
  /** สภาพเริ่ม: ทรงที่ปั้นไว้ ติดไปกับหัว */
  begin(d) { const x = new Float64Array(this.N * 3); this.#put(d.m, this.P, x); return { x, v: new Float64Array(this.N * 3), f: [...d.W.v], p: [0, 0, 0], T: new Float64Array(this.t0) }; }
  #put(m, P, x) { for (let i = 0; i < P.length; i += 3) { const a = P[i], b = P[i + 1], c = P[i + 2]; x[i] = m[0] * a + m[4] * b + m[8] * c + m[12]; x[i + 1] = m[1] * a + m[5] * b + m[9] * c + m[13]; x[i + 2] = m[2] * a + m[6] * b + m[10] * c + m[14]; } }
  /** สภาพ (โลก) -> จุดเทียบกับหัว สำหรับเก็บไว้วาด */
  local(st, d) { const o = new Float32Array(this.N * 3), m = new Float64Array(new Matrix4().fromArray(d.m).invert().elements); this.#put(m, st.x, o); return o; }
  /** ปล่อยให้ผมห้อยนิ่ง ณ ท่า d (sec วินาที) */
  settle(d, sec = 2.4) { const st = this.begin(d), n = Math.round(sec / HAIR_STEP); for (let i = 0; i < n; i++) { const t = d.t - (n - i) * HAIR_STEP; this.advance(st, { m: d.m, W: d.W, t }, { m: d.m, W: d.W, t: t + HAIR_STEP }, HAIR_STEP, i < n * .6 ? 4 : 1); } return st; }

  /** เดินเวลา h วินาที ระหว่างท่า A กับท่า B  damp = หน่วงเพิ่ม (1/วินาที) */
  advance(st, A, B, h, damp = 0) {
    const mA = A.m, mB = B.m, hx = mA[0] * 0 + mA[4] * 1.5 + mA[12], hy = mA[5] * 1.5 + mA[13], hz = mA[6] * 1.5 + mA[14], jump = Math.hypot(mB[4] * 1.5 + mB[12] - hx, mB[5] * 1.5 + mB[13] - hy, mB[6] * 1.5 + mB[14] - hz), sc = Math.hypot(mB[0], mB[1], mB[2]), turn = (mA[0] * mB[0] + mA[1] * mB[1] + mA[2] * mB[2] + mA[8] * mB[8] + mA[9] * mB[9] + mA[10] * mB[10]) / (2 * sc * sc);
    if (jump > .10 + 5 * h || turn < .35) { const q = this.settle(B, 1.6); st.x.set(q.x); st.v.set(q.v); st.f = q.f; st.p = q.p; st.T.set(q.T); return st; }      // ตัวละครย้ายที่ (ตัดฉาก): เริ่มใหม่จากผมที่ห้อยนิ่ง
    const { N, G, P, len, kb, kh, air, wv, arc, off, free, dg, dq: ds, t0, q0, E0, pr, S, sp, sn } = this, { x, v } = st, n = Math.max(1, Math.round(h * 120)), dt = h / n, SA = this.#skin(A), SB = this.#skin(B), W = B.W, p = this.px ??= new Float64Array(N * 3), fa = this.fa ??= new Float64Array(N * 3), fb = this.fb ??= new Float64Array(N * 3), la = this.la ??= new Float64Array(64), lc = this.lc ??= new Float64Array(64), ux = this.ux ??= new Float64Array(192);
    // ความเร็วของ "มวลผมรอบ ๆ" ที่หน่วงเส้นไว้: ใกล้โคนไปกับหัว เลยนั้นไปกับลำตัว (ก้มหัวแล้วผมไม่ถูกหมุนตามหัวไปทั้งเส้น)
    this.#put(mA, P, fa); this.#put(mB, P, fb); const vr = this.vr ??= new Float64Array(N * 3), bo = 16 + this.bc * 12; for (let i = 0; i < N; i++) { if (!free[i]) continue; const a = i * 3, X = P[a], Y = P[a + 1], Z = P[a + 2], w = ramp(.04, .20, arc[i]); for (let c = 0; c < 3; c++) { const o = bo + c, k = (mB[o] - mA[o]) * X + (mB[o + 3] - mA[o + 3]) * Y + (mB[o + 6] - mA[o + 6]) * Z + mB[o + 9] - mA[o + 9]; vr[a + c] = ((fb[a + c] - fa[a + c]) * (1 - w) + k * w) / h; } }
    const qa = new Quaternion().setFromRotationMatrix(new Matrix4().fromArray(mA).scale(new Vector3(1 / sc, 1 / sc, 1 / sc))), qb = new Quaternion().setFromRotationMatrix(new Matrix4().fromArray(mB).scale(new Vector3(1 / sc, 1 / sc, 1 / sc))), qh = new Quaternion(), CELL = .036, H = this.head, NX = this.next, HM = H.length - 1, dm = Math.exp(-damp * dt), vmax = 5.5;
    // อากาศที่ผมเจอ (ลม - ความเร็วหัว เฉลี่ยราว .3 วินาที): เดินเร็วก็เหมือนมีลมปะทะ
    const kf = 1 - Math.exp(-h / .3), hd = [(mB[4] * 1.5 + mB[12] - hx) / h, 0, (mB[6] * 1.5 + mB[14] - hz) / h], gm = gusty(W, B.t); for (let i = 0; i < 3; i++) st.f[i] += (W.v[i] * gm - hd[i] - st.f[i]) * kf;
    const fs = Math.min(5, Math.hypot(...st.f)), D0 = new Vector3(st.f[0], st.f[1], st.f[2] - .02).normalize().toArray(), R0 = new Vector3(D0[2], 0, -D0[0]).normalize().toArray(), U0 = new Vector3(...D0).cross(new Vector3(...R0)).toArray();
    // มุมข้อที่เส้นอยากเป็นตอนนี้: เผื่อไว้สู้น้ำหนักเท่าที่ตึงอยู่จริง (เส้นที่หย่อนเพราะก้มหัวจึงไม่ม้วนตัวขึ้นมา)
    const dq = this.gq ??= new Float64Array(N * 4), TS = this.ts ??= new Float64Array(N), w1 = G9 / 14400; TS.fill(0); for (let i = 0; i < N; i++) { const o = i * 4, f = t0[i] > w1 * .5 ? clamp(st.T[i] / t0[i], 0, 1) : 1, e = 1 - f; let a = ds[o] * e + dg[o] * f, b = ds[o + 1] * e + dg[o + 1] * f, c = ds[o + 2] * e + dg[o + 2] * f, d = ds[o + 3] * e + dg[o + 3] * f; const l = 1 / (Math.hypot(a, b, c, d) || 1); dq[o] = a * l; dq[o + 1] = b * l; dq[o + 2] = c * l; dq[o + 3] = d * l; }
    const cell = (a, b, c) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & HM;
    for (let s = 1; s <= n; s++) {
      const f = s / n, e = 1 - f, t = A.t + (B.t - A.t) * f; qh.slerpQuaternions(qa, qb, f); for (let i = 0; i < sp.length; i++) { sp[i] = SA.p[i] * e + SB.p[i] * f; sn[i] = SA.n[i] * e + SB.n[i] * f; }
      H.fill(-1); for (let i = 0; i < S.n; i++) { const c = cell(Math.floor(sp[i * 3] / CELL), Math.floor(sp[i * 3 + 1] / CELL), Math.floor(sp[i * 3 + 2] / CELL)); NX[i] = H[c]; H[c] = i; }
      // แรง: น้ำหนัก + อากาศ (จับด้านข้างของเส้นมากกว่าตามเส้น) + คลื่นที่วิ่งจากโคนไปปลาย (อากาศไหลผ่านเร็วขึ้น คลื่นแรงขึ้น) + หน่วงเทียบกับหัว
      const gu = gusty(W, t), wx = W.v[0] * gu, wy = W.v[1] * gu, wz = W.v[2] * gu; st.p[0] += (5.2 + 2.6 * fs) * dt; st.p[1] += (8.3 + 5.5 * fs) * dt; st.p[2] += (3.1 + 1.1 * fs) * dt; const [p1, p2, p3] = st.p, amp = W.wave * (.12 + .95 * fs ** 1.45) * (1 + .35 * Math.sin(p3));
      for (let i = 0; i < N; i++) {
        if (!free[i]) continue; const a = i * 3; let tx = x[a] - x[a - 3], ty = x[a + 1] - x[a - 2], tz = x[a + 2] - x[a - 1]; const l = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= l; ty *= l; tz *= l;
        const rx = wx - v[a], ry = wy - v[a + 1], rz = wz - v[a + 2], r = (rx * tx + ry * ty + rz * tz) * .72, k = air[i] * (.5 + .5 * Math.hypot(rx, ry, rz) ** 1.3) * dt, A = amp * wv[i * 2] * dt, o = wv[i * 2 + 1], s1 = arc[i] * 10.5 - p1 + o, s2 = arc[i] * 19 - p2 + o * 1.8;
        const e = A * (Math.sin(s1) + .75 * Math.sin(s2)), f = A * (.8 * Math.sin(s1 * .93 + 1.9 + o) + .7 * Math.sin(s2 * .95 + 3.7)), g = A * .5 * Math.sin(s2 * .9 + 5.1), c = Math.min(.5, RUB * (1 + DRAG * ((vr[a] - v[a]) ** 2 + (vr[a + 1] - v[a + 1]) ** 2 + (vr[a + 2] - v[a + 2]) ** 2)) * dt);
        v[a] += k * (rx - r * tx) + e * R0[0] + f * D0[0] + g * U0[0] + c * (vr[a] - v[a]); v[a + 1] += k * (ry - r * ty) - G9 * dt + e * R0[1] + f * D0[1] + g * U0[1] + c * (vr[a + 1] - v[a + 1]); v[a + 2] += k * (rz - r * tz) + e * R0[2] + f * D0[2] + g * U0[2] + c * (vr[a + 2] - v[a + 2]);
        if (dm < 1) { v[a] *= dm; v[a + 1] *= dm; v[a + 2] *= dm; }
      }
      for (let k = 0; k < pr.n; k++) {      // ปอยข้างกันไปด้วยกัน
        const a = pr.a[k] * 3, b = pr.b[k] * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.hypot(dx, dy, dz) || 1, q = .5 * dt * pr.k[k] * pr.k[k] * (l - pr.d[k] * sc) / l, c = .5 * dt * pr.c[k], ix = dx * q + (v[b] - v[a]) * c, iy = dy * q + (v[b + 1] - v[a + 1]) * c, iz = dz * q + (v[b + 2] - v[a + 2]) * c; v[a] += ix; v[a + 1] += iy; v[a + 2] += iz; v[b] -= ix; v[b + 1] -= iy; v[b + 2] -= iz;
      }
      p.set(x); for (let i = 0; i < N; i++) { const a = i * 3; if (free[i]) { x[a] += v[a] * dt; x[a + 1] += v[a + 1] * dt; x[a + 2] += v[a + 2] * dt; } else { x[a] = fa[a] * e + fb[a] * f; x[a + 1] = fa[a + 1] * e + fb[a + 1] * f; x[a + 2] = fa[a + 2] * e + fb[a + 2] * f; } }
      for (const g of G) {
        const i0 = g.a + g.k - 1, i1 = g.a + g.n - 1; if (i1 <= i0) continue; let o = (i0 - 1) * 4, ax = E0[o], ay = E0[o + 1], az = E0[o + 2], aw = E0[o + 3], qx = qh.x, qy = qh.y, qz = qh.z, qw = qh.w;
        let ex = qw * ax + qx * aw + qy * az - qz * ay, ey = qw * ay - qx * az + qy * aw + qz * ax, ez = qw * az + qx * ay - qy * ax + qz * aw, ew = qw * aw - qx * ax - qy * ay - qz * az;
        // ความแข็งของเส้น: แต่ละท่อนอยากทำมุมเดิมกับท่อนก่อนหน้า
        for (let i = i0; i < i1; i++) {
          o = i * 4; const bx = dq[o], by = dq[o + 1], bz = dq[o + 2], bw = dq[o + 3]; qx = ew * bx + ex * bw + ey * bz - ez * by; qy = ew * by - ex * bz + ey * bw + ez * bx; qz = ew * bz + ex * by - ey * bx + ez * bw; qw = ew * bw - ex * bx - ey * by - ez * bz;
          const px = 2 * (qx * qz + qw * qy), py = 2 * (qy * qz - qw * qx), pz = 1 - 2 * (qx * qx + qy * qy), a = i * 3, b = a + 3, L = len[i] * sc, w = (kb[i + 1] * dt) ** 2, k = w / (1 + w); let cx = (x[a] + px * L - x[b]) * k, cy = (x[a + 1] + py * L - x[b + 1]) * k, cz = (x[a + 2] + pz * L - x[b + 2]) * k; const q = Math.hypot(cx, cy, cz) / (k * L) - q0[i] - .04; if (q > 0) { const g = 1 / (1 + (q / SOFT) ** 2); cx *= g; cy *= g; cz *= g; } const z = i > i0 ? .35 : 0; x[b] += cx * (1 - z); x[b + 1] += cy * (1 - z); x[b + 2] += cz * (1 - z); x[a] -= cx * z; x[a + 1] -= cy * z; x[a + 2] -= cz * z;
          if (kh[i + 1] > .1) { const u = (kh[i + 1] * dt) ** 2, m = u / (1 + u); x[b] += (fa[b] * e + fb[b] * f - x[b]) * m; x[b + 1] += (fa[b + 1] * e + fb[b + 1] * f - x[b + 1]) * m; x[b + 2] += (fa[b + 2] * e + fb[b + 2] * f - x[b + 2]) * m; }
          let dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2]; const l = 1 / (Math.hypot(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l; let sx = py * dz - pz * dy, sy = pz * dx - px * dz, sz = px * dy - py * dx, sw = 1 + px * dx + py * dy + pz * dz; if (sw < 1e-4) { sx = sy = sz = 0; sw = 1; } const m = 1 / Math.hypot(sx, sy, sz, sw); sx *= m; sy *= m; sz *= m; sw *= m;
          ex = sw * qx + sx * qw + sy * qz - sz * qy; ey = sw * qy - sx * qz + sy * qw + sz * qx; ez = sw * qz + sx * qy - sy * qx + sz * qw; ew = sw * qw - sx * qx - sy * qy - sz * qz; const j = 1 / Math.hypot(ex, ey, ez, ew); ex *= j; ey *= j; ez *= j; ew *= j;
        }
        // ความยาวคงที่เป๊ะ: แก้ทุกท่อนพร้อมกัน (เมทริกซ์สามแถบ)
        const c = i1 - i0; let prev = 0;
        for (let j = 0; j < c; j++) { const a = (i0 + j) * 3, dx = x[a + 3] - x[a], dy = x[a + 4] - x[a + 1], dz = x[a + 5] - x[a + 2], l = Math.hypot(dx, dy, dz) || 1e-6; ux[j * 3] = dx / l; ux[j * 3 + 1] = dy / l; ux[j * 3 + 2] = dz / l; la[j] = l - len[i0 + j] * sc; }
        for (let j = 0; j < c; j++) { const wj = j ? 1 : 0, co = j ? -(ux[j * 3] * ux[j * 3 - 3] + ux[j * 3 + 1] * ux[j * 3 - 2] + ux[j * 3 + 2] * ux[j * 3 - 1]) : 0, dn = wj + 1 - (j ? co * lc[j - 1] : 0); lc[j] = j < c - 1 ? -(ux[j * 3] * ux[j * 3 + 3] + ux[j * 3 + 1] * ux[j * 3 + 4] + ux[j * 3 + 2] * ux[j * 3 + 5]) / dn : 0; la[j] = (la[j] - (j ? co * la[j - 1] : 0)) / dn; }
        for (let j = c - 2; j >= 0; j--) la[j] -= lc[j] * la[j + 1];
        for (let j = 0; j < c; j++) TS[i0 + j] += la[j];
        for (let j = 0; j <= c; j++) { if (!j) { prev = la[0]; continue; } const a = (i0 + j) * 3, l1 = j < c ? la[j] : 0; x[a] += (j < c ? l1 * ux[j * 3] : 0) - prev * ux[j * 3 - 3]; x[a + 1] += (j < c ? l1 * ux[j * 3 + 1] : 0) - prev * ux[j * 3 - 2]; x[a + 2] += (j < c ? l1 * ux[j * 3 + 2] : 0) - prev * ux[j * 3 - 1]; prev = l1; }
      }
      // ผิวตัว: ดันออกให้ห่างเท่าความหนาของชั้นผม + ฝืดนิดหน่อย
      for (let i = 0; i < N; i++) {
        if (!free[i]) continue; const a = i * 3, X = x[a], Y = x[a + 1], Z = x[a + 2], ox = Math.floor(X / CELL), oy = Math.floor(Y / CELL), oz = Math.floor(Z / CELL); let m = 1e9, c = 0; const Q = this.cand ??= new Int32Array(1024), Qd = this.candD ??= new Float64Array(1024);
        for (let cx = ox - 1; cx <= ox + 1; cx++) for (let cy = oy - 1; cy <= oy + 1; cy++) for (let cz = oz - 1; cz <= oz + 1; cz++) for (let j = H[cell(cx, cy, cz)]; j >= 0; j = NX[j]) { const b = j * 3, dx = X - sp[b], dy = Y - sp[b + 1], dz = Z - sp[b + 2], d = dx * dx + dy * dy + dz * dz; if (d < .0018 && c < 1024) { Q[c] = j; Qd[c++] = d; if (d < m) m = d; } }
        if (!c) continue; let D = 0, nx = 0, ny = 0, nz = 0, w = 0, vx = 0, vy = 0, vz = 0; for (let k = 0; k < c; k++) { const q = (Qd[k] - m) / .000121; if (q > 7) continue; const g = Math.exp(-q), b = Q[k] * 3; D += g * ((X - sp[b]) * sn[b] + (Y - sp[b + 1]) * sn[b + 1] + (Z - sp[b + 2]) * sn[b + 2]); nx += g * sn[b]; ny += g * sn[b + 1]; nz += g * sn[b + 2]; vx += g * (SB.p[b] - SA.p[b]); vy += g * (SB.p[b + 1] - SA.p[b + 1]); vz += g * (SB.p[b + 2] - SA.p[b + 2]); w += g; }
        D /= w; const need = off[i] - D; if (need <= 0) continue; const l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l; x[a] += nx * need; x[a + 1] += ny * need; x[a + 2] += nz * need;
        const u = 1 / (w * n); let dx = x[a] - p[a] - vx * u, dy = x[a + 1] - p[a + 1] - vy * u, dz = x[a + 2] - p[a + 2] - vz * u; const dn = dx * nx + dy * ny + dz * nz; dx -= dn * nx; dy -= dn * ny; dz -= dn * nz; const tl = Math.hypot(dx, dy, dz), k = tl > 1e-9 ? Math.min(1, .30 * Math.min(need, .002) / tl) : 0; x[a] -= dx * k; x[a + 1] -= dy * k; x[a + 2] -= dz * k;
      }
      for (let i = 0; i < N; i++) { const a = i * 3; if (!free[i]) { v[a] = v[a + 1] = v[a + 2] = 0; continue; } let X = (x[a] - p[a]) / dt, Y = (x[a + 1] - p[a + 1]) / dt, Z = (x[a + 2] - p[a + 2]) / dt; const l = Math.hypot(X, Y, Z); if (l > vmax) { const k = vmax / l; X *= k; Y *= k; Z *= k; } v[a] = X; v[a + 1] = Y; v[a + 2] = Z; }
    }
    const kt = 1 - Math.exp(-h / .06); for (let i = 0; i < N; i++) st.T[i] += (TS[i] / n - st.T[i]) * kt;
    return st;
  }

  /** เดินตามเวลาจริง (หน้าที่ไม่มีผู้กำกับ): เวลาถัดไปไม่ไกล = แกว่งต่อ, เวลากระโดด = ห้อยนิ่ง */
  live(W, t) {
    const d = this.drive(W, t), L = this.last, h = L ? t - L.d.t : -1; let st;
    if (h > 1e-5 && h <= .12) st = this.advance(L.st, L.d, d, h); else if (L && Math.abs(h) <= 1e-5 && L.d.m.every((q, i) => Math.abs(q - d.m[i]) < 1e-9)) { this.draw(L.X); return; } else st = this.settle(d);
    this.last = { st, d, X: this.local(st, d) }; this.draw(this.last.X);
  }
}
