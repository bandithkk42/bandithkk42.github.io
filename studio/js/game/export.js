// ส่งออก MP4 ในเบราว์เซอร์ (WebCodecs + Mediabunny) + อัดหน้าจอสด (MediaRecorder)
export async function download(blob, name) {
  if (window.claude?.use) { const d = await window.claude.use('downloads'); if (d) return d.save({ filename: name, data: blob }).catch(e => { if (e?.code !== 'declined') throw e; }); }      // เปิดผ่านหน้า claude.ai: ต้องขอเซฟผ่านแอป
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
const tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });

/** ถ่ายช่วง from-to ของตอน ทีละเฟรม คืน { blob, ext } */
export async function exportClip(app, { W, H, fps = 30, from = 0, to, onProgress = () => { }, signal }) {
  if (!('VideoEncoder' in window)) throw new Error('เบราว์เซอร์นี้ถ่ายไฟล์ไม่ได้ ลองใช้ Chrome หรือ Edge รุ่นใหม่');
  const M = await import('../../lib/mediabunny/mediabunny.min.mjs'), rate = Math.round(W * H * fps * .17), { R, D, snd } = app;
  const vc = await M.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H, bitrate: rate }); if (!vc) throw new Error('เครื่องนี้เข้ารหัสวิดีโอขนาดนี้ไม่ได้ ลองเลือก 720p');
  const ac = await M.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 });
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() }), vs = new M.CanvasSource(R.canvas, { codec: vc, bitrate: rate, keyFrameInterval: 2 }); out.addVideoTrack(vs, { frameRate: fps });
  const as = ac ? new M.AudioBufferSource({ codec: ac, bitrate: 192000 }) : null; if (as) out.addAudioTrack(as); out.setMetadataTags?.({ title: app.ep.title });
  R.setSize(W, H); await out.start(); const n = Math.round((to - from) * fps), hq = app.q.fx; app.q.fx = 2;
  try {
    if (as) { await snd.load(); await as.add(await snd.mix(app.cues, from, to)); as.close(); }
    for (let i = 0; i < n; i++) { if (signal?.aborted) { await out.cancel(); throw new DOMException('ยกเลิก', 'AbortError'); } D.frame(from + i / fps); await vs.add(i / fps, 1 / fps); if (i % 5 === 0) { onProgress(i, n); await tick(); } }
    vs.close(); onProgress(n, n); await out.finalize();
  } finally { app.q.fx = hq; }
  return { blob: new Blob([out.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
}

/** อัดภาพ+เสียงสดจากเกม */
export class Recorder {
  constructor(app) { this.app = app; }
  get on() { return !!this.r; }
  start() {
    const { R, snd } = this.app, st = R.canvas.captureStream(30); if (snd.ctx) { const d = this.dest = snd.ctx.createMediaStreamDestination(); snd.master.connect(d); st.addTrack(d.stream.getAudioTracks()[0]); }
    const T = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); this.ext = T?.includes('mp4') ? 'mp4' : 'webm'; this.parts = [];
    this.r = new MediaRecorder(st, { mimeType: T, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }); this.r.ondataavailable = e => e.data.size && this.parts.push(e.data); this.r.start(1000); this.t0 = performance.now();
  }
  stop() { const r = this.r; if (!r) return Promise.resolve(); this.r = null; return new Promise(done => { r.onstop = () => { if (this.dest) this.app.snd.master.disconnect(this.dest); const b = new Blob(this.parts, { type: r.mimeType }); download(b, `game-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.${this.ext}`); done(b); }; r.stop(); }); }
}
