// เอฟเฟกต์แบบวาดมือ: ไอน้ำเป็นลอน ควัน หยดน้ำมัน เปลวไฟ + เศษของชิ้นเล็กที่มีเส้นขอบ  (คำสั่งเดียวกับ engine/fx.js)
import * as THREE from 'three';
import { FX } from '../engine/fx.js';
import { arr, hash, clamp, smooth, seg, E, TAU } from '../engine/util.js';
import { toon, tag } from './toon.js';

const KIND = { soft: 0, star: 1, glow: 2, drop: 3, puff: 7, flame: 8, wisp: 10, dust: 11 };

export class InkFX extends FX {
  constructor(S) {
    super(new THREE.Scene()); this.stage = S; this.scene = new THREE.Scene(); this.group.removeFromParent();
    // แผ่นภาพเล็ก ๆ วาดทับหลังลงเส้น มีการเทียบความลึกกับฉากเอง
    const m = this.sprites.material; this.u = { tD: { value: null }, uRes: { value: new THREE.Vector2() } }; Object.assign(m.uniforms, this.u); m.depthTest = false;
    m.fragmentShader = `uniform sampler2D tD; uniform vec2 uRes; varying vec2 vP; varying vec4 vC; varying vec3 vK;
      float h( vec2 p ){ return fract( sin( dot( p, vec2( 127.1,311.7 ) ) )*43758.5453 ); }
      float n( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f*f*( 3.-2.*f ); return mix( mix( h( i ), h( i+vec2( 1,0 ) ), f.x ), mix( h( i+vec2( 0,1 ) ), h( i+vec2( 1,1 ) ), f.x ), f.y ); }
      float drop( float v ){ return v<=0. || v>=1. ? 0. : 1.26*pow( v, .42 )*pow( 1.-v, 1.05 ); }
      void main(){ if( texture2D( tD, gl_FragCoord.xy/uRes ).r < gl_FragCoord.z ) discard; vec2 p = vP; float r = length( p ), a = 0.; vec3 c = vC.rgb; float add = vK.z; int k = int( vK.x+.5 );
        if( k==0 || k==10 ){ float q = n( p*1.9+vK.y*17. )*.6+n( p*4.3+vK.y*31. )*.4; float e = r+( q-.5 )*1.05; a = smoothstep( .94, .24, e )*.72+smoothstep( .74, .46, e )*.28; }
        else if( k==1 ){ vec2 s = abs( p ); a = smoothstep( 1.05,.90, pow( s.x,.5 )+pow( s.y,.5 ) ); }
        else if( k==2 ){ a = exp( -r*r*4.5 )-.011; }
        else if( k==3 ){ a = smoothstep( 1.,.82,r ); c += vec3( .45 )*smoothstep( .34,.24,length( p-vec2( -.3,.35 ) ) ); }
        else if( k==7 || k==11 ){ float q = n( p*1.8+vK.y*13. )*.6+n( p*4.1+vK.y*7. )*.4; float e = r+( q-.5 )*.9; a = smoothstep( .80,.66,e ); c *= mix( .86, 1.06, smoothstep( -.2,.2, p.y+( q-.5 )*.8 ) ); }
        else if( k==8 ){ float v = ( p.y+1. )*.5, q = .82+.36*n( vec2( p.y*2.+vK.y*9., vK.y*5. ) ), x = p.x+( n( vec2( p.y*1.7-vK.y*20., 3. ) )-.5 )*.95*v*v+( n( vec2( vK.y*37., 8. ) )-.5 )*.35*v;      // เปลวไฟ = หยดซ้อนสามชั้น ก้นมน ปลายแหลมพลิ้ว
          float w = drop( v )*q, w1 = drop( ( v-.035 )/.66 )*.66*q, w2 = drop( ( v-.07 )/.38 )*.44*q; x = abs( x ); a = smoothstep( w, w*.90-.004, x )*step( .001, w ); c = mix( c, vec3( 1.,.80,.30 ), smoothstep( w1, w1*.88-.004, x )*step( .001, w1 ) ); c = mix( c, vec3( 1.,.97,.80 ), smoothstep( w2, w2*.86-.004, x )*step( .001, w2 ) ); }
        else { a = smoothstep( 1.,.9,r ); }
        a *= vC.a; if( a<.004 ) discard; gl_FragColor = vec4( c*a, a*( 1.-add ) ); }`;
    this.scene.add(this.sprites);
    // เศษของแข็ง: วัสดุลายเส้น
    const S0 = S.scene, bit = (geo, n, o) => { const q = new THREE.InstancedMesh(geo, toon({ base: '#ffffff', ...o }), n); q.frustumCulled = false; q.castShadow = true; q.setColorAt(0, new THREE.Color(1, 1, 1)); tag(q); S0.add(q); return { q, n: 0, max: n }; };
    this.bits = {
      cube: bit(chip(), 3200, { shadeK: [.68, .56, .58], line: .55 }), ball: bit(new THREE.IcosahedronGeometry(.5, 2), 900, { shadeK: [.62, .48, .50], spec: [.8, .95, .01, 0], line: .8 }),
      chunk: bit(chunk(), 2600, { shadeK: [.60, .48, .50], line: .62 }), leaf: bit(this.bits.leaf.q.geometry, 700, { side: THREE.DoubleSide, shadeK: [.55, .60, .45], line: .7 }),
      grain: bit(new THREE.IcosahedronGeometry(.5, 0), 2600, { shadeK: [.74, .70, .72], line: 0 }),
    }; this.reset();
  }
  reset() { this.n = 0; for (const k in this.bits) this.bits[k].n = 0; }
  sprite(kind, p, size, color = [1, 1, 1], alpha = 1, rot = 0, add = 0, seed = 0) { const i = this.n * 4; super.sprite(kind, p, size, color, alpha, rot, add, seed); if (KIND[kind] !== undefined && this.n * 4 > i) this.k[i] = KIND[kind]; }
  flush() { super.flush(); const I = this.stage.R.ink; if (I?.rt) { this.u.tD.value = I.rt.depthTexture; this.u.uRes.value.set(I.w, I.h); } }

  /** ไอน้ำลอยเป็นลอน */
  steam(t, p, o = {}) { const { n = 10, life = 3.2, rise = .30, r = .05, size = .034, grow = 2.2, alpha = .30, drift = [.02, 0, 0], seed = 0, k = 1, color = [1, .99, .96] } = o; p = arr(p); t /= this.stage.speed;      // ไอน้ำลอยตามธรรมชาติ ไม่เร่งตามมือ
    for (let i = 0; i < n; i++) { const q = t / life + i / n + hash(i, seed) * .3, c = Math.floor(q), u = q - c, s = i * 13.7 + c * 3.1 + seed, a = hash(s, 1) * TAU, d = Math.sqrt(hash(s, 2)) * r, w = Math.sin(t * 1.1 + s * 5 + u * 6) * .020 * (.4 + u * 1.4);
      this.sprite('wisp', [p[0] + Math.cos(a) * d + drift[0] * u + w, p[1] + rise * u * (.75 + .5 * hash(s, 3)), p[2] + Math.sin(a) * d + drift[2] * u], size * (.7 + grow * u) * (.7 + .5 * hash(s, 4)), color, alpha * k * smooth(u / .22) * (1 - smooth(seg(u, .40, 1))), s + u * .7, 0, hash(s, 5)); } }
  /** น้ำมันเดือดกระเด็น + ฟองเล็กรอบชิ้นที่ทอด */
  sizzle(t, p, r = .1, k = 1, { n = 26, color = [1, .90, .62], h = .05, seed = 0, rate = 2.2, size = .0016 } = {}) { p = arr(p);
    for (let i = 0; i < n * k; i++) { const o = t * rate * (.7 + .6 * hash(i, seed)) + hash(i, 9), c = Math.floor(o), u = o - c, s = i * 7.3 + c * 1.9 + seed, a = hash(s, 1) * TAU, q = Math.sqrt(hash(s, 2)) * r, v = .3 + .7 * hash(s, 3), d = q + u * .03 * v; this.sprite('drop', [p[0] + Math.cos(a) * d, p[1] + 4 * h * v * u * (1 - u), p[2] + Math.sin(a) * d], size * (.7 + .9 * hash(s, 4)), color, .95 * (1 - u ** 4), 0, 0); } }
  /** เปลวไฟถ่าน/ฟืน */
  flames(t, p, r, k = 1, { n = 12, size = .05, seed = 0, color = [1, .46, .10], depth = 0 } = {}) { p = arr(p); t /= this.stage.speed;
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, f = .62 + .38 * Math.sin(t * (9 + 4 * hash(i, seed)) + i * 2.1) * Math.sin(t * 6.3 + i * 1.3), s = size * (.6 + .8 * hash(i, seed + 2)) * f * k; this.sprite('flame', [p[0] + (u * 2 - 1) * r + Math.sin(t * 3 + i) * .004, p[1] + s * 1.02, p[2] + (hash(i, seed + 3) - .5) * 2 * (depth || r * .5)], s, color, 1, 0, 0, hash(i, seed + 1) + t * 1.04); } }
  /** ฝุ่นแป้งฟุ้ง */
  dust(t, t0, p, o = {}) { const { n = 9, life = 1.2, r = .12, size = .030, color = [1, .98, .94], alpha = .55, rise = .05, seed = 0 } = o, u = (t - t0) / life; if (u <= 0 || u >= 1) return; p = arr(p);
    for (let i = 0; i < n; i++) { const s = i + seed * 17, a = (i + hash(s, 1)) / n * TAU, d = r * E.out3(u) * (.4 + .7 * hash(s, 2)); this.sprite('wisp', [p[0] + Math.cos(a) * d, p[1] + rise * u * (.4 + hash(s, 3)) + .008, p[2] + Math.sin(a) * d], size * (.6 + 1.5 * E.out(u)) * (.7 + .5 * hash(s, 4)), color, alpha * (1 - smooth(u)) * smooth(u / .08), s, 0, hash(s, 5)); } }
  sparkle() { } hearts() { } burst() { }
}
/** ชิ้นสับเล็ก เหลี่ยมมน ไม่ซ้ำกันเมื่อหมุน */
function chunk() { const g = new THREE.IcosahedronGeometry(.5, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .22 * Math.sin(x * 9 + y * 5) * Math.cos(z * 8 - x * 4), b = v => Math.sign(v) * Math.min(Math.abs(v), .36); P.setXYZ(i, b(x * k), b(y * k), b(z * k)); } g.computeVertexNormals(); return g; }
function chip() { const g = new THREE.BoxGeometry(1, 1, 1); return g; }
export { clamp };
