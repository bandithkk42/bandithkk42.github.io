// เวทีลายเส้นอนิเมะ: คำสั่งชุดเดียวกับเวทีเดิม (prop / char / grab / camera / fpv ...) แต่วาดด้วยเส้นหมึก เงาสองโทน ฉากแบบภาพวาด
import * as THREE from 'three';
import { Stage } from '../engine/stage.js';
import { InkPass } from './ink.js';
import { inkU, tag, newRegion } from './toon.js';
import { InkChar } from './char.js';
import { CAST, dressFor } from './cast.js';
import { INKSETS } from './sets.js';
import { dressSet, plainSet, setWindows } from './world.js';
import { inkify, smoothNode, loadFoodTex } from './goods.js';
import { InkFX } from './fx.js';
import { InkFood } from './food.js';
import { INKGRIPS } from './grips.js';
import { Skin, Deck, conform, lowest, gapAlong } from './touch.js';
import { makeWind } from './hair.js';

const { Vector3, Quaternion } = THREE;
/** ไฟปั้นทรงเสื้อผ้า แขน มือ [ข้าง, บน, หน้า, แรง]: เฉียดผิวจากข้างบนเยื้องข้างเสมอไม่ว่ากล้องอยู่ไหน (ข้าง = ข้างเดียวกับแสงหลักของช็อต) */
const BODY_LIGHT = [.62, .72, .20, 1];
const lerp = (a, b, k) => a + (b - a) * k, EXTRA = { saturation: 1.03, contrast: 1.02, exposure: 1, vignette: .16, fade: 0, fadeColor: [0, 0, 0], flash: 0, iris: 1, irisX: .5, irisY: .5, irisColor: [0, 0, 0], grain: 0, tint: [1, 1, 1], focus: 1, aperture: 0, maxCoc: 0 };
const defaults = () => ({ ...InkPass.defaults(), ...EXTRA });

const LEAFY = { thyme: .004, rosemary: .004, herbs: .006, herbs2: .006 };      // พืชใบฝอย: ขนาดใบ (เมตร)
export class InkStage extends Stage {
  constructor(R, assets) {
    super(R, assets); this.isInk = true; this.grips = INKGRIPS;
    R.ink = new InkPass(R); R.ink.fxScene = this.fx.scene; const w = R.w, h = R.h; if (w) { R.w = 0; R.setSize(w, h); }
    for (const k of ['rtScene', 'rtAO', 'rtAO2', 'rtC', 'rtD', 'rtF']) R[k]?.dispose(); R.bl?.forEach(b => { b.a.dispose(); b.b.dispose(); });
    for (const k of ['fill', 'back']) this.scene.remove(this.L[k], this.L[k].target); this.scene.remove(this.lamp);
    const s = this.L.sun; s.shadow.mapSize.set(4096, 4096); s.shadow.bias = 0; s.shadow.normalBias = 0; s.shadow.radius = 1; s.shadow.camera.layers.enable(1);
    R.look = defaults();
  }
  prop(name, key = name) {
    if (this.items[key]?.name !== name) { const n = this.assets.lib[name]; if (n) smoothNode(n); } const p = super.prop(name, key);
    if (!p.rid) { p.rid = newRegion(); p.o.traverse(o => { if (o.isMesh) tag(o, p.rid, LEAFY[name]); }); } return p;      // รหัสชิ้นหายไปตอนก๊อปปี้โมเดล: ผูกใหม่ชิ้นละรหัส ของที่แตะกันจะได้มีเส้นขอบครบ
  }
  makeFX() { return new InkFX(this); }
  makeFood() { return new InkFood(this); }

  async load(o, onStep) { await super.load({ ...o, models: [] }, onStep); if (o.models?.length) await loadFoodTex(this.assets); const M = await Promise.all((o.models ?? []).map(m => this.assets.model(m).then(g => { onStep?.(); return g; }))); for (const g of M) inkify(g.scene); return this; }
  files({ sets = [], chars = {}, models = [] }) { return [...new Set([...models, ...Object.entries(chars).map(([k, c]) => (CAST[c] ?? CAST[k]).model), ...sets.map(s => INKSETS[s].model).filter(Boolean)])]; }
  async loadChar(k, file) { const spec = CAST[file] ?? CAST[k]; const g = await this.assets.model(spec.model); const c = new InkChar(g, k, dressFor(spec)); c.th = spec.th; return c; }
  async loadSet(name) {
    const def = INKSETS[name], set = { def, name, group: new THREE.Group(), nodes: {}, dress: new THREE.Group() }; if (!def.model) { set.group.add(plainSet(def)); set.group.visible = false; this.scene.add(set.group); this.sets[name] = set; return; }
    const g = await this.assets.model(def.model); set.group.add(g.scene, set.dress);
    g.scene.traverse(o => { if (o.name && !(o.name in set.nodes)) set.nodes[o.name] = { n: o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), v: o.visible }; });
    set.mats = await dressSet(g.scene, this.assets.base); set.group.visible = false; this.scene.add(set.group); this.sets[name] = set;
  }

  begin(t) {
    super.begin(t); Object.assign(this.R.look, defaults()); this.cam.near = .03; this.cam.far = 40; this.winOn = null; this.air = null;
  }
  use(name, mood = 'day', mood2, k = 0) {
    const s = this.set = this.sets[name]; s.group.visible = true; s.dirty = true;
    const A = s.def.moods[mood], B = mood2 ? s.def.moods[mood2] : A, m = this.mood = {};
    for (const q in A) m[q] = typeof A[q] === 'number' ? lerp(A[q], B[q], k) : Array.isArray(A[q]) && typeof A[q][0] === 'number' ? A[q].map((x, i) => lerp(x, B[q][i], k)) : (k < .5 ? A[q] : B[q]);
    const c = (u, v) => inkU[u].value.setRGB(...v); c('uKey', m.key); c('uDark', m.dark); c('uSunC', m.sunC); c('uAmbC', m.amb.map(x => x * m.lmI)); inkU.uShAmb.value = m.shAmb; inkU.uWinD.value.set(...m.winD).normalize(); inkU.uGobo.value.set(...m.gobo); setWindows(m.win);
    this.scene.background = null; this.R.gl.setClearColor(new THREE.Color(...m.bg), 0);
    Object.assign(this.R.look, m.look); this.shadowBox(m.shadow.c, m.shadow.r); return s;
  }
  clock() { }
  /** ทิศแสงของช็อตนี้ (ให้เงาบนหน้า/มือสวยตามมุมกล้อง)  side = เงาบนเสื้อผ้ามาจากข้างไหนของจอ (-1 ซ้าย, 1 ขวา; ไม่ใส่ = ข้างเดียวกับแสงหลัก) ใส่เมื่อแสงหลักส่องมาจากหลังกล้อง */
  light(d, side) { this.mood = { ...this.mood, sunD: d, side }; return this; }
  /** ลายแดดบนฉาก: แรง ขนาด เลื่อน */
  sunSpots(k, scale, x, z) { inkU.uGobo.value.set(k, scale ?? inkU.uGobo.value.y, x ?? inkU.uGobo.value.z, z ?? inkU.uGobo.value.w); return this; }
  /** สีแสงของช็อตนี้ (หน้าเตาอบ ไฟถ่าน พลบค่ำ): key = ด้านสว่าง dark = ด้านเงา */
  tone(key, dark) { inkU.uKey.value.setRGB(...key); inkU.uDark.value.setRGB(...dark); return this; }
  dim(k) { inkU.uAmbC.value.multiplyScalar(k); return this; }
  /** ลมที่พัดผมยาว: v = ความเร็วลม [x, y, z] เมตร/วินาที (1 แผ่ว, 2.5 ผมปลิว, 4 แรง) เปลี่ยนตามเวลาได้  o = { gust กระโชก 0-1, wave เป็นลอน 0-1 }  ไม่สั่ง = ลมประจำฉาก (js/ink/sets.js: wind) หรืออากาศนิ่ง */
  wind(v, o) { this.air = makeWind(v, o); return this; }
  /** ท่าทางของคนผมยาวตอนนี้ (หลังวางท่าแล้ว ยังไม่วาด) ให้ผู้กำกับเอาไปคิดการพลิ้ว: { ชื่อ: ข้อมูลของ Mane.drive } */
  drives() { const o = {}, L = Object.keys(this.chars).filter(k => this.chars[k].mane && this.chars[k].visible); if (!L.length) return o; for (const k of L) this.chars[k].apply(); const W = this.air ?? makeWind(this.set?.def.wind); for (const k of L) o[k] = this.chars[k].mane.drive(W, this.t); return o; }

  /** มุมมองบุคคลที่หนึ่ง: กล้องอยู่ตรงตา มองไปที่ look */
  fpv(ch, look, fov = 58, { up = 0, back = 0, side = 0, roll = 0, bob = 1, arms = true } = {}) {
    this.fpvOn = ch; this.fpvArms = arms; ch.p.follow = 0; const t = this.t, e = ch.eye(.012 - back, .015 + up), T = look.isVector3 ? look.toArray() : look, w = (f, s) => Math.sin(t * f + s) * .6 + Math.sin(t * f * 2.3 + s * 2.7) * .4;
    if (side) e.add(ch.dir(side, 0, 0)); e.x += w(.55, 1) * .004 * bob; e.y += w(.7, 2) * .003 * bob;
    this.cam.position.copy(e); this.cam.lookAt(T[0] + w(.5, 3) * .004 * bob, T[1], T[2] + w(.6, 4) * .004 * bob); if (roll) this.cam.rotateZ(roll); this.lens(fov); return this;
  }
  lod() { }

  /** ผิวของพร็อพในเฟรมนี้ (ใช้ซ้ำทั้งเฟรม) */
  skin(o, thin) { const k = o.o ?? o.m ?? o; let s = this.skins.get(k); if (!s) { k.updateWorldMatrix?.(true, true); this.skins.set(k, s = new Skin(o, { thin })); } return s; }
  /** ผิวจริงของพร็อพตรงจุดที่ยิงไป (เรียกหลังวางพร็อพแล้ว): hit(เนื้อ, [จากจุด], [ผ่านจุด]) -> { p จุดบนผิว, n ทิศตั้งฉากผิว } หรือ null  ใช้วางปลายแปรง ปลายมีด ที่คีบ ให้แตะพอดี */
  hit(o, a, b) { const k = o.o ?? o.m ?? o, A = new Vector3(...a), B = new Vector3(...b); k.updateWorldMatrix?.(true, true); B.sub(A); return new Skin(o).ray(A, B, B.length() * 1.5); }
  /** ความสูงผิวบนของพร็อพที่ (x, z) ในโลก; ไม่มีของตรงนั้น = base */
  topOf(o, x, z, base = null) { const h = this.hit(o, [x, 3, z], [x, 0, z]); return h ? h.p.y : base; }
  /** วางพร็อพ (หลัง at/rot/size) ให้จุดต่ำสุดแตะความสูง y พอดี เช่น sit(เนื้อ, BT) */
  sit(o, y, press = .0004) { const k = o.o ?? o; k.updateWorldMatrix(true, true); const g = -lowest(new Skin(o)) - y + press; k.position.y -= g / (k.parent && k.parent !== this.propsG ? k.parent.getWorldScale(new Vector3()).y : 1); return o; }
  /** หย่อนพร็อพลงตามทิศ dir จนแตะของชิ้นอื่นพอดี (จมอยู่ก็ดันขึ้น)  on = พร็อพหรือหลายชิ้น  จำผลไว้ตามท่าที่วาง จึงไม่คำนวณซ้ำทุกเฟรม */
  settle(o, on, { dir = [0, -1, 0], reach = .08, press = .0004, max = .06 } = {}) {
    const L = [on].flat(), k = o.o; k.updateWorldMatrix(true, true); for (const q of L) q.o.updateWorldMatrix(true, true); const inv = k.matrixWorld.clone().invert(), key = dir.join() + L.map(q => q.name + inv.clone().multiply(q.o.matrixWorld).elements.map(x => x.toFixed(4)).join()).join('|') + Object.values(o.nodes).map(r => r.n.rotation.y.toFixed(3)).join(), M = o.rest ??= new Map(), D = new Vector3(...dir).normalize();
    let g = M.get(key); if (g === undefined) { const a = new Skin(o); g = null; for (const q of L) { const x = gapAlong(a, new Skin(q), D, reach); if (x !== null && (g === null || x < g)) g = x; } if (M.size > 400) M.clear(); M.set(key, g); } if (g === null || Math.abs(g) > max) return o; const mv = D.clone().multiplyScalar(g + press); if (k.parent && k.parent !== this.propsG) mv.applyQuaternion(k.parent.getWorldQuaternion(new Quaternion()).invert()).divide(k.parent.getWorldScale(new Vector3())); k.position.add(mv); k.updateWorldMatrix(false, true); return o;
  }
  /** โต๊ะ เคาน์เตอร์ และเขียงที่วางอยู่: มือทุกข้างห้ามจม */
  solids() { const L = [...(this.set?.def.decks ?? []).map(d => d.sk ??= new Deck(d))], b = this.items.slab; if (b?.o.visible) L.push(this.skin(b)); return L; }
  /** hand({ touch }) -> รายการผิวที่นิ้วต้องแตะ:  touch = พร็อพ | 'deck' (โต๊ะ/เขียง) | { on: พร็อพ/รายการ, k แรง 0-1, reach เอื้อมไกลสุด, palm ฝ่ามือแตะด้วย (ดูดลงจากไม่เกินครึ่งของ fall), fingers: ['index', ...], drape ให้ทั้งนิ้วพาดตามผิวแค่ไหน 0-1, thin แผ่นบาง } | [หลายอย่าง] */
  #touchList(T, w, solids, out) { if (!T || w <= .001) return out; for (const q of [T].flat()) { const o = q.on ? q : { on: q }; for (const p of [o.on].flat()) for (const s of p === 'deck' ? solids : [p.at && !p.o ? p : this.skin(p, o.thin)]) out.push({ at: (a, b) => s.at(a, b), k: (o.k ?? 1) * w, reach: o.reach ?? .030, palm: o.palm ?? 0, fall: o.fall, drape: o.drape ?? (p === 'deck' ? .15 : 1), fingers: o.fingers }); } return out; }
  /** ของอื่น ๆ ที่อยู่ใกล้มือ: นิ้วหลบไม่ให้จม (ยกเว้นของที่จับอยู่ ของที่สวม และผ้า; hand({ through: พร็อพ }) = ชิ้นนี้ทะลุได้) */
  #around(c, G, held) {
    const L = [], p = new Vector3(.085 * c.p.scale, 0, 0).applyQuaternion(G.q).add(G.w); for (const k in this.items) { const q = this.items[k]; if (!q.o.visible || held.has(q) || q.o.parent !== this.propsG || /^(mitt|napkin|towel|slab|coals|sauce|eggwash|decal)/.test(q.name)) continue; q.span ??= new THREE.Box3().setFromObject(q.o).getSize(new Vector3()).length(); if (q.o.getWorldPosition(new Vector3()).distanceTo(p) > q.span + .12) continue; const s = this.skin(q); if (s.L.some(x => x.box.distanceToPoint(p) < .115)) L.push(s); } return L;
  }
  /** รอบสอง: ของทุกชิ้นอยู่ที่แล้ว ให้มือแนบผิวจริง  note(ตัวละคร, ข้าง, [นิ้ว 4x3, โป้ง 4, ข้อมือ xyz] ที่ต้องขยับ) = แค่จดผลไว้ ไม่ขยับมือ */
  #touchAll(note) {
    const solids = this.solids(); for (const k in this.chars) {
      const c = this.chars[k], P = c.p; if (!c.visible || !c.balls || !['L', 'R'].some(s => P[s].ik && !P[s].free && P[s].pose !== 'mitt')) continue;
      c.touching = (s, a, G, fing) => {
        if (!a.ik || a.free || a.pose === 'mitt' || a.lock) return null; const m = a.mix?.k ?? 1, on = this.#touchList(a.touch, m, solids, a.mix ? this.#touchList(a.mix.from.touch, 1 - m, solids, []) : []), held = new Set([a.touch, a.mix?.from.touch, a.through, a.mix?.from.through].flat().flatMap(q => q ? [q.on ?? q].flat() : []));
        const o = conform(c, s, G.w, G.q, fing, on, solids, { around: this.#around(c, G, held) }); if (!note) return o; note(k, s, [...o.P.f.flatMap((x, i) => x.map((v, j) => v - fing.f[i][j])), ...o.P.th.map((v, j) => v - fing.th[j]), o.w.x - G.w.x, o.w.y - G.w.y, o.w.z - G.w.z]); return null;
      };
      c.apply(); c.touching = null;
    }
  }
  /** ผู้กำกับขอดู (ยังไม่วาด): ที่ท่าทางตอนนี้ มือแต่ละข้างต้องขยับจากท่าที่สั่งเท่าไรจึงแนบของพอดี */
  probe() { const out = {}; for (const k in this.chars) this.chars[k].apply(); this.scene.updateMatrixWorld(true); this.skins = new Map(); if (!this.loose) this.#touchAll((k, s, v) => ((out[k] ??= {})[s] = v)); return out; }
  finish() {
    for (const k in this.chars) {
      const c = this.chars[k], f = this.fpvOn === c, gl = this.glide?.[k]; if (gl) c.touching = (s, a, G, fing) => { const v = gl[s]; return !v || a.pose === 'mitt' || a.lock ? null : { P: { f: fing.f.map((x, i) => x.map((q, j) => q + v[i * 3 + j])), th: fing.th.map((q, j) => q + v[12 + j]), sp: fing.sp }, w: G.w.clone().add(new Vector3(v[16], v[17], v[18])) }; };      // ผู้กำกับเฉลี่ยผลของเวลาใกล้ ๆ ไว้ให้แล้ว นิ้วจึงลื่น
      c.apply(); c.touching = null; if (!c.visible) continue;
      for (const n in c.m) for (const o of c.m[n]) o.layers.set(f && /^(face|hair|scrunchie|hat|head)/.test(n) ? 1 : 0);
    }
    this.scene.updateMatrixWorld(true); this.skins = new Map(); if (!this.loose && !this.glide) this.#touchAll();
    for (const k in this.chars) { const c = this.chars[k]; if (!c.mane || !c.visible) continue; const X = this.manes?.[k]; if (X) c.mane.draw(X); else c.mane.live(this.air ?? makeWind(this.set?.def.wind), this.t); }      // ผมพลิ้ว: ผู้กำกับคิดไว้ให้แล้ว หรือเดินตามเวลาจริง
    const m = this.mood, { c, r } = this.sb, D = new Vector3(...m.sunD).normalize(), s = this.L.sun, C0 = new Vector3(...c); s.target.position.copy(C0); s.position.copy(C0).addScaledVector(D, 4);
    const sc = s.shadow.camera; sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = .5; sc.far = 8; sc.updateProjectionMatrix(); s.updateMatrixWorld(); s.target.updateMatrixWorld();
    this.fx.flush(); this.scene.updateMatrixWorld(true); this.cam.updateMatrixWorld(true);
    const [bx, by, bz, bk] = BODY_LIGHT, E = this.cam.matrixWorld.elements, sx = D.x * E[0] + D.y * E[1] + D.z * E[2]; inkU.uBody.value.set(bx * (m.side ?? Math.max(-1, Math.min(1, sx * 3))), by, bz, bk);
    for (const k in this.chars) if (this.chars[k].visible && this.fpvOn !== this.chars[k]) this.chars[k].drawFace(this.cam);
  }
  render() { this.beforeRender?.(this); this.R.ink.render(this.scene, this.cam, this.t, this.R.look, this.L.sun, null, this.R.overlay); this.R.tris = this.R.ink.tris; }
}
