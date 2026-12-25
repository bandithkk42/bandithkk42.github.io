// ตัวหนังสือ/กราฟิกทับจอ วาดด้วย canvas 2D แล้วส่งเป็นเท็กซ์เจอร์ (ติดไปในคลิปด้วย)
import * as THREE from 'three';
export class Overlay {
  constructor(R) { this.R = R; this.c = document.createElement('canvas'); this.x = this.c.getContext('2d'); this.tex = null; }
  draw(fn, T, t, S) {
    if (!fn) return null;
    const { w, h } = this.R;
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; this.tex?.dispose(); this.tex = null; }
    if (!this.tex) { this.tex = new THREE.CanvasTexture(this.c); this.tex.generateMipmaps = false; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.premultiplyAlpha = true; this.tex.colorSpace = THREE.NoColorSpace; }
    const x = this.x; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
    // หน่วยออกแบบ: กว้าง 1080 (แนวตั้ง) หรือสูง 1080 (แนวนอน) จุดกำเนิดกลางจอ
    const u = Math.min(w, h) / 1080; x.setTransform(u, 0, 0, u, w / 2, h / 2);
    fn(x, { w: w / u, h: h / u, t, T });
    this.tex.needsUpdate = true;
    return this.tex;
  }
}
export function label(x, txt, px, py, size, { font = 'Mitr', weight = 700, fill = '#fff', stroke = null, sw = 0, alpha = 1, rot = 0, scale = 1, shadow = null, align = 'center', track = 0 } = {}) {
  x.save(); x.globalAlpha *= alpha; x.translate(px, py); x.rotate(rot); x.scale(scale, scale); x.font = `${weight} ${size}px ${font}, "Mitr Thai", sans-serif`; x.textAlign = align; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (track) x.letterSpacing = track + 'px';
  if (shadow) { x.save(); x.translate(shadow[0], shadow[1]); x.fillStyle = shadow[2]; if (stroke) { x.strokeStyle = shadow[2]; x.lineWidth = sw; x.strokeText(txt, 0, 0); } x.fillText(txt, 0, 0); x.restore(); }
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = sw; x.strokeText(txt, 0, 0); }
  x.fillStyle = fill; x.fillText(txt, 0, 0); x.restore();
}
