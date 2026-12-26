// ผู้กำกับ: เล่นตอน (episode) ตามเวลา เลือกกล้อง ทรานซิชัน และคิวเสียง
import { clamp, seg, smooth, E } from './util.js';
import { Overlay } from './overlay.js';

export class Director {
  constructor(stage, ep) {
    this.stage = stage; this.setEpisode(ep);
    this.ov = new Overlay(stage.R);
    this.camOverride = null;
  }
  setEpisode(ep) {
    this.ep = ep; ep.setup?.(this.stage); let t = 0;
    this.scenes = ep.scenes.map((s, i) => { const o = { ...s, i, t0: t, t1: t + s.dur }; t += s.dur; return o; });
    this.duration = t;
  }
  at(T) { T = clamp(T, 0, this.duration - 1e-4); return this.scenes.find(s => T < s.t1) ?? this.scenes.at(-1); }
  /** จังหวะภาพแบบอนิเมะ: ep.step / scene.step = วาดท่าใหม่ทุกกี่วินาที (1/12 = 12 ภาพต่อวินาที)  0 หรือไม่ใส่ = ลื่นเต็มที่ */
  #step(s, t) { const q = this.smooth ? 0 : s.step ?? this.ep.step ?? 0; return q ? Math.floor(t / q + 1e-3) * q + 1e-6 : t; }
  #local(T, s = this.at(T)) { return clamp(T, 0, this.duration - 1e-4) - s.t0 + 1e-6; }            // +1e-6: เฟรมที่ตรงรอยตัดพอดีนับเป็นช็อตใหม่ทั้งกล้องและท่าทาง
  /** ชื่อภาพของเวลา T: สองเวลาที่ได้ชื่อเดียวกันคือภาพเดียวกัน ไม่ต้องวาดซ้ำ */
  key(T) { const s = this.at(T), t = this.#local(T, s), fx = (s.in && t < s.in.dur) || (s.out && s.dur - t < s.out.dur); return `${s.id}:${(fx ? t : this.#step(s, t)).toFixed(4)}`; }
  /** วาดเวลา T (วินาทีของคลิป)  live = นาฬิกาจริง ใช้ตอนเกมหยุดเวลาเรื่องไว้แต่ตัวละครยังหายใจ/กะพริบตา */
  frame(T, live = T) {
    const s = this.at(T), tr = this.#local(T, s), t = this.#step(s, tr), S = this.stage;
    S.begin(live === T ? s.t0 + t : this.#step(s, live)); S.lt = t; S.T = T;
    S.use(s.set, s.mood ?? 'day', s.mood2, s.moodK ? s.moodK(t) : 0);
    if (s.clock !== undefined) S.clock(s.clock);
    s.act?.(S, t, t / s.dur);
    // กล้องของช็อต
    const cams = s.cams; let i = 0; while (i + 1 < cams.length && t >= cams[i + 1][0]) i++;
    if (this.camOverride) this.camOverride(S, t); else cams[i][1](S, t, t - cams[i][0], ((cams[i + 1]?.[0] ?? s.dur) - cams[i][0]));
    this.shot = `${s.id}#${i}`;
    // ทรานซิชันหัว-ท้าย
    const L = S.R.look, I = s.in, O = s.out, left = s.dur - tr;
    if (I && tr < I.dur) this.#trans(L, I, 1 - smooth(tr / I.dur));
    if (O && left < O.dur) this.#trans(L, O, 1 - smooth(left / O.dur));
    S.finish();
    S.R.overlay = this.ov.draw(S.ov, T, t, S);
    S.render();
    return s;
  }
  #trans(L, tr, k) {
    if (tr.type === 'fade') { L.fade = Math.max(L.fade, k); L.fadeColor = tr.color ?? [0, 0, 0]; }
    else if (tr.type === 'flash') L.flash = Math.max(L.flash, k);
    else if (tr.type === 'iris') { L.iris = 1 - k; L.irisX = tr.x ?? .5; L.irisY = tr.y ?? .5; if (tr.color) L.irisColor = tr.color; }
  }
  /** รายการเสียงทั้งหมดของคลิป เรียงเวลา */
  cues() {
    const out = [];
    for (const s of this.scenes) for (const c of (typeof s.cues === 'function' ? s.cues() : s.cues ?? [])) out.push({ t: s.t0 + c[0], name: c[1], ...(c[2] ?? {}) });
    return out.sort((a, b) => a.t - b.t);
  }
}
