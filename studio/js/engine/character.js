// ตัวควบคุมตัวละคร: กระดูก + แขน IK + ท่านิ้วมือ + สีหน้า (วาดด้วยเชดเดอร์)
// ทุกค่าถูกตั้งใหม่ทุกเฟรม (reset → สั่งท่า → apply) จึงกระโดดไปเวลาไหนก็ได้ภาพเดิมเสมอ
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { styleMaterial } from './core.js';

const { Vector3, Quaternion, Euler, Matrix4 } = THREE;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
export const v3 = a => a.isVector3 ? a.clone() : new Vector3(a[0], a[1], a[2]);
const _q = () => new Quaternion();
const qx = a => _q().setFromAxisAngle(X, a), qy = a => _q().setFromAxisAngle(Y, a), qz = a => _q().setFromAxisAngle(Z, a);
const eul = (x, y, z) => _q().setFromEuler(new Euler(x, y, z, 'YXZ'));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ท่านิ้ว: index, middle, ring, pinky = [ข้อ1, ข้อ2, ข้อ3] (เรเดียน งอเข้าฝ่ามือ), thumb = [หุบใต้ฝ่ามือ, หุบข้าง, งอปลาย], sp = กางนิ้ว
export const HAND = {
  open: { f: [[.05, .06, .04], [.04, .05, .04], [.05, .06, .04], [.08, .08, .05]], th: [.05, -.05, .05], sp: .10 },
  relax: { f: [[.22, .30, .18], [.28, .36, .22], [.34, .42, .26], [.40, .46, .28]], th: [.30, .10, .20], sp: .03 },
  flat: { f: [[-.04, .02, .02], [-.04, .02, .02], [-.04, .02, .02], [-.02, .02, .02]], th: [.02, .10, .02], sp: .02 },
  press: { f: [[-.16, .10, .08], [-.18, .10, .08], [-.16, .10, .08], [-.12, .10, .08]], th: [.0, -.05, .05], sp: .12 },
  cup: { f: [[.42, .46, .30], [.44, .48, .32], [.46, .50, .32], [.50, .52, .34]], th: [.55, .05, .30], sp: .04 },
  hold: { f: [[.62, .72, .45], [.66, .76, .48], [.70, .80, .50], [.74, .82, .52]], th: [.85, .10, .45], sp: .03 },
  grip: { f: [[1.00, 1.18, .72], [1.08, 1.26, .78], [1.12, 1.30, .80], [1.12, 1.28, .80]], th: [1.02, .22, .72], sp: .0 },
  knife: { f: [[.72, .92, .46], [1.06, 1.24, .78], [1.12, 1.30, .80], [1.14, 1.28, .80]], th: [.92, .30, .42], sp: .0 },
  fist: { f: [[1.38, 1.52, .95], [1.42, 1.56, .95], [1.42, 1.56, .95], [1.38, 1.50, .95]], th: [1.15, .35, .85], sp: .0 },
  pinch: { f: [[.80, .66, .30], [.86, .74, .36], [.62, .70, .42], [.52, .62, .40]], th: [.92, .12, .20], sp: .03 },
  claw: { f: [[.52, .92, .50], [.52, .96, .52], [.54, .94, .52], [.56, .90, .50]], th: [.42, .20, .40], sp: .05 },
  point: { f: [[.02, .04, .02], [1.32, 1.46, .9], [1.36, 1.48, .9], [1.34, 1.42, .9]], th: [1.0, .32, .72], sp: .0 },
  thumbup: { f: [[1.38, 1.52, .95], [1.42, 1.56, .95], [1.42, 1.56, .95], [1.38, 1.50, .95]], th: [-.35, -.55, -.10], sp: .0 },
  ok: { f: [[.92, .86, .42], [.16, .14, .10], [.08, .10, .06], [.02, .08, .05]], th: [.92, .14, .30], sp: .12 },
  fork: { f: [[.55, .95, .50], [.86, 1.10, .62], [1.10, 1.26, .78], [1.12, 1.26, .78]], th: [.82, .25, .35], sp: .0 },
  tong: { f: [[.70, .52, .28], [.78, .58, .32], [.84, .66, .36], [.88, .70, .38]], th: [.75, .05, .12], sp: .02 },
};
const FN = ['index', 'middle', 'ring', 'pinky'];
const SPREAD = [1, .25, -.45, -1.1];

export function mixHand(a, b, t) {
  const A = typeof a === 'string' ? HAND[a] : a, B = typeof b === 'string' ? HAND[b] : b, m = (x, y) => x + (y - x) * t;
  return { f: A.f.map((r, i) => r.map((x, j) => m(x, B.f[i][j]))), th: A.th.map((x, i) => m(x, B.th[i])), sp: m(A.sp, B.sp) };
}

const poseOf = p => Array.isArray(p) ? mixHand(p[0], p[1], p[2]) : typeof p === 'string' ? HAND[p] : p;

// ---------------------------------------------------------------- สีหน้า
export const FACE = {
  calm: { open: 1, happy: 0, gx: 0, gy: 0, pupil: 1, sparkle: 0, squint: 0, mw: .60, mo: 0, ms: .55, mr: 0, teeth: 1, tongue: 1, bu: 0, bt: 0, pl: 0, pr: 0, blush: 0 },
  smile: { mw: .78, mo: 0, ms: .95, squint: .25, bu: .25 },
  happy: { mw: .84, mo: .62, ms: .55, squint: .20, bu: .45 },
  joy: { open: 0, happy: 1, mw: .92, mo: .95, ms: .50, bu: .8, blush: 1 },
  bliss: { open: 0, happy: 1, mw: .70, mo: 0, ms: 1.1, bu: .7, blush: 1 },
  wow: { open: 1.10, pupil: 1.16, sparkle: 1, mw: .40, mo: .72, mr: 1, ms: 0, bu: 1.1 },
  stars: { open: 1.10, pupil: 1.25, sparkle: 1, mw: .86, mo: .80, ms: .5, bu: 1.0, blush: .6 },
  focus: { open: .84, squint: .20, mw: .34, mo: 0, ms: -.10, bu: -.55, bt: .45 },
  tongue: { open: .9, squint: .25, mw: .42, mo: .20, ms: .8, bu: -.2, bt: .3, tongue: 1.6, teeth: 0 },
  sniff: { open: 0, happy: 0, mw: .50, mo: 0, ms: .9, bu: .7 },
  chew: { open: 1, mw: .46, mo: 0, ms: .25, bu: .3, pl: 1, pr: 1 },
  oh: { open: 1.05, mw: .26, mo: .42, mr: 1, ms: 0, bu: .7 },
};
export function mixFace(a, b, t) {
  const A = { ...FACE.calm, ...(typeof a === 'string' ? FACE[a] : a) }, B = { ...FACE.calm, ...(typeof b === 'string' ? FACE[b] : b) }, o = {};
  for (const k in A) o[k] = A[k] + ((B[k] ?? A[k]) - A[k]) * t;
  return o;
}

const EYE_GLSL = `
uniform vec4 uE1, uE2; uniform vec3 uIrisA, uIrisB, uLash;
float eTop( float xn ){ return 1.06*pow( max( 1.-pow( abs( xn ),2.3 ),0. ), 1./2.3 ); }
vec4 drawFace( vec2 uv ){
  float open = uE1.x, happy = uE1.y, side = uE2.z; vec2 q = ( uv*2.-1. )*vec2( 1.32,1.60 )*.90;
  float rx = .86, xn = clamp( q.x/rx, -1., 1. ), k = 1.-xn*xn; float aa = fwidth( q.y )*1.1+.004;
  float cl = mix( -.36-.26*k, -.34+.66*k, happy );
  float e0 = eTop( xn ), e1 = eTop( clamp( xn+.03, -1., 1. ) );
  float cl1; { float x1 = clamp( xn+.03,-1.,1. ), k1 = 1.-x1*x1; cl1 = mix( -.36-.26*k1, -.34+.66*k1, happy ); }
  float o1 = clamp( open, 0., 1.2 );
  float top = mix( cl, e0, o1 ), top1 = mix( cl1, e1, o1 );
  float bot = mix( cl, -e0*.98+uE2.w*.42*k, smoothstep( 0., .55, open ) );
  float inX = smoothstep( rx+aa, rx-aa, abs( q.x ) );
  float ins = smoothstep( -aa, aa, top-q.y )*smoothstep( -aa, aa, q.y-bot )*inX;
  vec3 col = mix( vec3( 1.,.985,.965 ), vec3( .74,.76,.88 ), smoothstep( top-.55, top, q.y )*.75 );
  vec2 ic = uE1.zw*vec2( .30,.34 )+vec2( -side*.05,-.03 ); vec2 p = q-ic; float pr = uE2.x; float d = length( p/vec2( .62,.76 )/mix( 1., pr, .5 ) );
  vec3 iris = mix( uIrisB, uIrisA, smoothstep( -.62, .40, p.y ) ); iris = mix( iris, uIrisA*.45, smoothstep( .74, 1., d ) );
  float pu = length( p/vec2( .30,.38 )/pr ); iris = mix( vec3( .035,.02,.018 ), iris, smoothstep( 1.-aa*3., 1.+aa*3., pu ) );
  iris += uIrisB*.55*smoothstep( .42, .0, length( ( p-vec2( 0.,-.44 ) )/vec2( .95,.62 ) ) );
  col = mix( col, iris, smoothstep( 1.+aa*1.6, 1.-aa*1.6, d ) );
  float sp = uE2.y; float h1 = length( ( p-vec2( -.20,.30 ) )/vec2( .205,.235 )/( 1.+.18*sp ) ), h2 = length( ( p-vec2( .23,-.34 ) )/vec2( .10,.115 )/( 1.+.35*sp ) );
  float hl = max( smoothstep( 1.+aa*5., 1.-aa*5., h1 ), .9*smoothstep( 1.+aa*9., 1.-aa*9., h2 ) );
  if( sp > 0. ){ vec2 s = abs( p-vec2( .24,.36 ) )/.23/sp; hl = max( hl, smoothstep( 1.08, .92, pow( s.x,.6 )+pow( s.y,.6 ) ) ); vec2 s2 = abs( p-vec2( -.26,-.30 ) )/.16/sp; hl = max( hl, smoothstep( 1.1, .9, pow( s2.x,.6 )+pow( s2.y,.6 ) ) ); }
  col = mix( col, vec3( 1.55 ), hl );
  float sl = ( top1-top )/( .03*rx ); float ox = q.x*side/rx; float th = mix( .072, .125, smoothstep( -.9, .9, ox ) );
  float dl = abs( q.y-top-.02 )/sqrt( 1.+min( sl*sl, 30. ) ); float ex = max( abs( q.x )-rx, 0. ); dl = length( vec2( dl, ex ) );
  float lash = smoothstep( th+aa, th-aa, dl )*step( abs( q.x ), rx+.14 );
  vec2 a = vec2( side*rx*.94, mix( cl, .10, clamp( open,0.,1. ) ) ), b = a+vec2( side*.27, .20*open+.02 ); vec2 pa = q-a, ba = b-a; float hh = clamp( dot( pa,ba )/dot( ba,ba ), 0., 1. );
  lash = max( lash, smoothstep( aa, -aa, length( pa-ba*hh )-mix( .095,.02,hh ) )*smoothstep( .25,.6,open ) );
  float low = smoothstep( .035+aa, .035-aa, abs( q.y-bot )/1.3 )*inX*smoothstep( .5,1.,open )*.45*step( abs( xn ), .93 );
  col = mix( col, uLash, max( lash, low ) );
  return vec4( col, max( max( ins, lash ), low ) );
}`;
const MOUTH_GLSL = `
uniform vec4 uM1, uM2;
vec4 drawFace( vec2 uv ){
  vec2 q = ( uv*2.-1. )*vec2( 1.72,1.24 )*.84-vec2( uM2.z, uM2.w ); float w = uM1.x, open = uM1.y, sm = uM1.z, rn = uM1.w; float xn = q.x/w, x2 = min( xn*xn,1. ); float aa = fwidth( q.y )*1.1+.004;
  float base = sm*.30*( x2-.40 ); float pr = pow( 1.-x2, mix( .62,.5,rn ) );
  float up = base+open*mix( .10,.62,rn )*pr, lo = base-open*mix( .92,.66,rn )*pr;
  float inX = smoothstep( w+aa, w-aa, abs( q.x ) ); float ins = smoothstep( -aa, aa, up-q.y )*smoothstep( -aa, aa, q.y-lo )*inX*step( .004, open );
  vec3 col = mix( vec3( .30,.045,.06 ), vec3( .46,.09,.10 ), smoothstep( lo, up, q.y ) );
  float tg = uM2.y; float yl = -open*mix( .92,.66,rn )-sm*.12; float dt = length( ( q-vec2( .02, yl+.10*open ) )/vec2( w*.62, .46*open*tg+.001 ) ); col = mix( col, vec3( .95,.44,.46 ), smoothstep( 1.+aa*3., 1.-aa*3., dt ) );
  float te = uM2.x*smoothstep( -aa, aa, q.y-( up-.20*min( open*1.4,1. ) ) )*step( abs( xn ), .90 ); col = mix( col, vec3( 1.,.985,.96 ), te*( 1.-rn ) );
  float sl = sm*.60*xn/w; float t = .058; float d1 = abs( q.y-up )/sqrt( 1.+sl*sl ), d2 = abs( q.y-lo )/sqrt( 1.+sl*sl ); float ex = max( abs( q.x )-w, 0. ); float st = min( length( vec2( d1,ex ) ), length( vec2( d2,ex ) ) );
  if( open > .02 ){ float R = length( vec2( xn, q.y > base ? ( q.y-base )/max( up-base,.03 ) : ( base-q.y )/max( base-lo,.03 ) ) ); }
  float ln = smoothstep( t+aa, t-aa, st )*step( abs( q.x ), w+.07 );
  vec2 c = vec2( abs( q.x )-w-.015, q.y-sm*.18-.02 ); float dm = smoothstep( .10*sm+aa, .10*sm-aa, abs( length( c-vec2( -.10,.0 ) )-.13 )+.05 )*step( 0., c.x )*step( .3, sm )*.0;
  col = mix( col, vec3( .42,.13,.10 ), max( ln, dm ) );
  return vec4( col, max( max( ins, ln ), dm ) );
}`;

function faceMaterial(kind, uniforms) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: kind === 'eye' ? .22 : .55, metalness: 0, envMapIntensity: kind === 'eye' ? .55 : 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.name = 'face_' + kind;
  m.defines = { ...m.defines, USE_UV: '', NO_RIM: '' };
  const extra = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + (kind === 'eye' ? EYE_GLSL : MOUTH_GLSL))
      .replace('#include <map_fragment>', 'vec4 fc = drawFace( vec2( vUv.x, 1.-vUv.y ) ); if( fc.a < .004 ) discard; diffuseColor = vec4( pow( fc.rgb, vec3( 2.2 ) ), fc.a );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*' + (kind === 'eye' ? '.22' : '.10') + ';');
  };
  extra.key = 'face_' + kind;
  return styleMaterial(m, extra);
}

const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export class Character {
  constructor(gltf, name = 'chef') {
    this.name = name;
    this.root = new THREE.Group();
    this.root.name = 'char_' + name;
    const model = skClone(gltf.scene);
    this.root.add(model);
    this.b = {}; this.m = {};
    model.traverse(o => {
      if (o.isBone) { o.name = o.name.replace(/_\d+$/, ''); this.b[o.name] = o; }      // GLTFLoader เติม _1 ถ้าชื่อซ้ำกับเมช
      else if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
        o.frustumCulled = false;
        // ชิ้นที่มีหลายวัสดุจะกลายเป็น group -> เก็บด้วยชื่อแม่
        const key = this.#partName(o, model);
        (this.m[key] ??= []).push(o);
      }
    });
    this.root.updateMatrixWorld(true);
    this.rq = {}; this.rp = {}; this.lq = {}; this.lp = {};
    for (const n in this.b) {
      const b = this.b[n];
      this.rq[n] = b.getWorldQuaternion(_q());
      this.rp[n] = b.getWorldPosition(new Vector3());
      this.lq[n] = b.quaternion.clone();
      this.lp[n] = b.position.clone();
    }
    this.L1 = this.rp.fore_L.distanceTo(this.rp.arm_L);
    this.L2 = this.rp.hand_L.distanceTo(this.rp.fore_L);
    this.#face();
    this.sockets = { L: new THREE.Group(), R: new THREE.Group(), head: new THREE.Group() };
    this.b.hand_L.add(this.sockets.L); this.b.hand_R.add(this.sockets.R); this.b.head.add(this.sockets.head);
    // ซ็อกเก็ตมือ: แกน +X = ทิศนิ้ว, +Y = หลังมือ, +Z = นิ้วโป้ง(ซ้าย)/ตรงข้าม(ขวา) จุดกำเนิดอยู่กลางอุ้งมือ
    for (const s of ['L', 'R']) {
      const B0 = s === 'L' ? _q() : qy(Math.PI);
      this.sockets[s].quaternion.copy(this.rq['hand_' + s].clone().invert().multiply(B0));
      this.sockets[s].position.copy(GRIP.clone().applyQuaternion(this.sockets[s].quaternion));
    }
    this.sockets.head.quaternion.copy(this.rq.head.clone().invert());
    this.reset(0);
    this.apply(0);
  }

  #partName(o, model) {
    let p = o;
    while (p.parent && p.parent !== model && !p.parent.isBone && p.parent.name !== 'rig') p = p.parent;
    return p.name.replace(/\.\d+$/, '');
  }

  #face() {
    const u = this.fu = {
      L: { uE1: { value: new THREE.Vector4(1, 0, 0, 0) }, uE2: { value: new THREE.Vector4(1, 0, 1, 0) } },
      R: { uE1: { value: new THREE.Vector4(1, 0, 0, 0) }, uE2: { value: new THREE.Vector4(1, 0, -1, 0) } },
      M: { uM1: { value: new THREE.Vector4(.6, 0, .5, 0) }, uM2: { value: new THREE.Vector4(1, 1, 0, 0) } },
      A: { uIrisA: { value: new THREE.Color(.24, .11, .055) }, uIrisB: { value: new THREE.Color(.66, .36, .17) }, uLash: { value: new THREE.Color(.17, .09, .075) } },
    };
    const set = (n, mat) => this.m[n]?.forEach(o => { o.material = mat; o.renderOrder = 5; o.castShadow = false; });
    set('eye_L', faceMaterial('eye', { ...u.L, ...u.A }));
    set('eye_R', faceMaterial('eye', { ...u.R, ...u.A }));
    set('mouth', faceMaterial('mouth', u.M));
    this.brow = {};
    for (const s of ['L', 'R']) {
      const o = this.m['brow_' + s]?.[0];
      if (!o) continue;
      let p = o;
      while (p.parent && !p.parent.isBone) p = p.parent;
      this.brow[s] = { o: p, p: p.position.clone(), q: p.quaternion.clone() };
    }
  }

  eyeColor(a, b) { this.fu.A.uIrisA.value.set(a); this.fu.A.uIrisB.value.set(b); return this; }

  show(part, on = true) { this.m[part]?.forEach(o => o.visible = on); return this; }

  /** ค่าเริ่มต้นของเฟรม */
  reset(t = 0) {
    this.t = t;
    this.visible = true;
    for (const n in this.m) for (const o of this.m[n]) o.visible = true;     // show() มีผลแค่เฟรมนี้
    this.p = {
      x: 0, y: 0, z: 0, ry: 0, scale: 1,
      hx: 0, hy: 0, hz: 0,                    // เลื่อนสะโพก
      hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
      look: null, lookW: 1, breathe: 1, seed: 0,
      L: { fk: [.0, .16, .22], pose: 'relax' }, R: { fk: [.0, .16, .22], pose: 'relax' },
      legs: null, walk: null, sit: 0,
      face: { ...FACE.calm }, blink: true, squash: 0, fpv: false,
    };
    return this;
  }

  at(x, y, z, ry = 0) { Object.assign(this.p, { x, y, z, ry }); return this; }
  body(o) { Object.assign(this.p, o); return this; }
  lookAt(p, w = 1) { this.p.look = v3(p); this.p.lookW = w; return this; }
  face(f, f2, k) { this.p.face = f2 !== undefined ? mixFace(f, f2, k) : mixFace(f, f, 0); return this; }
  walk(phase, amp = 1) { this.p.walk = { phase, amp }; return this; }
  /** มือไปที่จุดโลก: p จุดอุ้งมือ, f ทิศนิ้ว, d ทิศที่ฝ่ามือหันไป */
  hand(side, o) { Object.assign(this.p[side], { ik: true }, o); return this; }
  /** เก็บท่ามือที่เพิ่งสั่งไว้ แล้วล้างเพื่อสั่งท่าใหม่: const a = ch.snap('R'); ch.hand('R', ท่าใหม่); ch.ease('R', a, k)  → k 0 = ท่าเดิม, 1 = ท่าใหม่ */
  snap(side) { const a = this.p[side]; this.p[side] = { fk: [.0, .16, .22], pose: 'relax', lock: a.lock, size: a.size }; return a; }
  /** ล็อกท่านิ้ว (และย่อมือ) ทั้งเฟรม ไม่ว่าจะสั่งมือท่าไหน เช่น ตอนใส่ถุงมือกันร้อน */
  lockFingers(side, pose, size = 1) { this.p[side].lock = pose; this.p[side].size = size; return this; }
  ease(side, from, k) { if (k < 1) this.p[side].mix = { from, k: clamp(k, 0, 1) }; return this; }
  arm(side, swing, out = .16, elbow = .22, pose) { this.p[side] = { fk: [swing, out, elbow], pose: pose ?? this.p[side].pose, lock: this.p[side].lock, size: this.p[side].size }; return this; }
  /** แปลงพิกัดในตัวละคร -> โลก */
  local(x, y, z) { const p = this.p, c = Math.cos(p.ry), s = Math.sin(p.ry), k = p.scale; return new Vector3(p.x + (x * c + z * s) * k, p.y + y * k, p.z + (-x * s + z * c) * k); }
  dir(x, y, z) { const c = Math.cos(this.p.ry), s = Math.sin(this.p.ry); return new Vector3(x * c + z * s, y, -x * s + z * c); }

  /** ตำแหน่งปากในโลก ณ ท่าที่สั่งไว้แล้ว (เรียกหลังสั่งตัว/หัว) */
  mouth(up = 0, out = 0) {
    const f = { ...this.p.face }; this.apply(); this.p.face = f; const H = this.b.head, q = H.getWorldQuaternion(_q()).multiply(this.rq.head.clone().invert());
    return new Vector3(0, .125 + up, .201 + out).multiplyScalar(this.p.scale).applyQuaternion(q).add(H.getWorldPosition(new Vector3()));
  }

  #set(n, q) {
    const b = this.b[n], pq = b.parent.isBone ? this.rq[b.parent.name] : _q();
    b.quaternion.copy(pq.clone().invert().multiply(q).multiply(this.rq[n]));
  }
  #off(n, v) {
    const b = this.b[n], pq = b.parent.isBone ? this.rq[b.parent.name] : _q();
    b.position.copy(this.lp[n]).add(v.applyQuaternion(pq.clone().invert()));
  }

  apply() {
    const p = this.p, t = this.t, B = this.b;
    this.root.visible = this.visible;
    if (!this.visible) return this;
    const br = Math.sin(t * 2.1 + p.seed) * .5 + .5;
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.set(0, p.ry, 0);
    this.root.scale.set(p.scale * (1 + p.squash * .5), p.scale * (1 - p.squash), p.scale * (1 + p.squash * .5));
    let hy = p.hy, hz = p.hz, hx = p.hx, hips = [...p.hips], chest = [...p.chest];
    const leg = { L: [0, 0, 0], R: [0, 0, 0] };
    if (p.walk) {
      const { phase, amp } = p.walk, s = Math.sin(phase), c = Math.cos(phase);
      hy += (Math.abs(Math.cos(phase)) - .72) * .026 * amp;
      hx += s * .010 * amp; hips[2] += -c * .030 * amp; hips[1] += s * .10 * amp; chest[1] += -s * .17 * amp; hips[0] += .03 * amp;
      for (const [k, o] of [['L', 0], ['R', Math.PI]]) {
        const a = phase + o, sw = Math.sin(a);
        leg[k] = [sw * .62 * amp, Math.max(0, Math.sin(a + 2.15)) * 1.05 * amp + .06, -Math.max(0, -sw) * .25 * amp + Math.max(0, sw) * .28 * amp];
        const swing = q => q.ik ? q : { ...q, fk: [-sw * .72 * amp + q.fk[0], q.fk[1], .45 * amp + q.fk[2]] };
        p[k] = swing(p[k]); if (p[k].mix) p[k].mix = { ...p[k].mix, from: swing(p[k].mix.from) };
      }
    }
    if (p.legs) { leg.L = p.legs.L ?? leg.L; leg.R = p.legs.R ?? leg.R; }
    if (p.sit) { const k = p.sit; for (const s of ['L', 'R']) leg[s] = [1.46 * k, 1.42 * k, .05 * k]; hy -= .055 * k; }
    this.#off('hips', new Vector3(hx, hy, hz));
    this.#set('hips', eul(...hips));
    this.#set('spine', eul(...p.spine));
    this.#set('chest', eul(chest[0] + br * .012 * p.breathe, chest[1], chest[2]));
    for (const s of ['L', 'R']) {
      const [h, k, f] = leg[s];
      this.#set('leg_' + s, qx(-h).multiply(qz((s === 'L' ? 1 : -1) * .02)));
      this.#set('shin_' + s, qx(k));
      this.#set('foot_' + s, qx(-f + (p.walk ? 0 : h - k) * (p.sit ? 0 : 1)));
    }
    // คอ+หัว มองเป้า
    this.root.updateMatrixWorld(true);
    let hr = [...p.head], nr = [...p.neck];
    if (p.look) {
      const o = B.head.getWorldPosition(new Vector3()).add(new Vector3(0, .24 * p.scale, 0));
      const q = B.chest.getWorldQuaternion(_q()).multiply(this.rq.chest.clone().invert()).invert();
      const d = p.look.clone().sub(o).applyQuaternion(q);
      const yaw = clamp(Math.atan2(d.x, d.z), -1.25, 1.25), pit = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -.75, .80);
      hr[1] += yaw * .72 * p.lookW; nr[1] += yaw * .22 * p.lookW; hr[0] += pit * .66 * p.lookW; nr[0] += pit * .22 * p.lookW;
      p.face.gx += clamp(yaw * .35, -.5, .5) * p.lookW; p.face.gy += clamp(-pit * .55, -.7, .7) * p.lookW;
    }
    this.#set('neck', eul(...nr)); this.#set('head', eul(...hr));
    this.root.updateMatrixWorld(true);
    for (const s of ['L', 'R']) this.#arm(s);
    this.#applyFace();
    this.root.updateMatrixWorld(true);
    return this;
  }

  #arm(side) {
    const s = side === 'L' ? 1 : -1, a = this.p[side], B = this.b, arm = B['arm_' + side], fore = B['fore_' + side], hand = B['hand_' + side], k = this.p.scale;
    fore.position.copy(this.lp['fore_' + side]); hand.position.copy(this.lp['hand_' + side]); arm.position.copy(this.lp['arm_' + side]); hand.scale.setScalar(a.size ?? 1);
    const loose = g => {
      const [sw, out, el] = g.fk;
      this.#set('arm_' + side, qx(-sw).multiply(qz(-s * (Math.PI / 2 - out))));
      this.#set('fore_' + side, qy(-s * el));
      this.#set('hand_' + side, g.wrist ? eul(...g.wrist) : _q());
    };
    if (!a.ik && !a.mix) { loose(a); this.#fingers(side, a.pose); return; }
    const B0 = s > 0 ? _q() : qy(Math.PI);
    // เป้ามือ: q ทิศมือ, w ข้อมือ, pole ทิศศอก (ท่าปล่อยแขนก็แปลงเป็นเป้าได้ จึงผสมกับท่าอื่นได้)
    const goal = g => {
      if (!g.ik) {
        loose(g); arm.updateWorldMatrix(false, true); const s0 = arm.getWorldPosition(new Vector3()), w = hand.getWorldPosition(new Vector3()), pole = fore.getWorldPosition(new Vector3()).sub(s0), n = w.clone().sub(s0).normalize(); pole.addScaledVector(n, -pole.dot(n));
        return { q: hand.getWorldQuaternion(_q()).multiply(this.rq['hand_' + side].clone().invert()).multiply(B0), w, pole: pole.length() > .004 * k ? pole : this.dir(s * .75, -.70, -.25) };
      }
      const F = v3(g.f ?? [0, 0, 1]).normalize(), D = v3(g.d ?? [0, -1, 0]); D.addScaledVector(F, -D.dot(F)).normalize();
      const N = D.clone().negate(), q = _q().setFromRotationMatrix(new Matrix4().makeBasis(F, N, new Vector3().crossVectors(F, N)));
      const an = g.anchor === 'tip' ? TIP : g.anchor === 'wrist' ? ZERO : g.anchor === 'palm' ? PALM : GRIP;
      return { q, w: v3(g.p).sub(an.clone().multiplyScalar(k).applyQuaternion(q)), pole: g.pole ? v3(g.pole) : this.dir(s * .75, -.70, -.25) };
    };
    const G = goal(a); let fing = a.pose;
    if (a.mix) { const o = goal(a.mix.from), m = a.mix.k; G.q = o.q.slerp(G.q, m); G.w = o.w.lerp(G.w, m); G.pole = o.pole.normalize().lerp(G.pole.normalize(), m); fing = mixHand(poseOf(a.mix.from.pose), poseOf(a.pose), m); }
    const B1 = G.q, W = G.w, U = new Vector3(0, 1, 0).applyQuaternion(B1), T3 = new Vector3(0, 0, 1).applyQuaternion(B1);
    const Dh = B1.clone().multiply(B0.clone().invert());
    // ไหล่ขยับช่วยเอื้อม
    const S = arm.getWorldPosition(new Vector3());
    let L1 = this.L1 * k, L2 = this.L2 * k;
    let d = W.distanceTo(S);
    const reach = (L1 + L2) * .985;
    if (d > reach) {
      const e = Math.min(d - reach, .07 * k), mv = W.clone().sub(S).setLength(e);
      const pq = arm.parent.getWorldQuaternion(_q()).invert();
      arm.position.add(mv.clone().applyQuaternion(pq).divideScalar(k)); S.add(mv); d = W.distanceTo(S);
    }
    const st = Math.max(1, d / reach);
    if (st > 1) { fore.position.multiplyScalar(st); hand.position.multiplyScalar(st); L1 *= st; L2 *= st; }
    const dir = W.clone().sub(S).normalize();
    const pole = G.pole;
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const x = clamp((L1 * L1 - L2 * L2 + d * d) / (2 * d), -L1, L1), h = Math.sqrt(Math.max(L1 * L1 - x * x, 0));
    const E = S.clone().addScaledVector(dir, x).addScaledVector(pole, h);
    const f = W.clone().sub(E).normalize(), e = E.clone().sub(S).normalize();
    // แขนล่างหมุนตามหลังมือ ไม่ให้ข้อมือบิดเป็นลูกอม
    let u = U.clone(); u.addScaledVector(f, -u.dot(f));
    if (u.lengthSq() < .05) { u = T3.clone(); u.addScaledVector(f, -u.dot(f)); }
    u.normalize();
    const A0 = new Vector3(s, 0, 0);
    const R0 = _q().setFromRotationMatrix(new Matrix4().makeBasis(A0, Y, new Vector3().crossVectors(A0, Y)));
    const Df = _q().setFromRotationMatrix(new Matrix4().makeBasis(f, u, new Vector3().crossVectors(f, u))).multiply(R0.invert());
    const Da = _q().setFromUnitVectors(f, e).multiply(Df);
    const wa = Da.clone().multiply(this.rq['arm_' + side]), wf = Df.clone().multiply(this.rq['fore_' + side]), wh = Dh.clone().multiply(this.rq['hand_' + side]);
    arm.quaternion.copy(arm.parent.getWorldQuaternion(_q()).invert().multiply(wa));
    fore.quaternion.copy(wa.clone().invert().multiply(wf));
    hand.quaternion.copy(wf.clone().invert().multiply(wh));
    this.#fingers(side, fing);
  }

  #fingers(side, pose) {
    const s = side === 'L' ? 1 : -1, P = poseOf(this.p[side].lock ?? pose);
    if (!P) return;
    FN.forEach((n, i) => {
      const c = P.f[i];
      this.#set(`${n}1_${side}`, qy(s * SPREAD[i] * P.sp).multiply(qz(-s * c[0])));
      this.#set(`${n}2_${side}`, qz(-s * c[1])); this.#set(`${n}3_${side}`, qz(-s * c[2]));
    });
    const [op, ad, cu] = P.th;
    // นิ้วโป้ง: หุบลงใต้ฝ่ามือ (รอบแกนแขน) แล้วงอเข้าหานิ้วชี้
    this.#set(`thumb1_${side}`, qx(op * .95).multiply(qy(-s * (-.55 * op - ad))));
    const ax = new Vector3(s * .35, .25, .62).normalize();
    const flex = a => _q().setFromAxisAngle(new Vector3(s * .30, -.35 * 1, .10).normalize(), -a * s * -1);
    this.#set(`thumb2_${side}`, qy(s * cu * .8).multiply(qz(-s * cu * .35))); this.#set(`thumb3_${side}`, qy(s * cu * .7).multiply(qz(-s * cu * .25)));
  }

  #applyFace() {
    const f = this.p.face, t = this.t;
    let open = f.open;
    if (this.p.blink && f.open > .3) {
      const T = 2.7, i = Math.floor((t + this.p.seed) / T), o = (i + .2 + .6 * hash(i + this.p.seed)) * T, d = Math.abs(t + this.p.seed - o);
      open *= clamp((d - .035) / .075, 0, 1);
    }
    for (const s of ['L', 'R']) {
      const wk = f['wink' + s] ?? 0; this.fu[s].uE1.value.set(open * (1 - wk), Math.max(f.happy, wk), clamp(f.gx, -1, 1), clamp(f.gy, -1, 1));
      this.fu[s].uE2.value.set(f.pupil, f.sparkle, s === 'L' ? 1 : -1, f.squint);
      const b = this.brow[s];
      if (b) {
        const k = s === 'L' ? 1 : -1, pq = this.rq.head.clone().invert();
        b.o.position.copy(b.p).add(new Vector3(-k * f.bt * .010, f.bu * .020 - f.bt * .006, 0).applyQuaternion(pq));
        b.o.quaternion.copy(pq.clone().multiply(qz(k * (f.bt * .42 + f.bu * .05))).multiply(pq.clone().invert()).multiply(b.q));
      }
    }
    this.fu.M.uM1.value.set(f.mw, f.mo, f.ms, f.mr);
    this.fu.M.uM2.value.set(f.teeth, f.tongue, f.mx ?? 0, f.my ?? 0);
    this.m.headm?.forEach(o => { const d = o.morphTargetDictionary, i = o.morphTargetInfluences; if (d && i) { if ('puffL' in d) i[d.puffL] = f.pl; if ('puffR' in d) i[d.puffR] = f.pr; } });
  }

  /** ตำแหน่งตาในโลก (ใช้กับกล้องมุมมองบุคคลที่หนึ่ง) */
  eye(fwd = .12, up = .25) {
    const q = this.b.head.getWorldQuaternion(_q()).multiply(this.rq.head.clone().invert());
    return this.b.head.getWorldPosition(new Vector3()).add(new Vector3(0, up, fwd).multiplyScalar(this.p.scale).applyQuaternion(q));
  }
}
const GRIP = new Vector3(.084, -.032, 0), TIP = new Vector3(.150, -.022, 0), PALM = new Vector3(.060, -.022, 0), ZERO = new Vector3();
export { GRIP, TIP, PALM };
