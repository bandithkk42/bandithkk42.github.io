// จุดเริ่มเกม: โหลดของ → เมนู → สลับโหมด (ดูคลิป เล่น เดินเล่น ห้องถ่ายทำ)
import { Renderer } from '../engine/core.js';
import { Assets } from '../engine/assets.js';
import { Stage } from '../engine/stage.js';
import { Director } from '../engine/director.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { Recorder, saveBox } from './export.js';
import { makeIcons } from './icons.js';
import { Menu } from './menu.js';
import { Play } from './play.js';
import { Free } from './free.js';
import { Player, ASPECTS } from './player.js';
import { SETS } from '../sets.js';
import { $, el, icon, ibtn, store } from './ui.js';

const url = new URLSearchParams(location.search);
// ระดับภาพ: ย่อขนาดจอวาด + ปิดเอฟเฟกต์ เมื่อเครื่องวาดไม่ทัน
const LEVELS = [{ s: 1, fx: 2 }, { s: .82, fx: 2 }, { s: .72, fx: 1 }, { s: .58, fx: 1 }, { s: .46, fx: 0 }, { s: .34, fx: 0 }];
const NAMES = { auto: 'อัตโนมัติ', 0: 'สวยสุด', 2: 'กลาง', 4: 'เร็วสุด' };

class App {
  constructor() {
    this.ui = $('#ui'); this.canvas = $('#c'); this.prefs = store.get('studio'); this.snd = new Sound(); this.input = new Input(this.canvas); this.input.onKey = (c, e) => { if (!this.busy && !e.ctrlKey && !e.metaKey) { if (c === 'KeyM') this.mute(); else this.cur?.key?.(c); } };
    this.q = { level: 0, fx: 2, auto: true }; const p = url.get('q') ?? this.prefs.quality ?? 'auto'; if (p !== 'auto') { this.q.auto = false; this.q.level = +p; } else if (matchMedia('(pointer:coarse)').matches) this.q.level = 1; this.q.fx = LEVELS[this.q.level].fx;
    this.box = { x: 0, y: 0, w: innerWidth, h: innerHeight }; this.fit = ['full', 'full']; this.ms = []; this.now = 0; this.rec = new Recorder(this);
    addEventListener('resize', () => this.layout()); for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(e, () => { if (this.snd.ctx?.state !== 'running') this.snd.unlock(); }, true); document.addEventListener('visibilitychange', () => { if (document.hidden) this.cur?.stop?.(); if (!this.busy && !this.rec.on) this.snd.sleep(document.hidden); });
    if (this.prefs.mute) this.snd.muted = true; for (const k of ['music', 'sfx']) if (this.prefs['vol_' + k] !== undefined) this.snd.vol[k] = this.prefs['vol_' + k];
  }
  setPref(k, v) { this.prefs[k] = v; store.set('studio', this.prefs); }

  // ------------------------------------------------------------ โหลด
  async boot() {
    const bar = $('#load i'), txt = $('#load p'), t0 = performance.now(); this.list = await (await fetch('episodes/index.json')).json(); const id = url.get('ep') ?? this.prefs.ep, pick = this.list.find(q => q.id === id) ?? (url.has('ep') ? { id } : this.list[0]);      // ?ep=ชื่อ เปิดตอนที่ยังไม่อยู่ในรายการได้
    const ep = this.ep = (await import(`../../episodes/${pick.id}/index.js`)).default; this.R = new Renderer(this.canvas, { quality: matchMedia('(pointer:coarse)').matches ? 'low' : 'high' }); const as = new Assets('assets/', this.R.gl); this.S = new Stage(this.R, as);
    // แถบโหลด: นับตามขนาดไฟล์โมเดลที่ได้รับจริง (80%) + จำนวนชิ้นที่จัดเสร็จ (20%)
    const size = await fetch('assets/models/sizes.json').then(r => r.json()).catch(() => ({})), L = ep.load, got = {}, need = [...new Set([...L.models, ...Object.values(L.chars).map(c => 'char_' + c), ...L.sets.flatMap(s => [SETS[s].model, ...(SETS[s].needs ?? [])])])], all = need.reduce((s, k) => s + (size[k] ?? 0), 0), N = L.models.length + Object.keys(L.chars).length + L.sets.length + 2; let n = 0;
    const show = () => { if (this.failed) return; const b = Math.min(all, need.reduce((s, k) => s + Math.min(got[k] ?? 0, size[k] ?? 0), 0)), k = all ? b / all : 0; bar.style.width = k * 80 + n / N * 20 + '%'; txt.textContent = k < 1 && b ? `กำลังโหลด ${(b / 1e6).toFixed(0)} จาก ${(all / 1e6).toFixed(0)} MB` : 'กำลังจัดฉาก…'; }, step = () => { n++; show(); }; as.onBytes = (k, v) => { got[k] = v; show(); };
    await Promise.all([this.S.load(ep.load, step), this.snd.load().then(step), (ep.music === null ? Promise.resolve() : this.snd.loadMusic(`episodes/${ep.id}/${ep.music ?? 'music.mp3'}`)).then(step)]);
    this.D = new Director(this.S, ep); this.cues = this.D.cues(); this.S.beforeRender = S => this.#cheap(S); this.icons = ep.play?.shop ? makeIcons(this.S, ep.play.shop.items) : {}; this.layout(true); console.info('โหลดเสร็จ', Math.round(performance.now() - t0), 'ms');
    const start = url.get('mode'); this.last = performance.now(); requestAnimationFrame(() => this.#loop()); $('#load').classList.add('done'); if (start) { this.go(start); return; }
    this.go('menu');
  }
  open(id) { this.setPref('ep', id); url.has('ep') ? location.assign(location.pathname) : location.reload(); }
  pic(id) { return this.icons[id] ? el('img.pic', { src: this.icons[id], alt: '' }) : null; }

  // ------------------------------------------------------------ โหมด
  go(mode, opt = {}) {
    if (this.rec.on) this.toggleRec(); this.cur?.leave?.(); this.ui.replaceChildren(); this.input.take(); this.input.joy = false; this.mode = mode; const M = { menu: () => new Menu(this), play: () => new Play(this), free: () => new Free(this), watch: () => new Player(this, false), studio: () => new Player(this, true) }; const c = (M[mode] ?? M.menu)(); document.body.dataset.mode = mode; this.cur = c; c.enter(opt); this.ms = []; this.input.taps = 0;
  }
  // ------------------------------------------------------------ จอ
  setFit(a, layout = a) { this.fit = [a, layout]; this.layout(true); }
  layout(force) {
    if (!this.R || this.busy) return; const [a, how] = this.fit, W = innerWidth, H = innerHeight, tall = H > W * 1.05; let r = { x: 0, y: 0, w: W, h: H };
    if (how === 'watch') r = { x: 0, y: 62, w: W, h: H - 62 - 92 }; else if (how === 'studio') r = tall ? { x: 0, y: 62, w: W, h: H * .50 - 62 } : { x: 0, y: 62, w: W - 330, h: H - 62 - 92 };
    const as = ASPECTS.find(q => q.id === a)?.r; if (as) { const w = Math.min(r.w, r.h * as), h = w / as; r = { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h }; } const b = this.box = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) };
    Object.assign(this.canvas.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }); this.canvas.classList.toggle('framed', !!as);
    if (this.rec.on) return; const L = LEVELS[this.q.level], d = Math.min(devicePixelRatio || 1, 2), cap = Math.sqrt(2.1e6 / (b.w * b.h * d * d)), k = d * Math.min(1, cap) * L.s; this.q.fx = L.fx; this.S.lodAt = [6, 4.6, 3.4][L.fx]; this.R.setSize(Math.max(64, Math.round(b.w * k / 2) * 2), Math.max(64, Math.round(b.h * k / 2) * 2));
  }
  fullscreen() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); }
  #cheap(S) { const L = S.R.look, f = this.q.fx; if (f < 2) L.aperture = 0; if (f < 1) L.ao = 0; S.L.sun.shadow.autoUpdate = true; }
  /** วัดความลื่น แล้วลด/เพิ่มระดับภาพเอง */
  #tune(ms) {
    if (!this.q.auto || document.hidden || ms > 400) return; const M = this.ms; M.push(ms); if (M.length < 45) return; const s = [...M].sort((a, b) => a - b), mid = s[22]; this.ms = [];
    if (mid > 27 && this.q.level < LEVELS.length - 1) { this.q.level += mid > 60 ? 2 : 1; this.q.level = Math.min(this.q.level, LEVELS.length - 1); this.layout(true); this.good = 0; }
    else if (mid < 17.5 && this.q.level > (matchMedia('(pointer:coarse)').matches ? 1 : 0)) { if (++this.good > 6 && !this.tried) { this.tried = true; this.q.level--; this.layout(true); } }
  }
  #loop() {
    requestAnimationFrame(() => this.#loop()); if (this.busy) { this.last = performance.now(); return; } const n = performance.now(), dt = Math.min(.08, (n - this.last) / 1000); this.#tune(n - this.last); this.last = n; this.now += dt; this.cur?.frame(dt, this.now); this.frames = (this.frames ?? 0) + 1;
    const s = this.input.stick; if (s) { this.stk ??= document.body.appendChild(el('div.stick', {}, el('i'))); this.stk.style.display = ''; this.stk.style.transform = `translate(${s.x0}px,${s.y0}px)`; const dx = s.x - s.x0, dy = s.y - s.y0, m = Math.max(1, Math.hypot(dx, dy) / 52); this.stk.firstChild.style.transform = `translate(${dx / m}px,${dy / m}px)`; } else if (this.stk) this.stk.style.display = 'none';
  }
  // ------------------------------------------------------------ เสียง + อัด + ตั้งค่า
  mute(v = !this.snd.muted) { this.snd.setMute(v); this.setPref('mute', v); for (const b of document.querySelectorAll('.snd')) b.replaceChildren(icon(v ? 'mute' : 'sound')); }
  soundButton() { return ibtn(this.snd.muted ? 'mute' : 'sound', 'เปิด/ปิดเสียง', () => this.mute(), 'snd'); }
  recButton() { if (!('MediaRecorder' in window) || !this.canvas.captureStream) return null; return this.recB = ibtn('rec', 'อัดคลิป', () => this.toggleRec(), 'rec'); }
  async toggleRec() {
    const b = this.recB; if (this.rec.on) { clearInterval(this.recT); b?.classList.remove('on'); b?.replaceChildren(icon('rec')); const f = await this.rec.stop(); this.layout(true); if (f?.blob.size) saveBox(this, f.blob, f.name, 'อัดเสร็จแล้ว!'); return; }
    const { w, h } = this.box, L = this.q.level < 2 ? 1080 : this.q.level < 4 ? 720 : 540, k = L / Math.min(w, h), t = this.q.auto; this.q.auto = false; this.recAuto = t; this.R.setSize(Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2); this.rec.start(); b?.classList.add('on'); const t0 = performance.now(), tick = () => b?.replaceChildren(icon('stop'), `${Math.floor((performance.now() - t0) / 60000)}:${String(Math.floor((performance.now() - t0) / 1000) % 60).padStart(2, '0')}`); tick(); this.recT = setInterval(tick, 500); this.q.auto = t;
  }
  settings() {
    const S = (k, th) => el('label', {}, th, el('input', { type: 'range', min: 0, max: 1, step: .05, value: this.snd.vol[k], oninput: e => { this.snd.setVol(k, +e.target.value); this.setPref('vol_' + k, +e.target.value); } }));
    const cur = String(this.prefs.quality ?? 'auto'), q = el('div.seg', {}, ...['auto', '0', '2', '4'].map(k => el('button' + (k === cur ? '.on' : ''), { onclick: e => { this.setPref('quality', k); this.q.auto = k === 'auto'; if (k !== 'auto') this.q.level = +k; this.ms = []; this.layout(true); [...q.children].forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, NAMES[k])));
    const m = el('div.modal', { onclick: e => e.target === m && m.remove() }, el('div.m-box', {}, el('h2', {}, 'ตั้งค่า'), S('music', 'เพลง'), S('sfx', 'เสียงเอฟเฟกต์'), el('div.p-h', {}, 'ความคมชัดของภาพ'), q, el('button.btn.red', { onclick: () => m.remove() }, 'เสร็จ'))); this.ui.append(m);
  }
}
const app = window.app = new App();
app.boot().catch(e => { console.error(e); app.failed = true; $('#load p').replaceChildren(/WebGL/i.test(e.message) ? 'เครื่องนี้เปิดภาพ 3 มิติไม่ได้ ลองใช้ Chrome หรือ Edge รุ่นใหม่' : 'โหลดเกมไม่ครบ ตรวจอินเทอร์เน็ตแล้วลองใหม่', el('br'), el('button.btn.red', { onclick: () => location.reload(), style: 'margin-top:18px' }, 'ลองใหม่')); });
