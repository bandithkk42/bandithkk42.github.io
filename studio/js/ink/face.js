// หน้าอนิเมะวาดสดทุกเฟรม: ตา คิ้ว จมูก ปาก แก้มแดง วาดเป็นเส้นบนผืนผ้าใบแล้วแปะบนหัวที่ปั้นไว้
// หน่วยเป็นมิลลิเมตรบนผิวหน้า: x = ระยะโค้งจากกลางหน้า (+ = ซ้ายของตัวละคร), y = สูงจากระดับตา
import * as THREE from 'three';

export const FACE_UV = { half: 105, lo: -80, hi: 46, R: 75, yc: 8 };          // ต้องตรงกับ ink_body.py
const S = 8, W = FACE_UV.half * 2 * S, H = (FACE_UV.hi - FACE_UV.lo) * S;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/** สีหน้า: b หลับตา, sm ตายิ้ม (โค้งขึ้น), wd ตาโต, gx gy มอง, by ba คิ้วสูง/เฉียง, o ปากอ้า, w กว้าง, s ยิ้ม, t ฟัน, r ปากกลม, bl แก้มแดง, ch เคี้ยว(แก้มตุ่ย) */
const Z = { b: 0, sm: 0, wd: 0, gx: 0, gy: 0, by: 0, ba: 0, o: 0, w: 1, s: .35, t: 1, r: 0, bl: .55, ch: 0, tr: 0 };
export const FACES = {
  calm: {}, smile: { s: .85, w: 1.12, bl: .75, b: .06 }, happy: { o: .62, s: 1, w: 1.22, bl: .9, by: 2, wd: .1 }, joy: { b: 1, sm: 1, o: .12, s: 1.05, w: 1.2, bl: 1, by: 2.4, t: 1 }, laugh: { b: 1, sm: 1, o: .7, s: 1, w: 1.2, bl: 1, by: 3 },
  focus: { b: .22, gy: -.55, s: .22, w: .92, ba: -.25, bl: .5 }, down: { b: .34, gy: -.8, s: .45, w: 1, bl: .55 }, surprise: { wd: 1, o: .42, r: .8, w: .72, s: .1, by: 5, bl: .7, t: .3 }, wow: { wd: .8, o: .55, s: .7, w: 1.05, by: 4.5, bl: 1 },
  smell: { b: 1, sm: .15, s: .7, w: 1.02, bl: .85, by: 1.6 }, blow: { b: .3, gy: -.5, o: .12, r: 1, w: .45, s: 0, bl: .7, ch: .5, t: 0 }, bite: { b: .30, gy: -.7, o: .85, s: .3, w: 1.0, r: .35, bl: .7, by: 1.5 }, chew: { b: .12, s: .55, w: .86, ch: 1, bl: .9 }, savor: { b: 1, sm: .8, s: .9, w: .95, ch: .8, bl: 1, by: 3 },
};
const full = f => ({ ...Z, ...(typeof f === 'string' ? FACES[f] ?? {} : Array.isArray(f) ? mixF(f[0], f[1], f[2]) : f ?? {}) });
function mixF(a, b, k) { a = full(a); b = full(b); const o = {}; for (const n in Z) o[n] = lerp(a[n], b[n], k); return o; }

const bz = (p, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]]; };
const pts = (p, n = 22, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => bz(p, a + (b - a) * i / n));
const mixC = (a, b, k) => a.map((q, i) => [lerp(q[0], b[i][0], k), lerp(q[1], b[i][1], k)]);
/** เส้นหมึกหนาไม่เท่ากัน: th(t) = ความหนา, off = ระยะเลื่อนตั้งฉาก (บวก = ด้านซ้ายของทิศเดิน) */
function brush(g, P, th, one = 0) {
  const n = P.length, A = [], B = []; for (let i = 0; i < n; i++) { const p = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, w = th(i / (n - 1)); const a = one ? w : w / 2, b = one ? 0 : w / 2; A.push([P[i][0] + nx * a, P[i][1] + ny * a]); B.push([P[i][0] - nx * b, P[i][1] - ny * b]); }
  g.beginPath(); A.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); for (let i = n - 1; i >= 0; i--) g.lineTo(...B[i]); g.closePath(); g.fill();
}
const taper = (w, a = .18, b = .25) => t => w * Math.min(1, sst(0, a, t) + .08) * Math.min(1, 1 - sst(1 - b, 1, t) + .08);

export class FaceKit {
  /** opt: { iris, irisLo, brow, lip, lash, skinLine, blush, old (ริ้วรอย 0-1), eye (ขนาดตา), browW, stubble } */
  constructor(opt = {}) {
    this.o = { iris: ['#1a0f0e', '#33221e', '#7a5a4d'], brow: '#2a1a18', lip: '#e88f86', lipK: 1, lash: '#170c0c', crease: '#a26f58', blush: '240,128,104', old: 0, eye: 1, browW: 1, lashK: 1, ...opt };
    this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.premultiplyAlpha = true; this.tex.flipY = false; this.tex.anisotropy = 8; this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping; this.key = '';
  }
  mix(a, b, k) { return k ? mixF(a, b, k) : full(a); }
  /** เรียกก่อนวาดเฟรม: f = สีหน้า, gaze = [x,y] จากการหันมอง, yaw = มุมกล้องเทียบหน้า (เรเดียน) */
  draw(f, gaze = [0, 0], blink = 0, yaw = 0) {
    f = full(f); const k = JSON.stringify([f, gaze, blink, yaw].map(x => typeof x === 'number' ? x.toFixed(3) : x)); if (k === this.key) return; this.key = k;
    const g = this.g, O = this.o; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(S, 0, 0, -S, FACE_UV.half * S, FACE_UV.hi * S); g.lineCap = g.lineJoin = 'round';
    const lifted = f.sm * f.b * 1.5 + f.o * .6;
    // แก้มแดง
    for (const s of [-1, 1]) { g.save(); g.translate(s * 43, -23 + lifted); g.scale(1, .66); const r = 19, G = g.createRadialGradient(0, 0, 1, 0, 0, r); G.addColorStop(0, `rgba(${O.blush},${.42 * f.bl})`); G.addColorStop(.55, `rgba(${O.blush},${.24 * f.bl})`); G.addColorStop(1, `rgba(${O.blush},0)`); g.fillStyle = G; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); }
    for (const s of [-1, 1]) this.#eye(g, s, f, gaze, blink);
    this.#nose(g, yaw); this.#mouth(g, f); if (O.stubble) this.#stubble(g, O.stubble); if (O.old) this.#age(g, f, O.old);
    this.tex.needsUpdate = true;
  }

  #eye(g, s, f, gz, blink) {
    const O = this.o, E = O.eye * 1.09, b = Math.max(f.b, blink), sm = f.sm, wd = f.wd; g.save(); g.translate(s * 32.4, -.4); g.scale(s * E, E);
    const N = O.lids;      // ตาเรียวแบบคลิปตัวอย่าง: เปลือกตาคลุมขอบบนของม่านตา เห็นตาขาวน้อย
    const up0 = N ? [[-16.4, -4.6], [-11.5, 7.4 + wd * 4], [4.5, 12.6 + wd * 5], [17.4, 1.2]] : [[-16.6, -4.2], [-12.5, 11.5 + wd * 2], [5, 18.2 + wd * 2.4], [17.2, .8]], lo0 = N ? [[-15.4, -5.4], [-9, -12.4 - wd * 2], [9, -12.8 - wd * 2], [16.4, -.4]] : [[-15.6, -5.2], [-9, -14.8 - wd], [9.5, -15 - wd], [16.4, -.6]];
    const shut = mixC([[-16, -5.6], [-8, -11.6], [7.5, -12.2], [17.6, -3.4]], [[-16.4, -7.2], [-9, 3.2], [6, 5.6], [18, -.6]], sm);
    const up = mixC(up0, shut, sst(0, 1, b)), lo = mixC(lo0, shut, sst(.55, 1, b)), U_ = pts(up), L_ = pts(lo), open = 1 - sst(.80, .96, b);
    if (open > .01) {
      g.save(); g.globalAlpha = open; g.beginPath(); U_.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); for (let i = L_.length - 1; i >= 0; i--) g.lineTo(...L_[i]); g.closePath(); g.fillStyle = '#fbf5f2'; g.fill(); g.clip();
      // ม่านตา
      const gx = (clamp(f.gx + gz[0], -1, 1) * 8.2) * s, gy = clamp(f.gy + gz[1], -1, 1) * (N ? 4 : 5.5) + (N ? -.8 + wd * .8 : .4), rx = (N ? 8.5 : 8.7) - wd * .4, ry = (N ? 9.8 : 11.6) - wd * .5; g.save(); g.translate(gx + (s > 0 ? -.6 : -.6), gy);
      const G = g.createLinearGradient(0, ry, 0, -ry); G.addColorStop(0, O.iris[0]); G.addColorStop(.48, O.iris[1]); G.addColorStop(1, O.iris[2]); g.fillStyle = G; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.strokeStyle = O.iris[0]; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = 'rgba(12,6,6,.92)'; g.beginPath(); g.ellipse(0, .8, 3.6, 5.2, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,225,205,.16)'; g.beginPath(); g.ellipse(0, -7.2, 5.4, 2.9, 0, 0, 7); g.fill();
      // แสงในตา (ข้างเดียวกันทั้งสองตา)
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-2.9 * s, 5.4, 2.6, 3.5, .25 * s, 0, 7); g.fill(); g.globalAlpha = .75 * open; g.beginPath(); g.ellipse(3.2 * s, -4.6, 1.25, 1.6, 0, 0, 7); g.fill(); g.restore();
      // เงาเปลือกตาบนตาขาว
      g.globalAlpha = open * (N ? .42 : .55); g.fillStyle = '#8f7f8c'; brush(g, U_, t => (N ? -3.2 : -4.4) * Math.sin(Math.PI * clamp(t, .04, .96)), 1); g.restore();
    }
    g.fillStyle = O.lash;
    // ขอบตาล่าง
    g.globalAlpha = open * .75; brush(g, pts(lo, 10, .62, 1), taper(.95, .7, .05)); g.globalAlpha = open * .5; brush(g, pts(lo, 8, .30, .52), taper(.6)); g.globalAlpha = 1;
    // ขนตาบน + หางตา
    const lk = O.lashK, thick = t => (.9 + 2.7 * sst(.0, .55, t) - .7 * sst(.8, 1, t)) * lk; brush(g, U_, thick, 1);
    const spike = (t, dx, dy, w) => { const p = bz(up, t), q = bz(up, Math.min(1, t + w)), m = bz(up, Math.max(0, t - w)); g.beginPath(); g.moveTo(...m); g.quadraticCurveTo(p[0] + dx * .55, p[1] + dy * .25, p[0] + dx, p[1] + dy); g.quadraticCurveTo(q[0] + dx * .2, q[1], q[0], q[1] - .6); g.closePath(); g.fill(); };
    const dn = b > .5 ? -.35 + sm * .5 : 0; if (lk > .5) { spike(.965, 6.2, 1.9 + dn * 3, .10); spike(.90, 5.6, 4.6 + dn * 2, .055); spike(.80, 4.1, 5.0 + dn * 2, .035); brush(g, [[17.0, .9 + (up[3][1] - .8)], [17.9, -1.2 + (up[3][1] - .8)], [18.3, -3.4 + (up[3][1] - .8)]], taper(1.5 * open, .01, .8)); }
    // รอยพับเปลือกตา
    g.fillStyle = O.crease; const cr = pts(up, 14, .10, .84).map(([x, y], i) => [x - .2, y + 4.9 - 1.6 * b + (i / 14 - .5) ** 2 * -2.4]); g.globalAlpha = .85; brush(g, cr, taper(.95, .4, .5)); g.globalAlpha = 1; g.restore();
    // คิ้ว
    g.save(); g.translate(s * 32.4, f.by + (N ? -1.4 : .8)); g.scale(s, 1); g.fillStyle = O.brow; const a = f.ba * 6; brush(g, pts([[-16.5, 21.2 + a], [-6, 27.4 + a * .5], [9, 27.6], [21, 20.2 - a * .3]]), t => O.browW * (.5 + 2.0 * sst(0, .3, t)) * (1 - .82 * sst(.45, 1, t))); g.restore();
  }

  #nose(g, yaw) {
    const O = this.o, a = Math.abs(yaw), s = yaw > 0 ? -1 : 1, k = sst(.12, .5, a), v = 1 - sst(.95, 1.25, a); if (v <= 0) return; g.fillStyle = '#7d4a3a'; g.globalAlpha = v * .95;
    // มองตรง: ขีดเงาเล็ก ๆ ใต้จมูก, มองเฉียง: เส้นสันจมูกฝั่งไกล
    const P = mixC([[4.6, -21.5], [6.6, -25.5], [5.4, -29.6], [1.6, -31.2]], [[1.6, -10], [3.4, -17], [7.6, -25.5], [2.2, -31.4]], k).map(([x, y]) => [x * s, y]); brush(g, pts(P), taper(1.15, .45, .3)); g.globalAlpha = 1;
  }

  #mouth(g, f) {
    const O = this.o, ch = f.ch; g.save(); g.translate(0, -52.6 + ch * .4); const w = 14.2 * f.w * lerp(1, .55, f.r * Math.min(1, f.o * 2 + .4)), cl = f.s * 3.6 * (1 - f.r * .8), op = f.o * 17, tr = f.tr * 2;
    const c0 = [-w + tr, cl], c1 = [w + tr, cl], ue = [c0, [-w * .42, -.9 + f.r * op * .42 + cl * .10], [w * .42, -.9 + f.r * op * .42 + cl * .10], c1], le = [c0, [-w * .72, -1.4 - op * 1.18], [w * .72, -1.4 - op * 1.18], c1];
    const Ue = pts(ue), Le = pts(le), openK = sst(.03, .10, f.o), soft = (y, h, al) => { const G = g.createLinearGradient(0, y + h, 0, y - h); G.addColorStop(0, `rgba(226,128,118,${al})`); G.addColorStop(1, `rgba(232,140,130,${al * .25})`); return G; };
    // ริมฝีปาก
    const lip = O.lipK; g.globalAlpha = .62 * lip; g.fillStyle = O.lip; brush(g, Ue, t => (2.3 - .5 * Math.exp(-(((t - .5) / .06) ** 2))) * Math.sin(Math.PI * clamp(t, .02, .98)) ** .8, 1);
    g.globalAlpha = .85 * lip; g.fillStyle = O.lip; brush(g, pts(le, 22, .06, .94), t => -(4.3 + f.r * .5) * Math.sin(Math.PI * t) ** 1.1, 1); g.globalAlpha = .5 * lip; g.fillStyle = '#fff2ec'; brush(g, pts(le, 12, .40, .60).map(([x, y]) => [x, y - 2.2]), taper(.9, .4, .4)); g.globalAlpha = 1;
    if (openK > 0) {
      g.save(); g.globalAlpha = openK; g.beginPath(); Ue.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); for (let i = Le.length - 1; i >= 0; i--) g.lineTo(...Le[i]); g.closePath(); g.fillStyle = '#5a2022'; g.fill(); g.clip();
      g.fillStyle = '#d96f69'; g.beginPath(); g.ellipse(tr, -1.4 - op * .98, w * .78, op * .52 + 1, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,190,180,.35)'; g.beginPath(); g.ellipse(tr, -op * .72, w * .4, op * .10, 0, 0, 7); g.fill();
      if (f.t > .05) { g.fillStyle = '#fdf8f3'; g.beginPath(); const th = 1.4 + op * .26 * f.t; Ue.forEach(([x, y], i) => i ? g.lineTo(x, y + .5) : g.moveTo(x, y + .5)); for (let i = Ue.length - 1; i >= 0; i--) { const t = i / (Ue.length - 1); g.lineTo(Ue[i][0], Ue[i][1] - th * Math.sin(Math.PI * clamp(t, 0, 1)) ** .5); } g.closePath(); g.fill(); } g.restore();
      g.fillStyle = '#8a3a36'; g.globalAlpha = openK; brush(g, Le, taper(.95, .1, .1)); g.globalAlpha = 1;
    }
    g.fillStyle = '#4a1f1b'; brush(g, Ue, t => 1.0 + .75 * (Math.abs(t - .5) * 2) ** 5 - .25 * Math.exp(-(((t - .5) / .2) ** 2)));
    for (const s of [-1, 1]) brush(g, [[s * (w - .6) + tr, cl - .4], [s * (w + .8) + tr, cl + .5], [s * (w + 1.7) + tr, cl + 1.6]], taper(1.2, .01, .8));
    g.fillStyle = '#c4836c'; const by = -1.4 - op * .92 - 8.4; g.globalAlpha = .9; brush(g, pts([[-4.6, by + .4], [-2, by - .5], [2, by - .5], [4.6, by + .4]], 10), taper(1.1, .5, .5)); g.globalAlpha = 1; g.restore();
    if (ch > .05) { g.fillStyle = '#b87a62'; g.globalAlpha = ch * .6; brush(g, pts([[23, -44], [27, -48], [27, -54], [24, -58]], 10), taper(.9, .5, .5)); g.globalAlpha = 1; }
  }

  /** เคราสั้น ๆ รอบปากกับคาง */
  #stubble(g, k) {
    const h = n => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); }; g.fillStyle = '#5a4038';
    for (let i = 0; i < 300; i++) { const a = h(i) * 2 - 1, y = -34 - 40 * h(i + 500), x = a * (y > -48 ? 27 : 34), d = Math.hypot(x / 21, (y + 53) / 8.5); if (d < 1.12 || (y > -42 && Math.abs(x) < 3)) continue; const e = Math.min(1, (d - 1.12) * 2) * (1 - sst(24, 36, Math.abs(x))) * (1 - sst(-64, -76, y)); g.globalAlpha = .55 * k * e; const w = .55 + .4 * h(i + 900); g.save(); g.translate(x, y); g.rotate(a * .7 + h(i + 77) * .6 - .3); g.fillRect(-w / 2, -1.6, w, 3); g.restore(); } g.globalAlpha = 1;
  }
  #age(g, f, k) { g.fillStyle = '#b07a60'; g.globalAlpha = .75 * k; for (const s of [-1, 1]) { brush(g, pts([[s * 12, -31], [s * 19, -36], [s * 22, -43], [s * 22.5, -48]], 12), taper(1.1, .4, .5)); brush(g, pts([[s * 22, -13], [s * 28, -17], [s * 36, -17.5], [s * 42, -15]], 10), taper(.9, .4, .5)); for (const [y0, y1] of [[1, 5], [-2, -3], [-5, -10]]) brush(g, [[s * 53, y0], [s * 57, (y0 + y1) / 2], [s * 60.5, y1]], taper(.8, .3, .6)); } g.globalAlpha = 1; }
}

/** โค้ดเชดเดอร์แปะหน้าบนผิว */
export const FACE_GLSL = /* glsl */`uniform sampler2D uFace;
void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){
  if( vP.z > .75 ){ c = vec3( .030, .011, .010 ); return; }
  // หน้าแบบอนิเมะ: เงาบนหน้าอ่อนกว่าคอ
  c = mix( c, uBase, ( 1.-vP.a )*( 1.-lit )*.60 );
  if( vP.a < .5 ){ vec4 t = texture( uFace, vU ); vec3 k = mix( vec3( .80,.70,.74 ), vec3( 1. ), lit ); c = pow( pow( c, vec3( 1./2.2 ) )*( 1.-t.a )+t.rgb*k, vec3( 2.2 ) ); }
}`;
