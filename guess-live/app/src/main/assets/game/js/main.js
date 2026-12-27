// ต่อทุกส่วนเข้าด้วยกัน: หน้าตั้งค่า เกม แชท ปุ่มของคนไลฟ์
import { PUZZLES } from "./puzzles.js";
import { Game, DEFAULTS } from "./game.js";
import { minCoins } from "./gifts.js";
import { Live, SAY } from "./live.js";
import { Demo } from "./demo.js";
import * as native from "./native.js";
import * as store from "./store.js";
import * as sound from "./sound.js";
import * as view from "./view.js";
const { $ } = view;

const preset = await fetch("local.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));   // ค่าเริ่มต้นเฉพาะเครื่องเจ้าของ (ไม่อยู่ใน GitHub)
let settings = { ...DEFAULTS, ...preset, ...store.get("settings", {}) };
let game = null, live = null, demo = null, slowPhone = false;
const history = [];
const log = (text) => { history.push(`${new Date().toLocaleTimeString("th-TH", { hour12: false })} ${text}`); if (history.length > 400) history.shift(); };
addEventListener("error", (e) => log(`ผิดพลาด ${e.message} ${e.filename?.split("/").pop()}:${e.lineno}`));
addEventListener("unhandledrejection", (e) => log(`ผิดพลาด ${e.reason}`));

// ------------------------------------------------ หน้าตั้งค่า
const form = $("setup");
function showSettings() {
  for (const n of ["user", "minBaht", "bahtPerCoin"]) form.elements[n].value = settings[n];
  for (const p of form.querySelectorAll(".pick")) for (const b of p.children) b.classList.toggle("on", b.value === String(settings[p.dataset.name]));
  for (const s of form.querySelectorAll(".switch")) s.classList.toggle("on", !!settings[s.dataset.name]);
  $("coins").textContent = `ของขวัญ ${minCoins(settings)} เหรียญขึ้นไป เปิดคำใบ้ได้ 1 ครั้ง`;
  const saved = store.get("progress"); $("saved").hidden = !saved?.scores?.length;
  if (saved?.scores?.length) $("saved").firstElementChild.textContent = `เล่นต่อจากเดิม: ${saved.round} ข้อ ${saved.scores.length} คน`;
}
const lite = () => document.body.classList.toggle("lite", settings.saver || slowPhone);
function keep(change) { settings = { ...settings, ...change }; store.set("settings", settings); lite(); }
form.addEventListener("input", () => {
  const number = (v, other) => { const n = parseFloat(String(v).replace(",", ".")); return n > 0 && n < 100000 ? n : other; }, f = form.elements;
  keep({ user: f.user.value.trim().replace(/^.*@/, "").replace(/[/?].*$/, ""), minBaht: number(f.minBaht.value, DEFAULTS.minBaht), bahtPerCoin: number(f.bahtPerCoin.value, DEFAULTS.bahtPerCoin) });
  $("coins").textContent = `ของขวัญ ${minCoins(settings)} เหรียญขึ้นไป เปิดคำใบ้ได้ 1 ครั้ง`;
});
form.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.parentElement.classList.contains("pick")) { const v = b.value; keep({ [b.parentElement.dataset.name]: /^\d+$/.test(v) ? +v : v }); showSettings(); }
  if (b.classList.contains("switch")) { keep({ [b.dataset.name]: !settings[b.dataset.name] }); showSettings(); }
  if (b.dataset.do === "forget") { store.set("progress", null); showSettings(); }
  if (b.dataset.do === "demo") begin(true);
});
form.addEventListener("submit", (e) => { e.preventDefault(); if (!settings.user) { form.elements.user.focus(); view.toast("ใส่ชื่อ TikTok ของคุณก่อน"); return; } begin(false); });

// ------------------------------------------------ เริ่มเกม
function begin(practice, again = false) {
  document.activeElement?.blur(); sound.enable(settings.sound); if (!again) { live?.stop(); live = null; } demo = null;
  game = new Game({ puzzles: PUZZLES, settings, emit, used: practice ? [] : store.get("used", []), saved: practice ? null : store.get("progress") });
  game.practice = practice; lite();
  view.pause(false); view.lobby(minCoins(settings), settings.minBaht); view.leaders(game.top);
  if (practice) { demo = new Demo({ game, chat, gift }); view.lobbyStatus("โหมดซ้อม: คนดูเป็นตัวจำลอง ไม่ใช่แชทจริง", true, 0, () => game.start()); status("off"); return; }
  if (live) { status(live.state); return; }
  live = new Live({ user: settings.user, way: store.get("way", "desktop"), open: native.openLive, chat, gift, log, state: status, same: (name, user) => game.merge(name, user) });
  live.start();
  if (!native.inApp) view.toast("เปิดในเบราว์เซอร์: อ่านแชทไม่ได้ ใช้โหมดลองเล่น", 5000);
}

function status(state) {
  if (live && !demo && (state === "ready" || state === "chat")) store.set("way", live.way);         // แบบที่ใช้ได้ จำไว้ใช้ครั้งหน้า
  const [short, kind, long] = demo ? ["ซ้อม", "wait", ""] : SAY[state], s = $("status");
  s.className = kind; s.lastElementChild.textContent = short;
  if (game?.phase === "ready" && !demo) view.lobbyStatus(long, kind === "good" || state === "quiet", game.round, () => game.start());
  if (game && game.phase !== "ready" && kind === "bad" && !demo) view.toast(long, 5000);
}

// ------------------------------------------------ เหตุการณ์จากเกม → หน้าจอ
const offer = () => { const c = game.current; if (c) view.offer({ coins: minCoins(settings), baht: settings.minBaht, steps: c.steps.length, used: c.step, bank: game.bank }); };
function save() { if (game.practice) return; store.set("progress", game.snapshot); store.set("used", [...game.used]); }
const ON = {
  question: (q) => { view.question(q); offer(); view.leaders(game.top); save(); log(`ข้อ ${q.round} ${q.puzzle.answer}`); },
  phase: ({ phase }) => { if (phase === "grace") view.grace(); },
  time: view.time,
  hint: (h) => { view.hint(h); offer(); },
  bank: offer,
  guess: ({ name, text, close }) => { view.lantern({ name, text, kind: close ? "near" : "" }); if (close) { view.toast(`${name} ใกล้แล้ว!`); sound.play("near"); } },
  solved: (s) => { view.lantern({ name: s.name, text: s.text || s.puzzle.answer, kind: "win" }); view.solved(s); view.leaders(s.top); save(); log(`ถูก ${s.name}`); },
  also: view.also,
  timeout: (t) => { view.timeout(t); save(); },
  board: view.ranking,
  final: (f) => { view.pause(false); view.final(f, () => { store.set("progress", null); view.toast("เริ่มนับคะแนนใหม่"); begin(game.practice, true); }); },
  pause: ({ paused }) => { const b = document.querySelector('[data-do="pause"]'); b.textContent = paused ? "เล่นต่อ" : "พัก"; b.classList.toggle("on", paused); view.pause(paused); },
};
function emit(type, data) { ON[type]?.(data); }

function chat(m) {
  if (!game) return;
  if (game.paused || !game.current) view.lantern(m); else game.chat(m);
}
function gift(m) {
  if (!game) return;
  const before = game.bank, got = game.gift(m); if (!got.pieces) return;
  log(`ของขวัญ ${m.gift} ${m.coins}×${m.count} → ใบ้ ${got.hints}`);
  if (got.hints) view.gift({ name: m.name, gift: m.gift, count: m.count, hints: got.hints, kept: game.bank - before >= got.hints });
  else if (m.end || !m.combo) view.toast(`ขอบคุณ ${m.name} ส่ง ${m.gift || "ของขวัญ"}${m.count > 1 ? ` ×${m.count}` : ""}`);
}

// ------------------------------------------------ ปุ่มของคนไลฟ์
const menu = $("menu");
function openMenu(open = true) {
  menu.hidden = !open;
  if (open) { $("report").textContent = live && !demo ? live.report : "โหมดซ้อม: คนดูเป็นตัวจำลอง"; menu.querySelector('[data-do="sound"]').textContent = settings.sound ? "ปิดเสียง" : "เปิดเสียง"; }
}
const DO = {
  status: () => openMenu(), menu: () => openMenu(), close: () => openMenu(false),
  hint: () => { if (game.playing && !game.hint(null)) view.toast("ข้อนี้เปิดใบ้ครบแล้ว"); },
  skip: () => game.skip(),
  pause: () => game.pause(),
  tiktok: () => { openMenu(false); native.showTikTok(); },
  reload: () => { openMenu(false); if (live && !demo) live.start(); },
  sound: () => { keep({ sound: !settings.sound }); sound.enable(settings.sound); openMenu(); },
  copy: async () => { await native.copy(`${JSON.stringify(native.info())}\n${live?.report ?? ""}\n${history.join("\n")}`); view.toast("คัดลอกบันทึกแล้ว"); },
  settings: () => { openMenu(false); live?.stop(); live = null; native.closeLive(); game = demo = null; view.toast("", 1); document.body.classList.add("setup"); showSettings(); },
  finish: () => { openMenu(false); game.finish(); save(); },
};
for (const box of [$("host"), menu]) box.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b) DO[b.dataset.do]?.(); else if (e.target === menu) openMenu(false); });
$("award").addEventListener("submit", (e) => {
  e.preventDefault(); const input = e.target.querySelector("input"), name = input.value.trim().replace(/^@/, ""); if (!name) return;
  if (!game.playing) { view.toast("ให้คะแนนได้ตอนกำลังเล่นข้อ"); return; }
  input.value = ""; input.blur(); openMenu(false); const known = game.top.find((p) => p.name.toLowerCase() === name.toLowerCase() || p.key.toLowerCase() === name.toLowerCase());
  game.solve(known ? { key: known.key, name: known.name } : { key: name, name });
});
native.onBack(() => { if (!menu.hidden) { openMenu(false); return true; } if (game) { openMenu(); return true; } return false; });

// ------------------------------------------------ เวลาเดิน
let last = performance.now(), away = false, beat = 0;
setInterval(() => {
  const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
  if (game && !away) { game.tick(dt); demo?.tick(dt); }
  if (now - beat > 1000) { beat = now; live?.tick(); }
}, 100);
document.addEventListener("visibilitychange", () => { away = document.hidden; last = performance.now(); if (away) return; live?.wake(); if (settings.sound) sound.enable(true); });

// เครื่องช้า: เปิดโหมดประหยัดให้เอง
function watchSpeed() {
  let frames = 0, from = 0, slow = 0;
  requestAnimationFrame(function count(now) {
    if (!from) from = now; frames++;
    if (now - from >= 4000) { const fps = frames * 1000 / (now - from); frames = 0; from = now; if (!document.hidden && fps < 34) { if (++slow === 2) { slowPhone = true; lite(); log(`ภาพช้า ${fps.toFixed(0)} เฟรม/วินาที เปิดโหมดประหยัด`); return; } } else slow = 0; }
    requestAnimationFrame(count);
  });
}

native.onReader((m) => { if (!demo) live?.message(m); });
await view.init(); showSettings(); keep({}); watchSpeed();
const ask = new URLSearchParams(location.search);
if (ask.has("resume") && settings.user) begin(false);                          // หน้าเกมถูกปิดกลางคัน แอปเปิดให้ใหม่
if (ask.has("demo")) { begin(true); if (ask.get("demo") !== "lobby") game.start(); }
globalThis.quiz = { get game() { return game; }, get live() { return live; }, view, chat, gift, history };
document.documentElement.classList.add("ready");
