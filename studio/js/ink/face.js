// หน้าอนิเมะวาดสดทุกเฟรม: ตา คิ้ว จมูก ปาก แก้มแดง วาดเป็นเส้นบนผืนผ้าใบแล้วแปะบนหัวที่ปั้นไว้
// หน่วยเป็นมิลลิเมตรบนผิวหน้า: x = ระยะโค้งจากกลางหน้า (+ = ซ้ายของตัวละคร), y = สูงจากระดับตา
import * as THREE from 'three';

export const FACE_UV = { half: 105, lo: -80, hi: 46, R: 75, yc: 8 };          // ต้องตรงกับ ink_body.py
const S = 8, W = FACE_UV.half * 2 * S, H = (FACE_UV.hi - FACE_UV.lo) * S;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/** สีหน้า: b หลับตา, sm ตายิ้ม (โค้งขึ้น), wd ตาโต, gx gy มอง, by ba คิ้วสูง/เฉียง, o ปากอ้า, w กว้าง, s ยิ้ม, t ฟัน, r ปากกลม, bl แก้มแดง, ch เคี้ยว(แก้มตุ่ย), wk ขยิบตา (1 = ตาซ้ายของตัวละคร, -1 = ขวา) */
const Z = { b: 0, sm: 0, wd: 0, gx: 0, gy: 0, by: 0, ba: 0, o: 0, w: 1, s: .35, t: 1, r: 0, bl: .55, ch: 0, tr: 0, wk: 0 };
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
  /** opt (หน่วย มม. บนหน้า):
   *  ตา    ex ey = จุดกลางตา, eye = ขนาด, eyeH = ความสูงของตา (1 = ตาโตแบบนางเอก .6 = ตาเรียวแบบผู้ชาย), iris = [ขอบบนเข้ม, กลาง, ล่างสว่าง], lashK = ขนตาหนา, crease
   *  คิ้ว   brow, browW = หนา, browY = เลื่อนขึ้นลง, browA = หัวคิ้วสูง (+ ใจดี, - ดุ)   จมูก ny = ปลายจมูก, noseK = ขนาด   ปาก my, mouthW, lip, lipK = สีริมฝีปาก (0 = เส้นล้วน)
   *  อายุ  old = เส้นแก้มยิ้ม 0-1, mous = หนวด 0-1, stubble = ตอเครา 0-1   ny / my ต้องตรงกับโครงหน้าใน blender/ink_head.py KINDS */
  constructor(opt = {}) {
    this.o = { iris: ['#1a0d0b', '#43261d', '#a06c49'], brow: '#2f1e1b', lip: '#e88a80', lipK: .25, lash: '#150a0a', crease: '#b27862', blush: '244,122,104', ex: 31.8, ey: -2.4, eye: 1, eyeH: 1, browW: 1, browY: 0, browA: 0, lashK: 1, ny: -22, noseK: 1, my: -45, mouthW: 1, old: 0, mous: 0, stubble: 0, ...opt };
    this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.premultiplyAlpha = true; this.tex.flipY = false; this.tex.anisotropy = 8; this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping; this.key = '';
  }
  mix(a, b, k) { return k ? mixF(a, b, k) : full(a); }
  /** เรียกก่อนวาดเฟรม: f = สีหน้า, gaze = [x,y] จากการหันมอง, yaw = มุมกล้องเทียบหน้า (เรเดียน) */
  draw(f, gaze = [0, 0], blink = 0, yaw = 0) {
    f = full(f); const k = JSON.stringify([f, gaze, blink, yaw].map(x => typeof x === 'number' ? x.toFixed(3) : x)); if (k === this.key) return; this.key = k;
    const g = this.g, O = this.o; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(S, 0, 0, -S, FACE_UV.half * S, FACE_UV.hi * S); g.lineCap = g.lineJoin = 'round';
    const lifted = f.sm * f.b * 1.5 + f.o * .6;
    // แก้มแดง + ขีดแก้มตอนดีใจมาก
    for (const s of [-1, 1]) { const cy = O.ey - 21.5 + lifted; g.save(); g.translate(s * 42, cy); g.scale(1, .56); const r = 18, G = g.createRadialGradient(0, 0, 1, 0, 0, r); G.addColorStop(0, `rgba(${O.blush},${.46 * f.bl})`); G.addColorStop(.55, `rgba(${O.blush},${.27 * f.bl})`); G.addColorStop(1, `rgba(${O.blush},0)`); g.fillStyle = G; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
      const q = sst(.9, 1, f.bl) * (1 - O.old); if (q > 0) { g.fillStyle = `rgba(${O.blush},1)`; g.globalAlpha = .62 * q; for (const i of [-1, 0, 1]) brush(g, [[s * 42 + i * 4.6 + 1.5, cy + 2.7], [s * 42 + i * 4.6, cy], [s * 42 + i * 4.6 - 1.5, cy - 2.7]], taper(1.15, .4, .4)); g.globalAlpha = 1; } }
    for (const s of [-1, 1]) this.#eye(g, s, f, gaze, blink);
    this.#nose(g, yaw); if (O.stubble) this.#stubble(g, O.stubble); this.#mouth(g, f); if (O.mous) this.#mous(g, f, O.mous); if (O.old) this.#age(g, f, O.old);
    this.tex.needsUpdate = true;
  }

  #eye(g, s, f, gz, blink) {
    const O = this.o, E = O.eye * 1.09, H_ = O.eyeH, wk = clamp(f.wk * s, 0, 1), b = Math.max(f.b, blink, wk), sm = Math.max(f.sm, wk), wd = f.wd; g.save(); g.translate(s * O.ex, O.ey); g.scale(s * E, E);
    // เปลือกตาบนโค้งสูงค่อนไปทางหางตา ล่างโค้งตื้นกว่า
    const hl = .42 + .58 * H_, up0 = [[-15.4, -3.6], [-12.4, 13.6 * H_ + wd * 3], [6.6, 20.4 * H_ + wd * 4], [18, 3]], lo0 = [[-14.2, -4.8], [-9.6, -14.4 * hl - wd * 1.6], [9.2, -17 * hl - wd * 1.6], [16.8, -1.2]];
    const shut = mixC([[-16, -5.2], [-8, -12.2 * hl], [7.5, -13.4 * hl], [18, -2.8]], [[-16.8, -7], [-9, 5.4], [7, 8.2], [18.6, -1.8]], sm);
    const up = mixC(up0, shut, sst(0, 1, b)), lo = mixC(lo0, shut, sst(.55, 1, b)), U_ = pts(up), L_ = pts(lo), open = 1 - sst(.80, .96, b);
    if (open > .01) {
      g.save(); g.globalAlpha = open; g.beginPath(); U_.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); for (let i = L_.length - 1; i >= 0; i--) g.lineTo(...L_[i]); g.closePath(); g.fillStyle = '#fdf8f5'; g.fill(); g.clip();
      // ม่านตาใหญ่ ไล่สีเข้มบนสว่างล่าง ขอบเข้ม
      const gx = clamp(f.gx + gz[0], -1, 1) * 7.4 * s, gy = clamp(f.gy + gz[1], -1, 1) * (2.6 + 2.6 * H_) + .5, rx = 10.3 - wd * .7, ry = 12.9 * (.44 + .56 * H_) - wd * .8; g.save(); g.translate(gx - .5, gy);
      const G = g.createLinearGradient(0, ry, 0, -ry); G.addColorStop(0, O.iris[0]); G.addColorStop(.42, O.iris[1]); G.addColorStop(1, O.iris[2]); g.fillStyle = G; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(255,214,176,.34)'; g.beginPath(); g.ellipse(0, -ry * .80, rx * .74, ry * .40, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(14,6,6,.55)'; g.beginPath(); g.ellipse(0, ry * .92, rx * 1.1, ry * .62, 0, 0, 7); g.fill(); g.restore();
      g.strokeStyle = O.iris[0]; g.lineWidth = 1.7; g.beginPath(); g.ellipse(0, 0, rx - .5, ry - .5, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(12,5,5,.94)'; g.beginPath(); g.ellipse(0, .3, rx * .40, ry * .42, 0, 0, 7); g.fill();
      // แสงในตา: จุดใหญ่บน จุดเล็กล่าง (ข้างเดียวกันทั้งสองตา)
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-3.7 * s, ry * .44, 3.3, 3.3 + 1.1 * H_, .28 * s, 0, 7); g.fill(); g.globalAlpha = .88 * open; g.beginPath(); g.ellipse(4.0 * s, -ry * .46, 1.6, 1.9, 0, 0, 7); g.fill(); g.restore();
      // เงาเปลือกตาบนตาขาว
      g.globalAlpha = open * .40; g.fillStyle = '#7c6676'; brush(g, U_, t => -4.6 * (.5 + .5 * H_) * Math.sin(Math.PI * clamp(t, .04, .96)), 1); g.restore();
    }
    g.fillStyle = O.lash;
    // ขอบตาล่าง: ขีดสั้นทางหางตา
    g.globalAlpha = open * .85; brush(g, pts(lo, 12, .60, 1), taper(1.15, .75, .04)); g.globalAlpha = open * .45; brush(g, pts(lo, 8, .34, .54), taper(.65)); g.globalAlpha = 1;
    // ขนตาบนหนาทางหางตา + ปลายปัดออก
    const lk = O.lashK, e = up[3], fl = b > .5 ? (sm > .5 ? -.2 : -.75) : 1, thick = t => (1.1 + 3.0 * sst(.05, .62, t) - 1.0 * sst(.84, 1, t)) * lk; brush(g, U_, thick, 1);
    if (lk > .5) {
      const p0 = bz(up, .86), wing = (dx, dy, w) => { g.beginPath(); g.moveTo(p0[0], p0[1] + 2.6 * lk); g.quadraticCurveTo(e[0] + dx * .35, e[1] + 2.4 + dy * .35, e[0] + dx, e[1] + dy); g.quadraticCurveTo(e[0] + dx * .30, e[1] + dy * .10, e[0] - .2, e[1] - w); g.closePath(); g.fill(); }; wing(5.0 * lk, 4.4 * fl, 1.8);
      const spike = (t, dx, dy, w) => { const p = bz(up, t), q = bz(up, Math.min(1, t + w)), m = bz(up, Math.max(0, t - w)); g.beginPath(); g.moveTo(...m); g.quadraticCurveTo(p[0] + dx * .55, p[1] + dy * .25, p[0] + dx, p[1] + dy); g.quadraticCurveTo(q[0] + dx * .2, q[1], q[0], q[1] - .6); g.closePath(); g.fill(); };
      const k = lk * (b > .5 ? (sm > .5 ? .55 : 0) : 1); if (k > 0) { spike(.80, 4.6 * k, 6.4 * k, .05); spike(.66, 2.6 * k, 6.0 * k, .04); }
    }
    // รอยพับเปลือกตา
    g.fillStyle = O.crease; const cr = pts(up, 14, .14, .80).map(([x, y], i) => [x - .2, y + 5.6 - 2.0 * b + (i / 14 - .5) ** 2 * -2.4]); g.globalAlpha = .80; brush(g, cr, taper(.95, .4, .5)); g.globalAlpha = 1; g.restore();
    // คิ้วบาง โค้งรับตา
    g.save(); g.translate(s * O.ex, O.ey + f.by + O.browY); g.scale(s, 1); g.fillStyle = O.brow; const a = (f.ba + O.browA) * 6; brush(g, pts([[-14.6, 23.6 + a], [-5.5, 29.2 + a * .5], [8.5, 29.8], [20, 23.2 - a * .3]]), t => O.browW * (.5 + 1.75 * sst(0, .3, t)) * (1 - .84 * sst(.45, 1, t))); g.restore();
  }

  /** จมูกแบบอนิเมะ: มองตรงเป็นขีดเงาเล็ก ๆ มองเฉียงเป็นเส้นสันสั้น ๆ ฝั่งไกล */
  #nose(g, yaw) {
    const O = this.o, n = O.noseK, a = Math.abs(yaw), s = yaw > 0 ? -1 : 1, k = sst(.14, .55, a), v = 1 - sst(.90, 1.2, a); if (v <= 0) return; g.fillStyle = '#8a4f3e'; g.globalAlpha = v * .92;
    const P = mixC([[2.0 * n, 3.6 * n], [3.1 * n, 1.2 * n], [2.6 * n, -1.4 * n], [-.4 * n, -2.2 * n]], [[1.2 * n, 11 * n], [2.6 * n, 6 * n], [5.4 * n, .6 * n], [.4 * n, -2.4 * n]], k).map(([x, y]) => [x * s, O.ny + y]); brush(g, pts(P), taper(.95 + .25 * n, .5, .35)); g.globalAlpha = 1;
  }

  /** ปากเล็ก เส้นเดียว อ้าแล้วเห็นฟันบนกับลิ้น */
  #mouth(g, f) {
    const O = this.o, ch = f.ch; g.save(); g.translate(0, O.my + ch * .4); const w = 10.8 * O.mouthW * f.w * lerp(1, .50, f.r * Math.min(1, f.o * 2 + .4)), cl = f.s * 2.9 * (1 - f.r * .8), op = f.o * 15.5, tr = f.tr * 2;
    const c0 = [-w + tr, cl], c1 = [w + tr, cl], ue = [c0, [-w * .46, -.8 + f.r * op * .42 - cl * .12], [w * .46, -.8 + f.r * op * .42 - cl * .12], c1], le = [c0, [-w * .80, -1.2 - op * 1.22], [w * .80, -1.2 - op * 1.22], c1];
    const Ue = pts(ue), Le = pts(le), openK = sst(.03, .10, f.o), lip = O.lipK;
    if (lip > 0) { g.globalAlpha = .55 * lip; g.fillStyle = O.lip; brush(g, Ue, t => 1.7 * Math.sin(Math.PI * clamp(t, .02, .98)) ** .8, 1); g.globalAlpha = .9 * lip; brush(g, pts(le, 22, .12, .88), t => -(3.0 + f.r * .5) * Math.sin(Math.PI * t) ** 1.1, 1); g.globalAlpha = 1; }
    if (openK > 0) {
      g.save(); g.globalAlpha = openK; g.beginPath(); Ue.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); for (let i = Le.length - 1; i >= 0; i--) g.lineTo(...Le[i]); g.closePath(); g.fillStyle = '#7c2b2e'; g.fill(); g.clip();
      g.fillStyle = '#ec8a82'; g.beginPath(); g.ellipse(tr, -1.4 - op * 1.02, w * .74, op * .46 + 1, 0, 0, 7); g.fill();
      if (f.t > .05) { g.fillStyle = '#fffaf5'; g.beginPath(); const th = 1.0 + op * .22 * f.t; Ue.forEach(([x, y], i) => i ? g.lineTo(x, y + .5) : g.moveTo(x, y + .5)); for (let i = Ue.length - 1; i >= 0; i--) { const t = i / (Ue.length - 1); g.lineTo(Ue[i][0], Ue[i][1] - th * Math.sin(Math.PI * clamp(t, 0, 1)) ** .5); } g.closePath(); g.fill(); } g.restore();
      g.fillStyle = '#7a2f2c'; g.globalAlpha = openK; brush(g, Le, taper(1.15, .08, .08)); g.globalAlpha = 1;
    }
    g.fillStyle = '#4f211c'; brush(g, Ue, t => (1.05 + .55 * (Math.abs(t - .5) * 2) ** 4) * lerp(1, .85, openK));
    for (const s of [-1, 1]) brush(g, [[s * (w - .5) + tr, cl - .3], [s * (w + .7) + tr, cl + .5], [s * (w + 1.4) + tr, cl + 1.4]], taper(1.15, .01, .8));
    g.fillStyle = '#c98a73'; const by = -1.2 - op * .94 - 6.2; g.globalAlpha = .75; brush(g, pts([[-3.2, by + .3], [-1.4, by - .4], [1.4, by - .4], [3.2, by + .3]], 10), taper(1.0, .5, .5)); g.globalAlpha = 1; g.restore();
    if (ch > .05) { const y = O.my; g.fillStyle = '#b87a62'; g.globalAlpha = ch * .6; brush(g, pts([[20, y + 8], [24, y + 4], [24, y - 2], [21, y - 6]], 10), taper(.9, .5, .5)); g.globalAlpha = 1; }
  }

  /** หนวดบาง ๆ สองข้างเหนือปาก */
  #mous(g, f, k) { const O = this.o, y = O.my + 7.6 + f.o * 1.6, lift = f.s * 2.2; g.fillStyle = O.brow; for (const s of [-1, 1]) brush(g, pts([[s * .9, y + 1.0], [s * 5.5, y + 2.3], [s * 10.5, y + .9 + lift * .35], [s * 15, y - 1.6 + lift]], 18), t => 2.9 * k * Math.sin(Math.PI * clamp(.10 + t * .86, 0, 1)) ** .8); }
  /** เคราสั้น ๆ รอบปากกับคาง */
  #stubble(g, k) {
    const h = n => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); }, y0 = this.o.my; g.fillStyle = '#5a4038';
    for (let i = 0; i < 300; i++) { const a = h(i) * 2 - 1, y = y0 + 19 - 40 * h(i + 500), x = a * (y > y0 + 5 ? 27 : 34), d = Math.hypot(x / 21, (y - y0) / 8.5); if (d < 1.12 || (y > y0 + 11 && Math.abs(x) < 3)) continue; const e = Math.min(1, (d - 1.12) * 2) * (1 - sst(24, 36, Math.abs(x))) * (1 - sst(-11, -23, y - y0)); g.globalAlpha = .55 * k * e; const w = .55 + .4 * h(i + 900); g.save(); g.translate(x, y); g.rotate(a * .7 + h(i + 77) * .6 - .3); g.fillRect(-w / 2, -1.6, w, 3); g.restore(); } g.globalAlpha = 1;
  }
  /** อายุ: เส้นแก้มยิ้มกับรอยหางตา บาง ๆ */
  #age(g, f, k) { const O = this.o, n = O.ny, m = O.my; g.fillStyle = '#b07a60'; g.globalAlpha = .8 * k; for (const s of [-1, 1]) { brush(g, pts([[s * 13.5, n - 3], [s * 18.5, n - 7], [s * 20.5, (n + m) / 2 - 3], [s * 20, m + 4]], 12), taper(1.15, .4, .5)); for (const [y0, y1] of [[2, 6], [-3, -5]]) brush(g, [[s * (O.ex + 23), O.ey + y0], [s * (O.ex + 26), O.ey + (y0 + y1) / 2], [s * (O.ex + 29), O.ey + y1]], taper(.85, .3, .6)); } g.globalAlpha = 1; }
}

/** โค้ดเชดเดอร์แปะหน้าบนผิว */
export const FACE_GLSL = /* glsl */`uniform sampler2D uFace;
void userCel( inout vec3 c, inout vec4 reg, inout vec2 sub, vec3 n, float lit, float sh, vec3 V ){
  if( vP.z > .75 ){ c = mix( c, vec3( .030, .011, .010 ), penK() ); return; }
  // หน้าแบบอนิเมะ: เงาบนหน้าอ่อนกว่าคอ
  c = mix( c, uBase, ( 1.-vP.a )*( 1.-lit )*.38 );
  if( vP.a < .5 ){ vec4 t = texture( uFace, vU ); vec3 k = mix( vec3( .80,.70,.74 ), vec3( 1. ), lit ); c = pow( pow( c, vec3( 1./2.2 ) )*( 1.-t.a )+t.rgb*k, vec3( 2.2 ) ); }
}`;
