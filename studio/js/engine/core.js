// ตัวเรนเดอร์หลัก: แสงเงานุ่มแบบการ์ตูน + ชัดตื้น + เรืองแสง + ปรับสี
// วาดผลลัพธ์เหมือนกันทุกครั้งที่เวลาเดียวกัน จึงใช้ถ่ายคลิปแบบเฟรมต่อเฟรมได้
import * as THREE from 'three';

// ---------------------------------------------------------------- ปรับเชดเดอร์กลางของ three.js
const C = THREE.ShaderChunk;
let patched = false;
export function patchShaders() {
  if (patched) return;
  patched = true;
  const rep = (k, a, b) => {
    if (!C[k].includes(a)) { console.warn('patch miss', k, a.slice(0, 40)); return; }
    C[k] = C[k].replace(a, b);
  };
  // แสงโอบนุ่ม (wrap) + ผิวหนังอมแดงตรงรอยต่อเงา
  rep('lights_physical_pars_fragment',
    'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;',
    `float ndl0 = dot( geometryNormal, directLight.direction );
	float dotNL = saturate( ( ndl0 + 0.22 ) / 1.22 );
	#ifdef IS_SKIN
		vec3 irradiance = mix( vec3( dotNL ), saturate( ( vec3( ndl0 ) + vec3( 0.62, 0.30, 0.22 ) ) / vec3( 1.62, 1.30, 1.22 ) ), 0.75 ) * directLight.color;
	#else
		vec3 irradiance = dotNL * directLight.color;
	#endif`);
  // ประกาย (specular) ต้องใช้มุมแสงจริง ไม่งั้นขอบโมเดลจะมีจุดสว่างจ้า
  rep('lights_physical_pars_fragment', 'reflectedLight.directSpecular += irradiance * specularBRDF', 'reflectedLight.directSpecular += saturate( ndl0 ) * directLight.color * min( specularBRDF, vec3( 12.0 ) )');
  // เงานุ่ม: สุ่มมากขึ้นและกว้างขึ้น
  const s = C.shadowmap_pars_fragment;
  const i = s.indexOf('float getShadow( sampler2DShadow shadowMap');
  const j = s.indexOf('return', s.indexOf('if ( frustumTest )', i));
  const k = s.indexOf('}', j);
  C.shadowmap_pars_fragment = s.slice(0, i) + `float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			if ( inFrustum && shadowCoord.z <= 1.0 ) {
				vec2 texel = shadowRadius / shadowMapSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * 6.2831853;
				float acc = 0.0;
				for ( int i = 0; i < SHADOW_TAPS; i ++ ) acc += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, SHADOW_TAPS, phi ) * texel, shadowCoord.z ) );
				shadow = acc / float( SHADOW_TAPS );
				vec2 e = smoothstep( vec2( 0.0 ), vec2( 0.04 ), shadowCoord.xy ) * smoothstep( vec2( 0.0 ), vec2( 0.04 ), 1.0 - shadowCoord.xy );
				shadow = mix( 1.0, shadow, e.x * e.y );
			}
			return mix( 1.0, shadow, shadowIntensity );
		}` + s.slice(k + 1);
  C.shadowmap_pars_fragment = '#ifndef SHADOW_TAPS\n#define SHADOW_TAPS 12\n#endif\n' + C.shadowmap_pars_fragment;
  // ผิวที่มี lightmap จากเบลนเดอร์อยู่แล้ว ไม่ต้องบวกแสงรอบทิศ/ไฟเสริมซ้ำ
  rep('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', `#ifndef USE_LIGHTMAP
				irradiance += getIBLIrradiance( geometryNormal ) * uAmbTint;
			#endif`);
  // ผสม lightmap สองชุด (กลางวัน -> เย็น)
  rep('lights_fragment_maps', 'vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );', `vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
			#ifdef USE_LM2
				lightMapTexel = mix( lightMapTexel, texture2D( uLm2, vLightMapUv ), uLmMix );
			#endif`);
  rep('lightmap_pars_fragment', '#ifdef USE_LIGHTMAP', '#ifdef USE_LIGHTMAP\n#ifdef USE_LM2\n\tuniform sampler2D uLm2;\n\tuniform float uLmMix;\n#endif');
  rep('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_LIGHTMAP ) && ( UNROLLED_LOOP_INDEX > 0 )
			directLight.color *= 0.0;
		#endif`);
  rep('envmap_physical_pars_fragment', '#ifdef USE_ENVMAP', '#ifndef AMB_TINT\n#define AMB_TINT\nuniform vec3 uAmbTint;\nuniform vec3 uRim;\nuniform vec4 uSkin;\n#endif\n#ifdef USE_ENVMAP');
  // แสงขอบ (rim) ให้ตัวละคร/อาหารเด้งออกจากฉาก
  rep('opaque_fragment', 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `#if defined( STANDARD ) && ! defined( USE_LIGHTMAP ) && ! defined( NO_RIM )
	{
		float fr = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 3.2 );
		vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
		outgoingLight += uRim * fr * ( 0.45 + 0.55 * dot( normal, upV ) ) * ( 0.35 + 0.65 * diffuseColor.rgb );
	}
#endif
#ifdef IS_SKIN
	outgoingLight = mix( outgoingLight, diffuseColor.rgb * uSkin.rgb, uSkin.a );   // ผิวสว่างสม่ำเสมอแบบการ์ตูน ไม่ไหม้ ไม่มืด
#endif
gl_FragColor = vec4( clamp( outgoingLight, vec3( 0.0 ), vec3( 24.0 ) ), diffuseColor.a );`);
}

/** เลขสุ่ม 0-1 ในเชดเดอร์ คิดด้วยจำนวนเต็ม 32 บิต จึงได้ลายเดียวกันทุกการ์ดจอ (ลายแป้ง เงาผม เงาใบไม้)
 *  อย่าใช้ fract( sin( x )*43758. ): แต่ละเครื่องคิด sin ละเอียดไม่เท่ากัน ลายจะเปลี่ยนไปตามเครื่อง  รับค่าละเอียดขั้นละ 1/16 */
export const RND = `uint rnI( uint x ){ x ^= x>>16; x *= 0x7feb352du; x ^= x>>15; x *= 0x846ca68bu; return x^( x>>16 ); }
uint rnQ( float v ){ return uint( int( floor( v*16.+.5 ) ) ); }
float rnd1( float a ){ return float( rnI( rnQ( a )+0x9e3779b9u )>>8 )/16777216.; }
float rnd2( vec2 p ){ return float( rnI( rnQ( p.x )+rnI( rnQ( p.y )+0x9e3779b9u ) )>>8 )/16777216.; }
float rnd3( vec3 p ){ return float( rnI( rnQ( p.x )+rnI( rnQ( p.y )+rnI( rnQ( p.z )+0x9e3779b9u ) ) )>>8 )/16777216.; }
`;

export const shared = {
  uAmbTint: { value: new THREE.Color(1, 1, 1) },
  uRim: { value: new THREE.Color(.35, .33, .3) },
  uTime: { value: 0 },
  uSkin: { value: new THREE.Vector4(1, 1, 1, 0) },
};

/** ใส่ uniform กลางให้วัสดุ PBR ทุกตัว + เสริมเชดเดอร์เฉพาะ (extra) */
export function styleMaterial(m, extra) {
  if (!m || !(m.isMeshStandardMaterial) || m.userData.styled) return m;
  m.userData.styled = true;
  const prev = extra;
  m.onBeforeCompile = (sh, r) => {
    Object.assign(sh.uniforms, shared);
    if (prev) prev(sh, r);
  };
  if (extra) m.customProgramCacheKey = () => extra.key || extra.toString().length + ':' + m.name;
  return m;
}

// ---------------------------------------------------------------- post
const VS = `out vec2 vUv; void main(){ vec2 p = vec2( (gl_VertexID<<1)&2, gl_VertexID&2 ); vUv = p; gl_Position = vec4( p*2.0-1.0, 0.0, 1.0 ); }`;
const HEAD = `precision highp float; precision highp int; in vec2 vUv; out vec4 o;`;

function pass(fs, uniforms, defines = {}) {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + VS, fragmentShader: HEAD + fs, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
}

export class Renderer {
  constructor(canvas, { quality = 'high' } = {}) {
    patchShaders();
    this.canvas = canvas;
    const r = this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.info.autoReset = false;
    this.quality = quality;
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.Camera();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    this.tri = new THREE.Mesh(g, null);
    this.tri.frustumCulled = false;
    this.fsScene.add(this.tri);
    // ค่าที่ผู้กำกับปรับได้ทุกเฟรม
    this.look = Renderer.defaults();
    this.#materials();
    this.overlay = null;   // THREE.Texture ทับหน้าจอ (ตัวหนังสือ)
  }

  static defaults() {
    return {
      focus: 1.5, aperture: 0, maxCoc: 14, ao: 1, bloom: .35, bloomThresh: 1.0,
      exposure: 1, contrast: 1.06, saturation: 1.12, warmth: 0, tint: [1, 1, 1], vignette: .28,
      fade: 0, fadeColor: [0, 0, 0], iris: 1, irisX: .5, irisY: .5, irisColor: [.99, .93, .80], wipe: 0, grain: .012, flash: 0,
    };
  }

  #materials() {
    const u = v => ({ value: v });
    const n = this.quality === 'high' ? { AO_TAPS: 12, DOF_TAPS: 40 } : { AO_TAPS: 6, DOF_TAPS: 18 };
    const common = `
      uniform highp sampler2D tDepth; uniform vec2 uNF; uniform vec4 uProj;
      float vz( vec2 uv ){ float d = texture( tDepth, uv ).r; return ( uNF.x*uNF.y ) / ( ( uNF.y-uNF.x )*d - uNF.y ); }  // ค่าติดลบ = หน้ากล้อง
      vec3 vp( vec2 uv, float z ){ return vec3( ( uv*2.0-1.0 )*uProj.xy*-z, z ); }
      float ign( vec2 p ){ return fract( 52.9829189*fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }`;
    this.mAO = pass(common + `
      uniform vec2 uPx; uniform float uRad;
      void main(){
        vec2 U0 = ( floor( gl_FragCoord.xy )*2.0+0.5 )*uPx;   // อ่านตรงกลางพิกเซลเสมอ ไม่งั้นเกิดลายทางตั้ง
        float z = vz( U0 ); if( z < -30.0 ){ o = vec4( 1.0 ); return; }
        vec3 p = vp( U0, z );
        vec3 r = vp( U0+vec2( uPx.x,0. ), vz( U0+vec2( uPx.x,0. ) ) ), l = vp( U0-vec2( uPx.x,0. ), vz( U0-vec2( uPx.x,0. ) ) );
        vec3 t = vp( U0+vec2( 0.,uPx.y ), vz( U0+vec2( 0.,uPx.y ) ) ), b = vp( U0-vec2( 0.,uPx.y ), vz( U0-vec2( 0.,uPx.y ) ) );
        vec3 dx = abs( r.z-p.z ) < abs( p.z-l.z ) ? r-p : p-l, dy = abs( t.z-p.z ) < abs( p.z-b.z ) ? t-p : p-b;
        vec3 n = normalize( cross( dx, dy ) );
        const int BY[16] = int[16]( 0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5 ); ivec2 g = ivec2( gl_FragCoord.xy )&3; float by = float( BY[g.x+g.y*4] )/16.;   // หมุนสุ่ม 4x4 แล้วเบลอ 4x4 พอดี = ไม่มีลายทาง
        float R = uRad, a = 0.0, phi = by*6.2831853;
        vec2 scr = R / ( -z*uProj.xy ) * 0.5; scr = min( scr, vec2( 0.09, 0.09*uPx.y/uPx.x ) );
        for( int i=0;i<AO_TAPS;i++ ){
          float f = ( float( i )+0.2+0.6*fract( by*5.0 ) )/float( AO_TAPS ); float an = float( i )*2.3999632+phi;
          vec2 uv = U0 + vec2( cos( an ), sin( an ) )*sqrt( f )*scr; uv = ( floor( uv/uPx )+0.5 )*uPx;
          vec3 q = vp( uv, vz( uv ) ) - p; float d2 = dot( q, q ); float nd = dot( q, n ) - 0.0025*-z;
          a += max( nd, 0.0 )/( d2+0.0004 )*max( 0.0, 1.0-d2/( R*R ) )*sqrt( d2+1e-6 );
        }
        o = vec4( clamp( 1.0 - 1.9*a/float( AO_TAPS ), 0.0, 1.0 ), clamp( -z/40.0, 0., 1. ), 0., 1. );
      }`, { tDepth: u(null), uNF: u(new THREE.Vector2()), uProj: u(new THREE.Vector4()), uPx: u(new THREE.Vector2()), uRad: u(.12) }, n);
    this.mAOBlur = pass(`uniform sampler2D tA; uniform vec2 uPx;
      void main(){ vec2 c = texture( tA, vUv ).rg; float s=0., w=0.; for( int y=-2;y<=1;y++ ) for( int x=-2;x<=1;x++ ){ vec2 q = texture( tA, vUv+vec2( x,y )*uPx ).rg; float k = exp( -abs( q.y-c.y )*900.0 ); s+=q.x*k; w+=k; } o = vec4( s/w, c.y, 0., 1. ); }`,
      { tA: u(null), uPx: u(new THREE.Vector2()) });
    this.mBright = pass(`uniform sampler2D tC; uniform float uT; uniform vec2 uPx;
      void main(){ vec3 c = vec3( 0. ); for( int i=0;i<4;i++ ) c += min( texture( tC, vUv+vec2( i&1, i>>1 )*uPx*1.0-uPx*.5 ).rgb, vec3( 12. ) ); c*=.25; float l = max( c.r, max( c.g, c.b ) ); o = vec4( c*smoothstep( uT*.8, uT*1.6, l ), 1. ); }`,
      { tC: u(null), uT: u(1), uPx: u(new THREE.Vector2()) });
    this.mDown = pass(`uniform sampler2D tC; uniform vec2 uPx;
      void main(){ vec3 c = texture( tC, vUv ).rgb*4.; c += texture( tC, vUv+uPx ).rgb + texture( tC, vUv-uPx ).rgb + texture( tC, vUv+vec2( uPx.x,-uPx.y ) ).rgb + texture( tC, vUv-vec2( uPx.x,-uPx.y ) ).rgb; o = vec4( c/8., 1. ); }`,
      { tC: u(null), uPx: u(new THREE.Vector2()) });
    this.mUp = pass(`uniform sampler2D tC, tB; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 c = vec3( 0. ); c += texture( tC, vUv+vec2( -2.*uPx.x,0. ) ).rgb + texture( tC, vUv+vec2( 2.*uPx.x,0. ) ).rgb + texture( tC, vUv+vec2( 0.,2.*uPx.y ) ).rgb + texture( tC, vUv+vec2( 0.,-2.*uPx.y ) ).rgb;
      c += 2.*( texture( tC, vUv+uPx ).rgb + texture( tC, vUv-uPx ).rgb + texture( tC, vUv+vec2( uPx.x,-uPx.y ) ).rgb + texture( tC, vUv+vec2( -uPx.x,uPx.y ) ).rgb ); o = vec4( c/12.*uK + texture( tB, vUv ).rgb, 1. ); }`,
      { tC: u(null), tB: u(null), uPx: u(new THREE.Vector2()), uK: u(1) });
    // รวม AO แล้วเก็บวงเบลอ (CoC) ไว้ใน alpha
    this.mCoc = pass(common + `
      uniform sampler2D tC, tA; uniform float uAO, uFocus, uAp, uMax; uniform vec3 uFogC;
      void main(){ vec3 c = texture( tC, vUv ).rgb; float z = vz( vUv ); float a = texture( tA, vUv ).r; a = mix( 1., a, uAO );
        c *= mix( vec3( a ), vec3( 1. )-( 1.-a )*vec3( .82,.95,1. ), .8 );
        float coc = clamp( uAp*( -z-uFocus )/max( -z, .02 ), -1., 1. ); o = vec4( c, coc ); }`,
      { tDepth: u(null), uNF: u(new THREE.Vector2()), uProj: u(new THREE.Vector4()), tC: u(null), tA: u(null), uAO: u(1), uFocus: u(1), uAp: u(0), uMax: u(10), uFogC: u(new THREE.Vector3()) });
    this.mDof = pass(`uniform sampler2D tC; uniform vec2 uPx; uniform float uMax; float ign( vec2 p ){ return fract( 52.9829189*fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
      void main(){ vec4 c = texture( tC, vUv ); float cc = abs( c.a )*uMax; vec3 s = c.rgb; float w = 1.0; float phi = ign( gl_FragCoord.xy )*6.2831853; float near = 0.0;
        for( int i=0;i<DOF_TAPS;i++ ){ float f = sqrt( ( float( i )+.5 )/float( DOF_TAPS ) ); float an = float( i )*2.3999632+phi; float r = f*uMax; vec4 q = texture( tC, vUv+vec2( cos( an ), sin( an ) )*r*uPx );
          float qc = abs( q.a )*uMax; if( q.a > c.a ) qc = min( qc, cc*1.5+.5 ); float k = smoothstep( r-1.2, r+1.2, qc ); vec3 h = min( q.rgb, vec3( 6. ) ); s += h*k; w += k; if( q.a<0. ) near += k; }
        o = vec4( s/w, clamp( max( cc/2.0, near/float( DOF_TAPS )*2.2 ), 0., 1. ) ); }`,
      { tC: u(null), uPx: u(new THREE.Vector2()), uMax: u(10) }, n);
    this.mFinal = pass(`uniform sampler2D tC, tD, tB, tO; uniform float uDof, uBloom, uExp, uCon, uSat, uWarm, uVig, uFade, uGrain, uAspect, uIris, uTime, uHasO, uFlash, uWipe; uniform vec3 uFadeC, uTint, uIrisC; uniform vec2 uIrisP, uRes;
      vec3 tm( vec3 x ){ // ฟิล์มนุ่ม รักษาสีสด
        const float a=2.35, b=.05, c=2.2, d=.60, e=.13; vec3 y = clamp( ( x*( a*x+b ) )/( x*( c*x+d )+e ), 0., 1. );
        float l = max( x.r, max( x.g, x.b ) ); float ly = clamp( ( l*( a*l+b ) )/( l*( c*l+d )+e ), 0., 1. ); return mix( y, x/max( l, 1e-4 )*ly, .45 ); }
      float h( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898,78.233 ) )+uTime*7.13 )*43758.5453 ); }
      void main(){ vec4 c = texture( tC, vUv ); vec3 col = c.rgb; if( uDof>0. ){ vec4 d = texture( tD, vUv ); col = mix( col, d.rgb, d.a ); }
        col += texture( tB, vUv ).rgb*uBloom; col *= uExp*uTint; col *= mix( vec3( 1. ), vec3( 1.10,1.0,.86 ), uWarm );
        vec2 q = ( vUv-.5 )*vec2( min( uAspect,1.35 ), min( 1./uAspect,1.35 ) ); col *= 1.0-uVig*smoothstep( .28, .95, length( q ) );
        col = tm( col ); col = pow( col, vec3( 1./2.2 ) );
        float l = dot( col, vec3( .299,.587,.114 ) ); col = mix( vec3( l ), col, uSat ); col = ( col-.5 )*uCon+.5;
        col = clamp( col, 0., 1. ); col += ( h( gl_FragCoord.xy )-.5 )*uGrain; col = mix( col, vec3( 1. ), uFlash );
        if( uIris < 1. ){ vec2 d = ( vUv-uIrisP )*vec2( uAspect,1. ); float R = uIris*length( vec2( max( uIrisP.x,1.-uIrisP.x )*uAspect, max( uIrisP.y,1.-uIrisP.y ) ) )*1.02; float e = length( d )-R; col = mix( col, uIrisC, smoothstep( -.0015,.0015,e ) ); }
        if( uHasO>.5 ){ vec4 t = texture( tO, vUv ); col = col*( 1.-t.a )+t.rgb; }
        col = mix( col, uFadeC, uFade ); o = vec4( col, 1. ); }`,
      { tC: u(null), tD: u(null), tB: u(null), tO: u(null), uDof: u(0), uBloom: u(.3), uExp: u(1), uCon: u(1), uSat: u(1), uWarm: u(0), uVig: u(.3), uFade: u(0), uGrain: u(0), uAspect: u(1), uIris: u(1), uTime: u(0), uHasO: u(0), uFlash: u(0), uWipe: u(0), uFadeC: u(new THREE.Vector3()), uTint: u(new THREE.Vector3(1, 1, 1)), uIrisC: u(new THREE.Vector3()), uIrisP: u(new THREE.Vector2(.5, .5)), uRes: u(new THREE.Vector2()) });
  }

  /** เกลี่ยขอบหยัก (FXAA แบบสั้น) เฉพาะจุดที่ตัดกันแรง */
  static FXAA = `uniform sampler2D tC; uniform vec2 uPx;
      float L( vec3 c ){ return dot( c, vec3( .299,.587,.114 ) ); }
      void main(){ vec3 m = texture( tC, vUv ).rgb; float M = L( m ), a = L( texture( tC, vUv+vec2( -.5,-.5 )*uPx ).rgb ), b = L( texture( tC, vUv+vec2( .5,-.5 )*uPx ).rgb ), c = L( texture( tC, vUv+vec2( -.5,.5 )*uPx ).rgb ), d = L( texture( tC, vUv+vec2( .5,.5 )*uPx ).rgb );
        float lo = min( M, min( min( a,b ), min( c,d ) ) ), hi = max( M, max( max( a,b ), max( c,d ) ) ); if( hi-lo < max( .045, hi*.10 ) ){ o = vec4( m, 1. ); return; }
        vec2 g = vec2( -( ( a+b )-( c+d ) ), ( a+c )-( b+d ) ); float r = max( ( a+b+c+d )*.03125, .0078125 ); g = clamp( g/( min( abs( g.x ), abs( g.y ) )+r ), -8., 8. )*uPx;
        vec3 A = .5*( texture( tC, vUv+g*( 1./3.-.5 ) ).rgb+texture( tC, vUv+g*( 2./3.-.5 ) ).rgb ), B = A*.5+.25*( texture( tC, vUv-g*.5 ).rgb+texture( tC, vUv+g*.5 ).rgb ); float lb = L( B ); o = vec4( lb<lo || lb>hi ? A : B, 1. ); }`;

  setSize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    this.gl.setSize(w, h, false);
    if (this.ink) { this.ink.setSize(w, h); return; }          // ลายเส้นใหม่ใช้ตัววาดของตัวเอง (js/ink/ink.js)
    for (const k of ['rtScene', 'rtAO', 'rtAO2', 'rtC', 'rtD', 'rtF']) this[k]?.dispose();
    this.bl?.forEach(b => { b.a.dispose(); b.b.dispose(); });
    const H = THREE.HalfFloatType, mk = (a, b, opt = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: H, depthBuffer: false, generateMipmaps: false, ...opt });
    const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.rtScene = mk(w, h, { samples: this.quality === 'high' ? 4 : 2, depthBuffer: true, depthTexture });
    this.rtAO = mk(w / 2, h / 2, { type: THREE.UnsignedByteType });
    this.rtAO2 = mk(w / 2, h / 2, { type: THREE.UnsignedByteType });
    this.rtC = mk(w, h);
    this.rtD = mk(w / 2, h / 2);
    this.rtF = mk(w, h, { type: THREE.UnsignedByteType });
    this.mFxaa ??= pass(Renderer.FXAA, { tC: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.bl = [];
    let a = w / 2, b = h / 2;
    for (let i = 0; i < 5; i++) { this.bl.push({ a: mk(a, b), b: mk(a, b) }); a /= 2; b /= 2; }
  }

  #blit(m, target) {
    this.tri.material = m;
    this.gl.setRenderTarget(target);
    this.gl.render(this.fsScene, this.fsCam);
  }

  render(scene, cam, time = 0) {
    const { gl, look: L, w, h } = this;
    gl.info.reset();
    shared.uTime.value = time;
    gl.autoClear = true;
    gl.setRenderTarget(this.rtScene);
    gl.render(scene, cam);
    this.tris = gl.info.render.triangles;
    const depth = this.rtScene.depthTexture;
    const e = cam.projectionMatrix.elements;
    const setCam = m => { m.uniforms.tDepth.value = depth; m.uniforms.uNF.value.set(cam.near, cam.far); m.uniforms.uProj.value.set(1 / e[0], 1 / e[5], 0, 0); };
    if (L.ao > 0) {
      setCam(this.mAO);
      this.mAO.uniforms.uPx.value.set(1 / w, 1 / h);
      this.mAO.uniforms.uRad.value = L.aoRadius ?? .12;
      this.#blit(this.mAO, this.rtAO);
      this.mAOBlur.uniforms.tA.value = this.rtAO.texture;
      this.mAOBlur.uniforms.uPx.value.set(2 / w, 2 / h);
      this.#blit(this.mAOBlur, this.rtAO2);
    }
    setCam(this.mCoc);
    const mc = this.mCoc.uniforms;
    mc.tC.value = this.rtScene.texture; mc.tA.value = this.rtAO2.texture; mc.uAO.value = L.ao; mc.uFocus.value = L.focus; mc.uAp.value = L.aperture;
    this.#blit(this.mCoc, this.rtC);
    if (L.aperture > 0) {
      const d = this.mDof.uniforms;
      d.tC.value = this.rtC.texture; d.uPx.value.set(2 / w, 2 / h); d.uMax.value = L.maxCoc * Math.min(w, h) / 1080;
      this.#blit(this.mDof, this.rtD);
    }
    const B = this.bl;
    this.mBright.uniforms.tC.value = this.rtC.texture; this.mBright.uniforms.uT.value = L.bloomThresh; this.mBright.uniforms.uPx.value.set(1 / w, 1 / h);
    this.#blit(this.mBright, B[0].a);
    for (let i = 1; i < B.length; i++) {
      this.mDown.uniforms.tC.value = B[i - 1].a.texture; this.mDown.uniforms.uPx.value.set(1 / B[i - 1].a.width, 1 / B[i - 1].a.height);
      this.#blit(this.mDown, B[i].a);
    }
    let src = B[B.length - 1].a;
    for (let i = B.length - 2; i >= 0; i--) {
      const q = this.mUp.uniforms;
      q.tC.value = src.texture; q.tB.value = B[i].a.texture; q.uPx.value.set(.5 / B[i + 1].a.width, .5 / B[i + 1].a.height); q.uK.value = .9;
      this.#blit(this.mUp, B[i].b); src = B[i].b;
    }
    const f = this.mFinal.uniforms;
    f.tC.value = this.rtC.texture; f.tD.value = this.rtD.texture; f.tB.value = src.texture; f.uDof.value = L.aperture > 0 ? 1 : 0; f.uBloom.value = L.bloom * .45;
    f.uExp.value = L.exposure; f.uCon.value = L.contrast; f.uSat.value = L.saturation; f.uWarm.value = L.warmth; f.uVig.value = L.vignette; f.uFade.value = L.fade; f.uGrain.value = L.grain;
    f.uAspect.value = w / h; f.uIris.value = L.iris; f.uTime.value = time % 10; f.uFlash.value = L.flash; f.uFadeC.value.fromArray(L.fadeColor); f.uTint.value.fromArray(L.tint); f.uIrisC.value.fromArray(L.irisColor); f.uIrisP.value.set(L.irisX, L.irisY); f.uRes.value.set(w, h);
    f.tO.value = this.overlay; f.uHasO.value = this.overlay ? 1 : 0;
    this.#blit(this.mFinal, this.rtF);
    this.mFxaa.uniforms.tC.value = this.rtF.texture; this.mFxaa.uniforms.uPx.value.set(1 / w, 1 / h); this.#blit(this.mFxaa, null);
  }
}
