// คุยกับแอป Android (เปิดในเบราว์เซอร์ธรรมดาก็เล่นโหมดลองได้)
const app = globalThis.Android;
const call = (name, ...args) => { try { return app?.[name]?.(...args); } catch (e) { console.warn(name, e); } };

export const inApp = !!app;
export const openLive = (user, way) => call("openLive", user, way);   // เปิด (หรือโหลดใหม่) หน้าไลฟ์ของเจ้าของในช่องที่ซ่อนอยู่
export const closeLive = () => call("closeLive");
export const showTikTok = () => call("showTikTok");           // ให้คนไลฟ์เห็นหน้า TikTok (ล็อกอิน / ยืนยันตัวตน)
export const leave = () => call("leave");
export const info = () => { try { return JSON.parse(call("info") || "{}"); } catch { return {}; } };
export async function copy(text) { if (app?.copy) return call("copy", text); await navigator.clipboard?.writeText(text); }

/** ข้อความจากตัวอ่านในหน้า TikTok */
export function onReader(fn) { globalThis.fromReader = (text) => { let m; try { m = JSON.parse(text); } catch { return; } if (m && typeof m === "object") fn(m); }; }
/** ปุ่มย้อนกลับของเครื่อง: คืนค่า true = เกมจัดการเองแล้ว */
export function onBack(fn) { globalThis.goBack = () => !!fn(); }
