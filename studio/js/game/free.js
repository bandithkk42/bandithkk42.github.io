// เดินเล่นอิสระ: เลือกฉาก ตัวละคร ท่าทาง มุมกล้อง แล้วอัดเป็นคลิปได้เลย
import { Roam, ROAM_VIEWS, EMOTES } from './roam.js';
import { CAST } from '../cast.js';
import { SETS } from '../sets.js';
import * as A from '../acting.js';
import { el, icon, ibtn, camBar } from './ui.js';
import { ASPECTS } from './player.js';

export class Free {
  constructor(app) { this.app = app; }
  enter() {
    const { app } = this, { S } = app; this.st = { set: S.sets.market ? 'market' : Object.keys(S.sets)[0], mood: 'day', who: S.chars.chef ? 'chef' : Object.keys(S.chars)[0], basket: false, extras: true, ...(app.prefs.free ?? {}) }; if (!S.sets[this.st.set]) this.st.set = Object.keys(S.sets)[0]; if (!S.chars[this.st.who]) this.st.who = Object.keys(S.chars)[0];
    app.input.joy = true; app.setFit(app.prefs.freeFit ?? 'full', 'free'); this.root = el('div.free'); app.ui.append(this.root); this.#make(); this.#dom(); app.snd.playMusic({ loop: app.ep.play?.music?.shop ?? app.ep.menuLoop ?? [40, 56], fade: .8 });
  }
  leave() { this.root.remove(); this.app.input.joy = false; this.app.snd.stopMusic(.3); this.app.snd.stopSfx(); }
  #make(keep) {
    const { st, app } = this, old = this.roam, shop = app.ep.play?.shop, here = st.extras && shop && shop.set === st.set, vend = (here ? shop.vendors : []).filter(v => v.char !== st.who).map(v => ({ ...v, happy: 0 })), walk = (here ? shop.walkers : []).filter(v => v.char !== st.who);
    this.roam = new Roam(app, { set: st.set, mood: st.mood, who: st.who, outfit: st.who === 'chef' ? { hat: st.hat ?? true, apron: st.hat ?? true } : null, vendors: vend, walkers: walk, basket: st.basket ? (S, h, T) => { const b = A.basketSide(S, h, T); S.fillBasket?.(b, 99); return b; } : null });
    if (keep && old) { Object.assign(this.roam, { x: old.x, z: old.z, ry: old.ry, yaw: old.yaw, phase: old.phase }); } if (old) { this.roam.view = old.view; this.roam.dist = old.dist; this.roam.pitch = old.pitch; this.roam.orbit = old.orbit; } else this.roam.view = 'face';
  }
  #set(o, keep = true) { Object.assign(this.st, o); this.app.setPref('free', this.st); this.#make(keep); this.#dom(); this.app.snd.sfx('tick'); }
  #dom() {
    const { app, st } = this, S = app.S, seg = (list, cur, fn) => el('div.seg', {}, ...list.map(([id, th]) => el('button' + (id === cur ? '.on' : ''), { onclick: () => fn(id) }, th)));
    const def = SETS[st.set], cams = camBar(ROAM_VIEWS, this.roam.view, id => { this.roam.view = id; this.roam.orbit.yaw = .4; app.snd.sfx('tick'); }); this.cams = cams;
    this.root.replaceChildren(
      el('div.hud-top', {}, ibtn('home', 'กลับเมนู', () => app.go('menu')), seg(Object.keys(S.sets).map(k => [k, SETS[k].th]), st.set, id => this.#set({ set: id, mood: 'day' }, false)), el('div.sp'), app.recButton(), app.soundButton()),
      this.whoB = el('div.who' + (this.open ? '.open' : ''), {}, el('button.who-h', { onclick: () => { this.open = !this.open; this.whoB.classList.toggle('open', this.open); } }, icon('smile', 18), CAST[S.chars[st.who].name]?.th ?? st.who), ...Object.keys(app.ep.load.chars).map(k => el('button' + (k === st.who ? '.on' : ''), { onclick: () => this.#set({ who: k }) }, CAST[S.chars[k].name]?.th ?? k)), el('hr'), st.who === 'chef' ? el('button.tg' + (st.hat ?? true ? '.on' : ''), { onclick: () => this.#set({ hat: !(st.hat ?? true) }) }, 'ชุดเชฟ') : null, el('button.tg' + (st.basket ? '.on' : ''), { onclick: () => this.#set({ basket: !st.basket }) }, 'ถือตะกร้า'), Object.entries(def.times).slice(1).map(([id, th]) => el('button.tg' + (st.mood === id ? '.on' : ''), { onclick: () => this.#set({ mood: st.mood === id ? 'day' : id }) }, th)), app.ep.play?.shop?.set === st.set ? el('button.tg' + (st.extras ? '.on' : ''), { onclick: () => this.#set({ extras: !st.extras }) }, 'มีคนอื่น') : null),
      cams, el('div.hud-foot', {}, el('div.emos', {}, ...EMOTES.map((e, i) => el('button.emo', { onclick: () => this.roam.play(e.id) }, e.th, app.input.touch ? null : el('kbd', {}, (i + 1) % 10)))), el('div.fits', {}, seg([['full', 'เต็มจอ'], ...ASPECTS.map(a => [a.id, a.th])], app.prefs.freeFit ?? 'full', id => { app.setPref('freeFit', id); app.setFit(id, 'free'); this.#dom(); }), el('div.hint', {}, app.input.touch ? 'ลากนิ้วซ้ายเพื่อเดิน ลากขวาเพื่อหมุนกล้อง' : 'เดิน W A S D · วิ่ง Shift · ลากเมาส์หมุนกล้อง · เปลี่ยนมุม C'))));
  }
  key(c) { if (c === 'KeyC') this.cams.next(1); const m = c.match(/^Digit(\d)$/); if (m) { const e = EMOTES[(+m[1] + 9) % 10]; if (e) this.roam.play(e.id); } if (c === 'KeyR') this.app.toggleRec(); }
  frame(dt, now) {
    const { app, roam } = this, { S } = app, i = roam.drag(app.input.take()); roam.update(dt, app.input.walk(), i); for (const v of roam.vendors) { const d = Math.hypot(v.at[0] - roam.x, v.at[2] - roam.z); if (d < 2.2 && !v.near) { v.near = true; v.happy = 1.6; } else if (d > 3) v.near = false; v.happy = Math.max(0, v.happy - dt); }
    S.begin(now); S.T = now; roam.pose(S, now); roam.camera(S, dt); S.finish(); S.R.overlay = null; S.render();
  }
}
