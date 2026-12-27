// คนดูจำลอง: ใช้ซ้อมก่อนไลฟ์จริง (พิมพ์ผิดบ้าง ถูกบ้าง ส่งของขวัญบ้าง)
import { PUZZLES } from "./puzzles.js";
const NAMES = ["น้องมะปราง", "พี่หมี ขายไก่ทอด", "Boss_คนเล็ก", "ป้าแจ๋ว", "NONG BEAM", "ต้นข้าว🌾", "ลุงดำ", "มิ้นท์มิ้นท์", "Aum.Aim", "เฮียตี๋", "กุ๊กไก่ 🐥", "Namfon", "บอยโคราช", "แม่ค้าออนไลน์"];
const TALK = ["ยากจัง", "ขอใบ้หน่อย", "555555", "สวัสดีค่าาา", "ข้อนี้ง่าย", "คิดก่อนนะ", "มาแล้ววว", "อะไรอะ", "ใบ้หน่อยพี่"];
const GIFTS = [["Rose", 1, 5], ["Perfume", 20, 1], ["Paper Crane", 99, 1], ["Hand Heart", 100, 1], ["Rose", 1, 50]];
const any = (list) => list[Math.floor(Math.random() * list.length)];

export class Demo {
  constructor({ game, chat, gift }) { Object.assign(this, { game, chat, gift }); this.n = 0; this.wait = 1; }
  tick(dt) {
    this.wait -= dt; if (this.wait > 0) return;
    this.wait = .5 + Math.random() * 1.6;
    const name = any(NAMES), g = this.game, c = g.current, say = (text) => this.chat({ key: name, name, text });
    if (!c || g.paused) return say(any(TALK));
    if (g.phase === "solved") return Math.random() < .5 ? say(c.puzzle.answer) : say(any(["เก่งมาก", "ว้าววว", "ช้าไปนิด", "👏👏👏"]));
    if (g.phase === "play" && Math.random() < .07) { const [gift, coins, count] = any(GIFTS); return this.gift({ id: `demo${++this.n}`, user: name, name, giftId: gift, gift, coins, count, combo: true, group: `g${this.n}`, end: true }); }
    const sure = .02 + (c.elapsed / 60) * .22 + c.step * .05, r = Math.random();
    if (r < sure) say(c.puzzle.answer + any(["", "", "ครับ", "ค่ะ", "!!"]));
    else if (r < sure + .12) say(c.puzzle.parts.map((p) => p.word).slice(0, -1).join("") + any(["อะไรนะ", "?", ""]));
    else say(r < .75 ? any(PUZZLES).answer : any(TALK));
  }
}
