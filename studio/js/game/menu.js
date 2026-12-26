// หน้าแรก: เชฟยืนโยกอยู่หลังเคาน์เตอร์พร้อมจานเด่นของตอน แล้วเลือกว่าจะทำอะไร
import * as U from '../engine/util.js';
import * as A from '../acting.js';
import { el, icon, ibtn, mmss } from './ui.js';
import { EMOTES } from './roam.js';
const { lerp, seg, smooth, E } = U;
/** คำในวงเล็บไม่ถูกตัดขึ้นบรรทัดใหม่กลางคำ */
const nb = s => s.split(/(\([^)]*\))/).filter(Boolean).map(q => q[0] === '(' ? el('span.nb', {}, q) : q);

export class Menu {
  constructor(app) { this.app = app; }
  enter() {
    const { app } = this, ep = app.ep, D = app.D; app.setFit('full'); this.t = 0; this.em = { e: EMOTES[0], t: -.5 };
    const big = (ic, a, b, go, cls = '') => el('button.mb' + cls, { onclick: () => { app.snd.sfx('pop'); app.go(...go); } }, icon(ic, 30), el('span', {}, el('b', {}, a), el('small', {}, b)));
    this.root = el('div.menu', {},
      el('div.logo', {}, el('b', {}, 'โลกจิ๋ว'), el('span', {}, 'สตูดิโอ')),
      el('div.m-side', {}, app.soundButton(), ibtn('gear', 'ตั้งค่า', () => app.settings()), el('claude-share', { hidden: true }, ibtn('share', 'แชร์เกม', () => { })), document.documentElement.requestFullscreen ? ibtn('full', 'เต็มจอ', () => app.fullscreen()) : null),
      el('div.m-list', {},
        app.list.length > 1 ? el('div.eps', {}, ...app.list.map(q => el('button.ep' + (q.id === ep.id ? '.on' : ''), { onclick: () => q.id !== ep.id && app.open(q.id) }, el('img', { src: `episodes/${q.id}/${q.cover}`, alt: '' }), el('span', {}, ...nb(q.title))))) : null,
        big('play', 'ดูคลิป', `${ep.title} · ${mmss(D.duration)} นาที`, ['watch'], '.red'),
        ep.play ? big('pad', 'เล่นเกม', ep.play.shop ? 'เดินตลาด แล้วลงมือทำเอง' : 'ลงมือทำเอง', ['play'], '.yellow') : null,
        big('walk', 'เดินเล่นอิสระ', 'เลือกตัวละคร เดิน เต้น อัดคลิป', ['free']),
        big('clap', 'ห้องถ่ายทำ', 'เลือกมุมกล้อง แล้วเซฟเป็น MP4', ['studio'])));
    app.ui.append(this.root); app.snd.playMusic({ loop: ep.menuLoop ?? [40, 56], fade: .8 });
  }
  /** ฉากเมนูของตอนเอง: ep.menu(S, t, wide) จัดทุกอย่างรวมกล้อง แล้วคืนตัวละครที่จะให้ทำท่าเมื่อแตะ */
  #own(S, T, dt, beat, wide) {
    const h = this.app.ep.menu(S, T, wide); if (this.em) { const { e } = this.em; this.em.t += dt; const t = this.em.t, k = t < 0 ? 0 : Math.min(smooth(t / .26), smooth((e.dur - t) / .26)); if (t > e.dur) this.em = null; else if (t > 0 && h) { h.tall = 1.34; e.do(S, h, t, T, k, beat); h.tall = 1; } }
    S.finish(); this.app.R.overlay = null; S.render();
  }
  leave() { this.bg?.stop(); this.bg = null; this.root.remove(); this.app.snd.stopMusic(.4); this.app.snd.stopSfx(); }
  key() { }
  frame(dt, now) {
    const { app } = this, { S, R } = app, i = app.input.take(), wide = R.w / R.h > 1.05, ep = app.ep; this.t += dt; const T = now, beat = app.snd.beat(ep.bpm ?? 120), b = beat * Math.PI, w = Math.sin(b);
    if (ep.menuSound && !this.bg && app.snd.ctx?.state === 'running') this.bg = app.snd.loop(ep.menuSound);
    if (i.taps && !this.em) { const L = EMOTES.filter(e => e.dur); const e = L[Math.floor(Math.random() * L.length)]; this.em = { e, t: 0 }; e.sfx?.forEach((n, j) => app.snd.sfx(n, { delay: j * .12, gain: .8 })); }
    S.begin(T); S.T = T; S.lt = this.t; if (ep.menu) { this.#own(S, T, dt, beat, wide); return; } const kit = S.sets.kitchen; S.use(kit ? 'kitchen' : Object.keys(S.sets)[0], 'day'); if (kit) S.clock(10.2);
    const who = S.chars.chef ? 'chef' : Object.keys(S.chars)[0], h = S.char(who).at(0, 0, .02, 0); if (who === 'chef') h.show('hat', true).show('apron', true);
    h.face('happy').body({ hips: [0, 0, .035 * w], chest: [0, 0, -.03 * w], head: [0, 0, .05 * w], hy: .008 * Math.abs(Math.cos(b)) }); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; h.hand(q, { p: [m * .27, .762, .30], f: h.dir(-m * .15, -.1, 1), d: [0, -1, 0], pose: 'relax', anchor: 'palm' }); }
    if (this.em) { const { e } = this.em; this.em.t += dt; const t = this.em.t, k = t < 0 ? 0 : Math.min(smooth(t / .26), smooth((e.dur - t) / .26)); if (t > e.dur) this.em = null; else if (t > 0) e.do(S, h, t, T, k, beat); }
    ep.menuDress?.(S, T); S.shadowBox([0, .9, .35], .95);
    const s = Math.sin(this.t * .22), z = wide ? 2.30 : 2.62; S.camera([.30 * s + (wide ? .12 : 0), wide ? 1.16 : 1.24, z], wide ? [-.50, .96, .1] : [.02, 1.00, .1], wide ? 52 : 46, { aperture: .010, focus: z - .20, hand: .4 });
    S.finish(); R.overlay = null; S.render();
  }
}
