// แปลงโมเดลของกิน/อุปกรณ์ทุกชิ้นเป็นวัสดุภาพวาดลายเส้น (ชื่อวัสดุ -> หน้าตา)
import * as THREE from 'three';
import { toon, tag } from './toon.js';

/** หน้าตาตามชื่อวัสดุ (regex, ค่าของ toon) ตัวแรกที่ตรงชนะ */
export const LOOKS = [
  [/^steelbowl/, { base: '#c3c8d0', shadeK: [.74, .76, .82], th: .0, alb: `void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ float an = atan( vO.z, vO.x ), r = length( vO.xz ); vec2 q = vec2( cos( an ), sin( an ) ); float a = n2( q*5.+r*3. )*.55+n2( q*13.+9. )*.30+n2( q*31.+4. )*.15;
      tex *= mix( vec3( .36,.37,.42 ), vec3( .80,.81,.86 ), smoothstep( .30,.44,a ) ); tex = mix( tex, vec3( 1.22 ), smoothstep( .57,.66,a ) ); tex *= mix( .80, 1.06, smoothstep( .0,.09,vO.y ) ); }` }],
  [/^plastic/, { shadeK: [.66, .42, .50], spec: [.85, .945, .010, 0] }],
  [/^slabwood/, { base: '#ffffff', shadeK: [.60, .46, .46] }],
  [/^mushcut/, { base: '#ffffff', shadeK: [.86, .78, .76] }],
  [/^mushskin/, { shadeK: [.68, .52, .52], spec: [.22, .962, .02, 60], specN: .2 }],
  [/^shalskin/, { shadeK: [.60, .42, .52], spec: [.6, .955, .012, 90], specN: .2 }],
  [/^shalcut/, { base: '#fbeef0', shadeK: [.84, .74, .80], alb: `void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ float r = length( vO.xy )/.0225, a = atan( vO.y, vO.x ), q = r+.018*sin( a*3.+1. )+.012*sin( a*7. ), k = fract( q*4.6+.15 ); float ln = smoothstep( .78,.86,k )*smoothstep( 1.,.95,k ); tex = mix( tex, vec3( .62,.13,.30 ), ln*smoothstep( .12,.2,r )*.85 ); tex = mix( tex, vec3( .86,.52,.62 ), smoothstep( .45,.75,k )*.35 ); tex = mix( tex, vec3( .52,.08,.22 ), smoothstep( .955,.975,r ) ); tex *= mix( 1.05, .97, step( .5, fract( q*2.3 ) ) ); }` }],
  [/^gingham/, { base: '#ffffff', shadeK: [.70, .62, .72] }],
  [/^claystove/, { base: '#e2a886', shadeK: [.58, .42, .42] }],
  [/^dishpaint/, { base: '#ffffff', shadeK: [.76, .72, .80], spec: [.9, .962, .006, 0] }],
  [/^coal/, { base: '#ffffff', shadeK: [.7, .6, .6], emit: '#b0b0b0', alb: 'void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ float q = n3( vO*64.+vec3( 0.,uTime*.35,0. ) ), e = smoothstep( .47,.56,q ); tex = mix( vec3( .045,.036,.036 ), mix( vec3( .95,.16,.02 ), vec3( 1.,.62,.16 ), smoothstep( .60,.70,q ) ), e ); tex = mix( tex, vec3( .34,.31,.30 ), smoothstep( .33,.26,q ) ); }' }],
  [/^stovein/, { shadeK: [.6, .5, .5] }],
  [/^saltheap/, { shadeK: [.80, .78, .86], alb: 'void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ tex *= mix( .86, 1.04, smoothstep( .35,.5,n2( vO.xz*1500. ) ) ); }' }],
  [/^leafpaint/, { shadeK: [.42, .56, .38], side: THREE.DoubleSide, line: .8 }],
  [/^tea/, { shadeK: [.72, .56, .50], spec: [.6, .95, .01, 0] }],
  [/^ice/, { shadeK: [.86, .78, .74], spec: [1, .93, .01, 0] }],
  [/^steel|^tray/, { base: '#b9a7a1', shadeK: [.62, .55, .57], spec: [.8, .962, .008, 0], th: .10, user: `void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){
      vec3 r = reflect( -V, n ); float q = r.y*1.15+r.x*.75+vO.z*1.6+vO.y*2.2, a = smoothstep( -.5,.6,sin( q*4.3+.6 ) ), b = smoothstep( .84,.92,sin( q*3.1+1.9 ) ); c *= mix( vec3( .56,.50,.52 ), vec3( 1.04 ), a ); c = mix( c, vec3( .95,.92,.89 ), b*.62*mix( .4,1.,lit ) ); }` }],
  [/^castiron/, { base: '#463d3b', shadeK: [.56, .53, .58], th: .06, alb: `void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ float r = length( vO.xz ), a = atan( vO.z, vO.x ); float q = n2( vec2( r*150., a*1.2+4. ) )*.6+n2( vec2( r*320., a*2.6 ) )*.4; tex *= mix( .72, 1.12, smoothstep( .36,.60,q ) );
      float s = smoothstep( .74,.86, sin( a*2.+.9+r*9. ) )*smoothstep( .100,.093,r )*smoothstep( .02,.05,r ); tex = mix( tex, vec3( .40,.36,.35 ), s*.55 ); }` }],
  [/^brass|^gold/, { shadeK: [.60, .46, .36], spec: [.9, .90, .02, 0] }],
  [/^ceramic|^eggshell|^mash/, { shadeK: [.72, .66, .70], spec: [.8, .965, .008, 0] }],
  [/^bot_|^jar_|glass|^juice/, { shadeK: [.55, .45, .48], spec: [.9, .95, .012, 0] }],
  [/^vcGloss/, { shadeK: [.62, .44, .46], spec: [.75, .955, .012, 0] }],
  [/^vcMatte|^kraft|^paper|^label|^napkin|^carton/, { shadeK: [.64, .54, .54] }],
  [/^beef_raw/, { base: '#ffffff', shadeK: [.62, .40, .46], spec: [.78, .970, .010, 60], specN: .16, specA: [.4, 1, 1], specC: '#fff4ee' }],
  [/^beef_seared/, { base: '#ffffff', shadeK: [.56, .42, .42], spec: [.80, .972, .010, 130], specN: .18, specA: [.45, 1, 1], specC: '#ffeccd' }],
  [/^cross/, { shadeK: [.74, .56, .56], spec: [.50, 1.020, .006, 110], specN: .13, specA: [.55, 1, 1], alb: 'void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ gA.x = smoothstep( .16,.30, tex.r-tex.g*1.25 ); }' }],      // วาวเฉพาะเนื้อ ไม่วาวที่แป้งกับเห็ด
  [/^ham/, { shadeK: [.70, .50, .52], spec: [.7, .962, .010, 95], specN: .19, specA: [.4, 1, 1] }],
  // ถุงมือผ้านวม: ตารางเย็บทแยง + ลายดอกเล็ก
  [/^sauce_pool|^liquid_sauce|^sauce/, { base: '#8f4a2b', shadeK: [.62, .50, .50], alb: `void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ float w = n2( vO.xz*95.+3. )*.6+n2( vO.xz*210. )*.4, g = n2( vO.xz*vec2( 70.,150. )+11. ); tex = vec3( .235,.070,.026 ); tex = mix( vec3( .125,.036,.016 ), tex, smoothstep( .36,.40,w ) ); tex = mix( tex, vec3( .46,.17,.06 ), smoothstep( .58,.61,w ) ); tex = mix( tex, vec3( 1.,.82,.62 ), smoothstep( .74,.76,g ) ); }` }],
  [/^quiltcuff/, { shadeK: [.78, .70, .74] }],
  [/^quilt/, { base: '#c8453d', shadeK: [.60, .42, .52], line: .8, alb: `void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ vec2 q = vec2( vO.x+vO.z, vO.x-vO.z )*27.85, f = abs( fract( q )-.5 ); float ln = smoothstep( .5,.462, max( f.x, f.y ) ); tex *= mix( .52, 1., ln ); vec2 c = fract( q )-.5; float a = atan( c.y, c.x ), r = length( c ), pt = smoothstep( .012,-.012, r-.13-.055*cos( a*5. ) ); tex = mix( tex, vec3( .93,.86,.72 ), pt ); tex = mix( tex, vec3( .86,.52,.10 ), smoothstep( .055,.045, r ) ); }` }],
  // ใบตอง: ก้านกลางตามแกน x เส้นใบขนานกันเฉียงออกข้าง
  [/^bananaleaf/, { base: '#4f8a3d', shadeK: [.56, .60, .62], spec: [.30, .955, .014, 0], alb: `void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ float a = abs( vO.z ), q = vO.x*150.+a*70.+n2( vO.xz*30. )*1.6, f = abs( fract( q )-.5 ), id = floor( q ); tex *= .88+.26*h2( vec2( id,3. ) ); tex = mix( tex, tex*.66, smoothstep( .40,.47,f )*step( .5, h2( vec2( id,9. ) )+.25 ) ); tex = mix( tex, vec3( 2.1,1.55,1.7 ), smoothstep( .0042,.0030,a )*step( .0, vO.y ) ); tex *= mix( .86, 1.10, n2( vO.xz*14.+5. ) ); }` }],
  [/^twine/, { base: '#d9b878', shadeK: [.62, .48, .44], line: .8 }],
  [/^woodpin/, { shadeK: [.62, .46, .42], spec: [.35, .965, .010, 40], specN: .15 }],
  [/^wood|^redwood|^boardwood/, { shadeK: [.62, .48, .46] }],
  [/^pastry_baked/, { base: '#ffffff', shadeK: [.66, .47, .38], spec: [.75, .945, .010, 85], specN: .22, specC: '#fff0cf' }],
  [/^pastry_raw/, { base: '#ffffff', shadeK: [.82, .69, .58], spec: [.25, .95, .02, 60], specN: .2 }],
];
const look = n => (LOOKS.find(([r]) => r.test(n)) ?? [0, { shadeK: [.64, .50, .50] }])[1];

/** ลายวาดใหม่แทนลายเดิม (uv เดิม) */
export const FOODTEX = { beef_raw: 'ink_f_beef_raw', beef_seared: 'ink_f_beef_seared', pastry_raw: 'ink_f_pastry_raw', pastry_baked: 'ink_f_pastry_baked', pastry_mask: 'ink_f_mask', slabwood: 'ink_board', gingham: 'ink_gingham', claystove: 'ink_clay', dishpaint: 'ink_dish', mushcut: 'ink_mush', hamlog: 'ink_f_hamlog' };
const ftex = {};
export async function loadFoodTex(assets) { await Promise.all(Object.entries(FOODTEX).map(async ([k, f]) => { const t = await assets.texture(f + '.webp', k !== 'pastry_mask'); t.anisotropy = 8; ftex[k] = t; })); }
const done = new Map();
export function inkMaterial(m, plain = false) {
  const key = m.uuid + (plain ? '|plain' : ''); if (m.userData.toon) return m; if (done.has(key)) return done.get(key);
  const L = look(m.name), c = m.color ?? new THREE.Color(1, 1, 1), clear = m.transparent;
  const t = toon({ name: m.name, base: c, map: ftex[m.name] ?? m.map ?? null, vcol: !!m.vertexColors, side: clear ? THREE.FrontSide : m.side, ...(clear ? { glass: Math.max(.18, m.opacity), glassLine: 1 } : {}), ...(plain ? { plain } : {}), ...L });
  done.set(key, t); return t;
}
/** บางโมเดลหันหน้าผิวเข้าใน (เงาจะผิด) -> กลับให้ถูก  คืน true ถ้ากลับ */
export function fixWinding(g) {
  if (g.userData.wound) return false; g.userData.wound = true; const P = g.attributes.position, N = g.attributes.normal, I = g.index, n = I ? I.count : P.count, c = [0, 0, 0]; if (!N) return false;
  for (let i = 0; i < P.count; i++) { c[0] += P.getX(i); c[1] += P.getY(i); c[2] += P.getZ(i); } c.forEach((_, k) => c[k] /= P.count);
  let V = 0, A = 0; const q = k => { const i = I ? I.getX(k) : k; return [P.getX(i) - c[0], P.getY(i) - c[1], P.getZ(i) - c[2]]; };
  for (let t = 0; t < n; t += 3) { const [a, b, d] = [q(t), q(t + 1), q(t + 2)], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; V += (a[0] * x[0] + a[1] * x[1] + a[2] * x[2]) / 6; A += Math.hypot(...x) / 2; }
  if (V > -.004 * A ** 1.5) return false;
  if (I) for (let t = 0; t < n; t += 3) { const a = I.getX(t + 1); I.setX(t + 1, I.getX(t + 2)); I.setX(t + 2, a); }
  const neg = a => { for (let i = 0; i < a.count; i++) a.setXYZ(i, -a.getX(i), -a.getY(i), -a.getZ(i)); }; neg(N); g.morphAttributes.normal?.forEach(neg); return true;
}
/** ทำขอบโค้งให้เนียน: แบ่งสามเหลี่ยมละ n x n โค้งตามผิว (PN triangle) ขอบคมยังคม ใช้ลายตาราง uv สี เดิม */
export function smoothGeo(g, n) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index, T = (I ? I.count : P.count) / 3; if (n < 2 || !N) return g;
  const V = P.count, id = k => I ? I.getX(k) : k, pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), key = new Int32Array(V), M = new Map();
  for (let i = 0; i < V; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.round(x * 5e4) + '_' + Math.round(y * 5e4) + '_' + Math.round(z * 5e4); pos.set([x, y, z], i * 3); const a = N.getX(i), b = N.getY(i), c = N.getZ(i), l = Math.hypot(a, b, c) || 1; nor.set([a / l, b / l, c / l], i * 3); let q = M.get(k); if (q === undefined) M.set(k, q = M.size); key[i] = q; }
  // ขอบคม = สองหน้าที่ติดกันมีเส้นตั้งฉากต่างกัน -> ให้ขอบนั้นเป็นเส้นตรง (ไม่เกิดรอยแยก)
  const hard = new Set(), E = new Map(), dn = (a, b) => nor[a * 3] * nor[b * 3] + nor[a * 3 + 1] * nor[b * 3 + 1] + nor[a * 3 + 2] * nor[b * 3 + 2];
  for (let t = 0; t < T; t++) for (let e = 0; e < 3; e++) { let a = id(t * 3 + e), b = id(t * 3 + (e + 1) % 3); if (key[a] > key[b]) [a, b] = [b, a]; const k = key[a] * 4194304 + key[b], o = E.get(k); if (!o) E.set(k, [a, b]); else if (dn(o[0], a) < .97 || dn(o[1], b) < .97) hard.add(k); }
  const A = {}, out = {}, names = Object.keys(g.attributes).filter(k => k !== 'position' && k !== 'normal'); for (const k of names) { const a = g.attributes[k]; A[k] = a; out[k] = []; } const oP = [], oN = [], idx = [], mo = {}; for (const k in g.morphAttributes) mo[k] = g.morphAttributes[k].map(() => []);
  const w = [0, 0, 0], v = [0, 0, 0]; let nv = 0; const cor = new Int32Array(V).fill(-1), edg = new Map();
  const emit = (x, y, z) => { oP.push(x, y, z); const nn = [0, 1, 2].map(c => nor[v[0] * 3 + c] * w[0] + nor[v[1] * 3 + c] * w[1] + nor[v[2] * 3 + c] * w[2]), l = Math.hypot(...nn) || 1; oN.push(nn[0] / l, nn[1] / l, nn[2] / l); for (const k of names) for (let c = 0; c < A[k].itemSize; c++) out[k].push(A[k].getComponent(v[0], c) * w[0] + A[k].getComponent(v[1], c) * w[1] + A[k].getComponent(v[2], c) * w[2]); for (const k in mo) g.morphAttributes[k].forEach((a, j) => { for (let c = 0; c < 3; c++) mo[k][j].push(a.getComponent(v[0], c) * w[0] + a.getComponent(v[1], c) * w[1] + a.getComponent(v[2], c) * w[2]); }); return nv++; };
  const ctl = (a, b) => { const o = [0, 0, 0]; const ka = Math.min(key[a], key[b]) * 4194304 + Math.max(key[a], key[b]), dx = pos[b * 3] - pos[a * 3], dy = pos[b * 3 + 1] - pos[a * 3 + 1], dz = pos[b * 3 + 2] - pos[a * 3 + 2]; let q = hard.has(ka) ? 0 : dx * nor[a * 3] + dy * nor[a * 3 + 1] + dz * nor[a * 3 + 2]; const m = .45 * Math.hypot(dx, dy, dz); q = Math.max(-m, Math.min(m, q)); for (let c = 0; c < 3; c++) o[c] = (2 * pos[a * 3 + c] + pos[b * 3 + c] - q * nor[a * 3 + c]) / 3; return o; };
  const row = []; for (let t = 0; t < T; t++) {
    const a = v[0] = id(t * 3), b = v[1] = id(t * 3 + 1), c = v[2] = id(t * 3 + 2), C = [ctl(a, b), ctl(b, a), ctl(b, c), ctl(c, b), ctl(c, a), ctl(a, c)], mid = [0, 1, 2].map(k => { const e = (C[0][k] + C[1][k] + C[2][k] + C[3][k] + C[4][k] + C[5][k]) / 6, m = (pos[a * 3 + k] + pos[b * 3 + k] + pos[c * 3 + k]) / 3; return e + (e - m) * .5; });
    for (let i = 0; i <= n; i++) { row[i] = []; for (let j = 0; j <= n - i; j++) {
      const wb = j / n, wc = i / n, wa = 1 - wb - wc; w[0] = wa; w[1] = wb; w[2] = wc; const cn = i === 0 && j === 0 ? a : i === 0 && j === n ? b : i === n ? c : -1; let slot, q;
      if (cn >= 0) { if (cor[cn] >= 0) { row[i][j] = cor[cn]; continue; } } else { let e0, e1, s; if (i === 0) [e0, e1, s] = [a, b, j]; else if (j === 0) [e0, e1, s] = [a, c, i]; else if (i + j === n) [e0, e1, s] = [b, c, i]; if (e0 !== undefined) { slot = e0 < e1 ? e0 + '_' + e1 + '_' + s : e1 + '_' + e0 + '_' + (n - s); q = edg.get(slot); if (q !== undefined) { row[i][j] = q; continue; } } }
      const u2 = wa * wa, v2 = wb * wb, w2 = wc * wc, X = [0, 1, 2].map(k => pos[a * 3 + k] * u2 * wa + pos[b * 3 + k] * v2 * wb + pos[c * 3 + k] * w2 * wc + 3 * (C[0][k] * u2 * wb + C[1][k] * wa * v2 + C[2][k] * v2 * wc + C[3][k] * wb * w2 + C[4][k] * wa * w2 + C[5][k] * u2 * wc) + 6 * mid[k] * wa * wb * wc);
      const r = emit(X[0], X[1], X[2]); if (cn >= 0) cor[cn] = r; else if (slot) edg.set(slot, r); row[i][j] = r; } }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { idx.push(row[i][j], row[i][j + 1], row[i + 1][j]); if (j < n - i - 1) idx.push(row[i][j + 1], row[i + 1][j + 1], row[i + 1][j]); }
  }
  const G = new THREE.BufferGeometry(), F = (a, s) => new THREE.BufferAttribute(new Float32Array(a), s); G.setAttribute('position', F(oP, 3)); G.setAttribute('normal', F(oN, 3)); for (const k of names) G.setAttribute(k, F(out[k], A[k].itemSize)); for (const k in mo) G.morphAttributes[k] = mo[k].map(a => F(a, 3)); G.morphTargetsRelative = g.morphTargetsRelative; G.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1)); return G;
}
const smoothed = new Set();
/** ทำให้โมเดลในคลังเนียนครั้งแรกที่ใช้ (ของชิ้นเล็กรูปหลายเหลี่ยมน้อย แบ่งละเอียดกว่า) */
export function smoothNode(node, k) {
  if (smoothed.has(node)) return node; smoothed.add(node); let tr = 0; node.traverse(o => { if (o.isMesh) tr += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  const n = k ?? (tr < 900 ? 4 : tr < 3300 ? 3 : tr < 9500 ? 2 : 1); if (n > 1) node.traverse(o => { if (o.isMesh) o.geometry = smoothGeo(o.geometry, n); }); return node;
}
export const flipped = [];
/** แปลงทั้งไฟล์ */
/** ของแบน ขอบบาง: วาดแต่เส้นขอบนอก (ชื่อชิ้นในโมเดล) */
const PLAINS = /^plate/;
export function inkify(root) {
  root.traverse(o => { if (!o.isMesh) return; if (fixWinding(o.geometry)) flipped.push(o.name); const plain = PLAINS.test(o.name); o.material = Array.isArray(o.material) ? o.material.map(m => inkMaterial(m, plain)) : inkMaterial(o.material, plain); o.castShadow = !o.material.transparent; tag(o); });
  return root;
}
