// ผู้กำกับ: เล่นตอน (episode) ตามเวลา เลือกกล้อง ทรานซิชัน และคิวเสียง
import { clamp, seg, smooth, E } from './util.js';
import { Overlay } from './overlay.js';

/** ความเร็วของท่าในฉาก: v = ตัวเลข (1.4 = เร็วขึ้น 1.4 เท่า คลิปสั้นลงเอง) หรือ [[วินาทีของท่า, ความเร็ว], ...] เปลี่ยนความเร็วตรงรอยตัดกล้อง
 *  ในไฟล์ตอน เวลาทุกตัว (act, cams, cues, play) เขียนเป็น "วินาทีของท่า" เสมอ  คืน { len ความยาวในคลิป, act: เวลาคลิป -> เวลาท่า, clip: เวลาท่า -> เวลาคลิป, rate: ความเร็ว ณ เวลาคลิป } */
export function pace(dur, v = 1) {
  const P = (typeof v === 'number' ? [[0, v]] : v).map(([a, k]) => ({ a, k, c: 0 })); let len = 0;
  P.forEach((p, i) => { p.c = len; len += ((P[i + 1]?.a ?? dur) - p.a) / p.k; });
  const at = (x, q) => { let i = P.length - 1; while (i > 0 && x < P[i][q]) i--; return P[i]; };
  return { len, rate: x => at(x, 'c').k, act: x => { const p = at(x, 'c'); return p.a + (x - p.c) * p.k; }, clip: t => { const p = at(t, 'a'); return p.c + (t - p.a) / p.k; } };
}

/** เสียงเสียดสีตามมือ: มือเร็วขึ้น เสียงสั้นลงและใสขึ้น (rate คูณความเร็วยกกำลังนี้)  เสียงกระแทก เสียงไฟ เสียงบรรยากาศ ไม่เปลี่ยน */
const RUB = { n_saw: 1, n_whisk: .7, n_roll1: .7, n_roll2: .7, n_brush: .6, n_smear: .6, n_scrape: .6, n_stir: .6, n_twist: .6, n_scratch: .6, n_press: .5 };

export class Director {
  constructor(stage, ep) {
    this.stage = stage; this.setEpisode(ep);
    this.ov = new Overlay(stage.R);
    this.camOverride = null;
  }
  setEpisode(ep) {
    this.ep = ep; ep.setup?.(this.stage); let t = 0;
    this.scenes = ep.scenes.map((s, i) => { const p = pace(s.dur, s.speed ?? ep.speed), o = { ...s, i, pace: p, t0: t, t1: t + p.len }; t += p.len; return o; });
    this.duration = t;
  }
  at(T) { T = clamp(T, 0, this.duration - 1e-4); return this.scenes.find(s => T < s.t1 - 1e-6) ?? this.scenes.at(-1); }
  /** เวลาในคลิปของวินาทีที่ t ของฉาก (ชื่อฉาก หรือตัวฉาก) */
  when(s, t = 0) { s = typeof s === 'string' ? this.scenes.find(q => q.id === s) : s; return s.t0 + s.pace.clip(t); }
  /** จังหวะภาพ: ep.step / scene.step = วาดท่าใหม่ทุกกี่วินาทีของคลิป (1/12 = 12 ภาพต่อวินาที กระตุกแบบอนิเมะทีวี)  0 หรือไม่ใส่ = ลื่นเต็มที่ */
  #step(s, c) { const q = this.smooth ? 0 : s.step ?? this.ep.step ?? 0; return q ? Math.floor(c / q + 1e-3) * q + 1e-6 : c; }
  #local(T, s = this.at(T)) { return clamp(T, 0, this.duration - 1e-4) - s.t0 + 1e-6; }            // +1e-6: เฟรมที่ตรงรอยตัดพอดีนับเป็นช็อตใหม่ทั้งกล้องและท่าทาง
  /** ชื่อภาพของเวลา T: สองเวลาที่ได้ชื่อเดียวกันคือภาพเดียวกัน ไม่ต้องวาดซ้ำ */
  key(T) { const s = this.at(T), c = this.#local(T, s), fx = (s.in && c < s.in.dur) || (s.out && s.pace.len - c < s.out.dur); return `${s.id}:${(fx ? c : this.#step(s, c)).toFixed(4)}`; }
  /** วาดเวลา T (วินาทีของคลิป)  live = นาฬิกาจริง ใช้ตอนเกมหยุดเวลาเรื่องไว้แต่ตัวละครยังหายใจ/กะพริบตา */
  frame(T, live = T) {
    const s = this.at(T), c = this.#local(T, s), q = this.#step(s, c), t = s.pace.act(q), S = this.stage;      // c = วินาทีในคลิปนับจากต้นฉาก, t = วินาทีของท่า
    S.begin(live === T ? s.t0 + q : this.#step(s, live)); S.lt = t; S.T = T; S.speed = s.pace.rate(q);
    S.use(s.set, s.mood ?? 'day', s.mood2, s.moodK ? s.moodK(t) : 0);
    if (s.clock !== undefined) S.clock(s.clock);
    s.act?.(S, t, t / s.dur);
    // กล้องของช็อต
    const cams = s.cams; let i = 0; while (i + 1 < cams.length && t >= cams[i + 1][0]) i++;
    if (this.camOverride) this.camOverride(S, t); else cams[i][1](S, t, t - cams[i][0], ((cams[i + 1]?.[0] ?? s.dur) - cams[i][0]));
    this.shot = `${s.id}#${i}`;
    // ทรานซิชันหัว-ท้าย
    const L = S.R.look, I = s.in, O = s.out, left = s.pace.len - c;
    if (I && c < I.dur) this.#trans(L, I, 1 - smooth(c / I.dur));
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
    const out = [], end = (i, t) => { let s = this.scenes[i]; while (t > s.dur && this.scenes[i + 1]) { t -= s.dur; s = this.scenes[++i]; } return this.when(s, t); };      // เสียงยาวข้ามฉากได้ (dur นับเป็นวินาทีของท่า)
    for (const s of this.scenes) for (const [a, name, o = {}] of (typeof s.cues === 'function' ? s.cues() : s.cues ?? [])) { const t = this.when(s, a), v = s.pace.rate(t - s.t0 + 1e-6) ** (RUB[name] ?? 0); out.push({ t, name, ...o, ...(v !== 1 ? { rate: (o.rate ?? 1) * v } : {}), ...(o.dur !== undefined ? { dur: end(s.i, a + o.dur) - t } : {}) }); }
    return out.sort((a, b) => a.t - b.t);
  }
}
