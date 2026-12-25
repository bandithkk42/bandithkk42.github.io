// ดูคลิป + ห้องถ่ายทำ: เล่นตามเส้นเวลา เลือกมุมกล้องแต่ละช็อต แล้วส่งออก MP4 จากเบราว์เซอร์
import { el, icon, ibtn, mmss } from './ui.js';
import { VIEWS, useView } from './cams.js';
import { exportClip, download } from './export.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const ASPECTS = [{ id: '9:16', th: '9:16', sub: 'TikTok · Reels · Shorts', r: 9 / 16 }, { id: '4:5', th: '4:5', sub: 'โพสต์ IG', r: 4 / 5 }, { id: '1:1', th: '1:1', sub: 'สี่เหลี่ยม', r: 1 }, { id: '16:9', th: '16:9', sub: 'YouTube', r: 16 / 9 }];
const sizeOf = (id, q) => { const r = ASPECTS.find(a => a.id === id).r, s = { 720: 720, 1080: 1080, 1440: 1440 }[q], w = r < 1 ? s : Math.round(s * r / 2) * 2, h = r < 1 ? Math.round(s / r / 2) * 2 : s; return [w, h]; };

export class Player {
  constructor(app, studio) { this.app = app; this.studio = studio; }
  enter() {
    const { app } = this, D = app.D; this.T = 0; this.on = false; this.shots = []; for (const s of D.scenes) s.cams.forEach((c, i) => this.shots.push({ id: `${s.id}#${i}`, t0: s.t0 + c[0], t1: s.t0 + (s.cams[i + 1]?.[0] ?? s.dur), s }));
    this.key0 = 'cams:' + app.ep.id; this.over = this.studio ? JSON.parse(localStorage.getItem(this.key0) ?? '{}') : {}; D.camOverride = null; this.#dom(); app.setFit(app.prefs.aspect ?? '9:16', this.studio ? 'studio' : 'watch'); this.#hook(); if (!this.studio) this.toggle(true);
  }
  leave() { this.stop(); this.root.remove(); this.app.D.camOverride = null; }
  /** กล้องที่ผู้ใช้เลือกทับของผู้กำกับ (รายช็อต) */
  #hook() {
    const D = this.app.D, any = Object.keys(this.over).length; if (!any) { D.camOverride = null; return; }
    D.camOverride = (S, t) => { const sh = this.shotAt(S.T), v = this.over[sh.id]; if (v && useView(S, v.id, { orbit: v.orbit })) return; const s = sh.s, c = s.cams; let i = 0; while (i + 1 < c.length && t >= c[i + 1][0]) i++; c[i][1](S, t, t - c[i][0], (c[i + 1]?.[0] ?? s.dur) - c[i][0]); };
  }
  shotAt(T) { return this.shots.find(q => T < q.t1 - 1e-6) ?? this.shots.at(-1); }
  toggle(v = !this.on) { if (v === this.on) return; const { snd } = this.app; if (v) { if (this.T >= this.app.D.duration - .1) this.T = 0; this.on = true; this.clock = snd.ctx ? snd.startLine(this.app.cues, this.T) : null; this.c0 = performance.now() / 1000 - this.T; } else { this.on = false; snd.stopLine(); } this.pb.replaceChildren(icon(this.on ? 'pause' : 'play', 26)); }
  stop() { if (this.on) this.toggle(false); }
  seek(T) { const was = this.on; if (was) this.toggle(false); this.T = clamp(T, 0, this.app.D.duration - .02); if (was) this.toggle(true); }
  key(c) { if (c === 'Space') this.toggle(); if (c === 'ArrowRight') this.seek(this.T + (this.studio ? 1 / 30 : 5)); if (c === 'ArrowLeft') this.seek(this.T - (this.studio ? 1 / 30 : 5)); }

  #dom() {
    const { app } = this, D = app.D, a = this.root = el('div.player' + (this.studio ? '.studio' : '')); app.ui.append(a);
    this.pb = el('button.pb', { onclick: () => this.toggle(), 'aria-label': 'เล่น/หยุด' }, icon('play', 26)); this.tm = el('div.tm');
    this.line = el('div.line', {}, ...D.scenes.map((s, i) => el('div.sc', { style: `flex:${s.dur} 0 0;--c:${['#ff8a5c', '#ffc93c', '#5cc8a8', '#7fb4ff', '#c79bf2'][i % 5]}`, title: s.name ?? s.id }, el('span', {}, s.name ?? ''))), this.head = el('div.head'), this.marks = el('div.marks'));
    const at = e => { const r = this.line.getBoundingClientRect(); this.seek((e.clientX - r.left) / r.width * D.duration); }; let d = false, was = false; this.line.addEventListener('pointerdown', e => { d = true; was = this.on; this.toggle(false); this.line.setPointerCapture(e.pointerId); at(e); }); this.line.addEventListener('pointermove', e => d && at(e)); this.line.addEventListener('pointerup', () => { d = false; if (was) this.toggle(true); });
    const asp = el('div.seg', {}, ...ASPECTS.map(q => el('button' + (q.id === (app.prefs.aspect ?? '9:16') ? '.on' : ''), { title: q.sub, onclick: e => { app.setPref('aspect', q.id); app.setFit(q.id, this.studio ? 'studio' : 'watch'); [...asp.children].forEach(b => b.classList.toggle('on', b === e.currentTarget)); this.#sizes?.(); } }, q.th)));
    const top = el('div.hud-top', {}, ibtn('home', 'กลับเมนู', () => app.go('menu')), el('div.chip.big', {}, this.studio ? 'ห้องถ่ายทำ' : app.ep.title), el('div.sp'), this.studio ? null : asp, app.soundButton(), ibtn('full', 'เต็มจอ', () => app.fullscreen()));
    const bar = el('div.tbar', {}, this.pb, el('div.tl', {}, this.line), this.tm); a.append(top, bar);
    if (!this.studio) return;
    // ---- แผงผู้กำกับ
    this.vb = VIEWS.map(v => el('button.vw', { onclick: () => this.#set(v.id) }, el('b', {}, v.th), el('small', {}, v.sub)));
    this.shotT = el('div.p-h'); const range = el('select', { onchange: () => this.#info() }, el('option', { value: 'all' }, 'ทั้งคลิป'), el('option', { value: 'scene' }, 'เฉพาะฉากนี้'), el('option', { value: 'shot' }, 'เฉพาะช็อตนี้')); this.range = range;
    this.q = el('select', { onchange: () => this.#info() }, el('option', { value: '720' }, '720p (เร็ว)'), el('option', { value: '1080', selected: true }, '1080p (แนะนำ)'), el('option', { value: '1440' }, '1440p (คมมาก)')); this.f = el('select', { onchange: () => this.#info() }, el('option', { value: '30', selected: true }, '30 ภาพ/วินาที'), el('option', { value: '60' }, '60 ภาพ/วินาที'));
    this.info = el('div.muted'); this.go = el('button.btn.red.wide', { onclick: () => this.#export() }, icon('down', 22), 'ถ่ายเป็นไฟล์ MP4');
    a.append(el('div.panel', {}, el('section', {}, this.shotT, el('div.views', {}, ...this.vb), el('button.link', { onclick: () => { this.over = {}; this.#save(); } }, 'คืนมุมเดิมทุกช็อต')), el('section', {}, el('div.p-h', {}, 'ขนาดคลิป'), asp), el('section', {}, el('div.p-h', {}, 'ส่งออก'), el('label', {}, 'ช่วง', range), el('label', {}, 'ความคมชัด', this.q), el('label', {}, 'ความลื่น', this.f), this.info, this.go)));
    this.#sizes = () => this.#info(); this.#info(); this.#marks();
  }
  #sizes = null;
  #span() { const s = this.shotAt(this.T), v = this.range.value; return v === 'all' ? [0, this.app.D.duration] : v === 'scene' ? [s.s.t0, s.s.t1] : [s.t0, s.t1]; }
  #info() { const [a, b] = this.#span(), [w, h] = sizeOf(this.app.prefs.aspect ?? '9:16', this.q.value); this.info.textContent = `${w}×${h} · ยาว ${mmss(b - a)} นาที`; }
  #set(id) { const s = this.shotAt(this.T); if (id === 'auto') delete this.over[s.id]; else this.over[s.id] = { id, orbit: this.over[s.id]?.orbit ?? { yaw: .5, pitch: .2, dist: 2.1 } }; this.#save(); this.app.snd.sfx('tick'); }
  #save() { localStorage.setItem(this.key0, JSON.stringify(this.over)); this.#hook(); this.#marks(); }
  #marks() { const L = this.app.D.duration; this.marks.replaceChildren(...this.shots.map(q => el('i' + (this.over[q.id] ? '.on' : ''), { style: `left:${q.t0 / L * 100}%;width:${(q.t1 - q.t0) / L * 100}%` }))); }

  async #export() {
    const { app } = this, [W, H] = sizeOf(app.prefs.aspect ?? '9:16', this.q.value), fps = +this.f.value, [a, b] = this.#span(); this.stop(); app.busy = true; const ac = new AbortController(), t0 = performance.now();
    const bar = el('i'), txt = el('p', {}, 'กำลังเตรียม…'), box = el('div.modal', {}, el('div.m-box', {}, el('h2', {}, 'กำลังถ่ายคลิป'), el('div.bar.big', {}, bar), txt, el('p.muted', {}, 'ถ่ายทีละภาพ เปิดหน้านี้ทิ้งไว้จนเสร็จ'), el('button.btn.ghost', { onclick: () => ac.abort() }, 'ยกเลิก'))); app.ui.append(box);
    try {
      const f = await exportClip(app, { W, H, fps, from: a, to: b, signal: ac.signal, onProgress: (k, n) => { bar.style.width = k / n * 100 + '%'; const s = (performance.now() - t0) / 1000 / Math.max(k, 1) * (n - k); txt.textContent = `ภาพที่ ${k} จาก ${n} · เหลือราว ${s > 90 ? Math.ceil(s / 60) + ' นาที' : Math.ceil(s) + ' วินาที'}`; } });
      const name = `${app.ep.id}-${W}x${H}${this.range.value === 'all' ? '' : '-' + this.shotAt(a + .01).id.replace('#', '-')}.${f.ext}`; download(f.blob, name); box.firstChild.replaceChildren(el('h2', {}, 'เสร็จแล้ว!'), el('p', {}, `${name} · ${(f.blob.size / 1e6).toFixed(1)} MB`), el('div.row', {}, el('button.btn.red', { onclick: () => download(f.blob, name) }, icon('down', 22), 'บันทึกอีกครั้ง'), el('button.btn.ghost', { onclick: () => box.remove() }, 'ปิด'))); app.snd.sfx('chime');
    } catch (e) { if (e.name === 'AbortError') box.remove(); else { console.error(e); box.firstChild.replaceChildren(el('h2', {}, 'ถ่ายไม่สำเร็จ'), el('p', {}, e.message), el('button.btn', { onclick: () => box.remove() }, 'ปิด')); } }
    app.busy = false; app.layout(true);
  }
  frame(dt, now) {
    const { app } = this, D = app.D, i = app.input.take(); if (this.on) { if (this.clock && app.snd.ctx.state !== 'running' && (this.stall = (this.stall ?? 0) + dt) > .8) { this.clock = null; this.c0 = performance.now() / 1000 - this.T; } this.T = this.clock ? this.clock() : performance.now() / 1000 - this.c0; app.snd.pump(); if (this.T >= D.duration) { this.T = D.duration - .02; this.toggle(false); } }
    const sh = this.shotAt(this.T), v = this.over[sh.id]; if (v?.id === 'free' && (i.dx || i.dy || i.zoom)) { v.orbit.yaw -= i.dx * .006; v.orbit.pitch = clamp(v.orbit.pitch + i.dy * .005, -.12, 1.35); v.orbit.dist = clamp(v.orbit.dist * (1 + i.zoom), .9, 4.2); localStorage.setItem(this.key0, JSON.stringify(this.over)); } else if (!this.studio && i.taps && app.input.touch) this.root.classList.toggle('bare');
    D.frame(Math.max(0, this.T), this.on ? this.T : now); this.head.style.left = this.T / D.duration * 100 + '%'; this.tm.textContent = `${mmss(this.T)} / ${mmss(D.duration)}`;
    if (this.studio && this.cur !== sh.id + (v?.id ?? '')) { this.cur = sh.id + (v?.id ?? ''); const n = sh.s.cams.length; this.shotT.replaceChildren(el('b', {}, sh.s.name ?? sh.s.id), ` ช็อต ${+sh.id.split('#')[1] + 1}/${n}`); this.vb.forEach((b, j) => b.classList.toggle('on', VIEWS[j].id === (v?.id ?? 'auto'))); this.#info(); }
  }
}
