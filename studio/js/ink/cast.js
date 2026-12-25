// นักแสดงลายเส้น: วัสดุผิว ผม เสื้อ + ชุดสีหน้า (เพิ่มตัวละครใหม่ = เพิ่มรายการใน CAST)
import * as THREE from 'three';
import { toon, tag, regionCode } from './toon.js';
import { FaceKit, FACE_GLSL } from './face.js';

const INK = 'if( vP.z > .75 ){ c = vec3( .030,.011,.010 ); return; }';
/** ผม: เส้นผมบาง ๆ + แถบแสงหยักแบบอนิเมะ */
const HAIR = /* glsl */`uniform vec3 uHi; uniform float uHiK;
void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){
  float u = vU.x, v = 1.-vU.y, s = 0.; vec2 sd = vR.xy;
  if( vP.a > .02 ){
    float fu = max( fwidth( u ), 1e-4 ), mm = vP.a*64.;
    for( int i=0;i<2;i++ ){ float fi = float( i ), q = h2( sd*9.+fi*3.1 ), a0 = .04+.34*h2( sd*5.+fi*7. ), a1 = a0+.30+.36*q, x = .30+.36*fi+.20*( q-.5 )+.03*sin( v*5.+fi*2. ), w = .42/mm*smoothstep( a0, a0+.10, v )*( 1.-smoothstep( a1-.22, a1, v ) ); s = max( s, ( 1.-smoothstep( w, w+fu*1.2, abs( u-x ) ) )*clamp( 1.4*w/fu, 0., 1. ) ); }
    float hl = ( vP.x-.5 )*80., k = u*max( 2., floor( mm/6.2 ) ), id = floor( k ), t = 1.-abs( 2.*( k-id )-1. ), up = ( 2.5+7.5*h2( vec2( id, sd.x*17. ) ) )*pow( t, .75 ), dn = ( 2.+9.*h2( vec2( id+9., sd.y*13. ) ) )*pow( t, .75 ), e = max( fwidth( hl ), .3 );
    float m = smoothstep( -dn-e, -dn, hl )*( 1.-smoothstep( up, up+e, hl ) )*step( .02, vP.x )*step( .20, h2( vec2( id+3., sd.x*29.+sd.y*7. ) ) ); c = mix( c, uHi*mix( .55, 1., lit ), m*uHiK );
  } else {
    float k = u*34., id = floor( k ), q = h2( vec2( id,3. ) ), a0 = .16+.22*h2( vec2( id,7. ) ), a1 = a0+.14+.42*q, x = .25+.5*h2( vec2( id,11. ) ), fw = max( fwidth( k ), 1e-3 ); if( fw < .6 ){ float w = .055*smoothstep( a0, a0+.07, v )*( 1.-smoothstep( a1-.12, a1, v ) )/max( v*3., .35 ); s = 1.-smoothstep( w, w+fw*1.1, abs( k-id-x ) ); }
  }
  c = mix( c, vec3( .0075,.003,.003 ), s*.85 );
}`;
/** เสื้อผ้า: ด้านในมืดกว่า + ตะเข็บ */
const CLOTH = /* glsl */`uniform vec3 uSeam, uIn; void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){ if( vP.z > .75 ){ c = uSeam; return; } if( !gl_FrontFacing ) c = uIn; }`;
const C = h => new THREE.Color(h);
/** จมูกไม่ทอดเงาลงบนหน้า (เงาหน้าแบบอนิเมะต้องสะอาด) */
const NOSELESS = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking });
NOSELESS.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec2 q = ( position.xy-vec2( 0.,1.4705 ) )/vec2( .021,.030 ); transformed.z -= .030*exp( -dot( q,q ) )*step( .02, position.z ); }`); };

export const CAST = {
  girl: { model: 'ink_girl', skin: ['#f8cbaa', '#d29a7e'], blush: '#f3a596', nail: ['#f5b8b0', '#d99089'], hair: ['#352221', '#1d1010'], hi: '#75595a', band: ['#cf3b43', '#8f2130'], tee: ['#f7efeb', '#d9c3cb'], teeIn: '#b59aa6', skirt: ['#dcb9ae', '#ab8488'], sandal: ['#8a5637', '#4f2d20'], face: {} },
};

export function dressFor(spec) {
  const kit = new FaceKit(spec.face), two = ([base, shade], o = {}) => toon({ base, shade, ...o });
  const M = {
    skin: two(spec.skin, { blush: spec.blush, name: 'skin', user: `void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){ ${INK} }` }),
    face: two(spec.skin, { blush: spec.blush, name: 'face', user: FACE_GLSL, uniforms: { uFace: { value: kit.tex } } }),
    nail: two(spec.nail, { spec: [.65, .93, .02, 0], name: 'nail' }), hair: two(spec.hair, { user: HAIR, uniforms: { uHi: { value: C(spec.hi) }, uHiK: { value: .9 } }, th: .02, name: 'hair' }), band: two(spec.band, { name: 'band' }),
    tee: two(spec.tee, { side: THREE.DoubleSide, user: CLOTH, uniforms: { uSeam: { value: C('#a3868f') }, uIn: { value: C(spec.teeIn) } }, name: 'tee' }), skirt: two(spec.skirt, { side: THREE.DoubleSide, user: CLOTH, uniforms: { uSeam: { value: C('#7d5c60') }, uIn: { value: C(spec.skirt[1]) } }, name: 'skirt' }), sandal: two(spec.sandal, { name: 'sandal' }),
  };
  const pick = n => /^nails/.test(n) ? M.nail : /^limb|^legs/.test(n) ? M.skin : M[n.replace(/_.*/, '')] ?? (n === 'scrunchie' ? M.band : M.skin), code = { limb: 5, legs: 5, face: 5, nails: 5, hair: 13, scrunchie: 27, tee: 31, skirt: 44, sandal: 58 };
  return ch => { ch.faceKit = kit; ch.mat = M; for (const n in ch.m) for (const o of ch.m[n]) { o.material = n === 'scrunchie' ? M.band : pick(n); if (n === 'face') o.customDepthMaterial = NOSELESS; tag(o, regionCode(code[n.replace(/_.*/, '')] ?? 71)); } };
}
