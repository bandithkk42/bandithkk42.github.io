// ถ่ายคลิปจากเกมเป็น MP4 แบบเฟรมต่อเฟรม (คุณภาพเต็ม ไม่กระตุก แม้เครื่องช้า)
//   node tools/render_clip.mjs <ตอน> [--size 1080x1920] [--fps 30] [--audio mix.wav] [--out clip.mp4] [--crf 19]
//   --range 98-112      ถ่ายเฉพาะช่วงนี้ (วินาที)        --redo 98-112,150-153   ถ่ายช่วงนี้ใหม่ทับของเดิม
//   --shoot-only        ถ่ายเก็บไว้ ยังไม่รวมไฟล์          --mux-only              รวมไฟล์จากที่ถ่ายไว้แล้ว
//   --cues-only         จดคิวเสียงใหม่อย่างเดียว (แก้เสียงแล้วไม่ต้องถ่ายภาพซ้ำ)
// ถ่ายทีละท่อน 2 วินาที เก็บใน .render/ หยุดกลางคันแล้วสั่งซ้ำได้ จะทำต่อจากที่ค้าง · เบราว์เซอร์ล่มจะเปิดใหม่แล้วถ่ายท่อนนั้นซ้ำเอง
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const av = process.argv.slice(2), ep = av.find((a, i) => !a.startsWith('--') && !(av[i - 1] ?? '').match(/^--(size|fps|audio|out|crf|range|redo|maxrate)$/)), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, has = k => av.includes('--' + k);
if (!ep || !fs.existsSync(path.join(ROOT, 'episodes', ep, 'index.js'))) { console.error('ไม่พบตอน: ' + ep + '\nมีให้เลือก: ' + fs.readdirSync(path.join(ROOT, 'episodes')).join(', ')); process.exit(1); }
const [W, H] = opt('size', '1080x1920').split('x').map(Number), FPS = +opt('fps', 30), SEG = 2, DIR = path.join(ROOT, '.render', `${ep}-${W}x${H}-${FPS}`), OUT = path.resolve(opt('out', path.join(ROOT, '.render', `${ep}-${W}x${H}.mp4`)));
fs.mkdirSync(DIR, { recursive: true });
const seg = i => path.join(DIR, `seg_${String(i).padStart(4, '0')}.mkv`), parse = s => s ? s.split(',').map(r => r.split('-').map(Number)) : null;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const run = (cmd, a) => { const r = spawnSync(cmd, a, { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status) { console.error(cmd + ' ผิดพลาด'); process.exit(1); } };

let enc = null;
const server = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/__frame') { q.on('data', d => { if (!enc.stdin.write(d)) { q.pause(); enc.stdin.once('drain', () => q.resume()); } }); q.on('end', () => s.end('ok')); return; }
  const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s);
});
async function shoot() {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  let pw; for (const p of [process.env.PLAYWRIGHT, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) { try { pw = require(p); break; } catch { } } if (!pw) { console.error('ต้องติดตั้ง playwright ก่อน: npm i -g playwright'); process.exit(1); }
  let br, pg, info, stop = false; for (const q of ['SIGTERM', 'SIGINT']) process.on(q, async () => { stop = true; enc?.kill('SIGKILL'); await br?.close().catch(() => { }); process.exit(0); });      // kill <pid> หยุดถ่ายได้จริง ท่อนที่เสร็จแล้วยังอยู่
  const open = async () => {
    if (br) await br.close().catch(() => { });
    br = await pw.chromium.launch({ handleSIGTERM: false, handleSIGINT: false, env: { ...process.env, CHROMIUM_WEBGL_RENDERER: process.env.RENDER_GL ?? 'lavapipe', CHROMIUM_LAVAPIPE_THREADS: 'auto' } }); pg = await br.newPage({ viewport: { width: 400, height: 600 } });
    pg.on('pageerror', e => console.error('[หน้าเว็บ]', e.message)); pg.on('console', m => { if (m.type() === 'error') console.error('[หน้าเว็บ]', m.text().slice(0, 400)); });
    await pg.goto(`http://127.0.0.1:${server.address().port}/render.html?ep=${ep}&w=${W}&h=${H}&fps=${FPS}`); await pg.waitForFunction('window.READY||window.FAILED', null, { timeout: 180000 }); if (await pg.evaluate('window.FAILED')) process.exit(1);
    info = await pg.evaluate('window.INFO');
  };
  await open(); fs.writeFileSync(path.join(DIR, 'info.json'), JSON.stringify(info));
  if (has('cues-only')) { console.log(`${info.cues.length} คิวเสียง ยาว ${info.duration}s -> ${path.join(DIR, 'info.json')}`); await br.close(); server.close(); return; }
  const N = Math.round(info.duration * FPS), nS = Math.ceil(info.duration / SEG), rg = parse(opt('range')), rd = parse(opt('redo')), hit = (L, i) => L.some(([a, b]) => i * SEG < b && (i + 1) * SEG > a);
  const todo = [...Array(nS).keys()].filter(i => (rd && hit(rd, i)) || (!fs.existsSync(seg(i)) && (!rg || hit(rg, i)))); let done = 0, t0 = Date.now();
  console.log(`${ep} ${W}x${H} ${FPS}fps ยาว ${info.duration}s · ต้องถ่าย ${todo.length}/${nS} ท่อน`);
  for (const i of todo) {
    const a = i * SEG * FPS, b = Math.min(N, a + SEG * FPS), tmp = seg(i) + '.tmp.mkv'; let ms = null;
    if (done && done % 30 === 0) await open();                       // เปิดใหม่เป็นระยะ กันหน่วยความจำบวม
    for (let k = 0; ms === null; k++) {
      enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '11', '-g', '30', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
      enc.stdin.on('error', () => { }); const end = new Promise(r => enc.on('close', r));
      try { ms = await pg.evaluate(([s, x, y]) => window.shoot(s, x, y), [i, a, b]); } catch (e) { if (stop) await new Promise(() => { }); console.error(`ท่อน ${i} สะดุด: ${e.message.split('\n')[0]}`); if (k >= 2) process.exit(1); }
      enc.stdin.end(); if (await end && ms !== null) { console.error('ffmpeg ผิดพลาดที่ท่อน ' + i); process.exit(1); }
      if (ms === null) await open();
    }
    fs.renameSync(tmp, seg(i)); done++; const left = (Date.now() - t0) / done * (todo.length - done) / 60000;
    console.log(`ท่อน ${i} (${i * SEG}s) ${ms.toFixed(0)}ms/เฟรม · ${done}/${todo.length} · เหลือ ~${left.toFixed(1)} นาที`);
  }
  await br.close(); server.close();
}
function mux() {
  const info = JSON.parse(fs.readFileSync(path.join(DIR, 'info.json'))), rg = parse(opt('range')), nS = Math.ceil(info.duration / SEG), ids = [...Array(nS).keys()].filter(i => !rg || rg.some(([a, b]) => i * SEG < b && (i + 1) * SEG > a)), miss = ids.filter(i => !fs.existsSync(seg(i)));
  if (miss.length) { console.error('ยังถ่ายไม่ครบ ขาดท่อน ' + miss.join(',')); process.exit(1); }
  const L = path.join(DIR, 'list.txt'); fs.writeFileSync(L, ids.map(i => `file '${seg(i)}'`).join('\n')); const au = opt('audio'), ss = ids[0] * SEG;
  run('ffmpeg', ['-y', '-loglevel', 'error', '-stats', '-f', 'concat', '-safe', '0', '-i', L, ...(au ? ['-ss', String(ss), '-i', path.resolve(au)] : []), '-map', '0:v', ...(au ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000'] : []),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', opt('crf', '19'), ...(opt('maxrate') ? ['-maxrate', opt('maxrate'), '-bufsize', opt('maxrate').replace(/[\d.]+/, x => x * 2)] : []), '-profile:v', 'high', ...(W * H <= 1920 * 1088 ? ['-level', FPS > 30 ? '4.2' : '4.1', '-refs', '4'] : []), '-g', String(FPS * 2), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-metadata', `title=${info.title ?? ep}`, '-shortest', OUT]);
  console.log('เสร็จ: ' + OUT + ' ' + (fs.statSync(OUT).size / 1e6).toFixed(1) + ' MB');
}
if (!has('mux-only')) await shoot();
if (!has('shoot-only') && !has('cues-only')) mux();
