// เสียงของเกม: ดนตรี + เอฟเฟกต์ เล่นสด (ตามเส้นเวลาหรือทีละเสียง) และผสมลงไฟล์ตอนส่งออกคลิป
const DB = d => 10 ** (d / 20), MUSIC = DB(-3), BASE = 'assets/audio/';

export class Sound {
  constructor() { this.ctx = null; this.buf = {}; this.meta = null; this.music = null; this.live = new Set(); this.vol = { music: 1, sfx: 1 }; this.muted = false; }
  /** ตอนเสียงธรรมชาติ: เสียงการ์ตูนของปุ่มและท่าทางเปลี่ยนเป็นเสียงจริงเบา ๆ */
  natural() { this.map = { step: 'n_step1', clap: 'n_slap', pop: 'n_tick', chime: 'n_tick', ting: 'n_tick', ding: 'n_tick', tick: 'n_tick', boing: 'n_cloth', sparkle: 'n_leaf', whoosh: 'n_cloth', coin: 'n_tick' }; this.trim = 1.6; }
  /** ต้องเรียกตอนผู้ใช้แตะจอครั้งแรก (กติกาของเบราว์เซอร์) */
  async unlock() {
    if (this.held) return;
    if (!this.ctx) {
      const C = this.ctx = new AudioContext(), lim = this.lim = C.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .12;
      this.master = C.createGain(); this.master.gain.value = this.muted ? 0 : 1.25; this.gM = C.createGain(); this.gS = C.createGain(); this.gM.gain.value = MUSIC * this.vol.music; this.gS.gain.value = this.vol.sfx;
      this.gM.connect(lim); this.gS.connect(lim); lim.connect(this.master); this.master.connect(C.destination);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => { });
    if (this.want && this.ctx.state === 'running') { const w = this.want; this.want = null; this.playMusic(w); }      // เพลงที่ขอไว้ก่อนผู้ใช้แตะจอ
  }
  async load(names = null) {
    this.meta ??= await (await fetch(BASE + 'sfx.json')).json();
    await Promise.all((names ?? Object.keys(this.meta)).filter(n => this.meta[n] && !this.buf[n]).map(async n => { this.buf[n] = await this.#decode(BASE + `sfx/${n}.mp3`); }));
  }
  async #decode(url) { const a = await (await fetch(url)).arrayBuffer(), C = this.ctx ?? new OfflineAudioContext(2, 48000, 48000); return C.decodeAudioData(a); }
  async loadMusic(url) { if (this.musicUrl === url) return; this.music = await this.#decode(url).catch(() => null); this.musicUrl = url; }
  /** พักเสียงทั้งเกม (สลับไปแท็บอื่น ดูคลิปตัวอย่าง) */
  sleep(v) { this.held = v; if (this.ctx) (v ? this.ctx.suspend() : this.ctx.resume()).catch(() => { }); }
  setMute(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1.25, this.ctx.currentTime, .02); }
  setVol(k, v) { this.vol[k] = v; if (this.ctx) (k === 'music' ? this.gM : this.gS).gain.setTargetAtTime(v * (k === 'music' ? MUSIC : 1), this.ctx.currentTime, .02); }
  get now() { return this.ctx?.currentTime ?? 0; }

  /** ต่อเสียงหนึ่งเสียงเข้ากับ ctx ใดก็ได้ (สดหรือออฟไลน์) */
  #voice(C, out, c, at, skip = 0) {
    const m = this.meta[c.name], b = this.buf[c.name]; if (!m || !b) return null;
    const s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(), r = c.rate ?? 1, sus = m.loop || c.dur !== undefined, L = sus ? (c.dur ?? m.dur) + .12 : b.duration / r, k = m.gain * (c.gain ?? 1);
    if (skip >= L - .05) return null;
    s.buffer = b; s.playbackRate.value = r; p.pan.value = c.pan ?? 0; s.connect(g); g.connect(p); p.connect(out);
    if (sus) { s.loop = true; const fi = L > 10 ? .5 : .03, fo = L > 10 ? 1.2 : Math.min(.22, L * .3), t1 = at + L - skip; g.gain.setValueAtTime(skip > fi ? k : 0, at); if (skip <= fi) g.gain.linearRampToValueAtTime(k, at + fi - skip); g.gain.setValueAtTime(k, Math.max(at + .001, t1 - fo)); g.gain.linearRampToValueAtTime(0, t1); s.start(at, (skip * r) % b.duration); s.stop(t1 + .02); }
    else { g.gain.value = k; s.start(at, skip * r); }
    return { s, g };
  }
  /** เล่นเสียงทันที */
  sfx(name, o = {}) {
    name = this.map?.[name] ?? name; if (!this.ctx || !this.meta) return null; const v = this.#voice(this.ctx, this.gS, { name, ...o }, this.now + (o.delay ?? 0)); if (!v) return null;
    const h = { stop: (f = .12) => { v.g.gain.cancelScheduledValues(this.now); v.g.gain.setTargetAtTime(0, this.now, f / 3); v.s.stop(this.now + f * 2); } }; this.live.add(h); v.s.onended = () => this.live.delete(h); return h;
  }
  /** เสียงวน (ทอด คน เลื่อย) เปิด-ปิดตามที่ผู้เล่นทำ */
  loop(name, { gain = 1, rate = 1, vol = 1 } = {}) {
    const b = this.buf[name]; if (!this.ctx || !b) return { set() { }, stop() { } }; const C = this.ctx, s = C.createBufferSource(), g = C.createGain(), k = this.meta[name].gain * gain; s.buffer = b; s.loop = true; s.playbackRate.value = rate; g.gain.value = 0; g.gain.setTargetAtTime(k * vol, this.now, .03); s.connect(g); g.connect(this.gS); s.start(0, Math.random() * b.duration);
    return { set: v => g.gain.setTargetAtTime(k * v, this.now, .06), stop: () => { g.gain.setTargetAtTime(0, this.now, .06); s.stop(this.now + .4); } };
  }
  /** ดนตรี: from = เริ่มวินาทีที่, loop = [a,b] วนช่วงนี้ */
  playMusic({ from = 0, loop = null, fade = .4, at = this.now } = {}) {
    this.stopMusic(fade); if (!this.music) return; if (this.ctx?.state !== 'running') { if (loop) { this.want = { loop, fade }; return; } if (!this.ctx) return; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.music; if (loop) { s.loop = true; s.loopStart = loop[0]; s.loopEnd = loop[1]; from = loop[0]; }
    g.gain.setValueAtTime(fade ? 0 : 1, at); if (fade) g.gain.linearRampToValueAtTime(1, at + fade); s.connect(g); g.connect(this.gM); s.start(at, from); this.mus = { s, g, at, from };
  }
  stopMusic(fade = .4) { this.want = null; const m = this.mus; if (!m) return; this.mus = null; m.g.gain.cancelScheduledValues(this.now); m.g.gain.setValueAtTime(m.g.gain.value, this.now); m.g.gain.linearRampToValueAtTime(0, this.now + fade); m.s.stop(this.now + fade + .05); }
  /** จังหวะเพลงตอนนี้ (นับเป็นบีต) */
  beat(bpm = 120) { const m = this.mus; return m ? (this.now - m.at + m.from) * bpm / 60 : performance.now() / 1000 * bpm / 60; }
  stopSfx() { for (const h of [...this.live]) h.stop(.08); this.live.clear(); }

  // ---------------------------------------------------------- เล่นตามเส้นเวลา (โหมดดูคลิป)
  /** เริ่มเล่นที่เวลา T ของคลิป คืนฟังก์ชันบอกเวลาปัจจุบัน */
  startLine(cues, T) {
    this.stopLine(); const at = this.now + .06; this.line = { cues, i: 0, at: at - T, on: [] }; this.playMusic({ from: T, fade: .02, at });
    for (const c of cues) { if (c.t >= T) break; this.line.i++; const m = this.meta[c.name]; if (m && (m.loop || c.dur !== undefined) && c.t + (c.dur ?? m.dur) > T + .1) { const v = this.#voice(this.ctx, this.gS, c, at, T - c.t); if (v) this.line.on.push(v); } }
    this.pump(); return () => this.now - this.line.at;
  }
  /** เรียกทุกเฟรม: ต่อคิวเสียงล่วงหน้า */
  pump() { const L = this.line; if (!L) return; const T = this.now - L.at + .25; while (L.i < L.cues.length && L.cues[L.i].t < T) { const c = L.cues[L.i++], v = this.#voice(this.ctx, this.gS, c, Math.max(this.now, L.at + c.t)); if (v) L.on.push(v); } }
  stopLine() { const L = this.line; this.line = null; this.stopMusic(.08); if (L) for (const v of L.on) { try { v.g.gain.cancelScheduledValues(this.now); v.g.gain.setTargetAtTime(0, this.now, .03); v.s.stop(this.now + .15); } catch { } } }

  // ---------------------------------------------------------- ผสมลงไฟล์
  async mix(cues, from, to, rate = 48000) {
    const C = new OfflineAudioContext(2, Math.ceil((to - from) * rate), rate), lim = C.createDynamicsCompressor(), g = C.createGain(), gm = C.createGain(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .12;
    gm.gain.value = MUSIC * this.vol.music; g.gain.value = this.vol.sfx; const bus = C.createGain(); bus.gain.value = this.trim ?? 1.25; gm.connect(bus); g.connect(bus); bus.connect(lim); lim.connect(C.destination);
    if (this.music) { const s = C.createBufferSource(); s.buffer = this.music; s.connect(gm); s.start(0, from); }
    for (const c of cues) { if (c.t >= to) break; const m = this.meta[c.name]; if (!m) continue; const L = (m.loop || c.dur !== undefined ? c.dur ?? m.dur : m.dur / (c.rate ?? 1)); if (c.t + L <= from) continue; this.#voice(C, g, c, Math.max(0, c.t - from), Math.max(0, from - c.t)); }
    return C.startRendering();
  }
}
