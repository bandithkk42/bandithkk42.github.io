// ชิ้นส่วนหน้าจอ: ตัวช่วยสร้าง DOM + ไอคอน
export const $ = (s, r = document) => r.querySelector(s);
/** el('button.btn.red', { onclick }, 'ข้อความ', ลูก...) */
export function el(tag, props = {}, ...kids) {
  const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' ');
  for (const k in props) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false)); return e;
}
const P = {
  play: '<path d="M7 4.6v14.8c0 .9 1 1.4 1.7.9l11-7.4a1.1 1.1 0 0 0 0-1.8l-11-7.4C8 3.200 7 3.700 7 4.600z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4" width="4.400" height="16" rx="1.400" fill="currentColor" stroke="none"/><rect x="13.600" y="4" width="4.400" height="16" rx="1.400" fill="currentColor" stroke="none"/>',
  pad: '<path d="M7.500 7h9a5 5 0 0 1 4.900 4l.9 4.300a2.700 2.700 0 0 1-4.700 2.300L15.800 15.500H8.200l-1.800 2.100A2.700 2.700 0 0 1 1.700 15.300L2.600 11a5 5 0 0 1 4.900-4z"/><path d="M8 9.700v3.600M6.200 11.500h3.600M15.500 10.300v.01M17.700 12.500v.01" stroke-width="2.400"/>',
  walk: '<circle cx="13" cy="4.300" r="2"/><path d="M12.500 8.500l-2.700 5 3.200 2.500.5 5M9.800 13.500l-1.300 3-3 2.800M12.500 8.500l3 2.200 2.800-.7M12.500 8.500L8.700 9.600 7.200 12.500"/>',
  clap: '<path d="M3.500 10.500h17v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM3.500 10.500L3 7.200a1.500 1.500 0 0 1 1.300-1.700L19 3.500l.6 3.700zM8 5l2.500 4.600M13 4.300l2.500 4.600"/>',
  cam: '<path d="M4 7.500h3l1.600-2.400h6.800L17 7.500h3a1.700 1.700 0 0 1 1.700 1.700v8.100A1.700 1.700 0 0 1 20 19H4a1.700 1.700 0 0 1-1.700-1.700V9.200A1.700 1.700 0 0 1 4 7.500z"/><circle cx="12" cy="13" r="3.500"/>',
  sound: '<path d="M4 9.500v5h3.300L12 18.700V5.300L7.300 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500v5h3.300L12 18.700V5.300L7.300 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
  home: '<path d="M3.500 11.500L12 4l8.500 7.500M6 10v9.500h4.500V14h3v5.500H18V10"/>',
  rec: '<circle cx="12" cy="12" r="6.500" fill="currentColor" stroke="none"/>', stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="2" fill="currentColor" stroke="none"/>',
  full: '<path d="M4 9V4.500h4.500M20 9V4.500h-4.500M4 15v4.500h4.500M20 15v4.500h-4.500"/>', check: '<path d="M4.500 12.800l5 5L19.700 7"/>', skip: '<path d="M4.500 5.500l8 6.500-8 6.500zM13 5.500l7 6.500-7 6.500z" fill="currentColor"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', share: '<path d="M12 15V4M8 7.500L12 3.500l4 4M6 11.500v7a1.500 1.500 0 0 0 1.500 1.500h9a1.500 1.500 0 0 0 1.500-1.500v-7"/>', down: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>', smile: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.200a4 4 0 0 0 7 0M9 9.800v.01M15 9.800v.01" stroke-width="2.200"/>', map: '<path d="M3.500 6.500l5.500-2 6 2 5.500-2v13l-5.500 2-6-2-5.500 2zM9 4.500v13M15 6.500v13"/>', prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>', star: '<path d="M12 3l2.700 5.700 6.200.8-4.600 4.300 1.200 6.200L12 17l-5.500 3 1.200-6.200L3.100 9.500l6.200-.8z" fill="currentColor" stroke-width="1.200"/>',
  note: '<path d="M5 4.500h14v10.500l-4.500 4.500H5zM14.500 19.500V15H19M8.500 8.500h7M8.500 12h4"/>', turn: '<path d="M20 12a8 8 0 1 1-2.500-5.800M18 2.800v3.900h-3.900"/>', tag: '<path d="M4 4.500h7.500l8.500 8.500-7 7L4.500 11.500zM8.300 8.300v.01" />', copy: '<path d="M9 8.500h10.500V20H9zM15 8.500V4H4.500v11.500H9"/>',
  hand: '<path d="M9 11.500V4.800a1.600 1.600 0 0 1 3.200 0v5.500l5 1.100a2.400 2.400 0 0 1 1.900 2.700l-.6 4a3.700 3.700 0 0 1-3.700 3.100h-2.300a4 4 0 0 1-3.100-1.500L5.300 15a1.600 1.600 0 0 1 2.300-2.200z" fill="#fff" stroke="#3a2418" stroke-width="1.500"/>',
};
export const icon = (n, s = 24) => { const e = el('span.ic'); e.innerHTML = `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`; return e; };
/** จำค่าไว้ในเครื่อง (บางที่ห้ามใช้ localStorage ก็แค่ไม่จำ) */
export const store = { get: (k, d = {}) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
export const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
/** แถบเลือกมุมกล้อง: จอใหญ่เห็นทุกปุ่ม จอมือถือพับเหลือปุ่มเดียว */
export function camBar(list, cur, set) {
  const box = el('div.cams'); const draw = () => box.replaceChildren(el('button.cams-h', { onclick: () => box.classList.toggle('open') }, icon('cam', 18), el('span.a', {}, 'มุมกล้อง'), el('span.b', {}, list.find(v => v.id === cur)?.th)), ...list.map(v => el('button.cam' + (v.id === cur ? '.on' : ''), { onclick: () => pick(v.id) }, v.th)));
  const pick = id => { cur = id; box.classList.remove('open'); draw(); set(id); }; box.next = d => pick(list[(list.findIndex(v => v.id === cur) + d + list.length) % list.length].id); draw(); return box;
}
/** ปุ่มไอคอนพร้อมป้ายอ่าน */
export const ibtn = (n, label, onclick, cls = '') => el('button.ib' + (cls ? '.' + cls : ''), { onclick, title: label, 'aria-label': label }, icon(n));
