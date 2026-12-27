// กติกาของเกม (ไม่มีส่วนที่วาดหน้าจอ จึงทดสอบแยกได้)
// ready → intro → play → grace → solved | timeout → (board ทุก 10 ข้อ) → intro ... → finished
import { tiles, judgeOf } from "./thai.js";
import { GiftCounter, minCoins } from "./gifts.js";

export const DEFAULTS = { user: "", seconds: 90, level: "mix", minBaht: 20, bahtPerCoin: 0.45, sound: true, saver: false };
export const TIMES = { intro: 1.8, grace: 7, solved: 9, timeout: 7, board: 9, bank: 1.6, bankStart: 3, afterHint: 25 };
const MIX = [1, 1, 2, 1, 2, 3, 1, 2, 2, 3];

/** คำใบ้ของข้อ: ประโยคใบ้ก่อน แล้วเปิดตัวอักษรทีละชุด โดยเหลือปิดไว้ 1-2 ช่องเสมอ */
export function hintSteps(word, random = Math.random) {
  const n = word.length, open = Math.max(1, n - (n >= 4 ? 2 : 1)), rest = shuffle(word.map((_, i) => i).slice(1), random);
  const order = [0, ...rest].slice(0, n > 1 ? open : 0), groups = Math.min(4, order.length), steps = [{ kind: "clue" }];
  for (let g = 0, at = 0; g < groups; g++) { const size = Math.ceil((order.length - at) / (groups - g)); steps.push({ kind: "letters", at: order.slice(at, at + size) }); at += size; }
  return steps;
}

export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export class Game {
  constructor({ puzzles, settings, emit = () => {}, random = Math.random, used = [], saved = null }) {
    Object.assign(this, { puzzles, emit, random });
    this.settings = { ...DEFAULTS, ...settings };
    this.used = new Set(used);
    this.gifts = new GiftCounter(minCoins(this.settings));
    this.scores = new Map((saved?.scores ?? []).map((s) => [s.key, s]));
    this.round = saved?.round ?? 0;
    this.bank = saved?.bank ?? 0;
    this.phase = "ready"; this.paused = false; this.recent = [];
  }

  get playing() { return this.phase === "intro" || this.phase === "play" || this.phase === "grace"; }
  get top() { return [...this.scores.values()].sort((a, b) => b.points - a.points || a.order - b.order); }
  get hintsLeft() { return this.current ? this.current.steps.length - this.current.step : 0; }
  /** สิ่งที่เก็บไว้เผื่อแอปปิดกลางคัน */
  get snapshot() { return { scores: this.top, round: this.round, bank: this.bank }; }

  // ------------------------------------------------ ข้อใหม่
  pick() {
    const want = { easy: [1, 2, 3], hard: [3, 2, 1] }[this.settings.level] ?? [MIX[this.round % MIX.length], 2, 1, 3];
    let free = this.puzzles.filter((p) => !this.used.has(p.id));
    if (!free.length) { this.used.clear(); free = this.puzzles; }
    const shown = new Set(this.recent.flatMap((p) => p.parts.flatMap((x) => x.pics))), cat = this.recent.at(-1)?.cat;
    const fresh = (p) => p.parts.every((x) => x.pics.every((c) => !shown.has(c)));
    for (const ok of [(p) => fresh(p) && p.cat !== cat, fresh, () => true])
      for (const level of want) { const pool = free.filter((p) => p.level === level && ok(p)); if (pool.length) return pool[Math.floor(this.random() * pool.length)]; }
  }

  next() {
    const puzzle = this.pick(), word = tiles(puzzle.answer);
    this.used.add(puzzle.id); this.recent = [...this.recent, puzzle].slice(-3); this.round++;
    this.current = { puzzle, word, shown: word.map(() => false), clue: false, steps: hintSteps(word, this.random), step: 0, judge: judgeOf(puzzle), also: [], elapsed: 0 };
    this.left = this.total = this.settings.seconds || 0; this.wait = 0;
    this.enter("intro", TIMES.intro);
    this.emit("question", { round: this.round, puzzle, word });
  }

  enter(phase, seconds = 0) { this.phase = phase; this.timer = seconds; this.emit("phase", { phase, seconds }); }

  start() { if (this.phase === "ready" || this.phase === "finished") this.next(); }

  // ------------------------------------------------ เวลา
  tick(dt) {
    if (this.paused || this.phase === "ready" || this.phase === "finished") return;
    if (this.playing) this.current.elapsed += dt;
    if (this.phase === "play") {
      if (this.total) this.left = Math.max(0, this.left - dt);
      this.spend(dt);
      this.emit("time", { left: this.left, total: this.total });
      if (this.total && this.left <= 0) this.enter("grace", TIMES.grace);
      return;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.phase === "intro") { this.wait = TIMES.bankStart; this.enter("play"); }
    else if (this.phase === "grace") this.reveal("time");
    else if (this.phase !== "board" && this.round % 10 === 0 && this.scores.size) this.board();
    else this.next();
  }

  /** ใช้คำใบ้ที่ค้างไว้ทีละอัน */
  spend(dt) {
    if (!this.bank || !this.hintsLeft) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = TIMES.bank; this.bank--; this.hint(null);
    this.emit("bank", { bank: this.bank });
  }

  // ------------------------------------------------ คนดู
  chat({ key, name, text }) {
    if (this.paused || !this.current) return null;
    if (this.playing) {
      const verdict = this.current.judge(text);
      if (verdict === "right") this.solve({ key, name, text });
      else this.emit("guess", { name, text, close: verdict === "close" });
      return verdict;
    }
    if (this.phase === "solved" && key !== this.current.winner?.key && name !== this.current.winner?.name && !this.current.also.includes(name) && this.current.judge(text) === "right") {
      this.current.also.push(name); this.emit("also", { names: this.current.also });
      return "right";
    }
    this.emit("guess", { name, text, close: false });
    return null;
  }

  /** คนเดียวกันที่เคยถูกจำด้วยชื่อเล่น เปลี่ยนมาจำด้วยชื่อผู้ใช้ */
  merge(from, to) {
    const a = this.scores.get(from), b = this.scores.get(to); if (!a || from === to) return;
    this.scores.delete(from); this.scores.set(to, { ...a, key: to, points: a.points + (b?.points ?? 0), order: Math.max(a.order, b?.order ?? 0) });
  }

  solve({ key, name, text = "" }) {
    if (!this.playing) return;
    const score = this.scores.get(key) ?? { key, name, points: 0 };
    score.name = name; score.points++; score.order = this.round; this.scores.set(key, score);
    this.current.winner = { key, name };
    this.enter("solved", TIMES.solved);
    this.emit("solved", { name, text, points: score.points, seconds: this.current.elapsed, puzzle: this.current.puzzle, top: this.top });
  }

  gift(message, now) {
    const got = this.gifts.add(message, now);
    if (!got.pieces) return got;
    this.emit("gift", { ...message, ...got });
    for (let i = 0; i < got.hints; i++) this.pay(message.name);
    return got;
  }

  /** ได้สิทธิ์ใบ้หนึ่งครั้ง: เปิดเลย หรือเก็บไว้ข้อหน้า */
  pay(by) {
    if (this.playing && this.hintsLeft) return this.hint(by);
    this.bank++; this.emit("bank", { bank: this.bank, by });
  }

  hint(by) {
    const c = this.current, step = c?.steps[c.step];
    if (!step || !this.playing) return false;
    c.step++;
    if (step.kind === "clue") c.clue = true; else for (const i of step.at) c.shown[i] = true;
    if (this.phase === "grace") { this.left = TIMES.afterHint; this.wait = 0; this.enter("play"); }
    else if (this.total) this.left = Math.max(this.left, TIMES.afterHint);
    this.total = this.total && Math.max(this.total, this.left);
    this.emit("hint", { ...step, clue: c.puzzle.clue, by, left: this.hintsLeft });
    return true;
  }

  // ------------------------------------------------ คนไลฟ์
  reveal(why) {
    if (!this.playing) return;
    this.enter("timeout", TIMES.timeout);
    this.emit("timeout", { why, puzzle: this.current.puzzle });
  }
  skip() { if (this.playing) this.reveal("skip"); else if (["solved", "timeout", "board"].includes(this.phase)) this.next(); }
  board() { this.enter("board", TIMES.board); this.emit("board", { top: this.top }); }
  pause(on = !this.paused) { if (this.phase === "ready" || this.phase === "finished") return; this.paused = on; this.emit("pause", { paused: on }); }
  finish() { this.paused = false; this.phase = "finished"; this.current = null; this.emit("final", { top: this.top, round: this.round }); }
}
