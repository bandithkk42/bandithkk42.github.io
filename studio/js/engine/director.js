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
    this.ep = ep; this.elb = this.tch = this.hr = null; ep.setup?.(this.stage); let t = 0;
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
  /** ช็อตที่เท่าไรของฉาก ณ วินาทีของท่า t */
  #cut(s, t) { let i = 0; while (i + 1 < s.cams.length && t >= s.cams[i + 1][0]) i++; return i; }
  /** ตั้งเวที ท่าทาง และกล้อง ของวินาทีที่ q ในฉาก (ยังไม่วาด)  now = เวลาของลมหายใจ/การกะพริบตา  elb = ทิศศอกที่เฉลี่ยไว้แล้ว */
  #pose(s, q, now, T, elb, free) {
    const t = s.pace.act(q), S = this.stage, cams = s.cams, i = this.#cut(s, t);
    S.begin(now); S.lt = t; S.T = T; S.speed = s.pace.rate(q); for (const k in elb) if (S.chars[k]) S.chars[k].elb = elb[k];
    S.use(s.set, s.mood ?? 'day', s.mood2, s.moodK ? s.moodK(t) : 0);
    if (s.clock !== undefined) S.clock(s.clock);
    s.act?.(S, t, t / s.dur);
    if (free) free(S, t); else cams[i][1](S, t, t - cams[i][0], ((cams[i + 1]?.[0] ?? s.dur) - cams[i][0]));      // กล้องของช็อต
    return i;
  }
  /** ข้อศอกเคลื่อนนุ่ม: ดูทิศศอกของเวลาใกล้ ๆ ในช็อตเดียวกัน (ทุก 1/15 วินาที คิดครั้งเดียวแล้วจำไว้) แล้วเฉลี่ย ศอกจึงไม่สะบัดตามข้อมือ  ผลขึ้นกับเวลาอย่างเดียว */
  #elbows(s, q) {
    const S = this.stage; if (!S.isInk) return null; const i = this.#cut(s, s.pace.act(q)), a = s.pace.clip(s.cams[i][0]), b = s.cams[i + 1] ? s.pace.clip(s.cams[i + 1][0]) : s.pace.len, n = Math.max(1, Math.round((b - a) * 15)), h = (b - a) / n, sig = .11, u = (q - a) / h, r = 2.6 * sig / h;
    const mem = (this.elb ??= new Map()), id = s.i + '#' + i; if (!mem.has(id)) mem.set(id, []); const M = mem.get(id), out = {};
    for (let j = Math.max(0, Math.ceil(u - r)); j <= Math.min(n, Math.floor(u + r)); j++) {
      if (!M[j]) { const c = clamp(a + j * h, a + 1e-5, b - 1e-5); S.dry = true; try { this.#pose(s, c, s.t0 + c, s.t0 + c); } finally { S.dry = false; } const o = M[j] = {}; for (const k in S.chars) { const e = S.chars[k].visible && S.chars[k].elbows?.(); if (e) o[k] = e; } }
      const w = Math.exp(-.5 * ((u - j) * h / sig) ** 2); for (const k in M[j]) for (const d in M[j][k]) { const v = M[j][k][d], o = (out[k] ??= {})[d] ??= [0, 0, 0]; for (let x = 0; x < 3; x++) o[x] += w * v[x]; }
    }
    return out;
  }
  /** มือแนบของแบบลื่น: ถามเวทีว่ามือต้องขยับเท่าไรจึงแตะพอดี ณ เวลาใกล้ ๆ ในช็อตเดียวกัน (ทุก 1/30 วินาที คิดครั้งเดียวแล้วจำไว้) ตัดค่าที่โดดออกด้วยค่ากลาง แล้วเฉลี่ย  นิ้วจึงไม่กระตุกตอนเข้าหาหรือปล่อยของ  ผลขึ้นกับเวลาอย่างเดียว */
  #touches(s, q) {
    const S = this.stage; if (!S.isInk || S.loose || !S.probe) return null; const i = this.#cut(s, s.pace.act(q)), a = s.pace.clip(s.cams[i][0]), b = s.cams[i + 1] ? s.pace.clip(s.cams[i + 1][0]) : s.pace.len, n = Math.max(1, Math.round((b - a) * 30)), h = (b - a) / n, u = (q - a) / h, sig = .043 / h, r = Math.ceil(2.4 * sig), Z = new Array(19).fill(0);
    const id = s.i + '#' + i, mem = (this.tch ??= new Map()); if (!mem.has(id)) mem.set(id, []); const M = mem.get(id), at = j => { j = clamp(j, 0, n); if (!M[j]) { const c = clamp(a + j * h, a + 1e-5, b - 1e-5); S.dry = true; try { this.#pose(s, c, s.t0 + c, s.t0 + c, this.#elbows(s, c)); M[j] = S.probe(); } finally { S.dry = false; } } return M[j]; };
    const lo = Math.ceil(u - r), hi = Math.floor(u + r), out = {}, who = new Set(); for (let j = lo - 2; j <= hi + 2; j++) { const o = at(j); for (const k in o) for (const d in o[k]) who.add(k + ' ' + d); }
    for (const w of who) { const [k, d] = w.split(' '), v = (j, x) => (at(j)[k]?.[d] ?? Z)[x], R = Z.map((_, x) => { let p = 0, g = 0; for (let j = lo; j <= hi; j++) { const m = [v(j - 2, x), v(j - 1, x), v(j, x), v(j + 1, x), v(j + 2, x)].sort((e, f) => e - f)[2], y = Math.exp(-.5 * ((u - j) / sig) ** 2); p += y * m; g += y; } return p / g; }); (out[k] ??= {})[d] = R; }
    return out;
  }
  /** ผมยาวพลิ้ว (js/ink/hair.js): ผมจำได้ว่าเมื่อกี้หัวขยับไปทางไหน จึงคิดเรียงทีละ 1/30 วินาทีตั้งแต่ก่อนช็อตเริ่ม 2.5 วินาที (ใช้ท่าจริงของช่วงนั้น; ก่อนต้นฉาก = ห้อยนิ่ง หรือ scene.pre = ให้ act รับเวลาติดลบได้กี่วินาทีของคลิป)
   *  แล้วจำไว้ทั้งช็อต  ผลขึ้นกับเวลาอย่างเดียว ข้ามไปเวลาไหนก็ได้ภาพเดิม */
  #hair(s, q) {
    const S = this.stage; if (!S.drives || !Object.values(S.chars).some(c => c.mane)) return null; const i = this.#cut(s, s.pace.act(q)), a = s.pace.clip(s.cams[i][0]), b = s.cams[i + 1] ? s.pace.clip(s.cams[i + 1][0]) : s.pace.len, n = Math.max(1, Math.round((b - a) * 30)), h = (b - a) / n, u = clamp((q - a) / h, 0, n), lo = s.pre ? -s.pre : 1e-5, id = s.i + '#' + i, mem = (this.hr ??= new Map());
    let M = mem.get(id); if (M) mem.delete(id); else M = { X: [], j: Math.max(-Math.round(2.5 / h), Math.ceil((lo - a) / h)) - 1, st: {}, d: {} }; mem.set(id, M); while (mem.size > 8) mem.delete(mem.keys().next().value);
    for (const to = Math.min(n, Math.floor(u) + 1); M.j < to;) {
      const j = ++M.j, c = clamp(a + j * h, lo, b - 1e-5); let d; S.dry = true; try { this.#pose(s, c, s.t0 + c, s.t0 + c, this.#elbows(s, c)); d = S.drives(); } finally { S.dry = false; }
      const X = {}; for (const k in d) { const m = S.chars[k].mane; M.st[k] = M.d[k] && M.st[k] ? m.advance(M.st[k], M.d[k], d[k], h) : m.settle(d[k]); if (j >= 0) X[k] = m.local(M.st[k], d[k]); } M.d = d; if (j >= 0) M.X[j] = X;
    }
    const j = Math.min(Math.floor(u), n - 1), f = u - j, A = M.X[j], B = M.X[j + 1] ?? A, out = {}; for (const k in A) { const p = A[k], r = B[k] ?? p, o = out[k] = new Float32Array(p.length); for (let x = 0; x < o.length; x++) o[x] = p[x] + (r[x] - p[x]) * f; } return out;
  }
  /** วาดเวลา T (วินาทีของคลิป)  live = นาฬิกาจริง ใช้ตอนเกมหยุดเวลาเรื่องไว้แต่ตัวละครยังหายใจ/กะพริบตา */
  frame(T, live = T) {
    const s = this.at(T), c = this.#local(T, s), q = this.#step(s, c), S = this.stage, elb = this.#elbows(s, q), tch = this.#touches(s, q), hr = this.#hair(s, q);      // c = วินาทีในคลิปนับจากต้นฉาก
    this.shot = `${s.id}#${this.#pose(s, q, live === T ? s.t0 + q : this.#step(s, live), T, elb, this.camOverride)}`; const t = S.lt;
    // ทรานซิชันหัว-ท้าย
    const L = S.R.look, I = s.in, O = s.out, left = s.pace.len - c;
    if (I && c < I.dur) this.#trans(L, I, 1 - smooth(c / I.dur));
    if (O && left < O.dur) this.#trans(L, O, 1 - smooth(left / O.dur));
    S.glide = tch; S.manes = hr; S.finish(); S.glide = S.manes = null;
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
