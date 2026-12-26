// โหมดเล่นของตอนบีฟเวลลิงตัน: ของที่ต้องเก็บในตลาด + ขั้นตอนที่ผู้เล่นลงมือเอง
import { IN_BASKET } from './market.js';
const PI = Math.PI, every = (a, n, d) => Array.from({ length: n }, (_, i) => a + i * d);

export default {
  goal: 'ทำบีฟเวลลิงตันให้เชฟจิ๋วกิน',
  cover: 148.5,
  outfit: { hat: false, apron: false },
  // ---- ตลาด: at = ป้ายลอยเหนือแผง, stand = จุดยืน, put = ลำดับของในตะกร้า (IN_BASKET)
  shop: {
    set: 'market', start: [0, -5.5, 0], basket: IN_BASKET,
    vendors: [{ char: 'butcher', at: [-3.02, 0, .02], ry: PI / 2, seed: 1.3 }, { char: 'veggie', at: [3.02, 0, -.1], ry: -PI / 2, seed: 2.1 }, { char: 'baker', at: [-3.0, 0, -3.3], ry: PI / 2, seed: .6 }],
    walkers: [{ char: 'w1', x: .92, z0: -7.2, z1: 3.9, w: .42 }, { char: 'w2', x: -.50, z0: -6.8, z1: 4.2, w: .42 }],
    items: [
      { id: 'pastry', th: 'แป้งพัฟ', model: 'pastry_roll', at: [1.72, 1.02, -3.3], stand: [.98, -3.3], put: [9], s: 1.15 },
      { id: 'ham', th: 'พาร์มาแฮม', model: 'bacon', at: [-1.72, 1.02, -2.72], stand: [-.98, -2.80], put: [11], s: 1.35 },
      { id: 'egg', th: 'ไข่ไก่', model: 'egg_tray', at: [-1.72, 1.02, -3.36], stand: [-.98, -3.36], put: [10], s: 1.05 },
      { id: 'mustard', th: 'มัสตาร์ด', model: 'mustard_jar', at: [-1.72, 1.02, -3.96], stand: [-.98, -3.90], put: [12], s: 1.7 },
      { id: 'mushroom', th: 'เห็ด', model: 'mushroom', at: [1.62, .96, -.78], stand: [.98, -.78], put: [1, 2, 3], s: 2.7 },
      { id: 'herb', th: 'หอมแดง กระเทียม ไทม์', model: 'thyme', at: [1.66, 1.06, .34], stand: [.98, .34], put: [4, 5, 6, 7, 8], s: 1.9 },
      { id: 'beef', th: 'เนื้อสันใน', model: 'beef_pack', at: [-1.72, 1.04, .10], stand: [-.98, .10], put: [0], s: 1.2 },
    ],
  },
  // ---- ครัว: s ฉาก, a-b ช่วงเวลาในฉาก, do = swipe ลากซ้ายขวา | roll ลากขึ้นลง | spin วนนิ้ว | hold กดค้าง | tap แตะ (hits = จังหวะที่ของกระทบ) | stop แตะให้พอดี
  from: 'enter',
  steps: [
    { s: 'season', a: .15, b: 1.95, do: 'swipe', th: 'โรยเกลือ', tip: 'ลากซ้าย-ขวา' },
    { s: 'season', a: 2.15, b: 3.95, do: 'spin', th: 'บดพริกไทย', tip: 'วนนิ้วเป็นวงกลม' },
    { s: 'season', a: 4.0, b: 5.95, do: 'tap', hits: [4.25, 4.75, 5.25, 5.75], th: 'ตบเนื้อให้เข้าเครื่อง', tip: 'แตะตามจังหวะเพลง' },
    { s: 'sear', a: .45, b: 1.45, do: 'hold', th: 'เทน้ำมัน', tip: 'กดค้าง' },
    { s: 'sear', a: 3.35, b: 6.8, do: 'tap', hits: [3.75, 5.0, 6.25], th: 'พลิกเนื้อให้สวยทุกด้าน', tip: 'แตะเพื่อพลิก' },
    { s: 'mustard', a: .5, b: 4.5, do: 'swipe', th: 'ทามัสตาร์ดให้ทั่ว', tip: 'ลากซ้าย-ขวา' },
    { s: 'duxelles', a: .1, b: 2.95, do: 'tap', hits: every(.18, 11, .25), th: 'หั่นเห็ด', tip: 'แตะรัว ๆ' },
    { s: 'duxelles', a: 3.0, b: 4.9, do: 'tap', hits: every(3.02, 8, .25), th: 'สับให้ละเอียด', tip: 'แตะรัว ๆ อีก!' },
    { s: 'duxelles', a: 5.35, b: 7.9, do: 'spin', th: 'ผัดเห็ดให้แห้ง', tip: 'วนนิ้วเป็นวงกลม' },
    { s: 'duxelles', a: 8.1, b: 10.7, do: 'tap', hits: [8.5, 9.25, 10.0], th: 'กระดกกระทะ!', tip: 'แตะให้เห็ดลอย' },
    { s: 'wrap', a: .5, b: 2.1, do: 'tap', hits: every(.66, 6, .25), th: 'วางพาร์มาแฮม', tip: 'แตะวางทีละแผ่น' },
    { s: 'wrap', a: 2.85, b: 4.7, do: 'swipe', th: 'เกลี่ยเห็ดให้เต็ม', tip: 'ลากซ้าย-ขวา' },
    { s: 'wrap', a: 6.3, b: 8.55, do: 'hold', th: 'ม้วนให้แน่น', tip: 'กดค้าง' },
    { s: 'wrap', a: 9.15, b: 10.65, do: 'spin', th: 'บิดปลายฟิล์ม', tip: 'วนนิ้วเป็นวงกลม' },
    { s: 'pastry', a: .05, b: 3.45, do: 'roll', th: 'รีดแป้งพัฟ', tip: 'ลากขึ้น-ลง' },
    { s: 'pastry', a: 5.3, b: 7.05, do: 'hold', th: 'ห่อแป้ง', tip: 'กดค้าง' },
    { s: 'pastry', a: 8.02, b: 9.0, do: 'tap', hits: [8.26, 8.52], th: 'ตอกไข่', tip: 'แตะ แตะ!' },
    { s: 'pastry', a: 9.52, b: 10.45, do: 'spin', th: 'ตีไข่', tip: 'วนนิ้วเร็ว ๆ' },
    { s: 'pastry', a: 10.65, b: 13.3, do: 'swipe', th: 'ทาไข่ให้เงา', tip: 'ลากซ้าย-ขวา' },
    { s: 'score', a: .15, b: 2.85, do: 'hold', th: 'กรีดลายสวย ๆ', tip: 'กดค้าง' },
    { s: 'score', a: 3.1, b: 4.8, do: 'swipe', th: 'โรยเกลือเกล็ด', tip: 'ลากซ้าย-ขวา' },
    { s: 'bake', a: 3.0, b: 9.0, do: 'stop', best: .88, th: 'อบให้เหลืองทอง', tip: 'แตะตอนเข็มถึงช่องทอง!' },
    { s: 'slice', a: .35, b: 3.4, do: 'swipe', th: 'หั่นโชว์ไส้ใน', tip: 'ลากซ้าย-ขวา' },
    { s: 'slice', a: 6.55, b: 10.0, do: 'tap', hits: [7.2, 8.0, 8.9, 9.75], th: 'จัดจาน', tip: 'แตะวางทีละอย่าง' },
    { s: 'slice', a: 11.0, b: 12.6, do: 'hold', th: 'ราดซอส', tip: 'กดค้าง' },
    { s: 'slice', a: 13.3, b: 14.4, do: 'tap', hits: [14.1], th: 'โรยสมุนไพร', tip: 'แตะ' },
    { s: 'dinner', a: 4.55, b: 5.95, do: 'swipe', th: 'หั่นคำแรก', tip: 'ลากซ้าย-ขวา' },
    { s: 'dinner', a: 6.2, b: 8.4, do: 'hold', th: 'ยกเข้าปาก', tip: 'กดค้าง' },
    { s: 'dinner', a: 14.02, b: 16.9, do: 'tap', hits: [14.46, 15.46, 16.46], th: 'กินให้หมดจาน!', tip: 'แตะ งั่ม ๆ' },
  ],
  // ช่วงเพลงที่วนได้ [เริ่ม, จบ] (วินาทีของคลิป)
  music: { shop: [4, 34], loops: [[40, 56], [56, 94], [98, 112], [117, 131], [133, 153], [153, 167.5]] },
};
