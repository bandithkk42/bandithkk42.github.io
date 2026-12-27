// ตัวอ่านไลฟ์: ทำงานในหน้าไลฟ์ TikTok ของเจ้าของเครื่อง (ช่องที่ซ่อนอยู่หลังเกม)
// อ่านอย่างเดียว ไม่พิมพ์ ไม่กด ไม่ส่งอะไรกลับไป TikTok นอกจากถามสถานะไลฟ์ของช่องนี้เอง
(() => {
  "use strict";
  if (window.top !== window || window.__quizReader) return;
  Object.defineProperty(window, "__quizReader", { value: true });
  const send = (m) => { try { window.quizPort.postMessage(JSON.stringify(m)); } catch { /* แอปยังไม่พร้อม */ } };
  const log = (text) => send({ t: "log", text });
  const owner = () => /^\/@([\w.-]+)\/live/.exec(location.pathname)?.[1] ?? "";

  // ------------------------------------------------ เงียบเสมอ (ไม่งั้นเสียงไลฟ์ตัวเองจะย้อนเข้าไลฟ์)
  const hush = (e) => { const v = e.target; if (v instanceof HTMLMediaElement && !v.muted) v.muted = true; };
  for (const type of ["play", "playing", "volumechange", "loadedmetadata"]) document.addEventListener(type, hush, true);

  // ------------------------------------------------ แกะข้อความแบบ protobuf
  const utf8 = new TextDecoder();
  /** อ่านช่องของข้อความ → { เลขช่อง: ค่าแรก }  ตัวเลข = BigInt, ข้อความ/ก้อนข้อมูล = Uint8Array, all = เก็บทุกค่าของช่องนั้น */
  function fields(b, all) {
    const out = all ? { [all]: [] } : {}; let i = 0;
    const varint = () => { let r = 0n, s = 0n, x; do { if (i >= b.length) throw new RangeError("ข้อมูลไม่ครบ"); x = b[i++]; r |= BigInt(x & 127) << s; s += 7n; } while (x > 127); return r; };
    while (i < b.length) {
      const tag = Number(varint()), no = tag >>> 3, kind = tag & 7; let v;
      if (kind === 0) v = varint();
      else { const n = kind === 2 ? Number(varint()) : kind === 1 ? 8 : kind === 5 ? 4 : NaN; if (!(i + n <= b.length)) throw new RangeError("ข้อมูลเพี้ยน"); v = b.subarray(i, i + n); i += n; }
      if (no === all) out[no].push(v); else out[no] ??= v;
    }
    return out;
  }
  const text = (v) => (v instanceof Uint8Array ? utf8.decode(v) : ""), num = (v) => (typeof v === "bigint" ? Number(v) : 0), id = (v) => (typeof v === "bigint" && v ? String(v) : ""), sub = (v) => (v instanceof Uint8Array ? fields(v) : {});
  const person = (v) => { const u = sub(v); return { user: text(u[38]), name: text(u[3]) || text(u[38]) }; };

  let room = "", frames = 0, lastFrame = 0, lastAlive = 0, odd = 0;
  function message(type, body) {
    if (type === "WebcastChatMessage") {
      const m = fields(body), e = sub(m[1]); if (room && id(e[3]) && id(e[3]) !== room) return;
      send({ t: "chat", path: location.pathname, id: id(e[2]), ...person(m[2]), text: text(m[3]) });
    } else if (type === "WebcastGiftMessage") {
      const m = fields(body), e = sub(m[1]), g = sub(m[15]); if (room && id(e[3]) && id(e[3]) !== room) return;
      const gift = { t: "gift", path: location.pathname, id: id(e[2]), ...person(m[7]), giftId: id(m[2]) || id(g[5]), gift: text(g[16]), coins: num(g[12]), count: num(m[5]) || 1, combo: num(g[11]) === 1, group: id(m[11]), end: num(m[9]) === 1 };
      send(gift); if (!gift.coins || num(m[4]) > 1) log(`ของขวัญแปลก: ช่อง ${Object.keys(m)} / ${Object.keys(g)} ราคา ${gift.coins} ชุดละ ${num(m[4])}`);
    } else if (type === "WebcastControlMessage" && num(fields(body)[2]) === 3) { live = false; send({ t: "status", live, sure: true }); }
  }
  function response(bytes) {
    for (const part of fields(bytes, 1)[1]) { try { const m = fields(part); message(text(m[1]), m[2] ?? new Uint8Array()); } catch (e) { if (odd++ < 5) log(`แกะข้อความไม่ได้: ${e.message}`); } }
    frames++; beat();
  }
  const beat = () => { lastFrame = Date.now(); if (lastFrame - lastAlive > 8000) { lastAlive = lastFrame; send({ t: "alive", path: location.pathname }); } };
  const unzip = async (b) => (b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()) : b);
  let queue = Promise.resolve();                          // แกะทีละก้อนตามลำดับที่มา
  const later = (job) => { queue = queue.then(job).catch((e) => { if (odd++ < 5) log(`อ่านไม่ได้: ${e.message}`); }); };
  const bytes = async (d) => (d instanceof ArrayBuffer ? new Uint8Array(d) : d instanceof Blob ? new Uint8Array(await d.arrayBuffer()) : null);

  // ------------------------------------------------ ทางที่ 1: ฟังข้อความที่หน้าเว็บได้รับอยู่แล้ว
  window.WebSocket = new Proxy(window.WebSocket, {
    construct(target, args, self) {
      const ws = Reflect.construct(target, args, self);
      try {
        const url = new URL(String(args[0]), location.href); log(`ช่องข้อความ ${url.host}${url.pathname}`);
        if (/webcast|\/im\//.test(url.host + url.pathname)) ws.addEventListener("message", (e) => later(async () => {
          const b = await bytes(e.data); if (!b) return;
          const frame = fields(b); if (text(frame[7]) === "msg" && frame[8]) response(await unzip(frame[8])); else beat();
        }));
      } catch (e) { log(`ช่องข้อความ: ${e.message}`); }
      return ws;
    },
  });
  // บางครั้ง TikTok ส่งแชทมาทางคำขอธรรมดาแทนช่องข้อความ
  window.fetch = new Proxy(window.fetch, {
    apply(target, self, args) {
      const result = Reflect.apply(target, self, args), url = String(args[0]?.url ?? args[0]);
      if (/\/webcast\/im\/fetch/.test(url)) result.then((r) => { const copy = r.clone(); later(async () => { const b = new Uint8Array(await copy.arrayBuffer()); if (b.length && b[0] !== 0x7b) response(b); }); }).catch(() => {});
      return result;
    },
  });

  // ------------------------------------------------ ทางที่ 2: ตัวหนังสือที่เห็นบนหน้าเว็บ
  const ROW = '[data-e2e="chat-message"]', NAME = '[data-e2e="message-owner-name"]', COMMENT = '[class*="DivComment"], .live-shared-ui-chat-list-chat-message-comment, .break-words.align-middle';
  const LIST = '[data-e2e="live-chat-container"]', PLAYER = '[data-e2e="player-area"] video', VERIFY = '[id*="captcha"], [class*="captcha"]', LOGIN = '[data-e2e="login-modal"], #login-modal, [id*="loginContainer"]';
  const squeeze = (s) => s.replace(/\s+/g, " ").trim();
  const read = (n) => (n.nodeType === 3 ? n.data : n.nodeName === "IMG" ? n.alt : [...n.childNodes].map(read).join(""));
  const visible = (n) => n && n.getClientRects().length > 0 && n.offsetWidth > 60 && n.offsetHeight > 60;
  function parse(row) {
    const who = row.querySelector(NAME); if (!who) return null;
    let said = [...row.querySelectorAll(COMMENT)].filter((e) => !e.contains(who) && !who.contains(e)).at(-1);
    if (!said) for (let e = who; e !== row; e = e.parentElement) { const end = e.parentElement.lastElementChild; if (end !== e && squeeze(read(end))) said = end; }
    const name = squeeze(who.textContent || who.title).replace(/\s*[:：]$/, ""), words = said ? squeeze(read(said)) : "";
    return name && words ? { name, text: words } : null;
  }
  // แถวที่ไม่รู้จัก (เช่น ของขวัญ): จดเฉพาะโครงสร้างไว้ในบันทึก ใช้ตอนหาสาเหตุ
  const known = new Set();
  function strange(list) {
    for (const e of list.querySelectorAll("[data-e2e]")) { const kind = e.dataset.e2e; if (known.size < 14 && !known.has(kind)) { known.add(kind); log(`ในกล่องแชท: ${kind} <${e.tagName.toLowerCase()} class="${String(e.className).slice(0, 90)}"> ตัวหนังสือ ${squeeze(e.textContent).length} ตัว`); } }
  }

  let watched = null, watcher = null, soon = 0, last = "", lastAt = 0;
  function report() {
    soon = 0;
    const list = document.querySelector(LIST);
    if (list && list !== watched) { watched = list; watcher?.disconnect(); watcher = new MutationObserver(() => { soon ||= setTimeout(report, 120); }); watcher.observe(list, { childList: true, subtree: true, characterData: true }); }
    if (list) strange(list);
    const video = document.querySelector(PLAYER) ?? document.querySelector("video");
    const page = {
      t: "page", path: location.pathname, host: /.*\(@([\w.-]+)\)/.exec(document.title)?.[1] ?? "",
      playing: !!video && !video.paused && video.readyState > 2 && !video.ended, resting, verify: [...document.querySelectorAll(VERIFY)].some(visible), login: /^\/login/.test(location.pathname) || [...document.querySelectorAll(LOGIN)].some(visible),
      rows: owner() ? [...document.querySelectorAll(ROW)].slice(-40).map(parse).filter(Boolean) : [],
    };
    const now = JSON.stringify(page); if (now !== last || Date.now() - lastAt > 10_000) { last = now; lastAt = Date.now(); send(page); }
  }

  // ------------------------------------------------ พักภาพวิดีโอเมื่ออ่านตรงได้แล้ว ประหยัดเน็ตและแบต
  let resting = false, restAt = 0, started = Date.now(); const KEEP = "quiz-keep-video";
  function rest() {
    const now = Date.now(), videos = [...document.querySelectorAll("video")];
    for (const v of videos) if (!v.muted) v.muted = true;
    if (!resting) { if (frames > 5 && now - started > 25_000 && !sessionStorage.getItem(KEEP)) { resting = true; restAt = now; log("อ่านตรงได้แล้ว พักวิดีโอ"); } return; }
    if (now - Math.max(lastFrame, restAt) > 50_000) { resting = false; sessionStorage.setItem(KEEP, "1"); log("พักวิดีโอแล้วแชทเงียบ เล่นวิดีโอต่อ"); for (const v of videos) v.play().catch(() => {}); return; }
    for (const v of videos) if (!v.paused) v.pause();
  }

  // ------------------------------------------------ ถามสถานะไลฟ์ของช่องนี้
  let live = null, asked = 0;
  async function status() {
    const user = owner(); if (!user) return;
    try {
      const r = await fetch(`/api-live/user/room/?aid=1988&uniqueId=${encodeURIComponent(user)}&sourceType=54`), d = (await r.json())?.data, state = d?.liveRoom?.status ?? d?.user?.status;
      if (state === undefined) { if (asked++ < 3) log(`ถามสถานะแล้วไม่มีคำตอบ (${r.status})`); return; }
      room = state === 2 ? String(d?.user?.roomId ?? "") : ""; if (!/^\d{5,}$/.test(room)) room = "";
      live = state === 2; send({ t: "status", live });
    } catch (e) { if (asked++ < 3) log(`ถามสถานะไม่ได้: ${e.message}`); }
  }

  // หน้าคอมบนจอมือถือ: ให้หน้าเว็บกว้าง 1280 จะได้มีกล่องแชท
  const desktop = /X11; Linux/.test(navigator.userAgent);
  const widen = () => { if (!desktop) return; let m = document.querySelector('meta[name="viewport"]'); if (!m && document.head) { m = document.createElement("meta"); m.name = "viewport"; document.head.append(m); } if (m && m.content !== "width=1280") m.content = "width=1280"; };

  send({ t: "hello", path: location.pathname });
  let n = 0;
  setInterval(() => {
    n++;
    try { widen(); rest(); if (!soon) report(); if (n === 4 || (n > 4 && n % (live ? 60 : 15) === 0)) status(); } catch (e) { if (odd++ < 5) log(`ผิดพลาด: ${e.message}`); }
  }, 1000);
  const early = new MutationObserver(() => { if (document.querySelector('meta[name="viewport"]')) widen(); });
  early.observe(document, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", () => { early.disconnect(); widen(); });
})();
