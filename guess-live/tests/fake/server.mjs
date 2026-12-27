// TikTok จำลองสำหรับทดสอบแอปบนเครื่อง Android จำลอง (ไม่เกี่ยวกับ TikTok จริง)
//   node tests/fake/server.mjs <site.key> <site.crt> [พอร์ต 443]
// เครื่องจำลองต้องชี้ www.tiktok.com และ webcast-ws.tiktok.com มาที่เครื่องนี้ และเชื่อใบรับรองนี้
// สั่งงานผ่าน http://127.0.0.1:8140/  เช่น  /chat?name=แอน&user=ann&text=ผีเสื้อ   /gift?name=เบน&user=ben&gift=Rose&coins=1&count=45&group=5&end=1   /live?on=0   /log
import { createServer as https } from "node:https";
import { createServer as http } from "node:http";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as wire from "./wire.mjs";

const [key, cert, port = "443"] = process.argv.slice(2), html = readFileSync(new URL("./page.html", import.meta.url), "utf8");
const start = `<script>const data = new WebSocket("wss://webcast-ws.tiktok.com/webcast/im/ws_proxy/ws_reuse_supplement/?room_id=1"); data.binaryType = "arraybuffer"; const seen = new WebSocket("wss://www.tiktok.com/rows"); seen.onmessage = (e) => { const m = JSON.parse(e.data); showRow(m.name, m.text); };</script></body>`;
let live = true, next = 7300000000000000000n; const log = [], data = new Set(), rows = new Set(), said = [];
const note = (q) => { log.push({ at: new Date().toISOString().slice(11, 19), url: q.url, host: q.headers.host, headers: Object.fromEntries(Object.entries(q.headers).filter(([k]) => /user-agent|sec-ch|x-requested|cookie|accept-lang|referer/.test(k))) }); };
const site = https({ key: readFileSync(key), cert: readFileSync(cert) }, (q, r) => {
  note(q); const url = new URL(q.url, "https://www.tiktok.com"), user = /^\/@([\w.-]+)\/live/.exec(url.pathname)?.[1];
  if (url.pathname === "/api-live/user/room/") { r.setHeader("content-type", "application/json"); return r.end(JSON.stringify({ data: { user: { roomId: "1", status: live ? 2 : 4 }, liveRoom: { status: live ? 2 : 4 } } })); }
  if (!user) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", "text/html; charset=utf-8"); r.setHeader("set-cookie", "tt_test=1; Path=/; Secure; HttpOnly");
  const old = said.slice(-20).map((m) => `showRow(${JSON.stringify(m.name)},${JSON.stringify(m.text)});`).join("");
  r.end(live ? html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">').replace("<title>LIVE</title>", `<title>ทดสอบ (@${user}) is LIVE - TikTok LIVE</title>`).replace("</script></body>", `${old}</script></body>`).replace("</body>", start) : "<!doctype html><meta charset=utf-8><title>TikTok LIVE</title><h1>LIVE has ended</h1>");
});
const line = await wire.serve(site, +port, "0.0.0.0");
(async () => { for (;;) { const ws = await line.next(); (ws.url.startsWith("/rows") ? rows : data).add(ws); log.push({ at: new Date().toISOString().slice(11, 19), socket: ws.url }); } })();
const push = (...m) => { for (const ws of data) ws.send(wire.frame(gzipSync(wire.response(...m)))); };
setInterval(() => push(wire.other()), 2000);
http((q, r) => {
  const url = new URL(q.url, "http://x"), p = Object.fromEntries(url.searchParams), who = { user: p.user ?? p.name, name: p.name ?? p.user }, id = next++; r.setHeader("content-type", "application/json; charset=utf-8");
  if (url.pathname === "/chat") { said.push({ name: who.name, text: p.text }); if (p.way !== "page") push(wire.chat({ id, who, text: p.text })); if (p.way !== "direct") for (const ws of rows) ws.send(JSON.stringify({ name: who.name, text: p.text })); }
  else if (url.pathname === "/gift") push(wire.gift({ id, who, giftId: 5655, gift: p.gift ?? "Rose", coins: +(p.coins ?? 1), count: +(p.count ?? 1), group: BigInt(p.group ?? 0), end: p.end === "1", combo: p.combo !== "0" }));
  else if (url.pathname === "/live") { live = p.on !== "0"; if (!live) push(wire.control(3)); }
  r.end(JSON.stringify(url.pathname === "/log" ? log.splice(0) : { sockets: data.size, live }));
}).listen(8140, "127.0.0.1", () => console.log("พร้อม"));
