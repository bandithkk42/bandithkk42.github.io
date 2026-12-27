// ของขวัญ TikTok → จำนวนคำใบ้ที่เปิดได้

/** ของขวัญขั้นต่ำเป็นเหรียญ เช่น 20 บาท ÷ 0.45 บาทต่อเหรียญ = 45 เหรียญ */
export const minCoins = ({ minBaht, bahtPerCoin }) => Math.max(1, Math.ceil(minBaht / bahtPerCoin - 1e-6));

/**
 * นับของขวัญจากข้อความของ TikTok
 * - ชิ้นที่ราคาถึงขั้นต่ำ: ชิ้นละ 1 คำใบ้
 * - ชิ้นเล็กที่กดรัว: รวมเหรียญในชุดเดียวกัน ครบขั้นต่ำเมื่อไรก็ได้ 1 คำใบ้
 * ตอนกดรัว TikTok ส่งข้อความซ้ำโดยเพิ่ม count ไปเรื่อย ๆ จึงต้องนับเฉพาะส่วนที่เพิ่ม
 */
export class GiftCounter {
  constructor(min) { this.min = min; this.combos = new Map(); this.ids = new Set(); }

  /** message: { id, user, giftId, coins (ต่อชิ้น), count, combo, group, end } → { pieces, coins, total, hints } */
  add(m, now = Date.now()) {
    if (m.id) {
      if (this.ids.has(m.id)) return { pieces: 0, coins: 0, total: 0, hints: 0 };
      this.ids.add(m.id);
      if (this.ids.size > 2000) this.ids = new Set([...this.ids].slice(-1000));
    }
    const each = Math.max(0, m.coins || 0), count = Math.max(1, m.count || 1);
    const key = `${m.user}|${m.giftId}|${m.group || ""}`;
    let run = m.combo ? this.combos.get(key) : null;
    if (!run || count < run.count || now - run.at > 60_000 || (run.end && !m.end && !m.group)) run = { count: 0, coins: 0, hints: 0 };
    const pieces = count - run.count, coins = pieces * each, total = run.coins + coins;
    const earned = each >= this.min ? run.hints + pieces : Math.floor(total / this.min);
    const hints = earned - run.hints;
    if (m.combo) this.combos.set(key, { count, coins: total, hints: earned, at: now, end: !!m.end });
    for (const [k, r] of this.combos) if (now - r.at > 120_000) this.combos.delete(k);
    return { pieces, coins, total, hints };
  }
}
