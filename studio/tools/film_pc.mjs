// ถ่ายคลิปด้วยการ์ดจอของคอมเครื่องที่สั่ง (เร็วกว่าถ่ายบนคลาวด์ราว 27 เท่า) ใช้แค่ Node 22 กับ Chrome หรือ Edge ที่มีอยู่แล้ว ไม่ต้องติดตั้งอะไร
//   node film_pc.mjs <ตอน> --commit <เลข commit เต็ม 40 ตัวที่ push แล้ว> [--out ชื่อ.mp4] [--size 1080x1920] [--fps 30] [--range 0-5] [--qp 14] [--mbps 24]
//   --stills 0,2.5   เก็บภาพนิ่ง ณ วินาทีเหล่านี้เป็น PNG ด้วย
//   --local <โฟลเดอร์ studio>   ใช้ไฟล์เกมในเครื่องแทนการโหลดจาก GitHub      --chrome <ที่อยู่โปรแกรม>
// คัดลอกไฟล์นี้ไฟล์เดียวไปวางที่ไหนก็ได้ ไฟล์เกมของ commit นั้นโหลดจาก GitHub มาเก็บในโฟลเดอร์ชั่วคราวของเครื่อง ครั้งต่อไปโหลดเฉพาะไฟล์ที่เปลี่ยน
// เปิดเบราว์เซอร์แบบไม่มีหน้าต่าง ใช้โปรไฟล์ชั่วคราวของตัวเอง ไม่ยุ่งกับหน้าต่างที่เปิดใช้อยู่ และลบโปรไฟล์นั้นทิ้งเมื่อจบ
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';
const REPO = 'bandithkk42/bandithkk42.github.io', av = process.argv.slice(2), ep = av[0], opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; };
const commit = opt('commit', ''), local = opt('local'), [W, H] = opt('size', '1080x1920').split('x').map(Number), FPS = +opt('fps', 30), OUT = path.resolve(opt('out', `${ep}-${W}x${H}.mp4`)), range = opt('range')?.split('-').map(Number);
if (!/^[\w-]+$/.test(ep ?? '') || !(local || /^[0-9a-f]{40}$/.test(commit))) { console.error('วิธีใช้: node film_pc.mjs <ตอน> --commit <เลข commit 40 ตัว> [--out ชื่อ.mp4]'); process.exit(1); }
const CHROME = [opt('chrome'), 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', path.join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe'), 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(f => f && path.isAbsolute(f) && fs.existsSync(f));
if (!CHROME) { console.error('ไม่พบ Chrome หรือ Edge ในเครื่อง (บอกที่อยู่ด้วย --chrome)'); process.exit(1); }
const t00 = Date.now(), sec = t => ((Date.now() - t) / 1000).toFixed(1), rest = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };

// ---------------------------------------------------------- ไฟล์เกม: ชื่อไฟล์ในที่เก็บ = ลายนิ้วมือของเนื้อไฟล์ (git blob) ไฟล์ที่ไม่เปลี่ยนจึงไม่ต้องโหลดซ้ำ และตรวจได้ว่าโหลดมาครบ
const CACHE = path.join(os.tmpdir(), 'studio-game-files'), print = d => crypto.createHash('sha1').update(`blob ${d.length}\0`).update(d).digest('hex'), pend = new Map(); let tree, got = 0;
async function files() {
  if (local) return; fs.mkdirSync(CACHE, { recursive: true }); const f = path.join(CACHE, commit + '.json');
  if (!fs.existsSync(f)) {
    const r = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${commit}?recursive=1`); if (!r.ok) throw new Error(`GitHub ไม่ให้รายชื่อไฟล์ของ commit นี้ (${r.status})`);
    const t = await r.json(); if (t.truncated) throw new Error('รายชื่อไฟล์ยาวเกินไป'); fs.writeFileSync(f, JSON.stringify(Object.fromEntries(t.tree.filter(e => e.type === 'blob' && e.path.startsWith('studio/')).map(e => [e.path.slice(7), e.sha]))));
  }
  tree = JSON.parse(fs.readFileSync(f)); const keep = new Set([...Object.values(tree), commit + '.json']); for (const n of fs.readdirSync(CACHE)) if (!keep.has(n)) fs.rmSync(path.join(CACHE, n), { force: true });      // ของ commit เก่าที่ไม่ใช้แล้วลบทิ้ง
}
async function game(p) {
  if (local) { const f = path.resolve(local, p); return f.startsWith(path.resolve(local) + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f) : null; }
  if (!Object.hasOwn(tree, p)) return null; const id = tree[p], f = path.join(CACHE, id); if (fs.existsSync(f)) return fs.readFileSync(f);
  if (!pend.has(id)) pend.set(id, (async () => {
    for (let k = 0; ; k++) try {
      const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/studio/${p.split('/').map(encodeURIComponent).join('/')}`); if (!r.ok) throw new Error('โหลดไม่ได้ ' + r.status); const d = Buffer.from(await r.arrayBuffer()); if (print(d) !== id) throw new Error('ไฟล์มาไม่ครบ');
      fs.writeFileSync(f + '.tmp', d); fs.renameSync(f + '.tmp', f); got += d.length; return d;
    } catch (e) { if (k > 3) throw new Error(`${p}: ${e.message}`); await rest(600 * 2 ** k); }
  })()); return pend.get(id);
}
const server = http.createServer(async (q, s) => {
  try {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/__film') { const w = fs.createWriteStream(OUT); q.pipe(w); await new Promise((ok, no) => { w.on('finish', ok); w.on('error', no); q.on('error', no); }); s.end('ok'); return; }
    const d = await game(u.slice(1)); if (!d) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(u)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); s.end(d);
  } catch (e) { console.log('ไฟล์มีปัญหา:', e.message); s.writeHead(500); s.end(); }
});

// ---------------------------------------------------------- เบราว์เซอร์
let chrome, gone, profile;
async function browser() {
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-film-')); const root = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  chrome = spawn(CHROME, ['--headless=new', `--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=900,1000', '--force_high_performance_gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...root, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }); gone = new Promise(r => chrome.on('exit', r));
  const address = await new Promise((ok, no) => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/DevTools listening on (ws:\/\/\S+)/); if (m) ok(m[1]); }); gone.then(c => no(new Error('เบราว์เซอร์ปิดเองก่อนเริ่ม ' + c))); setTimeout(() => no(new Error('เบราว์เซอร์ไม่ตอบใน 30 วินาที')), 30000).unref(); });
  const ws = new WebSocket(address), wait = new Map(); let id = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onclose = () => { for (const [, no] of wait.values()) no(new Error('เบราว์เซอร์ปิดไปกลางคัน')); wait.clear(); };
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const [ok, no] = wait.get(m.id) ?? []; wait.delete(m.id); m.error ? no?.(new Error(m.error.message)) : ok?.(m.result); } else if (m.method === 'Runtime.exceptionThrown') console.log('ข้อผิดพลาดในหน้าเว็บ:', (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400)); };
  const cmd = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }), { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true }); await cmd('Runtime.enable', {}, sessionId); await cmd('Page.enable', {}, sessionId);
  const run = async expression => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 600)); return r.result.value; };
  return { cmd, run, go: url => cmd('Page.navigate', { url }, sessionId) };
}

try {
  await files(); await new Promise(r => server.listen(0, '127.0.0.1', r)); const { cmd, run, go } = await browser();
  await go(`http://127.0.0.1:${server.address().port}/render.html?ep=${ep}&w=${W}&h=${H}&fps=${FPS}`);
  for (;;) { const s = await run('window.FAILED || (window.READY ? 1 : 0)').catch(() => 0); if (s === 1) break; if (s) throw new Error(s); if (Date.now() - t00 > 400000) throw new Error('เปิดเกมไม่สำเร็จ'); await rest(200); }
  const info = await run('({ duration: INFO.duration, gpu: (() => { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); })() })'), [a, b] = range ?? [0, info.duration];
  console.log(`พร้อมถ่ายใน ${sec(t00)} วินาที (โหลดไฟล์ใหม่ ${(got / 1e6).toFixed(1)} MB) การ์ดจอ: ${info.gpu}`);
  for (const t of (opt('stills') ?? '').split(',').filter(Boolean)) fs.writeFileSync(OUT.replace(/\.mp4$/, '') + `-${t}.png`, Buffer.from((await run(`still(${+t})`)).split(',')[1], 'base64'));
  const t1 = Date.now(); let on = true; (async () => { for (;;) { await rest(20000); if (!on) return; const p = await run('window.SHOT').catch(() => null); if (p && on) console.log(`  ภาพที่ ${p[0]} จาก ${p[1]} (${sec(t1)} วินาที)`); } })();
  const r = await run(`film(${a}, ${b}, ${+opt('mbps', 24)}, ${+opt('qp', 14)})`).finally(() => { on = false; });
  console.log(`ถ่ายเสร็จ ${r.n} ภาพใน ${r.s.toFixed(1)} วินาที (${(r.s / r.n * 1000).toFixed(0)} ms ต่อภาพ) บีบแบบ ${r.how} ได้ ${path.basename(OUT)} ${r.mb.toFixed(1)} MB`); await cmd('Browser.close').catch(() => { });
} catch (e) { console.log('ไม่สำเร็จ:', e.message); process.exitCode = 1; chrome?.kill(); }
server.close(); server.closeAllConnections?.(); await Promise.race([gone, rest(8000)]);
if (profile) try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { console.log('ลบโปรไฟล์ชั่วคราวไม่หมด:', e.code); }
console.log('รวมทั้งหมด', sec(t00), 'วินาที'); process.exit();
