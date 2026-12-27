// วาดทุกอย่างบนหน้าจอ (ไม่ตัดสินอะไรเอง รับคำสั่งจาก main.js)
import { tiles } from "./thai.js";
import * as sound from "./sound.js";

export const $ = (id) => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag), { vars, ...rest } = props;
  Object.assign(n, rest); for (const k in vars) n.style.setProperty(k, vars[k]); n.append(...kids.filter((k) => k != null)); return n;
}
const img = (name) => el("img", { src: `art/i-${name}.webp`, alt: "" });
const pic = (code) => el("img", { src: `pics/${code}.webp`, alt: "" });
const place = ["first", "second", "third"];
const later = (list, fn, ms) => list.push(setTimeout(fn, ms));

let places, timers = [], bulbs = [], answer = [];

export async function init() {
  places = await (await fetch("art/places.json")).json();
  $("bulbs").append(...(bulbs = places.bulbs.map(([x, y]) => el("i", { style: `left:${x * 100}%;top:${y * 100}%` }))));
  $("lights").append(...places.lights.map(([x, y, c], i) => el("i", { style: `left:${x * 100}%;top:${y * 100}%;animation-delay:${-(i * .83) % 5.2}s`, vars: { "--c": c } })));
  ["red", "blue", "yellow", "green", "red", "blue", "yellow", "green"].forEach((c, i) => $("wheel").append(el("div", { vars: { "--i": i } }, el("img", { src: `art/cabin-${c}.webp`, alt: "" }))));
  await document.fonts?.ready;
}
/** โหลดภาพของข้อถัดไปไว้ก่อน จะได้ไม่กะพริบ */
export const preload = (codes) => Promise.all(codes.map((c) => { const i = new Image(); i.src = `pics/${c}.webp`; return i.decode().catch(() => {}); }));

const clear = () => { timers.forEach(clearTimeout); timers = []; };
const swing = () => { const b = $("board"); b.classList.remove("drop"); void b.offsetWidth; b.classList.add("drop"); };
function strip(kind, ...content) { const s = $("strip"); s.className = kind; s.replaceChildren(el("div", {}, ...content)); }
function sign(cat, round = "") { $("cat").textContent = cat; $("round").textContent = round; }

// ------------------------------------------------ ภาพใบ้คำ
/** ขนาดภาพที่พอดีกับป้าย: กว้าง 78.8 สูง 40.5 หน่วย (1 หน่วย = 1% ของความกว้างจอ) */
function fit(parts) {
  const wide = parts.map((p) => 1 + (p.pics.length - 1) * .6), rows = parts.length > 4 ? [parts.slice(0, 3), parts.slice(3)] : [parts], plus = parts.length > 3 ? 4.6 : 6.6;
  const size = Math.min(...rows.map((r, i) => (78 - (r.length - 1) * plus) / r.reduce((s, _, j) => s + wide[i * 3 + j], 0)), rows.length > 1 ? 15.6 : 31.5);
  const label = Math.min(6.4, rows.length > 1 ? 3.6 : 9, ...parts.map((p, i) => (size * wide[i] + plus - .8) / (tiles(p.word).length * .66)));
  return { size, plus, label: Math.max(2.9, label), split: rows.length > 1 ? 3 : 0 };
}
function pictures(puzzle) {
  const { size, plus, label, split } = fit(puzzle.parts), inner = $("inner"), kids = [];
  puzzle.parts.forEach((p, i) => {
    if (split && i === split) kids.push(el("div", { className: "break" }));
    else if (i) kids.push(el("span", { className: "plus", textContent: "+", style: `font-size:calc(${plus * 1.15}*var(--u));animation-delay:${.25 + i * .22}s` }));
    kids.push(el("div", { className: "part", style: `animation-delay:${.15 + i * .22}s` }, el("div", {}, ...p.pics.map(pic)), el("span", { textContent: p.word })));
  });
  inner.style.setProperty("--p", `calc(${size}*var(--u))`); inner.style.setProperty("--l", `calc(${label}*var(--u))`);
  inner.className = ""; inner.replaceChildren(...kids);
  puzzle.parts.forEach((_, i) => later(timers, () => sound.play("pop", i), 150 + i * 220));
}

// ------------------------------------------------ ช่องตัวอักษร
function letters(puzzle, word) {
  const n = word.length; let cut = 0, size = Math.min(12, (96 - .9 * (n - 1)) / n);
  if (n > 10) {                                       // ยาวเกินแถวเดียว: ตัดบรรทัดตรงรอยต่อของคำที่ใกล้กลางที่สุด
    let at = 0; const joints = puzzle.parts.map((p) => (at += tiles(p.word).length)).slice(0, -1);
    cut = joints.sort((a, b) => Math.max(a, n - a) - Math.max(b, n - b))[0]; if (Math.max(cut, n - cut) > 10) cut = Math.ceil(n / 2);
    const row = Math.max(cut, n - cut); size = Math.min(10.4, (96 - .9 * (row - 1)) / row);
  }
  const box = $("tiles"), kids = word.flatMap((ch, i) => [cut && i === cut ? el("div", { className: "break" }) : null, el("div", { className: "tile", vars: { "--n": i } }, el("i"), el("b", { textContent: ch }))]).filter(Boolean);
  box.className = ""; box.style.setProperty("--s", `calc(${size}*var(--u))`); box.replaceChildren(...kids); answer = [...box.querySelectorAll(".tile")];
}
const open = (list) => list.forEach((i, k) => later(timers, () => answer[i]?.classList.add("open"), k * 70));

// ------------------------------------------------ แต่ละช่วงของเกม
export function lobby(coins, baht) {
  clear(); document.body.classList.remove("setup"); $("board").classList.remove("hurry"); $("clock").className = "off"; $("bulbs").className = "party"; bulbs.forEach((b) => b.classList.add("on"));
  sign("เดี๋ยวเริ่มแล้ว!"); $("tiles").replaceChildren(); $("tiles").className = ""; $("offer").replaceChildren(); $("top").replaceChildren(); $("inner").className = "";
  const plus = () => "+";
  $("inner").replaceChildren(el("div", { className: "steps" },
    el("p", {}, el("span", { className: "pics" }, pic("1f47b"), plus(), pic("1f455")), el("span", {}, "ดูภาพ แล้วต่อเป็นคำ", el("br"), el("em", { textContent: "ผี + เสื้อ = ผีเสื้อ" }))),
    el("p", {}, el("span", { className: "pics" }, img("chat")), el("span", {}, "พิมพ์คำตอบในแชท", el("br"), el("em", { textContent: "คนแรกที่ถูกได้ 1 คะแนน" }))),
    el("p", {}, el("span", { className: "pics" }, img("gift"), "→", img("clue")), el("span", {}, `ของขวัญ ${coins} เหรียญขึ้นไป`, el("br"), el("em", { textContent: `(≈${baht} บาท) เปิดคำใบ้ 1 ครั้ง` })))));
  swing();
}
export function lobbyStatus(text, ready, round, onStart) {
  strip("", text);
  $("tiles").replaceChildren(el("button", { id: "lobby", className: `big${ready ? "" : " soft"}`, textContent: round ? `เล่นต่อข้อ ${round + 1}` : "เริ่มข้อแรก", onclick: onStart }));
}

export function question({ round, puzzle, word }) {
  clear(); $("bulbs").className = ""; bulbs.forEach((b) => b.classList.add("on")); $("board").classList.remove("hurry");
  sign(puzzle.cat, `ข้อ ${round}`); swing(); pictures(puzzle); letters(puzzle, word); strip("", "พิมพ์คำตอบในแชทได้เลย!"); sound.play("start");
}

let lit = 0, second = 0;
export function time({ left, total }) {
  const c = $("clock"); if (!total) { c.className = "off"; return; }
  const s = Math.ceil(left), on = Math.ceil(bulbs.length * left / total);
  if (on !== lit) { lit = on; bulbs.forEach((b, i) => b.classList.toggle("on", i >= bulbs.length - on)); }
  if (s === second && c.className === "") return;
  c.className = ""; c.firstChild.textContent = s; $("board").classList.toggle("hurry", s <= 10);
  if (s < second && s <= 5 && s > 0) sound.play("tick"); second = s;
}
export const grace = () => { strip("", "หมดเวลา! รอคำตอบที่กำลังส่งเข้ามา…"); $("clock").firstChild.textContent = "0"; };

export function hint({ kind, at, clue }) {
  if (kind === "clue") { strip("clue", img("clue"), clue); sound.play("clue"); } else { open(at); sound.play("flip", at.length); }
}
export function offer({ coins, baht, steps, used, bank }) {
  const dots = el("span"); for (let i = 0; i < steps; i++) dots.append(el("i", { className: i < used ? "used" : "" }));
  const say = used < steps ? el("span", {}, "ของขวัญ ", el("b", { textContent: `${coins} เหรียญขึ้นไป` }), ` (≈${baht}฿) เปิดใบ้`) : el("span", {}, "ใบ้ครบแล้ว ", el("b", { textContent: "ของขวัญต่อไปเก็บไว้ข้อหน้า" }));
  $("offer").replaceChildren(img("gift"), say, dots, ...(bank ? [el("b", { textContent: `+${bank}` })] : []));
}

const told = () => { $("inner").className = "told"; answer.forEach((_, i) => later(timers, () => answer[i].classList.add("open"), 250 + i * 45)); $("clock").className = "off"; $("board").classList.remove("hurry"); };
export function solved({ name, points, seconds }) {
  clear(); told(); $("tiles").className = "right"; bulbs.forEach((b) => b.classList.add("on")); $("bulbs").className = "party";
  strip("won", el("b", {}, name), el("small", { textContent: `ตอบถูกคนแรกใน ${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)} วินาที · รวม ${points} คะแนน` }));
  sound.play("right"); setTimeout(() => confetti(), 350);
}
export function also({ names }) { const s = $("strip").querySelector("small"); if (s) s.textContent = `ถูกตามมา: ${names.slice(-4).join(", ")}${names.length > 4 ? ` และอีก ${names.length - 4} คน` : ""}`; }
export function timeout({ why }) {
  clear(); told(); $("bulbs").className = ""; bulbs.forEach((b) => b.classList.remove("on")); lit = 0;
  strip("lost", el("b", { textContent: why === "skip" ? "ข้ามข้อนี้ เฉลยเลย!" : "หมดเวลา ข้อนี้ไม่มีคนตอบถูก" }), el("small", { textContent: "ข้อหน้าเอาใหม่ เตรียมพิมพ์ให้ไว!" })); sound.play("timeout");
}

const row = (p, i) => el("p", { vars: { "--n": i } }, el("i", {}, i < 3 ? img(place[i]) : String(i + 1)), el("span", { textContent: p.name }), el("b", { textContent: `${p.points} คะแนน` }));
export function ranking({ top }) {
  clear(); sign("อันดับตอนนี้"); swing(); $("inner").className = ""; $("inner").replaceChildren(el("div", { className: "list" }, ...top.slice(0, 5).map(row))); $("tiles").replaceChildren(); $("clock").className = "off"; $("bulbs").className = "party"; bulbs.forEach((b) => b.classList.add("on"));
  strip("", "พักหายใจแป๊บเดียว เดี๋ยวไปข้อต่อไป!"); sound.play("clue");
}
export function final({ top, round }, onAgain) {
  clear(); sign("จบเกม!", `เล่นไป ${round} ข้อ`); swing(); $("clock").className = "off"; $("bulbs").className = "party"; bulbs.forEach((b) => b.classList.add("on")); $("inner").className = "";
  const step = (p, i, h) => el("div", { vars: { "--n": 2 - i } }, p && img(place[i]), el("span", { textContent: p?.name ?? "" }), el("b", { textContent: p ? `${p.points}` : "", style: `height:calc(${h}*var(--u))` }));
  $("inner").replaceChildren(top.length ? el("div", { className: "podium" }, step(top[1], 1, 7), step(top[0], 0, 11), step(top[2], 2, 5)) : el("p", { className: "none", textContent: "ยังไม่มีคนได้คะแนน" }));
  strip("", top.length ? `ขอบคุณทุกคนที่มาเล่น! ยินดีด้วย ${top[0].name}` : "ขอบคุณทุกคนที่มาเล่น!"); $("offer").replaceChildren(); $("top").replaceChildren();
  $("tiles").className = ""; $("tiles").replaceChildren(el("button", { id: "lobby", className: "big soft", textContent: "เล่นรอบใหม่", onclick: onAgain }));
  if (top.length) { sound.play("final"); setTimeout(() => confetti(160), 1400); }
}
export function leaders(list) { $("top").replaceChildren(...list.slice(0, 3).map((p, i) => el("div", {}, img(place[i]), el("span", { textContent: p.name }), el("b", { textContent: p.points })))); }

// ------------------------------------------------ โคมลอย ข้อความลอย ของขวัญ
const lanes = [[1, 0], [26, 0], [51, 0], [74, 0]]; let flying = 0;
export function lantern({ name, text, kind = "" }) {
  const lite = document.body.classList.contains("lite");
  if (kind !== "win" && flying >= (lite ? 4 : 8)) return;
  lanes.sort((a, b) => a[1] - b[1]); const lane = lanes[Math.floor(Math.random() * 2)]; lane[1] = performance.now();
  const n = el("div", { className: `lantern ${kind}`, vars: { "--x": `${lane[0] + Math.random() * 2 - 1}vw`, "--t": `${10.5 + Math.random() * 3}s` } }, el("div", {}, el("small", { textContent: name }), el("b", { textContent: text.slice(0, 60), style: text.length > 22 ? "font-size:calc(3.1*var(--u))" : "" })));
  flying++; n.onanimationend = (e) => { if (e.target === n) { n.remove(); flying--; } };
  $(kind === "win" ? "front" : "lanterns").append(n);
}
export const pause = (on) => { $("paused").hidden = !on; };
let toastTimer;
export function toast(text, ms = 2400) { const t = $("toast"); t.textContent = text; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), ms); }

let giftTimer; const giftQueue = [];
export function gift(g) { giftQueue.push(g); if (giftQueue.length > 4) giftQueue.splice(1, giftQueue.length - 4); if (!giftTimer) nextGift(); }
function nextGift() {
  const g = giftQueue.shift(), box = $("giftbox");
  if (!g) { giftTimer = null; return; }
  box.replaceChildren(img("gift"), el("div", {}, el("b", { textContent: g.name }), el("span", { textContent: `ส่ง ${g.gift || "ของขวัญ"}${g.count > 1 ? ` ×${g.count}` : ""} ${g.kept ? "เก็บไว้เปิดใบ้ข้อหน้า" : g.hints > 1 ? `เปิดใบ้ ${g.hints} ครั้ง!` : "เปิดคำใบ้ให้แล้ว!"}` })));
  box.classList.add("show"); sound.play("gift");
  giftTimer = setTimeout(() => { box.classList.remove("show"); giftTimer = setTimeout(nextGift, 500); }, giftQueue.length ? 1900 : 3200);
}

// ------------------------------------------------ กระดาษสี
let burst = 0;
export function confetti(count = 110) {
  if (document.body.classList.contains("lite")) count = Math.round(count * .4);
  const c = $("confetti"), k = Math.min(1.5, devicePixelRatio || 1), w = (c.width = innerWidth * k), h = (c.height = innerHeight * k), g = c.getContext("2d"), id = ++burst, colors = ["#e8412e", "#ffb703", "#1fa37a", "#3fa7d6", "#ff6f91", "#fff3d6"];
  const bits = Array.from({ length: count }, (_, i) => { const a = Math.random() * Math.PI * 2, v = (.35 + Math.random() * .75) * w; return { x: w / 2, y: h * .27, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8 - w * .5, r: Math.random() * 6, s: (Math.random() - .5) * 14, z: (.012 + Math.random() * .014) * w, c: colors[i % 6] }; });
  let last = performance.now(), age = 0;
  requestAnimationFrame(function draw(now) {
    if (id !== burst) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; age += dt; g.clearRect(0, 0, w, h);
    if (age > 2.8) { c.width = c.height = 0; return; }
    g.globalAlpha = Math.min(1, (2.8 - age) * 1.6);
    for (const b of bits) { b.vy += w * 1.7 * dt; b.vx *= 1 - 1.1 * dt; b.vy *= 1 - .7 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.s * dt; g.setTransform(Math.cos(b.r), Math.sin(b.r), -Math.sin(b.r) * .6, Math.cos(b.r) * .6, b.x, b.y); g.fillStyle = b.c; g.fillRect(-b.z, -b.z * .6, b.z * 2, b.z * 1.2); }
    g.setTransform(1, 0, 0, 1, 0, 0); requestAnimationFrame(draw);
  });
}
