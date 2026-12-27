// H.264 เก็บภาพเป็นช่องละ 16 จุด ภาพกว้าง 1080 จึงถูกเติมเป็น 1088 ก่อนเก็บ แล้วจดไว้ในหัวไฟล์ (SPS) ว่าให้ตัดส่วนเติมทิ้งตอนฉาย
// ถ้าปล่อยให้เครื่องเติมเอง ส่วนเติมจะเป็นสีเขียวหรือดำ เครื่องเล่นที่ย่อขยายภาพด้วยการ์ดจอจะเห็นเป็นเส้นบาง ๆ ที่ขอบ
// จึงเติมเองด้วยสีของขอบภาพ (pad) บีบที่ขนาดเต็มช่อง แล้วเขียนกรอบตัดลงในหัวไฟล์เอง (cropAvcC)
export const up16 = n => Math.ceil(n / 16) * 16;

/** ผืนผ้าใบขนาดเต็มช่อง คืนฟังก์ชัน (ผ้าใบเกม) => ผืนที่เติมขอบแล้ว */
export function pad(W, H) {
  const PW = up16(W), PH = up16(H), c = new OffscreenCanvas(PW, PH), x = c.getContext('2d', { alpha: false }); x.imageSmoothingEnabled = false;
  return src => { x.drawImage(src, 0, 0); if (PW > W) x.drawImage(c, W - 1, 0, 1, H, W, 0, PW - W, H); if (PH > H) x.drawImage(c, 0, H - 1, PW, 1, 0, H, PW, PH - H); return c; };
}

/** เขียนกรอบตัด (จำนวนจุดทางขวากับทางล่าง เลขคู่) ลงใน avcC */
export function cropAvcC(desc, right, bottom) {
  const d = desc instanceof ArrayBuffer ? new Uint8Array(desc) : new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength), n = d[6] << 8 | d[7], r = []; let z = 0; for (const b of d.subarray(8, 8 + n)) { if (z > 1 && b === 3) { z = 0; continue; } r.push(b); z = b ? 0 : z + 1; }      // ถอดไบต์กันชนออก
  const bitAt = i => r[i >> 3] >> 7 - (i & 7) & 1; let p = 8; const u = k => { let v = 0; while (k--) v = v * 2 + bitAt(p++); return v; }, ue = () => { let k = 0; while (!u(1)) if (++k > 32) throw new Error('อ่านหัวไฟล์ H.264 ไม่ออก'); return 2 ** k - 1 + u(k); }, se = () => { const k = ue(); return k & 1 ? (k + 1) / 2 : -k / 2; };
  const prof = u(8); u(16); ue();
  if ([100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135].includes(prof)) { const c = ue(); if (c === 3) u(1); ue(); ue(); u(1); if (u(1)) for (let i = 0; i < (c === 3 ? 12 : 8); i++) if (u(1)) for (let j = 0, l = 8, nx = 8; j < (i < 6 ? 16 : 64); j++) { if (nx) nx = (l + se() + 256) % 256; l = nx || l; } }
  ue(); const t = ue(); if (t === 0) ue(); else if (t === 1) { u(1); se(); se(); for (let i = ue(); i > 0; i--) se(); }
  ue(); u(1); ue(); ue(); if (!u(1)) u(1); u(1); const at = p; if (u(1)) { ue(); ue(); ue(); ue(); }      // at = ตำแหน่งธง "มีกรอบตัด"
  const o = [], put = v => { const s = (v + 1).toString(2); for (let i = 1; i < s.length; i++) o.push(0); for (const c of s) o.push(+c); }; for (let i = 0; i < at; i++) o.push(bitAt(i)); o.push(1); put(0); put(right / 2); put(0); put(bottom / 2);
  let e = r.length * 8; while (!bitAt(e - 1)) e--; for (let i = p; i < e; i++) o.push(bitAt(i)); while (o.length & 7) o.push(0);
  const q = []; z = 0; for (let i = 0; i < o.length; i += 8) { const b = parseInt(o.slice(i, i + 8).join(''), 2); if (z > 1 && b < 4) { q.push(3); z = 0; } q.push(b); z = b ? 0 : z + 1; }
  const f = new Uint8Array(d.length - n + q.length); f.set(d.subarray(0, 6)); f[6] = q.length >> 8; f[7] = q.length & 255; f.set(q, 8); f.set(d.subarray(8 + n), 8 + q.length); return f;
}

/** ตัวบีบ H.264: เติมขอบเอง และถ้าเครื่องทำได้ให้คุมความละเอียดคงที่ทุกภาพ (qp น้อย = ละเอียด) การ์ดจอที่คุมแค่ขนาดไฟล์จะทิ้งสีพื้นเรียบ ๆ เพี้ยนเป็นปื้นในวินาทีแรก ๆ */
export async function h264(M, { W, H, fps, rate, qp }) {
  const PW = up16(W), PH = up16(H), mb = PW * PH / 256, lv = mb <= 8192 && mb * fps <= 245760 ? '29' : mb <= 8704 && mb * fps <= 522240 ? '2a' : mb <= 36864 && mb * fps <= 983040 ? '33' : '34';
  const base = { codec: 'avc1.6400' + lv, width: PW, height: PH, framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } }, size = { ...base, bitrate: rate, bitrateMode: 'variable' };
  let cfg = null; for (const c of [...(qp ? [{ ...base, bitrateMode: 'quantizer' }, { ...base, bitrateMode: 'quantizer', hardwareAcceleration: 'prefer-software' }] : []), size, { ...size, codec: 'avc1.4200' + lv }]) if ((await VideoEncoder.isConfigSupported(c).catch(() => null))?.supported) { cfg = c; break; } if (!cfg) return null;
  const grow = pad(W, H), cut = PW > W || PH > H, src = new M.EncodedVideoPacketSource('avc'), q = cfg.bitrateMode === 'quantizer' ? { avc: { quantizer: qp } } : null; let err = null, line = Promise.resolve();
  const enc = new VideoEncoder({ error: e => { err = e; }, output: (chunk, meta) => { const c = meta?.decoderConfig, p = M.EncodedPacket.fromEncodedChunk(chunk), m = c && { decoderConfig: { ...c, codedWidth: W, codedHeight: H, description: cut ? cropAvcC(c.description, PW - W, PH - H) : c.description } }; line = line.then(() => src.add(p, m)); line.catch(e => { err ??= e; }); } }); enc.configure(cfg);
  return {
    src, how: `avc ${q ? 'qp ' + qp : (rate / 1e6).toFixed(0) + ' Mbps'}${cfg.hardwareAcceleration === 'prefer-software' ? ' CPU' : ''}`,
    async add(canvas, t, d, key) { if (err) throw err; const f = new VideoFrame(grow(canvas), { timestamp: Math.round(t * 1e6), duration: Math.round(d * 1e6) }); enc.encode(f, { keyFrame: key, ...q }); f.close(); while (enc.encodeQueueSize > 6) await new Promise(r => enc.addEventListener('dequeue', r, { once: true })); },
    async close() { await enc.flush(); enc.close(); await line; if (err) throw err; src.close(); }, stop() { if (enc.state !== 'closed') enc.close(); }
  };
}
