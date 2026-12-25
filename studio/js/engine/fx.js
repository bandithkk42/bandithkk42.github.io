// เอฟเฟกต์: ไอน้ำ ควัน ประกาย หัวใจ เกลือพริกไทย น้ำมันกระเด็น  (คำนวณจากเวลาโดยตรง ไม่สะสมสถานะ)
import * as THREE from 'three';
import { hash, rnd, clamp, smooth, seg, E, TAU, lerp, arr } from './util.js';
import { shared, styleMaterial } from './core.js';

const KIND = { soft: 0, star: 1, glow: 2, drop: 3, heart: 4, ring: 5, note: 6, puff: 7, flame: 8, petal: 9 };
const MAXS = 1400;

export class FX {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(MAXS * 4); this.c = new Float32Array(MAXS * 4); this.k = new Float32Array(MAXS * 4);
    this.aa = new THREE.InstancedBufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage);
    this.ac = new THREE.InstancedBufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage);
    this.ak = new THREE.InstancedBufferAttribute(this.k, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.aa); g.setAttribute('iC', this.ac); g.setAttribute('iK', this.ak);
    this.g = g;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iA, iC, iK; varying vec2 vP; varying vec4 vC; varying vec3 vK;
        void main(){ vP = position.xy; vC = iC; vK = iK.xzw; vec4 mv = viewMatrix*vec4( iA.xyz, 1. ); float s = sin( iK.y ), c = cos( iK.y ); vec2 p = mat2( c, s, -s, c )*position.xy*vec2( 1., iK.x == 8. ? 1.6 : 1. ); mv.xy += p*iA.w; mv.z += iA.w*.25; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vP; varying vec4 vC; varying vec3 vK;
        float h( vec2 p ){ return fract( sin( dot( p, vec2( 127.1,311.7 ) ) )*43758.5453 ); }
        float n( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f*f*( 3.-2.*f ); return mix( mix( h( i ), h( i+vec2( 1,0 ) ), f.x ), mix( h( i+vec2( 0,1 ) ), h( i+vec2( 1,1 ) ), f.x ), f.y ); }
        void main(){ vec2 p = vP; float r = length( p ), a = 0.; vec3 c = vC.rgb; float add = vK.z; int k = int( vK.x+.5 );
          if( k==0 ){ float q = n( p*2.1+vK.y*17. )*.6+n( p*4.7+vK.y*31. )*.4; a = smoothstep( 1., .05, r+( q-.5 )*.85 ); a*=a; }
          else if( k==1 ){ vec2 s = abs( p ); a = smoothstep( 1.05,.86, pow( s.x,.5 )+pow( s.y,.5 ) )+exp( -r*r*9. )*.55; }
          else if( k==2 ){ a = exp( -r*r*4.5 )-.011; }
          else if( k==3 ){ a = smoothstep( 1.,.75,r ); c += vec3( .5 )*smoothstep( .35,.1,length( p-vec2( -.3,.35 ) ) ); }
          else if( k==4 ){ vec2 q = p*1.18; q.y = q.y*1.02+.10; q.x = abs( q.x ); float d = ( q.x+q.y>1. ) ? sqrt( dot( q-vec2( .25,.75 ), q-vec2( .25,.75 ) ) )-sqrt( 2. )/4. : sqrt( min( dot( q-vec2( 0.,1. ),q-vec2( 0.,1. ) ), dot( q-.5*max( q.x+q.y,0. ), q-.5*max( q.x+q.y,0. ) ) ) )*sign( q.x-q.y );
            vec2 z = p*.95+vec2( 0.,.62 ); z.x = abs( z.x ); d = ( z.x+z.y>1. ) ? length( z-vec2( .25,.75 ) )-.3535534 : sqrt( min( dot( z-vec2( 0.,1. ),z-vec2( 0.,1. ) ), dot( z-.5*max( z.x+z.y,0. ),z-.5*max( z.x+z.y,0. ) ) ) )*sign( z.x-z.y );
            a = smoothstep( .03,-.03,d ); c = mix( c, c*1.35+.12, smoothstep( .28,.05,length( z-vec2( .20,.80 ) ) ) ); c *= .88+.25*clamp( p.y+.5,0.,1. ); }
          else if( k==5 ){ a = smoothstep( .10,.0,abs( r-.86 ) ); }
          else if( k==6 ){ float d1 = length( ( p-vec2( -.35,-.55 ) )*vec2( 1.,1.35 ) )-.30, st = max( abs( p.x+.10 )-.055, abs( p.y-.10 )-.68 ), fl = max( abs( p.x-.18 )-.30, abs( p.y-.66+.35*( p.x-.18 ) )-.13 ); a = smoothstep( .03,-.03,min( d1,min( st,fl ) ) ); }
          else if( k==7 ){ float q = n( p*1.7+vK.y*13. ); a = smoothstep( 1.,.55,r+( q-.5 )*.5 ); c *= .82+.30*clamp( p.y*.6+.6,0.,1. ); }
          else if( k==8 ){ vec2 q = vec2( p.x*( 1.1+.8*smoothstep( -1.,1.,p.y ) ), p.y ); float w = ( 1.-smoothstep( -1.,1.,q.y ) )*.75; a = smoothstep( w,w*.25,abs( q.x ) )*smoothstep( -1.,-.75,q.y ); c = mix( c, vec3( .95,.98,1. )*1.2, smoothstep( .5,.0,length( vec2( q.x*2.2,q.y+.62 ) ) )*.5 ); }
          else { vec2 q = p*vec2( 1.5,1. ); a = smoothstep( 1.,.9,length( q )+.25*p.y ); }
          a *= vC.a; if( a<.002 ) discard; gl_FragColor = vec4( c*a, a*( 1.-add ) ); }`,
    });
    this.sprites = new THREE.Mesh(g, m); this.sprites.frustumCulled = false; this.sprites.renderOrder = 20; this.group.add(this.sprites);
    // เศษของแข็ง
    const bit = (geo, n, o = {}) => { const M = styleMaterial(new THREE.MeshStandardMaterial({ roughness: .6, ...o })); const q = new THREE.InstancedMesh(geo, M, n); q.frustumCulled = false; q.castShadow = true; q.receiveShadow = true; q.setColorAt(0, new THREE.Color(1, 1, 1)); this.group.add(q); return { q, n: 0, max: n }; };
    this.bits = {
      cube: bit(new THREE.BoxGeometry(1, 1, 1), 1600), ball: bit(new THREE.IcosahedronGeometry(.5, 2), 700, { roughness: .35 }),
      chunk: bit(new THREE.DodecahedronGeometry(.5, 0), 1800, { flatShading: true, roughness: .75 }), leaf: bit(leafGeo(), 500, { side: THREE.DoubleSide, roughness: .6 }),
    };
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.V = new THREE.Vector3(); this.S = new THREE.Vector3(); this.C = new THREE.Color(); this.Eu = new THREE.Euler();
    this.reset();
  }
  reset() { this.n = 0; for (const k in this.bits) this.bits[k].n = 0; this.right = new THREE.Vector3(1, 0, 0); }
  /** จุดหนึ่งจุด: kind, ตำแหน่ง, ขนาด, สี(linear), alpha, หมุน, add(0 ทึบ 1 เรืองแสง) */
  sprite(kind, p, size, color = [1, 1, 1], alpha = 1, rot = 0, add = 0, seed = 0) {
    if (this.n >= MAXS || alpha <= .003 || size <= 0) return;
    const i = this.n++ * 4; p = arr(p);
    this.a[i] = p[0]; this.a[i + 1] = p[1]; this.a[i + 2] = p[2]; this.a[i + 3] = size;
    this.c[i] = color[0]; this.c[i + 1] = color[1]; this.c[i + 2] = color[2]; this.c[i + 3] = alpha;
    this.k[i] = KIND[kind]; this.k[i + 1] = rot; this.k[i + 2] = seed; this.k[i + 3] = add;
  }
  bit(kind, p, size, color = [1, 1, 1], rot = [0, 0, 0]) {
    const b = this.bits[kind]; if (b.n >= b.max) return; p = arr(p);
    this.S.set(...(Array.isArray(size) ? size : [size, size, size])); this.V.set(p[0], p[1], p[2]); this.Q.setFromEuler(this.Eu.set(...rot));
    b.q.setMatrixAt(b.n, this.M.compose(this.V, this.Q, this.S)); b.q.setColorAt(b.n, this.C.setRGB(...color)); b.n++;
  }
  flush() {
    this.g.instanceCount = this.n; this.sprites.visible = this.n > 0;
    this.aa.needsUpdate = this.ac.needsUpdate = this.ak.needsUpdate = true;
    for (const k in this.bits) { const b = this.bits[k]; b.q.count = b.n; b.q.visible = b.n > 0; b.q.instanceMatrix.needsUpdate = true; if (b.q.instanceColor) b.q.instanceColor.needsUpdate = true; }
  }

  // ------------------------------------------------------------ สูตรสำเร็จ
  steam(t, p, { n = 14, life = 2.4, rise = .42, r = .05, size = .055, grow = 2.4, alpha = .20, color = [1, 1, 1], drift = [.02, 0, 0], seed = 0, k = 1, add = .15 } = {}) {
    p = arr(p);
    for (let i = 0; i < n; i++) {
      const o = t / life + i / n + hash(i, seed) * .4, c = Math.floor(o), u = o - c, s = i * 13.7 + c * 3.1 + seed;
      const a = hash(s, 1) * TAU, q = Math.sqrt(hash(s, 2)) * r, w = Math.sin(t * 1.3 + s * 5 + u * 5) * .022 * u * 2;
      this.sprite('soft', [p[0] + Math.cos(a) * q + drift[0] * u + w, p[1] + rise * u * (.8 + .4 * hash(s, 3)), p[2] + Math.sin(a) * q + drift[2] * u + w * .6], size * (1 + grow * u) * (.75 + .5 * hash(s, 4)), color, alpha * k * smooth(u / .18) * (1 - smooth(seg(u, .45, 1))), s + u * .8, add, hash(s, 5));
    }
  }
  sizzle(t, p, r = .1, k = 1, { n = 26, color = [1, .86, .55], h = .10, seed = 0, rate = 2.6 } = {}) {
    p = arr(p);
    for (let i = 0; i < n * k; i++) {
      const o = t * rate * (.7 + .6 * hash(i, seed)) + hash(i, 9), c = Math.floor(o), u = o - c, s = i * 7.3 + c * 1.9 + seed, a = hash(s, 1) * TAU, q = Math.sqrt(hash(s, 2)) * r, v = .3 + .7 * hash(s, 3);
      const y = 4 * h * v * u * (1 - u), d = q + u * .05 * v;
      this.sprite('drop', [p[0] + Math.cos(a) * d, p[1] + y, p[2] + Math.sin(a) * d], .0022 + .0022 * hash(s, 4), color, .85 * (1 - u ** 3), 0, .3);
    }
  }
  sparkle(t, p, r = .15, { n = 10, size = .03, color = [1, .86, .45], k = 1, seed = 0, rate = .9, flat = false } = {}) {
    p = arr(p);
    for (let i = 0; i < n; i++) {
      const o = t * rate + hash(i, seed + 4), c = Math.floor(o), u = o - c, s = i * 5.9 + c * 2.3 + seed, a = hash(s, 1) * TAU, z = hash(s, 2) * 2 - 1, q = r * (.55 + .45 * hash(s, 3)), w = Math.sqrt(1 - z * z), b = Math.sin(u * Math.PI);
      this.sprite('star', [p[0] + Math.cos(a) * w * q, p[1] + (flat ? .2 : 1) * z * q, p[2] + Math.sin(a) * w * q], size * (.5 + .8 * hash(s, 5)) * b, color.map(x => x * 2.0), k * b, u * .6, .85);
    }
  }
  /** ระเบิดครั้งเดียวที่ t0 */
  burst(t, t0, p, { kind = 'star', n = 14, life = .7, r = .22, size = .03, color = [1, .8, .35], add = .8, g = 0, seed = 0, up = 0, spin = 2, dirY = 1 } = {}) {
    const u = (t - t0) / life; if (u <= 0 || u >= 1) return; p = arr(p);
    for (let i = 0; i < n; i++) {
      const s = i + seed * 31, a = (i + hash(s, 1) * .7) / n * TAU, z = (hash(s, 2) * 2 - 1) * .8 * dirY, w = Math.sqrt(1 - z * z), d = r * E.out3(u) * (.6 + .5 * hash(s, 3)), col = Array.isArray(color[0]) ? color[i % color.length] : color;
      this.sprite(kind, [p[0] + Math.cos(a) * w * d, p[1] + (z * .8 + up) * d - g * u * u * life * life, p[2] + Math.sin(a) * w * d], size * (.6 + .7 * hash(s, 4)) * (1 - E.in(u) * .8), col, 1 - E.in3(u), hash(s, 5) * 6 + u * spin, add, hash(s, 6));
    }
  }
  puff(t, t0, p, { n = 12, life = 1.1, r = .16, size = .05, color = [1, .98, .94], alpha = .5, rise = .08, seed = 0 } = {}) {
    const u = (t - t0) / life; if (u <= 0 || u >= 1) return; p = arr(p);
    for (let i = 0; i < n; i++) {
      const s = i + seed * 17, a = (i + hash(s, 1)) / n * TAU, d = r * E.out3(u) * (.4 + .7 * hash(s, 2));
      this.sprite('soft', [p[0] + Math.cos(a) * d, p[1] + rise * u * (.4 + hash(s, 3)) + .01, p[2] + Math.sin(a) * d], size * (.6 + 1.7 * E.out(u)) * (.7 + .5 * hash(s, 4)), color, alpha * (1 - smooth(u)) * smooth(u / .08), s, 0, hash(s, 5));
    }
  }
  hearts(t, p, { n = 7, rate = .55, rise = .45, r = .22, size = .032, color = [1, .16, .26], k = 1, seed = 0 } = {}) {
    p = arr(p);
    for (let i = 0; i < n; i++) {
      const o = t * rate + i / n, c = Math.floor(o), u = o - c, s = i * 3.7 + c * 1.3 + seed, x = (hash(s, 1) * 2 - 1) * r;
      this.sprite('heart', [p[0] + x + Math.sin(u * 5 + s) * .03, p[1] + u * rise, p[2] + (hash(s, 2) - .5) * r * .6], size * (.7 + .6 * hash(s, 3)) * E.back(seg(u, 0, .25)), color, k * (1 - smooth(seg(u, .65, 1))), Math.sin(u * 6 + s) * .25, 0);
    }
  }
  /** โรยเกลือ/พริกไทย จากมือลงพื้นผิว ground(x,z)->y; เม็ดที่ลงแล้วค้างอยู่ */
  sprinkle(t, t0, t1, from, { n = 120, spread = .06, color = [1, 1, 1], size = .0022, ground = () => 0, fall = .28, keep = true, kind = 'cube', len = 1, spreadX, spreadZ, vary = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const s = t0 + (t1 - t0) * (i + hash(i, 1)) / n; if (t < s) continue;
      const o = arr(typeof from === 'function' ? from(s) : from), a = hash(i, 2) * TAU, q = Math.sqrt(hash(i, 3));
      const x = o[0] + Math.cos(a) * q * (spreadX ?? spread), z = o[2] + Math.sin(a) * q * (spreadZ ?? spread), g = ground(x, z), u = (t - s) / fall;
      if (u >= 1 && !keep) continue;
      const k = clamp(u), y = lerp(o[1], g + size * .35, k * k), b = vary ? 1 - vary * hash(i, 8) : 1;
      this.bit(kind, [lerp(o[0], x, k), y, lerp(o[2], z, k)], [size * (.7 + .6 * hash(i, 4)), size * (.7 + .5 * hash(i, 5)), size * len * (.7 + .6 * hash(i, 6))], color.map(c => c * b), [hash(i, 7) * 6 + (1 - k) * 9, hash(i, 9) * 6, hash(i, 10) * 6]);
    }
  }
  fire(t, p, r, k = 1, { n = 16, size = .013, color = [.16, .42, 1.6], seed = 0 } = {}) {
    p = arr(p);
    for (let i = 0; i < n; i++) { const a = i / n * TAU, f = .8 + .25 * Math.sin(t * 23 + i * 1.7) * Math.sin(t * 13 + i * 2.9); this.sprite('flame', [p[0] + Math.cos(a) * r, p[1] + size * 1.15 * f * k, p[2] + Math.sin(a) * r], size * f * k, color, .85 * k, 0, .8, hash(i, seed)); }
  }
}
function leafGeo() {
  const g = new THREE.BufferGeometry(), p = [], n = 6, id = [];
  for (let i = 0; i <= n; i++) { const u = i / n, w = Math.sin(u * Math.PI) ** .8 * .28, z = Math.sin(u * Math.PI) * .12; p.push(-w, z + .04, u - .5, 0, z, u - .5, w, z + .04, u - .5); if (i < n) { const a = i * 3; id.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(id); g.computeVertexNormals(); return g;
}
