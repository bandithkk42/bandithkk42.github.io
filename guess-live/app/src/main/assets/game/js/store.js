// เก็บค่าตั้ง คะแนน และคำถามที่ใช้แล้ว ไว้ในเครื่อง
const KEY = "guess-live";
let data = {};
try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* เริ่มใหม่ */ }

export const get = (name, other) => data[name] ?? other;
export function set(name, value) {
  data[name] = value;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ที่เก็บเต็ม เล่นต่อได้ */ }
}
