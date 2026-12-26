// วัสดุแบบภาพวาดอนิเมะ: สีแบนสองโทน เงาขอบคม + ส่งข้อมูลให้ตัววาดเส้นหมึก (ink.js)
import * as THREE from 'three';
import { RND } from '../engine/core.js';

const { Color, Vector2, Vector3, Vector4, Matrix4 } = THREE;

/** ค่ากลางที่ทุกวัสดุใช้ร่วมกัน (ตัววาดตั้งให้ทุกเฟรม) */
export const inkU = {
  uSun: { value: new Vector3(0, 1, 0) },                 // ทิศแสงหลัก (พิกัดกล้อง)
  uShadow: { value: null }, uShadowM: { value: new Matrix4() }, uShadowK: { value: new Vector4(1 / 2048, 1.2, .0015, .004) },   // ขนาดพิกเซลเงา, รัศมี, bias, normalBias
  uKey: { value: new Color(1, 1, 1) },                   // สีแสงบนตัวละคร/ของ
  uDark: { value: new Color(1, 1, 1) },                  // สีเงาคูณเพิ่มตามบรรยากาศ
  uSunC: { value: new Color(1, .92, .78) }, uAmbC: { value: new Color(1, 1, 1) },     // แดด/แสงอบ ของฉาก
  uLmMix: { value: 0 },
  uGobo: { value: new Vector4(0, 1, 0, 0) },             // เงาใบไม้บนฉาก: แรง, ขนาด, เลื่อน x,z
  uSunW: { value: new Vector3(0, 1, 0) },                // ทิศแสงหลัก (โลก)
  uBody: { value: new Vector4(.62, .72, .20, 1) },       // ไฟปั้นทรงเสื้อผ้า เทียบกับกล้อง: ข้าง (+ = มาจากขวาจอ), บน, หน้า, แรง (0 = ใช้แสงหลักอย่างเดียว)
  uWinD: { value: new Vector3(0, 1, 0) },                // ทิศที่แดดลอดหน้าต่างเข้ามา (ตั้งให้สวยได้ ไม่ต้องตรงกับไฟหลัก)
  uWinN: { value: 0 }, uWin: { value: [new Vector4(), new Vector4(), new Vector4()] }, uWinK: { value: [new Vector4(), new Vector4(), new Vector4()] },   // ช่องหน้าต่างที่แดดส่องเข้า: (u0,u1,v0,v1), (แกน 0=x 1=z, ตำแหน่ง, กว้างกรอบกลาง, นุ่ม)
  uShAmb: { value: .60 },                                // เงาของตกบนฉาก (คูณแสงอบ)
  uTime: { value: 0 },
  uPix: { value: .001 },                                 // ขนาดหนึ่งพิกเซลของภาพที่ระยะ 1 เมตร (ผมเส้นเล็กไม่บางกว่าหนึ่งพิกเซล จึงไม่ขาดเป็นจุด)
};

const VERT = RND + /* glsl */`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
in vec4 _region; in vec4 _paint;
#ifdef UV1
in vec2 uv1; out vec2 vU1;
#endif
#ifdef VL
in vec4 _light; out vec3 vL;
#endif
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
out vec3 vC;
#endif
#ifdef STRAND
in vec3 _tang; out vec3 vTg; uniform float uPix;
#endif
out vec3 vO;
out vec3 vN, vW, vV; out vec2 vU; out vec4 vP, vR; out vec4 vS;
uniform mat4 uShadowM; uniform vec4 uShadowK; uniform mat3 uUvT; uniform float uLift;
void main(){
  vU = ( uUvT*vec3( uv, 1. ) ).xy; vP = _paint; vR = _region;
#ifdef UV1
  vU1 = uv1;
#endif
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  vC = vec3( 1. );
  #ifdef USE_COLOR
  vC *= color.rgb;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor.rgb;
  #endif
#endif
#ifdef VL
  vL = _light.rgb;
#endif
#ifdef USE_INSTANCING
  vR.xy = fract( vR.xy+vec2( rnd1( float( gl_InstanceID ) ), rnd2( vec2( gl_InstanceID,7 ) ) ) );
#endif
  vO = position;
  #include <beginnormal_vertex>
  #include <morphinstance_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 wp = vec4( transformed, 1. );
#ifdef USE_INSTANCING
  wp = instanceMatrix*wp;
#endif
  wp = modelMatrix*wp; vN = normalize( transformedNormal ); vec3 nW = normalize( ( vec4( vN, 0. )*viewMatrix ).xyz );
  vW = wp.xyz; wp.xyz += nW*uLift; vec4 mv = viewMatrix*wp;
#ifdef PEN
  if( _paint.z > .75 ) mv.xyz *= 1.-PEN/max( length( mv.xyz ), .05 );      // เส้นวาดบนผิว: เลื่อนเข้าหากล้องนิดเดียว ไม่จมหายเป็นช่วง ๆ ใต้ผิวที่โค้ง
#endif
#ifdef STRAND
  vTg = normalMatrix*_tang; { float w = STRAND*uPix*max( -mv.z, .05 )-_region.z*.032*length( modelMatrix[1].xyz ); if( w > 0. ) mv.xy += vN.xy/max( length( vN.xy ), .35 )*w; }      // _region.z = ครึ่งความกว้างของปอยตรงนี้ / 32 มม.
#endif
  vV = mv.xyz; gl_Position = projectionMatrix*mv;
#ifdef STRAND
  vS = uShadowM*vec4( vW+nW*.032, 1. );      // ปอยที่ลงมาจากใต้โดมผม ไม่โดนเงาขอบโดมพาดเป็นเส้น
#else
  vS = uShadowM*vec4( vW+nW*uShadowK.w, 1. );
#endif
}`;

const FRAG = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
#ifdef STRAND
in vec3 vTg; uniform float uPix;
#endif
${RND}layout( location = 0 ) out vec4 oC; layout( location = 1 ) out vec4 oR; layout( location = 2 ) out vec4 oN;
in vec3 vO;
#ifdef CLIP
uniform vec4 uClip;
#endif
in vec3 vN, vW, vV; in vec2 vU; in vec4 vP, vR, vS;
float gSheen = 1., gGloss = 0., gWarm = 0.;
uniform vec3 uBase, uShade, uDeep, uRid, uSun, uKey, uDark, uSunC, uAmbC, uBlush, uSpecC, uEmit; uniform float uTh, uSoft, uLineW, uCls, uAoK, uOp, uTime; uniform vec4 uSpec, uShadowK, uGobo, uForm, uBody; uniform float uBodyK; uniform float uSpecN; uniform vec3 uSpecA;
uniform sampler2DShadow uShadow;
#ifdef SPOT
uniform mat4 uShadowM;
#endif
#ifdef MAP
uniform sampler2D uMap;
#endif
#ifdef MATCAP
uniform sampler2D uMat; uniform vec3 uMatK;
#endif
#ifdef UV1
in vec2 vU1;
#endif
#ifdef LM
uniform sampler2D uLm, uLm2; uniform float uLmMix;
#endif
#ifdef USE_COLOR
in vec3 vC;
#endif
#ifdef VL
in vec3 vL;
#endif
#if defined( LM ) || defined( VL )
uniform vec3 uWinD; uniform int uWinN; uniform vec4 uWin[3], uWinK[3]; uniform float uShAmb, uLmI;
#endif
#define h2 rnd2
#define h3 rnd3
float n2( vec2 p ){ vec2 i = floor( p ), f = p-i; f = f*f*( 3.-2.*f ); return mix( mix( h2( i ), h2( i+vec2( 1,0 ) ), f.x ), mix( h2( i+vec2( 0,1 ) ), h2( i+vec2( 1,1 ) ), f.x ), f.y ); }
float n3( vec3 p ){ vec3 i = floor( p ), f = p-i; f = f*f*( 3.-2.*f ); return mix( mix( mix( h3( i ), h3( i+vec3( 1,0,0 ) ), f.x ), mix( h3( i+vec3( 0,1,0 ) ), h3( i+vec3( 1,1,0 ) ), f.x ), f.y ), mix( mix( h3( i+vec3( 0,0,1 ) ), h3( i+vec3( 1,0,1 ) ), f.x ), mix( h3( i+vec3( 0,1,1 ) ), h3( i+vec3( 1,1,1 ) ), f.x ), f.y ), f.z ); }
float shadowAt( float bk ){
  vec3 c = vS.xyz/vS.w; if( any( lessThan( c.xy, vec2( .002 ) ) ) || any( greaterThan( c.xy, vec2( .998 ) ) ) || c.z > 1. ) return 1.;
  c.z -= uShadowK.z*bk; vec2 r = vec2( uShadowK.x*uShadowK.y );
  float s = texture( uShadow, vec3( c.xy+r*vec2( -.7,-.25 ), c.z ) )+texture( uShadow, vec3( c.xy+r*vec2( .25,-.7 ), c.z ) )+texture( uShadow, vec3( c.xy+r*vec2( .7,.25 ), c.z ) )+texture( uShadow, vec3( c.xy+r*vec2( -.25,.7 ), c.z ) );
  #ifdef SPOT
  if( s > .9 && vO.y > 1.425 ){      // (เฉพาะบนหน้า ไม่รวมคอ) จุดแสงเล็ก ๆ ที่ลอดช่องผม: รอบข้างมืดเกือบหมด = ลบทิ้ง (ไม่งั้นดูเหมือนหยดน้ำตาบนแก้ม)
    float q = SPOT*length( vec3( uShadowM[0][0], uShadowM[1][0], uShadowM[2][0] ) );
    for( int j=0;j<2;j++ ){ float k = 0.; for( int i=0;i<8;i++ ){ float a = .39+.7854*float( i ); k += texture( uShadow, vec3( c.xy+q*vec2( cos( a ), sin( a ) ), c.z ) ); } s *= smoothstep( 2.4, 3.5, k ); q *= .55; }
  }
  #endif
  vec2 e = smoothstep( vec2( .002 ), vec2( .03 ), c.xy )*smoothstep( vec2( .002 ), vec2( .03 ), 1.-c.xy ); return mix( 1., smoothstep( SHADOW_LO, SHADOW_HI, s*.25 ), e.x*e.y );
}
#if defined( LM ) || defined( VL )
float leaf( vec2 q ){ q = q*uGobo.y+uGobo.zw; float f = n2( q*3.1 )*.55+n2( q*7.3+4. )*.30+n2( q*15.+9. )*.15; return mix( 1., smoothstep( .475,.525, f ), uGobo.x ); }
// แดดตกถึงจุดนี้ไหม: ลากเส้นไปหาดวงอาทิตย์ ผ่านช่องหน้าต่างหรือเปล่า
float sunIn( vec3 p ){
  if( uWinN == 0 ){ vec3 q = p-uWinD*( p.y/uWinD.y ); return leaf( q.xz ); }
  float g = 0.; for( int i=0;i<3;i++ ){ if( i >= uWinN ) break; vec4 r = uWin[i], k = uWinK[i]; float t = k.x < .5 ? ( k.y-p.x )/uWinD.x : k.x < 1.5 ? ( k.y-p.z )/uWinD.z : ( k.y-p.y )/uWinD.y; if( t < 0. ){ if( k.x > 1.5 ) g = max( g, leaf( p.xz-uWinD.xz*( p.y/uWinD.y ) ) ); continue; }
    vec3 q = p+uWinD*t; vec2 w = k.x > 1.5 ? q.xz : vec2( k.x < .5 ? q.z : q.x, q.y ), c = vec2( r.x+r.y, r.z+r.w )*.5; float e = k.w;
    float a = smoothstep( -e, e, w.x-r.x )*smoothstep( -e, e, r.y-w.x )*smoothstep( -e, e, w.y-r.z )*smoothstep( -e, e, r.w-w.y );
    if( k.z > 0. ) a *= smoothstep( -e, e, abs( w.x-c.x )-k.z )*smoothstep( -e, e, abs( w.y-c.y )-k.z ); g = max( g, a*leaf( w ) ); }
  return g; }
#endif
#include_user
void main(){
  if( isnan( gl_FragCoord.z ) || gl_FragCoord.z <= 0. ) discard;      // สามเหลี่ยมบางเท่าเส้นผม ตัววาดคิดความลึกไม่ออก จุดนั้นจะแลบทะลุของที่บังอยู่
#ifdef CLIP
  if( dot( uClip.xyz, CLIP_P ) > uClip.w ) discard;
#endif
  vec3 n = normalize( vN ); if( !gl_FrontFacing ) n = -n;
#ifdef WRIST
  float wk = smoothstep( .012, .048, abs( abs( vO.x )-WRIST ) );      // รอบข้อมือ: ผิวยับตอนงอมาก ไม่ให้เกิดเส้นหมึกในเนื้อ (เส้นขอบนอกยังอยู่) และไล่เงาให้นุ่ม
  float nk = wk*smoothstep( .055, .090, abs( abs( vO.x )-ELBOW ) );       // ข้อศอกก็ไม่ให้มีเส้นยับ แต่เงายังคม
  float sb = 1.+( 1.-nk )*8.;
#else
  const float wk = 1., sb = 1.;
  #ifdef PIT
  float nk = smoothstep( .105, .145, length( ( vec2( abs( vO.x ), vO.y )-PIT )*vec2( 1.,.72 ) ) );      // รักแร้เสื้อ: ผ้าย่นตอนขยับแขน ไม่ให้เกิดขีดหมึกขาด ๆ (รอยพับที่ตั้งใจวาดยังอยู่)
  #else
  #ifdef RIM
  float nk = smoothstep( RIM.x, RIM.y, min( min( vU.x, 1.-vU.x ), min( vU.y, 1.-vU.y ) ) );      // ขอบแผ่นบาง ๆ: เหลือเส้นขอบนอกเส้นเดียว ไม่มีเส้นซ้อนชิดกัน
  #else
  #ifdef STRAND
  const float nk = .10;      // ผม: ไม่มีเส้นหมึกจากรอยนูนของปอย (เส้นผมวาดในสีเอง) เหลือเส้นขอบกับช่องที่ซ้อนห่างกันจริง
  #else
  #ifdef PLAIN
  const float nk = 0.;      // ไม่มีเส้นรอยพับในเนื้อชิ้น มีแต่เส้นขอบนอก (ขอบจานบาง ๆ: เส้นไม่ขาดเป็นหยัก)
  #else
  const float nk = 1.;
  #endif
  #endif
  #endif
  #endif
#endif
  vec3 tex = vec3( 1. ); float al = uOp;
#ifdef MAP
  { vec4 t = texture( uMap, vU ); tex = t.rgb; al *= t.a; }
  #ifdef CUT
  if( al < .5 ) discard; al = 1.;
  #endif
#endif
#ifdef USE_COLOR
  tex *= vC;
#endif
#ifdef USER_ALB
  vec4 gA = vec4( 1., 0., 0., 0. ); userAlb( tex, al, gA );
#else
  const vec4 gA = vec4( 1., 0., 0., 0. );
#endif
  vec3 V = normalize( -vV ); float nl = dot( n, uSun ), sh = shadowAt( sb );
  #ifdef BODY
  if( uBody.w > 0. ){ vec3 up = mat3( viewMatrix )[1]; nl = dot( n, normalize( mix( uSun, normalize( vec3( uBody.x, 0., 0. )+up*uBody.y+vec3( 0., -up.z, up.y )*uBody.z ), uBody.w*uBodyK ) ) ); }      // เสื้อผ้า: แสงเฉียดผิวจากข้างบนเยื้องข้าง ใต้อก ท้อง และข้างตัวจึงตกเป็นเงาก้อนใหญ่ เห็นรูปร่าง
  #endif
  vec3 c; vec4 reg = vec4( uRid, min( uLineW*vR.a, .98 ) );
  #ifdef PIT
  reg.a = vR.a < .93 ? 1. : .98;      // 1 = เขตที่มีแต่เส้นขอบชิ้น ไม่มีเส้นยับ (ใต้แขน รอยพับที่วาดไว้): ขอบเสื้อเต็มเส้นตลอด ไม่ขาดเป็นช่วง
  #endif
  vec2 sub = vR.xy;
#if defined( LM ) || defined( VL )
  #ifdef VL
  vec3 L = vL*vL*4.;
  #else
  vec3 L = texture( uLm, vU1 ).rgb;
  #ifdef LM2
  L = mix( L, texture( uLm2, vU1 ).rgb, uLmMix );
  #endif
  #endif
  float g = sunIn( vW );
  c = uBase*tex*( L*uLmI*uAmbC*mix( uShAmb, 1., sh )+uSunC*max( nl, 0. )*sh*g );
  #ifdef USER_LM
  userLm( c, reg, sub, n, sh );
  #endif
#else
  float sf = mix( .16, uSoft, wk ), lv = nl+( vP.g-1. )*uAoK;
  #ifdef BODY
  sf = mix( .16, clamp( fwidth( lv )*1.4, .008, uSoft ), wk );      // ขอบเงาคมเหมือนตัดด้วยพู่กัน แต่รอยยับตื้น ๆ ค่อย ๆ ขึ้น ไม่โผล่เป็นจุด
  #ifdef WRIST
  sf = mix( .20, sf, smoothstep( .015, .075, abs( abs( vO.x )-ELBOW ) ) );      // ข้อศอก: ผิวยับตอนงอ ให้เงานุ่มเหมือนข้อมือ ไม่แตกเป็นขีด
  #endif
  #endif
  #ifdef FACE_TH
  lv += FACE_TH*( 1.-vP.a )*step( vP.z, .75 );      // หน้า: ขอบเงาเลื่อนไปที่แก้มด้านไกล ไม่พาดกลางหน้า
  #endif
  float lit = smoothstep( uTh-sf, uTh+sf, lv ); lit = min( lit, sh );
  vec3 a = uBase*tex, b = uShade*tex;
  // น้ำหนักแสงให้เห็นความกลม: ด้านสว่างไล่เข้าหาสีเงาตรงขอบเงาและตรงที่ผิวเลี้ยวหนีกล้อง ด้านเงาลึกลงเมื่อหันหนีแสงและในซอก (ขอบเงายังคมแบบวาด)
  { float fr = 1.-max( dot( n, V ), 0. ), g1 = smoothstep( uTh, uTh+uForm.w, lv-.26*fr*fr ), nf = dot( n, normalize( vec3( -uSun.x*.45, .50, .78 ) ) );      // nf = แสงสะท้อนอ่อน ๆ ในเงา: เห็นรอยพับและความโค้งแม้หันหลังให้ไฟ
    float g2 = clamp( 1.-smoothstep( -.15, .90, nf )+( 1.-vP.g )*.8, 0., 1. ); a = mix( mix( a, b, uForm.x ), a*( 1.+uForm.y ), g1 ); b *= mix( vec3( 1.+.10*uForm.z ), uDeep, g2*uForm.z ); }
  #ifdef BLUSH
  a = mix( a, a*uBlush, vP.r ); b = mix( b, b*uBlush, vP.r*.6 );
  #endif
  #ifdef MATCAP
  { vec3 r = reflect( -V, n ); vec2 m = n.xy*.485+.5; vec3 k = texture( uMat, vec2( m.x, 1.-m.y ) ).rgb; a = mix( a, a*k*uMatK.x+k*uMatK.y, uMatK.z ); b = mix( b, a*uShade/max( uBase, vec3( .02 ) ), uMatK.z ); }
  #endif
  c = mix( b*uDark, a*uKey, lit );
  #ifdef SPEC
  { vec3 h = normalize( uSun+V ); float s = max( dot( n, h ), 0. )+gGloss, k = mix( .14, 1., lit )*gA.x;
    if( uSpec.w > .01 ){ vec3 q = vO*uSpec.w*uSpecA; float a = n3( q )*.6+n3( q*2.3+7. )*.4-.5, b = n3( q*1.7+31. )*.62+n3( q*4.1+3. )*.38-.5;      // แสงวาวแบบวาด: แผ่นจาง + ประกายขาวเป็นหย่อม
      float sh1 = smoothstep( uSpec.y-.085, uSpec.y-.065, s+a*uSpecN*.9 ), gl = smoothstep( uSpec.y-uSpec.z, uSpec.y+uSpec.z, s+b*uSpecN*1.5-.012 );
      c = mix( c, min( c*1.22+uSpecC*.10, vec3( 1. ) ), sh1*k*uSpec.x*.75*gSheen*( 1.-gWarm ) );
      if( gWarm > .01 ){ float f = n3( vO*vec3( 30.,330.,330. )+11. )*.62+n3( vO*vec3( 95.,150.,150. )+5. )*.38, w = smoothstep( .80, 1., s );      // เนื้อจี่: อุ่นสว่างขึ้นนุ่ม ๆ ตรงแนวแสง + เส้นมันวาวบาง ๆ ตามแนวเนื้อ
        c = mix( c, min( c*1.34+vec3( .075,.042,.016 ), vec3( 1. ) ), w*k*gWarm*.75 ); c = mix( c, vec3( 1.,.915,.76 ), smoothstep( .640,.675, f-( 1.-smoothstep( .90, .985, s ) )*.30 )*k*gWarm*.88 ); }
      c = mix( c, uSpecC, gl*k*uSpec.x*( 1.-gWarm ) ); }
    else c = mix( c, uSpecC, smoothstep( uSpec.y-uSpec.z, uSpec.y+uSpec.z, s )*uSpec.x*k ); }
  #endif
  #ifdef USER
  userCel( c, reg, sub, n, lit, sh, V );
  #endif
#endif
#ifdef STRAND
  reg.a = max( reg.a, .82*smoothstep( .50, .22, dot( n, V ) )*max( smoothstep( .08, .20, vR.z ), 1.-smoothstep( .10, .30, vR.a ) ) );      // ขอบรูปทรงของหัว: เส้นหนาเท่ากันตลอด ถึงตรงนั้นเป็นโคนปอยที่ปกติไม่มีเส้น
#endif
  c += uEmit*tex;
  oC = vec4( pow( clamp( c, 0., 1. ), vec3( 1./2.2 ) ), uCls ); oR = reg; oN = vec4( n.xy*.5*nk+.5, sub );
#ifdef GLASS
  oC.a = al; oR.a = GLASS_LINE*reg.a; oN = vec4( n.xy*.5*nk+.5, sub );
#endif
}`;

let rid = 1;
/** รหัสสีประจำชิ้น: ต่างชิ้นต่างรหัส ตัววาดเส้นจะลากเส้นตรงรอยต่อ */
export function regionCode(n) { n = n % 1000; return new Vector3((n % 10 + .5) / 10, (Math.floor(n / 10) % 10 + .5) / 10, (Math.floor(n / 100) % 10 + .5) / 10); }
export const newRegion = () => regionCode((rid = (rid + 37) % 1000));

const col = c => c instanceof Color ? c.clone() : Array.isArray(c) ? new Color(c[0], c[1], c[2]) : new Color(c);

/** น้ำหนักแสงของทุกวัสดุที่ไม่ได้ตั้งเอง: [ไล่เข้าหาเงา, สว่างขึ้นด้านรับแสง, เงาลึกลง, ช่วงไล่] */
export const FORM = [.22, .03, .45, .85];
/** สร้างวัสดุ  o: { form: น้ำหนักแสง (ดู FORM), deep: สีคูณในเงาลึก [r,g,b], base, shade | shadeK, map, th, soft, line, bg, spec:[แรง,ขอบ,นุ่ม,ความถี่ลายวาว (1/ม.)], specC, blush, matcap, matK, lm, uv1, emit, cut, glass, side, user(โค้ด GLSL), uniforms, lift, wrist, elbow(ระยะ |x| ของข้อมือกับข้อศอกในท่าตั้งต้น), pit([|x|, y] ของรักแร้เสื้อ), pen(เมตร: เส้นวาดบนผิวลอยเข้าหากล้องเท่านี้), faceTh(เลื่อนขอบเงาบนหน้า), spot(รัศมีเมตร: ลบจุดแสงที่เล็กกว่านี้), strand(ผมยาวเป็นเส้น: ครึ่งความกว้างต่ำสุดของปอยเป็นพิกเซล ต้องมี _tang) } */
export function toon(o = {}) {
  const base = col(o.base ?? '#ffffff'), k = o.shadeK ?? [.60, .50, .52], shade = o.shade ? col(o.shade) : new Color(base.r * k[0], base.g * k[1], base.b * k[2]);
  const d = { SHADOW_LO: (o.shLo ?? .32).toFixed(3), SHADOW_HI: (o.shHi ?? .68).toFixed(3) };
  if (o.map) d.MAP = ''; if (o.cut) d.CUT = ''; if (o.spec) d.SPEC = ''; if (o.blush) d.BLUSH = ''; if (o.matcap) d.MATCAP = ''; if (o.lm) { d.LM = ''; d.UV1 = ''; } if (o.vl) d.VL = ''; if (o.lm2) d.LM2 = ''; if (o.uv1) d.UV1 = '';
  if (o.glass !== undefined) { d.GLASS = ''; d.GLASS_LINE = (o.glassLine ?? 1).toFixed(2); }
  if (o.wrist) { d.WRIST = o.wrist.toFixed(4); d.ELBOW = (o.elbow ?? 0).toFixed(4); } if (o.spot) d.SPOT = o.spot.toFixed(4); if (o.pit) d.PIT = `vec2( ${o.pit.map(v => v.toFixed(4))} )`; if (o.pen) d.PEN = o.pen.toFixed(5); if (o.faceTh) d.FACE_TH = o.faceTh.toFixed(3); if (o.body) d.BODY = ''; if (o.plain) d.PLAIN = ''; if (o.strand) d.STRAND = o.strand.toFixed(3); if (o.rim) d.RIM = `vec2( ${o.rim.map(v => v.toFixed(4))} )`; if (o.alb) d.USER_ALB = ''; if (o.clip) { d.CLIP = ''; d.CLIP_P = o.clip === 2 ? 'abs( vO )' : 'vO'; }
  if (o.user) d[o.lm || o.vl ? 'USER_LM' : 'USER'] = '';
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG.replace('#include_user', (o.alb ?? '') + '\n' + (o.user ?? '')), defines: d, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vcol,
    uniforms: {
      ...inkU, uBase: { value: base }, uShade: { value: shade }, uDeep: { value: new Color(...(o.deep ?? [.74, .60, .62])) }, uForm: { value: new Vector4(...(o.form ?? FORM)) }, uRid: { value: new Vector3() }, uTh: { value: o.th ?? .06 }, uSoft: { value: o.soft ?? .022 }, uLineW: { value: o.line ?? 1 }, uCls: { value: o.bg ? 0 : 1 }, uAoK: { value: o.aoK ?? .9 }, uOp: { value: o.glass ?? 1 },
      uBlush: { value: col(o.blush ?? '#ffffff') }, uSpec: { value: new Vector4(...(o.spec ?? [0, 1, .01, 0])) }, uSpecC: { value: col(o.specC ?? '#ffffff') }, uSpecN: { value: o.specN ?? .10 }, uSpecA: { value: new Vector3(...(o.specA ?? [1, 1, 1])) }, uEmit: { value: col(o.emit ?? '#000000') }, uLift: { value: o.lift ?? 0 },
      uMap: { value: o.map ?? null }, uBodyK: { value: o.body ?? 0 }, uUvT: { value: o.map?.matrix ?? new THREE.Matrix3() }, uMat: { value: o.matcap ?? null }, uMatK: { value: new Vector3(...(o.matK ?? [1, 0, 1])) }, uLm: { value: null }, uLm2: { value: null }, uLmI: { value: 1 }, ...(o.uniforms ?? {}),
    },
  });
  if (o.glass !== undefined) Object.assign(m, { transparent: true, depthWrite: o.glassDepth ?? false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  if (o.offset) { m.polygonOffset = true; m.polygonOffsetFactor = o.offset; m.polygonOffsetUnits = o.offset; }
  m.defaultAttributeValues = { ...m.defaultAttributeValues, _region: [0, 0, 0, 1], _paint: [0, 1, 0, 1], uv: [0, 0], uv1: [0, 0], color: [1, 1, 1], _light: [.5, .5, .5, 1], _tang: [0, -1, 0] };
  m.name = o.name ?? 'toon'; m.userData.toon = o; return m;
}

/** ผูกรหัสชิ้นให้เมช (วัสดุใช้ร่วมกันได้)  leaf = ขนาดใบ (เมตร) ของพืชใบฝอย: ยิ่งไกลเส้นยิ่งบาง ไม่รวมกันเป็นก้อนดำ */
export function tag(mesh, code, leaf = 0) {
  const r = mesh.userData.rid = code ?? newRegion(); let keep = 1;
  mesh.onBeforeRender = (_, __, cam, ____, m) => {
    const u = m.uniforms; if (!u?.uRid) return; u.uRid.value = r; m.uniformsNeedUpdate = true;
    if (leaf) { keep = u.uLineW.value; u.uLineW.value = keep * leafLine(mesh, cam, leaf); }
  };
  if (leaf) mesh.onAfterRender = (_, __, ___, ____, m) => { if (m.uniforms?.uLineW) m.uniforms.uLineW.value = keep; };
  return mesh;
}
const _c = new Vector3();
/** น้ำหนักเส้นตามขนาดใบบนจอ (หน่วย = ความหนาเส้น) */
export function leafLine(mesh, cam, leaf) {
  const z = -_c.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(cam.matrixWorldInverse).z, n = leaf * mesh.matrixWorld.getMaxScaleOnAxis() * cam.projectionMatrix.elements[5] / 2 / Math.max(z, .05) / .0023, k = Math.min(1, Math.max(0, (n - LEAF[0]) / (LEAF[1] - LEAF[0])));
  return LEAF[2] + (1 - LEAF[2]) * k * k * (3 - 2 * k);
}
export const LEAF = [1.8, 5.5, .22];
