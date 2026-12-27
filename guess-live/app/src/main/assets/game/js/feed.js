// รวมแชทจากสองทางให้เหลือชุดเดียว
//   ทางที่ 1 ข้อความตรงจาก TikTok (มีเลขข้อความและชื่อผู้ใช้)   ทางที่ 2 ตัวหนังสือที่อ่านจากหน้าเว็บ
const tidy = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const keyOf = (m) => `${m.name}\n${m.text}`;

/** หาแถวใหม่จากรายการแชทบนหน้าเว็บ (ทุกครั้งที่โหลดหน้าใหม่ TikTok จะโชว์ข้อความเก่าซ้ำ) */
export class ChatLog {
  constructor() { this.seen = []; this.sent = []; this.page = null; this.opening = true; this.first = true; }
  add(rows, page = null) {
    if (page !== this.page) { this.page = page; this.opening = true; }
    if (!rows.length) return [];
    let fresh = this.opening ? this.open(rows) : this.next(rows);
    this.sent = [...this.sent, ...fresh.map(keyOf)].slice(-300);
    if (this.first) fresh = [];                       // เปิดครั้งแรก: ที่เห็นคือข้อความเก่า ไม่ใช่คำตอบ
    this.opening = this.first = false;
    return fresh;
  }
  open(rows) {
    this.seen = rows.map(keyOf);
    const old = [...this.sent];
    return rows.filter((m) => { const at = old.indexOf(keyOf(m)); if (at >= 0) old.splice(at, 1); return at < 0; });
  }
  next(rows) {
    // หาว่าท้ายของรายการเดิมไปอยู่ตรงไหนของรายการใหม่ (ลำดับร่วมที่ยาวที่สุด)
    const keys = rows.map(keyOf), n = keys.length, match = new Array(n + 1).fill(0);
    for (const old of this.seen) for (let j = 1, corner = 0; j <= n; j++) { const above = match[j]; match[j] = old === keys[j - 1] ? corner + 1 : Math.max(above, match[j - 1]); corner = above; }
    const known = match[n] ? match.indexOf(match[n]) : Math.max(0, n - 10);
    this.seen = [...this.seen, ...keys.slice(known)].slice(-120);
    return rows.slice(known);
  }
}

/** จำข้อความล่าสุดไว้จับคู่กับอีกทางหนึ่ง */
class Recent {
  constructor(keep) { this.keep = keep; this.list = []; }
  push(key, now) { this.list.push({ key, now }); this.list = this.list.filter((e) => now - e.now < this.keep); }
  take(key, now) { const i = this.list.findIndex((e) => e.key === key && now - e.now < this.keep); return i >= 0 && !!this.list.splice(i, 1); }
}

export class Feed {
  /** chat({ key, name, text }) และ gift(message) ถูกเรียกครั้งเดียวต่อหนึ่งข้อความ */
  constructor({ user, chat, gift, same = () => {} }) {
    Object.assign(this, { user: user.toLowerCase(), chat, gift, same });
    this.log = new ChatLog(); this.ids = new Set(); this.runs = new Set(); this.people = new Map();
    this.direct = new Recent(60_000); this.shown = new Recent(60_000); this.waiting = [];
    this.count = { chat: 0, gift: 0, direct: 0, page: 0 };
  }

  emit(m, way) { this.count.chat++; this.count[way]++; this.chat(m); }

  /** ข้อความตรงจาก TikTok */
  message(m, now = Date.now()) {
    const name = tidy(m.name) || tidy(m.user), user = tidy(m.user);
    if (!name) return;
    if (m.t === "gift") {
      const run = m.combo && m.group ? `${user}|${m.giftId}|${m.group}` : "";      // กดรัวชุดเดียวกัน นับเป็นครั้งเดียว
      if (!run || !this.runs.has(run)) this.count.gift++;
      if (run) { this.runs.add(run); if (this.runs.size > 500) this.runs = new Set([...this.runs].slice(-250)); }
      this.gift({ ...m, name, user: user || name }); return;
    }
    const text = tidy(m.text);
    if (!text || (m.id && this.ids.has(m.id))) return;
    if (m.id) { this.ids.add(m.id); if (this.ids.size > 3000) this.ids = new Set([...this.ids].slice(-1500)); }
    if (user && this.people.get(name) !== user) { this.people.set(name, user); this.same(name, user); }
    if (user.toLowerCase() === this.user) return;      // เจ้าของไลฟ์ไม่นับเป็นคนตอบ
    const key = keyOf({ name, text }), i = this.waiting.findIndex((w) => w.key === key);
    if (i >= 0) this.waiting.splice(i, 1);
    else if (this.shown.take(key, now)) return;
    else this.direct.push(key, now);
    this.emit({ key: user || name, name, text }, "direct");
  }

  /** แถวแชทที่เห็นบนหน้าเว็บ */
  rows(list, page, now = Date.now()) {
    const rows = list.map((r) => ({ name: tidy(r.name), text: tidy(r.text) })).filter((r) => r.name && r.text);
    for (const m of this.log.add(rows, page)) {
      const key = keyOf(m);
      if (this.direct.take(key, now)) continue;
      if (this.count.direct) this.waiting.push({ key, m, now }); else this.release(m, now);
    }
    this.tick(now);
  }

  release(m, now) {
    const user = this.people.get(m.name) ?? "";
    if (user.toLowerCase() === this.user || m.name.toLowerCase() === this.user) return;
    this.shown.push(keyOf(m), now); this.emit({ key: user || m.name, ...m }, "page");
  }

  /** ถ้าทางตรงใช้ได้ รอให้มาก่อน 2.5 วินาที ไม่มาค่อยใช้ที่อ่านจากหน้าเว็บ */
  tick(now = Date.now()) {
    while (this.waiting.length && now - this.waiting[0].now > 2500) this.release(this.waiting.shift().m, now);
  }
}
