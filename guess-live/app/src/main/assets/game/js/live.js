// ดูแลหน้าไลฟ์ TikTok ที่ซ่อนอยู่: เปิด รอไลฟ์เริ่ม โหลดใหม่เมื่อเงียบผิดปกติ และบอกสถานะ
import { Feed } from "./feed.js";

export const SAY = {
  off: ["ไม่ได้ต่อ", "bad", "ยังไม่ได้ต่อกับไลฟ์"],
  opening: ["กำลังต่อ", "wait", "กำลังเปิดหน้าไลฟ์… อาจนานถึง 1 นาที"],
  waiting: ["รอไลฟ์", "wait", "ยังไม่เห็นว่าเริ่มไลฟ์\nเริ่มไลฟ์ใน TikTok แล้วเกมจะต่อให้เอง"],
  quiet: ["รอแชท", "wait", "เห็นไลฟ์แล้ว กำลังต่อแชท"],
  ready: ["ต่อแล้ว", "good", "ต่อไลฟ์ได้แล้ว รอคนพิมพ์ข้อความแรกในแชท"],
  chat: ["แชทเข้า", "good", "แชทเข้าเกมแล้ว"],
  verify: ["ยืนยัน", "bad", "TikTok ให้ยืนยันว่าไม่ใช่หุ่นยนต์ กด “เปิดหน้า TikTok” แล้วทำตามหน้าจอ"],
  login: ["ล็อกอิน", "bad", "TikTok ให้เข้าสู่ระบบก่อน กด “เปิดหน้า TikTok”"],
  offline: ["ต่อไม่ได้", "bad", "เปิดหน้า TikTok ไม่ได้ ตรวจอินเทอร์เน็ต เกมจะลองใหม่เอง"],
};
const WAYS = ["desktop", "mobile"];                       // หน้าเว็บแบบคอมก่อน ถ้าไม่มีอะไรเข้ามาเลยค่อยลองแบบมือถือ

export class Live {
  constructor({ user, way = WAYS[0], open, chat, gift, same, state = () => {}, log = () => {} }) {
    Object.assign(this, { user, way, open, tell: state, log });
    this.feed = new Feed({ user, chat: (m) => { this.heard = true; this.settle(); chat(m); }, gift, same });
    this.state = "off"; this.pages = this.tries = this.proof = 0; this.live = null; this.reset(0);
  }

  reset(now) { this.opened = this.activity = now; this.page = this.live = null; this.linked = false; }
  set(state) { if (state !== this.state) { this.state = state; this.log(`สถานะ ${state}`); this.tell(state); } }

  start(now = Date.now()) { this.reset(now); this.heard = false; this.set("opening"); this.log(`เปิด @${this.user} แบบ ${this.way}`); this.open(this.user, this.way); }
  stop() { this.set("off"); }

  again(why, now = Date.now(), calm = false) {
    if (!calm) this.tries++;
    this.log(`โหลดใหม่: ${why} (แบบ ${this.way})`); this.reset(now); this.set("opening"); this.open(this.user, this.way);
  }

  /** กลับมาจากแอปอื่น: เวลาที่หายไปไม่นับว่าเงียบ แต่ถ้าหายไปนาน ต้องเห็นสัญญาณภายใน 30 วินาที ไม่งั้นโหลดใหม่ */
  wake(now = Date.now()) { if (this.state === "off") return; this.activity = Math.max(this.activity, now - 150_000); this.opened = Math.max(this.opened, now - 20_000); if (this.page) this.page.now = now; }

  /** มีข้อมูลจากไลฟ์เข้ามาจริง */
  sign(now) { this.activity = this.proof = now; this.linked = this.live = true; this.tries = 0; this.page ??= { mine: true, now }; }

  /** ข้อความจากตัวอ่าน (assets/reader.js) */
  message(m, now = Date.now()) {
    if (this.state === "off") return;
    if (m.t === "log") { this.log(String(m.text).slice(0, 900)); return; }
    if (m.t === "gone") { this.again("หน้า TikTok ปิดตัว", now); return; }
    if (m.t === "hello") { this.pages++; this.page = null; this.log(`หน้า ${this.pages}: ${String(m.path).slice(0, 80)}`); return; }
    const mine = String(m.path ?? "").toLowerCase().startsWith(`/@${this.user.toLowerCase()}/live`);
    if (m.t === "status") {
      if (m.live && this.live === false) return this.again("ไลฟ์เริ่มแล้ว", now, true);
      if (m.live || m.sure || now - this.proof > 20_000) this.live = !!m.live;      // เพิ่งเห็นแชทหรือภาพอยู่ แปลว่ายังไลฟ์ ไม่เชื่อสถานะที่มาช้า
      return this.settle(now);
    }
    if (m.t === "alive") { const over = this.live === false; if (mine) { this.sign(now); if (over) this.live = false; this.settle(now); } return; }   // จบไลฟ์แล้วช่องข้อความยังค้างอยู่สักพัก
    if (m.t === "chat" || m.t === "gift") { if (mine) { this.sign(now); if (m.t === "gift") this.heard = true; this.feed.message(m, now); this.settle(now); } return; }
    if (m.t !== "page") return;
    this.page = { mine, now, stop: m.verify ? "verify" : !mine && m.login ? "login" : "" };
    if (this.page.stop || !mine) return this.settle(now);
    if (m.host && String(m.host).toLowerCase() !== this.user.toLowerCase()) return;
    if (m.rows?.length) { const n = this.feed.count.chat; this.feed.rows(m.rows, this.pages, now); if (this.feed.count.chat > n) this.sign(now); else this.linked = true; }
    if (m.playing) { this.proof = now; this.live = true; }
    this.settle(now);
  }

  /** บอกสถานะจากทุกอย่างที่รู้ตอนนี้ */
  settle(now = Date.now()) {
    if (this.state === "off") return;
    if (this.page?.stop) return this.set(this.page.stop);
    if (!this.page?.mine) return;
    this.set(this.live === false ? "waiting" : this.heard && this.live ? "chat" : this.linked && this.live ? "ready" : this.live ? "quiet" : now - this.opened > 30_000 ? "waiting" : "opening");
  }

  /** เรียกทุก 1 วินาที */
  tick(now = Date.now()) {
    if (this.state === "off") return;
    this.feed.tick(now); this.settle(now);
    if (this.page?.stop) { this.activity = this.opened = now; return; }
    const age = now - this.opened;
    if (!this.page?.mine) { if (this.tries >= 2) this.set("offline"); if (age > Math.min(180, 60 + this.tries * 30) * 1000) this.again("หน้าไม่ขึ้น", now); return; }
    if (now - this.page.now > 60_000) return this.again("หน้าเงียบ", now);
    if (this.live === null && age > 90_000) return this.again("ยังไม่เห็นไลฟ์", now, true);
    if (this.live && !this.linked && age > 100_000) { this.way = WAYS[1 - WAYS.indexOf(this.way)] ?? WAYS[0]; return this.again("ไลฟ์อยู่แต่ไม่มีอะไรเข้ามา ลองอีกแบบ", now); }
    if (this.live && now - this.activity > 180_000) this.again("ไม่มีความเคลื่อนไหว 3 นาที", now);
  }

  get report() {
    const c = this.feed.count, way = !c.chat ? "" : c.direct >= c.page ? " (อ่านตรง)" : " (อ่านจากหน้าเว็บ)";
    return `ไลฟ์ของ @${this.user}: ${SAY[this.state][2]}\nแชทเข้าเกม ${c.chat} ข้อความ${way} · ของขวัญ ${c.gift} ครั้ง`;
  }
}
