// ปุ่ม นิ้ว เมาส์ → ค่ากลางที่ทุกโหมดใช้ร่วมกัน
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.move = [0, 0]; this.stick = null; this.drag = { dx: 0, dy: 0 }; this.zoom = 0; this.held = false; this.taps = 0; this.path = 0; this.flip = 0; this.spin = 0; this.touch = matchMedia('(pointer:coarse)').matches;
    const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range';
    addEventListener('keydown', e => { if (typing(e)) return; if (e.code === 'Space' && !e.repeat) this.taps++; if (/^(Arrow|Space)/.test(e.code)) { e.preventDefault(); if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); } this.keys.add(e.code); if (!e.repeat) this.onKey?.(e.code, e); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.held = false; this.stick = null; });
    const P = this.pts = new Map(); let pinch = 0;
    el.addEventListener('pointerdown', e => { el.setPointerCapture?.(e.pointerId); const q = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), sx: 0 }; P.set(e.pointerId, q); this.touch = e.pointerType === 'touch'; this.held = true; this.taps++; if (this.joy && this.touch && !this.stick && e.clientX < innerWidth * .5) { q.stick = true; this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; } if (P.size === 2) pinch = this.#gap(); });
    el.addEventListener('pointermove', e => {
      const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
      if (this.stick?.id === e.pointerId) { this.stick.x = q.x; this.stick.y = q.y; return; }
      if (P.size === 2 && !this.stick) { const g = this.#gap(); if (pinch) this.zoom -= (g - pinch) / 220; pinch = g; return; }
      this.drag.dx += dx; this.drag.dy += dy; const m = Math.hypot(dx, dy), k = Math.min(innerWidth, innerHeight); this.path += m / k; if (q.lx !== undefined) { const c = q.lx * dy - q.ly * dx; this.spin += Math.min(1, Math.abs(c) / (Math.hypot(q.lx, q.ly) * m + 1e-6)) * m / k; } if (m > 1) { q.lx = dx; q.ly = dy; }
    });
    const up = e => { P.delete(e.pointerId); if (this.stick?.id === e.pointerId) this.stick = null; this.held = P.size > 0; pinch = 0; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom += Math.sign(e.deltaY) * .08; }, { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  #gap() { const [a, b] = [...this.pts.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  down(...c) { return c.some(k => this.keys.has(k)); }
  /** ทิศเดิน [ขวา, หน้า] ขนาดไม่เกิน 1 + วิ่งไหม */
  walk() {
    let x = 0, y = 0; if (this.down('KeyD', 'ArrowRight')) x++; if (this.down('KeyA', 'ArrowLeft')) x--; if (this.down('KeyW', 'ArrowUp')) y++; if (this.down('KeyS', 'ArrowDown')) y--;
    if (this.stick) { const R = 52, s = this.stick; x = (s.x - s.x0) / R; y = -(s.y - s.y0) / R; } const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (m < .12) x = y = 0; return { x, y, m: Math.min(1, m), run: this.down('ShiftLeft', 'ShiftRight') || (this.stick && m > 1.75) };
  }
  /** อ่านแล้วล้าง (เรียกครั้งเดียวต่อเฟรม) */
  take() { const o = { dx: this.drag.dx, dy: this.drag.dy, zoom: this.zoom, taps: this.taps, path: this.path, spin: this.spin, held: this.held || this.down('Space') }; this.drag.dx = this.drag.dy = this.zoom = this.taps = this.path = this.spin = 0; return o; }
}
