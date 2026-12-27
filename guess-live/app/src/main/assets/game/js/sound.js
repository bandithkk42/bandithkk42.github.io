// เสียงทั้งหมดสร้างจากคลื่นเสียงสด ๆ ไม่มีไฟล์เสียง
let ctx, out, on = true;

export function enable(value) {
  on = value;
  if (on && !ctx) {
    ctx = new AudioContext(); out = ctx.createGain();
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -12; out.connect(limit).connect(ctx.destination);
  }
  if (out) out.gain.value = on ? .55 : 0;
  if (on) ctx.resume?.();
}

function tone(freq, at, dur, { type = "triangle", gain = .3, slide = 0, attack = .005 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
}
let hiss;
function noise(at, dur, { freq = 2500, q = 1, gain = .25, type = "bandpass" } = {}) {
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = hiss; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5, dur + .05);
}
const bell = (f, at, gain = .2) => { tone(f, at, .9, { type: "sine", gain }); tone(f * 2.76, at, .35, { type: "sine", gain: gain * .35 }); };
const C = 523.25, note = (semi) => C * 2 ** (semi / 12);

const PLAY = {
  pop: (i = 0) => { tone(note(i * 4 - 5), 0, .16, { slide: 1.9, gain: .28 }); noise(0, .05, { freq: 3200, gain: .1 }); },
  start: () => { [0, .09, .18].forEach((t, i) => noise(t, .1, { freq: 900 + i * 500, gain: .3 })); tone(note(-12), .28, .5, { gain: .3 }); tone(note(0), .28, .5, { gain: .22 }); tone(note(7), .28, .5, { gain: .16 }); },
  flip: (n = 1) => { for (let i = 0; i < Math.min(n, 4); i++) { noise(i * .07, .06, { freq: 1500, gain: .35 }); tone(note(4 + i * 3), i * .07 + .04, .22, { gain: .2 }); } },
  clue: () => [0, 4, 7, 12].forEach((s, i) => bell(note(s), i * .07, .16)),
  tick: () => { tone(1250, 0, .06, { type: "square", gain: .07 }); noise(0, .03, { freq: 4000, gain: .12 }); },
  near: () => { tone(note(5), 0, .12, { gain: .22 }); tone(note(9), .1, .2, { gain: .22 }); },
  right: () => { [0, 4, 7, 12, 16].forEach((s, i) => tone(note(s), i * .09, .34, { gain: .26 })); [0, 4, 7, 12].forEach((s) => tone(note(s), .5, 1.1, { gain: .13 })); [24, 28, 31, 36].forEach((s, i) => bell(note(s - 12), .55 + i * .09, .09)); noise(.5, .5, { freq: 7000, gain: .1, type: "highpass" }); },
  timeout: () => [0, -2, -4, -7].forEach((s, i) => tone(note(s - 5), i * .2, i === 3 ? .8 : .24, { type: "sawtooth", gain: .1, slide: i === 3 ? .82 : .97 })),
  gift: () => { [0, 7, 12, 16, 19, 24].forEach((s, i) => bell(note(s), i * .06, .15)); noise(.1, .5, { freq: 8000, gain: .07, type: "highpass" }); },
  final: () => { [[0, 0], [.16, 0], [.32, 0], [.48, 5], [.8, 4], [.96, 5], [1.12, 9]].forEach(([t, s]) => { tone(note(s), t, .3, { gain: .24 }); tone(note(s - 12), t, .3, { gain: .16 }); }); [5, 9, 12, 17].forEach((s) => tone(note(s), 1.45, 1.6, { gain: .13 })); noise(1.45, .9, { freq: 6000, gain: .1, type: "highpass" }); },
};

/** เล่นเสียง: pop start flip clue tick near right timeout gift final */
export function play(name, arg) { if (on && ctx) try { PLAY[name](arg); } catch { /* เสียงไม่ออก เกมเล่นต่อได้ */ } }
