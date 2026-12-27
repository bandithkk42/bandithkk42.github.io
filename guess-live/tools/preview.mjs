// เปิดเกมในเบราว์เซอร์เพื่อดูหน้าตา   node tools/preview.mjs [พอร์ต]   แล้วเปิด http://localhost:8130/?demo
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../app/src/main/assets/game/", import.meta.url)), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".woff2": "font/woff2" };
export const serve = (port = 8130) => new Promise((done) => {
  const server = createServer(async (q, r) => {
    const path = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/^\/$/, "/index.html");
    try { const body = await readFile(join(root, path)); r.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream", "cache-control": "no-store" }); r.end(body); } catch { r.writeHead(404); r.end(); }
  }).listen(port, "127.0.0.1", () => done(server));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) { const port = +process.argv[2] || 8130; await serve(port); console.log(`http://localhost:${port}/?demo`); }
