// ตรวจตัวอ่าน (assets/reader.js) กับหน้าไลฟ์จำลองในเบราว์เซอร์จริง: แชท ของขวัญ สถานะ เสียง และการโหลดซ้ำ
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import * as wire from "./fake/wire.mjs";
import { Live } from "../app/src/main/assets/game/js/live.js";
import { Game } from "../app/src/main/assets/game/js/game.js";
import { PUZZLES } from "../app/src/main/assets/game/js/puzzles.js";

let chromium; for (const from of [import.meta.url, "/opt/node22/lib/node_modules/", "/"]) { try { ({ chromium } = createRequire(from)("playwright")); break; } catch { /* ลองที่ต่อไป */ } }
const script = await readFile(new URL("../app/src/main/assets/reader.js", import.meta.url), "utf8"), html = await readFile(new URL("./fake/page.html", import.meta.url), "utf8");
const USER = "my.name_1", ANN = { user: "ann99", name: "แอน 🌸" }, BEN = { user: "ben_ten", name: "เบน" }, HOST = { user: USER, name: "คนไลฟ์" };
const until = async (what, ok, ms = 6000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((r) => setTimeout(r, 25))) { const v = await ok(); if (v) return v; } assert.fail(`รอนานเกินไป: ${what}`); };

/** เปิดหน้าไลฟ์จำลองพร้อมตัวอ่าน แล้วต่อเข้ากับเกมจริง */
async function open(browser, { status = 2, title = `แอดมิน (@${USER}) is LIVE - TikTok LIVE`, body = html, room = "1" } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36" }), got = [], errors = [], asked = [], line = await wire.serve(); page.on("close", line.close);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.exposeFunction("__send", (text) => { const m = JSON.parse(text); got.push(m); live.message(m); });
  await page.addInitScript({ content: `window.quizPort = { postMessage: (t) => window.__send(t) };\n${script}` });
  const s = { status };
  await page.route("https://www.tiktok.com/**", (r) => {
    const url = r.request().url(); asked.push(url);
    if (url.includes("/api-live/user/room/")) return r.fulfill({ json: { data: { user: { roomId: room, status: s.status }, liveRoom: { status: s.status } } } });
    if (url.includes("/webcast/im/fetch")) return r.fulfill({ body: s.fetch ?? Buffer.alloc(0), contentType: "application/x-protobuf" });
    return r.fulfill({ body: body.replace("<title>LIVE</title>", `<title>${title}</title>`), contentType: "text/html; charset=utf-8" });
  });
  const game = new Game({ puzzles: PUZZLES, settings: { user: USER, seconds: 0 } }), chats = [], gifts = [];
  const live = new Live({ user: USER, open: () => page.goto(`https://www.tiktok.com/@${USER}/live`).catch(() => {}), chat: (m) => { chats.push(m); game.chat(m); }, gift: (m) => { gifts.push(m); game.gift(m); }, same: () => {} });
  live.start(); await until("ตัวอ่านทักมา", () => got.some((m) => m.t === "hello")); await page.waitForLoadState();
  const connect = async (kind = "arraybuffer") => { await page.evaluate(([port, k]) => { connect(port, k); }, [line.port, kind]); return line.next(); };
  return { page, live, game, got, chats, gifts, errors, asked, connect, s, push: (ws, ...m) => ws.send(wire.frame(gzipSync(wire.response(...m)))) };
}

test("ตัวอ่านกับหน้าไลฟ์จำลอง", { skip: !chromium && "ไม่มี Playwright ในเครื่องนี้" }, async (t) => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--disable-features=LocalNetworkAccessChecks"] });
  try {
    await Promise.all([
      t.test("แชทและของขวัญผ่านช่องข้อความ เข้าเกมครั้งเดียวและครบ", async () => {
        const x = await open(browser), ws = await x.connect();
        x.game.start(); for (let i = 0; i < 30; i++) x.game.tick(.1);
        const { answer } = x.game.current.puzzle;
        x.push(ws, wire.other(), wire.chat({ id: 7300000000000000101n, who: ANN, text: "ขอใบ้หน่อย 😂" }));
        await until("ข้อความแรก", () => x.chats.length === 1); assert.deepEqual(x.chats[0], { key: "ann99", name: "แอน 🌸", text: "ขอใบ้หน่อย 😂" }); assert.equal(x.live.state, "chat");
        await x.page.evaluate(() => showRow("แอน 🌸", "ขอใบ้หน่อย 😂"));                       // ข้อความเดียวกันบนหน้าเว็บ
        ws.send(wire.frame(wire.response(wire.chat({ id: 7300000000000000101n, who: ANN, text: "ขอใบ้หน่อย 😂" }))));   // TikTok ส่งซ้ำ (ไม่บีบอัด)
        x.push(ws, wire.gift({ id: 7300000000000000102n, who: BEN, giftId: 5655, gift: "Rose", coins: 1, count: 1, group: 5n }));
        x.push(ws, wire.gift({ id: 7300000000000000103n, who: BEN, giftId: 5655, gift: "Rose", coins: 1, count: 44, group: 5n }));
        await until("กุหลาบ 44", () => x.gifts.length === 2); assert.equal(x.game.current.step, 0, "44 เหรียญยังไม่ถึง 20 บาท");
        x.push(ws, wire.gift({ id: 7300000000000000104n, who: BEN, giftId: 5655, gift: "Rose", coins: 1, count: 45, group: 5n, end: true }));
        await until("กุหลาบ 45", () => x.gifts.length === 3); assert.equal(x.game.current.step, 1, "ครบ 45 เหรียญ เปิดใบ้ 1 ครั้ง"); assert.ok(x.game.current.clue);
        x.push(ws, wire.gift({ id: 7300000000000000105n, who: ANN, giftId: 5659, gift: "Paper Crane", coins: 99, combo: true, group: 9n, end: true }));
        await until("นกกระเรียน", () => x.gifts.length === 4); assert.equal(x.game.current.step, 2); assert.deepEqual([x.gifts[3].name, x.gifts[3].gift, x.gifts[3].coins, x.gifts[3].id], ["แอน 🌸", "Paper Crane", 99, "7300000000000000105"]);
        x.push(ws, wire.chat({ id: 7300000000000000106n, who: HOST, text: answer }), wire.chat({ id: 7300000000000000107n, who: BEN, text: `${answer}ครับ` }));
        await until("คำตอบ", () => x.game.phase === "solved"); assert.equal(x.game.top[0].key, "ben_ten"); assert.equal(x.chats.length, 2, "เจ้าของไลฟ์ตอบเองไม่นับ และไม่มีข้อความซ้ำ");
        assert.deepEqual(x.errors, []); assert.equal(await x.page.evaluate(() => got), 7, "หน้าเว็บยังได้รับข้อความของตัวเองครบ");
      }),
      t.test("ข้อความแบบ Blob, ข้อมูลเพี้ยน และคำขอธรรมดา", async () => {
        const x = await open(browser), ws = await x.connect("blob");
        ws.send(Buffer.from([1, 2, 3, 255, 255, 255])); ws.send("hello"); ws.send(wire.frame(wire.response(), "ack")); ws.send(wire.frame(Buffer.from([31, 139, 0, 1, 2])));
        x.push(ws, wire.chat({ id: 1n, who: ANN, text: "ยังอ่านได้" })); await until("หลังข้อมูลเพี้ยน", () => x.chats.length === 1); assert.equal(x.chats[0].text, "ยังอ่านได้");
        x.s.fetch = wire.response(wire.chat({ id: 2n, who: BEN, text: "มาทางคำขอ" })); const size = await x.page.evaluate(async () => (await (await fetch("/webcast/im/fetch/?room_id=1")).arrayBuffer()).byteLength);
        assert.equal(size, x.s.fetch.length, "หน้าเว็บต้องได้ข้อมูลของตัวเองครบ"); await until("ทางคำขอ", () => x.chats.length === 2); assert.deepEqual(x.errors, []);
      }),
      t.test("อ่านจากหน้าเว็บอย่างเดียว: ข้อความเก่าไม่นับ โหลดใหม่ไม่ซ้ำ", async () => {
        const x = await open(browser, { body: html.replace("</script></body>", `showRow("เก่า","ข้อความเก่า");showRow("แอน","คำตอบเก่า");</script></body>`) });
        await until("เห็นแถว", () => x.got.some((m) => m.rows?.length === 2)); assert.equal(x.chats.length, 0);
        await x.page.evaluate(() => { showRow("แอน", "ผีเสื้อ"); showRow("ใครเข้ามา", "", "enter-message"); showRow("เบน", "แม่มด"); });
        await until("ข้อความใหม่", () => x.chats.length === 2); assert.deepEqual(x.chats.map((c) => `${c.name}:${c.text}`), ["แอน:ผีเสื้อ", "เบน:แม่มด"]);
        await x.page.reload(); await until("โหลดใหม่", () => x.got.filter((m) => m.t === "hello").length === 2);
        await x.page.evaluate(() => { showRow("เบน", "แม่มด"); showRow("แอน", "ผีเสื้อ"); showRow("เบน", "ใหม่จริง"); }); await until("หลังโหลดใหม่", () => x.chats.some((c) => c.text === "ใหม่จริง"));
        assert.equal(x.chats.length, 3, JSON.stringify(x.chats)); assert.deepEqual(x.errors, []);
      }),
      t.test("เงียบเสมอ แม้หน้าเว็บพยายามเปิดเสียง และขยายหน้าเป็น 1280", async () => {
        const x = await open(browser); await until("วิดีโอเล่น", () => x.page.evaluate(() => !v.paused));
        const muted = await x.page.evaluate(async () => { v.muted = false; v.volume = 1; await new Promise((r) => setTimeout(r, 60)); const a = v.muted; const b = document.createElement("video"); b.srcObject = v.srcObject; document.body.append(b); b.muted = false; await b.play().catch(() => {}); await new Promise((r) => setTimeout(r, 60)); return [a, b.muted]; });
        assert.deepEqual(muted, [true, true]); assert.equal(await until("viewport", () => x.page.evaluate(() => document.querySelector('meta[name="viewport"]')?.content)), "width=1280");
      }),
      t.test("ไลฟ์ยังไม่เริ่ม → รอ → เริ่มแล้วโหลดใหม่เอง", async () => {
        const x = await open(browser, { status: 4, title: "TikTok LIVE", body: "<!doctype html><title>LIVE</title><h1>LIVE has ended</h1>" });
        await until("สถานะจบ", () => x.live.live === false, 9000); await until("รอไลฟ์", () => x.live.state === "waiting", 4000);
        x.live.message({ t: "status", live: true }); assert.equal(x.live.state, "opening"); await until("โหลดใหม่", () => x.got.filter((m) => m.t === "hello").length === 2);
        assert.ok(x.asked.filter((u) => u.includes("/api-live/")).every((u) => u.includes(`uniqueId=${USER}`)), "ถามเฉพาะช่องของเจ้าของ");
      }),
      t.test("ห้องอื่นและหน้าของคนอื่นไม่เข้าเกม", async () => {
        const x = await open(browser, { room: "7400000000000000001" }), ws = await x.connect(); await until("รู้เลขห้อง", () => x.got.some((m) => m.t === "status"), 9000);
        x.push(ws, wire.chat({ id: 11n, room: 7400000000000000002n, who: ANN, text: "ห้องอื่น" }), wire.chat({ id: 12n, room: 7400000000000000001n, who: ANN, text: "ห้องนี้" }));
        await until("ห้องนี้", () => x.chats.length === 1); assert.equal(x.chats[0].text, "ห้องนี้");
        x.live.message({ t: "chat", path: "/@someone_else/live", id: "13", user: "z", name: "z", text: "หน้าคนอื่น" }); x.live.message({ t: "page", path: `/@${USER}/live`, host: "someone_else", rows: [{ name: "z", text: "คนอื่น" }], playing: true }); assert.equal(x.chats.length, 1);
      }),
      t.test("หน้ายืนยันตัวตน และจบไลฟ์", async () => {
        const x = await open(browser), ws = await x.connect();
        await x.page.evaluate(() => { const d = document.createElement("div"); d.id = "captcha-verify-container"; d.style.cssText = "width:300px;height:300px;position:fixed;top:0"; document.body.append(d); });
        await until("ยืนยันตัวตน", () => x.live.state === "verify"); await x.page.evaluate(() => document.getElementById("captcha-verify-container").remove()); await until("ผ่านแล้ว", () => x.live.state !== "verify");
        x.push(ws, wire.control(3)); await until("จบไลฟ์", () => x.live.live === false);
      }),
    ]);
  } finally { await browser.close(); }
});
