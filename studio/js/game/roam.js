// เดินในฉาก: ใช้ทั้งโหมดเล่น (เก็บของในตลาด) และโหมดอิสระ (เดิน + ท่าทาง + อัดคลิป)
import * as U from '../engine/util.js';
import * as A from '../acting.js';
import { useView, dragOrbit } from './cams.js';
import { EMOTES as INK, waveHand } from '../ink/emotes.js';
const { clamp, lerp, seg, smooth, E, TAU } = U, PI = Math.PI;
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return a + d * k; };

/** ท่าทางสำเร็จรูป (t = วินาทีตั้งแต่กด, T = นาฬิกา) dur = ท่าที่จบเอง  do = ท่าของตัวการ์ตูน 3 มิติ (ตัวละครลายเส้นใช้ท่าใน js/ink/emotes.js ชื่อเดียวกัน) */
export const EMOTES = [
  { id: 'wave', th: 'โบกมือ', dur: 2.4, sfx: ['pop'], do: (S, h, t, T, k) => { h.face('happy'); hand(h, 'R', k, () => A.wave(h, 'R', T, 1)); } },
  { id: 'wai', th: 'ไหว้', dur: 2.2, sfx: ['chime'], do: (S, h, t, T, k) => { const b = E.io(seg(t, .4, .8)) * (1 - E.io(seg(t, 1.4, 1.8))); h.body({ head: [.30 * b, 0, 0], chest: [.22 * b, 0, 0] }).face(b > .4 ? 'bliss' : 'smile'); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; hand(h, q, k, () => h.hand(q, { p: h.local(m * .013, .90 - .03 * b, .27), f: h.dir(-m * .06, 1, .16), d: h.dir(-m, 0, 0), pose: 'flat', anchor: 'palm' })); } } },
  { id: 'joy', th: 'ดีใจ', dur: 2.5, sfx: ['boing', 'sparkle'], do: (S, h, t, T, k) => { h.p.y += A.bounce(t, .5, .12) * k; h.face('joy').body({ squash: .05 * A.thump(t % .5, 0, 1, 12) * k }); for (const q of ['L', 'R']) hand(h, q, k, () => A.pump(h, q, 1)); S.fx.sparkle(T, h.local(0, 1.2, 0), .6, { n: 14, size: .05, k }); } },
  { id: 'dance', th: 'เต้น', loop: true, sfx: ['pop'], do: (S, h, t, T, k, beat) => { const b = beat * PI, w = Math.sin(b); h.p.hy += -.02 * Math.abs(Math.cos(b)) * k; h.body({ hips: [0, .25 * w * k, .13 * w * k], chest: [0, -.2 * w * k, -.15 * w * k], head: [0, 0, .14 * w * k] }).face('joy'); for (const q of ['L', 'R']) hand(h, q, k, () => A.pump(h, q, .5 + .5 * (q === 'L' ? w : -w))); } },
  { id: 'clap', th: 'ปรบมือ', loop: true, clap: true, do: (S, h, t, T, k, beat) => { const c = Math.abs(Math.sin(beat * PI)) ** .6; h.face('joy').body({ hy: .01 * c * k }); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; hand(h, q, k, () => h.hand(q, { p: h.local(m * (.014 + .11 * c), .86, .29), f: h.dir(-m * .12, .85, .45), d: h.dir(-m, 0, 0), pose: 'flat', anchor: 'palm' })); } } },
  { id: 'love', th: 'ปลื้ม', loop: true, sfx: ['chime'], do: (S, h, t, T, k) => { h.face('bliss').body({ head: [-.04 * k, 0, .09 * Math.sin(T * 4) * k] }); for (const q of ['L', 'R']) hand(h, q, k, () => { const m = q === 'L' ? 1 : -1; h.hand(q, { p: h.local(m * .192, .985, .235), f: h.dir(m * .22, 1, -.05), d: h.dir(-m, .1, -.60), pose: 'relax', anchor: 'palm' }); }); S.fx.hearts(T, h.local(0, 1.35, 0), { n: 9, r: .36, rise: .45, size: .04, k }); } },
  { id: 'think', th: 'คิด', loop: true, do: (S, h, t, T, k) => { h.face({ open: 1, mw: .34, ms: .1, bu: .5, gy: .5, gx: .3 }).body({ head: [-.08 * k, .18 * k, .10 * k] }); hand(h, 'R', k, () => h.hand('R', { p: h.local(-.10, .93, .245), f: h.dir(.35, .9, -.1), d: h.dir(.5, 0, -.8), pose: 'point' })); hand(h, 'L', k, () => h.hand('L', { p: h.local(-.02, .74, .20), f: h.dir(-1, .1, .1), d: h.dir(0, .4, -1), pose: 'relax' })); } },
  { id: 'ok', th: 'เยี่ยม', dur: 2.2, sfx: ['pop', 'ting'], do: (S, h, t, T, k) => { h.face(t > .5 && t < 1.5 ? { ...U.FACE_WINK } : 'happy').body({ head: [0, 0, -.08 * k] }); hand(h, 'R', k, () => h.hand('R', { p: h.local(-.21, 1.0, .32), f: h.dir(.75, .15, .35), d: h.dir(.2, 0, -1), pose: 'thumbup' })); S.fx.burst(T, T - t + .35, h.local(-.21, 1.1, .36), { n: 9, r: .16, size: .03 }); } },
  { id: 'point', th: 'ชี้', dur: 2.2, sfx: ['pop'], do: (S, h, t, T, k) => { h.face('happy'); hand(h, 'R', k, () => h.hand('R', { p: h.local(-.18, .98, .46), f: h.dir(-.05, .06, 1), d: h.dir(.4, -1, 0), pose: 'point' })); } },
  { id: 'sleepy', th: 'ง่วง', loop: true, do: (S, h, t, T, k) => { h.face({ ...U.FACE_SLEEP }).body({ head: [(.24 + .06 * Math.sin(T * 2.4)) * k, 0, .12 * k], chest: [.09 * k, 0, 0], squash: .012 * Math.sin(T * 2.4) * k }); } },
];
/** เล่นท่า e: ตัวละครลายเส้นใช้ท่าของตัวเอง (js/ink/emotes.js) */
export const doEmote = (S, h, e, t, T, k, beat) => ((S.isInk && INK[e.id]) || e.do)(S, h, t, T, k, beat);
/** สั่งท่ามือโดยผสมจากท่าก่อนหน้าให้นุ่ม */
function hand(h, side, k, fn) { const was = h.snap(side); fn(); h.ease(side, was, k); }

/** คนเดินไปมาเป็นวง (ลู่ยาวหัวท้ายโค้ง) */
function lane(L, d) {
  const { x, z0, z1, w = .5 } = L, r = w / 2, s = z1 - z0, P = 2 * s + TAU * r; d = ((d % P) + P) % P;
  if (d < s) return [x, z0 + d, 0]; d -= s; if (d < PI * r) { const a = d / r; return [x - r + r * Math.cos(a), z1 + r * Math.sin(a), -a]; } d -= PI * r;
  if (d < s) return [x - w, z1 - d, PI]; d -= s; const a = d / r; return [x - r - r * Math.cos(a), z0 - r * Math.sin(a), PI - a];
}

export class Roam {
  constructor(app, { set = 'market', mood = 'day', who = app.S.lead, outfit = null, start, walkers = [], vendors = [], basket = null } = {}) {
    Object.assign(this, { app, who, outfit, walkers, vendors, basket }); this.setPlace(set, mood, start);
    this.phase = 0; this.v = 0; this.amp = 0; this.view = 'third'; this.pitch = .17; this.dist = 3.1; this.orbit = { yaw: 0, pitch: .12, dist: 2.2 }; this.emote = null; this.goal = null; this.wd = walkers.map((_, i) => i * 4.7);
  }
  setPlace(set, mood, start) { this.set = set; this.mood = mood; this.def = this.app.S.sets[set].def; const s = start ?? this.def.walk.start; this.x = s[0]; this.z = s[1]; this.ry = this.yaw = s[2]; this.cam = null; }
  play(id) { const e = EMOTES.find(q => q.id === id); if (this.emote?.e === e && e.loop) { this.emote.out ??= 0; return; } this.emote = { e, t: 0, last: -1 }; this.goal = null; e.sfx?.forEach((n, i) => this.app.snd.sfx(n, { delay: i * .12, gain: .8 })); }
  /** เดินไปจุดนี้เอง */
  goTo(x, z, look, done) { this.goal = { x, z, look, done }; }
  #block(x, z) {
    const W = this.def.walk, B = W.box, r = .20; x = clamp(x, B[0], B[1]); z = clamp(z, B[2], B[3]);
    for (const [a, b, c, d] of W.block) if (x > a - r && x < b + r && z > c - r && z < d + r) { const q = [x - a + r, b + r - x, z - c + r, d + r - z], m = Math.min(...q), i = q.indexOf(m); if (i === 0) x = a - r; else if (i === 1) x = b + r; else if (i === 2) z = c - r; else z = d + r; }
    return [clamp(x, B[0], B[1]), clamp(z, B[2], B[3])];
  }
  /** อัปเดตการเดิน: i = ค่าจาก input.take() */
  update(dt, w, i) {
    const first = this.view === 'fpv'; this.yaw -= i.dx * .0052 * (first ? .8 : 1); this.pitch = clamp(this.pitch + i.dy * .004, first ? -.75 : -.10, first ? .95 : 1.0); this.dist = clamp(this.dist * (1 + i.zoom), 1.2, 4); this.orbit.dist = clamp(this.orbit.dist * (1 + i.zoom), 1.1, 4);
    let tx = 0, tz = 0, sp = 0;
    if (w.m > 0) { this.goal = null; const y = this.view === 'face' || this.view === 'free' ? this.ry : this.yaw; if (this.view === 'face' || this.view === 'free') { this.ry -= w.x * 2.2 * dt; const f = w.y; tx = Math.sin(this.ry) * f; tz = Math.cos(this.ry) * f; sp = Math.abs(f); } else { tx = Math.sin(y) * w.y - Math.cos(y) * w.x; tz = Math.cos(y) * w.y + Math.sin(y) * w.x; sp = w.m; if (!first) this.yaw -= w.x * .95 * dt; } }
    else if (this.goal) { const g = this.goal, dx = g.x - this.x, dz = g.z - this.z, d = Math.hypot(dx, dz); if (d < .06) { const a = Math.atan2(g.look[0] - this.x, g.look[1] - this.z); this.ry = turn(this.ry, a, 1 - Math.exp(-dt * 12)); if (this.view !== 'face') this.yaw = turn(this.yaw, a, 1 - Math.exp(-dt * 5)); if (Math.abs(Math.sin((a - this.ry) / 2)) < .08) { this.goal = null; g.done?.(); } } else { sp = clamp(d / .35, .35, 1); tx = dx / d * sp; tz = dz / d * sp; } if (this.goal && d >= .06 && this.view !== 'face') this.yaw = turn(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 2.2)); }
    const V = (w.run ? 2.5 : 1.55) * sp; this.v = lerp(this.v, V, 1 - Math.exp(-dt * 9)); if (this.v < .02 && !sp) this.v = 0;
    if (sp > 0) { const m = Math.hypot(tx, tz) || 1, back = (this.view === 'face' || this.view === 'free') && w.y < 0; if (first) this.ry = this.yaw; else if (!back) this.ry = turn(this.ry, Math.atan2(tx, tz), 1 - Math.exp(-dt * 11)); this.dir = [tx / m, tz / m]; this.back = back; if (this.emote && !this.emote.e.dur) this.emote.out ??= 0; } else if (first) this.ry = this.yaw;
    const px = this.x, pz = this.z; if (this.v && this.dir) [this.x, this.z] = this.#block(this.x + this.dir[0] * this.v * dt, this.z + this.dir[1] * this.v * dt); const real = Math.hypot(this.x - px, this.z - pz) / Math.max(dt, 1e-4);
    this.amp = lerp(this.amp, clamp(real / 1.7, 0, 1) * .95, 1 - Math.exp(-dt * 10)); const ph = this.phase; if (this.amp > .02) this.phase += (this.back ? -1 : 1) * real * dt / A.stepLen(Math.max(.35, this.amp)) * PI; if (Math.floor(ph / PI + .5) !== Math.floor(this.phase / PI + .5) && real > .3) this.app.snd.sfx('step', { gain: .45, rate: .95 + .15 * Math.random() });
    if (this.emote) { const e = this.emote; e.t += dt; if (e.out !== undefined) e.out += dt; if ((e.e.dur && e.t > e.e.dur) || e.out > .3) this.emote = null; }
    this.walkers.forEach((q, j) => { const [x, z] = lane(q, this.wd[j]), n = lane(q, this.wd[j] + .7), near = Math.hypot(n[0] - this.x, n[1] - this.z) < .55 || Math.hypot(x - this.x, z - this.z) < .5; q.v = lerp(q.v ?? .62, near ? 0 : .62, 1 - Math.exp(-dt * 6)); this.wd[j] += q.v * dt; q.near = near; });
  }
  /** จัดฉาก + ตัวละคร (เรียกหลัง S.begin) */
  pose(S, T) {
    S.use(this.set, this.mood); const h = this.hero = S.char(this.who).at(this.x, 0, this.z, this.ry); if (this.outfit) for (const k in this.outfit) h.show(k, this.outfit[k]);
    if (this.amp > .02) h.walk(this.phase, this.amp); h.face(this.v > 2 ? 'joy' : this.v > .1 ? 'happy' : 'smile');
    if (this.basket) this.bag = this.basket(S, h, T);
    const e = this.emote; if (e) { const k = Math.min(smooth(e.t / .26), e.e.dur ? smooth((e.e.dur - e.t) / .26) : 1, e.out !== undefined ? 1 - smooth(e.out / .3) : 1), beat = this.app.snd.beat(); doEmote(S, h, e.e, e.t, T, k, beat); if (e.e.clap && Math.floor(beat) !== e.last) { e.last = Math.floor(beat); if (e.t > .2) this.app.snd.sfx('clap', { gain: .7 }); } }
    for (const v of this.vendors) { const q = S.char(v.char).at(...v.at, v.ry).face('smile').body({ seed: v.seed ?? 1 }), d = Math.hypot(v.at[0] - this.x, v.at[2] - this.z); if (d < 2.6) { q.lookAt(h.local(0, 1.2, 0), .8).face(v.happy > 0 ? 'joy' : 'happy'); if (v.happy > 0) A.during(q, 'R', 1.6 - v.happy, 0, 1.6, () => S.isInk ? q.hand('R', waveHand(q, 'R', T)) : A.wave(q, 'R', T, 1)); } }
    this.walkers.forEach((q, j) => { const [x, z, a] = lane(q, this.wd[j]), c = S.char(q.char).at(x, 0, z, a).face('smile'); c.walk(this.wd[j] / A.stepLen(.72) * PI, .72 * clamp((q.v ?? .6) / .5, 0, 1)); if (q.near) c.lookAt(h.local(0, 1.2, 0), .7).face('happy'); });
    S.shadowBox([this.x, 1, this.z], this.set === 'market' ? 4.2 : 1.9); return h;
  }
  /** กล้องตามมุมที่เลือก */
  camera(S, dt) {
    const h = this.hero, B = this.def.cam;
    if (this.view === 'fpv') { const e = h.local(0, 1.30, .1), c = Math.cos(this.pitch); S.fpv(h, [e.x + Math.sin(this.yaw) * c, e.y - Math.sin(this.pitch), e.z + Math.cos(this.yaw) * c], 64, { aperture: .004, focus: 1.4, back: -.12, up: .32, bob: 1 }); return; }
    if (this.view === 'third') {
      const c = Math.cos(this.pitch), D = this.dist * (S.R.w > S.R.h ? 1.25 : 1), want = [this.x - Math.sin(this.yaw) * c * D, 1.12 + Math.sin(this.pitch) * D, this.z - Math.cos(this.yaw) * c * D], p = [clamp(want[0], B[0], B[1]), clamp(want[1], .3, this.set === 'kitchen' ? 2.35 : 4), clamp(want[2], B[2], B[3])], k = 1 - Math.exp(-dt * 10); this.cam = this.cam ? U.mix3(this.cam, p, k) : p;
      const f = [Math.sin(this.yaw) * .6, Math.cos(this.yaw) * .6]; S.camera(this.cam, [this.x + f[0], 1.12, this.z + f[1]], 50, { aperture: .006, hand: .1, focus: Math.max(.6, Math.hypot(this.cam[0] - this.x, this.cam[2] - this.z)) }); return;
    }
    useView(S, this.view, { who: this.who, orbit: this.orbit, full: true });
  }
  drag(i) { if (this.view === 'free') { dragOrbit(this.orbit, i.dx, i.dy); return { ...i, dx: 0, dy: 0 }; } return i; }
}
export const ROAM_VIEWS = [{ id: 'third', th: 'ตามหลัง' }, { id: 'fpv', th: 'บุคคลที่หนึ่ง' }, { id: 'face', th: 'หันหาตัว' }, { id: 'side', th: 'ด้านข้าง' }, { id: 'free', th: 'หมุนเอง' }];
