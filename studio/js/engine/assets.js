// โหลดโมเดลจาก Blender (GLB) + แสงรอบฉาก + lightmap
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { styleMaterial } from './core.js';
import { Character } from './character.js';

export class Assets {
  constructor(base = 'assets/', gl) {
    this.base = base; this.gl = gl;
    this.lib = {}; this.gltf = {}; this.env = {}; this.tex = {}; this.jobs = {};
    this.gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); this.onBytes = null;      // โมเดลถูกบีบด้วย tools/pack_models.mjs
    this.hdr = new HDRLoader(); this.tl = new THREE.TextureLoader();
  }
  /** ขอซ้ำพร้อมกันได้ โหลดไฟล์ครั้งเดียว */
  model(name) { return this.jobs[name] ??= this.#model(name); }
  async #model(name) {
    const g = await this.gltfLoader.loadAsync(`${this.base}models/${name}.glb`, e => this.onBytes?.(name, e.loaded));
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (/^skin/.test(m.name)) m.defines = { ...m.defines, IS_SKIN: '' };
        if (m.map) m.map.anisotropy = 4;
        if (m.transparent) m.depthWrite = false;
        styleMaterial(m);
      }
    });
    if (!name.startsWith('char_') && !name.endsWith('_lo')) for (const c of g.scene.children) this.lib[c.name] = c;
    return this.gltf[name] = g;
  }
  async character(name) { return new Character(await this.model('char_' + name), name); }
  async environment(name) {
    if (this.env[name]) return this.env[name];
    const t = await this.hdr.loadAsync(`${this.base}textures/env_${name}.hdr`);
    t.mapping = THREE.EquirectangularReflectionMapping;
    const p = new THREE.PMREMGenerator(this.gl);
    const e = p.fromEquirectangular(t).texture;
    t.dispose(); p.dispose();
    return this.env[name] = e;
  }
  /** แสงที่อบจากเบลนเดอร์ (WebP: ค่า/4 เข้ารหัส sRGB) */
  async lightmap(name) {
    if (this.tex[name]) return this.tex[name];
    const t = await this.tl.loadAsync(`${this.base}textures/${name}.webp`);
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.channel = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return this.tex[name] = t;
  }
  async texture(name, srgb = true) {
    if (this.tex[name]) return this.tex[name];
    const t = await this.tl.loadAsync(`${this.base}textures/${name}`);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4;
    return this.tex[name] = t;
  }
  clone(name) {
    const s = this.lib[name];
    if (!s) throw new Error('ไม่มีโมเดลชื่อ ' + name);
    const o = s.clone(true); o.userData.model = name;
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    return o;
  }
  has(name) { return !!this.lib[name]; }
}
