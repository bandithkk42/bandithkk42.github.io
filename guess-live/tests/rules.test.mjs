// ตรวจกติกา: คำถาม การตัดสินคำตอบ คำใบ้ ของขวัญ และลำดับของเกม
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { PUZZLES } from "../app/src/main/assets/game/js/puzzles.js";
import { tiles, judgeOf, keys, distance } from "../app/src/main/assets/game/js/thai.js";
import { GiftCounter, minCoins } from "../app/src/main/assets/game/js/gifts.js";
import { Game, hintSteps, TIMES } from "../app/src/main/assets/game/js/game.js";

const find = (answer) => PUZZLES.find((p) => p.answer === answer) ?? assert.fail(`ไม่มีข้อ ${answer}`);
const say = (answer, text) => judgeOf(find(answer))(text);
let seed = 7; const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

test("คำถามครบ ไม่ซ้ำ และมีภาพทุกข้อ", () => {
  assert.ok(PUZZLES.length >= 400);
  assert.equal(new Set(PUZZLES.map((p) => p.answer)).size, PUZZLES.length);
  assert.equal(new Set(PUZZLES.map((p) => p.parts.flatMap((x) => x.pics).join("+"))).size, PUZZLES.length, "มีข้อที่ใช้ภาพชุดเดียวกัน");
  for (const p of PUZZLES) {
    assert.ok(p.parts.length >= 2 && p.parts.length <= 5, p.answer);
    assert.ok(p.clue.length >= 8 && p.clue.length <= 52, `คำใบ้ยาวไป/สั้นไป: ${p.answer}`);
    const clue = tiles(p.clue).join("|") + "|";
    for (const { word } of p.parts) if (tiles(word).length > 1) assert.ok(!clue.includes(tiles(word).join("|") + "|"), `คำใบ้บอกคำตอบ: ${p.answer} (${word})`);
    assert.ok(tiles(p.answer).length >= 3, p.answer);
    assert.equal(tiles(p.answer).join(""), p.answer);
    for (const pic of p.parts.flatMap((x) => x.pics)) assert.ok(existsSync(new URL(`../app/src/main/assets/game/pics/${pic}.webp`, import.meta.url)), `ไม่มีภาพ ${pic} (${p.answer})`);
  }
});

test("คำตอบของข้อหนึ่งไม่ไปถูกในอีกข้อหนึ่ง", () => {
  const twins = [];
  for (const p of PUZZLES) { const judge = judgeOf(p); for (const q of PUZZLES) if (p !== q && judge(q.answer) === "right") twins.push(`${p.answer} ← ${q.answer}`); }
  assert.deepEqual(twins, []);
});

test("ทุกข้อ พิมพ์คำตอบตรง ๆ และคำตอบสำรองแล้วต้องถูก", () => {
  for (const p of PUZZLES) for (const a of [p.answer, ...p.also]) assert.equal(judgeOf(p)(a), "right", a);
});

test("แบ่งช่องตัวอักษร", () => {
  assert.deepEqual(tiles("ผีเสื้อ"), ["ผี", "เ", "สื้", "อ"]);
  assert.deepEqual(tiles("น้ำแข็งไส"), ["น้ำ", "แ", "ข็", "ง", "ไ", "ส"]);
  assert.deepEqual(tiles("งูๆปลาๆ"), ["งูๆ", "ป", "ล", "าๆ"]);
  assert.deepEqual(tiles("รถเมล์"), ["ร", "ถ", "เ", "ม", "ล์"]);
});

test("พิมพ์แบบคนจริง ๆ แล้วยังนับว่าถูก", () => {
  for (const t of ["ผีเสื้อ", "ผีเสื้อครับ", "ผีเสื้อค่ะ", "ตอบ ผีเสื้อ", "คำตอบคือผีเสื้อจ้า", "ผี เสื้อ", "ผีเสื้อออออ", "ผีเสือ", "ผีเสื้อ 🦋🦋", "น่าจะผีเสื้อป่ะ", "ผีเสื้อ!!", "ผีเสื้อ555", "ผี👻เสื้อ", "ผีเสื้อ ผีเสื้อ ผีเสื้อ", "อ๋อ ผีเสื้อนี่เอง ง่ายมาก", "ผีเสื้อนะคะพี่"]) assert.equal(say("ผีเสื้อ", t), "right", t);
  for (const t of ["นำ้ผึ้ง", "น้ําผึ้ง", "นํ้าผึ้ง", "น้ำผึ่ง", "นำผึง"]) assert.equal(say("น้ำผึ้ง", t), "right", t);
  for (const t of ["เเม่มด", "แม่มดค่า", "เเม่มดด"]) assert.equal(say("แม่มด", t), "right", t);
  for (const t of ["หมู3ชั้น", "หมูสามชั้น", "หมู ๓ ชั้น"]) assert.equal(say("หมูสามชั้น", t), "right", t);
  for (const t of ["รถเมล์", "รถเมล", "รถเม"]) assert.equal(say("รถเมล์", t), "right", t);
  for (const t of ["หมูกะทะ", "หมูกระทะ", "หมูกะทะค้าบ"]) assert.equal(say("หมูกระทะ", t), "right", t);
  for (const t of ["ผัดไท", "ผัดไทย", "ผัดไทยครับ"]) assert.equal(say("ผัดไทย", t), "right", t);
  for (const t of ["งูๆ ปลาๆ", "งู ๆ ปลา ๆ", "งูๆปลาๆ", "งูปลา"]) assert.equal(say("งูๆปลาๆ", t), "right", t);
  for (const t of ["ขี่ช้างจับตักแตน", "ขี่ช้าง จับตั๊กแตน", "ขี่ช้างจับตั้กแตน"]) assert.equal(say("ขี่ช้างจับตั๊กแตน", t), "right", t);
  for (const t of ["แมวไม่อยู่ หนูร่าเริง", "แมวไม่อยู่หนูระเริง", "แมวไม่อยุ่หนูร่าเริง"]) assert.equal(say("แมวไม่อยู่หนูร่าเริง", t), "right", t);
  for (const t of ["BTS", "bts ค่ะ", "รถไฟฟ้า"]) assert.equal(say("รถไฟฟ้า", t), "right", t);
  assert.equal(say("มือสอง", "มือ2"), "right");
  assert.equal(say("กะเพราไข่ดาว", "กระเพราไข่ดาว"), "right");
});

test("คำที่ใกล้เคียงแต่ผิด ต้องไม่ถูก", () => {
  assert.notEqual(say("น้ำตา", "น้ำตาล"), "right");
  assert.notEqual(say("รถไฟฟ้า", "รถไฟ"), "right");
  assert.notEqual(say("รถไฟ", "รถไฟฟ้า"), "right");
  assert.notEqual(say("ไฟแดง", "ไฟเขียว"), "right");
  assert.notEqual(say("แม่กุญแจ", "ลูกกุญแจ"), "right");
  assert.equal(say("ผีเสื้อ", "ปลาทอง"), "wrong");
  assert.equal(say("ผีเสื้อ", "555555"), "wrong");
  assert.equal(say("ผีเสื้อ", "🦋🦋🦋"), "wrong");
  assert.equal(say("ผีเสื้อ", "สวัสดีครับ"), "wrong");
  assert.equal(say("ผีเสื้อ", ""), "wrong");
  assert.equal(say("รถไฟฟ้า", "รถไฟ"), "close");
  assert.equal(say("ผีเสื้อ", "เสื้อผี"), "close");
});

test("ข้อความยาวหรือแปลก ๆ ไม่ทำให้ช้า", () => {
  const judge = judgeOf(find("นอนกินบ้านกินเมือง")), t0 = performance.now();
  for (let i = 0; i < 200; i++) judge("ครับ".repeat(37) + " " + "ก็คือว่า ".repeat(20));
  assert.ok((performance.now() - t0) / 200 < 25, `${((performance.now() - t0) / 200).toFixed(1)} ms ต่อข้อความ`);
});

test("คำใบ้: ประโยคก่อน แล้วตัวแรก และเหลือช่องปิดไว้เสมอ", () => {
  for (const p of PUZZLES) {
    const word = tiles(p.answer), steps = hintSteps(word, random), opened = steps.flatMap((s) => s.at ?? []);
    assert.equal(steps[0].kind, "clue"); assert.ok(steps[1].at.includes(0));
    assert.equal(new Set(opened).size, opened.length); assert.ok(steps.every((s) => s.kind === "clue" || s.at.length));
    assert.ok(word.length - opened.length >= (word.length >= 4 ? 2 : 1), p.answer);
    assert.ok(steps.length >= 3 && steps.length <= 5, `${p.answer} ${steps.length}`);
  }
});

test("ของขวัญ 20 บาท = 45 เหรียญ", () => {
  assert.equal(minCoins({ minBaht: 20, bahtPerCoin: .45 }), 45);
  assert.equal(minCoins({ minBaht: 20, bahtPerCoin: .5 }), 40);
  const g = new GiftCounter(45), gift = (m) => g.add({ user: "a", giftId: 1, count: 1, ...m }).hints;
  assert.equal(gift({ id: "1", coins: 30 }), 0, "โดนัท 30 เหรียญ ยังไม่ถึง");
  assert.equal(gift({ id: "2", coins: 99 }), 1);
  assert.equal(gift({ id: "2", coins: 99 }), 0, "ข้อความเดิมส่งซ้ำ");
  assert.equal(gift({ id: "3", coins: 99 }), 1, "ชิ้นเดิมส่งอีกครั้ง");
  assert.equal(gift({ id: "4", coins: 1000 }), 1, "ชิ้นใหญ่ก็หนึ่งคำใบ้");
});

test("กดของขวัญรัว ๆ นับเฉพาะส่วนที่เพิ่ม", () => {
  const g = new GiftCounter(45); let n = 0; const rose = (count, end = false, group = "g1", now = 1000) => g.add({ id: `r${n++}`, user: "a", giftId: 5655, coins: 1, combo: true, count, end, group }, now);
  assert.deepEqual([1, 10, 44, 45, 60, 89, 90].map((c) => rose(c).hints), [0, 0, 0, 1, 0, 0, 1]);
  assert.equal(rose(90, true).hints, 0); assert.equal(rose(90, true).pieces, 0);
  assert.equal(rose(45, false, "g2").hints, 1, "ชุดใหม่นับใหม่");
  const heart = (count, end) => g.add({ id: `h${n++}`, user: "b", giftId: 2, coins: 100, combo: true, count, end, group: "x" }, 1000).hints;
  assert.deepEqual([heart(1), heart(2), heart(3), heart(3, true)], [1, 1, 1, 0]);
  const plain = (count, end) => g.add({ id: `p${n++}`, user: "c", giftId: 9, coins: 50, combo: true, count, end }, 1000).hints;
  assert.deepEqual([plain(1), plain(1, true), plain(1), plain(2), plain(2, true)], [1, 0, 1, 1, 0], "ไม่มีเลขชุด ก็ยังแยกชุดได้");
});

const play = (settings = {}) => { const log = []; const game = new Game({ puzzles: PUZZLES, settings, random, emit: (type, data) => type !== "time" && log.push([type, data]) }); return { game, log, types: () => log.map((l) => l[0]) }; };
const run = (game, seconds) => { for (let t = 0; t < seconds; t += .1) game.tick(.1); };

test("เล่นหนึ่งข้อ: คนแรกที่ถูกได้คะแนน แล้วไปข้อต่อไปเอง", () => {
  const { game, log } = play(); game.start(); run(game, 2);
  assert.equal(game.phase, "play");
  assert.equal(game.chat({ key: "a", name: "เอ", text: "ไม่รู้" }), "wrong");
  const { answer } = game.current.puzzle;
  assert.equal(game.chat({ key: "b", name: "บี", text: answer }), "right");
  assert.equal(game.phase, "solved"); assert.equal(game.top[0].name, "บี"); assert.equal(game.top[0].points, 1);
  assert.equal(game.chat({ key: "c", name: "ซี", text: answer }), "right"); assert.equal(game.top.length, 1, "คนที่สองไม่ได้คะแนน");
  assert.deepEqual(log.findLast((l) => l[0] === "also")[1].names, ["ซี"]);
  run(game, TIMES.solved + .5); assert.equal(game.round, 2); assert.ok(game.playing);
});

test("หมดเวลาแล้วยังรอคำตอบที่ส่งมาช้า จากนั้นเฉลย", () => {
  const { game } = play({ seconds: 45 }); game.start(); run(game, 2 + 45.5);
  assert.equal(game.phase, "grace");
  assert.equal(game.chat({ key: "a", name: "เอ", text: game.current.puzzle.answer }), "right");
  run(game, TIMES.solved + 1.5 + 2 + 45 + TIMES.grace); assert.equal(game.phase, "timeout"); assert.equal(game.top[0].points, 1);
});

test("ของขวัญเปิดใบ้ และเก็บไว้ข้อหน้าเมื่อใช้ไม่ได้", () => {
  const { game, log } = play({ minBaht: 20 }); let n = 0; const send = (coins, name = "ใจดี") => game.gift({ id: `x${n++}`, user: name, name, giftId: 1, gift: "Rose", coins, count: 1 });
  game.start(); run(game, 2);
  send(10); assert.equal(game.current.step, 0, "ต่ำกว่า 20 บาท ไม่เปิด");
  send(99); assert.ok(game.current.clue); assert.equal(game.current.step, 1);
  send(99); assert.ok(game.current.shown[0]);
  while (game.hintsLeft) send(99);
  assert.ok(game.current.shown.some((s) => !s), "ยังเหลือช่องปิด");
  send(99); send(99); assert.equal(game.bank, 2);
  game.skip(); assert.equal(game.phase, "timeout"); send(99); assert.equal(game.bank, 3);
  run(game, TIMES.timeout + TIMES.intro + .5); assert.equal(game.phase, "play"); assert.equal(game.current.step, 0);
  run(game, 9); assert.equal(game.bank, 0); assert.ok(game.current.step >= 2);
  assert.ok(log.some((l) => l[0] === "bank"));
});

test("คำใบ้ตอนใกล้หมดเวลาต่อเวลาให้", () => {
  const { game } = play({ seconds: 45 }); game.start(); run(game, 2 + 43); assert.ok(game.left < 4);
  game.pay("เอ"); assert.equal(Math.round(game.left), TIMES.afterHint);
  run(game, TIMES.afterHint + .5); assert.equal(game.phase, "grace"); game.pay("เอ"); assert.equal(game.phase, "play");
});

test("หยุดพัก: เวลาไม่เดิน คำตอบไม่นับ", () => {
  const { game } = play(); game.start(); run(game, 3); const left = game.left; game.pause(true); run(game, 30);
  assert.equal(game.left, left); assert.equal(game.chat({ key: "a", name: "เอ", text: game.current.puzzle.answer }), null); game.pause(false);
  assert.equal(game.chat({ key: "a", name: "เอ", text: game.current.puzzle.answer }), "right");
});

test("เล่นจนครบทุกข้อโดยไม่ซ้ำ ภาพไม่ซ้ำกับข้อก่อนหน้า และพักโชว์คะแนนทุก 10 ข้อ", () => {
  const { game, types } = play(); game.start(); const seen = new Set(); let echo = 0, before = [];
  for (let i = 0; i < PUZZLES.length; i++) {
    const p = game.current.puzzle; assert.ok(!seen.has(p.id), `ซ้ำ ${p.id}`); seen.add(p.id);
    const pics = p.parts.flatMap((x) => x.pics); echo += pics.some((c) => before.includes(c)); before = pics;
    game.chat({ key: `u${i % 7}`, name: `คน ${i % 7}`, text: p.answer }); game.skip(); if (game.phase === "board") game.skip();
  }
  assert.equal(seen.size, PUZZLES.length); assert.ok(echo < 30, `ภาพซ้ำข้อติดกัน ${echo} ครั้ง`); assert.ok(game.current.puzzle);
  const auto = play(); auto.game.start();
  for (let i = 0; i < 10; i++) { auto.game.solve({ key: "a", name: "เอ" }); run(auto.game, TIMES.solved + .2); }
  assert.ok(auto.types().includes("board")); assert.equal(auto.game.phase, "board"); run(auto.game, TIMES.board + .2); assert.equal(auto.game.round, 11);
  auto.game.finish(); assert.equal(auto.game.top[0].points, 10); assert.ok(types().length > 0);
});

test("เปิดแอปใหม่แล้วคะแนนเดิมยังอยู่", () => {
  const { game } = play(); game.start(); game.solve({ key: "a", name: "เอ" });
  const again = new Game({ puzzles: PUZZLES, settings: {}, saved: JSON.parse(JSON.stringify(game.snapshot)), used: [...game.used] });
  assert.equal(again.top[0].name, "เอ"); assert.equal(again.round, 1); again.start(); assert.equal(again.round, 2); assert.ok(!game.used.has(again.current.puzzle.id));
});

test("ระดับง่ายกับยากเริ่มจากระดับของตัวเอง", () => {
  for (const [level, want] of [["easy", 1], ["hard", 3]]) { const { game } = play({ level }); game.start(); assert.equal(game.current.puzzle.level, want); }
  assert.equal(distance("กขค", "กขง"), 1); assert.ok(keys("รถเมล์").length === 2);
});
