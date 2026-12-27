// Builds everything you see in a route: sky, islands, scenery, letters, fans, storms.
import * as THREE from 'three';
import { prop, loadProps } from './assets.js';

const SKY = {
  morning: { top: 0x3f97de, mid: 0xb9e2f6, low: 0xffe9cd, fog: 0xcfe7f0, sun: 0xfff0d2, sunI: 2.6, hemi: 0xe9f6ff, ground: 0xc9b9a0, hemiI: 2.1, cloud: 0xffffff, cloudGlow: 0x35424d, grass: [0x7fc65a, 0x96d66c], rock: [0xc0a68d, 0xa1887a], dir: [0.55, 1, 0.45], stars: 0 },
  golden: { top: 0x3d7dc6, mid: 0xffd59a, low: 0xffb588, fog: 0xf6cfa6, sun: 0xffd9a0, sunI: 2.9, hemi: 0xffeedd, ground: 0xd0a488, hemiI: 1.9, cloud: 0xfff0e0, cloudGlow: 0x5a3a2c, grass: [0xa4bd4f, 0xbdd062], rock: [0xc99c78, 0xa87a62], dir: [0.8, 0.75, 0.4], stars: 0 },
  night: { top: 0x101a44, mid: 0x4d5794, low: 0xb488ad, fog: 0x555c93, sun: 0xe6e4ff, sunI: 2.3, hemi: 0xccd0f0, ground: 0xa596b8, hemiI: 2.3, cloud: 0xaaa9c6, cloudGlow: 0x23223a, grass: [0x5fa878, 0x74bb86], rock: [0xa196ac, 0x857a98], dir: [-0.4, 1, 0.5], stars: 1 },
};

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
export const DOT = dotTexture();

function islandGeo(r, top, rock, deep = 1) {
  const N = 30, rings = [[0, 0, 0], [0.6, 0, 0], [0.92, 0, 0], [1.0, -0.1, 0], [1.03, -0.34, 1], [0.93, -0.5, 2], [0.8, -0.35 * r * deep - 0.5, 2], [0.5, -0.75 * r * deep - 0.5, 3], [0.2, -1.1 * r * deep - 0.5, 3], [0, -1.25 * r * deep - 0.5, 3]];
  const pos = [], col = [], pts = rings.map(([k, y, c], j) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, n = j > 4 ? 0.84 + rnd() * 0.32 : j === 0 ? 1 : 0.985 + rnd() * 0.03, R = k * r * n; return [Math.cos(a) * R, y * (j > 5 ? 0.88 + rnd() * 0.24 : 1), Math.sin(a) * R, c]; }));
  const pal = [new THREE.Color(top[1]), new THREE.Color(top[0]), new THREE.Color(rock[0]), new THREE.Color(rock[1])], v = new THREE.Color();
  const tri = (...p) => { const c = Math.max(...p.map((q) => q[3])), s = 0.95 + rnd() * 0.1; v.copy(pal[c]).multiplyScalar(s); for (const q of p) { pos.push(q[0], q[1], q[2]); col.push(v.r, v.g, v.b); } };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) { const a = pts[j][i], b = pts[j][(i + 1) % N], c = pts[j + 1][i], d = pts[j + 1][(i + 1) % N]; tri(a, b, c); tri(b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

// an airmail letter that reads well from far away
let letterMat;
function letterMesh() {
  if (!letterMat) {
    const c = document.createElement('canvas'); c.width = 192; c.height = 128; const x = c.getContext('2d');
    for (let i = -8; i < 24; i++) { x.fillStyle = ['#d8383f', '#fffaf0', '#2f6fc4', '#fffaf0'][(i + 8) % 4]; x.beginPath(); x.moveTo(i * 14, 0); x.lineTo(i * 14 + 14, 0); x.lineTo(i * 14 - 114, 128); x.lineTo(i * 14 - 128, 128); x.fill(); }
    x.fillStyle = '#fffaf0'; x.fillRect(13, 13, 166, 102); x.strokeStyle = '#cdbb9a'; x.lineWidth = 5; x.beginPath(); x.moveTo(13, 14); x.lineTo(96, 74); x.lineTo(179, 14); x.stroke(); x.fillStyle = '#d8383f'; x.beginPath(); x.arc(96, 72, 15, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const face = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.8 }), side = std(0xfffaf0); letterMat = [side, side, side, side, face, face];
  }
  return mesh(new THREE.BoxGeometry(0.72, 0.48, 0.035), letterMat);
}

const ICO = new THREE.IcosahedronGeometry(1, 2), BALL = new THREE.SphereGeometry(1, 20, 14), POLE = new THREE.CylinderGeometry(1, 1, 1, 8);

export class World {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera; c.left = c.bottom = -22; c.right = c.top = 22; c.near = 1; c.far = 90; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.flash = new THREE.PointLight(0xcfd8ff, 0, 60, 1.2);
    scene.add(this.hemi, this.sun, this.sun.target, this.flash); scene.fog = new THREE.Fog(0xffffff, 40, 150);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top,mid,low,sun,glow; varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=n.y>0.?mix(mid,top,pow(clamp(n.y*1.5,0.,1.),.7)):mix(mid,low,clamp(-n.y*3.,0.,1.)); float s=max(dot(n,normalize(sun)),0.); c+=glow*(pow(s,400.)*1.6+pow(s,14.)*.22); gl_FragColor=vec4(c,1.); #include <colorspace_fragment>\n }'.replace('#include', '\n#include') }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    const sp = new Float32Array(1500 * 3); for (let i = 0; i < 1500; i++) { const a = rnd() * 6.28, y = rnd() * 0.95 + 0.04, q = Math.sqrt(1 - y * y); sp.set([Math.cos(a) * q * 380, y * 380, Math.sin(a) * q * 380], i * 3); }
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ map: DOT, size: 4.5, transparent: true, depthWrite: false, fog: false, color: 0xe8ecff })); this.stars.frustumCulled = false; scene.add(this.stars);
    this.t = 0;
  }

  setSky(name) {
    const s = this.sky = SKY[name], u = this.dome.material.uniforms; this.skyName = name;
    u.top.value.set(s.top); u.mid.value.set(s.mid); u.low.value.set(s.low); u.sun.value.set(...s.dir); u.glow.value.set(s.sun);
    this.scene.fog.color.set(s.fog); this.hemi.color.set(s.hemi); this.hemi.groundColor.set(s.ground); this.hemi.intensity = s.hemiI; this.sun.color.set(s.sun); this.sun.intensity = s.sunI; this.stars.visible = !!s.stars;
    if (this.cloudMat) { this.cloudMat.color.set(s.cloud); this.cloudMat.emissive.set(s.cloudGlow); }
  }

  async build(level, sim) {
    await loadProps(['parcel', 'pallet', 'crate', 'mailbox', 'fan', 'jack', ...level.islands.flatMap((i) => (i.props || []).map((p) => p[0])).filter((n) => n !== 'puff' && n !== 'mast')]);
    this.clear(); this.level = level; this.sim = sim; seed = 7; this.setSky(level.sky); const s = this.sky, G = this.group;
    this.islandMat = std(0xffffff, { vertexColors: true, flatShading: true }); this.rings = []; this.lamps = []; this.plats = []; this.boxes = {};
    const tufts = [], flowers = [];

    for (const p of sim.plats) {
      const d = p.d, g = new THREE.Group(); let inner = g;
      if (d.kind === 'grass' || d.kind === 'stone') {
        const stone = d.kind === 'stone';
        g.add(mesh(islandGeo(d.r, stone ? (s.stars ? [0x6f6ba0, 0x8580b5] : [0xc9b79f, 0xdccbb2]) : s.grass, s.rock, d.r > 4 ? 0.8 : 1.05), this.islandMat));
        if (!stone) {
          for (let i = 0; i < d.r * d.r * 5; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * d.r * 0.95; tufts.push([d.x + Math.cos(a) * q, d.y, d.z + Math.sin(a) * q]); }
          for (let i = 0; i < d.r * 4; i++) { const a = rnd() * 6.28, q = (0.62 + rnd() * 0.32) * d.r; flowers.push([d.x + Math.cos(a) * q, d.y, d.z + Math.sin(a) * q]); }
        }
      } else if (d.kind === 'pallet') {
        const z = prop('pallet').userData.size;
        for (const a of [-1, 1]) for (const b of [-1, 1]) { const o = prop('pallet'); o.scale.set(d.w / 2 / z.x, 2, d.d / 2 / z.z); o.position.set(a * d.w / 4, -z.y * 2, b * d.d / 4); g.add(o); }
        const cols = [0xe0474c, 0xfff3dc, 0x3e7fd0, 0xffc94d]; let k = 0;
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
          const x = a * (d.w / 2 + 0.1), q = b * (d.d / 2 + 0.1), h = 1.9 + rnd() * 0.5, bl = mesh(BALL, std(cols[k++], { roughness: 0.35 }), x * 1.12, h, q * 1.12); bl.scale.set(0.42, 0.52, 0.42);
          const st = mesh(POLE, std(0xf3e7d0), x * 1.06, h / 2 - 0.25, q * 1.06, false); st.scale.set(0.012, h - 0.2, 0.012); g.add(bl, st); this.rings.push({ bob: bl, y: h, k: k * 1.7 });
        }
      } else if (d.kind === 'crate') {
        inner = new THREE.Group(); g.add(inner); const o = prop('crate'), z = o.userData.size; o.scale.set(d.w / z.x, d.h / z.y, d.d / z.z); o.position.y = -d.h; inner.add(o);
        const cross = std(0xe0474c); for (const a of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(d.w * 1.05, 0.02, 0.2), cross, 0, 0.012, 0, false); b.rotation.y = a * Math.PI / 4; inner.add(b); }
      } else this.ferry(g, d);
      for (const [n, x, z, turn = 0, size = 1] of d.props || []) {
        const o = n === 'puff' ? this.puffTree() : n === 'mast' ? this.mast() : prop(n);
        o.position.set(x, 0, z); o.rotation.y = turn; o.scale.multiplyScalar(size); g.add(o);
        if (n === 'lamp' || n === 'globes') this.lamps.push(...(n === 'lamp' ? [[0, 1.72, 0, 0.5]] : [[-0.33, 2.95, 0, 0.6], [0.33, 2.95, 0, 0.6]]).map((l) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: 0xffbe5c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: s.stars ? 0.8 : 0.2 })); q.position.set(l[0], l[1], l[2]); q.scale.setScalar(l[3] * (s.stars ? 3.4 : 1.6)); o.add(q); return q; }));
      }
      if (d.check && d.order > 0 && d.kind !== 'ferry') {
        const m = prop('mailbox'), a = (d.cam || 0) * Math.PI / 180, bx = -d.r * 0.66, bz = d.r * 0.42; m.scale.setScalar(1.35);
        m.position.set(bx * Math.cos(a) + bz * Math.sin(a), 0, -bx * Math.sin(a) + bz * Math.cos(a)); m.rotation.y = a + 0.5;
        const flag = new THREE.Group(); flag.add(mesh(new THREE.BoxGeometry(0.035, 0.34, 0.035), std(0xf6efe0), 0, 0.17, 0), mesh(new THREE.BoxGeometry(0.03, 0.13, 0.2), std(0xe0474c, { emissive: 0x7a1218 }), 0, 0.29, 0.11)); flag.position.set(0.25, 0.32, 0); flag.rotation.x = -1.5; m.add(flag); g.add(m); this.boxes[d.id] = flag;
      }
      g.position.set(p.x, p.y, p.z); G.add(g); this.plats.push({ p, g, inner });
    }

    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), E = new THREE.Euler();
    const inst = (geo, mat, list, set, shadow = false) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; list.forEach((l, i) => { set(l, i); m.setMatrixAt(i, M.compose(V, Q, S)); if (l.c) m.setColorAt(i, C.set(l.c)); }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; G.add(m); return m; };
    const blade = new THREE.ConeGeometry(0.045, 0.2, 3); blade.translate(0, 0.12, 0);
    inst(blade, std(s.grass[1]), tufts, (l) => { V.set(...l); Q.setFromEuler(E.set((rnd() - 0.5) * 0.6, rnd() * 6, (rnd() - 0.5) * 0.6)); S.setScalar(0.7 + rnd() * 0.9); });
    const petals = [0xffffff, 0xffd45c, 0xff9ab5, 0xc9b0ff]; flowers.forEach((f) => { f.c = petals[Math.floor(rnd() * 4)]; });
    inst(new THREE.IcosahedronGeometry(0.065, 0), std(0xffffff), flowers, (l) => { V.set(l[0], l[1] + 0.14, l[2]); Q.identity(); S.set(1, 0.7, 1); });

    // sea of clouds, and quiet islands far away
    const xs = level.islands.map((i) => i.x), zs = level.islands.map((i) => i.z), x0 = Math.min(...xs) - 75, x1 = Math.max(...xs) + 75, z0 = Math.min(...zs) - 85, z1 = Math.max(...zs) + 45, floor = (this.floor = Math.min(...level.islands.map((i) => i.y)) - 15);
    this.cloudMat = std(s.cloud, { emissive: s.cloudGlow, roughness: 1 });
    const puffs = []; for (let i = 0; i < 430; i++) puffs.push([x0 + rnd() * (x1 - x0), floor - rnd() * 4, z0 + rnd() * (z1 - z0), 5 + rnd() * 8]);
    this.sea = inst(ICO, this.cloudMat, puffs, (l) => { V.set(l[0], l[1], l[2]); Q.identity(); S.set(l[3] * 1.25, l[3] * 0.55, l[3]); });
    const high = []; for (let i = 0; i < 26; i++) { const a = rnd() < 0.5 ? -1 : 1, near = level.islands[Math.floor(rnd() * level.islands.length)], x = near.x + a * (24 + rnd() * 34), y = near.y + 3 + rnd() * 16, z = near.z - 20 + rnd() * 24; if (level.islands.some((o) => Math.hypot(o.x - x, o.z - z) < 17)) continue; for (let k = 0; k < 5; k++) high.push([x + (k - 2) * 1.7, y + rnd() * 0.7, z + rnd() * 1.6, 1.2 + rnd() * 1.1 - Math.abs(k - 2) * 0.25]); }
    this.highClouds = inst(ICO, this.cloudMat, high, (l) => { V.set(l[0], l[1], l[2]); Q.identity(); S.set(l[3] * 1.3, l[3] * 0.8, l[3]); });
    for (let i = 0, made = 0; i < 60 && made < 12; i++) {
      const o = level.islands[Math.floor(rnd() * level.islands.length)], x = o.x + (rnd() - 0.5) * 110, z = o.z - 10 + (rnd() - 0.5) * 80, r = 2 + rnd() * 4;
      if (level.islands.some((q) => Math.hypot(q.x - x, q.z - z) < 24 + r)) continue; made++;
      const g = new THREE.Group(); g.add(mesh(islandGeo(r, s.grass, s.rock, 1.1), this.islandMat, 0, 0, 0, false)); for (let k = 0; k < 3; k++) { const t = this.puffTree(false); t.position.set((rnd() - 0.5) * r, 0, (rnd() - 0.5) * r); t.scale.setScalar(1 + rnd()); g.add(t); } g.position.set(x, o.y - 6 + rnd() * 9, z); G.add(g);
    }

    this.letters = sim.letters.map((l, i) => {
      const g = new THREE.Group(), e = letterMesh(); g.add(e);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: s.stars ? 0xffe9a8 : 0xfff6c8, transparent: true, opacity: s.stars ? 0.5 : 0.65, depthWrite: false })); glow.scale.setScalar(1.7); g.add(glow);
      g.position.set(l.x, l.y, l.z); G.add(g); return { l, g, e, k: i * 0.6, pop: 0 };
    });

    this.fans = sim.fans.map((f) => {
      const g = new THREE.Group(), fan = prop('fan'), box = fan.userData.size; const lay = new THREE.Group(); fan.position.y = -box.y * 0.68; lay.add(fan); lay.rotation.z = Math.PI / 2; lay.scale.setScalar(2.5 / box.z / 1.35); lay.position.y = 0.32; g.add(lay);
      const spin = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = mesh(new THREE.BoxGeometry(0.95, 0.03, 0.36), std(0x3e7fd0, { roughness: 0.4 }), 0.5, 0, 0); b.rotation.x = 0.45; const h = new THREE.Group(); h.rotation.y = i * Math.PI / 2; h.add(b); spin.add(h); } spin.position.y = 0.78; g.add(spin);
      const winds = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(f.r * 0.8, 0.035, 5, 40, 4.4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); m.rotation.x = Math.PI / 2; g.add(m); return { m, k: i / 7 }; });
      g.position.set(f.x, f.y, f.z); G.add(g); return { f, spin, winds };
    });
    this.jacks = sim.springs.map((q) => { const o = prop('jack'), i = sim.byId[q.on]; o.scale.setScalar(1.55); o.position.set(i.x + q.dx, i.y, i.z + q.dz); o.rotation.y = (i.d.cam || 0) * Math.PI / 180; G.add(o); return { q, o, k: 0 }; });
    this.zaps = sim.zaps.map((z) => {
      const i = sim.byId[z.on], g = new THREE.Group(), dark = std(0x4a4d7d, { emissive: 0x14152e }), cl = new THREE.Group();
      [[0, 0, 0, 1.3], [1.3, -0.2, 0.2, 0.95], [-1.3, -0.1, -0.2, 1], [0.3, 0.6, -0.4, 0.9]].forEach(([x, y, q, r]) => { const m = mesh(ICO, dark, x, y, q); m.scale.set(r * 1.2, r * 0.75, r); cl.add(m); }); cl.position.y = 5.6; g.add(cl);
      const ring = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.16, z.r, 48), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, depthWrite: false })), disc = new THREE.Mesh(new THREE.CircleGeometry(z.r, 48), new THREE.MeshBasicMaterial({ color: 0xffd24d, transparent: true, depthWrite: false }));
      ring.rotation.x = disc.rotation.x = -Math.PI / 2; ring.position.y = 0.05; disc.position.y = 0.04; const bolt = new THREE.Group(); let px = 0, pz = 0;
      for (let k = 0; k < 6; k++) { const nx = k === 5 ? 0 : (rnd() - 0.5) * 1.1, nz = k === 5 ? 0 : (rnd() - 0.5) * 1.1, a = new THREE.Vector3(px, 5.3 - k * 0.88, pz), b = new THREE.Vector3(nx, 5.3 - (k + 1) * 0.88, nz), m = new THREE.Mesh(POLE, new THREE.MeshBasicMaterial({ color: 0xfffbe0 })), dir = b.clone().sub(a); m.scale.set(0.08, dir.length() * 1.05, 0.08); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); bolt.add(m); px = nx; pz = nz; }
      g.add(ring, disc, bolt); g.position.set(i.x + z.dx, i.y, i.z + z.dz); G.add(g); return { z, ring, disc, bolt, dark, cl };
    });
  }

  puffTree(cast = true) {
    const night = this.sky.stars, g = new THREE.Group(), leaf = std([night ? 0x4f9a86 : 0x6dbb63, night ? 0x7a79c4 : 0xf39bb4, night ? 0x5aa08a : 0x8fcf6a][Math.floor(rnd() * 3)], { flatShading: true }), t = mesh(POLE, std(0x8a6248), 0, 0.5, 0, cast); t.scale.set(0.09, 1, 0.09); g.add(t);
    [[0, 1.45, 0, 0.62], [0.36, 1.15, 0.12, 0.42], [-0.34, 1.2, -0.1, 0.44]].forEach(([x, y, z, r]) => { const m = mesh(new THREE.IcosahedronGeometry(r, 1), leaf, x, y, z, cast); g.add(m); }); return g;
  }
  mast() {
    const g = new THREE.Group(), red = std(0xe0474c), white = std(0xf6efe0); 
    for (let k = 0; k < 6; k++) { const w0 = 0.9 - k * 0.13, w1 = w0 - 0.13; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, b = a + Math.PI / 2, P = (q, w, y) => new THREE.Vector3(Math.cos(q) * w, y, Math.sin(q) * w); for (const [u, v] of [[P(a, w0, k * 1.5), P(a, w1, k * 1.5 + 1.5)], [P(a, w0, k * 1.5), P(b, w1, k * 1.5 + 1.5)], [P(a, w0, k * 1.5), P(b, w0, k * 1.5)]]) { const m = mesh(POLE, k % 2 ? white : red), d = v.clone().sub(u); m.scale.set(0.035, d.length(), 0.035); m.position.copy(u).add(v).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m); } } }
    const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: 0xff5a4d, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); tip.position.y = 9.3; tip.scale.setScalar(2); g.add(tip); this.rings.push({ blink: tip });
    for (const y of [5.2, 7]) { const dish = mesh(new THREE.SphereGeometry(0.55, 16, 8, 0, 6.3, 0, 1), std(0xf6efe0, { side: THREE.DoubleSide }), 0.3, y, 0.4); dish.rotation.x = 1.3; g.add(dish); } return g;
  }
  ferry(g, d) {
    const wood = std(0xb98055), dark = std(0x7d4f38), cream = std(0xfff3dc), red = std(0xd8383f), blue = std(0x2f6fc4), w = d.w, q = d.d;
    for (let i = 0; i < 16; i++) g.add(mesh(new THREE.BoxGeometry(w, 0.16, q / 16 - 0.03), i % 2 ? wood : std(0xc68d60), 0, -0.08, -q / 2 + q / 32 + i * q / 16));
    const hull = mesh(new THREE.CylinderGeometry(q * 0.53, q * 0.3, 2.6, 4, 1), cream, 0, -1.45, 0); hull.rotation.y = Math.PI / 4; hull.scale.x = 1; const hw = new THREE.Group(); hw.add(hull); hw.scale.set(w / q * 1.3, 1, 1.33); g.add(hw);
    g.add(mesh(new THREE.BoxGeometry(w + 0.3, 0.3, q + 0.3), red, 0, -0.34, 0), mesh(new THREE.BoxGeometry(w + 0.1, 0.22, q + 0.1), blue, 0, -0.62, 0));
    const rail = (x, z, lx, lz) => { g.add(mesh(new THREE.BoxGeometry(lx, 0.08, lz), dark, x, 0.75, z)); const n = Math.round(Math.max(lx, lz) / 1.2); for (let i = 0; i <= n; i++) g.add(mesh(new THREE.BoxGeometry(0.07, 0.75, 0.07), dark, x + (lx > lz ? -lx / 2 + i * lx / n : 0), 0.37, z + (lz > lx ? -lz / 2 + i * lz / n : 0))); };
    this.ropes = []; this.bulbs = []; rail(0, -q / 2 + 0.05, w, 0.09); rail(-w / 2 + 0.05, 0, 0.09, q); for (const s of [-1, 1]) rail(w / 2 - 0.05, s * (q / 2 - 0.8), 0.09, 1.6);
    const env = new THREE.Group(); const n = 12; for (let i = 0; i < n; i++) { const m = mesh(new THREE.SphereGeometry(1, 6, 20, i / n * Math.PI * 2, Math.PI * 2 / n), [red, cream, blue, cream][i % 4]); env.add(m); } env.rotation.z = Math.PI / 2; const eg = new THREE.Group(); eg.add(env); eg.scale.set(10.5, 3.7, 3.9); eg.position.y = 11.4; g.add(eg);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const r = mesh(POLE, dark, a * w * 0.42, 4.6, b * (q / 2 - 0.25), false); r.scale.set(0.03, 9, 0.03); r.rotation.x = b * -0.1; g.add(r); this.ropes.push(r); }
    this.prop = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = mesh(new THREE.BoxGeometry(0.1, 2, 0.4), wood, 0, 1, 0), h = new THREE.Group(); h.rotation.x = i * 2.094; h.add(b); this.prop.add(h); } this.prop.position.set(-w / 2 - 1.5, -1.1, 0); g.add(this.prop);
    for (let i = 0; i < 13; i++) { const x = -w / 2 + 0.6 + i * (w - 1.2) / 12, l = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: [0xffd98a, 0xff9a8a, 0x9ac8ff][i % 3], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.position.set(x, 3.2 - Math.sin(i / 12 * Math.PI) * 0.7, -q / 2 + 0.1); l.scale.setScalar(0.8); g.add(l); this.bulbs.push(l); }
  }

  raiseFlag(id) { const f = this.boxes[id]; if (f) f.userData.up = 1; }

  update(dt, focus) {
    const t = (this.t += dt), sim = this.sim; if (!sim) return;
    this.dome.position.copy(focus); this.stars.position.copy(focus);
    const d = this.sky.dir; this.sun.target.position.copy(focus); this.sun.position.set(focus.x + d[0] * 30, focus.y + d[1] * 34, focus.z + d[2] * 30);
    for (const { p, g, inner } of this.plats) {
      g.position.set(p.x, p.y, p.z);
      if (p.d.crumble) {
        if (p.state === 'shake') { inner.position.set(Math.sin(t * 60) * 0.04, -p.t * 0.12, Math.cos(t * 53) * 0.04); inner.scale.setScalar(1); }
        else if (p.state === 'gone') { inner.position.y -= dt * (3 + p.t * 22); inner.rotation.x += dt * 0.7; inner.rotation.z += dt * 0.5; inner.visible = p.t < 1.2; }
        else { inner.visible = true; inner.position.multiplyScalar(0); inner.rotation.set(0, 0, 0); }
      }
    }
    for (const r of this.rings) { if (r.bob) r.bob.position.y = r.y + Math.sin(t * 1.7 + r.k) * 0.06; else r.blink.material.opacity = 0.35 + 0.65 * (Math.sin(t * 3) > 0 ? 1 : 0); }
    for (const f of Object.values(this.boxes)) f.rotation.x += ((f.userData.up ? 0 : -1.5) - f.rotation.x) * Math.min(1, dt * 7);
    for (const o of this.letters) {
      if (o.l.got) { o.pop += dt * 4; if (o.pop > 1) { o.g.visible = false; continue; } o.g.visible = true; o.g.scale.setScalar(Math.max(0.01, 1 + Math.sin(o.pop * 3.1) * 0.6 - o.pop)); o.g.position.y += dt * 3; continue; }
      o.pop = 0; o.g.visible = true; o.g.scale.setScalar(1); o.g.position.y = o.l.y + Math.sin(t * 2.4 + o.k) * 0.1; o.e.rotation.y = Math.sin(t * 1.5 + o.k) * 0.9;
    }
    for (const { f, spin, winds } of this.fans) { spin.rotation.y += dt * 16; for (const w of winds) { const k = (w.k + t * 0.42) % 1; w.m.position.y = 1 + k * (f.h - 0.8); w.m.rotation.z = t * 2 + w.k * 9; w.m.material.opacity = Math.sin(k * Math.PI) * 0.6; const s = 0.8 + k * 0.35; w.m.scale.set(s, s, 1); } }
    for (const j of this.jacks) { j.k = Math.max(0, j.k - dt * 1.6); const q = Math.sin(j.k * 18) * j.k; j.o.scale.set(1.55 * (1 - q * 0.25), 1.55 * (1 + q * 0.5 + Math.sin(t * 3) * 0.015), 1.55 * (1 - q * 0.25)); }
    let fl = 0;
    for (const z of this.zaps) {
      const s = z.z.phaseNow, warn = s === 'warn' ? z.z.k : 0; z.bolt.visible = s === 'strike'; z.ring.material.opacity = s === 'calm' ? 0.3 : 1; z.disc.material.opacity = s === 'strike' ? 0.8 : warn * 0.45 * (0.7 + 0.3 * Math.sin(t * 30)); z.dark.emissive.setHex(s === 'strike' ? 0xb8b0ff : s === 'warn' && Math.sin(t * 34) > 0.3 ? 0x5a4fa8 : 0x14152e); z.cl.position.x = Math.sin(t + z.z.r) * 0.12;
      if (s === 'strike') { fl = 260; this.flash.position.set(sim.byId[z.z.on].x, sim.byId[z.z.on].y + 3, sim.byId[z.z.on].z); }
    }
    this.flash.intensity += (fl - this.flash.intensity) * Math.min(1, dt * 18);
    if (this.prop) this.prop.rotation.x += dt * 7;
    this.sea.position.x = Math.sin(t * 0.02) * 12; this.highClouds.position.x = Math.sin(t * 0.03) * 6;
  }

  clear() {
    this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); this.group.clear(); this.sim = null; this.prop = null;
  }
}
