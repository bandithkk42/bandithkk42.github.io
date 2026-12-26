// เครื่องมือทำอาหาร: ดิบ->สุก ทาเคลือบ กรีดลาย แผ่นม้วนรอบก้อน ของสับ ของผัดในกระทะ ซอสไหล คราบแป้ง
// ทุกอย่างรับ "ความคืบหน้า" 0-1 จากบทตอน จึงย้อน/ข้ามเวลาได้ และเอาไปใช้กับเมนูอื่นได้
import * as THREE from 'three';
import { styleMaterial } from './core.js';
import { arr, clamp, lerp, smooth, seg, hash, rnd, noise, E, TAU } from './util.js';

const NOISE = `
float ckH( vec2 p ){ return fract( sin( dot( p, vec2( 127.1,311.7 ) ) )*43758.5453 ); }
float ckN( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f*f*( 3.-2.*f ); return mix( mix( ckH( i ), ckH( i+vec2( 1,0 ) ), f.x ), mix( ckH( i+vec2( 0,1 ) ), ckH( i+vec2( 1,1 ) ), f.x ), f.y ); }
vec3 ckBump( vec3 p, vec3 n, float h, float fd ){ vec2 g = vec2( dFdx( h ), dFdy( h ) ); vec3 sx = dFdx( p ), sy = dFdy( p ), r1 = cross( sy, n ), r2 = cross( n, sx ); float d = dot( sx, r1 )*fd; return normalize( abs( d )*n-sign( d )*( g.x*r1+g.y*r2 ) ); }
`;

/** ค่าทั้งหมดของวัสดุที่ "ทำให้สุก" ได้ */
export const COOK0 = () => ({ sides: [0, 0, 0, 0], ends: 0, cook: 0, coat: 0, coatC: [.74, .42, .045], coatO: .88, coatR: .30, coatB: .0011, score: 0, mid: [1.15, .72, .52], midK: .78, dust: 0 });

function cookMaterial(src, to, { sides = false, mask = null } = {}) {
  const m = src.clone(); m.userData = {}; m.name = src.name + '_cook';
  const u = m.userData.u = {
    tB: { value: to.map }, tBn: { value: to.normalMap }, tMask: { value: mask }, uSides: { value: new THREE.Vector4() }, uEnds: { value: 0 }, uCook: { value: 0 }, uR2: { value: to.roughness },
    uCoat: { value: 0 }, uCoatC: { value: new THREE.Vector3() }, uCoatP: { value: new THREE.Vector3(1, .3, 0) }, uScore: { value: 0 }, uMid: { value: new THREE.Vector4() }, uDust: { value: 0 },
  };
  m.defines = { ...src.defines, ...(sides ? { COOK_SIDES: '' } : {}), ...(mask ? { COOK_MASK: '' } : {}) };
  const extra = sh => {
    Object.assign(sh.uniforms, u);
    const nf = THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g, 'mix( texture2D( normalMap, vNormalMapUv ), texture2D( tBn, vNormalMapUv ), cookK )');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tB, tBn, tMask; uniform vec4 uSides, uMid; uniform float uEnds, uCook, uR2, uCoat, uScore, uDust; uniform vec3 uCoatC, uCoatP;
float cookK = 0., coatK = 0., coatS = 0., scoreK = 0.;` + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 q = vMapUv;
  #ifdef COOK_SIDES
    q = q.yx;      // เนื้อก้อน: แกนยาวอยู่ที่ v
  #endif
  float nn = ckN( q*vec2( 46.,30. ) )*.55+ckN( q*vec2( 130.,84. ) )*.45; float s = uCook;
  #ifdef COOK_SIDES
    float an = q.y*4.; vec4 w = abs( vec4( an, an-1., an-2., an-3. ) ); w = min( w, 4.-w ); w = 1.-smoothstep( .42, .74, w+( nn-.5 )*.25 );
    vec4 ss = uSides*w; s = max( s, max( max( ss.x, ss.y ), max( ss.z, ss.w ) ) ); s = max( s, uEnds*smoothstep( .075, .02, min( q.x, 1.-q.x )+( nn-.5 )*.03 ) );
  #endif
  vec3 raw = diffuseColor.rgb, md = mix( raw, vec3( dot( raw, vec3( .45,.45,.10 ) ) )*uMid.rgb*1.6, uMid.a ); vec3 bk = texture2D( tB, vMapUv ).rgb;
  #ifdef COOK_SIDES
    bk = mix( bk, vec3( .30,.135,.058 ), .42 )*1.12;   // ลดความไหม้เป็นหย่อม
  #endif
  float on = step( .0005, s );
  float k1 = smoothstep( 0., .42, s+( nn-.5 )*.22*on ), k2 = smoothstep( .30, .98, s+( nn-.5 )*.46*on )*on;
  diffuseColor.rgb = mix( mix( raw, md, k1*on ), bk, k2 ); cookK = k2;
  #ifdef COOK_MASK
    vec4 mk = texture2D( tMask, vMapUv ); scoreK = mk.r*smoothstep( mk.g-.012, mk.g+.012, uScore*1.04 )*step( .001, uScore ); diffuseColor.rgb *= mix( vec3( 1. ), vec3( .70,.52,.33 ), scoreK*( 1.-k2 ) );
  #endif
  coatS = ckN( vec2( q.x*7., q.y*52. ) )*.6+ckN( vec2( q.x*17., q.y*118. ) )*.4;
  float cx = q.x+( ckN( q*vec2( 5.,22. ) )-.5 )*.17; coatK = smoothstep( .018, -.018, cx-( uCoat*1.24-.12 ) )*step( .001, uCoat );
  diffuseColor.rgb = mix( diffuseColor.rgb, mix( uCoatC, diffuseColor.rgb*uCoatC*1.25, uCoatP.z )*( .80+.40*coatS ), coatK*uCoatP.x );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .93,.91,.86 ), uDust*smoothstep( .35,.75,ckN( q*vec2( 19.,13. ) )*.6+nn*.4 ) );
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( mix( roughnessFactor, uR2, cookK ), uCoatP.y, coatK );')
      .replace('#include <normal_fragment_maps>', nf + `\n { normal = normalize( mix( normal, normalize( vNormal )*faceDirection, coatK*.72 ) ); float hh = coatK*coatS*uDustB; normal = ckBump( -vViewPosition, normal, hh-scoreK*.0016, faceDirection ); }`)
      .replace('uniform vec3 uCoatC, uCoatP;', 'uniform vec3 uCoatC, uCoatP; uniform float uDustB;');
  };
  u.uDustB = { value: .001 };
  extra.key = 'cook' + (sides ? 's' : '') + (mask ? 'm' : '');
  styleMaterial(m, extra);
  m.userData.set = o => {
    const c = { ...COOK0(), ...o };
    u.uSides.value.set(...c.sides); u.uEnds.value = c.ends; u.uCook.value = c.cook; u.uCoat.value = c.coat; u.uCoatC.value.set(...c.coatC); u.uCoatP.value.set(c.coatO, c.coatR, c.coatMul ?? 0); u.uDustB.value = c.coatB; u.uScore.value = c.score; u.uMid.value.set(...c.mid, c.midK); u.uDust.value = c.dust;
  };
  m.userData.set({});
  return m;
}

/** แผ่นที่นอนราบบนโต๊ะ แล้วม้วนตามก้อนได้ (แฮม ฟิล์ม แป้ง สาหร่าย ฯลฯ) */
export class Sheet {
  constructor(S, geo, mat) {
    this.S = S; this.g = geo.index ? geo.clone() : geo; this.b = this.g.attributes.position.array.slice(); this.n = this.b.length / 3;
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.b), 3).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.Mesh(this.g, mat); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.visible = false; S.scene.add(this.m);
    S.extra.push(this);
  }
  reset() { this.m.visible = false; }
  /** fn(x,y,z,i) -> [x กว้าง, d ระยะตามแนวม้วน, h ความสูงเหนือโต๊ะ];  roll: {x0,y0,z0,s,R,T}  (S.dry = ผู้กำกับแค่ขอดูท่าทาง ไม่ต้องดัดแผ่น) */
  set(fn, r) {
    if (this.S.dry) return this;
    const P = this.g.attributes.position.array, b = this.b;
    for (let i = 0; i < this.n; i++) {
      const [x, d, h] = fn(b[i * 3], b[i * 3 + 1], b[i * 3 + 2], i), q = rollPoint(x, d, h, r);
      P[i * 3] = q[0]; P[i * 3 + 1] = q[1]; P[i * 3 + 2] = q[2];
    }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.m.visible = true; return this;
  }
}
/** ม้วนไปทาง +Z: จุดที่ผ่านมาแล้วพันขึ้นหลังก้อน ข้ามหัว แล้วลงหน้า */
export function rollPoint(x, d, h, { x0 = 0, y0 = 0, z0 = 0, s = 0, R = .05, T = .005, flat = 1, pinch = 0, px = .118, pw = .055 }) {
  if (d >= s) return [x0 + x, y0 + h, z0 + d];
  const a = (s - d) / R, over = smooth((a - (TAU - .55)) / .55), pk = pinch ? 1 - pinch * .93 * smooth((Math.abs(x) - px) / pw) : 1, r = (R + T - h + T * over + .0006 * over) * pk;   // pinch = รวบปลายปิดหัวท้าย
  if (pinch) x = Math.sign(x) * (Math.abs(x) - pinch * .55 * Math.max(0, Math.abs(x) - px));
  return [x0 + x, y0 + T + R - r * Math.cos(a) * flat, z0 + s - r * Math.sin(a)];
}

/** แผ่นหนามีขอบมน ใช้เป็นแป้ง: พิกัด u,v ∈ [-.5,.5], h ∈ {0..1} */
export function slabGeo(nx, nz) {
  const p = [], uv = [], id = [], N = (nx + 1) * (nz + 1);
  for (const t of [1, 0]) for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let u = i / nx * 2 - 1, v = j / nz * 2 - 1;
    // สี่เหลี่ยมมุมมน + ขอบไม่เรียบ
    const k = Math.max(Math.abs(u), Math.abs(v)); if (k > 0) { const l = Math.pow(Math.pow(Math.abs(u), 7) + Math.pow(Math.abs(v), 7), 1 / 7); u *= k / l; v *= k / l; }
    p.push(u * .5, t, v * .5); uv.push(i / nx, j / nz);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; id.push(a, c, b, b, c, d); id.push(N + a, N + b, N + c, N + b, N + d, N + c); }
  const rim = (a, b) => id.push(a, b, N + a, b, N + b, N + a);
  for (let i = 0; i < nx; i++) { rim(i + 1, i); rim(nz * (nx + 1) + i, nz * (nx + 1) + i + 1); }
  for (let j = 0; j < nz; j++) { rim(j * (nx + 1), (j + 1) * (nx + 1)); rim((j + 1) * (nx + 1) + nx, j * (nx + 1) + nx); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}
export function gridGeo(nx, nz) { const g = new THREE.PlaneGeometry(1, 1, nx, nz); g.rotateX(-Math.PI / 2); return g; }

export class Food {
  constructor(S) { this.S = S; this.c = {}; }
  mat(node) { let m; this.S.assets.lib[node].traverse(o => { if (o.isMesh && !m) m = Array.isArray(o.material) ? o.material[0] : o.material; }); return m; }
  once(k, f) { return this.c[k] ??= f(); }

  /** พร็อพที่ค่อย ๆ สุก: name = ดิบ, to = โมเดลที่ถือลายสุก;  o = {sides:[ก้น,ฝั่งคนทำ,บน,ฝั่งกล้อง], ends, cook, coat, coatC, score, dust} */
  cook(name, to, o = {}, { key = name, mask = null, sides = false } = {}) {
    const S = this.S, p = S.prop(name, key);
    if (!p.cookM) {
      p.cookM = [];
      p.o.traverse(q => { if (q.isMesh && !Array.isArray(q.material)) { q.material = cookMaterial(q.material, this.mat(to), { sides, mask: mask ? this.mat(mask).map : null }); p.cookM.push(q); } });
      const r0 = p.onReset; p.onReset = pp => { r0?.(pp); for (const q of p.cookM) q.material.userData.set({}); };
    }
    for (const q of p.cookM) { q.material.userData.set(o); if (o.morph !== undefined && q.morphTargetInfluences) q.morphTargetInfluences[0] = o.morph; else if (q.morphTargetInfluences) q.morphTargetInfluences[0] = 0; }
    return p;
  }

  // ------------------------------------------------------------ แผ่นม้วน
  /** แผ่นวัตถุจากโมเดล (เช่นแฮมหนึ่งแผ่น) หลายชิ้นวางซ้อนกัน; items = [{x,d,ry,h,drop 0-1, seed}] */
  slices(name, items, roll, { drop = .22 } = {}) {
    const L = this.once('slices_' + name, () => []);
    let src; this.S.assets.lib[name].traverse(o => { if (o.isMesh) src = o; });
    items.forEach((q, i) => {
      if (q.drop !== undefined && q.drop <= 0) return;
      const s = L[i] ??= new Sheet(this.S, src.geometry, src.material), c = Math.cos(q.ry ?? 0), n = Math.sin(q.ry ?? 0), k = q.drop ?? 1, up = drop * (1 - E.in(k)), fl = 1 - k;
      s.set((x, y, z) => { const X = x * c + z * n, D = -x * n + z * c; return [q.x + X * (q.sx ?? 1), q.d + D * (q.sz ?? 1), (q.h ?? 0) + y * (.30 + .70 * fl) + up + fl * (.02 * Math.sin(X * 40 + fl * 9) + .3 * X * fl)]; }, roll);
    });
  }
  /** ชั้นดุกแซล/ไส้ ปาดเป็นแผ่น: k = ปาดไปแล้วเท่าไหร่ */
  spread({ w = .25, d = .32, h = .0052, base = .0040, k = 1, mat = 'tex_dux', seed = 1, uv = 1.35, tint = [1.75, 1.55, 1.35] }, roll) {
    const s = this.once('spread_' + mat, () => { const g = gridGeo(58, 74); for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * uv, g.attributes.uv.getY(i) * uv * 1.25); const m = this.mat(mat).clone(); m.userData = {}; m.name = 'spread'; m.vertexColors = false; m.color.setRGB(...tint); styleMaterial(m); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; if (m.normalMap) m.normalMap.wrapS = m.normalMap.wrapT = THREE.RepeatWrapping; return new Sheet(this.S, g, m); });
    if (k <= 0) return;
    s.set((x, y, z, i) => {
      const e = Math.min(.5 - Math.abs(x), .5 - Math.abs(z)) - .012 + .030 * noise((x - z) * 13 + 5, seed + 4) * noise((x + z) * 17, seed + 5), n = noise(x * 31 + 7, seed) * noise(z * 37 + 3, seed + 1);
      // ปาดเริ่มจากกองกลางขยายออก
      const rr = Math.hypot(x * 1.0, z * 1.05) + .05 * noise(Math.atan2(z, x) * 2.2 + 9, seed), on = smooth((lerp(.10, .80, k) - rr) / .06), pile = (1 - k) ** 2 * .020 * smooth((.20 - rr) / .16);
      const hh = (h * (.86 + .5 * (hash(i, 3) - .5) + n * .35) + pile) * smooth(e / .035) * on;
      return [x * w, (z + .5) * d + (roll.pad ?? 0), base - .0016 + hh * (1 + .0)];
    }, roll);
  }
  /** แผ่นฟิล์มใส */
  film({ w = .46, d = .44, k = 1 }, roll) {
    const s = this.once('film', () => {
      const m = new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: .10, metalness: 0, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 }); m.name = 'film';
      const extra = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + NOISE).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 q = vUv*vec2( 9.,9. ); float h = ckN( q*vec2( 1.,3.1 )+ckN( q*.7 )*3. )*.6+ckN( q*vec2( 5.,1.7 ) )*.4; normal = ckBump( -vViewPosition, normal, abs( h-.5 )*.0045, faceDirection ); }').replace('#include <opaque_fragment>', 'diffuseColor.a = clamp( opacity+dot( reflectedLight.directSpecular+reflectedLight.indirectSpecular, vec3( .42 ) ), 0., .62 );\n#include <opaque_fragment>'); }; extra.key = 'film';
      m.defines = { ...m.defines, USE_UV: '', NO_RIM: '' }; styleMaterial(m, extra);
      const q = new Sheet(this.S, gridGeo(40, 64), m); q.m.castShadow = false; q.m.renderOrder = 7; return q;
    });
    s.set((x, y, z) => [x * w * lerp(.2, 1, E.out(k)), (z + .5) * d * lerp(.05, 1, E.out(k)) + (roll.pad ?? 0) - (roll.pre ?? .06), .0003 + .0009 * noise(x * 14 + 5, 3) ** 2 + .02 * (1 - k) * Math.abs(Math.sin(z * 20))], roll);
  }
  /** แผ่นแป้ง: w กว้าง d ยาว th หนา */
  dough({ w = .36, d = .36, th = .0045, flour = 0, mat = 'dough', x = 0, z = 0, wave = 1 }, roll = {}) {
    const s = this.once('dough', () => { const g = slabGeo(46, 96); const m = this.mat(mat).clone(); m.userData = {}; m.name = 'dough_sheet'; m.vertexColors = false; styleMaterial(m); return new Sheet(this.S, g, m); });
    const m = Math.min(w, d);
    s.set((u, t, v) => {
      const e = Math.min(.5 - Math.abs(u), .5 - Math.abs(v)) * m, rd = Math.min(th * .5, .016), k = Math.sqrt(1 - (1 - clamp(e / rd)) ** 2);
      const ed = 1 + .035 * noise(Math.atan2(v, u) * 2.6 + 4, 2) * smooth(1 - e / (m * .5));
      return [x + u * w * ed, (v + .5) * d * 1 + (v * d * (ed - 1)) + z, th * (.5 + (t - .5) * k) + .0009 * wave * noise(u * 9 + v * 7 + 3, 4) * k * (t ? 1 : 0)];
    }, { R: .05, T: th, ...roll });
    return s;
  }

  // ------------------------------------------------------------ คราบ/แอ่ง/สายน้ำ
  /** คราบแป้ง น้ำมัน ฯลฯ บนพื้นผิว */
  decal(key, p, { w = .3, d = .3, color = [.96, .95, .92], k = 1, rough = .95, seed = 0, ry = 0, hard = .5, scale = 7, opacity = .85 } = {}) {
    const o = this.once('decal_' + key, () => {
      const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), u = { uK: { value: 0 }, uQ: { value: new THREE.Vector4() } }; m.name = 'decal';
      const extra = sh => { Object.assign(sh.uniforms, u); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uK; uniform vec4 uQ;' + NOISE).replace('#include <map_fragment>', 'vec2 q = vUv*2.-1.; float r = length( q ); vec2 w = vUv*uQ.x+uQ.y; float n = 0., am = .5; mat2 ro = mat2( .8,.6,-.6,.8 ); for( int i=0;i<6;i++ ){ n += ckN( w )*am; w = ro*w*2.13+3.7; am *= .55; } float a = smoothstep( 1.-uQ.z, 1.+uQ.z*.2, uK*1.25-r*.85+( n-.42 )*1.3 ); a *= smoothstep( 1., .82, r )*uQ.w; if( a < .004 ) discard; diffuseColor.a = a;'); }; extra.key = 'decal';
      m.defines = { ...m.defines, USE_UV: '', NO_RIM: '' }; styleMaterial(m, extra);
      const q = new THREE.Mesh(gridGeo(1, 1), m); q.receiveShadow = true; q.renderOrder = 2; q.visible = false; this.S.scene.add(q); this.S.extra.push({ reset() { q.visible = false; } }); return { q, m, u };
    });
    if (k <= .002) return; const { q, m, u } = o; p = arr(p);
    q.visible = true; q.position.set(p[0], p[1], p[2]); q.rotation.y = ry; q.scale.set(w, 1, d); m.color.setRGB(...color); m.roughness = rough; u.uK.value = k; u.uQ.value.set(scale, seed * 7.3, hard, opacity); return q;
  }
  /** สายซอส/น้ำมัน/ไข่ จาก a ลง b;  k0..k1 ช่วงของสายที่มองเห็น (0 = ปากกา, 1 = พื้น) */
  stream(key, a, b, { r = .0036, color = [.13, .035, .015], k0 = 0, k1 = 1, bow = .02, dir = [0, 0, 1], rough = .12, opacity = 1 } = {}) {
    const N = 26, M = 12, o = this.once('stream_' + key, () => {
      const g = new THREE.CylinderGeometry(1, 1, 1, M, N, false), m = styleMaterial(new THREE.MeshStandardMaterial({ roughness: rough, transparent: opacity < 1, opacity })); const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.castShadow = true; q.visible = false; this.S.scene.add(q); this.S.extra.push({ reset() { q.visible = false; } }); return { q, b: g.attributes.position.array.slice() };
    });
    if (k1 - k0 < .01) return; a = arr(a); b = arr(b); const { q, b: B } = o, P = q.geometry.attributes.position.array, t = this.S.t; q.material.color.setRGB(...color); q.visible = true;
    for (let i = 0; i < P.length; i += 3) {
      const u = lerp(k1, k0, B[i + 1] + .5), w = u * u, x = lerp(a[0], b[0], u) + dir[0] * bow * (u - w) * 2, y = lerp(a[1], b[1], lerp(u, w, .75)), z = lerp(a[2], b[2], u) + dir[2] * bow * (u - w) * 2, rr = r * (1.25 - .55 * smooth(u * 1.4)) * (1 + .10 * Math.sin(u * 30 - t * 26)) * (u > .93 ? 1 + (u - .93) * 14 : 1) * (Math.abs(B[i + 1]) > .499 ? .55 : 1);
      P[i] = x + B[i] * rr; P[i + 1] = y; P[i + 2] = z + B[i + 2] * rr;
    }
    q.geometry.attributes.position.needsUpdate = true; q.geometry.computeVertexNormals(); return q;
  }

  // ------------------------------------------------------------ ของสับ / ของผัด
  /** เส้นทางปลายมีดตามลายกรีดในภาพ mask (ช่อง G = ลำดับ) -> ฟังก์ชัน k(0-1) => [x,y,z] บนผิวโมเดล */
  scorePath(model = 'well', mask = 'tex_mask', n = 72) {
    return this.once('score_' + model, () => {
      const mm = this.mat(mask), im = (mm.userData.toon?.map ?? mm.map).image, W = 384, H = 384, c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, B = Array.from({ length: n }, () => [0, 0, 0]);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = (j * W + i) * 4; if (d[q] < 150) continue; const b = B[Math.min(n - 1, Math.floor(d[q + 1] / 256 * n))]; b[0] += (i + .5) / W; b[1] += (j + .5) / H; b[2]++; }
      let g; this.S.assets.lib[model].traverse(o => { if (o.isMesh && !g) g = o.geometry; }); const P = g.attributes.position, UV = g.attributes.uv, pts = [];
      for (const b of B) { if (!b[2]) { pts.push(null); continue; } const u = b[0] / b[2], v = b[1] / b[2]; let best = 1e9, at = 0; for (let i = 0; i < P.count; i++) { const e = (UV.getX(i) - u) ** 2 * 4 + (UV.getY(i) - v) ** 2; if (e < best) { best = e; at = i; } } pts.push([P.getX(at), P.getY(at), P.getZ(at)]); }
      let last = pts.find(q => q); const Q = pts.map(q => last = q ?? last);
      return k => { const f = clamp(k) * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i; return Q[i].map((v, a) => lerp(v, Q[i + 1][a], t)); };
    });
  }
  /** กองของสับ: กลม ๆ บนเขียง;  hit = แรงกระเด้งตอนมีดลง 0-1 */
  pile(p, { n = 520, r = .062, h = .042, size = .0100, colors, hit = 0, seed = 0, sx = 1.25, k = 1, flat = .55, vary = .3 } = {}) {
    const fx = this.S.fx; p = arr(p);
    for (let i = 0; i < n * k; i++) {
      const u = Math.sqrt((i + .5) / n), a = i * 2.39996 + seed, x = Math.cos(a) * u * r * sx, z = Math.sin(a) * u * r, top = h * (1 - u * u) ** 1.0, lay = hash(i, seed + 1), y = top * lay ** .6, j = hit * hash(i, seed + 5) * .010 * (.4 + lay);
      const c = colors[Math.floor(hash(i, seed + 2) * colors.length) % colors.length], v = 1 - vary * hash(i, seed + 3), s = size * (.65 + .8 * hash(i, seed + 4));
      fx.bit('chunk', [p[0] + x + (hash(i, 8) - .5) * .004, p[1] + s * .3 + y + j, p[2] + z], [s, s * (flat + .3 * hash(i, 6)), s * (.7 + .5 * hash(i, 7))], [c[0] * v, c[1] * v, c[2] * v], [hash(i, 9) * 6 + j * 90, hash(i, 10) * 6, hash(i, 11) * 6 + j * 70]);
    }
  }
  /** ของในกระทะ ผัดวนตามตะหลิว;  cook 0-1 สีเปลี่ยนจาก raw->done และยุบตัว */
  panStir(t, pan, { n = 760, r = .102, y = .008, size = .0140, cook = 0, speed = 1, raw, done, stir = 1, seed = 0, tool = null, toss = 0, tossH = .22, tossDir = [0, 0, -.05] } = {}) {
    const fx = this.S.fx, P = pan.world(0, 0, 0);
    for (let i = 0; i < n; i++) {
      const u0 = Math.sqrt(hash(i, seed + 1)), a0 = hash(i, seed + 2) * TAU, w = speed * (1.5 - .8 * u0) * (.8 + .4 * hash(i, 3)), a = a0 + t * w * stir, sh = lerp(1, .84, cook), u = clamp(u0 + .10 * Math.sin(t * 2.1 * stir + i), 0, 1) * sh;
      let x = Math.cos(a) * u * r, z = Math.sin(a) * u * r, hop = 0;
      if (tool) { const dx = x - tool[0], dz = z - tool[1], d = Math.hypot(dx, dz), q = smooth(1 - d / .045); x += dx / (d + .004) * q * .022; z += dz / (d + .004) * q * .022; hop = q * .010; }
      const l = hash(i, seed + 4), jit = Math.abs(Math.sin(t * 17 + i * 2.3)) * .0014, c0 = raw[i % raw.length], c1 = done[i % done.length], k = smooth(clamp(cook * 1.3 - .3 * hash(i, 5))), v = .72 + .4 * hash(i, 6), s = size * (.6 + .75 * hash(i, 7)) * lerp(1, .74, cook);
      const yy = y + s * .32 + l * .016 * (1 - u * .7) * lerp(1, .7, cook) + jit + hop;
      const fl = toss > 0 ? Math.sin(Math.PI * clamp(toss * 1.12 - .12 * hash(i, 13))) * (.45 + .75 * hash(i, 14)) : 0;
      fx.bit('chunk', [P.x + x * (1 - .25 * fl) + tossDir[0] * fl, P.y + yy + tossH * fl, P.z + z * (1 - .25 * fl) + tossDir[2] * fl], [s, s * (.5 + .4 * hash(i, 8)), s * (.7 + .5 * hash(i, 9))], [lerp(c0[0], c1[0], k) * v, lerp(c0[1], c1[1], k) * v, lerp(c0[2], c1[2], k) * v], [a * 1.3 + hash(i, 10) * 6, a + hash(i, 11) * 6, hash(i, 12) * 6]);
    }
  }
}
