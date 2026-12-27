// ตัวเขียนข้อความแบบ protobuf และช่องข้อความ (WebSocket) ใช้เฉพาะตอนทดสอบ เขียนตามเลขช่องที่ TikTok ใช้
import { createServer } from "node:http";
import { createHash } from "node:crypto";
const varint = (n) => { const out = []; let v = BigInt(n); do { let b = Number(v & 127n); v >>= 7n; if (v) b |= 128; out.push(b); } while (v); return Buffer.from(out); };
export const num = (no, n) => Buffer.concat([varint(no << 3), varint(n)]);
export const bin = (no, data) => { const b = Buffer.from(data); return Buffer.concat([varint((no << 3) | 2), varint(b.length), b]); };
export const all = (...parts) => Buffer.concat(parts);

const event = (id, room) => bin(1, all(num(2, id), num(3, room), num(4, 1766700000000n)));
const user = ({ user, name }) => all(num(1, 7000000000000000001n), bin(3, name), num(16, 1), bin(38, user));
export const chat = ({ id, room = 1, who, text }) => all(bin(1, "WebcastChatMessage"), bin(2, all(event(id, room), bin(2, user(who)), bin(3, text), num(6, 1))));
export const gift = ({ id, room = 1, who, giftId, gift, coins, count = 1, combo = true, group = 0, end = false }) => all(bin(1, "WebcastGiftMessage"),
  bin(2, all(event(id, room), num(2, giftId), num(4, 1), num(5, count), bin(7, user(who)), num(9, end ? 1 : 0), num(11, group), bin(15, all(bin(2, "ส่งของขวัญ"), num(5, giftId), num(11, combo ? 1 : 2), num(12, coins), bin(16, gift))))));
export const control = (action) => all(bin(1, "WebcastControlMessage"), bin(2, num(2, action)));
export const other = () => all(bin(1, "WebcastLikeMessage"), bin(2, all(num(2, 5), num(3, 99))));
export const response = (...messages) => all(...messages.map((m) => bin(1, m)), bin(2, "cursor"), num(3, 1000));
export const frame = (body, type = "msg") => all(num(1, 11), num(2, 22), num(3, 33), bin(6, "pb"), bin(7, type), bin(8, body));

/** ช่องข้อความจริงในเครื่อง: serve() → { port, next() = รอคนต่อเข้ามา แล้วได้ { send(ข้อมูล) } } */
export function serve(server = createServer(), port = 0, host = "127.0.0.1") {
  const waiting = [], arrived = [];
  server.on("upgrade", (q, s) => {
    s.on("error", () => {}); s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(`${q.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64")}\r\n\r\n`);
    const ws = { url: q.url, send(data) { const b = Buffer.from(data), n = b.length, h = n < 126 ? Buffer.from([0, n]) : n < 65536 ? Buffer.from([0, 126, n >> 8, n & 255]) : Buffer.from([0, 127, 0, 0, 0, 0, n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]); h[0] = typeof data === "string" ? 0x81 : 0x82; s.write(Buffer.concat([h, b])); } };
    const w = waiting.shift(); if (w) w(ws); else arrived.push(ws);
  });
  return new Promise((ok) => server.listen(port, host, () => ok({ port: server.address().port, next: () => new Promise((r) => { const a = arrived.shift(); if (a) r(a); else waiting.push(r); }), close: () => { server.closeAllConnections(); server.close(); } })));
}
