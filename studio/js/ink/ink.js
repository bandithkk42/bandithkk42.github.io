// ตัววาดภาพแบบอนิเมะ: เก็บข้อมูลต่อพิกเซล (รหัสชิ้น/ระยะ/ผิวหน้า) -> หาเส้นขอบ -> ลงเส้นหมึก + พื้นหลังแบบพู่กัน + แสงฟุ้ง
// ผลลัพธ์ขึ้นกับเวลาอย่างเดียวเหมือนระบบเดิม จึงถ่ายคลิปทีละเฟรมได้
import * as THREE from 'three';
import { inkU } from './toon.js';

const VS = 'precision highp float; out vec2 vUv; void main(){ vec2 p = vec2( (gl_VertexID<<1)&2, gl_VertexID&2 ); vUv = p; gl_Position = vec4( p*2.0-1.0, 0.0, 1.0 ); }';
const HEAD = 'precision highp float; precision highp int; in vec2 vUv; out vec4 o;';
const U = v => ({ value: v }), V2 = () => U(new THREE.Vector2());
const pass = (fs, uniforms) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: HEAD + fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

/** ช่องข้อมูลที่โมเดลไม่มี (_paint, _region, uv …) ใช้ค่าคงที่ซึ่งเป็นสถานะกลางของ WebGL: ของชิ้นอื่นทับได้ แล้วแป้ง/ซอส/คราบจะมืดผิด
 *  จึงตั้งใหม่ก่อนวาดทุกชิ้น ภาพจะไม่ขึ้นกับว่าก่อนหน้านี้เคยวาดอะไร */
function steadyInputs(gl) {
  if (gl.userSteady) return; gl.userSteady = true; const draw = gl.renderBufferDirect, ctx = gl.getContext();
  gl.renderBufferDirect = function (cam, scene, geo, mat, obj, grp) {
    const D = mat.isShaderMaterial && mat.defaultAttributeValues, P = D && gl.properties.get(mat).currentProgram;
    if (P) { const A = P.getAttributes(); for (const n in A) { const v = D[n]; if (v && !geo.attributes[n] && A[n].location >= 0) ctx[v.length === 4 ? 'vertexAttrib4fv' : v.length === 3 ? 'vertexAttrib3fv' : 'vertexAttrib2fv'](A[n].location, v); } }
    return draw.call(this, cam, scene, geo, mat, obj, grp);
  };
}

export class InkPass {
  constructor(R, { ss = 1.5 } = {}) {
    steadyInputs(R.gl); this.R = R; this.gl = R.gl; this.ss = ss; this.w = 0; this.h = 0;
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); this.tri = new THREE.Mesh(g, null); this.tri.frustumCulled = false; this.scene.add(this.tri);
    this.fxScene = null;
    // 1) หาเส้นขอบระหว่างพิกเซลติดกัน
    this.mEdge = pass(`uniform highp sampler2D tD; uniform sampler2D tR, tN, tC; uniform vec2 uNF, uSil; uniform vec4 uK; ivec2 S; float cA;
      float lz( float d ){ return ( uNF.x*uNF.y )/( uNF.y-( uNF.y-uNF.x )*d ); }
      float Z( ivec2 p ){ return lz( texelFetch( tD, clamp( p, ivec2( 0 ), S ), 0 ).r ); }
      vec4 T( sampler2D t, ivec2 p ){ return texelFetch( t, clamp( p, ivec2( 0 ), S ), 0 ); }
      vec3 E( ivec2 p, ivec2 d, vec4 r0, vec4 n0, float z0 ){      // x = เส้น, y = เส้นแน่นอน (ขอบชิ้น ลายที่วาดไว้), z = จุดที่น่าจะเป็นเส้น (ใช้ต่อเส้นที่ขาด)
        ivec2 q = p+d; vec4 r1 = T( tR, q ), n1 = T( tN, q ); float z1 = Z( q ); float w = z0 < z1 ? r0.a : r1.a;
        vec3 dr = abs( r0.rgb-r1.rgb ); vec2 ds = abs( n0.zw-n1.zw ); float e = step( .04, max( dr.x, max( dr.y, dr.z ) ) ); e = max( e, smoothstep( .10, .22, max( ds.x, ds.y ) ) ); float s = e;
        float dz = abs( z1-z0 ), sl = min( abs( z0-Z( p-d ) ), abs( Z( q+d )-z1 ) ); float fl = step( length( n0.xy-.5 )+length( n1.xy-.5 ), .02 );      // เขตที่วัสดุสั่งไม่ให้มีเส้นยับ (ข้อมือ ข้อศอก): ต้องลึกต่างกันมากจริง ๆ ถึงจะขีด
        float own = 1.-step( .99, r0.a )*step( .99, r1.a );      // น้ำหนัก 1 เต็ม = เขตที่มีแต่เส้นขอบชิ้น ไม่มีเส้นจากรอยพับ
        float gap = max( own*( dz-1.6*sl )/( uK.x*min( z0, z1 )*( 1.+4.*fl ) ), ( 1.-own )*( dz-1.6*sl )/.014 ), fold = own*length( n0.xy-n1.xy );      // เขตน้ำหนัก 1: ขีดเฉพาะตอนซ้อนกันห่างจริง (แขนเสื้อหน้าลำตัว)
        e = max( e, max( smoothstep( 1., 2.2, gap ), uK.z*smoothstep( uK.y, uK.y*1.9, fold ) ) );
        float cB = T( tC, q ).a, far = max( step( .5, abs( cA-cB ) ), smoothstep( .35, 1.3, ( dz-1.6*sl )/uSil.x ) );      // ขอบนอกของรูปทรง (ข้างหลังห่างออกไป) เส้นหนากว่ารอยต่อ/รอยพับข้างใน
        return vec3( e, s, max( s, max( smoothstep( .25, 1., gap ), smoothstep( uK.y*.55, uK.y, fold ) ) ) )*w*mix( 1., mix( uSil.y, 1., far ), max( cA, cB ) ); }
      // ร่องลึก (ผิวสองข้างหันเข้าหากัน) เช่น ซอกนิ้ว รอยพับ  นับเฉพาะในชิ้นเดียวกัน (ต่างชิ้นมีเส้นขอบอยู่แล้ว)
      bool same( ivec2 p, vec3 r ){ vec3 k = abs( T( tR, p ).rgb-r ); return max( k.x, max( k.y, k.z ) ) < .04; }
      float val( ivec2 p, ivec2 d ){ return dot( T( tN, p-d*2 ).xy-T( tN, p+d*2 ).xy, vec2( d ) )*2.; }
      void main(){ S = textureSize( tD, 0 )-1; ivec2 p = ivec2( gl_FragCoord.xy ); vec4 r0 = T( tR, p ), n0 = T( tN, p ); float z0 = Z( p ); cA = T( tC, p ).a;
        vec3 e = max( E( p, ivec2( 1,0 ), r0, n0, z0 ), E( p, ivec2( 0,1 ), r0, n0, z0 ) );
        if( uK.w > 0. && e.x < .5 && r0.a < .99 ){ for( int i=0;i<2;i++ ){ ivec2 d = i==0 ? ivec2( 1,0 ) : ivec2( 0,1 ); float a = val( p, d ); if( a > .25 && a >= val( p-d, d ) && a > val( p+d, d ) && same( p-d*2, r0.rgb ) && same( p+d*2, r0.rgb ) ) e = max( e, vec3( uK.w*smoothstep( .45, 1.0, a ), 0., smoothstep( .25, .45, a ) )*r0.a ); } }
        o = vec4( e, 1. ); }`,
      { tD: U(null), tR: U(null), tN: U(null), tC: U(null), uNF: V2(), uSil: V2(), uK: U(new THREE.Vector4(.004, .30, .75, .6)) });
    // 1.5) เก็บเส้นให้เหมือนวาดมือ: เดินตามเส้นไปทั้งสองทาง ช่องขาดเล็ก ๆ ถูกต่อให้ติดกัน เศษเส้นสั้น ๆ หายไป ปลายเส้นค่อย ๆ เรียว (เส้นขอบชิ้นไม่ถูกแตะ)
    this.mClean = pass(`uniform sampler2D tE; uniform float uN; ivec2 S;
      vec3 at( ivec2 p ){ return texelFetch( tE, clamp( p, ivec2( 0 ), S ), 0 ).rgb; }
      float walk( ivec2 p, ivec2 d, ivec2 s, inout vec2 m ){ float n = 0.;
        for( int i=0;i<32;i++ ){ if( n >= uN ) break; bool ok = false;
          for( int j=1;j<=4;j++ ){ ivec2 q = p+d*j, b = q; vec3 v = at( q ); for( int k=1;k<=j;k++ ){ vec3 t = at( q+s*k ), u = at( q-s*k ); if( t.z > v.z ){ v = t; b = q+s*k; } if( u.z > v.z ){ v = u; b = q-s*k; } }      // ข้ามช่องที่แคบกว่าความหนาเส้นได้
            if( v.z > .06 ){ p = b; n += float( j ); if( v.x > .1 ) m += vec2( v.x, 1. ); ok = true; break; } }
          if( !ok ) break; }
        return n; }
      void main(){ S = textureSize( tE, 0 )-1; ivec2 p = ivec2( gl_FragCoord.xy ), X = ivec2( 1,0 ), Y = ivec2( 0,1 ); vec3 e = at( p ); if( max( e.x, e.z )-e.y < .03 ){ o = vec4( e.y, 0., 0., 1. ); return; }
        vec2 m = e.x > .1 ? vec2( e.x, 1. ) : vec2( 0. ), mh = m, v, h; v.x = walk( p, Y, X, m ); v.y = walk( p, -Y, X, m ); h.x = walk( p, X, Y, mh ); h.y = walk( p, -X, Y, mh ); ivec2 s = X; if( h.x+h.y > v.x+v.y ){ v = h; m = mh; s = Y; }
        float n = v.x+v.y, a = m.x/( n+1. ), k = smoothstep( .45, 1.15, n/uN )*mix( .30, 1., smoothstep( 0., .75, min( v.x, v.y )/uN ) )*smoothstep( .08, .24, a );      // a = น้ำหนักเฉลี่ยตลอดเส้น ให้เส้นหนาเท่ากันไม่ขรุขระ
        e.x = e.x <= .1 && max( at( p+s ).x, at( p-s ).x ) > .1 ? 0. : min( 1., a*1.1 );      // ช่องที่ต่อให้ หนาแถวเดียวพอ
        float by = 0.; for( int j=1;j<=4;j++ ) by = max( by, max( at( p+s*j ).y, at( p-s*j ).y ) ); k *= 1.-step( .3, by );      // เส้นยับที่วิ่งชิดขอบชิ้น รวมเป็นเส้นเดียวกับขอบ ขอบจะเรียบไม่เป็นตุ่ม
        o = vec4( max( e.y, e.x*k ), 0., 0., 1. ); }`, { tE: U(null), uN: U(16) });
    // 2) ระยะถึงเส้นใกล้สุด (แนวนอน แล้วแนวตั้ง) -> ความหนาเส้นเปลี่ยนตามน้ำหนัก
    const W = 'float hw( float e ){ return uHw*( .30+.70*e ); }';
    this.mDx = pass(`uniform sampler2D tE; uniform float uHw, uS; ${W}
      void main(){ ivec2 S = textureSize( tE, 0 )-1; float x = gl_FragCoord.x*uS-.5; int y = int( gl_FragCoord.y ); int R = int( ceil( uHw+.5*uS ) ), xi = int( floor( x+.5 ) ); float b = -9., be = 0., bd = 0.;
        for( int i=-R;i<=R;i++ ){ float e = texelFetch( tE, ivec2( clamp( xi+i, 0, S.x ), y ), 0 ).r; if( e < .04 ) continue; float d = abs( float( xi+i )+.5-x ), k = hw( e )-d; if( k > b ){ b = k; be = e; bd = d; } }
        o = vec4( bd/16., be, b > -8. ? 1. : 0., 1. ); }`, { tE: U(null), uHw: U(3), uS: U(1.5) });
    this.mDy = pass(`uniform sampler2D tX; uniform float uHw, uS; ${W}
      void main(){ ivec2 S = textureSize( tX, 0 )-1; float y = gl_FragCoord.y*uS-.5; int x = int( gl_FragCoord.x ); int R = int( ceil( uHw+.5*uS ) ), yi = int( floor( y+.5 ) ); float a = 0.;
        for( int i=-R;i<=R;i++ ){ vec3 q = texelFetch( tX, ivec2( x, clamp( yi+i, 0, S.y ) ), 0 ).rgb; if( q.z < .5 ) continue; float dy = abs( float( yi+i )+.5-y ), d = length( vec2( q.x*16., dy ) ); a = max( a, clamp( ( hw( q.y )-d )/uS+.5, 0., 1. )*smoothstep( .03, .45, q.y ) ); }
        o = vec4( a, 0., 0., 1. ); }`, { tX: U(null), uHw: U(3), uS: U(1.5) });
    // 2.5) เงาสัมผัส: ซอกนิ้ว ใต้คาง ใต้ชายเสื้อ ของที่วางแตะโต๊ะ ยิ่งชิดยิ่งเข้ม (คิดจากระยะลึกของภาพ จุดสุ่มเรียงเป็นลาย 4x4 แล้วเฉลี่ยทิ้ง จึงไม่มีเม็ดรบกวน)
    this.mAO = pass(`uniform highp sampler2D tD; uniform vec2 uNF, uR; uniform vec4 uPj;
      float lz( float d ){ return ( uNF.x*uNF.y )/( uNF.y-( uNF.y-uNF.x )*d ); }
      vec3 P( vec2 u ){ float z = lz( texture( tD, u ).r ); return vec3( ( u*2.-1.-uPj.zw )*uPj.xy*z, -z ); }
      void main(){ vec3 p = P( vUv ); float z = -p.z; if( z > uNF.y*.5 ){ o = vec4( 0., 1., 0., 1. ); return; }
        vec2 e = 1./vec2( textureSize( tD, 0 ) )*1.5, sz = vec2( gl_FragCoord.xy )/vUv; vec3 l = p-P( vUv-vec2( e.x,0. ) ), r = P( vUv+vec2( e.x,0. ) )-p, d = p-P( vUv-vec2( 0.,e.y ) ), u = P( vUv+vec2( 0.,e.y ) )-p;
        vec3 n = normalize( cross( abs( l.z ) < abs( r.z ) ? l : r, abs( d.z ) < abs( u.z ) ? d : u ) ); float R = uR.x, rp = min( R*uR.y/z, sz.y*.16 ); R = rp*z/uR.y;
        ivec2 c = ivec2( gl_FragCoord.xy )&3; float j = float( ( c.x*5+c.y*11 )&15 )/16., s = 0., w = 0.;
        for( int i=0;i<20;i++ ){ float t = ( float( i )+j )/20., a = ( j+float( i )*.618034 )*6.2831853; vec3 v = P( vUv+vec2( cos( a ), sin( a ) )*rp*( .02+.98*t*sqrt( t ) )/sz )-p; float q = dot( v, v ), k = max( 0., 1.-q/( R*R ) ); s += max( 0., dot( v, n )/sqrt( q+1e-9 )-.10 )*k; }
        o = vec4( s/20., clamp( z/8., 0., 1. ), 0., 1. ); }`, { tD: U(null), uNF: V2(), uR: V2(), uPj: U(new THREE.Vector4()) });
    this.mAOb = pass(`uniform sampler2D tA; void main(){ ivec2 S = textureSize( tA, 0 )-1, p = ivec2( gl_FragCoord.xy ); float z = texelFetch( tA, p, 0 ).g, s = 0., w = 0.; for( int y=-1;y<=2;y++ ) for( int x=-1;x<=2;x++ ){ vec2 q = texelFetch( tA, clamp( p+ivec2( x,y ), ivec2( 0 ), S ), 0 ).rg; float k = max( .02, 1.-abs( q.g-z )/( .035*z+.0008 ) ); s += q.r*k; w += k; } o = vec4( s/w, 0., 0., 1. ); }`, { tA: U(null) });
    // 3) พื้นหลังแบบปาดพู่กัน (เฉพาะส่วนที่เป็นฉาก) + เบลอเล็กน้อย
    this.mPaint = pass(`uniform sampler2D tC; uniform vec2 uPx; uniform float uR;
      void main(){ vec4 c0 = texture( tC, vUv ); if( uR < .1 ){ o = vec4( c0.rgb*( 1.-c0.a ), 1.-c0.a ); return; }
        float own = 1.-c0.a; if( own <= 0. ){ float s = 0.; for( int i=0;i<8;i++ ){ float a = float( i )*.7854; s += 1.-texture( tC, vUv+vec2( cos( a ), sin( a ) )*uPx*3. ).a; } if( s <= 0. ){ o = vec4( 0. ); return; } }
        vec4 best = vec4( 0. ); float bv = 1e9; vec2 st = uPx*uR/3.;
        for( int k=0;k<4;k++ ){ vec2 sg = vec2( ( k&1 )*2-1, ( k>>1 )*2-1 ); vec3 m = vec3( 0. ); float v = 0., w = 0.;
          for( int j=0;j<4;j++ ) for( int i=0;i<4;i++ ){ vec4 q = texture( tC, vUv+vec2( i,j )*sg*st ); float a = 1.-q.a; m += q.rgb*a; float l = dot( q.rgb, vec3( .3,.59,.11 ) ); v += l*l*a; w += a; }
          if( w < .5 ) continue; m /= w; float l = dot( m, vec3( .3,.59,.11 ) ); v = v/w-l*l+( 16.-w )*.002; if( v < bv ){ bv = v; best = vec4( m, 1. ); } }
        o = best; }`, { tC: U(null), uPx: V2(), uR: U(3) });
    this.mBlur = pass(`uniform sampler2D tC; uniform vec2 uD; void main(){ vec4 s = vec4( 0. ); float t = 0.; for( int i=-6;i<=6;i++ ){ float g = exp( -float( i*i )/14. ); s += texture( tC, vUv+uD*float( i ) )*g; t += g; } o = s/t; }`, { tC: U(null), uD: V2() });
    this.mCopy = pass(`uniform sampler2D tC; uniform vec2 uPx; uniform float uT; void main(){ vec4 c = ( texture( tC, vUv+uPx*vec2( -.5,-.5 ) )+texture( tC, vUv+uPx*vec2( .5,-.5 ) )+texture( tC, vUv+uPx*vec2( -.5,.5 ) )+texture( tC, vUv+uPx*vec2( .5,.5 ) ) )*.25; float l = max( c.r, max( c.g, c.b ) ); o = vec4( c.rgb*smoothstep( uT, 1., l ), c.a ); }`, { tC: U(null), uPx: V2(), uT: U(0) });
    // 4) รวม: ฉาก + ตัวละคร + เส้นหมึก
    this.mComp = pass(`uniform sampler2D tC, tB, tB2, tL, tA; uniform vec2 uPx; uniform vec3 uInk, uAoC; uniform vec4 uAo; uniform float uSoft, uInkBg;
      void main(){ vec4 s = vec4( 0. ); vec3 mn = vec3( 1. ); for( int i=0;i<4;i++ ){ vec4 q = texture( tC, vUv+vec2( ( i&1 )==0 ? -.25 : .25, ( i>>1 )==0 ? -.25 : .25 )*uPx ); s += vec4( q.rgb*q.a, q.a ); mn = min( mn, q.rgb ); }
        vec4 b = texture( tB, vUv ), b2 = texture( tB2, vUv ); vec3 bg = b.rgb/max( b.a, .001 ); if( uSoft > 0. ) bg = mix( bg, b2.rgb/max( b2.a, .001 ), uSoft );
        float a = s.a*.25; vec3 fg = s.rgb/max( s.a, .001 );
        float ao = smoothstep( uAo.x, uAo.y, texture( tA, vUv ).r ); fg *= mix( vec3( 1. ), uAoC, ao*uAo.z ); bg *= mix( vec3( 1. ), uAoC*uAoC, ao*uAo.w*( 1.-.5*uSoft ) ); vec3 c = mix( bg, fg, a );
        float l = texture( tL, vUv ).r; vec3 lc = mix( uInk, c*c*.42, .30 ); vec3 lb = c*mix( .42, .75, uSoft );
        c = mix( c, mix( lb, lc, smoothstep( .02, .5, a+step( .98, texture( tC, vUv+vec2( uPx.x*2.,0. ) ).a )+step( .98, texture( tC, vUv-vec2( uPx.x*2.,0. ) ).a )+step( .98, texture( tC, vUv+vec2( 0.,uPx.y*2. ) ).a )+step( .98, texture( tC, vUv-vec2( 0.,uPx.y*2. ) ).a ) ) ), l*mix( uInkBg, 1., step( .01, a ) ) );
        o = vec4( c, a ); }`, { tC: U(null), tB: U(null), tB2: U(null), tL: U(null), tA: U(null), uAoC: U(new THREE.Vector3(.80, .66, .68)), uAo: U(new THREE.Vector4(.06, .42, 1, 1)), uPx: V2(), uInk: U(new THREE.Vector3(.125, .075, .07)), uSoft: U(0), uInkBg: U(.7) });
    // 5) แสงฟุ้ง + ไล่สีบรรยากาศ + จางเข้าออก
    this.mFinal = pass(`uniform sampler2D tC, tG, tO; uniform float uGlow, uSat, uCon, uExp, uVig, uFade, uGrain, uAspect, uIris, uTime, uHasO, uFlash; uniform vec3 uTint, uFadeC, uIrisC; uniform vec4 uParaA, uParaB; uniform vec2 uIrisP, uParaD;
      float h( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898,78.233 ) )+uTime*7.13 )*43758.5453 ); }
      void main(){ vec3 c = texture( tC, vUv ).rgb; vec3 g = texture( tG, vUv ).rgb; c = 1.-( 1.-c )*( 1.-g*uGlow ); c *= uExp*uTint;
        float t = dot( vUv-.5, uParaD )+.5; c = 1.-( 1.-c )*( 1.-uParaA.rgb*uParaA.a*smoothstep( .35, 1.15, t ) ); c *= mix( vec3( 1. ), uParaB.rgb, uParaB.a*smoothstep( .65, -.15, t ) );
        float l = dot( c, vec3( .299,.587,.114 ) ); c = mix( vec3( l ), c, uSat ); c = ( c-.5 )*uCon+.5;
        vec2 q = ( vUv-.5 )*vec2( min( uAspect,1.35 ), min( 1./uAspect,1.35 ) ); c *= 1.-uVig*smoothstep( .32, .98, length( q ) );
        c = clamp( c, 0., 1. )+( h( gl_FragCoord.xy )-.5 )*uGrain; c = mix( c, vec3( 1. ), uFlash );
        if( uIris < 1. ){ vec2 d = ( vUv-uIrisP )*vec2( uAspect,1. ); float R = uIris*length( vec2( max( uIrisP.x,1.-uIrisP.x )*uAspect, max( uIrisP.y,1.-uIrisP.y ) ) )*1.02; c = mix( c, uIrisC, smoothstep( -.0015,.0015, length( d )-R ) ); }
        if( uHasO > .5 ){ vec4 k = texture( tO, vUv ); c = c*( 1.-k.a )+k.rgb; }
        o = vec4( mix( c, uFadeC, uFade ), 1. ); }`,
      { tC: U(null), tG: U(null), tO: U(null), uGlow: U(.2), uSat: U(1), uCon: U(1), uExp: U(1), uVig: U(.2), uFade: U(0), uGrain: U(0), uAspect: U(1), uIris: U(1), uTime: U(0), uHasO: U(0), uFlash: U(0), uTint: U(new THREE.Vector3(1, 1, 1)), uFadeC: U(new THREE.Vector3()), uIrisC: U(new THREE.Vector3()), uIrisP: U(new THREE.Vector2(.5, .5)), uParaA: U(new THREE.Vector4(1, .8, .5, 0)), uParaB: U(new THREE.Vector4(.6, .5, .6, 0)), uParaD: U(new THREE.Vector2(-.5, .8)) });
  }

  static defaults() {
    return { ink: 5.4, inner: .62, outAt: .022, ao: .050, aoC: [.80, .665, .69], aoK: [.04, .34, .85, 1.2], inkColor: [.125, .075, .07], inkBg: .75, crease: .75, creaseAt: .30, valley: .6, depthAt: .004, paint: 3, soft: 0, glow: .16, glowAt: .35, paraA: [1, .82, .55, 0], paraB: [.62, .52, .60, 0], paraD: [-.5, .8] };
  }

  setSize(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h;
    for (const k of ['rt', 'rE', 'rK', 'rX', 'rL', 'rP', 'rB1', 'rB2', 'rC', 'rG1', 'rG2', 'rA', 'rA2']) this[k]?.dispose();
    const N = THREE.NearestFilter, L = THREE.LinearFilter, mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)), { depthBuffer: false, generateMipmaps: false, minFilter: L, magFilter: L, ...o });
    const W = Math.round(w * this.ss), H = Math.round(h * this.ss), depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.rt = mk(W, H, { count: 3, depthBuffer: true, depthTexture }); for (const i of [1, 2]) this.rt.textures[i].minFilter = this.rt.textures[i].magFilter = N;
    this.rE = mk(W, H, { minFilter: N, magFilter: N }); this.rK = mk(W, H, { minFilter: N, magFilter: N, format: THREE.RedFormat }); this.rX = mk(w, H, { minFilter: N, magFilter: N, type: THREE.HalfFloatType }); this.rL = mk(w, h, { format: THREE.RedFormat });
    this.rP = mk(w, h, { type: THREE.HalfFloatType }); this.rB1 = mk(w / 2, h / 2, { type: THREE.HalfFloatType }); this.rB2 = mk(w / 2, h / 2, { type: THREE.HalfFloatType });
    this.rA = mk(w / 2, h / 2, { type: THREE.HalfFloatType, minFilter: N, magFilter: N }); this.rA2 = mk(w / 2, h / 2, { format: THREE.RedFormat }); this.rC = mk(w, h, { depthBuffer: true }); this.rG1 = mk(w / 4, h / 4); this.rG2 = mk(w / 4, h / 4);
  }
  #blit(m, t) { this.tri.material = m; this.gl.setRenderTarget(t); this.gl.render(this.scene, this.cam); }

  /** look = ค่าภาพของเฟรม, sun = ไฟหลักที่มีเงา */
  render(scene, cam, time, look, sun, target = null, overlay = null) {
    const { gl, w, h, ss } = this, L = { ...InkPass.defaults(), ...look }, W = this.rt.width, H = this.rt.height;
    cam.updateMatrixWorld(); sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    const D = new THREE.Vector3().setFromMatrixPosition(sun.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(sun.target.matrixWorld)).normalize();
    inkU.uSunW.value.copy(D); inkU.uSun.value.copy(D).transformDirection(cam.matrixWorldInverse); inkU.uTime.value = time; inkU.uPix.value = 2 / (cam.projectionMatrix.elements[5] * h);
    if (!sun.shadow.map) { gl.setRenderTarget(this.rt); gl.render(scene, cam); }          // สร้างแผนที่เงาครั้งแรก
    inkU.uShadow.value = sun.shadow.map?.depthTexture ?? null; sun.shadow.updateMatrices(sun, cam); inkU.uShadowM.value.copy(sun.shadow.matrix);
    const sc = sun.shadow.camera, wide = sc.right - sc.left; inkU.uShadowK.value.set(1 / sun.shadow.mapSize.x, L.shadowSoft ?? 1.6, (L.shadowBias ?? .0022) / (sc.far - sc.near), (L.shadowNormal ?? .0022) * Math.max(1, wide / 1.6));
    gl.autoClear = true; gl.setRenderTarget(this.rt); gl.render(scene, cam); this.tris = gl.info.render.triangles;
    const px = Math.min(w, h * .75) / 1080, hw = Math.max(.75, L.ink * px * .5) * ss;
    let u = this.mEdge.uniforms; u.tD.value = this.rt.depthTexture;[u.tC.value, u.tR.value, u.tN.value] = this.rt.textures; u.uNF.value.set(cam.near, cam.far); u.uK.value.set(L.depthAt, L.creaseAt, L.crease, L.valley); u.uSil.value.set(L.outAt, L.inner); this.#blit(this.mEdge, this.rE);
    const pe = cam.projectionMatrix.elements; u = this.mAO.uniforms; u.tD.value = this.rt.depthTexture; u.uNF.value.set(cam.near, cam.far); u.uR.value.set(L.ao, pe[5] * this.rA.height / 2); u.uPj.value.set(1 / pe[0], 1 / pe[5], -pe[8], -pe[9]); this.#blit(this.mAO, this.rA); u = this.mAOb.uniforms; u.tA.value = this.rA.texture; this.#blit(this.mAOb, this.rA2);
    u = this.mClean.uniforms; u.tE.value = this.rE.texture; u.uN.value = Math.min(32, Math.max(4, (L.stroke ?? 19) * px * ss)); this.#blit(this.mClean, this.rK);
    u = this.mDx.uniforms; u.tE.value = this.rK.texture; u.uHw.value = hw; u.uS.value = ss; this.#blit(this.mDx, this.rX);
    u = this.mDy.uniforms; u.tX.value = this.rX.texture; u.uHw.value = hw; u.uS.value = ss; this.#blit(this.mDy, this.rL);
    u = this.mPaint.uniforms; u.tC.value = this.rt.textures[0]; u.uPx.value.set(1 / w, 1 / h); u.uR.value = L.paint * Math.max(px, .5); this.#blit(this.mPaint, this.rP);
    if (L.soft > 0) { u = this.mBlur.uniforms; const s = L.soft * px / 3; u.tC.value = this.rP.texture; u.uD.value.set(s / w, 0); this.#blit(this.mBlur, this.rB1); u.tC.value = this.rB1.texture; u.uD.value.set(0, s / h); this.#blit(this.mBlur, this.rB2); }
    u = this.mComp.uniforms; u.tC.value = this.rt.textures[0]; u.tB.value = this.rP.texture; u.tB2.value = this.rB2.texture; u.tL.value = this.rL.texture; u.tA.value = this.rA2.texture; u.uAoC.value.fromArray(L.aoC); u.uAo.value.fromArray(L.aoK); u.uPx.value.set(1 / w, 1 / h); u.uInk.value.fromArray(L.inkColor); u.uSoft.value = Math.min(1, L.soft / 4); u.uInkBg.value = L.inkBg; this.#blit(this.mComp, this.rC);
    if (this.fxScene) { gl.autoClear = false; gl.setRenderTarget(this.rC); gl.render(this.fxScene, cam); gl.autoClear = true; }
    u = this.mCopy.uniforms; u.tC.value = this.rC.texture; u.uPx.value.set(2 / w, 2 / h); u.uT.value = L.glowAt; this.#blit(this.mCopy, this.rG1);
    u = this.mBlur.uniforms; u.tC.value = this.rG1.texture; u.uD.value.set(1.6 / this.rG1.width, 0); this.#blit(this.mBlur, this.rG2); u.tC.value = this.rG2.texture; u.uD.value.set(0, 1.6 / this.rG1.height); this.#blit(this.mBlur, this.rG1);
    u = this.mFinal.uniforms; u.tC.value = this.rC.texture; u.tG.value = this.rG1.texture; u.uGlow.value = L.glow; u.uSat.value = L.saturation ?? 1; u.uCon.value = L.contrast ?? 1; u.uExp.value = L.exposure ?? 1; u.uVig.value = L.vignette ?? .2; u.uFade.value = L.fade ?? 0; u.uGrain.value = L.grain ?? 0; u.uAspect.value = w / h; u.uIris.value = L.iris ?? 1; u.uTime.value = time % 10; u.uFlash.value = L.flash ?? 0;
    u.uTint.value.fromArray(L.tint ?? [1, 1, 1]); u.uFadeC.value.fromArray(L.fadeColor ?? [0, 0, 0]); u.uIrisC.value.fromArray(L.irisColor ?? [0, 0, 0]); u.uIrisP.value.set(L.irisX ?? .5, L.irisY ?? .5); u.uParaA.value.fromArray(L.paraA); u.uParaB.value.fromArray(L.paraB); u.uParaD.value.fromArray(L.paraD); u.tO.value = overlay; u.uHasO.value = overlay ? 1 : 0;
    this.#blit(this.mFinal, target);
  }
}
