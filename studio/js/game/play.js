// โหมดเล่น: เดินตลาดเก็บของ → ลงมือทำทีละขั้นในครัว → กิน → นับดาว
import * as U from '../engine/util.js';
import * as A from '../acting.js';
import { Roam, ROAM_VIEWS } from './roam.js';
import { VIEWS, useView, workPoint, dragOrbit } from './cams.js';
import { el, icon, ibtn, camBar } from './ui.js';
const { clamp, lerp, seg, smooth, E } = U;

const AMBIENT = /^(amb|sizzle|oven|birds)/;      // เสียงพื้นหลังที่ดังต่อแม้ผู้เล่นหยุดมือ

export class Play {
  constructor(app) { this.app = app; }
  enter({ from } = {}) {
    const { app } = this, cfg = this.cfg = app.ep.play, D = app.D; this.pts = []; this.toastT = 0; this.view = 'auto'; this.orbit = { yaw: .5, pitch: .2, dist: 2.1 }; this.loops = new Map(); this.musicAt = null;
    this.steps = cfg.steps.map((q, i) => { const s = D.scenes.find(z => z.id === q.s); return { ...q, i, A: D.when(s, q.a), B: D.when(s, q.b), H: q.hits?.map(x => D.when(s, x)), name: s.name }; });
    this.#dom(); if (from === 'cook' || !cfg.shop) this.#cook(); else this.#shop();
  }
  leave() { this.root.remove(); this.app.D.camOverride = null; this.#hush(); this.app.snd.stopMusic(.3); this.app.snd.stopSfx(); this.app.input.joy = false; }
  #hush() { for (const l of this.loops.values()) l.stop(); this.loops.clear(); }

  // ------------------------------------------------------------ หน้าจอ
  #dom() {
    const a = this.app; this.root = el('div.play'); a.ui.append(this.root);
    this.top = el('div.hud-top', {}, ibtn('home', 'กลับเมนู', () => a.go('menu')), this.title = el('div.chip.big'), el('div.sp'), this.recB = a.recButton(), a.soundButton(), this.skipB = el('button.ib.wide', { onclick: () => this.skip() }, 'ข้าม', icon('skip', 18)));
    this.list = el('div.shoplist'); this.tags = el('div.tags'); this.cams = el('div.cams'); this.foot = el('div.hud-foot'); this.toast = el('div.toast'); this.root.append(this.tags, this.top, this.list, this.cams, this.foot, this.toast);
  }
  #camBar(list, cur, set) { const c = camBar(list, cur, id => { set(id); this.app.snd.sfx('tick'); }); this.cams.replaceWith(c); this.cams = c; }
  say(txt, cls = '') { this.toast.textContent = txt; this.toast.className = 'toast on ' + cls; this.toastT = 1.0; void this.toast.offsetWidth; this.toast.classList.add('pop'); }
  key(c) { if (c === 'KeyC') this.cams.next?.(1); if (this.phase === 'shop' && (c === 'KeyE' || c === 'Space' || c === 'Enter')) this.near && this.#take(this.near); if (c === 'KeyN') this.skip(); }

  // ------------------------------------------------------------ ตลาด
  #shop() {
    const c = this.cfg.shop, { app } = this; this.phase = 'shop'; this.got = new Set(); this.fly = null; this.near = null; this.doneT = null; this.t0 = app.now; app.input.joy = true; app.setFit('full');
    const bag = (S, h, T) => { const b = A.basketSide(S, h, T); for (const q of c.items) if (this.got.has(q.id)) for (const i of q.put) { const [m, x, y, z, ry, s = 1, rx = 0, rz = 0] = c.basket[i], p = S.prop(m, 'bk' + i).at(x, y, z).rot(rx, ry, rz).size(s); b.o.add(p.o); } return b; };
    this.roam = new Roam(app, { set: c.set, mood: c.mood ?? 'day', who: 'chef', outfit: this.cfg.outfit, start: c.start, vendors: c.vendors.map(v => ({ ...v, happy: 0 })), walkers: c.walkers, basket: bag });
    this.title.replaceChildren('ไปตลาด'); this.list.replaceChildren(el('div.sl-h', {}, 'ต้องซื้อ'), ...c.items.map(q => q.li = el('button.sl', { onclick: () => this.#walkTo(q) }, el('i.box', {}, icon('check', 15)), app.pic(q.id), el('span', {}, q.th))));
    for (const q of c.items) this.tags.append(q.tag = el('button.tag', { onclick: () => this.#walkTo(q) }, app.pic(q.id), el('b', {}, q.th)));
    this.foot.replaceChildren(this.pick = el('button.btn.red.pick', { onclick: () => this.near && this.#take(this.near) }), this.hint = el('div.hint', {}, app.input.touch ? 'ลากนิ้วซ้ายเพื่อเดิน · แตะป้ายให้เดินไปเอง' : 'เดินด้วย W A S D · ลากเมาส์หมุนกล้อง · แตะป้ายให้เดินไปเอง'));
    this.#camBar(ROAM_VIEWS, this.roam.view, id => { this.roam.view = id; this.roam.orbit.yaw = .4; }); app.snd.playMusic({ loop: this.cfg.music.shop, fade: .8 }); this.amb = app.snd.loop('amb_market', { gain: .5 }); this.loops.set('amb', this.amb);
  }
  #walkTo(q) { if (this.got.has(q.id) || this.fly) return; this.app.snd.sfx('tick'); this.roam.goTo(q.stand[0], q.stand[1], [q.at[0], q.at[2]], () => this.#take(q)); }
  #take(q) { if (this.fly || this.got.has(q.id)) return; this.fly = { q, t: 0 }; this.roam.goal = null; this.app.snd.sfx('whoosh', { gain: .5 }); }
  #shopFrame(dt, now) {
    const { app, roam } = this, { S, D } = app, c = this.cfg.shop, i = roam.drag(app.input.take()), w = this.fly || this.doneT !== null ? { x: 0, y: 0, m: 0 } : app.input.walk(); if (w.m) this.hint.classList.add('off'); roam.update(dt, w, i); for (const v of roam.vendors) v.happy = Math.max(0, v.happy - dt);
    S.begin(now); S.T = now; const h = roam.pose(S, now); this.near = null; let best = .62;
    for (const q of c.items) {
      const on = !this.got.has(q.id), fl = this.fly?.q === q; q.tag.style.display = on && !fl ? '' : 'none'; if (!on) continue; const d = Math.hypot(q.stand[0] - roam.x, q.stand[1] - roam.z); if (d < best && !this.fly) { best = d; this.near = q; }
      const y = q.at[1] + .025 * Math.sin(now * 2.6 + q.at[2] * 3), p = S.prop(q.model, 'sh_' + q.id).size(q.s ?? 1); if (!fl) { p.at(q.at[0], y, q.at[2]).rot(.12, now * 1.3 + q.at[2], 0); if (d < 2.6) S.fx.sparkle(now, [q.at[0], y + .05, q.at[2]], .20, { n: 7, size: .028, k: smooth((2.6 - d) / .8), seed: q.at[2] }); }
      else { const f = this.fly; f.t += dt; const k = seg(f.t, .10, .62), b = roam.bag.world(0, .20, 0), a = [q.at[0], y, q.at[2]], e = E.io(k), P = U.arc(a, [b.x, b.y, b.z], .38, e); p.at(P).rot(.12 + e * 5, now * 1.3, e * 3).size((q.s ?? 1) * lerp(1, .55, e)); A.during(h, 'R', f.t, 0, .8, () => h.hand('R', { p: U.mix3(U.arr(h.local(-.2, 1.0, .38)), P, .12), f: h.dir(.1, .2, 1), d: h.dir(.2, -1, 0), pose: 'open', anchor: 'palm' }), .16); h.face('stars');
        if (f.t > .66) { this.got.add(q.id); q.li.classList.add('ok'); app.snd.sfx('plop', { rate: 1 + this.got.size * .06 }); app.snd.sfx('sparkle', { gain: .8 }); this.say(q.th + ' ✓', 'good'); const v = roam.vendors.reduce((m, z) => Math.hypot(z.at[0] - q.at[0], z.at[2] - q.at[2]) < Math.hypot(m.at[0] - q.at[0], m.at[2] - q.at[2]) ? z : m); v.happy = 1.6; this.burst = { t: now, p: [b.x, b.y, b.z] }; this.fly = null; if (this.got.size === c.items.length) { this.doneT = 0; roam.play('joy'); app.snd.sfx('chime', { delay: .3 }); this.say('ได้ของครบแล้ว กลับครัวกัน!', 'good'); this.toastT = 2.2; } } }
    }
    if (this.burst) S.fx.burst(now, this.burst.t, this.burst.p, { n: 14, r: .3, size: .035 });
    if (this.doneT !== null) { this.doneT += dt; S.R.look.iris = 1 - smooth(seg(this.doneT, 1.7, 2.5)); S.R.look.irisX = .5; S.R.look.irisY = .5; if (this.doneT > 2.6) { this.app.input.joy = false; this.tags.replaceChildren(); this.list.replaceChildren(); this.#hush(); this.#cook(); return; } }
    roam.camera(S, dt); S.finish(); S.R.overlay = null; S.render(); this.#place();
    const n = this.near; this.pick.classList.toggle('on', !!n); if (n && this.pick.dataset.k !== n.id) { this.pick.dataset.k = n.id; this.pick.replaceChildren('เก็บ' + n.th, app.input.touch ? '' : el('kbd', {}, 'E')); }
  }
  /** วางป้ายชื่อของให้ลอยเหนือของในจอ */
  #place() {
    const { app } = this, V = new U.THREE.Vector3(), W = app.box.w, H = app.box.h;
    for (const q of this.cfg.shop.items) { if (this.got.has(q.id)) continue; V.set(q.at[0], q.at[1] + .30, q.at[2]).project(app.S.cam); const back = V.z > 1, off = back || Math.abs(V.x) > 1 || Math.abs(V.y) > 1, d = app.S.cam.position.distanceTo(new U.THREE.Vector3(...q.at)); q.tag.classList.toggle('off', off); if (off) { q.tag.style.display = 'none'; continue; } q.tag.style.transform = `translate(-50%,-100%) translate(${app.box.x + (V.x * .5 + .5) * W}px,${app.box.y + (.5 - V.y * .5) * H}px) scale(${clamp(3.2 / d, .62, 1)})`; q.tag.style.zIndex = 100 - Math.round(d * 5); q.tag.classList.toggle('far', d > 4.2); }
  }

  // ------------------------------------------------------------ ครัว
  #cook() {
    const { app, cfg } = this, s = app.D.scenes.find(q => q.id === cfg.from); this.phase = 'cook'; this.T = s.t0; this.k = 0; this.j = 0; this.pend = 0; this.drive = 0; this.used = 0; this.idle = 0; this.act = null; this.W = null; app.setFit('full');
    this.foot.replaceChildren(this.card = el('div.card', {}, this.gest = el('div.gest', {}, icon('hand', 40)), el('div.ct', {}, this.cT = el('b'), this.cP = el('span')), this.bar = el('div.bar', {}, el('i'))), this.gauge = el('div.gauge', {}, el('div.zone'), el('div.needle')));
    this.#camBar(VIEWS, this.view, id => { this.view = id; this.W = null; app.D.camOverride = id === 'auto' ? null : S => { const h = S.chars.chef; if (!h?.visible) return this.#auto(S); const w = workPoint(h); this.W = this.W ? U.mix3(this.W, w, .12) : w; if (!useView(S, id, { orbit: this.orbit, W: this.W })) this.#auto(S); }; }); this.dots?.remove(); this.dots = el('div.dots', {}, ...this.steps.map(() => el('i'))); this.list.replaceChildren(); this.root.append(this.dots);
  }
  #auto(S) { const s = app_scene(this.app.D, this.T), t = s.pace.act(this.T - s.t0), c = s.cams; let i = 0; while (i + 1 < c.length && t >= c[i + 1][0]) i++; c[i][1](S, t, t - c[i][0], (c[i + 1]?.[0] ?? s.dur) - c[i][0]); }
  #begin(st) { this.act = st; this.j = 0; this.pend = 0; this.drive = 0; this.used = 0; this.idle = 0; this.hitPts = []; this.started = false; this.card.className = 'card on g-' + st.do; this.cT.textContent = st.th; this.cP.textContent = this.app.input.touch ? st.tip : st.tip + (st.do === 'tap' || st.do === 'stop' ? ' (คลิกหรือ Space)' : ' (หรือกด Space ค้าง)'); this.gauge.classList.toggle('on', st.do === 'stop'); if (st.do === 'stop') this.gauge.firstChild.style.left = (st.best - .075) * 100 + '%'; this.app.snd.sfx('pop', { rate: 1.3, gain: .5 }); }
  #end(p) { const st = this.act; this.pts[st.i] = clamp(p, 0, 1); this.dots.children[st.i].className = p > .85 ? 'g3' : p > .6 ? 'g2' : 'g1'; if (st.do !== 'tap' || p > .85) this.say(p > .85 ? 'เยี่ยม!' : p > .6 ? 'ดีมาก' : 'ผ่าน', p > .85 ? 'good' : ''); if (p > .85) this.app.snd.sfx('sparkle', { gain: .7 }); this.act = null; this.k++; this.card.classList.remove('on'); this.gauge.classList.remove('on'); }
  skip() {
    if (this.phase === 'shop') { for (const q of this.cfg.shop.items) this.got.add(q.id); this.doneT ??= 1.7; return; } if (this.phase !== 'cook') return;
    const st = this.steps[this.k]; if (this.act) { this.T = this.act.B; this.#end(.5); } else this.T = st ? Math.max(this.T, st.A - .02) : this.app.D.duration - 4.2; this.#hush(); this.last = this.T;
  }
  #cookFrame(dt, now) {
    const { app } = this, { D } = app, i = app.input.take(); if (this.view === 'free' && !this.act) dragOrbit(this.orbit, i.dx, i.dy, i.zoom); else if (this.view === 'free') this.orbit.dist = clamp(this.orbit.dist * (1 + i.zoom), .9, 4);
    const st = this.steps[this.k]; let rate = 1; const T0 = this.T;
    if (st && !this.act && this.T >= st.A - 1e-4) this.#begin(st);
    if (this.act) {
      const a = this.act; this.pend += i.taps; if (a.do === 'tap') {
        const fast = a.H.length > 6 || (a.H[1] ?? 9) - a.H[0] < .3, lead = fast ? .05 : .16, gate = this.j < a.H.length ? a.H[this.j] - lead : a.B; if (this.pend > 3) this.pend = 3;
        if (this.T >= gate - 1e-4 && this.j < a.H.length) { if (this.pend > 0) { this.pend--; this.j++; this.started = true; if (!fast) { const b = app.snd.beat(app.ep.bpm), off = Math.abs(b - Math.round(b)); const p = off < .22 ? 1 : off < .36 ? .8 : .6; this.hitPts.push(p); this.say(p === 1 ? 'เป๊ะ!' : 'ดี', p === 1 ? 'good' : ''); } } else rate = 0; } else rate = this.pend > 0 ? (fast ? 2.4 : 1.7) : 1;
        if (rate) { this.T = Math.min(this.T + dt * rate, this.j < a.H.length ? Math.max(this.T, a.H[this.j] - lead) : a.B); if (this.started) this.used += dt; } else if (this.started) this.used += dt;
        if (this.T >= a.B - 1e-4) this.#end(fast ? clamp((a.B - a.A) / Math.max(this.used, .1) * .75 + .1, .4, 1) : this.hitPts.reduce((x, y) => x + y, 0) / Math.max(1, this.hitPts.length));
      } else if (a.do === 'stop') {
        const p = (this.T - a.A) / (a.B - a.A); this.gauge.lastChild.style.left = clamp(p) * 100 + '%';
        if (this.pend > 0 && p > .12) { const o = Math.abs(p - a.best), q = o < .05 ? 1 : o < .10 ? .85 : o < .2 ? .62 : .35; this.say(o < .05 ? 'เหลืองทองพอดีเป๊ะ!' : p < a.best ? 'เร็วไปนิด' : 'เกือบไหม้!', o < .1 ? 'good' : ''); app.snd.sfx('ding'); this.#end(q); this.T = a.B - .001; this.#hush(); } else { this.pend = 0; this.T = Math.min(this.T + dt, a.B); if (this.T >= a.B - 1e-4) { this.say('เกือบไหม้!'); this.#end(.35); } }
      } else {
        const v = a.do === 'hold' ? (i.held ? 1 : 0) : app.input.down('Space') ? 1 : Math.min(1.6, i.path / Math.max(dt, .008) / .85); this.drive = lerp(this.drive, v, 1 - Math.exp(-dt * (v > this.drive ? 12 : 6))); rate = this.drive > .10 ? this.drive : 0; if (rate) this.started = true; if (this.started) this.used += dt; this.T = Math.min(this.T + dt * rate, a.B); if (this.T >= a.B - 1e-4) this.#end(clamp((a.B - a.A) / Math.max(this.used, .1) * .8 + .15, .35, 1));
      }
      if (this.act) this.bar.firstChild.style.width = clamp((this.T - a.A) / (a.B - a.A)) * 100 + '%';
    } else { this.T += dt; if (st && this.T > st.A) this.T = st.A; }
    if (this.T >= D.duration - .05) { this.#result(); return; }
    this.#cues(T0, this.T, this.T > T0 + 1e-5); this.#music(); const s = D.frame(this.T, now); if (this.sc !== s.id) { this.sc = s.id; this.title.replaceChildren(s.name ?? ''); }
  }
  #music() { const L = this.cfg.music.loops, i = L.findIndex(([a, b]) => this.T >= a && this.T < b); if (i >= 0 && i !== this.musicAt) { this.musicAt = i; this.app.snd.playMusic({ loop: L[i], fade: .5 }); } }
  /** เสียงเอฟเฟกต์ตามเวลาเรื่อง: เสียงสั้นเล่นตอนผ่าน เสียงยาวดังเฉพาะตอนขยับมือ */
  #cues(a, b, moving) {
    const { snd } = this.app, C = this.app.cues; if (b < a) return;
    for (const c of C) { const m = snd.meta?.[c.name]; if (!m) continue; const long = m.loop || c.dur !== undefined; if (!long) { if (c.t > a && c.t <= b) snd.sfx(c.name, c); continue; } if (c.name.startsWith('amb')) continue; const on = b >= c.t && b < c.t + (c.dur ?? m.dur) && (moving || AMBIENT.test(c.name)), l = this.loops.get(c); if (on && !l) this.loops.set(c, snd.loop(c.name, c)); else if (!on && l) { l.stop(); this.loops.delete(c); } }
  }

  // ------------------------------------------------------------ จบเกม
  #result() {
    this.phase = 'end'; this.#hush(); const p = this.steps.reduce((s, _, i) => s + (this.pts[i] ?? .5), 0) / this.steps.length, n = p > .86 ? 3 : p > .66 ? 2 : 1, { app } = this; app.snd.sfx('chime'); this.card.classList.remove('on'); app.D.camOverride = null;
    this.root.append(el('div.result', {}, el('div.r-box', {}, el('div.stars', {}, ...[1, 2, 3].map(q => el('span' + (q <= n ? '.on' : ''), { style: `animation-delay:${q * .22}s` }, icon('star', 76)))), el('h2', {}, n === 3 ? 'เชฟมือทอง!' : n === 2 ? 'อร่อยมาก!' : 'ทำสำเร็จแล้ว!'), el('p', {}, `ความแม่น ${Math.round(p * 100)}%`), el('div.row', {}, el('button.btn.red', { onclick: () => app.go('play') }, 'เล่นอีกรอบ'), el('button.btn', { onclick: () => app.go('studio') }, 'ไปห้องถ่ายทำ'), el('button.btn.ghost', { onclick: () => app.go('menu') }, 'กลับเมนู')))));
  }
  frame(dt, now) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.toast.className = 'toast';
    if (this.phase === 'shop') this.#shopFrame(dt, now); else if (this.phase === 'cook') this.#cookFrame(dt, now); else { this.app.input.take(); this.app.D.frame(this.app.D.duration - 3.2, now); }
  }
}
const app_scene = (D, T) => D.at(T);
