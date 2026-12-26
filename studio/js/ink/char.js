// ตัวละครลายเส้นอนิเมะ: กระดูกสัดส่วนคนจริง + แขน IK (แขนล่างบิดตามข้อมือ) + นิ้วหมุนตามแกนจริง + ตัวแก้ทรงข้อพับ
// ใช้คำสั่งชุดเดียวกับตัวละครเดิม (at / body / hand / snap / ease / lookAt / face ...) ทุกค่าตั้งใหม่ทุกเฟรม
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { HANDS, mixHands } from './hands.js';
import { handBalls } from './touch.js';

const { Vector3, Quaternion, Euler, Matrix4 } = THREE;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const v3 = a => a.isVector3 ? a.clone() : new Vector3(a[0], a[1], a[2]);
const Q = () => new Quaternion(), qa = (ax, a) => Q().setFromAxisAngle(ax, a);
const eul = (x, y, z) => Q().setFromEuler(new Euler(x, y, z, 'YXZ'));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const FN = ['index', 'middle', 'ring', 'pinky'], SPREAD = [1, .2, -.55, -1.25];
/** จุดอ้างอิงในมือ (เมตร: X ปลายนิ้ว, Y หลังมือ, Z นิ้วโป้งของมือซ้าย) */
export const ANCHOR = { grip: new Vector3(.082, -.030, .002), tip: new Vector3(.150, -.052, .020), palm: new Vector3(.060, -.017, 0), wrist: new Vector3(0, 0, 0) };
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** ผิวหน้าเสื้อด้านหน้าของนางเอก (ท่าตั้งต้น, มม.): แถว = สูง 1000-1375 ทีละ 25, หลัก = ห่างจากกลางตัว 0-150 ทีละ 15  วัดจาก tee_sdf ใน blender/ink_cloth.py (แก้ทรงเสื้อแล้วต้องวัดใหม่) */
const CHEST = [[99, 102, 103, 104, 106, 102, 76, 60, 46, 0, 0], [99, 103, 104, 104, 103, 102, 88, 78, 46, 0, 0], [100, 103, 105, 107, 106, 93, 85, 70, 50, 0, 0], [100, 104, 106, 108, 108, 97, 82, 80, 46, 0, 0], [102, 106, 108, 110, 110, 101, 86, 72, 64, 0, 0], [104, 109, 112, 113, 114, 108, 96, 81, 58, 5, 0], [107, 113, 116, 118, 118, 110, 105, 98, 69, 37, 0], [108, 113, 117, 118, 117, 113, 105, 89, 81, 24, 0], [104, 109, 112, 113, 113, 109, 102, 88, 57, 36, 0], [96, 99, 101, 101, 99, 96, 91, 82, 60, 30, 30], [83, 84, 84, 82, 79, 72, 62, 48, 35, 32, 41], [70, 70, 68, 64, 59, 52, 43, 35, 30, 32, 38], [57, 56, 54, 49, 43, 37, 31, 26, 22, 21, 23], [46, 45, 43, 38, 33, 27, 19, 9, 0, 0, 0], [39, 37, 34, 29, 21, 9, 0, 0, 0, 0, 0], [32, 31, 26, 17, 0, 0, 0, 0, 0, 0, 0]];
const chestZ = (x, y) => { const u = clamp((y - 1) / .025, 0, 14.999), v = clamp(Math.abs(x) / .015, 0, 9.999), i = Math.floor(u), j = Math.floor(v), a = CHEST[i], b = CHEST[i + 1]; return lerp(lerp(a[j], a[j + 1], v - j), lerp(b[j], b[j + 1], v - j), u - i) * .001; };

/** จุดแตะ: ปลายนิ้วที่ใช้ */
const TIPS = { index: ['index'], middle: ['middle'], thumb: ['thumb'], touch: ['index', 'middle', 'ring'], nip: ['index', 'thumb'], pinch3: ['index', 'middle', 'thumb'] };

export class InkChar {
  constructor(gltf, name = 'girl', dress = null) {
    this.name = name; this.ink = true; this.root = new THREE.Group(); this.root.name = 'char_' + name; this.b = {}; this.m = {};
    const model = skClone(gltf.scene); this.root.add(model); let rig = null;
    model.traverse(o => {
      if (o.userData.rig) rig = JSON.parse(o.userData.rig);
      if (o.isBone) { o.name = o.name.replace(/_\d+$/, ''); this.b[o.name] = o; }
      else if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; let p = o; while (p.parent && p.parent !== model && !p.parent.isBone && p.parent.name !== 'rig') p = p.parent; (this.m[p.name.replace(/\.\d+$/, '')] ??= []).push(o); }
    });
    this.rig = rig; if (dress) dress(this);
    this.root.updateMatrixWorld(true); this.rq = {}; this.rp = {}; this.lq = {}; this.lp = {};
    for (const n in this.b) { const b = this.b[n]; this.rq[n] = b.getWorldQuaternion(Q()); this.rp[n] = b.getWorldPosition(new Vector3()); this.lq[n] = b.quaternion.clone(); this.lp[n] = b.position.clone(); }
    this.balls = handBalls(this);      // ลูกกลมตามนิ้ว วัดจากเนื้อมือจริง ใช้หาจุดแตะ
    // สัดส่วนเฉพาะตัว (CAST.fit): ขนาดหัว ความยาวคอ ความกว้างไหล่ (เมตร) เลื่อนข้อต่อจากท่าตั้งต้น เนื้อกับเสื้อตามไปเอง
    this.refit();
    this.sp0 = rig.sp0 ?? 0; this.L1 = this.rp.fore_L.distanceTo(this.rp.arm_L); this.L2 = this.rp.hand_L.distanceTo(this.rp.fore_L);
    // แกนข้อนิ้วของมือขวา = กลับด้าน
    this.ax = { L: {}, R: {} }; for (const k in rig.axes) { const a = rig.axes[k]; this.ax.L[k] = new Vector3(...a).normalize(); this.ax.R[k] = new Vector3(a[0], -a[1], -a[2]).normalize(); }
    this.morphs = { L: [], R: [] }; for (const s of ['L', 'R']) for (const n in this.m) for (const o of this.m[n]) if (o.morphTargetDictionary && n.endsWith('_' + s)) this.morphs[s].push(o);
    this.sockets = { L: new THREE.Group(), R: new THREE.Group(), head: new THREE.Group() };
    for (const s of ['L', 'R']) { const B0 = s === 'L' ? Q() : qa(Y, Math.PI), k = this.sockets[s]; this.b['hand_' + s].add(k); k.quaternion.copy(this.rq['hand_' + s].clone().invert().multiply(B0)); k.position.copy(ANCHOR.grip.clone().applyQuaternion(k.quaternion)); }
    this.b.head.add(this.sockets.head); this.sockets.head.quaternion.copy(this.rq.head.clone().invert());
    this.reset(0); this.apply();
  }
  /** ตั้งสัดส่วนเฉพาะตัวใหม่ (เรียกซ้ำได้ คิดจากท่าตั้งต้นทุกครั้ง): { head, neck, sh, shy } */
  refit(f = this.fit) {
    this.fit = f; this.hs = f?.head ?? 1; if (!f) return this; this.lp0 ??= {};
    const mv = (n, x, y) => { const b = this.b[n]; if (!b) return; this.lp[n].copy(this.lp0[n] ??= this.lp[n].clone()).add(new Vector3(x, y, 0).applyQuaternion(this.#pq(b).clone().invert())); b.position.copy(this.lp[n]); };
    mv('head', 0, f.neck ?? 0); for (const s of ['L', 'R']) for (const n of ['arm_', 'slv_']) mv(n + s, (s === 'L' ? 1 : -1) * (f.sh ?? 0), f.shy ?? 0); this.b.head.scale.setScalar(this.hs); return this;
  }
  show(part, on = true) { this.m[part]?.forEach(o => o.visible = on); return this; }

  reset(t = 0) {
    this.t = t; this.elb = null; this.visible = true; for (const n in this.m) for (const o of this.m[n]) o.visible = true;
    this.p = { x: 0, y: 0, z: 0, ry: 0, scale: 1, hx: 0, hy: 0, hz: 0, hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], look: null, lookW: 1, breathe: 1, seed: 0, L: { fk: [.04, .10, .16], pose: 'relax' }, R: { fk: [.04, .10, .16], pose: 'relax' }, legs: null, walk: null, sit: 0, face: {}, blink: true, sway: 0 };
    return this;
  }
  at(x, y, z, ry = 0) { Object.assign(this.p, { x, y, z, ry }); return this; }
  body(o) { Object.assign(this.p, o); return this; }
  lookAt(p, w = 1) { this.p.look = v3(p); this.p.lookW = w; return this; }
  face(f, f2, k) { this.p.face = this.faceKit ? this.faceKit.mix(f, f2 ?? f, f2 === undefined ? 0 : k) : {}; return this; }
  walk(phase, amp = 1) { this.p.walk = { phase, amp }; return this; }
  /** มือไปที่จุดโลก: p จุดอ้างอิง (anchor), f ทิศนิ้ว, d ทิศฝ่ามือหัน, pose ท่านิ้ว, pole ทิศศอก */
  hand(side, o) { Object.assign(this.p[side], { ik: true }, o); return this; }
  snap(side) { const a = this.p[side]; this.p[side] = { fk: [.04, .10, .16], pose: 'relax', lock: a.lock }; return a; }
  ease(side, from, k) { if (k < 1) this.p[side].mix = { from, k: clamp(k, 0, 1) }; return this; }
  lockFingers(side, pose) { this.p[side].lock = pose; return this; }
  arm(side, swing, out = .10, elbow = .16, pose) { this.p[side] = { fk: [swing, out, elbow], pose: pose ?? this.p[side].pose, lock: this.p[side].lock }; return this; }
  local(x, y, z) { const p = this.p, c = Math.cos(p.ry), s = Math.sin(p.ry), k = p.scale; return new Vector3(p.x + (x * c + z * s) * k, p.y + y * k, p.z + (-x * s + z * c) * k); }
  dir(x, y, z) { const c = Math.cos(this.p.ry), s = Math.sin(this.p.ry); return new Vector3(x * c + z * s, y, -x * s + z * c); }
  headQ() { return this.b.head.getWorldQuaternion(Q()).multiply(this.rq.head.clone().invert()); }
  /** ทิศที่ศอกชี้ออก (แกนลำตัว, ยาว = น้ำหนัก แขนเกือบเหยียดตรงนับน้อย) ของแขนที่ทำงานอยู่ ณ ท่านี้  ผู้กำกับเอาไปเฉลี่ยตามเวลา -> this.elb */
  elbows() { const e = this.el = {}; this.apply(); this.el = null; return e.L || e.R ? e : null; }
  /** จุดบนหัว (เมตรจากข้อต่อคอ) -> โลก ตามท่าที่สั่งไว้แล้ว */
  onHead(x, y, z) { this.apply(); return new Vector3(x, y, z).multiplyScalar(this.p.scale * this.hs).applyQuaternion(this.headQ()).add(this.b.head.getWorldPosition(new Vector3())); }
  mouth(up = 0, out = 0) { const m = this.rig.mouth ?? [0, .035, .085]; return this.onHead(m[0], m[1] + up, m[2] + out); }
  eye(fwd = 0, up = 0) { const e = this.rig.eye ?? [0, .095, .075]; return this.onHead(e[0], e[1] + up, e[2] + fwd); }

  #pq(b) { return b.parent.isBone ? this.rq[b.parent.name] : Q(); }
  #set(n, q) { const b = this.b[n]; if (b) b.quaternion.copy(this.#pq(b).clone().invert().multiply(q).multiply(this.rq[n])); }
  #off(n, v) { const b = this.b[n]; b.position.copy(this.lp[n]).add(v.applyQuaternion(this.#pq(b).clone().invert())); }
  /** หมุนกระดูกให้ได้ทิศโลก D (การหมุนจากท่าตั้งต้น) */
  #world(n, D) { const b = this.b[n]; b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(D).multiply(this.rq[n])); b.updateWorldMatrix(false, false); }

  apply() {
    const p = this.p, t = this.t, B = this.b; this.root.visible = this.visible; if (!this.visible) return this;
    this.root.position.set(p.x, p.y, p.z); this.root.rotation.set(0, p.ry, 0); this.root.scale.setScalar(p.scale);
    const br = Math.sin(t * 1.7 + p.seed) * p.breathe, fo = p.follow ? this.#follow(p) : null; let { hx, hy, hz } = p; const hips = [...p.hips], spine = [...p.spine], chest = [...p.chest], leg = { L: [0, 0, 0], R: [0, 0, 0] }, side = { L: { ...p.L }, R: { ...p.R } };
    if (fo) { spine[1] += fo.yaw * .4; chest[1] += fo.yaw * .6; chest[0] += fo.pit; }
    if (p.walk) {
      const { phase, amp } = p.walk, s = Math.sin(phase), c = Math.cos(phase);
      hy += (Math.abs(c) - .75) * .030 * amp; hx += s * .012 * amp; hips[2] += -c * .035 * amp; hips[1] += s * .10 * amp; chest[1] += -s * .16 * amp;
      for (const [k, o] of [['L', 0], ['R', Math.PI]]) { const a = phase + o, sw = Math.sin(a); leg[k] = [sw * .46 * amp, Math.max(0, Math.sin(a + 2.15)) * .95 * amp + .05, -Math.max(0, -sw) * .22 * amp + Math.max(0, sw) * .20 * amp]; const f = q => q.ik ? q : { ...q, fk: [-sw * .42 * amp + q.fk[0], q.fk[1], .22 * amp + q.fk[2]] }; side[k] = f(side[k]); if (side[k].mix) side[k].mix = { ...side[k].mix, from: f(side[k].mix.from) }; }
    }
    if (p.legs) { leg.L = p.legs.L ?? leg.L; leg.R = p.legs.R ?? leg.R; }
    if (p.sit) for (const s of ['L', 'R']) leg[s] = [1.45 * p.sit, 1.42 * p.sit, .05 * p.sit];
    this.#off('hips', new Vector3(hx, hy, hz)); this.#set('hips', eul(...hips)); this.#set('spine', eul(...spine)); this.#set('chest', eul(chest[0] - br * .007, chest[1], chest[2]));
    for (const s of ['L', 'R']) { const [h, k, f] = leg[s]; this.#set('leg_' + s, qa(X, -h)); this.#set('shin_' + s, qa(X, k)); this.#set('foot_' + s, qa(X, -f + (p.walk || p.sit ? 0 : h - k))); this.#set('clav_' + s, qa(Z, (s === 'L' ? 1 : -1) * (br * .006 + (fo?.[s] ?? 0)))); }
    let hr = p.head, nr = p.neck, gx = 0, gy = 0; const turn = () => { this.#set('neck', eul(...nr)); this.#set('head', eul(...hr)); }; turn(); this.root.updateMatrixWorld(true);
    if (p.look) {
      const q = B.chest.getWorldQuaternion(Q()).multiply(this.rq.chest.clone().invert()).invert();
      for (let i = 0; i < 3; i++) {      // เริ่มจากคอตรงทุกครั้งแล้วค่อยเล็งซ้ำ ผลไม่ขึ้นกับเฟรมก่อน กล้องมุมบุคคลที่หนึ่งจึงไม่กระตุกตอนตัดช็อต
        const d = p.look.clone().sub(B.head.getWorldPosition(new Vector3()).add(new Vector3(0, .09 * p.scale, 0))).applyQuaternion(q), w = p.lookW, yaw = clamp(Math.atan2(d.x, d.z), -1.2, 1.2), pit = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -.7, .85);
        hr = [p.head[0] + pit * .50 * w, p.head[1] + yaw * .60 * w, p.head[2]]; nr = [p.neck[0] + pit * .28 * w, p.neck[1] + yaw * .28 * w, p.neck[2]]; gx = clamp(yaw * .45, -.6, .6) * w; gy = clamp(-pit * .75, -.8, .6) * w;
        turn(); B.neck.updateMatrixWorld(true);
      }
    }
    this.gaze = [gx, gy];
    for (const s of ['L', 'R']) this.#arm(s, side[s]);
    this.#hair(); this.root.updateMatrixWorld(true); return this;
  }

  /** body({ follow: 1 }): ลำตัวหัน/โน้มตามมือที่ทำงานนิดเดียว ไหล่ขึ้นลงตามมือ ท่าจึงไม่แข็ง  (คิดจากท่าของเฟรมนี้อย่างเดียว) */
  #follow(p) {
    const o = { yaw: 0, pit: 0, L: 0, R: 0 }, c = Math.cos(p.ry), n = Math.sin(p.ry);
    for (const s of ['L', 'R']) {
      const g = p[s]; if (!g.ik) continue; const P = v3(g.p); if (g.mix?.from.ik) P.copy(v3(g.mix.from.p).lerp(v3(g.p), g.mix.k)); P.x -= p.x; P.z -= p.z; P.divideScalar(p.scale);
      o.yaw += (P.x * c - P.z * n - (s === 'L' ? .16 : -.10)) * .55; o.pit += (P.x * n + P.z * c - .38) * .22; o[s] = clamp((P.y - p.y - .98) * .45, -.03, .06) * p.follow;
    }
    o.yaw = clamp(o.yaw, -.12, .12) * p.follow; o.pit = clamp(o.pit, -.05, .06) * p.follow; return o;
  }

  /** วาดหน้าก่อนเรนเดอร์ (ต้องรู้มุมกล้อง: เส้นจมูกเปลี่ยนข้างตามมุมมอง) */
  drawFace(cam) {
    if (!this.faceKit || !this.visible) return; const p = this.p, q = this.headQ().invert(), d = cam.getWorldPosition(new Vector3()).sub(this.b.head.getWorldPosition(new Vector3())).applyQuaternion(q);
    let bl = 0; if (p.blink) { const T = 3.3 + hash(Math.floor(p.seed * 7 + 1)) * .8, c = this.t + p.seed * 1.7, i = Math.floor(c / T), x = c - (i + .45 + .4 * hash(i + p.seed)) * T; bl = x > -.09 && x < .15 ? 1 - Math.min(1, Math.abs(x - .02) / (x < .02 ? .08 : .11)) ** 1.5 : 0; }
    this.faceKit.draw(p.face, this.gaze, bl, Math.atan2(d.x, d.z));
  }
  /** ผมห้อยตามแรงโน้มถ่วง + แกว่งเบา ๆ  ปอยข้างพาดบนหน้าอก ไม่จมเข้าเสื้อ */
  #hair() {
    const H = this.rig.hang; if (!H) return; const hq = this.headQ(), t = this.t, sw = this.p.sway, k0 = this.p.scale;
    const cq = this.b.chest.getWorldQuaternion(Q()).multiply(this.rq.chest.clone().invert()), ci = cq.clone().invert(), c0 = this.b.chest.getWorldPosition(new Vector3()), r0 = this.rp.chest;
    for (const [n, k, i] of H) {
      const b = this.b[n]; if (!b) continue; const d0 = this.rig.hangDir?.[n] ? new Vector3(...this.rig.hangDir[n]) : new Vector3(0, -1, 0), a = d0.clone().applyQuaternion(hq), g = new Vector3(Math.sin(t * 1.3 + i) * .020 + sw * (i * .02 + .05), -1, Math.cos(t * 1.1 + i * 1.7) * .014).normalize(), to = a.clone().lerp(g, k).normalize();
      if (n[0] === 'l' && n[2] !== '1') { // จุดปลายท่อนในพิกัดอก: ดันออกมาหน้าเสื้อ
        const L = (n[2] === '2' ? .074 : .090) * k0 * this.hs, p = b.getWorldPosition(new Vector3()), e = p.clone().addScaledVector(to, L).sub(c0).divideScalar(k0).applyQuaternion(ci).add(r0), z = chestZ(e.x, e.y) + (n[2] === '2' ? .010 : .008);
        if (e.y < 1.345 && e.z < z) { e.z = z; to.copy(e.sub(r0).applyQuaternion(cq).multiplyScalar(k0).add(c0).sub(p)).normalize(); }
      }
      this.#world(n, Q().setFromUnitVectors(a, to).multiply(hq));
    }
  }

  #arm(side, a) {
    const s = side === 'L' ? 1 : -1, B = this.b, clav = B['clav_' + side], arm = B['arm_' + side], fore = B['fore_' + side], hand = B['hand_' + side], k = this.p.scale, B0 = s > 0 ? Q() : qa(Y, Math.PI);
    fore.position.copy(this.lp['fore_' + side]); hand.position.copy(this.lp['hand_' + side]); arm.position.copy(this.lp['arm_' + side]); for (const n of ['fore1_', 'fore2_']) if (B[n + side]) B[n + side].position.copy(this.lp[n + side]);      // คืนที่ทุกเฟรม ไม่งั้นแขนที่เคยยืดจะค้าง
    const loose = g => { const [sw, out, el] = g.fk; this.#set('arm_' + side, qa(X, -sw).multiply(qa(Z, -s * (Math.PI / 2 - out)))); if (B['slv_' + side]) this.#set('slv_' + side, qa(X, -sw).multiply(qa(Z, -s * (Math.PI / 2 - out)))); this.#set('fore_' + side, qa(Y, -s * el)); this.#set('fore1_' + side, Q()); this.#set('fore2_' + side, Q()); this.#set('hand_' + side, g.wrist ? eul(...g.wrist) : Q()); };
    const goal = g => {
      if (!g.ik) { loose(g); arm.updateWorldMatrix(false, true); const s0 = arm.getWorldPosition(new Vector3()), w = hand.getWorldPosition(new Vector3()), pole = fore.getWorldPosition(new Vector3()).sub(s0), n = w.clone().sub(s0).normalize(); pole.addScaledVector(n, -pole.dot(n)); return { q: hand.getWorldQuaternion(Q()).multiply(this.rq['hand_' + side].clone().invert()).multiply(B0), w, pole: pole.length() > .006 * k ? pole : this.dir(s * .35, -.5, -.8) }; }
      const F = v3(g.f ?? [0, 0, 1]).normalize(), D = v3(g.d ?? [0, -1, 0]); D.addScaledVector(F, -D.dot(F)).normalize();
      const N = D.clone().negate(), q = Q().setFromRotationMatrix(new Matrix4().makeBasis(F, N, new Vector3().crossVectors(F, N))), an = Array.isArray(g.anchor) && typeof g.anchor[0] === 'number' ? v3(g.anchor) : TIPS[g.anchor] || Array.isArray(g.anchor) ? this.tipAnchor(TIPS[g.anchor] ?? g.anchor, g.pose) : (ANCHOR[g.anchor] ?? ANCHOR.grip).clone(); if (s < 0) an.z *= -1;
      return { q, w: v3(g.p).sub(an.multiplyScalar(k).applyQuaternion(q)), pole: g.pole ? v3(g.pole) : this.dir(s * .42, -1, -.30) };
    };
    const G = goal(a); let fing = HANDS[a.lock] ?? pose(a.pose);
    if (a.mix) { const o = goal(a.mix.from), m = a.mix.k; G.q = o.q.slerp(G.q, m); G.w = o.w.lerp(G.w, m); G.pole = o.pole.normalize().lerp(G.pole.normalize(), m); if (!a.lock) fing = mixHands(pose(a.mix.from.pose), pose(a.pose), m); }
    if (this.touching && !this.el) { const c = this.touching(side, a, G, fing); if (c) { G.w.copy(c.w); fing = c.P; } }      // เวทีสั่งตอนจบเฟรม: นิ้วแนบผิวของ มือไม่จม
    const W = G.w, Dh = G.q.clone().multiply(B0.clone().invert());
    // ไหปลาร้าช่วยเอื้อม
    clav.updateWorldMatrix(true, true); const C = clav.getWorldPosition(new Vector3()); let S = arm.getWorldPosition(new Vector3()), L1 = this.L1 * k, L2 = this.L2 * k, d = W.distanceTo(S); const reach = (L1 + L2) * .992, need = clamp((d / reach - .74) * 1.1, 0, .36);
    if (need > 0) { const c0 = S.clone().sub(C).normalize(), to = W.clone().sub(C).normalize(), ang = c0.angleTo(to), dq = Q().slerp(Q().setFromUnitVectors(c0, to), Math.min(1, need / Math.max(ang, .01))); this.#world('clav_' + side, dq.multiply(clav.getWorldQuaternion(Q()).multiply(this.rq['clav_' + side].clone().invert()))); arm.updateWorldMatrix(false, false); S = arm.getWorldPosition(new Vector3()); d = W.distanceTo(S); }
    this.stretch ??= {}; const st = Math.max(1, d / reach); this.stretch[side] = st; if (st > 1) { fore.position.multiplyScalar(st); hand.position.multiplyScalar(st); L1 *= st; L2 *= st; }
    const dir = W.clone().sub(S).normalize(), pole = G.pole; pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const x = clamp((L1 * L1 - L2 * L2 + d * d) / (2 * d), -L1, L1), h = Math.sqrt(Math.max(L1 * L1 - x * x, 0)), E = new Vector3(), f = new Vector3(), e = new Vector3(), H = new Vector3(), X0 = new Vector3(s, 0, 0), H0 = new Vector3(0, -s, 0), R0 = Q().setFromRotationMatrix(new Matrix4().makeBasis(X0, H0, new Vector3().crossVectors(X0, H0))).invert(), fr = z => Q().setFromRotationMatrix(new Matrix4().makeBasis(z, H, new Vector3().crossVectors(z, H))).multiply(R0);
    // บานพับศอก: แกนตั้งฉากระนาบแขน
    const bend = P => { E.copy(S).addScaledVector(dir, x).addScaledVector(P, h); f.copy(W).sub(E).normalize(); e.copy(E).sub(S).normalize(); H.crossVectors(e, f); if (H.lengthSq() < 1e-5) H.crossVectors(P, e).negate(); H.normalize(); };
    const fx = (a.ik || a.mix) && this.elb?.[side]; let ok = false; if (fx) { const P = this.dir(...fx); P.addScaledVector(dir, -P.dot(dir)); if (ok = P.length() > .02 * Math.hypot(...fx)) pole.copy(P.normalize()); }      // ผู้กำกับเฉลี่ยทิศศอกตามเวลาไว้ให้แล้ว
    if (!ok && a.elbow !== 0 && (a.ik || a.mix) && h > .02 * k) {      // ศอกขยับหาที่ที่ข้อมือไม่หัก โดยไม่ชี้ขึ้นหรือชี้ไปข้างหน้าแบบที่คนไม่ทำ (ถ่วงน้ำหนักทุกมุมรอบแกนไหล่-ข้อมือ จึงเลื่อนต่อเนื่องตามเวลา ไม่กระโดด)
      const n = pole.clone(), b = new Vector3().crossVectors(dir, n), out = this.dir(s, 0, 0), fwd = this.dir(0, 0, 1), up = new Vector3(0, 1, 0).addScaledVector(dir, -dir.y), c0 = [], P = new Vector3(); let lo = 1e9;
      for (let i = 0; i < 36; i++) { const q = i * Math.PI / 18; P.copy(n).multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); bend(P); const w = wrist(fr(f).invert().multiply(Dh), s), c = strain(w) + .40 * (1 - Math.cos(q)) + over((E.y - S.y) / k + .05, .07) + over(-E.clone().sub(S).dot(out) / k, .05) + over(P.dot(up) - .15, .75) + over(P.dot(fwd) - .25, .6); c0.push([c, q]); lo = Math.min(lo, c); }
      let cx = 0, cy = 0; for (const [c, q] of c0) { const w = Math.exp(-(c - lo) / .07); cx += w * Math.cos(q); cy += w * Math.sin(q); } const q = Math.atan2(cy, cx) * (a.elbow ?? 1); pole.copy(n).multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q));
    }
    bend(pole); if (this.el && (a.ik || a.mix)) { const c = Math.cos(this.p.ry), n = Math.sin(this.p.ry), m = clamp(h / (.10 * k), .03, 1); this.el[side] = [(pole.x * c - pole.z * n) * m, pole.y * m, (pole.x * n + pole.z * c) * m]; }
    const Da = fr(e), Df = fr(f); this.#world('arm_' + side, Da); if (B['slv_' + side]) { const c0 = clav.getWorldQuaternion(Q()).multiply(this.rq['clav_' + side].clone().invert()); this.#world('slv_' + side, Q().setFromUnitVectors(X0.clone().applyQuaternion(c0), e).multiply(c0)); } this.#world('fore_' + side, Df);
    const rel = Df.clone().invert().multiply(Dh), wr = wrist(rel, s), { tw, wf, wl } = wr;
    for (const [n, m] of [['fore1_', .48], ['fore2_', .95]]) if (B[n + side]) this.#world(n + side, Df.clone().multiply(qa(X, tw * m)));
    if (st > 1) for (const n of ['fore1_', 'fore2_']) B[n + side].position.copy(this.lp[n + side]).multiplyScalar(st);
    this.#world('hand_' + side, Dh); this.#fingers(side, fing); for (const n of [...FN, 'thumb']) B[n + '1_' + side].scale.setScalar(a.pose === 'mitt' ? .12 : 1);      // ใส่ถุงมือ: นิ้วจริงหดเก็บไว้ในถุงมือ
    // ตัวแก้ทรงข้อพับ
    const el = Math.acos(clamp(e.dot(f), -1, 1)), C2 = this.rig.corr, w = (n, ang) => clamp((1 - Math.cos(Math.max(0, ang))) / (1 - Math.cos(C2[n][1])), 0, 1.15);
    this.dbg ??= {}; this.dbg[side] = { tw, wf, wl, el, st };
    if (a.pose === 'mitt') this.#cuff(side, E.clone().sub(W).applyQuaternion(G.q.clone().invert()), s);
    for (const o of this.morphs[side]) for (const n in o.morphTargetDictionary) { const i = o.morphTargetDictionary[n]; if (!C2[n]) continue; o.morphTargetInfluences[i] = n === 'wristF' ? w(n, wf) : n === 'wristB' ? w(n, -wf) : n === 'elbow' ? w(n, el) : n === 'thumb3' ? w(n, fing.th[3]) : w(n, fing.f[FN.indexOf(n.slice(0, -1))][1]); }
  }

  /** ตำแหน่งหน้าปลายนิ้ว (เฉลี่ยหลายนิ้วได้) ในแกนมือ ตามท่านิ้วที่ใช้ -> ให้ปลายนิ้วแตะของได้พอดี */
  tipAnchor(names, P) {
    P = pose(P); const o = new Vector3(), A = this.ax.L, r = this.rp, w = r.hand_L;
    for (const n of names) {
      const J = [1, 2, 3].map(k => r[`${n}${k}_L`].clone().sub(w)); J.push(new Vector3(...this.rig.tip[n])); const i = FN.indexOf(n), [op, ad, m, ip] = P.th;
      const q = n === 'thumb' ? [qa(new Vector3(1, 0, 0), op).multiply(qa(Y, ad)), qa(A.thumb2, m), qa(A.thumb3, ip)] : [qa(Y, SPREAD[i] * (P.sp + this.sp0)).multiply(qa(A[n + 1], P.f[i][0])), qa(A[n + 2], P.f[i][1]), qa(A[n + 3], P.f[i][2])];
      const R = Q(), p = J[0].clone(); for (let k = 0; k < 3; k++) { R.multiply(q[k]); p.add(J[k + 1].clone().sub(J[k]).applyQuaternion(R)); }
      const up = new Vector3(...this.rig.up[n]).applyQuaternion(R), al = J[3].clone().sub(J[2]).normalize().applyQuaternion(R); o.add(p.addScaledVector(up, -.0056).addScaledVector(al, -.0045));
    }
    return o.multiplyScalar(1 / names.length);
  }

  /** ปลายแขนถุงมือเบนตามแขนล่างจริง (v = ทิศศอกในแกนมือ) แขนจะได้ไม่ทะลุข้างถุงมือ */
  #cuff(side, v, s) {
    const a = Math.atan2(v.z * s, -v.x) / .5236, b = Math.atan2(v.y, -v.x) / .5236, m = q => clamp(q, 0, 1.6), w = { cuffT: m(a), cuffP: m(-a), cuffB: m(b), cuffI: m(-b) };
    this.sockets[side].traverse(n => { const d = n.morphTargetDictionary; if (d && 'cuffT' in d) for (const k in w) n.morphTargetInfluences[d[k]] = w[k]; });
  }
  #fingers(side, P) {
    const s = side === 'L' ? 1 : -1, A = this.ax[side];
    FN.forEach((n, i) => { const c = P.f[i]; this.#set(`${n}1_${side}`, qa(Y, s * SPREAD[i] * (P.sp + this.sp0)).multiply(qa(A[n + 1], c[0]))); this.#set(`${n}2_${side}`, qa(A[n + 2], c[1])); this.#set(`${n}3_${side}`, qa(A[n + 3], c[2])); });
    // นิ้วโป้ง: op หุบใต้ฝ่ามือ, ad ชิดนิ้วชี้, แล้วงอสองข้อ
    const [op, ad, m, ip] = P.th; this.#set('thumb1_' + side, qa(new Vector3(1, 0, 0), op).multiply(qa(Y, s * ad))); this.#set('thumb2_' + side, qa(A.thumb2, m)); this.#set('thumb3_' + side, qa(A.thumb3, ip));
  }
}
/** ข้อมือเทียบกับแขนล่าง (เรเดียน): tw บิด, wf งอเข้าหาฝ่ามือ + / แอ่น -, wl เบนไปทางนิ้วก้อย + / โป้ง - */
function wrist(rel, s) {
  if (rel.w < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w); let tw = 2 * Math.atan2(rel.x, rel.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI;
  const un = qa(X, tw).invert(), u = new Vector3(s, 0, 0).applyQuaternion(rel.clone().multiply(un)).applyQuaternion(un); return { tw, wf: Math.asin(clamp(-u.y, -1, 1)), wl: Math.asin(clamp(-u.z, -1, 1)) };
}
const over = (x, w) => x > 0 ? (x / w) ** 2 : 0, DG = 180 / Math.PI;
/** ความฝืนของข้อมือ 0 = สบาย */
const strain = ({ tw, wf, wl }) => { tw = Math.abs(tw) * DG; wf *= DG; wl *= DG; return over(tw - 60, 26) + over(wf - 42, 22) + over(-34 - wf, 22) + 1.3 * over(wl - 18, 17) + 1.3 * over(-10 - wl, 17) + .03 * (tw / 60) ** 2 + .06 * (wf / 45) ** 2 + .10 * (wl / 25) ** 2; };
const pose = p => Array.isArray(p) ? mixHands(pose(p[0]), pose(p[1]), p[2]) : typeof p === 'string' ? (HANDS[p] ?? HANDS.relax) : p;
export { hash, eul, clamp, lerp, v3 };
