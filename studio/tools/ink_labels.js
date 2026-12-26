// วาดป้ายขวดโหลภาษาไทย 4x4 ช่อง (รันผ่าน devserver: curl -s localhost:8123/__img --data-binary @tools/ink_labels.js -o assets/textures/ink_labels.png)
const { loadFonts } = await import(location.origin + '/js/engine/fonts.js'); await loadFonts();
const N = 256, c = document.createElement('canvas'); c.width = c.height = N * 4; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
const L = [['พริกแห้ง', '#f7ecd2', '#b3262c', 'chili'], ['เกลือ', '#eef3f4', '#27547f', 'star'], ['น้ำตาล', '#fbe9c0', '#8a4a1d', 'cane'], ['พริกไทย', '#efe6d4', '#33302e', 'dots'],
  ['น้ำปลา', '#fff3cf', '#c0392b', 'fish'], ['ซีอิ๊ว', '#c9302c', '#ffe9a8', 'bean'], ['กระเทียม', '#eef0dc', '#4b6b35', 'garlic'], ['งาขาว', '#f4ead6', '#8c6a3c', 'dots'],
  ['ถั่วลิสง', '#f8dfae', '#9a5b25', 'bean'], ['กะปิ', '#7b2d4b', '#fbe3d0', 'fish'], ['น้ำผึ้ง', '#ffd873', '#7a4a10', 'hex'], ['ขมิ้น', '#f4b63f', '#5b3410', 'leaf'],
  ['ใบชา', '#dfe8c4', '#2f5a33', 'leaf'], ['มะขาม', '#ecd2a8', '#6b3a1e', 'bean'], ['แป้ง', '#f8f3ea', '#3f6f8f', 'star'], ['ข้าวคั่ว', '#f3e0b8', '#a4471f', 'dots']];
const icon = (k, x, y, s, col) => { g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = col; g.lineWidth = s * .12; g.lineCap = 'round'; const P = Math.PI;
  if (k === 'chili') { for (const a of [-.5, 0, .5]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-s * .12, -s * .4); g.quadraticCurveTo(-s * .3, s * .3, s * .05, s * .8); g.quadraticCurveTo(s * .22, s * .2, s * .14, -s * .4); g.fill(); g.restore(); } g.fillStyle = '#4c7a34'; g.fillRect(-s * .22, -s * .62, s * .44, s * .24); }
  else if (k === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .3 : s * .72, a = i * P / 5 - P / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
  else if (k === 'cane') { for (const x of [-.3, 0, .3]) { g.fillRect(s * x - s * .1, -s * .7, s * .2, s * 1.4); } }
  else if (k === 'dots') { for (let i = 0; i < 9; i++) { g.beginPath(); g.arc((i % 3 - 1) * s * .42, (Math.floor(i / 3) - 1) * s * .42, s * .16, 0, 7); g.fill(); } }
  else if (k === 'fish') { g.beginPath(); g.ellipse(-s * .1, 0, s * .62, s * .34, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(s * .4, 0); g.lineTo(s * .85, -s * .35); g.lineTo(s * .85, s * .35); g.fill(); }
  else if (k === 'bean') { for (const [x, y, r] of [[-.3, -.2, .5], [.3, .1, -.4], [-.1, .45, .2]]) { g.beginPath(); g.ellipse(x * s, y * s, s * .36, s * .2, r, 0, 7); g.fill(); } }
  else if (k === 'garlic') { g.beginPath(); g.moveTo(0, -s * .8); g.bezierCurveTo(s * .1, -s * .3, s * .7, -s * .2, s * .6, s * .3); g.bezierCurveTo(s * .5, s * .7, -s * .5, s * .7, -s * .6, s * .3); g.bezierCurveTo(-s * .7, -s * .2, -s * .1, -s * .3, 0, -s * .8); g.fill(); }
  else if (k === 'hex') { for (const [x, y] of [[0, -.42], [-.36, .2], [.36, .2]]) { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x * s + Math.cos(i * P / 3) * s * .32, y * s + Math.sin(i * P / 3) * s * .32); g.closePath(); g.stroke(); } }
  else { for (const a of [-.7, 0, .7]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, s * .5); g.quadraticCurveTo(-s * .36, -s * .1, 0, -s * .8); g.quadraticCurveTo(s * .36, -s * .1, 0, s * .5); g.fill(); g.restore(); } }
  g.restore(); };
L.forEach(([t, bg, fg, ic], i) => { const x = (i % 4) * N, y = Math.floor(i / 4) * N; g.save(); g.translate(x, y); g.fillStyle = bg; g.fillRect(0, 0, N, N); g.strokeStyle = fg; g.lineWidth = 9; g.strokeRect(12, 12, N - 24, N - 24); g.lineWidth = 3; g.strokeRect(24, 24, N - 48, N - 48);
  if (i % 3 === 1) { g.fillStyle = fg; g.fillRect(12, N * .52, N - 24, N * .34); g.fillStyle = bg; } else g.fillStyle = fg;
  let fs = 78; g.font = `700 ${fs}px Mitr`; while (g.measureText(t).width > N - 62) g.font = `700 ${--fs}px Mitr`; g.fillText(t, N / 2, N * .70); icon(ic, N / 2, N * .32, 40, fg); g.fillStyle = 'rgba(120,80,40,.10)'; for (let k = 0; k < 14; k++) g.fillRect((k * 71) % N, (k * 131) % N, 40, 3); g.restore(); });
return c.toDataURL('image/png');
