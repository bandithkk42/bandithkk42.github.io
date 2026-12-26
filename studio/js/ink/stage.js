// เวทีลายเส้นอนิเมะ: คำสั่งชุดเดียวกับเวทีเดิม (prop / char / grab / camera / fpv ...) แต่วาดด้วยเส้นหมึก เงาสองโทน ฉากแบบภาพวาด
import * as THREE from 'three';
import { Stage } from '../engine/stage.js';
import { InkPass } from './ink.js';
import { inkU, tag, newRegion } from './toon.js';
import { InkChar } from './char.js';
import { CAST, dressFor } from './cast.js';
import { INKSETS } from './sets.js';
import { dressSet, setWindows } from './world.js';
import { inkify, smoothNode, loadFoodTex } from './goods.js';
import { InkFX } from './fx.js';
import { InkFood } from './food.js';
import { INKGRIPS } from './grips.js';

const { Vector3 } = THREE;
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

  async load(o, onStep) { await super.load({ ...o, models: [] }, onStep); await loadFoodTex(this.assets); const M = await Promise.all((o.models ?? []).map(m => this.assets.model(m).then(g => { onStep?.(); return g; }))); for (const g of M) inkify(g.scene); return this; }
  files({ sets = [], chars = {}, models = [] }) { return [...new Set([...models, ...Object.entries(chars).map(([k, c]) => (CAST[c] ?? CAST[k]).model), ...sets.map(s => INKSETS[s].model)])]; }
  async loadChar(k, file) { const spec = CAST[file] ?? CAST[k]; const g = await this.assets.model(spec.model); const c = new InkChar(g, k, dressFor(spec)); c.th = spec.th; return c; }
  async loadSet(name) {
    const def = INKSETS[name], g = await this.assets.model(def.model), set = { def, name, group: new THREE.Group(), nodes: {}, dress: new THREE.Group() }; set.group.add(g.scene, set.dress);
    g.scene.traverse(o => { if (o.name && !(o.name in set.nodes)) set.nodes[o.name] = { n: o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), v: o.visible }; });
    set.mats = await dressSet(g.scene, this.assets.base); set.group.visible = false; this.scene.add(set.group); this.sets[name] = set;
  }

  begin(t) {
    super.begin(t); Object.assign(this.R.look, defaults()); this.cam.near = .03; this.cam.far = 40; this.winOn = null;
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
  /** ทิศแสงของช็อตนี้ (ให้เงาบนหน้า/มือสวยตามมุมกล้อง) */
  light(d) { this.mood = { ...this.mood, sunD: d }; return this; }
  /** ลายแดดบนฉาก: แรง ขนาด เลื่อน */
  sunSpots(k, scale, x, z) { inkU.uGobo.value.set(k, scale ?? inkU.uGobo.value.y, x ?? inkU.uGobo.value.z, z ?? inkU.uGobo.value.w); return this; }
  /** สีแสงของช็อตนี้ (หน้าเตาอบ ไฟถ่าน พลบค่ำ): key = ด้านสว่าง dark = ด้านเงา */
  tone(key, dark) { inkU.uKey.value.setRGB(...key); inkU.uDark.value.setRGB(...dark); return this; }
  dim(k) { inkU.uAmbC.value.multiplyScalar(k); return this; }

  /** มุมมองบุคคลที่หนึ่ง: กล้องอยู่ตรงตา มองไปที่ look */
  fpv(ch, look, fov = 58, { up = 0, back = 0, side = 0, roll = 0, bob = 1, arms = true } = {}) {
    this.fpvOn = ch; this.fpvArms = arms; ch.p.follow = 0; const t = this.t, e = ch.eye(.012 - back, .015 + up), T = look.isVector3 ? look.toArray() : look, w = (f, s) => Math.sin(t * f + s) * .6 + Math.sin(t * f * 2.3 + s * 2.7) * .4;
    if (side) e.add(ch.dir(side, 0, 0)); e.x += w(.55, 1) * .004 * bob; e.y += w(.7, 2) * .003 * bob;
    this.cam.position.copy(e); this.cam.lookAt(T[0] + w(.5, 3) * .004 * bob, T[1], T[2] + w(.6, 4) * .004 * bob); if (roll) this.cam.rotateZ(roll); this.lens(fov); return this;
  }
  lod() { }

  finish() {
    for (const k in this.chars) {
      const c = this.chars[k], f = this.fpvOn === c; c.apply(); if (!c.visible) continue;
      for (const n in c.m) for (const o of c.m[n]) o.layers.set(f && /^(face|hair|scrunchie|hat|head)/.test(n) ? 1 : 0);
    }
    const m = this.mood, { c, r } = this.sb, D = new Vector3(...m.sunD).normalize(), s = this.L.sun, C0 = new Vector3(...c); s.target.position.copy(C0); s.position.copy(C0).addScaledVector(D, 4);
    const sc = s.shadow.camera; sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = .5; sc.far = 8; sc.updateProjectionMatrix(); s.updateMatrixWorld(); s.target.updateMatrixWorld();
    this.fx.flush(); this.scene.updateMatrixWorld(true); this.cam.updateMatrixWorld(true);
    for (const k in this.chars) if (this.chars[k].visible && this.fpvOn !== this.chars[k]) this.chars[k].drawFace(this.cam);
  }
  render() { this.beforeRender?.(this); this.R.ink.render(this.scene, this.cam, this.t, this.R.look, this.L.sun, null, this.R.overlay); this.R.tris = this.R.ink.tris; }
}
