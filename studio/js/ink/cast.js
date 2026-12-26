// นักแสดงลายเส้น: วัสดุผิว ผม เสื้อ + ชุดสีหน้า (เพิ่มตัวละครใหม่ = เพิ่มรายการใน CAST)
import * as THREE from 'three';
import { toon, tag, regionCode } from './toon.js';
import { FaceKit, FACE_GLSL } from './face.js';

const INK = 'if( vP.z > .75 ){ c = vec3( .030,.011,.010 ); return; }';
/** เส้นวาดแบบแถบกว้างคงที่ (pen ใน blender/ink_cloth.py): k = ความทึบของหมึกที่จุดนี้ */
const PENK = 'float penK(){ float f = max( fwidth( vU.x ), 1e-3 ), w = max( vU.y, f*.6 ); return ( 1.-smoothstep( w-f*.5, w+f*.5, abs( vU.x ) ) )*min( 1., vU.y/( f*.6 ) ); }\n';
/** ผม: สีเรียบ เส้นผมน้อยเส้น + แถบแสงแบบปัดพู่กัน (vP.a = ความกว้างช่อ/64 มม., 1 = ผืนผมหน้าที่วาดเส้นมาเป็นรูปทรงแล้ว) */
const HAIR = /* glsl */`uniform vec3 uHi; uniform float uHiK;
float vn1( float x, float k ){ float i = floor( x ), f = x-i; f = f*f*( 3.-2.*f ); return mix( h2( vec2( i,k ) ), h2( vec2( i+1.,k ) ), f ); }
void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){
  if( vP.z > .75 ){ c = vec3( .0075,.003,.003 ); return; }
  float u = vU.x, v = 1.-vU.y, s = 0.; vec2 sd = vR.xy;
  if( vP.a > .02 ){
    float fu = max( fwidth( u ), 1e-4 ), mm = vP.a*64.;
    if( vP.a < .985 && mm > 27. ){ float q = h2( sd*9. ), k = h2( sd*5. ), a0 = .44+.05*k, a1 = .50+.22*k+.30*q, x = .34+.32*q+.03*sin( v*5. ), w = .40/mm*smoothstep( a0, a0+.12, v )*( 1.-smoothstep( a1-.24, a1, v ) ); s = ( 1.-smoothstep( w, w+fu*1.2, abs( u-x ) ) )*smoothstep( .35, 1., 2.*w/fu ); }
    if( vP.x > .02 ){
      float hl = ( vP.x-.5 )*80., X = u*mm+sd.x*53., e = max( fwidth( hl ), .3 ), m = 0.; hl -= 9.*( vn1( X/17., 3. )-.5 );
      float big = smoothstep( .26, .60, vn1( X/12.+7., 19. ) );      // ปัดเป็นหย่อม มีช่องว่างระหว่างหย่อม
      for( int i=0;i<2;i++ ){ float fi = float( i ), pt = i==0 ? 3.5 : 1.9, k = X/pt+fi*.37+.12*sin( hl*.4 ), id = floor( k ), t = 1.-abs( 2.*( k-id )-1. ), a = h2( vec2( id, 5.+fi ) ), b = h2( vec2( id, 9.+fi ) );
        float up = ( 3.+( i==0 ? 10. : 17. )*a*a )*big*pow( t, .42 ), dn = ( 2.+( i==0 ? 9. : 5. )*b )*big*pow( t, .38 );
        m = max( m, smoothstep( -dn-e, -dn+e*.6, hl )*( 1.-smoothstep( up*.35, up+e, hl ) )*smoothstep( .10, .30, big )*( i==0 ? 1. : step( .50, b )*.75 ) ); }
      c = mix( c, uHi*mix( .55, 1., lit ), m*uHiK );
    }
  } else {
    float k = u*22., id = floor( k ), q = h2( vec2( id,3. ) ), a0 = .16+.22*h2( vec2( id,7. ) ), a1 = a0+.14+.42*q, x = .25+.5*h2( vec2( id,11. ) ), fw = max( fwidth( k ), 1e-3 ); if( fw < .6 ){ float w = .036*smoothstep( a0, a0+.07, v )*( 1.-smoothstep( a1-.12, a1, v ) )/max( v*3., .35 ); s = ( 1.-smoothstep( w, w+fw*1.1, abs( k-id-x ) ) )*smoothstep( .3, 1., 2.*w/fw ); }
  }
  c = mix( c, vec3( .0075,.003,.003 ), s*.85 );
  // ผมมีมิติ: ด้านบนสว่างอุ่นกว่าปลายผม + เส้นแสงบาง ๆ เลียบขอบด้านรับไฟ
  float up = clamp( n.y*.5+.5, 0., 1. ), fr = 1.-max( dot( n, V ), 0. ); c *= mix( .72, 1.34, up*up )*mix( .86, 1.08, lit ); c = mix( c, uHi*.72, smoothstep( .60, .76, fr )*( 1.-smoothstep( .84, .94, fr ) )*smoothstep( .15, .55, dot( n, uSun ) )*sh*.55 );
}`;
/** ผมยาวเป็นเส้น (blender/ink_mane.py + js/ink/hair.js): vU = (ขวางปอย 0-1, ตามยาว 0 โคน - 1 ปลาย) vP = (เลขสุ่มของปอย, โปร่ง, หมึก, ความกว้างปอย/64 มม.; 1 = โดมผมกับหน้าม้า ซึ่ง vU.x คือมุมรอบขวัญ) vR.z = ครึ่งความกว้างตรงนี้/32 มม.
 *  เส้นผมทั้งหมดวาดในสี: ขอบปอยเข้ม ในปอยมีเส้นเข้มอ่อนยาวไม่เท่ากัน + ประกายที่ไหลไปตามแนวเส้นผมจริง (ผมขยับ ประกายก็ขยับ)  เส้นหมึกเหลือแค่ขอบนอกกับช่องที่ปอยซ้อนห่างกัน */
const MANE = /* glsl */`uniform vec3 uHi; uniform vec4 uManeK;      // แรงของ: ประกาย, เส้นเข้ม, เส้นอ่อน, ปอยย่อยสลับเข้มอ่อน
float vn1( float x, float k ){ float i = floor( x ), f = x-i; f = f*f*( 3.-2.*f ); return mix( h2( vec2( i,k ) ), h2( vec2( i+1.,k ) ), f ); }
void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){
  sub = vec2( .5 ); if( vP.z > .75 ){ c *= .30; return; }
  bool dome = vP.a > .995; float v = vU.y, u = vU.x, sd = floor( vP.x*997. ), mm = dome ? 700.*sin( clamp( v*2.0246,.02,3. ) ) : vP.a*64., lw = dome ? 99. : vR.z*64.;      // lw = กว้างตรงนี้ (มม.)
  float fu = max( fwidth( u ), 1e-5 ), px = dome ? 1./( fu*mm ) : 1./max( uPix*-vV.z*1000., .02 );      // กี่พิกเซลต่อ 1 มม.
  float N = dome ? 126. : max( 3., floor( mm/5.+.5 ) ), k1 = 1./( fu*N ), x = u*N, id = floor( x ), f = x-id, far = smoothstep( 1.6, 4.5, k1 );
  // ปอยย่อยเข้มอ่อนสลับกัน ไม่มีขอบแข็ง
  c *= 1.+( mix( h2( vec2( id, sd ) ), h2( vec2( id+1., sd ) ), smoothstep( .35, .65, f ) )-.5 )*uManeK.w*far; c *= dome ? 1. : mix( 1., .90+.20*h2( vec2( sd, 3. ) ), smoothstep( .16, .50, v ) );
  // เส้นผม: เข้ม (ช่องระหว่างเส้น) กับอ่อน (เส้นที่รับแสง) ยาวไม่เท่ากัน ปลายเส้นเรียว
  for( int k=0;k<3;k++ ){ float fk = float( k ), M = N*( k==0 ? .55 : k==1 ? 1.1 : .9 ), y = u*M+fk*.37, i = floor( y ), a = h2( vec2( i, sd+11.+fk ) ), b = h2( vec2( i, sd+29.+fk ) ), q = h2( vec2( i, sd+47.+fk ) );
    if( q < ( k==0 ? .10 : k==1 ? .35 : .40 ) ) continue; float s0 = a*.66-.12, s1 = s0+.24+.60*b, e = smoothstep( s0, s0+.14, v )*( 1.-smoothstep( s1-.22, s1, v ) ), w = ( k==0 ? 1.0 : k==1 ? .62 : .72 )*e*px;      // กว้าง (พิกเซล)
    float d = abs( y-i-( .3+.4*a ) )/( fu*M ), L = clamp( w-d+.5, 0., 1. )*smoothstep( .12, .8, w )*smoothstep( 2., 6., k1 ); c = mix( c, k<2 ? c*.42 : mix( c, uHi, .50 ), L*( k<2 ? uManeK.y : uManeK.z*mix( .62, 1., lit ) ) ); }
  if( !dome ){ float d = min( u, 1.-u )/fu, w = clamp( .85*px, .7, 2.2 )*smoothstep( .10, .30, v ); c *= mix( 1., .40, clamp( w-d+.5, 0., 1. )*uManeK.y*smoothstep( 2.5, 9., lw*px ) ); }      // ขอบปอย
  // ประกาย: ตรงที่แนวเส้นผมตั้งฉากกับทิศครึ่งทางระหว่างไฟกับตา (วงรอบกระหม่อม + บนลอนผมตอนพลิ้ว)  เป็นเส้นผมทีละเส้น ยาวไม่เท่ากัน ปลายจางหาย
  vec3 T = normalize( vTg ), up = mat3( viewMatrix )[1], H = normalize( up*.74+vec3( 0.,-up.z,up.y )*.62+vec3( uBody.x*.26,0.,0. ) ); float X = dome ? u*330. : u*mm+sd*3.7, i1 = floor( X/1.7 ), g1 = fract( X/1.7 ), h = dot( T, H ), big = smoothstep( .25,.65, vn1( X/23., 19. ) ), k2 = 1./( fu*( dome ? 194. : mm/1.7 ) );
  float hw = .03+.17*h2( vec2( i1, 5. ) )*( .35+.65*big ), on = step( .30, h2( vec2( i1, 9. ) ) ), m = ( 1.-smoothstep( hw*.25, hw, abs( h+.09*( h2( vec2( i1, 31. ) )-.5 ) ) ) )*( .30+.70*big )*smoothstep( .10, .45, dot( n, H ) );
  m *= mix( .62, on*smoothstep( 0., .22, g1 )*smoothstep( 1., .62, g1 ), smoothstep( 1.5, 4., k2 ) )*( dome ? 1. : mix( 1., .30, smoothstep( .10, .40, v ) ) );      // กล้องไกลจนเส้นเล็กกว่าพิกเซล: ใช้ค่าเฉลี่ย
  c = mix( c, uHi*mix( .45, 1., lit ), m*uManeK.x );
  float uy = clamp( dot( n, up )*.5+.5, 0., 1. ); c *= mix( .82, 1.22, uy*uy );
  reg.a *= dome ? 1. : smoothstep( 3., 11., lw*px );      // ปอยเล็กกับปลายผม: เส้นขอบบางลงจนเหลือแต่ตัวเส้นผมเอง ปลายจึงแหลม
}`;
/** เสื้อผ้า: ด้านในมืดกว่า + เส้นวาดบนผ้า (vU = ระยะจากกลางเส้นกับครึ่งความหนา มม., vP.a 1 = รอยยับ .5 = ตะเข็บ)  หนาไม่ต่ำกว่าหนึ่งพิกเซลเสมอ เส้นจึงไม่ขาดเป็นช่วงตอนกล้องไกล */
const CLOTH = PENK + /* glsl */`uniform vec3 uSeam, uIn; void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){
  if( vP.z > .75 ){ c = mix( c, uSeam*mix( vec3( 1. ), vec3( .22,.15,.17 ), smoothstep( .5, 1., vP.a ) ), penK() ); return; }
  if( !gl_FrontFacing ) c = uIn; }`;
/** น้ำหนักแสงของผิวกับผ้า (ดู FORM ใน toon.js) */
const HAIRY = { form: [.50, .10, .60, .95], deep: [.62, .52, .56] }, SKIN = { form: [.34, .035, .55, .80], deep: [.80, .60, .56] }, WEAR = { pen: .003, body: 1, form: [.50, .03, .75, .74], deep: [.74, .66, .76] };
const C = h => new THREE.Color(h);
/** ตอนคิดเงา: จมูกแบนราบ และผืนหน้าหดเข้าใน 2 ซม. (หน้าไม่บังตัวเอง เงาบนหน้าจึงสะอาดแบบอนิเมะ แต่ผมยังทอดเงาลงบนหน้าได้) */
const NOSELESS = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking });
NOSELESS.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec2 q = ( position.xy-vec2( 0.,1.4705 ) )/vec2( .021,.030 ); transformed.z -= .030*exp( -dot( q,q ) )*step( .02, position.z );
    transformed.xz -= normal.xz*.021*smoothstep( 1.425, 1.452, position.y )*( 1.-smoothstep( 1.55, 1.585, position.y ) )*smoothstep( -.01, .025, position.z ); }`); };

const caster = code => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + code); }; return m; };
/** ตอนคิดเงา: ปอยผมที่ห้อยต่ำกว่าคางไม่ทอดเงาลงเสื้อ (เหลือเงาหัวกลม ๆ ก้อนเดียว ไม่เป็นริ้ว)  ตัวเสื้อหดเข้าใน 1.4 ซม. (รอยพับไม่ทอดเงาหยัก ๆ ใส่แขนเสื้อ แสงเงาบนผ้ามาจากทรงผ้าเอง) ปลายแขนเสื้อไม่หด เงาบนต้นแขนจึงอยู่ครบ */
const TRIMMED = caster('transformed.xz *= smoothstep( 1.395, 1.425, position.y ); transformed.y = max( transformed.y, 1.425 );'), SHRUNK = caster('transformed -= normal*.014*( 1.-smoothstep( .17, .24, abs( position.x ) ) );');

/** ลายผ้าโพกหัว/ผ้าขาวม้า/โสร่ง: 1 ตาราง 2 จุด (uv: รอบหัว, แนวตั้ง) */
const PATTERN = /* glsl */`uniform vec3 uPat; uniform vec4 uPatK;
void userAlb( inout vec3 c, inout float al, inout vec4 g ){
  vec2 q = uPatK.x > 2.5 ? vec2( atan( vO.x, vO.z )*2.4, vO.y*9. ) : vU*uPatK.yz, f = fract( q ), e = max( fwidth( q ), 1e-4 ); float k = 0.;
  if( uPatK.x < 1.5 || uPatK.x > 2.5 ){ vec2 b = smoothstep( vec2( .5 )-e, vec2( .5 ), f )*( 1.-smoothstep( vec2( 1. )-e, vec2( 1. ), f ) ); k = b.x*.5+b.y*.5; }
  else { vec2 o = vec2( mod( floor( q.y ), 2. )*.5, 0. ), d = fract( q+o )-.5; d.x *= uPatK.w; k = 1.-smoothstep( .20, .20+max( e.x, e.y )*1.5, length( d ) ); }
  c = mix( c, uPat, k );
}`;
/** ผ้าขึงตึงข้ามกลางอก: แสงตรงกลางตัวไม่ตกเป็นร่อง (ไม่มีรอยเงากลม ๆ ลอยบนเสื้อ)  [y ล่าง, y บน, ครึ่งกว้าง] ท่าตั้งต้น */
function taut(g, [y0, y1, w]) {
  const lerpN = (a, b, k) => a + (b - a) * k;
  if (g.userData.taut) return; g.userData.taut = 1; const p = g.attributes.position, n = g.attributes.normal, S = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), nz = n.getZ(i); if (nz < .3 || Math.abs(x) > w || y < y0 || y > y1) continue; const k = S((w - Math.abs(x)) / (w * .55)) * S((y - y0) / .03) * S((y1 - y) / .03) * .92, X = n.getX(i) * (1 - k), y0n = n.getY(i), Y = y0n < -.04 ? lerpN(y0n, -.04 + (y0n + .04) * .2, Math.min(1, k * 1.6)) : y0n, l = Math.hypot(X, Y, nz); n.setXYZ(i, X / l, Y / l, nz / l); }
  n.needsUpdate = true;
}
/** ทรงลำตัวสำหรับคิดเงา: ผืนหน้าเสื้อจริงเกือบแบน เงาจึงไม่มีรูปร่าง  ปรับทิศผิว (ไม่ขยับเนื้อผ้า) ให้กลมรอบตัว อกยื่น ใต้อกกับท้องเว้าเข้า แล้วรอยพับเดิมยังอยู่ในสัดส่วน 1-k
 *  v = { k แรง, half ครึ่งกว้างลำตัว (ม.), y: [[สูง, ผิวเงยขึ้น + / ก้มลง -], ...] จากบนลงล่าง, lobe: [ห่างกลางตัว, กว้าง, ย้อยลง] ขอบเงาใต้อกโค้งสองลอน, back: เหมือน y แต่ด้านหลัง } (ท่าตั้งต้น) */
function volume(g, v) {
  if (!v || g.userData.vol) return; g.userData.vol = 1; const p = g.attributes.position, n = g.attributes.normal, S = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const at = (K, y) => {      // เส้นโค้งเรียบผ่านทุกจุด (ขอบเงาจึงไม่เป็นเหลี่ยม)
    const N = K.length - 1; if (y >= K[0][0]) return K[0][1]; if (y <= K[N][0]) return K[N][1]; let i = 1; while (y < K[i][0]) i++; const m = j => j <= 0 || j >= N ? 0 : (K[j + 1][1] - K[j - 1][1]) / (K[j + 1][0] - K[j - 1][0]), h = K[i][0] - K[i - 1][0], t = (y - K[i - 1][0]) / h, u = 1 - t;
    return (1 + 2 * t) * u * u * K[i - 1][1] + t * u * u * h * m(i - 1) + t * t * (3 - 2 * t) * K[i][1] - t * t * u * h * m(i);
  }, top = v.y[0][0], [lx, lw, lh] = v.lobe ?? [0, 1, 0];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), ax = Math.abs(x), nz = n.getZ(i), f = Math.sign(nz) || 1, w = v.k * S((v.half + .025 - ax) / .035) * S((top + .02 - y) / .05) * S((y - .80) / .08) * S((Math.abs(nz) - .08) / .35); if (w <= 0) continue;
    const X = Math.max(-1, Math.min(1, x / v.half)) * .93, Y = f > 0 ? at(v.y, y + lh * Math.exp(-(((ax - lx) / lw) ** 2))) : at(v.back ?? v.y, y), Z = Math.sqrt(Math.max(.06, 1 - X * X - Y * Y)) * f, a = n.getX(i) * (1 - w) + X * w, b = n.getY(i) * (1 - w) + Y * w, c = nz * (1 - w) + Z * w, l = Math.hypot(a, b, c); n.setXYZ(i, a / l, b / l, c / l);
  }
  n.needsUpdate = true;
}
const BACK = [[1.33, .35], [1.24, .22], [1.18, -.06], [1.12, -.26], [1.06, -.16], [1.0, .06], [.94, .26]];
/** ทรงลำตัวของแต่ละแบบ: สาว, หญิงมีอายุ, ชายมีพุง (ใช้กับทั้งเสื้อและผ้ากันเปื้อน) */
const SLIM = { k: .84, half: .135, y: [[1.33, .45], [1.27, .42], [1.21, .30], [1.175, .08], [1.15, -.18], [1.12, -.34], [1.08, -.32], [1.03, -.17], [.98, -.03], [.93, .06]], lobe: [.060, .034, .018], back: BACK };
const OLDER = { k: .72, half: .148, y: [[1.33, .45], [1.27, .42], [1.21, .30], [1.17, .06], [1.14, -.20], [1.10, -.32], [1.05, -.20], [1.0, -.02], [.94, .04], [.87, -.10], [.80, -.02]], lobe: [.062, .036, .016], back: BACK };
const STOUT = { k: .72, half: .158, y: [[1.33, .45], [1.27, .42], [1.22, .24], [1.18, -.02], [1.145, -.20], [1.10, -.12], [1.05, .10], [.99, .08], [.93, -.06], [.87, -.28], [.80, -.16]], lobe: [.066, .040, .010], back: BACK };
export const CAST = {
  girl: { th: 'แม่ครัว', model: 'ink_girl', taut: [1.02, 1.25, .092], vol: SLIM, skin: ['#f9cdac', '#e09a7b'], blush: '#f3a596', nail: ['#f5b8b0', '#d99089'], hair: ['#3a3131', '#282122'], hi: '#8c7d82', mane: [.62, .72, .60, .36], band: ['#cf3b43', '#8f2130'], tee: ['#f8f1ed', '#d6c0cb'], teeIn: '#a88d9c', skirt: ['#dcb9ae', '#ab8488'], sandal: ['#8a5637', '#4f2d20'], fit: { head: 1.13, neck: -.020, sh: -.013 }, face: { ex: 31 } },
  auntie: { th: 'ป้าแผงผัก', model: 'ink_auntie', vol: OLDER, skin: ['#f0bd97', '#c58c70'], blush: '#ef9c8a', nail: ['#e9ab98', '#bf8072'], hair: ['#4b3a36', '#2b2020'], hi: '#8d7670', band: ['#e39a3c', '#b0602c'], bandPat: { c: '#fff2d8', k: [2, 26, 4, 1.5] }, tee: ['#86b6a6', '#5a8685'], teeIn: '#5a8685', apron: ['#f6ead3', '#d0b7ae'], skirt: ['#92566a', '#5f3653'], sandal: ['#8a5637', '#4f2d20'], fit: { head: 1.10, neck: -.014 }, face: { iris: ['#1a0f0e', '#4a2f26', '#a87a5c'], brow: '#4a332c', lip: '#d27a6c', lipK: .5, old: .8, eye: .92, eyeH: .80, browY: -3.4, ny: -23, my: -47, mouthW: 1.1 } },
  uncle: { th: 'ลุงร้านเนื้อ', model: 'ink_uncle', vol: STOUT, skin: ['#dda277', '#ad7457'], blush: '#dd8a72', nail: ['#dba38a', '#ab7462'], hair: ['#2d2524', '#181212'], hi: '#6a5b5a', band: ['#f3eadc', '#c9b4ae'], bandPat: { c: '#c4434c', k: [1, 30, 5, 1] }, tee: ['#5f7f97', '#40586f'], teeIn: '#40586f', apron: ['#8a4a40', '#5a2f35'], skirt: ['#47577c', '#2f3757'], skirtPat: { c: '#9a5a62', k: [3, 1, 1, 1] }, sandal: ['#6a4632', '#3f271d'], fit: { head: 1.06, neck: -.008 }, face: { iris: ['#150d0c', '#2f1e18', '#74513e'], brow: '#1d1515', browW: 2.0, browY: -5.6, browA: .55, lipK: 0, lashK: .78, old: .8, eye: .90, eyeH: .60, ny: -27, noseK: 1.6, my: -54, mouthW: 1.25, mous: .9 } },
  // คนเดินตลาด (โมเดลเดิม สลับสีผม เสื้อ ผ้า)
  walker1: { th: 'พี่สาวเดินตลาด', model: 'ink_auntie', vol: OLDER, skin: ['#f3c6a2', '#c89177'], blush: '#ef9c8a', nail: ['#e9ab98', '#bf8072'], hair: ['#2e2322', '#191212'], hi: '#6f5b5a', band: ['#5f8fb0', '#3f6484'], bandPat: { c: '#f6ecdc', k: [1, 30, 4, 1] }, tee: ['#e7a08f', '#b46f70'], teeIn: '#b46f70', apron: ['#f1e2c6', '#cbb0a4'], skirt: ['#5d7a8c', '#3e5468'], sandal: ['#8a5637', '#4f2d20'], fit: { head: 1.10, neck: -.014 }, face: { iris: ['#1a0f0e', '#4a2f26', '#a87a5c'], brow: '#33231f', eye: .96, eyeH: .90, browY: -1.6, ny: -23, my: -47 } },
  walker2: { th: 'พี่ชายเดินตลาด', model: 'ink_uncle', vol: STOUT, skin: ['#e3ab80', '#b27a5c'], blush: '#dd8a72', nail: ['#dba38a', '#ab7462'], hair: ['#3a2c28', '#201615'], hi: '#7a6660', band: ['#7f9f5c', '#566f42'], bandPat: { c: '#f3eadc', k: [1, 30, 5, 1] }, tee: ['#ecdcbc', '#bfa597'], teeIn: '#bfa597', apron: ['#5f7a63', '#3f5448'], skirt: ['#7a4b45', '#50302f'], skirtPat: { c: '#c79a6a', k: [3, 1, 1, 1] }, sandal: ['#6a4632', '#3f271d'], fit: { head: 1.06, neck: -.008 }, face: { iris: ['#150d0c', '#2f1e18', '#74513e'], brow: '#2a1e1a', browW: 1.9, browY: -6.6, lipK: 0, lashK: .78, eye: .92, eyeH: .66, ny: -27, noseK: 1.5, my: -54, mouthW: 1.15 } },
};

const pat = (p, [b]) => { if (!p) return {}; const c = C(p.c), d = C(b); return { alb: PATTERN, uniforms: { uPat: { value: new THREE.Color(c.r / d.r, c.g / d.g, c.b / d.b) }, uPatK: { value: new THREE.Vector4(...p.k) } } }; };
export function dressFor(spec) {
  const kit = new FaceKit(spec.face), two = ([base, shade], o = {}) => toon({ base, shade, ...o });
  const M = {
    skin: two(spec.skin, { ...SKIN, body: 1, blush: spec.blush, name: 'skin', wrist: .638, elbow: .410, user: `void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){ ${INK} }` }),
    face: two(spec.skin, { ...SKIN, blush: spec.blush, name: 'face', spot: .010, pen: .0009, faceTh: .20, user: PENK + FACE_GLSL, uniforms: { uFace: { value: kit.tex } } }),
    nail: two(spec.nail, { spec: [.30, .955, .012, 0], name: 'nail' }), hair: two(spec.hair, { ...HAIRY, strand: spec.mane ? .62 : 0, user: spec.mane ? MANE : HAIR, uniforms: { uHi: { value: C(spec.hi) }, uHiK: { value: .9 }, uManeK: { value: new THREE.Vector4(...(spec.mane ?? [0, 0, 0, 0])) } }, th: .02, name: 'hair' }), band: two(spec.band, { name: 'band', side: THREE.DoubleSide, ...pat(spec.bandPat, spec.band) }),
    tee: two(spec.tee, { ...WEAR, side: THREE.DoubleSide, pit: [.150, 1.232], user: CLOTH, uniforms: { uSeam: { value: C(spec.tee[1]).multiplyScalar(.62) }, uIn: { value: C(spec.teeIn) } }, name: 'tee' }), skirt: (q => two(spec.skirt, { ...WEAR, side: THREE.DoubleSide, user: CLOTH, name: 'skirt', ...q, uniforms: { uSeam: { value: C('#7d5c60') }, uIn: { value: C(spec.skirt[1]) }, ...q.uniforms } }))(pat(spec.skirtPat, spec.skirt)), sandal: two(spec.sandal, { name: 'sandal' }),
    ...(spec.apron ? { apron: two(spec.apron, { ...WEAR, side: THREE.DoubleSide, user: CLOTH, uniforms: { uSeam: { value: C(spec.apron[1]).multiplyScalar(.55) }, uIn: { value: C(spec.apron[1]) } }, name: 'apron' }) } : {}),
  };
  const pick = n => /^nails/.test(n) ? M.nail : /^limb|^legs/.test(n) ? M.skin : M[n.replace(/_.*/, '')] ?? (n === 'scrunchie' || n === 'headband' ? M.band : M.skin), code = { limb: 5, legs: 5, face: 5, nails: 5, hair: 13, scrunchie: 27, tee: 31, skirt: 44, sandal: 58, apron: 36, headband: 27 };
  return ch => { ch.faceKit = kit; ch.mat = M; ch.fit = spec.fit; for (const n in ch.m) for (const o of ch.m[n]) { o.material = n === 'scrunchie' ? M.band : pick(n); if (n === 'face') o.customDepthMaterial = NOSELESS; if (n === 'hair' && !spec.mane) o.customDepthMaterial = TRIMMED; if (n === 'tee') { o.customDepthMaterial = SHRUNK; if (spec.taut) taut(o.geometry, spec.taut); volume(o.geometry, spec.vol); } if (n === 'apron') volume(o.geometry, spec.vol); tag(o, regionCode(code[n.replace(/_.*/, '')] ?? 71)); } };
}
