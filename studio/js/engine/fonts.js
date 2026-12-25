// ฟอนต์ที่ใช้ในคลิป (OFL ใช้เชิงพาณิชย์ได้) โหลดครั้งเดียวก่อนเริ่มวาด
const DIR = new URL('../../fonts/', import.meta.url), TH = 'U+0E00-0E7F, U+200B-200D, U+25CC';
const LIST = [
  ['Mitr', 500, 'mitr-latin-500-normal'], ['Mitr', 700, 'mitr-latin-700-normal'], ['Mitr', 500, 'mitr-thai-500-normal', TH], ['Mitr', 700, 'mitr-thai-700-normal', TH],
  ['Fredoka', 600, 'fredoka-latin-600-normal'], ['Fredoka', 700, 'fredoka-latin-700-normal'],
];
let job = null;
export const loadFonts = () => job ??= Promise.all(LIST.map(async ([f, w, n, r]) => {
  try { const F = new FontFace(f, `url(${new URL(n + '.woff2', DIR)})`, { weight: '' + w, ...(r ? { unicodeRange: r } : {}) }); await F.load(); document.fonts.add(F); } catch (e) { console.warn('โหลดฟอนต์ไม่ได้', n, e.message); }
}));
