// Loads and shares the 3D models.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from '../vendor/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const at = (p) => new URL(`../assets/${p}`, import.meta.url).href;
const cache = {};
const get = (path) => (cache[path] ??= loader.loadAsync(at(path)).catch((e) => { delete cache[path]; throw e; }));

// A prop standing on y = 0, centred. size() is its real size in metres.
const props = {};
export async function loadProps(names) {
  await Promise.all([...new Set(names)].filter((n) => !props[n]).map(async (n) => {
    const g = (await get(`props/${n}.glb`)).scene, box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3());
    g.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.metalness = Math.min(o.material.metalness, 0.25); o.material.roughness = Math.max(o.material.roughness, 0.55); } });
    const w = new THREE.Group(); w.add(g); w.userData.size = box.getSize(new THREE.Vector3()); props[n] = w;
  }));
}
export const prop = (n) => props[n].clone();

export const CREW = {
  pippa: { name: 'Pippa Postmark', job: 'Rookie courier' }, gus: { name: 'Gus Gearbox', job: 'Ferry mechanic' },
  wren: { name: 'Wren Weatherby', job: 'Weather watcher' }, toby: { name: 'Toby Turbine', job: 'Test pilot' },
  juno: { name: 'Static Juno', job: 'Tower radio' }, marlow: { name: 'Captain Marlow', job: 'Ferry captain' },
};

const AIR = new Set(['Jump', 'Running jump', 'Fall', 'Glide', 'Super fly']);
export async function loadCrew(who) {
  const g = await get(`crew/${who}.glb`);
  if (!g.ready) {
    g.ready = true;
    const hips = g.scene.getObjectByName('Hips'), rest = hips.position.clone();
    for (const a of g.animations) {
      const t = a.tracks.find((k) => k.name === 'Hips.position'); if (!t) continue;
      for (let i = 0; i < t.values.length; i += 3) {       // the game moves the character, so the clip must not
        t.values[i] = rest.x; t.values[i + 2] = rest.z;
        if (AIR.has(a.name)) t.values[i + 1] = rest.y; else if (a.name === 'Hero landing') t.values[i + 1] = Math.min(rest.y, t.values[i + 1]);
      }
    }
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; o.material.metalness = 0; o.material.roughness = Math.max(0.6, o.material.roughness); } });
    g.scene.updateMatrixWorld(true);
    g.top = new THREE.Box3().setFromObject(g.scene).max.y;
  }
  return new Actor(who, g);
}

export class Actor {
  constructor(who, g) {
    this.who = who; this.root = new THREE.Group(); this.body = clone(g.scene); this.root.add(this.body);
    this.mixer = new THREE.AnimationMixer(this.body); this.acts = {}; this.now = null;
    for (const a of g.animations) this.acts[a.name] = this.mixer.clipAction(a);
    this.head = this.body.getObjectByName('Head'); this.parcels = []; this.wob = 0; this.wobV = 0;
    this.body.updateMatrixWorld(true); this.lift = g.top - this.head.getWorldPosition(new THREE.Vector3()).y - 0.03;
  }
  play(name, { fade = 0.16, once = false, speed = 1, from = 0, again = false } = {}) {
    const a = this.acts[name]; if (!a) return null;
    a.timeScale = speed;
    if (this.now === a && !again) return a;
    const old = this.now; this.now = a; this.name = name;
    a.reset(); a.time = from * a.getClip().duration; a.enabled = true; a.setEffectiveWeight(1); a.timeScale = speed;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    if (old && old !== a) { a.play(); a.crossFadeFrom(old, fade, false); } else a.play();
    return a;
  }
  carry(n) {
    while (this.parcels.length < n) {
      const p = prop('parcel'), s = 1.05 - this.parcels.length * 0.15; p.scale.setScalar(s);
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.012, 0.05), new THREE.MeshStandardMaterial({ color: this.parcels.length ? 0x2f6fc4 : 0xd8383f, roughness: 0.7 }));
      tag.position.y = 0.176; tag.castShadow = true; p.add(tag); this.root.add(p); this.parcels.push(p);
    }
    while (this.parcels.length > n) this.root.remove(this.parcels.pop());
  }
  update(dt, sway = 0) {
    this.mixer.update(dt);
    if (!this.parcels.length) return;
    this.wobV += (sway * 0.5 - this.wob) * 90 * dt; this.wobV *= Math.exp(-7 * dt); this.wob += this.wobV * dt;
    this.root.updateMatrixWorld(true);
    const v = this.root.worldToLocal(this.head.getWorldPosition(new THREE.Vector3())), up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.head.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()).invert());
    let y = 0;
    this.parcels.forEach((p, i) => { p.position.copy(v).addScaledVector(up, this.lift + y); p.position.x += this.wob * 0.12 * (i + 1); p.rotation.set(up.z, 0.35 * i, -up.x - this.wob * 0.2 * (i + 1)); y += 0.18 * p.scale.y; });
  }
}
