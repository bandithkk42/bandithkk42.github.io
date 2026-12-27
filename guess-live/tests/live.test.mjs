// ตรวจการรวมแชทสองทาง และการดูแลหน้าไลฟ์ (จำลองเวลาเอง ไม่ต้องเปิดเบราว์เซอร์)
import test from "node:test";
import assert from "node:assert/strict";
import { ChatLog, Feed } from "../app/src/main/assets/game/js/feed.js";
import { Live, SAY } from "../app/src/main/assets/game/js/live.js";

const rows = (...list) => list.map((s) => { const [name, text] = s.split(":"); return { name, text }; });
const feed = (user = "me") => { const got = []; const f = new Feed({ user, chat: (m) => got.push(`${m.key}:${m.text}`), gift: (m) => got.push(`gift:${m.user}:${m.coins}`) }); return { f, got }; };

test("แถวแชทบนหน้าเว็บ: ครั้งแรกเป็นของเก่า ต่อไปเอาเฉพาะแถวใหม่ แม้ข้อความซ้ำกัน", () => {
  const log = new ChatLog(), texts = (list) => log.add(rows(...list), 1).map((m) => m.text);
  assert.deepEqual(texts(["a:เก่า", "b:เก่า2"]), []);
  assert.deepEqual(texts(["a:เก่า", "b:เก่า2", "a:5"]), ["5"]);
  assert.deepEqual(texts(["a:เก่า", "b:เก่า2", "a:5", "a:5"]), ["5"], "พิมพ์ซ้ำเดิมก็เป็นข้อความใหม่");
  assert.deepEqual(texts(["b:เก่า2", "a:5", "a:5", "c:x"]), ["x"], "แถวบนเลื่อนหายไป");
  assert.deepEqual(log.add(rows("c:x", "a:5", "b:เก่า2", "d:ใหม่"), 2).map((m) => m.text), ["ใหม่"], "โหลดหน้าใหม่ ลำดับสลับ");
});

test("ข้อความเดียวกันมาสองทาง เข้าเกมครั้งเดียว ไม่ว่าทางไหนมาก่อน", () => {
  const { f, got } = feed(); f.rows(rows("x:เก่า"), 1, 0);
  f.message({ t: "chat", id: "1", user: "u1", name: "แอน", text: "ผีเสื้อ" }, 100); f.rows(rows("x:เก่า", "แอน:ผีเสื้อ"), 1, 200); f.tick(5000);
  assert.deepEqual(got, ["u1:ผีเสื้อ"]);
  f.rows(rows("x:เก่า", "แอน:ผีเสื้อ", "เบน:แม่มด"), 1, 6000); assert.equal(got.length, 1, "รอทางตรงก่อน"); f.message({ t: "chat", id: "2", user: "u2", name: "เบน", text: "แม่มด" }, 6900); f.tick(20_000);
  assert.deepEqual(got.slice(1), ["u2:แม่มด"]);
  f.rows(rows("x:เก่า", "แอน:ผีเสื้อ", "เบน:แม่มด", "ซี:หมู"), 1, 21_000); f.tick(24_000); assert.equal(got.at(-1), "ซี:หมู", "ทางตรงไม่มา ใช้จากหน้าเว็บ"); f.message({ t: "chat", id: "3", user: "u3", name: "ซี", text: "หมู" }, 24_500); assert.equal(got.length, 3, "มาทีหลังก็ไม่นับซ้ำ");
  f.message({ t: "chat", id: "4", user: "u3", name: "ซี", text: "หมู" }, 25_000); assert.equal(got.length, 4, "คนเดิมพิมพ์คำเดิมอีกครั้ง นับ");
  f.message({ t: "chat", id: "4", user: "u3", name: "ซี", text: "หมู" }, 25_100); assert.equal(got.length, 4, "เลขข้อความเดิม ไม่นับ");
});

test("ของขวัญที่กดรัวชุดเดียวกัน นับเป็นครั้งเดียวในเมนู แต่เกมได้ทุกข้อความ", () => {
  const { f, got } = feed(), rose = (id, count, group, end = false) => f.message({ t: "gift", id, user: "b", name: "เบน", giftId: "1", gift: "Rose", coins: 1, count, combo: true, group, end });
  rose("1", 1, "9"); rose("2", 5, "9"); rose("3", 5, "9", true); assert.equal(f.count.gift, 1); rose("4", 1, "10"); f.message({ t: "gift", id: "5", user: "c", name: "ซี", giftId: "2", gift: "Cap", coins: 99, count: 1, combo: false, group: "0" }); assert.equal(f.count.gift, 3); assert.equal(got.length, 5);
});

test("เจ้าของไลฟ์พิมพ์เองไม่นับ ทั้งสองทาง", () => {
  const { f, got } = feed("My.Name"); f.message({ t: "chat", id: "1", user: "my.name", name: "คนไลฟ์", text: "เฉลย" }, 0); f.rows([], 1, 0); f.rows(rows("คนไลฟ์:เก่า"), 1, 10); f.rows(rows("คนไลฟ์:เก่า", "คนไลฟ์:เฉลย"), 1, 20); f.tick(9000);
  assert.deepEqual(got, []);
});

const PATH = "/@me/live";
function live(way) {
  const opened = [], states = [], got = []; const l = new Live({ user: "me", way, open: (u, w) => opened.push(w), chat: (m) => got.push(m.text), gift: (m) => got.push(m.gift), same: () => {}, state: (s) => { assert.ok(SAY[s], s); states.push(s); } });
  let now = 1_000_000; l.start(now);
  const page = (more = {}) => l.message({ t: "page", path: PATH, host: "", playing: false, verify: false, login: false, rows: [], ...more }, now);
  /** เดินเวลาไปทีละวินาที โดยหน้าเว็บรายงานตัวทุก 10 วินาทีเหมือนจริง */
  const pass = (s, more = {}, silent = false) => { for (let i = 1; i <= s; i++) { now += 1000; if (!silent && i % 10 === 0) page(more); l.tick(now); } };
  return { l, opened, states, got, page, pass, say: (m) => l.message({ path: PATH, ...m }, now), at: () => now };
}

test("ลำดับปกติ: เปิด → เห็นไลฟ์ → ต่อแล้ว → แชทเข้า", () => {
  const x = live(); x.say({ t: "hello" }); x.page({ playing: true }); assert.equal(x.l.state, "quiet"); x.say({ t: "alive" }); assert.equal(x.l.state, "ready");
  x.say({ t: "chat", id: "1", user: "a", name: "เอ", text: "ผีเสื้อ" }); assert.equal(x.l.state, "chat"); assert.deepEqual(x.got, ["ผีเสื้อ"]); assert.deepEqual(x.opened, ["desktop"]);
  x.pass(100, { playing: true }); assert.equal(x.opened.length, 1, "แชทเงียบไม่ถึง 3 นาที ไม่โหลดใหม่"); x.pass(100, { playing: true }); assert.deepEqual(x.opened, ["desktop", "desktop"], "เงียบสนิทเกิน 3 นาที โหลดใหม่");
});

test("ยังไม่เริ่มไลฟ์ → รอ → เริ่มแล้วโหลดหน้าใหม่ทันที", () => {
  const x = live(); x.say({ t: "hello" }); x.page(); x.say({ t: "status", live: false }); assert.equal(x.l.state, "waiting"); x.pass(600); assert.equal(x.opened.length, 1, "รอเฉย ๆ ไม่โหลดซ้ำ");
  x.say({ t: "status", live: true }); assert.equal(x.opened.length, 2); assert.equal(x.l.state, "opening"); x.page({ playing: true }); assert.equal(x.l.state, "quiet");
});

test("ถามสถานะไม่ได้: โหลดใหม่เป็นระยะจนกว่าจะเห็นไลฟ์", () => {
  const x = live(); x.page(); x.pass(40); assert.equal(x.l.state, "waiting"); x.pass(60); assert.equal(x.opened.length, 2); x.page({ playing: true }); assert.equal(x.l.state, "quiet");
});

test("ไลฟ์อยู่แต่ไม่มีข้อมูลเข้ามาเลย: สลับไปหน้าแบบมือถือ และกลับ", () => {
  const x = live(); x.page({ playing: true }); x.pass(105, { playing: true }); assert.deepEqual(x.opened, ["desktop", "mobile"]); x.pass(105, { playing: true }); assert.deepEqual(x.opened, ["desktop", "mobile", "desktop"]);
  x.page({ playing: true }); x.say({ t: "alive" }); x.pass(170, { playing: true }); assert.equal(x.opened.length, 3, "มีสัญญาณแล้วไม่สลับอีก");
});

test("หน้าไม่ขึ้น หน้าค้าง หรือโปรเซสถูกปิด: ลองใหม่เอง", () => {
  const x = live(); x.pass(59, {}, true); assert.equal(x.opened.length, 1); x.pass(3, {}, true); assert.equal(x.opened.length, 2); x.pass(95, {}, true); assert.equal(x.opened.length, 3); assert.equal(x.l.state, "offline");
  x.page({ playing: true }); assert.equal(x.l.state, "quiet"); x.say({ t: "alive" }); x.pass(62, {}, true); assert.equal(x.opened.length, 4, "หน้าเงียบไปเกิน 1 นาที"); x.say({ t: "gone" }); assert.equal(x.opened.length, 5);
});

test("กลับมาจากแอปอื่น ไม่โหลดใหม่ทันที", () => {
  const away = () => { const x = live(); x.page({ playing: true }); x.say({ t: "alive" }); const later = x.at() + 600_000; x.l.wake(later); x.l.tick(later + 100); assert.equal(x.opened.length, 1); return { x, later }; };
  let { x, later } = away(); x.l.message({ t: "alive", path: PATH }, later + 3000); x.l.tick(later + 59_000); assert.equal(x.opened.length, 1, "ยังต่ออยู่ ไม่ต้องโหลดใหม่");
  ({ x, later } = away()); x.l.tick(later + 29_000); assert.equal(x.opened.length, 1); x.l.tick(later + 31_000); assert.equal(x.opened.length, 2, "หายไปนานแล้วไม่มีสัญญาณ โหลดใหม่");
});

test("ยืนยันตัวตน: หยุดรอ ไม่โหลดทับ แล้วไปต่อเมื่อผ่าน", () => {
  const x = live(); x.page({ verify: true }); assert.equal(x.l.state, "verify"); x.pass(400, { verify: true }); assert.equal(x.opened.length, 1); x.page({ playing: true }); assert.equal(x.l.state, "quiet");
  x.l.message({ t: "page", path: "/login", login: true, rows: [] }, x.at()); assert.equal(x.l.state, "login");
});

test("สถานะที่มาช้าไม่ทำให้สับสน แต่ไลฟ์จบจริงต้องรู้", () => {
  const x = live(); x.page({ playing: true }); x.say({ t: "chat", id: "1", user: "a", name: "เอ", text: "x" }); x.say({ t: "status", live: false }); assert.equal(x.l.state, "chat"); x.say({ t: "status", live: false, sure: true }); assert.equal(x.l.state, "waiting"); x.say({ t: "alive" }); assert.equal(x.l.state, "waiting", "ช่องข้อความที่ยังค้างไม่ทำให้กลับมา");
});
