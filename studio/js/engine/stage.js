// เวที: ฉาก + ไฟ + ตัวละคร + พร็อพ  ทุกเฟรมเริ่มจากศูนย์ (begin) แล้วสั่งใหม่ (finish)
import * as THREE from 'three';
import { shared, styleMaterial } from './core.js';
import { FX } from './fx.js';
import { Character, GRIP } from './character.js';
import { arr, clamp, lerp, wob, E } from './util.js';
import { Food } from './food.js';
import { GRIPS } from '../grips.js';
import { loadFonts } from './fonts.js';
import { SETS } from '../sets.js';

const { Vector3, Quaternion, Euler, Matrix4 } = THREE;

/** พร็อพหนึ่งชิ้น สั่งต่อกันได้: s.prop('knife').at(x,y,z).rot(x,y,z) */
export class Prop {
  constructor(o, home, name) { this.o = o; this.home = home; this.name = name; this.nodes = {}; o.traverse(n => { if (n !== o && n.name) this.nodes[n.name] ??= { n, p: n.position.clone(), q: n.quaternion.clone(), s: n.scale.clone(), v: n.visible }; }); }
  reset() {
    const o = this.o; if (o.parent !== this.home) this.home.add(o);
    o.visible = false; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    for (const k in this.nodes) { const r = this.nodes[k]; r.n.position.copy(r.p); r.n.quaternion.copy(r.q); r.n.scale.copy(r.s); r.n.visible = r.v; }
    if (this.hid) { for (const n of this.hid) n.visible = true; this.hid.length = 0; }
    if (this.shp) { for (const n of this.shp) n.morphTargetInfluences.fill(0); this.shp = null; }
    if (this.onReset) this.onReset(this);
  }
  at(x, y, z) { if (Array.isArray(x)) [x, y, z] = x; else if (x.isVector3) ({ x, y, z } = x); this.o.visible = true; this.o.position.set(x, y, z); return this; }
  rot(x = 0, y = 0, z = 0, order = 'YXZ') { this.o.rotation.set(x, y, z, order); return this; }
  quat(q) { Array.isArray(q) ? this.o.quaternion.fromArray(q) : this.o.quaternion.copy(q); return this; }
  size(k, y, z) { this.o.scale.set(k, y ?? k, z ?? k); return this; }
  show(v = true) { this.o.visible = v; return this; }
  /** ปรับรูปร่างด้วย shape key ที่ปั้นไว้: prop.shape({ curl1: .5 }) (คืนรูปเดิมเองทุกเฟรม) */
  shape(o) { const M = this.shp ??= []; this.o.traverse(n => { const d = n.morphTargetDictionary; if (!d) return; for (const k in o) if (k in d) n.morphTargetInfluences[d[k]] = o[k]; if (!M.includes(n)) M.push(n); }); return this; }
  /** ซ่อนชิ้นส่วนตามชื่อวัสดุ เช่น กระดาษห่อเนย: S.prop('butter').hide(/foil/) */
  hide(re) { this.hid ??= []; this.o.traverse(n => { if (n.isMesh && n.visible && re.test([n.material].flat()[0].name)) { n.visible = false; this.hid.push(n); } }); return this; }
  node(n) { const r = this.nodes[n]; if (!r) throw new Error(`${this.name} ไม่มีชิ้นส่วน ${n}`); return r.n; }
  /** จุดในพร็อพ -> โลก */
  world(x, y, z) { this.o.updateWorldMatrix(true, false); return new Vector3(x, y, z).applyMatrix4(this.o.matrixWorld); }
  dir(x, y, z) { this.o.updateWorldMatrix(true, false); return new Vector3(x, y, z).transformDirection(this.o.matrixWorld); }
  mats(fn) { this.o.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(fn); }); return this; }
}

export class Stage {
  constructor(R, assets) {
    this.R = R; this.assets = assets;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 9 / 16, .02, 120);
    this.cam.rotation.order = 'YXZ';
    const L = this.L = { sun: new THREE.DirectionalLight(0xffffff, 3), fill: new THREE.DirectionalLight(0xffffff, .5), back: new THREE.DirectionalLight(0xffffff, .5) };
    const s = L.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0006; s.shadow.normalBias = .012; s.shadow.radius = 5;
    for (const k in L) this.scene.add(L[k], L[k].target);
    this.lamp = new THREE.PointLight(0xffc27a, 0, 4, 1.6); this.scene.add(this.lamp);
    this.propsG = new THREE.Group(); this.scene.add(this.propsG);
    this.items = {}; this.chars = {}; this.sets = {};
    this.fx = this.makeFX(); this.grips = GRIPS;
    this.extra = [];     // วัตถุพิเศษ (แผ่นแป้งม้วน ฯลฯ) ที่มี reset()
    this.food = this.makeFood();
  }
  // ส่วนที่ลายเส้นอื่น (js/ink/stage.js) เปลี่ยนได้
  makeFX() { return new FX(this.scene); }
  makeFood() { return new Food(this); }

  async load({ sets = [], chars = {}, models = [] }, onStep = () => {}) {
    const jobs = [loadFonts()];
    const step = p => p.then(v => { onStep(); return v; });
    for (const m of models) jobs.push(step(this.assets.model(m)));
    for (const k in chars) jobs.push(step(this.loadChar(k, chars[k]).then(c => { this.chars[k] = c; this.scene.add(c.root); })));
    for (const n of sets) jobs.push(step(this.loadSet(n)));
    this.jobs = jobs.length;
    await Promise.all(jobs);
    return this;
  }

  /** ไฟล์โมเดลที่ตอนนี้ต้องโหลด (ใช้คิดแถบโหลด) */
  files({ sets = [], chars = {}, models = [] }) { return [...new Set([...models, ...Object.values(chars).map(c => 'char_' + c), ...sets.flatMap(s => [SETS[s].model, ...(SETS[s].needs ?? [])])])]; }
  /** ตัวเอกของตอน (มุมกล้องสำเร็จรูปจะตามคนนี้) */
  get lead() { return this.leadName ?? (this.chars.chef ? 'chef' : Object.keys(this.chars)[0]); }
  loadChar(k, file) { return this.assets.character(file); }
  async loadSet(name) {
    const def = SETS[name];
    const [g] = await Promise.all([def.model, ...(def.needs ?? [])].map(m => this.assets.model(m))), set = { def, name, group: new THREE.Group(), nodes: {}, maps: {}, envs: {}, lm: [], sky: {}, glow: [], dress: new THREE.Group() };
    set.group.add(g.scene, set.dress);
    const keys = new Set();
    g.scene.traverse(o => {
      if (o.name && !(o.name in set.nodes)) set.nodes[o.name] = { n: o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), v: o.visible };
      if (!o.isMesh) return;
      const nm = o.name + '|' + (o.parent?.name ?? ''), lk = nm.match(/lm([A-Z])/)?.[0];
      if (lk && o.geometry.attributes.uv1) { keys.add(lk); o.material = this.#lmMat(set, o.material, lk); o.receiveShadow = true; }
      if (/(^|\|)(sky|glass|noshadow)/.test(nm)) o.castShadow = false;
      if (/(^|\|)glass/.test(nm)) o.renderOrder = 8;
      const sk = nm.match(/sky_(day|night)/)?.[1];
      if (sk) {
        o.material = new THREE.MeshBasicMaterial({ map: o.material.emissiveMap ?? o.material.map, side: THREE.DoubleSide, fog: false, transparent: sk === 'night', depthWrite: false });
        o.receiveShadow = false; o.renderOrder = sk === 'night' ? -9 : -10; set.sky[sk] = o;
      }
      if (/bulb|glow/.test(o.material.name)) { if (!set.glow.includes(o.material)) { o.material.userData.e0 = 1; set.glow.push(o.material); } }
    });
    if (def.dress) this.dress(set, def.dress);
    const moods = Object.values(def.moods);
    await Promise.all([...new Set(moods.map(m => m.env))].map(async e => { set.envs[e] = await this.assets.environment(e).catch(() => { console.warn('ยังไม่มีแสงรอบฉาก', e); return null; }); }));
    await Promise.all([...new Set(moods.map(m => m.lightmap).filter(Boolean))].map(async e => { const M = set.maps[e] = {}; await Promise.all([...keys].map(async k => { M[k] = await this.assets.lightmap(`lm_${e}_${k}`).catch(() => { console.warn('ยังไม่มี lightmap', e, k); return null; }); })); }));
    set.group.visible = false; this.scene.add(set.group); this.sets[name] = set;
  }
  #lmMat(set, m, key) {
    set.cache ??= new Map();
    const id = m.uuid + key; if (set.cache.has(id)) return set.cache.get(id);
    const c = m.clone(), u = { uLm2: { value: null }, uLmMix: { value: 0 } };
    c.userData = {}; c.defines = { ...m.defines, USE_LM2: '' };
    const extra = sh => { Object.assign(sh.uniforms, u); }; extra.key = 'lm2'; styleMaterial(c, extra);
    set.lm.push({ m: c, key, u }); set.cache.set(id, c); return c;
  }
  /** วางของตกแต่งจำนวนมากแบบ instance: [ชื่อ, x, y, z, หมุนY, ขนาด, หมุนX, หมุนZ, หมุนรอบตัวเอง]
      แบ่งเป็นกลุ่มตามตำแหน่ง (นอกจอไม่ต้องวาด) และสลับเป็นโมเดลเบาเมื่ออยู่ไกลกล้อง */
  dress(set, list) {
    const by = {}; for (const d of list) (by[`${d[0]}|${Math.round(d[1] / 2.6)}|${Math.round(d[3] / 3.3)}`] ??= []).push(d);
    const M = new Matrix4(), Q = new Quaternion(), Q2 = new Quaternion(), Eu = new Euler(), UP = new Vector3(0, 1, 0), low = {}; set.lod = [];
    for (const n in this.assets.gltf) if (n.endsWith('_lo')) for (const c of this.assets.gltf[n].scene.children) low[c.name] = c;
    for (const k in by) {
      const n = k.split('|')[0], src = this.assets.lib[n]; if (!src) { console.warn('ไม่มีของตกแต่ง', n); continue; }
      src.updateMatrixWorld(true); const inv = new Matrix4().compose(src.position, src.quaternion, src.scale).premultiply(src.parent ? src.parent.matrixWorld : new Matrix4()).invert();
      const lo = []; low[n]?.traverse(o => { if (o.isMesh) lo.push(o); }); const hi = []; src.traverse(o => { if (o.isMesh) hi.push(o); });
      hi.forEach((o, j) => {
        const q = new THREE.InstancedMesh(o.geometry, o.material, by[k].length), L = inv.clone().multiply(o.matrixWorld);
        by[k].forEach((d, i) => { const [, x, y, z, ry = 0, s = 1, rx = 0, rz = 0, own = 0] = d; q.setMatrixAt(i, M.compose(new Vector3(x, y, z), Q.setFromEuler(Eu.set(rx, ry, rz, 'YXZ')).multiply(Q2.setFromAxisAngle(UP, own)), new Vector3(s, s, s)).multiply(L)); });
        q.castShadow = !/glass/.test(o.name); q.receiveShadow = true; q.computeBoundingSphere(); q.name = 'dress_' + n; set.dress.add(q);
        const g = lo.length === hi.length ? (lo.find(x => x.material.name === o.material.name) ?? lo[j]).geometry : null; if (g) set.lod.push({ q, hi: o.geometry, lo: g, c: q.boundingSphere.center, r: q.boundingSphere.radius });
      });
    }
  }
  /** เลือกโมเดลละเอียด/เบาตามขนาดบนจอ */
  lod() {
    const k = 2 * Math.tan(this.cam.fov * Math.PI / 360) * (this.lodAt ?? 3.4);
    for (const s of this.set.lod ?? []) s.q.geometry = Math.max(.05, s.c.distanceTo(this.cam.position) - s.r) * k > 3.4 ? s.lo : s.hi;
  }

  /** เริ่มเฟรม */
  begin(t) {
    this.t = t; this.speed = 1;      // speed = ความเร็วของท่าในฉากนี้ (ผู้กำกับตั้งให้)
    for (const k in this.items) this.items[k].reset();
    for (const k in this.chars) { this.chars[k].reset(t); this.chars[k].visible = false; if (this.chars[k].defaults) this.chars[k].defaults(this.chars[k]); }
    for (const k in this.sets) { const s = this.sets[k]; if (!s.group.visible && !s.dirty) continue; for (const n in s.nodes) { const r = s.nodes[n]; r.n.position.copy(r.p); r.n.quaternion.copy(r.q); r.n.scale.copy(r.s); r.n.visible = r.v; } s.group.visible = false; s.dirty = false; }
    for (const e of this.extra) e.reset();
    this.fx.reset();
    this.held = []; this.fpvOn = false; this.shake = 0;
    this.lamp.intensity = 0; this.lamp.position.set(0, 1.5, 0); this.lamp.color.set(0xffc27a); this.lamp.distance = 4;
    const L = this.R.look, d = this.R.constructor.defaults(); for (const k in d) L[k] = d[k]; L.aoRadius = .12;
    this.cam.near = .02; this.cam.far = 120; this.cam.up.set(0, 1, 0);
    this.ov = null;
  }

  /** เลือกฉากและบรรยากาศแสง; mix = ผสมไปอีก mood */
  use(name, mood, mood2, k = 0) {
    const s = this.set = this.sets[name]; s.group.visible = true; s.dirty = true;
    const A = { ...MOOD, ...s.def.moods[mood] }, B = mood2 ? { ...MOOD, ...s.def.moods[mood2] } : A;
    const m = this.mood = {}; for (const q in A) m[q] = typeof A[q] === 'number' && typeof B[q] === 'number' ? lerp(A[q], B[q], k) : Array.isArray(A[q]) && typeof A[q][0] === 'number' ? A[q].map((x, i) => lerp(x, B[q][i], k)) : (k < .5 ? A[q] : B[q]);
    this.scene.environment = s.envs[m.env]; this.scene.environmentIntensity = m.envI;
    this.scene.background = new THREE.Color(...m.bg);
    this.scene.fog = m.fog ? new THREE.Fog(new THREE.Color(...m.fogColor), m.fog[0], m.fog[1]) : null;
    shared.uAmbTint.value.setRGB(...m.amb); shared.uRim.value.setRGB(...m.rim); shared.uSkin.value.set(...m.skin);
    this.L.sun.color.setRGB(...m.sunC); this.L.sun.intensity = m.sunI; this.L.fill.color.setRGB(...m.fillC); this.L.fill.intensity = m.fillI; this.L.back.color.setRGB(...m.backC); this.L.back.intensity = m.backI;
    const la = s.maps[A.lightmap], lb = s.maps[B.lightmap] ?? la;
    for (const { m: c, key, u } of s.lm) {
      const t = la?.[key]; if (t && c.lightMap !== t) { const had = !!c.lightMap; c.lightMap = t; if (!had) c.needsUpdate = true; }
      u.uLm2.value = lb?.[key] ?? t; u.uLmMix.value = lb === la ? 0 : k * (B.lmI / Math.max(m.lmI, 1e-3)); c.lightMapIntensity = Math.PI * 4 * m.lmI; c.envMapIntensity = 1;
    }
    if (s.sky.day) { s.sky.day.material.color.setRGB(...m.skyC); s.sky.day.visible = m.night < 1; }
    if (s.sky.night) { s.sky.night.material.opacity = m.night; s.sky.night.visible = m.night > 0; }
    for (const q of s.glow) q.emissiveIntensity = /bulb/.test(q.name) ? m.bulb : 1;
    Object.assign(this.R.look, m.look);
    this.shadowBox(m.shadow.c, m.shadow.r);
    return s;
  }
  /** กรอบเงา: ศูนย์กลาง + รัศมี (ยิ่งเล็กเงายิ่งคม) */
  shadowBox(c, r) { this.sb = { c: arr(c), r }; return this; }
  sunDir(d) { this.mood.sunD = d; return this; }

  /** ตั้งนาฬิกาในฉาก (ชั่วโมงทศนิยม เช่น 15.5 = 15:30) */
  clock(h) { const n = this.set.nodes; if (!n.clock_m) return; n.clock_m.n.quaternion.copy(n.clock_m.q); n.clock_h.n.quaternion.copy(n.clock_h.q); n.clock_m.n.rotateZ(-(h % 1) * Math.PI * 2); n.clock_h.n.rotateZ(-(h % 12) / 12 * Math.PI * 2); }

  node(n) { const r = this.set.nodes[n]; if (!r) throw new Error('ฉากไม่มีชิ้นส่วน ' + n); return r.n; }

  /** ขอใช้พร็อพ (key ไว้แยกหลายชิ้นจากโมเดลเดียว) */
  prop(name, key = name) {
    let p = this.items[key]; if (p && p.name !== name) p = this.items[key = name + '|' + key];   // ชื่อซ้ำกันคนละฉาก: แยกเป็นคนละชิ้น
    if (!p) { p = this.items[key] = new Prop(this.assets.clone(name), this.propsG, name); this.propsG.add(p.o); p.reset(); }
    p.o.visible = true; return p;
  }
  char(k) { const c = this.chars[k]; c.visible = true; return c; }

  /** ให้มือถือพร็อพ: off = ตำแหน่งในอุ้งมือ (X นิ้ว, Y หลังมือ, Z โป้ง) */
  hold(ch, side, prop, { p = [0, 0, 0], r = [0, 0, 0] } = {}) {
    const o = prop.o ?? prop; o.visible = true; ch.sockets[side].add(o); o.position.set(...p); o.rotation.set(...r, 'YXZ'); return prop;
  }
  /** กลับกัน: รู้ว่าพร็อพอยู่ไหน ให้มือตามไปจับ (ต้องเรียกก่อน finish) */
  gripOf(prop, side, { p = [0, 0, 0], r = [0, 0, 0] } = {}) {
    prop.o.updateWorldMatrix(true, false);
    const inv = new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r, 'YXZ')), new Vector3(1, 1, 1)).invert();
    const m = prop.o.matrixWorld.clone().multiply(inv), P = new Vector3(), Q = new Quaternion(), S = new Vector3(); m.decompose(P, Q, S);
    return { p: P, f: new Vector3(1, 0, 0).applyQuaternion(Q), d: new Vector3(0, -1, 0).applyQuaternion(Q) };
  }

  /** ท่าจับจากตาราง GRIPS -> ตำแหน่ง/มุมของพร็อพในซ็อกเก็ตมือ */
  #grip(side, g) {
    const k = side === 'L' ? 1 : -1, v = a => new Vector3(a[0], a[1], a[2] * k).normalize(), y = v(g.y); let z, x;
    if (g.x) { x = v(g.x); z = new Vector3().crossVectors(x, y).normalize(); } else { z = v(g.z); x = new Vector3().crossVectors(y, z).normalize(); }
    const y2 = new Vector3().crossVectors(z, x), q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y2, z)), p = new Vector3(g.p[0], g.p[1], g.p[2] * k);
    if (g.at) p.addScaledVector(z, -g.at); if (g.o) p.sub(new Vector3(...g.o).applyQuaternion(q)); return { p, q };
  }
  /** มือตามไปจับพร็อพที่ขยับเอง (สั่งตำแหน่งพร็อพก่อน):  S.grab(chef,'R',knife,'knife') ; ofs = เลื่อนจุดจับในพิกัดพร็อพ, spin = หมุนมือรอบด้ามกลม (เรเดียน), pole = ศอกชี้ไปทางไหน, elbow: 0 = ชี้ตาม pole เป๊ะ */
  grab(ch, side, prop, grip, { pose, pole, ofs, spin, elbow, touch } = {}) {
    const g = typeof grip === 'string' ? this.grips[grip] : grip, { p, q } = this.#grip(side, g); prop.o.updateWorldMatrix(true, false);
    const W = new Matrix4().compose(prop.o.getWorldPosition(new Vector3()), prop.o.getWorldQuaternion(new Quaternion()), new Vector3(1, 1, 1)); if (ofs) W.multiply(new Matrix4().makeTranslation(...ofs));
    if (spin) { const o = new Vector3(...(g.o ?? [0, 0, g.at ?? 0])), T = new Matrix4().makeTranslation(o); W.multiply(T).multiply(new Matrix4().makeRotationAxis(new Vector3(g.ax === 'x' ? 1 : 0, g.ax === 'y' ? 1 : 0, g.ax ? 0 : 1), spin)).multiply(T.invert()); }
    const m = W.multiply(new Matrix4().compose(p, q, new Vector3(1, 1, 1)).invert()), P = new Vector3(), Q = new Quaternion(), S = new Vector3(); m.decompose(P, Q, S);
    ch.hand(side, { p: P, f: new Vector3(1, 0, 0).applyQuaternion(Q), d: new Vector3(0, -1, 0).applyQuaternion(Q), pose: pose ?? g.pose, touch: touch ?? { on: prop, reach: .010 }, ...(pole ? { pole } : {}), ...(elbow !== undefined ? { elbow } : {}) }); return prop;
  }
  /** ถ้ามืออยู่ท่า g ({p,f,d}) พร็อพที่จับแบบ grip จะอยู่ตรงไหน (โลก) -> { p, q } ใช้เลื่อนพร็อพเข้าหามือ */
  poseInHand(side, g, grip) {
    const { p, q } = this.#grip(side, typeof grip === 'string' ? this.grips[grip] : grip), F = new Vector3(...arr(g.f)).normalize(), U = new Vector3(...arr(g.d)); U.addScaledVector(F, -U.dot(F)).normalize().negate();
    const m = new Matrix4().makeBasis(F, U, new Vector3().crossVectors(F, U)).setPosition(...arr(g.p)).multiply(new Matrix4().compose(p, q, new Vector3(1, 1, 1))), P = new Vector3(), Q = new Quaternion(); m.decompose(P, Q, new Vector3()); return { p: P, q: Q };
  }
  /** พร็อพติดมือ (สั่งมือแล้วพร็อพตาม) */
  carry(ch, side, prop, grip) { const g = typeof grip === 'string' ? this.grips[grip] : grip, { p, q } = this.#grip(side, g), o = prop.o; o.visible = true; ch.sockets[side].add(o); o.position.copy(p); o.quaternion.copy(q); return prop; }

  // ------------------------------------------------------------ กล้อง
  /** กล้องทั่วไป */
  camera(pos, target, fov = 40, { roll = 0, focus = null, aperture = 0, hand = .25, fovWide = null, maxCoc } = {}) {
    const c = this.cam, t = this.t, P = arr(pos), T = arr(target);
    const w = [wob(t * .55, 1), wob(t * .5, 2), wob(t * .6, 3)], d = Math.hypot(P[0] - T[0], P[1] - T[1], P[2] - T[2]), k = hand * d * .012, sh = this.shake;
    c.position.set(P[0] + w[0] * k + sh * wob(t * 19, 5) * .01, P[1] + w[1] * k + sh * wob(t * 21, 6) * .01, P[2] + w[2] * k);
    c.lookAt(T[0] + w[1] * k * .5, T[1] + w[2] * k * .5, T[2]);
    c.rotateZ(roll + w[0] * hand * .004);
    this.lens(fov, fovWide);
    this.R.look.focus = focus ?? d; if (aperture) this.R.look.aperture = aperture; if (maxCoc) this.R.look.maxCoc = maxCoc;
    return this;
  }
  lens(fov, wide) {
    const a = this.R.w / this.R.h, h = Math.tan(fov * Math.PI / 360); let v;
    // fov ที่เขียนไว้คิดจากจอแนวตั้ง 9:16; จอแนวนอนจะแคบลงให้วัตถุใหญ่พอดีเอง
    if (wide && a > 1) v = Math.tan(wide * Math.PI / 360); else v = a >= .5625 ? h * lerp(1, .66, clamp((a - .5625) / (1.7778 - .5625))) : h * .5625 / a;      // จอมือถือผอมกว่า 9:16 ให้เห็นกว้างเท่าเดิม
    this.cam.fov = Math.atan(v) * 360 / Math.PI; this.cam.aspect = a; this.cam.updateProjectionMatrix();
  }
  /** กล้องมุมมองบุคคลที่หนึ่ง: อยู่ตรงตา มองไปที่ look */
  fpv(ch, look, fov = 58, { back = -.10, up = .36, side = 0, roll = 0, bob = 1, aperture = .012, focus = null, maxCoc, arms = true } = {}) {
    this.fpvOn = ch; this.fpvArms = arms;
    const t = this.t, e = ch.local(side + wob(t * .5, 11) * .006 * bob, 1.0 + up + wob(t * .6, 12) * .005 * bob, .10 - back), T = arr(look);
    this.cam.position.copy(e); this.cam.lookAt(T[0] + wob(t * .45, 13) * .006 * bob, T[1] + wob(t * .52, 14) * .006 * bob, T[2]); this.cam.rotateZ(roll + wob(t * .4, 15) * .006 * bob);
    this.lens(fov);
    this.R.look.focus = focus ?? e.distanceTo(new Vector3(...T)); this.R.look.aperture = aperture; if (maxCoc) this.R.look.maxCoc = maxCoc;
    return this;
  }
  text(fn) { this.ov = fn; return this; }

  /** จบเฟรม: ลงท่าทุกตัวละคร แล้ววาด */
  finish() {
    for (const k in this.chars) {
      const c = this.chars[k], f = this.fpvOn === c;
      c.apply(this.t);
      if (!c.visible) continue;
      // มุมมองบุคคลที่หนึ่งซ่อนหัว/ลำตัว เหลือแขน แต่เงายังครบ
      for (const n in c.m) for (const o of c.m[n]) { const hide = f && !/^(sleeve|hand)/.test(n); o.layers.set(hide ? 1 : 0); }
    }
    this.L.sun.shadow.camera.layers.enable(1);
    const m = this.mood, { c, r } = this.sb, D = new Vector3(...m.sunD).normalize(), s = this.L.sun, C0 = new Vector3(...c);
    s.target.position.copy(C0); s.position.copy(C0).addScaledVector(D, 8);
    const sc = s.shadow.camera; sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = .5; sc.far = 18; sc.updateProjectionMatrix();
    s.shadow.radius = clamp((m.soft ?? .03) / (2 * r) * 2048, 1.5, 22); s.shadow.normalBias = clamp(r * .012, .004, .05);
    for (const [L, d] of [[this.L.fill, m.fillD], [this.L.back, m.backD]]) { L.target.position.copy(C0); L.position.copy(C0).add(new Vector3(...d).setLength(6)); }
    this.lamp.visible = this.lamp.intensity > 0;
    this.lod();
    this.fx.flush();
    this.scene.updateMatrixWorld(true);
  }
  render() { this.beforeRender?.(this); this.R.render(this.scene, this.cam, this.t); }
}

const MOOD = {
  env: null, envI: 1, bg: [.7, .85, 1], fog: null, fogColor: [.8, .9, 1], amb: [1, 1, 1], rim: [.30, .28, .24], skin: [.92, .92, .92, .42], lightmap: null, lmI: 1,
  sunD: [.4, 1, .5], sunC: [1, .93, .82], sunI: 3, fillD: [-.5, .5, 1], fillC: [1, .97, .92], fillI: .4, backD: [0, .6, -1], backC: [1, .95, .85], backI: .5, soft: .03,
  shadow: { c: [0, .8, .4], r: 2.4 }, look: {}, night: 0, skyC: [1, 1, 1], bulb: 1,
};
