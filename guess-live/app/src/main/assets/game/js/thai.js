// ภาษาไทย: แบ่งช่องตัวอักษร และตัดสินคำตอบที่คนพิมพ์มาในแชท

// สระบน-ล่าง วรรณยุกต์ การันต์ สระอำ ไม้ยมก: อยู่ช่องเดียวกับตัวหน้า
const ATTACHED = "\u0E31\u0E33-\u0E3A\u0E46-\u0E4E";
const TILE = new RegExp(`[^${ATTACHED}\\s][${ATTACHED}]*`, "gu");

/** "ผีเสื้อ" → ["ผี", "เ", "สื้", "อ"] */
export const tiles = (word) => word.match(TILE) ?? [];

// ตัวที่ออกเสียงเหมือนกัน นับเป็นตัวเดียวกัน (พิมพ์ผิดตัวก็ยังนับว่าถูก)
const SAME = { ศ: "ส", ษ: "ส", ณ: "น", ญ: "ย", ฎ: "ด", ฏ: "ต", ฐ: "ถ", ฑ: "ท", ฒ: "ท", ธ: "ท", ภ: "พ", ฬ: "ล", ฆ: "ค", ฅ: "ค", ฃ: "ข", ฌ: "ช", ใ: "ไ" };
const NUMBER = { 0: "ศูนย์", 1: "หนึ่ง", 2: "สอง", 3: "สาม", 4: "สี่", 5: "ห้า", 6: "หก", 7: "เจ็ด", 8: "แปด", 9: "เก้า", 10: "สิบ" };

/** ข้อความแบบเรียบ: ไม่มีวรรณยุกต์ ช่องว่าง อีโมจิ ตัวซ้ำ  `silent` = ตัดตัวการันต์ทิ้งด้วย */
function plain(text, silent) {
  let s = text.normalize("NFC").toLowerCase()
    .replace(/\u0E4D([\u0E48-\u0E4B]?)\u0E32/g, "$1\u0E33").replace(/\u0E4D/g, "")   // ํ + า = ำ
    .replace(/เเ/g, "แ")                                                             // เ สองตัว = แ
    .replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0E50))
    .replace(/5{3,}\+*/g, " ")                                                       // 555 = หัวเราะ
    .replace(/(?<!\d)(?:10|\d)(?!\d)/g, (d) => NUMBER[d]);
  if (silent) s = s.replace(/[ก-ฮ][\u0E34\u0E38]?\u0E4C/g, "");
  return s.replace(/[\u0E46-\u0E4E\u0E3A]/g, "")                                     // วรรณยุกต์ ไม้ไต่คู้ การันต์ ๆ
    .replace(/[^\u0E01-\u0E45a-z0-9]/g, "")
    .replace(/[ศษณญฎฏฐฑฒธภฬฆฅฃฌใ]/g, (c) => SAME[c])
    .replace(/ไทย/g, "ไท").replace(/กระ/g, "กะ")                                     // ผัดไท/ผัดไทย กระทะ/กะทะ
    .replace(/(.)\1+/gu, "$1");                                                      // ผีเสื้ออออ
}

/** รูปเรียบทั้งสองแบบของข้อความ (มีและไม่มีตัวการันต์) */
export const keys = (text) => [...new Set([plain(text, true), plain(text, false)])].filter(Boolean);

const clean = (list) => [...new Set(list.split(" ").map((w) => plain(w, true)))].filter(Boolean);
const BEFORE = clean("ตอบ ขอตอบ คำตอบ คำตอบคือ คือ ว่า เฉลย น่าจะ คิดว่า รู้แล้ว อ๋อ อ้อ เอ่อ อืม ก็ ใช่ ข้อนี้ อันนี้ มัน ผม หนู พี่ แอด เรา ต้อง แน่ๆ");
const AFTER = clean("ครับ คับ ค้าบ คร้าบ ครัช ครัฟ งับ ฮะ ฮับ ฮ้าบ ค่ะ คะ ค่า ขา จ้า จ้ะ จ๊ะ จ๋า จร้า จ่ะ นะ น้า นาจา เลย แน่นอน แน่ แน่ๆ ชัวร์ หรอ เหรอ หรือ เปล่า ป่าว รึ ป่ะ ปะ ไหม มั้ย มัย ใช่ ใช่ไหม ถูก ถูกไหม มั้ง อ่ะ อะ แหละ สิ ซิ นี่ เนี่ย นี้ มาก มากๆ พี่ แอด เย้ เย่ ง่าย ง่ายๆ ง่ะ หนิ นิ เอง ป้ะ โอเค แล้ว ผม โว้ย เว้ย วะ ว่ะ ฮ่า ฮ่าๆ");

/** จำนวนตัวที่ต้องแก้ให้เป็นคำเดียวกัน (หยุดนับเมื่อเกิน max) */
export function distance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    if (Math.min(...next) > max) return max + 1;
    row = next;
  }
  return row[b.length];
}

/** ตัดคำสุภาพและคำนำหน้าออกทีละคำ: "ตอบผีเสื้อครับ" → "ผีเสื้อ" */
function* stripped(key) {
  const seen = new Set([key]), queue = [[key, 0]];
  while (queue.length) {
    const [k, depth] = queue.shift();
    yield k;
    if (depth === 4) continue;
    for (const next of [...BEFORE.filter((w) => k.startsWith(w)).map((w) => k.slice(w.length)), ...AFTER.filter((w) => k.endsWith(w)).map((w) => k.slice(0, -w.length))])
      if (next && !seen.has(next)) { seen.add(next); queue.push([next, depth + 1]); }
  }
}

const slack = (n) => (n >= 14 ? 2 : n >= 9 ? 1 : 0);        // คำยาวยอมให้พิมพ์ผิดได้ 1-2 ตัว

/** สร้างผู้ตัดสินของข้อหนึ่ง: judge(ข้อความในแชท) → "right" | "close" | "wrong" */
export function judgeOf(puzzle) {
  const answers = [...new Set([puzzle.answer, ...puzzle.also].flatMap(keys))];
  const words = puzzle.parts.map((p) => plain(p.word, true));
  const near = (k) => answers.some((a) => a.length >= 4 && distance(k, a, 2) <= (a.length >= 7 ? 2 : 1));
  return (text) => {
    const pieces = text.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).slice(0, 12);
    let close = false;
    for (let i = 0; i < pieces.length; i++)
      for (let j = pieces.length; j > i; j--)
        for (const key of keys(pieces.slice(i, j).join("")))
          for (const k of key.length > 60 ? [] : stripped(key)) {
            if (answers.some((a) => a === k || (slack(a.length) && distance(k, a, slack(a.length)) <= slack(a.length)))) return "right";
            close ||= near(k);
          }
    if (!close && words.length > 1) { const all = plain(text, true); close = words.every((w) => all.includes(w)); }
    return close ? "close" : "wrong";
  };
}
