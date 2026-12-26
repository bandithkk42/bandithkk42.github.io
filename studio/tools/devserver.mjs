// เซิร์ฟเวอร์ช่วยพัฒนา: เสิร์ฟเกม + คุมเบราว์เซอร์ไร้จอ ถ่ายภาพ ณ เวลาที่ต้องการ
//   node tools/devserver.mjs [port] [page]
//   curl -s localhost:8123/__eval  --data-binary @code.js      รันโค้ดในหน้า (คืนค่า JSON)
//   curl -s localhost:8123/__img   --data-binary @code.js -o a.jpg   โค้ดต้องคืน dataURL
//   curl -s localhost:8123/__reload
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? '/opt/node22/lib/node_modules/playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +(process.argv[2] ?? 8123), PAGE = process.argv[3] ?? 'dev.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav' };
let page, browser, logs = [];
async function open() {
  if (page) await page.close().catch(() => {});
  logs = []; page = await browser.newPage({ viewport: { width: 480, height: 480 } });
  page.on('console', m => { const s = m.text(); if (/GPU stall|willReadFrequently/.test(s)) return; logs.push(`[${m.type()}] ${s}`.slice(0, 700)); if (logs.length > 60) logs.shift(); });
  page.on('pageerror', e => logs.push('[pageerror] ' + (e.stack ?? e.message).slice(0, 900)));
  page.on('requestfailed', r => logs.push('[requestfailed] ' + r.url()));
  await page.goto(`http://127.0.0.1:${PORT}/${PAGE}`);
  await page.waitForFunction('window.READY||window.FAILED', null, { timeout: 55000 }).catch(e => logs.push('[timeout] ' + e.message));
}
const body = q => new Promise(r => { const b = []; q.on('data', d => b.push(d)); q.on('end', () => r(Buffer.concat(b).toString())); });
http.createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  try {
    if (u === '/__reload') { const t = Date.now(); await open(); s.end(`reloaded ${Date.now() - t}ms\n${logs.join('\n')}\n`); return; }
    if (u === '/__logs') { s.end(logs.join('\n') + '\n'); return; }
    if (u === '/__eval' || u === '/__img') {
      const code = await body(q); logs = [];
      const r = await page.evaluate(c => (new (Object.getPrototypeOf(async function () {}).constructor)(c))(), code);
      if (u === '/__img') { if (typeof r !== 'string') throw new Error('โค้ดไม่คืนภาพ'); s.end(Buffer.from(r.split(',')[1], 'base64')); if (logs.length) console.log(logs.join('\n')); return; }
      s.end((typeof r === 'string' ? r : JSON.stringify(r)) + '\n' + logs.join('\n') + (logs.length ? '\n' : '')); return;
    }
    let f = path.join(ROOT, u); if (!f.startsWith(ROOT)) { s.writeHead(403); s.end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s);
  } catch (e) { s.writeHead(500); s.end('ERROR ' + (e.message ?? e).slice(0, 1200) + '\n' + logs.join('\n') + '\n'); }
}).listen(PORT, '127.0.0.1', async () => { browser = await chromium.launch(); await open(); console.log('ready'); });
for (const q of ['SIGTERM', 'SIGINT']) process.on(q, async () => { await browser?.close().catch(() => {}); process.exit(0); });      // kill <pid> ปิดทั้งเบราว์เซอร์และเซิร์ฟเวอร์
