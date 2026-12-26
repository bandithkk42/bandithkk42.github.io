// หาท่านิ้วที่แตะผิวอุปกรณ์พอดี และยังดูเป็นมือคน (รันในหน้า dev): fit(S, ch, prop, grip, o)
//   grip = { z, y|x, p, at, o } แบบเดียวกับ js/ink/grips.js   คืน { f, th, sp, p, gap } ไปใส่ใน grips.js / hands.js
// กฎของมือคน: ข้อปลายงอราว .62 ของข้อกลาง นิ้วที่อยู่ติดกันงอใกล้เคียงกัน ปลายนิ้วไม่จมฝ่ามือ
const V3 = D.THREE.Vector3, Qn = D.THREE.Quaternion, M4 = D.THREE.Matrix4;
const FN = ['index', 'middle', 'ring', 'pinky'], SPREAD = [1, .2, -.55, -1.25];
export const RAD = { index: [.0100, .0088, .0073, .0047], middle: [.0102, .0090, .0075, .0049], ring: [.0097, .0085, .0071, .0047], pinky: [.0086, .0073, .0062, .0042], thumb: [.0122, .0103, .0092, .0056] };
/** ฝ่ามือ (พิกัดมือ เมตร: X ปลายนิ้ว Y หลังมือ Z นิ้วโป้ง) */
export const PALM = [[[.078, -.0018, .0245], .0105], [[.082, -.0002, .0080], .0108], [[.078, -.0008, -.0100], .0102], [[.069, -.0035, -.0255], .0092], [[.050, -.0020, -.0100], .0112], [[.050, -.0020, .0100], .0112], [[.030, -.0088, -.0200], .0108], [[.034, -.0105, .0240], .0122], [[.020, -.0060, .0040], .0120]];
export function gripPose(g) { const v = a => new V3(...a).normalize(), y = v(g.y); let z, x; if (g.x) { x = v(g.x); z = new V3().crossVectors(x, y).normalize(); } else { z = v(g.z); x = new V3().crossVectors(y, z).normalize(); } const y2 = new V3().crossVectors(z, x), q = new Qn().setFromRotationMatrix(new M4().makeBasis(x, y2, z)), p = new V3(...g.p); if (g.at) p.addScaledVector(z, -g.at); if (g.o) p.sub(new V3(...g.o).applyQuaternion(q)); return new M4().compose(p.add(new V3(.082, -.030, .002)), q, new V3(1, 1, 1)); }
export function trisOf(o, m) { const T = []; o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert(); o.traverse(q => { if (!q.isMesh || !q.visible) return; const P = q.geometry.attributes.position, I = q.geometry.index, L = m.clone().multiply(inv).multiply(q.matrixWorld), n = I ? I.count : P.count, g = i => new V3().fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(L); for (let i = 0; i < n; i += 3) { const t = new D.THREE.Triangle(g(i), g(i + 1), g(i + 2)); if (t.getArea() > 1e-12) T.push([t, t.getNormal(new V3()), t.getMidpoint(new V3())]); } }); return T; }
/** ตารางระยะ (กริด 2.5 มม.) ให้ค้นเร็ว */
export function field(T, box = [[-.06, .20], [-.13, .07], [-.11, .10]], h = .0025) {
  const n = box.map(([a, b]) => Math.ceil((b - a) / h) + 1), F = new Float32Array(n[0] * n[1] * n[2]), c = new V3(), p = new V3(); const near = T.filter(t => t[2].x > box[0][0] - .03 && t[2].x < box[0][1] + .03 && t[2].y > box[1][0] - .03 && t[2].y < box[1][1] + .03 && t[2].z > box[2][0] - .03 && t[2].z < box[2][1] + .03);
  const G = .02, key = (x, y, z) => x + ',' + y + ',' + z, cells = new Map(); for (const t of near) { const k = key(Math.floor(t[2].x / G), Math.floor(t[2].y / G), Math.floor(t[2].z / G)); (cells.get(k) ?? cells.set(k, []).get(k)).push(t); }
  let i = 0; for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, i++) { p.set(box[0][0] + x * h, box[1][0] + y * h, box[2][0] + z * h); let b = 1e9, s = 1; const X = Math.floor(p.x / G), Y = Math.floor(p.y / G), Z = Math.floor(p.z / G);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (const t of cells.get(key(X + dx, Y + dy, Z + dz)) ?? []) { t[0].closestPointToPoint(p, c); const d = c.distanceTo(p); if (d < b) { b = d; s = c.sub(p).dot(t[1]) <= 0 ? 1 : -1; } }
    F[i] = b > .9 ? .05 : b * s; }
  return q => { const f = [q.x, q.y, q.z].map((v, k) => Math.min(n[k] - 1.001, Math.max(0, (v - box[k][0]) / h))), a = f.map(Math.floor), u = f.map((v, k) => v - a[k]); let r = 0; for (let k = 0; k < 8; k++) { const X = a[0] + (k & 1), Y = a[1] + (k >> 1 & 1), Z = a[2] + (k >> 2); r += F[(Z * n[1] + Y) * n[0] + X] * (k & 1 ? u[0] : 1 - u[0]) * (k >> 1 & 1 ? u[1] : 1 - u[1]) * (k >> 2 ? u[2] : 1 - u[2]); } return r; };
}
/** รูปทรงแทนอุปกรณ์แบบง่าย (พิกัดอุปกรณ์): { box:[hx,hy], z:[a,b], r } | { cyl:r หรือ f(ระยะตามแกน), axis:'x'|'y'|'z', a, b, c:[จุดศูนย์] } */
export function proxy(P, m) { const inv = m.clone().invert(), v = new V3(); return q => { v.copy(q).applyMatrix4(inv); if (P.c) v.sub(P.cv ??= new V3(...P.c)); if (P.box) { const r = P.r ?? .002, dx = Math.abs(v.x) - P.box[0] + r, dy = Math.abs(v.y) - P.box[1] + r, dz = Math.max(P.z[0] - v.z, v.z - P.z[1]) + r; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - r; } const A = v[P.axis], o = P.axis === 'x' ? Math.hypot(v.y, v.z) : P.axis === 'y' ? Math.hypot(v.x, v.z) : Math.hypot(v.x, v.y), dr = o - (typeof P.cyl === 'function' ? P.cyl(A) : P.cyl), da = Math.max(P.a - A, A - P.b); return Math.hypot(Math.max(dr, 0), Math.max(da, 0)) + Math.min(Math.max(dr, da), 0); }; }
export function skeleton(ch) { const w = ch.rp.hand_L, J = {}, tip = ch.rig.tip; for (const f of [...FN, 'thumb']) { J[f] = [1, 2, 3].map(k => ch.rp[f + k + '_L'].clone().sub(w)); J[f].push(new V3(...tip[f])); } return J; }
export function fk(ch, J, f, a, sp = 0) {   // a: [k1,k2,k3] หรือโป้ง [op,ad,m,ip] -> จุดข้อ 4 จุด
  const A = ch.ax.L, q = (ax, an) => new Qn().setFromAxisAngle(ax, an), Y = new V3(0, 1, 0), X = new V3(1, 0, 0); let R; const P = [J[f][0].clone()], go = (k, r) => P.push(J[f][k + 1].clone().sub(J[f][k]).applyQuaternion(r).add(P[k]));
  if (f === 'thumb') { R = q(X, a[0]).multiply(q(Y, a[1])); go(0, R); R = R.clone().multiply(q(A.thumb2, a[2])); go(1, R); R = R.clone().multiply(q(A.thumb3, a[3])); go(2, R); return P; }
  const i = FN.indexOf(f); R = q(Y, SPREAD[i] * (sp + (ch.sp0 ?? 0))).multiply(q(A[f + 1], a[0])); go(0, R); R = R.clone().multiply(q(A[f + 2], a[1])); go(1, R); R = R.clone().multiply(q(A[f + 3], a[2])); go(2, R); return P; }
const DIP = m => Math.min(.95, .62 * m + .03);
/** o.want = { นิ้ว: 'wrap' กำรอบ | 'tip' แตะด้วยหน้าปลายนิ้ว | 'loose' แค่ไม่จม | [k1,k2,k3] คงที่ }  o.tipAt = จุดที่ปลายนิ้วควรแตะ (พิกัดมือ)
 *  o.on = จุดที่ปลายนิ้วควรแตะ (พิกัดอุปกรณ์)  o.rest = ท่าที่อยากให้ใกล้เคียง { นิ้ว: [k1,k2] }  o.tie = แรงให้นิ้วข้างกันงอเท่ากัน */
export function fit(S, ch, prop, g, o = {}) {
  const J = skeleton(ch); g = { ...g, p: [...g.p] }; let sd; const seat = o.seat ?? -.0008;
  for (let i = 0; i < (o.seat === false ? 1 : 3); i++) { sd = o.proxy ? proxy(o.proxy, gripPose(g)) : field(trisOf(prop, gripPose(g))); if (o.seat === false) break; const d = Math.min(...PALM.map(([p, r]) => sd(new V3(...p)) - r)) - seat; if (Math.abs(d) < .0004 || d > .04) break; g.p[1] = +(g.p[1] + d).toFixed(4); }
  const tipAt = { ...o.tipAt }; for (const f in o.on ?? {}) tipAt[f] = new V3(...o.on[f]).applyMatrix4(gripPose(g)).toArray();
  const sp = o.sp ?? 0, res = { f: [], th: null, sp, gap: {}, p: g.p }, palmC = PALM.map(([p, r]) => [new V3(...p), r]);
  res.palm = +(Math.min(...palmC.map(([p, r]) => sd(p) - r)) * 1000).toFixed(1);
  const pads = { wrap: [[0, .62, .5], [1, .15, .4], [1, .62, 1], [2, .15, .9], [2, .60, 1.7]], tip: [[2, .60, 2.4], [2, .80, .8]], loose: [] }, tie = (o.tie ?? 1) * 1.1e-5;
  const at = (P, f, k, t) => [P[k].clone().lerp(P[k + 1], t), RAD[f][k] + (RAD[f][k + 1] - RAD[f][k]) * t], ALL = []; for (let k = 0; k < 3; k++) for (const t of [.15, .4, .65, .9]) ALL.push([k, t]);
  const cost = (f, mode, a, other = []) => { const P = fk(ch, J, f, a, sp); let c = 0; for (const [k, t, w] of pads[mode] ?? []) { const [p, R] = at(P, f, k, t), d = sd(p) - R + .0004; c += w * Math.min(d * d, 5e-4); }
    for (const [k, t] of ALL) { const [p, R] = at(P, f, k, t); let d = sd(p) - R + .0008; if (d < 0) c += 16 * d * d; if (k > 0 || f === 'thumb' && k > 1) for (const [q, r] of palmC) { d = p.distanceTo(q) - r - R + .002; if (d < 0) c += 6 * d * d; } for (const [q, r] of other) { d = p.distanceTo(q) - r - R + .0015; if (d < 0) c += 6 * d * d; } }
    if (tipAt[f]) c += 1.6 * P[3].clone().lerp(P[2], .3).distanceToSquared(new V3(...tipAt[f])); return c; };
  const search = (lo, hi, n, fn, from) => { let best = from?.slice() ?? null, bc = best ? fn(best) : 1e9; if (!from) { const it = (i, a) => { if (i === lo.length) { const c = fn(a); if (c < bc) { bc = c; best = a.slice(); } return; } for (let k = 0; k <= n[i]; k++) { a[i] = lo[i] + (hi[i] - lo[i]) * k / n[i]; it(i + 1, a); } }; it(0, []); }
    let st = lo.map((l, i) => (hi[i] - l) / n[i] / 2); for (let r = 0; r < 60; r++) { let ok = false; for (let i = 0; i < lo.length; i++) for (const s of [1, -1]) { const a = best.slice(); a[i] = Math.min(hi[i], Math.max(lo[i], a[i] + s * st[i])); const c = fn(a); if (c < bc - 1e-13) { bc = c; best = a; ok = true; } } if (!ok) st = st.map(x => x * .6); } return best; };
  const F = {}, LO = [-.20, .06, -.12], HI = [1.50, 1.75, .12], full = b => [b[0], b[1], Math.max(.02, DIP(b[1]) + b[2])], mode = f => o.want?.[f] ?? 'wrap';
  for (let pass = 0; pass < 4; pass++) for (const [i, f] of FN.entries()) {
    const w = mode(f); if (Array.isArray(w)) { F[f] = [w[0], w[1], (w[2] ?? DIP(w[1])) - DIP(w[1])]; continue; } const nb = [FN[i - 1], FN[i + 1]].filter(q => q && F[q] && !(o.free ?? []).includes(q)), R = o.rest?.[f];
    F[f] = search(LO, HI, [12, 12, 2], b => cost(f, w, full(b)) + 1.2e-5 * b[2] ** 2 * 8 + 1.5e-6 * (b[0] - .75 * b[1]) ** 2 + (R ? 2e-5 * ((b[0] - R[0]) ** 2 + (b[1] - R[1]) ** 2) : 0) + (pass && !(o.free ?? []).includes(f) ? tie / nb.length * nb.reduce((s, q) => s + (b[0] - F[q][0]) ** 2 + (b[1] - F[q][1]) ** 2, 0) : 0), pass > 1 ? F[f] : null);
  }
  res.f = FN.map(f => full(F[f]).map(x => +x.toFixed(2))); const seg = []; for (const f of ['index', 'middle']) { const P = fk(ch, J, f, full(F[f]), sp); for (const [k, t] of ALL) seg.push(at(P, f, k, t)); }
  const w = o.want?.thumb ?? 'tip', T0 = o.rest?.thumb ?? [.45, .10, .20, .28]; res.th = Array.isArray(w) ? w : search([-.45, -.45, -.05, -.10], [1.35, .60, .75, .90], [9, 8, 4, 4], a => cost('thumb', w, a, seg) + 8e-6 * (a[2] - T0[2]) ** 2 + 6e-6 * (a[3] - T0[3]) ** 2 + 3e-6 * (a[0] - T0[0]) ** 2 + 3e-6 * (a[1] - T0[1]) ** 2).map(x => +x.toFixed(2));
  for (const [f, a] of [...FN.map((f, i) => [f, res.f[i]]), ['thumb', res.th]]) { const [p, R] = at(fk(ch, J, f, a, sp), f, 2, .6); res.gap[f] = +((sd(p) - R) * 1000).toFixed(1); } return res;
}
