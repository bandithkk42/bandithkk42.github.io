// หน้าหมุนดูตัวละคร (cast.html): หมุนดูรอบตัว แตะเลขแล้วจดว่าอยากแก้อะไร ลองเลื่อนปรับสัดส่วน หน้า สี สด ๆ
// เปิดตัวอื่น: cast.html?who=auntie   จุดที่มีเลขกับมุมมองอยู่ใน js/ink/parts.js
import { Renderer } from '../engine/core.js';
import { openStage } from '../engine/open.js';
import { clamp, lerp, smooth, TAU } from '../engine/util.js';
import { CAST } from '../ink/cast.js';
import { PARTS, WHOLE, VIEWS, locate } from '../ink/parts.js';
import { EMOTES } from '../ink/emotes.js';
import { $, el, icon, ibtn, store } from './ui.js';

const PI = Math.PI, FOV = 20, TF = Math.tan(FOV * PI / 360), WHO = CAST[new URLSearchParams(location.search).get('who')] ? new URLSearchParams(location.search).get('who') : 'girl', SPEC = CAST[WHO], KEY = 'cast-' + WHO, ROLE = WHO === 'girl' ? 'ตัวละครหลัก' : 'ตัวละคร';
const TURNS = [['หน้า', 0], ['เฉียง', -.70], ['ข้าง', -PI / 2], ['หลัง', PI]];
const FACE = { calm: 'นิ่ง', smile: 'ยิ้ม', happy: 'ยิ้มกว้าง', joy: 'ดีใจ', laugh: 'หัวเราะ', focus: 'ตั้งใจ', down: 'มองลง', surprise: 'ตกใจ', wow: 'ว้าว', smell: 'ดมหอม', blow: 'เป่า', bite: 'กัด', chew: 'เคี้ยว', savor: 'อร่อย' };
const POSE = { stand: 'ยืน', open: 'กางแขน', walk: 'เดิน', hand: 'ชูมือ', wave: 'โบกมือ', wai: 'ไหว้', clap: 'ปรบมือ', joy: 'กระโดด', dance: 'เต้น', think: 'คิด', love: 'ปลื้ม', ok: 'เยี่ยม', point: 'ชี้', sleepy: 'ง่วง' }, LOOP = { wave: 2.4, wai: 2.6, joy: 2.5, ok: 2.2, point: 2.2 };
const LEVELS = [1, .82, .70, .58, .46, .36];      // เครื่องวาดไม่ทัน: ย่อขนาดภาพที่วาด

// ------------------------------------------------------------ ตัวเลื่อนกับสีที่ลองปรับได้
const same = (v, b) => Math.abs(v - b) < 1e-6, pct = (v, b) => same(v, b) ? 'เท่าเดิม' : Math.round(v / b * 100) + '%', dif = (k, u) => (v, b) => { const d = (v - b) * k; return same(v, b) ? 'เท่าเดิม' : (d > 0 ? '+' : '−') + Math.abs(d).toFixed(1) + ' ' + u; };
const DIALS = [
  { id: 'size', th: 'สัดส่วน', view: 'full', rows: [['head', 'ขนาดหัว', .92, 1.36, .01, pct], ['neck', 'ความยาวคอ', -.05, .03, .002, dif(100, 'ซม.')], ['sh', 'ความกว้างไหล่', -.04, .03, .001, dif(200, 'ซม.')]] },
  { id: 'eye', th: 'ตา', view: 'face', rows: [['eye', 'ขนาดตา', .74, 1.34, .01, pct], ['eyeH', 'ตาเปิดกว้าง', .6, 1.3, .01, pct], ['ex', 'ระยะห่างตา', 26, 36, .2, dif(2, 'มม.')]] },
  { id: 'brow', th: 'คิ้ว', view: 'face', rows: [['browW', 'คิ้วหนา', .4, 2.2, .05, pct], ['browY', 'คิ้วสูงต่ำ', -6, 6, .2, dif(1, 'มม.')], ['browA', 'หัวคิ้วยกขึ้น', -1, 1, .05, dif(10, '')]] },
  { id: 'lips', th: 'จมูก ปาก', view: 'face', rows: [['noseK', 'ขนาดจมูก', 0, 1.8, .05, pct], ['mouthW', 'ความกว้างปาก', .6, 1.6, .02, pct], ['lipK', 'สีริมฝีปาก', 0, 1, .05, (v, b) => same(v, b) ? 'เท่าเดิม' : Math.round(v * 100) + '%']] },
  { id: 'hue', th: 'สี', hues: [
    ['hair', 'สีผม', ['#241f22', '#7a4b36', '#6e2f2b', '#d9b074', '#e59bb0', '#5b7391']], ['iris', 'สีตา', ['#4a4a55', '#6fb6e8', '#8ccf96', '#b79be0', '#f0a24a', '#d9606a']], ['skin', 'สีผิว', ['#fde3cf', '#f1bd97', '#dfa47c', '#c08560']],
    ['tee', 'สีเสื้อ', ['#f3b9bd', '#a9cbe4', '#f5d98a', '#a9d0b4', '#cf4a4a', '#3d4f7d']], ['skirt', 'สีกระโปรง', ['#46557f', '#b5484c', '#94694f', '#6f9277', '#3c3640', '#f0e6d6']], ['band', 'ยางรัดผม', ['#3f7fd0', '#f0c04a', '#f7f0e6', '#2e2a30', '#5fa777', '#e58fb0']]] },
  { id: 'line', th: 'เส้น', rows: [['ink', 'เส้นหมึกหนา', 2.6, 8.6, .2, pct]] },
];
const ROWS = DIALS.flatMap(d => d.rows ?? []), HUES = DIALS.flatMap(d => d.hues ?? []);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join(''), like = (h, b, s) => { const H = rgb(h), B = rgb(b), S = rgb(s); return hex(H.map((x, i) => x * S[i] / Math.max(1, B[i]))); };      // สีเงาตามสัดส่วนเดิมของชิ้นนั้น

class Viewer {
  constructor() {
    this.canvas = $('#c'); this.box = $('#stage'); const p = this.saved = store.get(KEY); this.notes = p.notes ?? {}; this.tw = p.tw ?? {}; this.now = 0; this.ms = []; this.level = matchMedia('(pointer:coarse)').matches ? 1 : 0;
    this.st = { view: VIEWS[0], ry: 0, el: VIEWS[0].el, zoom: 1, px: 0, py: 0, face: 'smile', pose: 'stand', t0: 0, pins: true, spin: false, tab: 'view', dial: 'size' }; this.cur = { at: [...VIEWS[0].at], h: VIEWS[0].h, w: VIEWS[0].w }; this.goal = null; this.pin = {}; this.pad = [66, 66];
  }
  async boot() {
    const bar = $('#load i'), txt = $('#load p'); this.R = new Renderer(this.canvas, { quality: 'low' }); const S = this.S = await openStage(this.R, { style: 'ink' }), L = { sets: ['paper'], chars: { [WHO]: WHO }, models: [] };
    const size = await fetch('assets/models/sizes.json').then(r => r.json()).catch(() => ({})), all = S.files(L).reduce((s, k) => s + (size[k] ?? 0), 0) || 1; S.assets.onBytes = (k, v) => { const f = Math.min(1, v / all); bar.style.width = f * 92 + '%'; txt.textContent = f < 1 ? `กำลังโหลด ${(v / 1e6).toFixed(1)} จาก ${(all / 1e6).toFixed(1)} MB` : 'กำลังแต่งตัว'; };
    await S.load(L); const c = this.ch = S.chars[WHO]; S.leadName = WHO; if (c.mane) Object.assign(VIEWS.find(v => v.id === 'hair'), { at: [0, 1.315, -.01], h: .90, w: .60, el: .03 });      // ผมยาว: ให้เห็นถึงปลาย
    const o = c.faceKit.o; this.base = { head: 1, neck: 0, sh: 0, ...SPEC.fit, eye: o.eye, eyeH: o.eyeH, ex: o.ex, browW: o.browW, browY: o.browY, browA: o.browA, noseK: o.noseK, mouthW: o.mouthW, lipK: o.lipK, ink: S.R.look.ink, hair: SPEC.hair[0], iris: o.iris[2], skin: SPEC.skin[0], tee: SPEC.tee[0], skirt: SPEC.skirt[0], band: SPEC.band[0] }; this.irisAll = [...o.iris]; this.browC = o.brow; this.apply();
    this.ui(); this.touch(); this.layout(); addEventListener('resize', () => this.layout()); new ResizeObserver(() => this.layout()).observe(this.box); const vv = window.visualViewport; vv?.addEventListener('resize', () => document.body.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'));
    this.last = performance.now(); this.frame(0); $('#load').classList.add('done'); const loop = () => { requestAnimationFrame(loop); if (this.still) return; const n = performance.now(), dt = Math.min(.08, (n - this.last) / 1000); this.tune(n - this.last); this.last = n; this.frame(dt); }; requestAnimationFrame(loop); document.addEventListener('visibilitychange', () => { if (document.hidden && this.dirty) { clearTimeout(this.sv); this.push(); } }); this.cloud();
  }
  // ------------------------------------------------------------ วาดหนึ่งเฟรม
  frame(dt) {
    const { S, st, cur } = this, V = st.view, k = 1 - Math.exp(-dt * 8), t = this.now += dt; for (const n of ['h', 'w']) cur[n] = lerp(cur[n], V[n], k); cur.at = cur.at.map((x, i) => lerp(x, V.at[i], k));
    const g = this.goal; if (g) { for (const n in g) { st[n] = lerp(st[n], g[n], k); if (Math.abs(st[n] - g[n]) < .001) { st[n] = g[n]; delete g[n]; } } if (!Object.keys(g).length) this.goal = null; } else if (!this.held) { if (st.spin) st.ry += dt * .65; else if (this.vr) { st.ry += this.vr * dt; this.vr *= Math.exp(-dt * 4.5); if (Math.abs(this.vr) < .02) this.vr = 0; } }
    S.begin(t); S.T = t; S.use('paper', 'day'); const c = S.char(WHO).at(0, 0, 0, st.ry); this.pose(c, t - st.t0, t); if (st.face) c.face(st.face); if (this.still) c.p.blink = false; S.R.look.ink = this.ink;
    const T = c.local(...cur.at), a = this.W / this.H, [pt, pb] = this.pad, d = Math.max(cur.h / 2 / TF * this.H / (this.H - pt - pb), cur.w / 2 / (TF * a)) / st.zoom, el_ = clamp(st.el, -.45, 1.25); this.ppm = this.H / (2 * TF * d); T.x += st.px; T.y = clamp(T.y + st.py, -.1, 1.8) + (pt - pb) / 2 / this.ppm; const y = Math.max(.03, T.y + Math.sin(el_) * d);      // ภาพอยู่กลางที่ว่างระหว่างแถบปุ่มบนกับล่าง
    S.shadowBox([T.x, clamp(T.y, .2, 1.45), T.z], clamp(cur.h / st.zoom * .72, .34, 1.15)); S.camera([T.x, y, T.z + Math.cos(el_) * d], [T.x, T.y, T.z], FOV, { hand: 0 }); S.cam.fov = FOV; S.cam.aspect = a; S.cam.updateProjectionMatrix(); S.finish(); this.R.overlay = null; S.render(); this.place(dt);
  }
  pose(c, t, T) {
    const p = this.st.pose, k = smooth(t / .3); if (p === 'open') for (const s of ['L', 'R']) c.arm(s, 0, lerp(.10, .92, k), .08, 'open'); else if (p === 'walk') c.walk(T * 5.4, .8 * k); else if (p === 'hand') { const was = c.snap('R'); c.hand('R', { p: c.local(-.415, 1.225, .16), f: c.dir(-.05, 1, .04), d: c.dir(0, 0, 1), pose: 'open', anchor: 'wrist', pole: c.dir(-.6, -1, -.15), elbow: 0 }).ease('R', was, k); }
    else if (EMOTES[p]) EMOTES[p](this.S, c, LOOP[p] ? t % LOOP[p] : t, T, k, T * 2);
  }
  /** ภาพนิ่งให้ tools/cast_sheet.mjs: ตั้งมุมแล้ววาดเฟรมเดียว คมเต็มจอ ไม่มีปุ่ม  -> พิกัดบนจอของพื้น คาง ยอดหัว */
  shot({ view = 'full', ry = 0, el: e, face = 'smile', pose = 'stand', pins = false, t = 1.2, zoom = 1, pad = [10, 10] } = {}) {
    const V = VIEWS.find(v => v.id === view); this.still = this.bare = true; document.body.classList.add('bare'); this.pad = pad; this.tip?.remove(); this.goal = null; this.vr = 0; Object.assign(this.st, { view: V, ry, el: e ?? V.el, zoom, px: 0, py: 0, face, pose, pins, spin: false, t0: t - 1 }); this.cur = { at: [...V.at], h: V.h, w: V.w };
    const r = this.box.getBoundingClientRect(), d = devicePixelRatio; this.W = r.width; this.H = r.height; this.R.setSize(Math.round(r.width * d), Math.round(r.height * d)); for (const id in this.pin) { const q = this.pin[id]; q.b.remove(); q.l.remove(); q.d.remove(); delete this.pin[id]; } this.now = t; this.frame(0);
    const c = this.ch, y = v => (.5 - v.project(this.S.cam).y * .5) * this.H, G = this.span ??= (() => { let top = 0, chin = 9; for (const n of ['hair', 'headband', 'hat']) for (const m of c.m[n] ?? []) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i)); } for (const m of c.m.face) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < .004 && P.getZ(i) > .05 && P.getY(i) > 1.38) chin = Math.min(chin, P.getY(i)); } return { top, chin }; })(), at = v => locate(c, { at: ['head', 0, v - c.rp.head.y, 0] }, this.S.cam).p, a = at(G.top), b = at(G.chin); return { H: this.H, cm: a.y * 100, heads: a.y / (a.y - b.y), top: y(a.clone()), chin: y(b.clone()), floor: y(c.local(0, 0, 0)) };
  }
  // ------------------------------------------------------------ ป้ายเลข: เรียงชิดขอบซ้ายขวา มีเส้นโยงไปที่จุดจริง
  place(dt) {
    const { S, W, H, pin, ch } = this, close = this.ppm > 560, on = [], cx = W / 2, R = Math.min(W / 2 - 8, H * .46), top = this.bare ? 22 : 82, bot = H - (this.bare ? 20 : 74);
    if (this.st.pins) for (const p of [...PARTS, HEAD]) {
      if (p === HEAD ? close : p.head ? !close : false) continue; const { p: q, face } = locate(ch, p, S.cam); if (face < (p.min ?? .02)) continue; const v = q.project(S.cam), x = (v.x * .5 + .5) * W, y = (.5 - v.y * .5) * H; if (x < 4 || x > W - 4 || y < Math.max(4, top - 40) || y > Math.min(H - 4, bot + 40)) continue; on.push({ p, x, y });
    }
    for (const id in pin) if (!on.some(o => o.p.id === id)) { const q = pin[id]; q.b.remove(); q.l.remove(); q.d.remove(); delete pin[id]; }
    for (const o of on) { const q = pin[o.p.id] ??= this.newPin(o.p), s = q.side ?? (o.p.side ?? (o.x < cx ? -1 : 1)); o.q = q; o.s = o.p.side ?? (Math.abs(o.x - cx) > 16 ? (o.x < cx ? -1 : 1) : s); o.ty = clamp(o.y, top, bot); }
    for (const s of [-1, 1]) { const L = on.filter(o => o.s === s).sort((a, b) => a.y - b.y || a.p.n - b.p.n), G = 34; for (let i = 0; i < 40; i++) { let bad = 0; for (let j = 1; j < L.length; j++) { const g = L[j].ty - L[j - 1].ty; if (g < G - .2) { const m = (G - g) / 2; L[j].ty += m; L[j - 1].ty -= m; bad = 1; } } if (L.length) { const lo = top - L[0].ty, hi = L[L.length - 1].ty - bot; if (lo > 0) L[0].ty += lo; if (hi > 0) L[L.length - 1].ty -= hi; } if (!bad) break; } }
    const k = 1 - Math.exp(-(dt || 1) * 16); for (const o of on) { const q = o.q, x = o.s < 0 ? cx - R : cx + R - q.w; if (q.side !== o.s) { q.side = o.s; q.y = o.ty; } q.y = lerp(q.y, o.ty, k); q.b.style.transform = `translate(${x.toFixed(1)}px,${q.y.toFixed(1)}px)`; const e = o.s < 0 ? x + q.w : x; for (const [n, v] of [['x1', e], ['y1', q.y], ['x2', o.x], ['y2', o.y]]) q.l.setAttribute(n, v.toFixed(1)); q.d.setAttribute('cx', o.x.toFixed(1)); q.d.setAttribute('cy', o.y.toFixed(1)); }
  }
  newPin(p) {
    const b = el('button.pin' + (p === HEAD ? '.all' : '') + (this.notes[p.id] ? '.has' : '') + (this.open?.id === p.id ? '.on' : ''), { onclick: () => p === HEAD ? this.look('face') : this.note(p) }, el('i', {}, p === HEAD ? '1-9' : String(p.n)), p.s ?? p.th); $('#pins').append(b); const ns = n => document.createElementNS('http://www.w3.org/2000/svg', n), l = ns('line'), d = ns('circle'); d.setAttribute('r', 3.5); $('#lines').append(l, d); return { b, l, d, w: b.offsetWidth, y: 0 };
  }
  marks() { for (const id in this.pin) { this.pin[id].b.classList.toggle('has', !!this.notes[id]); this.pin[id].b.classList.toggle('on', this.open?.id === id); } const n = this.count(); $('#top .note span:last-child')?.replaceChildren(n ? 'จดไว้ ' + n : 'จด'); }
  count() { return Object.values(this.notes).filter(Boolean).length + (this.diffs().length ? 1 : 0); }
  // ------------------------------------------------------------ ลองปรับ
  apply(T = this.tw) {
    const { ch, base: B } = this, f = k => T[k] ?? B[k], M = ch.mat, two = (m, h, [b, s], k = 1) => { const sh = h === b ? s : like(h, b, s); m.uniforms.uBase.value.set(h); m.uniforms.uShade.value.set(sh); return sh; }; ch.refit({ ...SPEC.fit, head: f('head'), neck: f('neck'), sh: f('sh') });
    const I = this.irisAll, i = f('iris'), hr = f('hair'); Object.assign(ch.faceKit.o, Object.fromEntries(['eye', 'eyeH', 'ex', 'browW', 'browY', 'browA', 'noseK', 'mouthW', 'lipK'].map(k => [k, f(k)])), { iris: i === B.iris ? I : [like(i, I[2], I[0]), like(i, I[2], I[1]), i], brow: hr === B.hair ? this.browC : hex(rgb(hr).map(x => x * .78)) }); ch.faceKit.key = '';
    for (const n of ['skin', 'face']) two(M[n], f('skin'), SPEC.skin); two(M.hair, hr, SPEC.hair); M.hair.uniforms.uHi.value.set(hr === B.hair ? SPEC.hi : hex(rgb(hr).map((x, j) => lerp(x, 255, [.38, .32, .33][j])))); two(M.band, f('band'), SPEC.band);
    const te = two(M.tee, f('tee'), SPEC.tee), sk = two(M.skirt, f('skirt'), SPEC.skirt); M.tee.uniforms.uSeam.value.set(te).multiplyScalar(.62); M.tee.uniforms.uIn.value.set(f('tee') === B.tee ? SPEC.teeIn : hex(rgb(te).map(x => x * .8))); M.skirt.uniforms.uIn.value.set(sk); this.ink = f('ink');
  }
  set(k, v) { if (v === this.base[k] || v === undefined || Math.abs(v - this.base[k]) < 1e-6) delete this.tw[k]; else this.tw[k] = v; this.apply(); this.save(); }
  diffs() { if (!this.base) return []; const o = []; for (const [k, th, , , , f] of ROWS) if (k in this.tw) o.push(`${th} ${f(this.tw[k], this.base[k])}`.trim()); for (const [k, th] of HUES) if (k in this.tw) o.push(`${th} ${this.tw[k]}`); return o; }
  text() { const L = [`อยากแก้${ROLE} (${SPEC.th})`]; for (const p of [WHOLE, ...PARTS]) if (this.notes[p.id]) L.push(`${p.n ? p.n + ' ' : ''}${p.th}: ${this.notes[p.id]}`); const d = this.diffs(); if (d.length) L.push('ลองปรับไว้: ' + d.join(', ')); return L.join('\n'); }
  // ------------------------------------------------------------ เก็บที่จดไว้: ในเครื่องนี้ + ให้ Claude อ่านได้ (เมื่อเปิดในหน้าส่วนตัวของ claude.ai)
  save() { store.set(KEY, { notes: this.notes, tw: this.tw }); this.dirty = true; this.marks(); clearTimeout(this.sv); this.sv = setTimeout(() => this.push(), 700); }
  async cloud() {
    try { const db = await window.claude?.use?.('db'); if (!db) return; const doc = db.doc('notes/' + WHO); let s = await doc.get(); for (let i = 0; i < 4 && s.metadata?.fromCache; i++) { await new Promise(r => setTimeout(r, 2500)); s = await doc.get(); } if (s.exists) { const d = s.data(); this.notes = { ...d.notes, ...this.notes }; this.tw = { ...d.tw, ...this.tw }; this.apply(); store.set(KEY, { notes: this.notes, tw: this.tw }); this.marks(); if (this.st.tab === 'try') this.pane(); } this.doc = doc; this.sent = s.exists ? 'ok' : null; if (this.dirty || (!s.exists && this.count())) this.push(); } catch (e) { console.warn('เก็บขึ้นหน้าส่วนตัวไม่ได้', e.message); }
  }
  async push() { if (!this.doc || !this.dirty && this.sent === 'ok') return; if (this.busy) { this.again = true; return; } this.busy = true; this.dirty = false; try { await this.doc.set({ who: WHO, notes: { ...this.notes }, tw: { ...this.tw }, text: this.text(), at: new Date().toISOString() }); this.sent = 'ok'; } catch (e) { this.sent = 'bad'; this.dirty = true; console.warn(e.message); } this.busy = false; this.tell?.(); if (this.again) { this.again = false; this.push(); } }
  // ------------------------------------------------------------ มุมมอง
  look(id, ry) {
    const v = VIEWS.find(q => q.id === id), st = this.st, was = st.view; st.view = v; if (v.pose && st.pose !== v.pose) this.act(v.pose); else if (was.pose && !v.pose && st.pose === was.pose) this.act('stand'); const to = ry ?? v.ry ?? (was.ry !== undefined ? 0 : null); this.goal = { zoom: 1, px: 0, py: 0, el: v.el }; if (to !== null) this.goal.ry = this.near(to); this.vr = 0; if (to !== null) st.spin = false; this.chrome(); if (st.tab === 'view') this.pane();
  }
  near(a) { const r = this.st.ry; return r + ((a - r) % TAU + TAU * 1.5) % TAU - PI; }
  turn(a) { this.goal = { ...this.goal, ry: this.near(a) }; this.st.spin = false; this.vr = 0; this.chrome(); }
  act(p) { this.st.pose = p; this.st.t0 = this.now; this.st.face = EMOTES[p] ? null : this.st.face ?? 'smile'; if (this.st.tab === 'pose') this.pane(); }
  touch() {
    const P = new Map(), c = this.canvas, st = this.st, two = () => { const [a, b] = [...P.values()]; return { g: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }; let was = null, tp = 0;
    const zoomAt = (k, x, y) => { const z = clamp(st.zoom * k, .55, 7), a = this.ppm, b = a * z / st.zoom, r = c.getBoundingClientRect(); st.px += (x - r.left - this.W / 2) * (1 / a - 1 / b); st.py -= (y - r.top - this.H / 2) * (1 / a - 1 / b); st.zoom = z; this.ppm = b; lim(); }, lim = () => { st.px = clamp(st.px, -.7, .7); st.py = clamp(st.py, -1.3, 1.3); };
    const stop = () => { if (this.goal) { const { ry, ...g } = this.goal; this.goal = null; } this.vr = 0; this.tip?.remove(); };
    c.addEventListener('pointerdown', e => { c.setPointerCapture?.(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.held = true; c.classList.add('drag'); stop(); tp = e.timeStamp; was = P.size === 2 ? two() : null; });
    c.addEventListener('pointermove', e => {
      const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
      if (P.size === 2) { const n = two(); if (was) { zoomAt(n.g / Math.max(1, was.g), n.x, n.y); st.px -= (n.x - was.x) / this.ppm; st.py += (n.y - was.y) / this.ppm; lim(); } was = n; return; }
      if (P.size > 1) return; if (e.shiftKey || e.buttons === 4 || e.buttons === 2) { st.px -= dx / this.ppm; st.py += dy / this.ppm; lim(); return; } st.ry += dx * .0095; st.el = clamp(st.el + dy * .006, -.45, 1.25); const d = Math.max(4, e.timeStamp - tp); tp = e.timeStamp; this.vr = lerp(this.vr ?? 0, clamp(dx * .0095 / d * 1000, -7, 7), .5); this.chrome();
    });
    const up = e => { if (!P.delete(e.pointerId)) return; was = null; this.held = P.size > 0; if (!this.held) { c.classList.remove('drag'); if (e.timeStamp - tp > 70) this.vr = 0; } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); stop(); zoomAt(Math.exp(-e.deltaY * .0014), e.clientX, e.clientY); }, { passive: false }); c.addEventListener('contextmenu', e => e.preventDefault()); c.addEventListener('dblclick', () => this.look(st.view.id));
    addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const s = { ArrowLeft: -.2, ArrowRight: .2 }[e.code]; if (s) { e.preventDefault(); this.goal = { ...this.goal, ry: (this.goal?.ry ?? st.ry) + s }; } if (e.code === 'Escape') this.shut(); });
  }
  // ------------------------------------------------------------ หน้าจอ
  layout() {
    const r = this.box.getBoundingClientRect(); this.W = Math.max(60, r.width); this.H = Math.max(60, r.height); if (this.still) return; const d = Math.min(devicePixelRatio || 1, 2), k = d * Math.min(1, Math.sqrt(2.1e6 / (this.W * this.H * d * d))) * LEVELS[this.level]; this.R.setSize(Math.round(this.W * k / 2) * 2, Math.round(this.H * k / 2) * 2);
  }
  tune(ms) { if (document.hidden || ms > 400) return; const M = this.ms; M.push(ms); if (M.length < 40) return; const mid = [...M].sort((a, b) => a - b)[20]; this.ms = []; if (mid > 30 && this.level < LEVELS.length - 1) { this.level += mid > 70 && this.level < LEVELS.length - 2 ? 2 : 1; this.layout(); } }
  ui() {
    const st = this.st; $('#top').replaceChildren(el('div.name', {}, el('b', {}, SPEC.th), el('small', {}, ROLE)), el('span.sp'), ibtn('tag', 'เปิดหรือปิดเลข', () => { st.pins = !st.pins; this.chrome(); }, 'pn'), ibtn('turn', 'หมุนเอง', () => { st.spin = !st.spin; this.goal = null; this.chrome(); }, 'sn'), el('button.ib.note', { onclick: () => this.list(), 'aria-label': 'ดูสิ่งที่จดไว้' }, icon('note'), el('span', {}, 'จด')));
    $('#turns').replaceChildren(el('div.seg', {}, ...TURNS.map(([th, a]) => el('button', { onclick: () => this.turn(a) }, th))));
    const tabs = [['view', 'ดูส่วนไหน'], ['face', 'สีหน้า'], ['pose', 'ท่าทาง'], ['try', 'ลองปรับ']]; $('#dock').replaceChildren(el('div.seg.tabs', {}, ...tabs.map(([id, th]) => el('button', { 'data-t': id, onclick: () => { st.tab = id; this.pane(true); } }, th))), el('div.pane')); this.pane(true); this.chrome(); this.marks();
    this.tip = el('div.tip', {}, 'ลากเพื่อหมุน ถ่างนิ้วเพื่อซูม', el('br'), 'แตะเลขเพื่อจดว่าอยากแก้อะไร'); this.box.append(this.tip); setTimeout(() => this.tip.remove(), 9000);
  }
  chrome() { const st = this.st, a = Math.atan2(Math.sin(this.goal?.ry ?? st.ry), Math.cos(this.goal?.ry ?? st.ry)); $('#top .pn').classList.toggle('on', st.pins); $('#top .sn').classList.toggle('on', st.spin); [...$('#turns .seg').children].forEach((b, i) => b.classList.toggle('on', !st.spin && Math.abs(Math.atan2(Math.sin(a - TURNS[i][1]), Math.cos(a - TURNS[i][1]))) < .12)); }
  pane(fresh) {
    const st = this.st, P = $('#dock .pane'), y = P.scrollTop, x = P.scrollLeft; document.body.style.setProperty('--dock', `calc(${st.tab === 'try' ? 264 : 174}px + var(--b))`); for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.t === st.tab);
    const picks = (o, cur, fn, cls = '') => el('div.opts' + cls, {}, ...Object.entries(o).map(([k, th]) => el('button.opt' + (k === cur ? '.on' : ''), { onclick: () => { fn(k); this.pane(); } }, th)));
    if (st.tab === 'view') P.replaceChildren(picks(Object.fromEntries(VIEWS.map(v => [v.id, v.th])), st.view.id, k => this.look(k), '.wrap'));
    else if (st.tab === 'face') P.replaceChildren(picks(FACE, st.face, k => { st.face = k; if (st.view.id === 'full') this.look('face'); }));
    else if (st.tab === 'pose') P.replaceChildren(picks(POSE, st.pose, k => { this.act(k); if (['face', 'hair', 'feet', 'hand'].includes(st.view.id) && k !== 'hand') this.look('half', 0); if (k === 'hand') this.look('hand'); }));
    else this.tries(P); if (!fresh) { P.scrollTop = y; P.scrollLeft = x; } else P.scrollTop = P.scrollLeft = 0;
  }
  tries(P) {
    const st = this.st, D = DIALS.find(d => d.id === st.dial), B = this.base, n = Object.keys(this.tw).length, hold = on => { this.apply(on ? {} : this.tw); };
    const cmp = el('button.opt.sm', { disabled: !n, onpointerdown: e => { e.currentTarget.setPointerCapture?.(e.pointerId); hold(true); }, onpointerup: () => hold(false), onpointercancel: () => hold(false) }, 'กดค้างดูของเดิม'), back = el('button.opt.sm', { disabled: !n, onclick: () => { this.tw = {}; this.apply(); this.save(); this.pane(); } }, 'คืนค่าเดิม'); for (const b of [cmp, back]) b.style.opacity = n ? 1 : .45;
    P.replaceChildren(el('div.subs', {}, ...DIALS.map(d => el('button.opt.sm' + (d === D ? '.on' : ''), { onclick: () => { st.dial = d.id; if (d.view && d.view !== st.view.id) this.look(d.view); this.pane(true); } }, d.th)), cmp, back),
      ...(D.rows ?? []).map(([k, th, a, b, s, f]) => { const v = this.tw[k] ?? B[k], o = el('output', {}, f(v, B[k])), i = el('input', { type: 'range', id: 'd-' + k, min: a, max: b, step: s, value: v, 'aria-label': th, oninput: e => { let v = +e.target.value; if (Math.abs(v - B[k]) < s * .75) v = B[k]; o.textContent = f(v, B[k]); const n0 = Object.keys(this.tw).length; this.set(k, v); if (!n0 !== !Object.keys(this.tw).length) for (const b of [cmp, back]) { b.disabled = !!n0; b.style.opacity = n0 ? .45 : 1; } } }); return el('label.dial', {}, th, i, o); }),
      ...(D.hues ?? []).filter(([k]) => k !== 'band' || this.ch.m.scrunchie || this.ch.m.headband).map(([k, th, L]) => { const cur = this.tw[k] ?? B[k], all = [B[k], ...L], pick = v => { this.set(k, v); this.pane(); }; return el('div.hues', {}, th, el('div', {}, ...all.map(h => el('button.hue' + (h === cur ? '.on' : ''), { style: 'background:' + h, 'aria-label': th + ' ' + h, onclick: () => pick(h) })), el('label.hue.any' + (all.includes(cur) ? '' : '.on'), { title: 'เลือกสีเอง' }, el('input', { type: 'color', id: 'h-' + k, value: cur, 'aria-label': 'เลือก' + th + 'เอง', oninput: e => this.set(k, e.target.value), onchange: () => this.pane() })))); }));
  }
  shut() { this.open = null; $('#over').replaceChildren(); this.marks(); }
  /** จดของจุดเดียว */
  note(p) {
    this.tip?.remove(); this.shut(); this.open = p; this.marks(); const was = this.notes[p.id] ?? '', ta = el('textarea', { id: 'note', rows: 2, value: was, placeholder: 'อยากให้เปลี่ยนเป็นแบบไหน พิมพ์ได้เลย' }), keep = () => { const v = ta.value.trim(); if (v) this.notes[p.id] = v; else delete this.notes[p.id]; this.save(); };
    $('#over').append(el('div.sheet', {}, el('h2', {}, p.n ? el('i', {}, String(p.n)) : null, p.th, el('span.sp'), el('button.opt.sm', { onclick: () => this.look(...p.view) }, 'ดูใกล้ ๆ'), ibtn('x', 'ปิด', () => { keep(); this.shut(); })), el('div.subs', { style: 'margin:0' }, ...p.hint.map(h => el('button.opt.sm', { onclick: () => { const v = ta.value.trim(); ta.value = v.includes(h) ? v : v ? v + ' ' + h : h; keep(); } }, h))), ta, el('div.acts', {}, was ? el('button.btn.ghost', { onclick: () => { ta.value = ''; keep(); this.shut(); } }, 'ลบ') : null, el('button.btn.red', { onclick: () => { keep(); this.shut(); } }, 'เก็บไว้')))); ta.addEventListener('input', keep);
  }
  /** ทั้งหมดที่จดไว้ + คัดลอกไปวางในแชต */
  list() {
    this.shut(); const L = [WHOLE, ...PARTS].filter(p => this.notes[p.id]), d = this.diffs(), msg = el('p'), any = L.length + d.length; const say = this.tell = () => { msg.className = this.sent === 'ok' && !this.dirty ? 'good' : ''; msg.textContent = !any ? 'ยังไม่ได้จดอะไร แตะเลขบนตัวละครเพื่อจดทีละจุด หรือจดเรื่องรวม ๆ ที่ “ทั้งตัว”' : this.sent === 'ok' && !this.dirty ? 'Claude อ่านที่จดไว้ได้แล้ว กลับไปพิมพ์ในแชตว่า “จดแล้ว” ได้เลย' : 'กดคัดลอก แล้วเอาไปวางในแชตกับ Claude'; }; say();
    const copy = el('button.btn.red', { onclick: async () => { const t = this.text(); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const x = el('textarea', { value: t, rows: 6 }); copy.before(x); x.focus(); x.select(); try { ok = document.execCommand('copy'); } catch { } } copy.lastChild.textContent = ok ? 'คัดลอกแล้ว' : 'กดค้างที่ข้อความแล้วคัดลอก'; } }, icon('copy'), el('span', {}, 'คัดลอกข้อความ'));
    const m = el('div.modal', { onclick: e => e.target === m && this.shut() }, el('div.list', {}, el('h2', {}, 'สิ่งที่อยากแก้', el('span.sp'), ibtn('x', 'ปิด', () => this.shut())), msg, el('div.rows', {}, ...L.map(p => el('button', { onclick: () => this.note(p) }, el('i' + (p.n ? '' : '.all'), {}, p.n ? String(p.n) : '★'), el('div', {}, el('b', {}, p.th), el('span', {}, this.notes[p.id])))), d.length ? el('button', { onclick: () => { this.shut(); this.st.tab = 'try'; this.pane(true); } }, el('i.all', {}, '±'), el('div', {}, el('b', {}, 'ลองปรับไว้'), el('span', {}, d.join(', ')))) : null), this.notes.whole ? null : el('button.btn', { onclick: () => this.note(WHOLE) }, 'จดเรื่องทั้งตัว'), any ? copy : null)); $('#over').append(m);
  }
}
const HEAD = { n: 0, id: 'head', th: 'หัวกับหน้า', at: ['head', .074, .120, .050], side: 1 };

const app = window.app = new Viewer();
app.boot().catch(e => { console.error(e); $('#load p').replaceChildren(/WebGL/i.test(e.message) ? 'เครื่องนี้เปิดภาพ 3 มิติไม่ได้ ลองใช้ Chrome หรือ Safari รุ่นใหม่' : 'โหลดไม่ครบ ตรวจอินเทอร์เน็ตแล้วลองใหม่', el('br'), el('button.btn.red', { onclick: () => location.reload(), style: 'margin-top:18px' }, 'ลองใหม่')); });
