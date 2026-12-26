// เครื่องมือทำอาหารแบบลายเส้น: คำสั่งเดียวกับ engine/food.js (cook / slices / spread / film / dough / decal / stream / pile / panStir) แต่ใช้วัสดุภาพวาด
import * as THREE from 'three';
import { Food, Sheet, slabGeo, gridGeo, COOK0 } from '../engine/food.js';
import { arr, clamp, lerp, smooth, hash, noise, E, TAU } from '../engine/util.js';
import { toon, tag } from './toon.js';
import { smoothNode } from './goods.js';

const U = v => ({ value: v });
/** ดิบ -> สุก, ทาเคลือบ, กรีดลาย, โรยแป้ง (ขอบรอยต่อคมแบบวาด) */
const COOK = `
uniform sampler2D tB, tMask; uniform vec4 uSides, uMid; uniform float uEnds, uCook, uCoat, uScore, uDust, uGloss; uniform vec3 uCoatC, uCoatP;
float gCoat;
void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){
  vec2 q = vU;
  #ifdef COOK_SIDES
  q = q.yx;
  #endif
  float nn = n2( q*vec2( 46.,30. ) )*.55+n2( q*vec2( 130.,84. ) )*.45, s = uCook;
  #ifdef COOK_SIDES
  float an = q.y*4.; vec4 w = abs( vec4( an, an-1., an-2., an-3. ) ); w = min( w, 4.-w ); w = 1.-smoothstep( .57, .74, w+( nn-.5 )*.17 );
  vec4 ss = uSides*w; s = max( s, max( max( ss.x, ss.y ), max( ss.z, ss.w ) ) ); s = max( s, uEnds*smoothstep( .075, .02, min( q.x, 1.-q.x )+( nn-.5 )*.03 ) );
  #endif
  vec3 raw = tex, md = mix( raw, vec3( dot( raw, vec3( .45,.45,.10 ) ) )*uMid.rgb*1.6, uMid.a ), bk = texture( tB, vU ).rgb*CV;
  float on = step( .0005, s ), k1 = smoothstep( 0., .42, s+( nn-.5 )*.22*on ), k2 = smoothstep( .47, .77, s+( nn-.5 )*.50*on )*on;
  #ifdef COOK_SIDES
  k1 = smoothstep( .14, .22, s+( nn-.5 )*.22*on )*on; k2 = smoothstep( .54, .64, s+( nn-.5 )*.40*on )*on; gSheen = mix( 1., .30, k2 ); gGloss = uGloss*k2; gWarm = k2;      // จี่แล้ว: ขอบคมแบบวาด ไม่มีแผ่นเงาจาง ๆ คลุม แสงวาวเป็นสีน้ำมันอุ่น
  #endif
  tex = mix( mix( raw, md, k1*on ), bk, k2 );
  #ifdef COOK_MASK
  vec4 mk = texture( tMask, vU ); float sk = mk.r*smoothstep( mk.g-.007, mk.g+.007, uScore*1.02 )*step( .001, uScore ); tex *= mix( vec3( 1. ), mix( vec3( .66,.46,.28 ), vec3( 1. ), k2 ), smoothstep( .35,.55, sk ) );
  #endif
  float st = n2( vec2( q.x*7., q.y*52. ) )*.6+n2( vec2( q.x*17., q.y*118. ) )*.4, cx = q.x+( n2( q*vec2( 5.,22. ) )-.5 )*.17; gCoat = smoothstep( .008, -.008, cx-( uCoat*1.24-.12 ) )*step( .001, uCoat );
  tex = mix( tex, mix( uCoatC, tex*uCoatC*1.25, uCoatP.z )*mix( .84, 1.12, smoothstep( .42,.58, st ) ), gCoat*uCoatP.x );
  tex = mix( tex, vec3( .93,.90,.84 ), uDust*smoothstep( .48,.60,n2( q*vec2( 19.,13. ) )*.6+nn*.4 ) );
  gA.x = mix( mix( SPA, SPB, k2 ), 1., gCoat ); gSheen = mix( gSheen, 1., gCoat ); gWarm *= 1.-gCoat;
}`;

function cookMaterial(src, to, { sides = false, mask = null } = {}) {
  const o = src.userData.toon, b = to.userData.toon, vc = src.vertexColors, F = v => v.toFixed(2);
  const m = toon({ ...o, name: src.name + '_cook', shadeK: o.shadeK, spec: [.80, .970, .010, 60], specN: .16, alb: COOK.replace('*CV', vc ? '*vC' : '').replace('SPA', F(o.spec?.[0] ?? .15)).replace('SPB', F(b.spec?.[0] ?? .15)),
    uniforms: { tB: U(b.map), tMask: U(mask), uSides: U(new THREE.Vector4()), uEnds: U(0), uCook: U(0), uCoat: U(0), uCoatC: U(new THREE.Vector3()), uCoatP: U(new THREE.Vector3(1, .3, 0)), uScore: U(0), uMid: U(new THREE.Vector4()), uDust: U(0), uGloss: U(0) } });
  if (sides) m.defines.COOK_SIDES = ''; if (mask) m.defines.COOK_MASK = ''; const u = m.uniforms;
  m.userData.set = q => { const c = { ...COOK0(), coatC: [.80, .50, .08], ...q }; u.uSides.value.set(...c.sides); u.uEnds.value = c.ends; u.uCook.value = c.cook; u.uCoat.value = c.coat; u.uCoatC.value.set(...c.coatC); u.uCoatP.value.set(c.coatO, c.coatR, c.coatMul ?? 0); u.uScore.value = c.score; u.uMid.value.set(...c.mid, c.midK); u.uDust.value = c.dust; u.uGloss.value = c.gloss ?? 0; };
  m.userData.set({}); return m;
}

export class InkFood extends Food {
  /** จุดบนผิวโมเดลจากพิกัดลาย (u, v) เฉลี่ยจากจุดใกล้สุดสี่จุด */
  surface(model, u, v) {
    const T = this.once('surf_' + model, () => { let g; this.S.assets.lib[model].traverse(o => { if (o.isMesh && !g) g = o.geometry; }); const P = g.attributes.position, V = g.attributes.uv; return Array.from({ length: P.count }, (_, i) => [V.getX(i), V.getY(i), P.getX(i), P.getY(i), P.getZ(i)]); });
    const B = [[9], [9], [9], [9]]; for (const q of T) { const d = (q[0] - u) ** 2 + (q[1] - v) ** 2 * 1.8; if (d < B[3][0]) { B[3] = [d, q]; B.sort((a, b) => a[0] - b[0]); } }
    let w = 0; const o = [0, 0, 0]; for (const [d, q] of B) { const k = 1 / (d + 1e-6); w += k; for (let a = 0; a < 3; a++) o[a] += q[a + 2] * k; } return o.map(x => x / w);
  }
  /** กรีดลายก้างปลาทีละเส้น  side 0 = ฝั่งกล้อง 1 = ฝั่งคนทำ, u = เวลา 0-5 (เส้นละ 1) -> { p: ปลายมีด, lift, score }   ค่าคงที่ตรงกับ mask() ใน blender/ink_food.py */
  scoreAt(side, u) {
    const L = .264, TOT = .35795, SS = TOT * .345, ID = [3, 2, 1, 0, -1], n = Math.min(4, Math.max(0, Math.floor(u))), f = clamp(u - n), cut = E.io(clamp(f / .60)), mv = E.io(clamp((f - .60) / .40));
    const P = (i, q) => { const a = q * SS; return this.surface('well', (ID[i] * .0225 - .034 * q ** .85) / L + .5, .5 + (side ? -a : a) / TOT); };
    let p = P(n, .02 + .70 * cut); if (mv > 0) { const b = n < 4 ? P(n + 1, .02) : [p[0] - .05, p[1] + .05, p[2] - .02]; p = p.map((v, i) => lerp(v, b[i], mv)); }
    return { p, lift: .026 * Math.sin(Math.PI * mv), score: ((side ? .54 : .06) + .42 * (n + .85 * Math.min(1, .02 + .70 * cut + .4 * mv)) / 5) / 1.02 };
  }
  mesh(node) { let q; smoothNode(this.S.assets.lib[node]).traverse(o => { if (o.isMesh && !q) q = o; }); return q; }
  cook(name, to, o = {}, { key = name, mask = null, sides = false } = {}) {
    const p = this.S.prop(name, key);
    if (!p.cookM) { p.cookM = []; p.o.traverse(q => { if (q.isMesh && !Array.isArray(q.material) && q.material.userData.toon?.map) { q.userData.rawM = q.material; q.userData.cookM = cookMaterial(q.material, this.mat(to), { sides, mask: mask ? this.mat(mask).userData.toon.map : null }); p.cookM.push(q); } }); const r0 = p.onReset; p.onReset = pp => { r0?.(pp); for (const q of p.cookM) q.material = q.userData.rawM; }; }      // เฟรมที่ไม่ได้สั่งปรุง กลับไปใช้ผิวเดิม
    for (const q of p.cookM) { q.material = q.userData.cookM; q.material.userData.set(o); if (q.morphTargetInfluences) q.morphTargetInfluences[0] = o.morph ?? 0; } return p;
  }
  /** ตัดชิ้นงานด้วยระนาบโลก: ส่วนที่อยู่ฝั่ง n ของจุด p หายไป (เรียกหลังวางตำแหน่งแล้ว) */
  cut(prop, p, n) {
    if (!prop.cutM) { prop.cutM = []; prop.o.traverse(q => { if (!q.isMesh) return; const f = m => { const c = toon({ ...m.userData.toon, name: m.name + '_cut', clip: true, side: THREE.DoubleSide, uniforms: { ...(m.userData.toon.uniforms ?? {}), uClip: U(new THREE.Vector4(0, 0, 0, 99)) } }); return c; }; q.material = Array.isArray(q.material) ? q.material.map(f) : f(q.material); prop.cutM.push(q); }); const r0 = prop.onReset; prop.onReset = pp => { r0?.(pp); for (const q of prop.cutM) for (const m of [q.material].flat()) m.uniforms.uClip.value.set(0, 0, 0, 99); }; }
    prop.o.updateWorldMatrix(true, true); const N = new THREE.Vector3(...arr(n)).normalize(), P = new THREE.Vector3(...arr(p));
    for (const q of prop.cutM) { const e = q.matrixWorld.elements, x = N.x * e[0] + N.y * e[1] + N.z * e[2], y = N.x * e[4] + N.y * e[5] + N.z * e[6], z = N.x * e[8] + N.y * e[9] + N.z * e[10], d = N.dot(P) - (N.x * e[12] + N.y * e[13] + N.z * e[14]); for (const m of [q.material].flat()) m.uniforms.uClip.value.set(x, y, z, d); } return prop;
  }
  /** ซ่อนสองปลายของชิ้นส่วน (|x| ในพิกัดโมเดล > r) เช่น ปลายฟิล์มที่ถูกกำอยู่ในมือ เส้นฟิล์มจะได้ไม่ทับนิ้ว  part = ชื่อวัสดุ */
  trim(prop, r, part = /film/) {
    if (!prop.trimM) { prop.trimM = []; prop.o.traverse(q => { if (!q.isMesh || !part.test(q.material.name)) return; const t = q.material.userData.toon; q.material = toon({ ...t, name: q.material.name + '_trim', clip: 2, uniforms: { ...(t.uniforms ?? {}), uClip: U(new THREE.Vector4(1, 0, 0, 99)) } }); prop.trimM.push(q); }); const r0 = prop.onReset; prop.onReset = pp => { r0?.(pp); for (const q of prop.trimM) q.material.uniforms.uClip.value.w = 99; }; }
    for (const q of prop.trimM) q.material.uniforms.uClip.value.w = r; return prop;
  }
  sheet(geo, mat) { const s = new Sheet(this.S, geo, mat); s.m.castShadow = !mat.transparent; tag(s.m); return s; }
  slices(name, items, roll, { drop = .22 } = {}) {
    const L = this.once('slices_' + name, () => []), src = this.mesh(name);
    items.forEach((q, i) => { if (q.drop !== undefined && q.drop <= 0) return; const s = L[i] ??= this.sheet(src.geometry, src.material), c = Math.cos(q.ry ?? 0), n = Math.sin(q.ry ?? 0), k = q.drop ?? 1, up = drop * (1 - E.in(k)), fl = 1 - k, a = q.lift, sag = a ? a[3] : 0;
      s.set((x, y, z) => { const X = x * c + z * n, D = -x * n + z * c; return [q.x + X * (q.sx ?? 1) + (a ? a[0] : 0), q.d + D * (q.sz ?? 1) + (a ? a[2] : 0), (q.h ?? 0) + (q.tile ? q.tile[0] * (.5 - X / .135) + q.tile[1] * (.5 - D / .083) + (y + .002) * (.18 + .82 * fl) : y * (.30 + .70 * fl)) + up + fl * (.02 * Math.sin(X * 40 + fl * 9) + .3 * X * fl) + (a ? a[1] - sag * (Math.max(0, 1 - (x / .054) ** 2) + .55 * (z / .0415) ** 2) : 0)]; }, roll); });      // tile = เอียงซ้อนแบบกระเบื้อง แผ่นไม่ทะลุกัน  lift = [x, สูง, z, หย่อน] ตอนถืออยู่ในมือ
  }
  spread({ w = .25, d = .32, h = .0046, base = .0050, k = 1, seed = 1, colors = ['#4a3020', '#6d4a30', '#8f6846'], uv = 1 }, roll) {
    const s = this.once('spread', () => { const g = gridGeo(58, 74), P = g.attributes.position; g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([...Array(P.count)].flatMap((_, i) => [P.getX(i) * uv, P.getZ(i) * uv * 1.25])), 2));
      return this.sheet(g, toon({ name: 'spread', base: '#ffffff', shadeK: [.62, .50, .50], side: THREE.DoubleSide, line: .7, uniforms: { uCA: U(new THREE.Color(colors[0])), uCB: U(new THREE.Color(colors[1])), uCC: U(new THREE.Color(colors[2])) },
        alb: `uniform vec3 uCA, uCB, uCC;
          // เม็ดสับละเอียด: แบ่งช่องแบบไม่เท่ากัน แต่ละเม็ดมีสีของตัวเอง ขอบเข้ม ประกายชื้นจุดเล็ก
          vec4 crumb( vec2 p ){ vec2 i = floor( p ), f = fract( p ), bi = i; float d1 = 9., d2 = 9.; vec2 bd = vec2( 0. ); for( int y=-1;y<=1;y++ ) for( int x=-1;x<=1;x++ ){ vec2 g = vec2( float( x ), float( y ) ), o = vec2( h2( i+g ), h2( i+g+37.7 ) )*.82+.09, r = g+o-f; float d = dot( r, r ); if( d < d1 ){ d2 = d1; d1 = d; bi = i+g; bd = r; } else if( d < d2 ) d2 = d; } return vec4( sqrt( d2 )-sqrt( d1 ), h2( bi+11.3 ), bd ); }
          void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ vec2 q = vU*vec2( 52.,50. ); q += .55*vec2( n2( q*.8 ), n2( q*.8+17. ) ); vec4 a = crumb( q ), b = crumb( q*2.1+9. );
            tex = mix( uCA, uCB, step( .30, a.y ) ); tex = mix( tex, uCC, step( .66, a.y ) ); tex = mix( tex, uCC*1.45, step( .90, a.y ) ); tex = mix( tex, vec3( .085,.135,.03 ), step( .955, a.y ) );
            tex *= mix( .90, 1.06, step( .5, b.y ) ); tex *= mix( .70, 1., step( -.10, a.w-a.z*.5 ) );      // แสงสองโทนบนเม็ดสับ
            tex = mix( tex, uCA*.34, 1.-smoothstep( .05,.115, a.x ) );                                     // ช่องระหว่างเม็ดเป็นเส้นเข้ม
            tex = mix( tex, vec3( .82,.66,.48 ), smoothstep( .13,.10, length( a.zw-vec2( -.13,.15 ) ) )*step( .62, fract( a.y*7.3 ) )*.8 ); }` })); });
    if (k <= 0) return;
    s.set((x, y, z, i) => {
      const rc = .045, qx = Math.abs(x) * w - (w / 2 - rc), qz = Math.abs(z) * d - (d / 2 - rc), sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rc;
      const e = -sd - .005 + .006 * noise((x - z) * 11 + 5, seed + 4) + .004 * noise((x + z) * 19 + 2, seed + 5), n = noise(x * 31 + 7, seed) * noise(z * 37 + 3, seed + 1), rr = Math.hypot(x, z * 1.05) + .05 * noise(Math.abs(Math.atan2(z, x)) * 2.2 + 9, seed);
      const m = Math.min(smooth(e / .012), smooth((lerp(.10, .84, k) - rr) / .06)), pile = (1 - k) ** 2 * .020 * smooth((.20 - rr) / .16);
      let X = x * w, Z = z * d; if (e < 0) { const cr = qx > 0 && qz > 0, L = cr ? Math.hypot(qx, qz) : 1, gx = cr ? qx / L : qx > qz ? 1 : 0, gz = cr ? qz / L : qx > qz ? 0 : 1; X += gx * e * Math.sign(x); Z += gz * e * Math.sign(z); }      // จุดนอกขอบถูกดึงกลับมาที่ขอบ
      return [X, Z + d / 2 + (roll.pad ?? 0), lerp(Z + d / 2 + (roll.pad ?? 0) < (roll.s ?? -1) ? .0044 : .0010, base, smooth(m * 1.7)) + (h * (.86 + .5 * (hash(i, 3) - .5) + n * .35) + pile) * m];       // ขอบมุดลงใต้ผิวแฮม เห็นเป็นขอบเห็ดไม่เรียบ
    }, roll);
  }
  film({ w = .46, d = .44, k = 1 }, roll) {
    const s = this.once('film', () => { const q = this.sheet(gridGeo(40, 64), toon({ name: 'film', base: '#e9f3f6', shade: '#c7d6de', glass: .16, glassLine: .55, side: THREE.DoubleSide, user: 'void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){ vec2 e = min( vU, 1.-vU ); reg.a *= 1.-smoothstep( .004, .02, min( e.x, e.y ) ); }', spec: [1, .90, .01, 9], specN: .5 })); q.m.renderOrder = 7; q.m.castShadow = false; return q; });
    s.set((x, y, z) => [x * w * lerp(.2, 1, E.out(k)), (z + .5) * d * lerp(.05, 1, E.out(k)) + (roll.pad ?? 0) - (roll.pre ?? .06), .0003 + .0009 * noise(x * 14 + 5, 3) ** 2 + .02 * (1 - k) * Math.abs(Math.sin(z * 20))], roll);
  }
  /** ฟิล์มหุ้มก้อนทั้งชิ้น ปลายสองข้างบิดเป็นเกลียวแบบลูกอม ให้มือกำได้เห็นจริง (ก้อนนอนแนว X แกนอยู่ที่ y z)
   *  R = รัศมีก้อน, half = ไหล่ก้อน, neck = [เริ่มเป็นเกลียวแน่น, ปลายเริ่มบาน], end = ปลายสุด, r1 = รัศมีเกลียว, twist = ความชันเกลียว, spin = มุมที่ก้อนกลิ้งไป */
  candy({ y, z, R = .0566, half = .106, neck = [.150, .238], end = .264, r1 = .0085, flare = .021, twist = 1, spin = 0 }) {
    const NU = 84, NV = 160, H = NV / 2, s = this.once('candy', () => {
      const q = this.sheet(gridGeo(NU, NV), toon({ name: 'film_twist', base: '#f4fafc', shade: '#a9bfce', glass: 1, glassLine: .9, side: THREE.DoubleSide, spec: [1, .88, .012, 9], specN: .4, uniforms: { uSh: U(new THREE.Vector2(half, neck[0])) },
        alb: 'uniform vec2 uSh; void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ float k = smoothstep( uSh.x, uSh.y-.006, abs( vO.x ) ), f = cos( vU.x*43.98 ), ln = smoothstep( -.50, -.86, f )*smoothstep( .06, .40, k ); al = mix( .13, .64, k ); tex *= mix( vec3( 1. ), vec3( .30, .33, .42 ), ln ); al = max( al, ln*.92 ); }',
        user: 'void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){ reg.a *= mix( .04, 1., smoothstep( uSh.x+.0115, uSh.x+.0150, abs( vO.x ) ) ); }' })); q.m.renderOrder = 7; q.m.castShadow = false; return q;
    });
    const X = [], Q = [], T = [], L = []; for (let i = 0; i <= H; i++) {      // วงแหวนถี่ตรงคอที่บิด
      const w = i / H, x = w < .12 ? lerp(0, .100, w / .12) : w < .62 ? lerp(.100, neck[0] + .015, (w - .12) / .5) : w < .85 ? lerp(neck[0] + .015, neck[1], (w - .62) / .23) : lerp(neck[1], end, (w - .85) / .15), g = clamp((x - half) / (neck[0] - half)), e = smooth((x - neck[1]) / (end - neck[1]));
      X.push(x); Q.push(lerp(r1 + (R - r1) * (1 - g) ** 1.6, flare, e)); L.push(lerp(lerp(.0, .30, smooth(g * 1.3)), .42, e)); T.push(i ? T[i - 1] + (x - X[i - 1]) * (g > 0 ? 2 / (Q[i] + Q[i - 1]) : 0) * (1 - .8 * e) : 0);
    }
    s.set((u, _, v) => {
      const w = Math.round(v * NV), i = Math.abs(w), side = w < 0 ? -1 : 1, a = (u + .5) * TAU, f = a * 7, r = Q[i] * (1 + L[i] * (.72 * Math.cos(f) + .28 * Math.cos(a * 3 + side))), q = spin + side * twist * T[i], ly = .97 * r * Math.cos(a), lz = r * Math.sin(a), c = Math.cos(q), n = Math.sin(q);
      return [side * (X[i] + (i > H * .85 ? .005 * Math.cos(a * 5 + side) * (i / H - .85) / .15 : 0)), z + lz * c + ly * n, y + ly * c - lz * n];
    }, {});
    if (!this.S.dry) { const N = s.g.attributes.normal, W = NU + 1; for (let j = 0; j <= NV; j++) { const a = j * W, b = a + NU, x = N.getX(a) + N.getX(b), yy = N.getY(a) + N.getY(b), zz = N.getZ(a) + N.getZ(b), l = Math.hypot(x, yy, zz) || 1; N.setXYZ(a, x / l, yy / l, zz / l); N.setXYZ(b, x / l, yy / l, zz / l); } }      // รอยต่อเรียบ
    return s;
  }
  dough({ w = .36, d = .36, th = .0045, x = 0, z = 0, wave = 1, pin = null }, roll = {}) {      // pin = ไม้คลึงที่กดอยู่ { z, y กลางไม้, r, half ครึ่งความยาว, v ทิศที่กลิ้ง -1..1 }: แป้งยุบตามไม้ นูนขึ้นข้างหน้า

    const s = this.once('dough', () => { const m = this.mat('dough').userData.toon; return this.sheet(slabGeo(46, 96), toon({ ...m, name: 'dough_sheet', rim: [.025, .06], vcol: false, base: '#fff6e2', shadeK: [.80, .66, .56] })); }), m = Math.min(w, d);
    s.set((u, t, v) => { const e = Math.min(.5 - Math.abs(u), .5 - Math.abs(v)) * m, rd = Math.min(th * .5, .016), k = Math.sqrt(1 - (1 - clamp(e / rd)) ** 2), ed = 1 + .035 * noise(Math.atan2(v, u) * 2.6 + 4, 2) * smooth(1 - e / (m * .5)), X = x + u * w * ed, Z = (v + .5) * d + (v * d * (ed - 1)) + z; let h = th * (.5 + (t - .5) * k) + .0009 * wave * noise(u * 9 + v * 7 + 3, 4) * k * (t ? 1 : 0);
      if (pin && t > .5) { const q = (Z - pin.z) / pin.r, s = smooth((pin.half + .012 - Math.abs(X)) / .014), g = x => Math.exp(-(x * x)); h += s * k * th * .24 * (g((q - 1.25) / .5) * (.5 + .5 * pin.v) + g((q + 1.25) / .5) * (.5 - .5 * pin.v)); if (Math.abs(q) < 1) h = lerp(h, Math.min(h, pin.y - (roll.y0 ?? 0) - pin.r * Math.sqrt(1 - q * q) + .0003), s); }
      return [X, Z, h]; }, { R: .05, T: th, ...roll }); return s;
  }
  /** คราบแบบวาด ขอบคม: แป้ง น้ำมัน ซอส น้ำ */
  decal(key, p, { w = .3, d = .3, color = [.96, .95, .92], k = 1, seed = 0, ry = 0, hard = .5, scale = 7, opacity = .85, gloss = 0, line = 0, nz = 1.3, rim = 0 } = {}) {
    const o = this.once('decal_' + key, () => { const u = { uK: U(0), uQ: U(new THREE.Vector4()), uN: U(new THREE.Vector2()) }, m = toon({ name: 'decal', base: '#ffffff', shadeK: [.72, .66, .70], glass: 1, glassLine: line, offset: -4, ...(gloss ? { spec: [gloss, .97, .004, 14], specN: .06 } : {}), uniforms: u,
        alb: 'uniform float uK; uniform vec4 uQ; uniform vec2 uN; void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ vec2 q = vU*2.-1.; float r = length( q ); vec2 w = vU*uQ.x+uQ.y; float n = 0., am = .5; mat2 ro = mat2( .8,.6,-.6,.8 ); for( int i=0;i<5;i++ ){ n += n2( w )*am; w = ro*w*2.13+3.7; am *= .55; } float e = uK*1.25-r*.85+( n-.42 )*uN.x, a = smoothstep( 1.-uQ.z, 1.+uQ.z*.2, e ); a *= smoothstep( 1., .90, r ); if( a < .01 ) discard; tex *= 1.+uN.y*( 1.-smoothstep( .02,.05,e-1. ) ); if( uN.y > 0. ){ vec2 v = vU-vec2( .38,.62 ); float hl = smoothstep( .640,.665, n2( vU*vec2( 5.,12.)+uQ.y ) )*smoothstep( .44,.34,r*.5 ); tex = mix( tex, vec3( 1.,.96,.88 ), hl*uN.y*1.3 ); } al = a*min( 1., uQ.w+uN.y*.5*( 1.-smoothstep( .02,.05,e-1. ) ) ); }' });
      const q = new THREE.Mesh(gridGeo(1, 1), m); q.renderOrder = 2; q.visible = false; tag(q); this.S.scene.add(q); this.S.extra.push({ reset() { q.visible = false; } }); return { q, m, u }; });
    if (k <= .002) return; const { q, m, u } = o; p = arr(p); q.visible = true; q.position.set(p[0], p[1] + .0004, p[2]); q.rotation.y = ry; q.scale.set(w, 1, d); m.uniforms.uBase.value.setRGB(...color); m.uniforms.uShade.value.setRGB(color[0] * .72, color[1] * .66, color[2] * .70); u.uK.value = k; u.uQ.value.set(scale, seed * 7.3, hard, opacity); u.uN.value.set(nz, rim); return q;
  }
  /** ซอสข้นเงา วนตามแรงคน มีประกายกับฟองเดือด  r = รัศมี, tool = [x,z] ของช้อน (เมตรจากกลาง) , boil 0-1, on(x, z) = ความสูงผิวที่รองรับ (ขอบจานที่เชิดขึ้น: ซอสไหลขึ้นตามผิว ไม่ถูกจานตัด) */
  sauce(key, p, r, t, { color = [.27, .085, .032], hi = [.50, .19, .070], deep = [.125, .036, .016], glint = [1, .80, .58], spin = 1, tool = [9, 9], boil = .6, parent = null, flat = [1, 1], ry = 0, on = null } = {}) {
    const o = this.once('sauce_' + key, () => { const u = { uT: U(0), uTl: U(new THREE.Vector2()), uHi: U(new THREE.Vector3()), uDp: U(new THREE.Vector3()), uGl: U(new THREE.Vector3()), uBo: U(0), uSp: U(1) }, m = toon({ name: 'sauce', base: '#ffffff', shadeK: [.62, .50, .50], offset: -5, line: .8, uniforms: u,
        alb: `uniform float uT, uBo, uSp; uniform vec2 uTl; uniform vec3 uHi, uDp, uGl;
          void userAlb( inout vec3 tex, inout float al, inout vec4 gA ){ vec2 p = vO.xz; float r = length( p ), rot = uSp*uT*( 1.5-.9*r ); mat2 R = mat2( cos( rot ), -sin( rot ), sin( rot ), cos( rot ) ); vec2 q = R*p; vec2 c = r > .001 ? q/r : vec2( 1.,0. );
            float w = n2( c*2.4+vec2( r*6.5, -r*4. ) )*.62+n2( c*5.1+vec2( -r*13., r*9. )+7. )*.38, d = length( p-uTl );
            w += .16*smoothstep( .16,.02,abs( d-.20-.02*sin( uT*7. ) ) )*step( d, 3. );
            tex = mix( uDp, tex, smoothstep( .37,.40,w ) ); tex = mix( tex, uHi, smoothstep( .575,.60,w ) );
            float g = n2( c*3.7+vec2( r*9., r*5. )+21. ); tex = mix( tex, uGl, smoothstep( .725,.745,g )*smoothstep( .10,.2,r )*smoothstep( .97,.90,r )*.92 );
            // เงาหน้าต่างบนผิวซอส
            float an = atan( p.y, p.x ); float win = smoothstep( .05,.0, abs( r-.74-.03*sin( an*9.+uT*3. ) )-.045 )*smoothstep( .62,.52, abs( an+2.2 ) ); tex = mix( tex, uGl, win*.95 );
            // ฟองปุด
            vec2 k = p*6.5; vec2 ci = floor( k ); float hh = h2( ci+3.1 ), ph = fract( uT*( .7+.6*hh )+hh*9. ); vec2 bc = ci+.5+( vec2( hh, h2( ci+8.7 ) )-.5 )*.5; float bd = length( k-bc ), br = .30*smoothstep( 0.,.75,ph )*( .5+.6*h2( ci+1.7 ) ); float on = step( 1.-uBo, h2( ci+5.5 ) )*step( ph,.80 )*step( r,.86 );
            tex = mix( tex, uHi*1.25, on*smoothstep( br, br-.03, bd ) ); tex = mix( tex, uDp, on*smoothstep( .035,.012,abs( bd-br ) ) ); tex = mix( tex, uGl, on*smoothstep( .055,.03, length( k-bc-vec2( -.35,-.35 )*br ) )*step( .10, br ) );
            tex = mix( tex, uHi, smoothstep( .955,.975,r ) ); }` });
      const g = new THREE.RingGeometry(.0005, 1, 72, on ? 14 : 1).rotateX(-Math.PI / 2), q = new THREE.Mesh(g, m); q.visible = false; q.frustumCulled = false; tag(q); this.S.scene.add(q); this.S.extra.push({ reset() { q.visible = false; if (q.parent !== o0.S.scene) o0.S.scene.add(q); } }); const o0 = this; return { q, u }; });
    const { q, u } = o; if (parent && q.parent !== parent) parent.add(q); p = arr(p); q.visible = true; q.position.set(...p); q.rotation.y = ry; q.scale.set(r * flat[0], 1, r * flat[1]); if (on) { const P = q.geometry.attributes.position, c = Math.cos(ry), n = Math.sin(ry); for (let i = 0; i < P.count; i++) { const x = P.getX(i) * r * flat[0], z = P.getZ(i) * r * flat[1]; P.setY(i, Math.max(0, on(p[0] + x * c + z * n, p[2] - x * n + z * c) - p[1])); } P.needsUpdate = true; } const m = q.material.uniforms; m.uBase.value.setRGB(...color); m.uShade.value.setRGB(color[0] * .62, color[1] * .50, color[2] * .50); u.uT.value = t; u.uTl.value.set(tool[0] / r, tool[1] / r); u.uHi.value.set(...hi); u.uDp.value.set(...deep); u.uGl.value.set(...glint); u.uBo.value = boil; u.uSp.value = spin; return q;
  }
  stream(key, a, b, { r = .0036, color = [.13, .035, .015], k0 = 0, k1 = 1, bow = .02, dir = [0, 0, 1], opacity = 1 } = {}) {
    const N = 26, M = 12, o = this.once('stream_' + key, () => { const g = new THREE.CylinderGeometry(1, 1, 1, M, N, false), q = new THREE.Mesh(g, toon({ name: 'stream', base: '#ffffff', shadeK: [.60, .46, .42], spec: [.95, .90, .02, 0], ...(opacity < 1 ? { glass: opacity, glassLine: 1 } : {}) })); q.frustumCulled = false; q.castShadow = true; q.visible = false; tag(q); this.S.scene.add(q); this.S.extra.push({ reset() { q.visible = false; } }); return { q, b: g.attributes.position.array.slice() }; });
    if (k1 - k0 < .01) return; a = arr(a); b = arr(b); const { q, b: B } = o, P = q.geometry.attributes.position.array, t = this.S.t, U1 = q.material.uniforms; U1.uBase.value.setRGB(...color); U1.uShade.value.setRGB(color[0] * .60, color[1] * .46, color[2] * .42); q.visible = true;
    for (let i = 0; i < P.length; i += 3) { const u = lerp(k1, k0, B[i + 1] + .5), w = u * u, rr = r * (1.25 - .55 * smooth(u * 1.4)) * (1 + .10 * Math.sin(u * 30 - t * 26)) * (u > .93 ? 1 + (u - .93) * 14 : 1) * (Math.abs(B[i + 1]) > .499 ? .55 : 1); P[i] = lerp(a[0], b[0], u) + dir[0] * bow * (u - w) * 2 + B[i] * rr; P[i + 1] = lerp(a[1], b[1], lerp(u, w, .75)); P[i + 2] = lerp(a[2], b[2], u) + dir[2] * bow * (u - w) * 2 + B[i + 2] * rr; }
    q.geometry.attributes.position.needsUpdate = true; q.geometry.computeVertexNormals(); return q;
  }
}
