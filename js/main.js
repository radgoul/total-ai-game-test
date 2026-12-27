// Sky Hop: Special Delivery. Ties the rules (sim.js), the world and the crew together.
import * as THREE from 'three';
import { SET } from './settings.js';
import { LEVELS } from './levels.js';
import { Sim } from './sim.js';
import { World, DOT } from './world.js';
import { loadCrew, CREW } from './assets.js';
import * as audio from './audio.js';

const $ = (s) => document.querySelector(s), canvas = $('#game'), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const first = (who) => CREW[who].name.split(' ').find((w) => !/Static|Captain/.test(w));

// ---------- save ----------
const KEY = 'sky-hop-save-1';
const save = { best: {}, crew: ['pippa'], who: 'pippa', end: false, muted: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* start fresh */ }
if (!CREW[save.who]) save.who = 'pippa';
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private window */ } };

// ---------- picture ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#loading p').textContent = '3D graphics could not start in this browser. Try Chrome or Edge.'; throw e; }
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.1, 900), world = new World(scene);
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 70 : 56; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// little puffs: dust, sparkles, confetti
const MAXP = 700, parts = Array.from({ length: MAXP }, () => ({ life: 0 })); let pi = 0;
const pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 4), pSize = new Float32Array(MAXP);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('tint', new THREE.BufferAttribute(pCol, 4)); pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
const pMesh = new THREE.Points(pGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: DOT }, h: { value: 700 } }, vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 c; uniform float h; void main(){ c=tint; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=size*h/-p.z; }', fragmentShader: 'uniform sampler2D map; varying vec4 c; void main(){ gl_FragColor=vec4(c.rgb,c.a*texture2D(map,gl_PointCoord).a);\n#include <colorspace_fragment>\n}' }));
pMesh.frustumCulled = false; scene.add(pMesh); const tmpC = new THREE.Color();
function puff(x, y, z, n, { color = 0xffffff, speed = 1.6, up = 1, size = 0.35, life = 0.5, grav = 0, spread = 0.2 } = {}) {
  for (let i = 0; i < n; i++) { const p = parts[pi = (pi + 1) % MAXP], a = Math.random() * 6.28, s = speed * (0.4 + Math.random() * 0.8); tmpC.set(Array.isArray(color) ? color[i % color.length] : color); Object.assign(p, { x: x + Math.cos(a) * spread, y, z: z + Math.sin(a) * spread, vx: Math.cos(a) * s, vy: up * (0.3 + Math.random()), vz: Math.sin(a) * s, life, max: life * (0.7 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.7), r: tmpC.r, g: tmpC.g, b: tmpC.b, grav }); p.life = p.max; }
}
function stepParts(dt) {
  parts.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 1.8 * dt; p.vz *= 1 - 1.8 * dt; } const k = Math.max(0, p.life / (p.max || 1)); pPos[i * 3] = p.x || 0; pPos[i * 3 + 1] = p.y || -99; pPos[i * 3 + 2] = p.z || 0; pCol[i * 4] = p.r; pCol[i * 4 + 1] = p.g; pCol[i * 4 + 2] = p.b; pCol[i * 4 + 3] = Math.min(1, k * 1.8); pSize[i] = p.life > 0 ? p.size : 0; });
  pMesh.material.uniforms.h.value = renderer.domElement.height * 0.9; for (const k of ['position', 'tint', 'size']) pGeo.attributes[k].needsUpdate = true;
}
const CONFETTI = [0xe0474c, 0xffd45c, 0x3e7fd0, 0xffffff, 0x7fc65a];

// landing marker and the paper plane
const spot = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), new THREE.MeshBasicMaterial({ color: 0x16203a, transparent: true, opacity: 0.35, depthWrite: false })); spot.rotation.x = -Math.PI / 2; scene.add(spot);
const plane = new THREE.Group(); {
  const V = { n: [0, 0, 1.35], l: [-0.95, 0.16, -0.85], r: [0.95, 0.16, -0.85], cl: [-0.13, 0.02, -0.85], cr: [0.13, 0.02, -0.85], k: [0, -0.36, -0.8] }, tri = (list, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((q) => q), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8, flatShading: true })); m.castShadow = true; plane.add(m); };
  const mix = (a, b, t, y = 0.008) => a.map((v, i) => v + (b[i] - v) * t + (i === 1 ? y : 0));
  tri([V.n, V.cl, V.l, V.n, V.r, V.cr], 0xfffaf0); tri([V.n, V.k, V.cl, V.n, V.cr, V.k], 0xe9dfca);
  for (const [w, c] of [[V.l, V.cl], [V.r, V.cr]]) for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.115, b = a + 0.07, e = (t, d) => mix(mix(V.n, w, t), mix(V.n, c, t), d); tri([e(a, 0), e(b, 0), e(b, 0.13), e(a, 0), e(b, 0.13), e(a, 0.13)], i % 2 ? 0x2f6fc4 : 0xd8383f); }
}
plane.visible = false; scene.add(plane);
const marker = new THREE.Group(); { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#d8383f'; x.beginPath(); x.arc(64, 54, 46, 0, 7); x.fill(); x.beginPath(); x.moveTo(44, 90); x.lineTo(84, 90); x.lineTo(64, 122); x.fill(); x.fillStyle = '#c99a66'; x.fillRect(38, 34, 52, 40); x.fillStyle = '#fff6e2'; x.fillRect(59, 34, 10, 40); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, toneMapped: false })); marker.add(s); } scene.add(marker);

// ---------- state ----------
let state = 'loading', index = 0, level = null, sim = null, hero = null, npcs = [], idle = 0, landT = 0, trick = null, squash = 0, stepT = 0, bank = 0, planeK = 0, party = null, results = null, autopilot = null, loadId = 0;
const cam = { yaw: 0, user: 0, pitch: 0, idle: 9, pos: new THREE.Vector3(), look: new THREE.Vector3(), shake: 0, fov: 0 };

// ---------- input ----------
const keys = new Set(), input = { x: 0, z: 0, jump: false, pressed: false }; let touch = { id: null, x: 0, y: 0, jump: false }, padWas = {}, jumpWas = false, tapped = false;
const JUMPS = ['Space'], used = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
addEventListener('keydown', (e) => {
  audio.unlock(); if (e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = e.target.closest?.('button');
  if (used.has(e.code) && !onButton) e.preventDefault(); if (e.repeat) return;
  if (e.code === 'KeyM') return mute();
  if (state === 'title' && !onButton && (e.code === 'Space' || e.code === 'Enter')) { $('.route.go')?.click(); return; }
  if (state === 'results' && !onButton && e.code === 'Enter' && results.t > 1) return act('next');
  if (state === 'ending' && e.code === 'Space' && !onButton) { party.t = Math.max(party.t, party.next); return; }
  if (e.code === 'KeyP' || e.code === 'Escape') return pause();
  if (state !== 'playing') return;
  if (e.code === 'KeyR') return act('restart');
  keys.add(e.code); if (JUMPS.includes(e.code)) tapped = true;
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); touch.jump = false; if (state === 'playing' && !autopilot) pause(); });
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock(); canvas.setPointerCapture?.(e.pointerId);
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.5 && touch.id === null) { touch.id = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY; Object.assign($('#stick').style, { left: `${e.clientX - 64}px`, top: `${e.clientY - 64}px`, bottom: 'auto' }); } else drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (e.pointerId === touch.id) { let x = (e.clientX - touch.ox) / 52, y = (e.clientY - touch.oy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touch.x = x; touch.y = y; $('#stick i').style.transform = `translate(${x * 42}px,${y * 42}px)`; }
  else if (drag?.id === e.pointerId) { cam.user -= (e.clientX - drag.x) * 0.0055; cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * 0.004, -0.35, 0.75); drag.x = e.clientX; drag.y = e.clientY; cam.idle = 0; }
});
const lift = (e) => { if (e.pointerId === touch.id) { touch.id = null; touch.x = touch.y = 0; $('#stick i').style.transform = ''; $('#stick').style.cssText = ''; } if (drag?.id === e.pointerId) drag = null; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
$('#jump-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); touch.jump = true; tapped = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('#jump-btn').addEventListener(n, () => { touch.jump = false; });
$('#pause-btn').addEventListener('click', pause);

function readInput(dt) {
  const on = (...c) => (c.some((k) => keys.has(k)) ? 1 : 0);
  let x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + touch.x, y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - touch.y, jump = on(...JUMPS) || touch.jump;
  const pad = [...(navigator.getGamepads?.() || [])].find((g) => g?.connected && g.buttons.length > 9);
  if (pad) { const dz = (v) => (Math.abs(v) > 0.18 ? v : 0); x += dz(pad.axes[0]); y -= dz(pad.axes[1]); jump ||= pad.buttons[0].pressed; if (dz(pad.axes[2])) { cam.user -= dz(pad.axes[2]) * dt * 2.6; cam.idle = 0; } if (pad.buttons[9].pressed && !padWas.start) pause(); padWas.start = pad.buttons[9].pressed; }
  if (on('KeyQ')) { cam.user += dt * 2; cam.idle = 0; } if (on('KeyE')) { cam.user -= dt * 2; cam.idle = 0; }
  const a = cam.yaw + cam.user, s = Math.sin(a), c = Math.cos(a), l = Math.max(1, Math.hypot(x, y));
  input.x = (x * c - y * s) / l; input.z = (-x * s - y * c) / l; input.jump = !!jump; input.pressed = tapped || (!!jump && !jumpWas); jumpWas = !!jump; tapped = false;
}

// ---------- words on screen ----------
let tipT = 0, toastT = 0, talk = null;
const tip = (t, s = 6) => { if (!t) return; $('#tip').textContent = t; $('#tip').classList.add('on'); tipT = s; };
const toast = (t, s = 1.5) => { $('#toast').textContent = t; $('#toast').classList.add('on'); toastT = s; };
const say = (npc, lines, hold = 3.6) => { talk = { npc, lines: [...lines], t: hold, hold }; showLine(); };
function showLine() { $('#bubble b').textContent = CREW[talk.npc.who].name; $('#bubble p').textContent = talk.lines[0]; audio.tone(330 + talk.npc.who.length * 40, 0.07, { vol: 0.05 }); audio.tone(420 + talk.npc.who.length * 40, 0.07, { vol: 0.05, delay: 0.08 }); }
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function hudAll() {
  $('#hud-letters b').textContent = sim.got; $('#hud-letters span').textContent = `/ ${sim.letters.length}`;
  $('#hud-parcels').innerHTML = ''; for (const n of npcs.filter((q) => q.d.role !== 'giver')) { const i = document.createElement('i'); i.textContent = first(n.who); i.className = n.d.done ? 'done' : ''; $('#hud-parcels').append(i); }
}

// ---------- events from the rules ----------
function onEvent(e, d) {
  const p = sim.p;
  if (e === 'jump') { audio.play('whoosh', { vol: 0.35, rate: 1.25 }); audio.tone(300, 0.13, { to: 560, vol: 0.07 }); puff(p.x, p.y + 0.1, p.z, 7, { size: 0.3 }); squash = -0.2; trick = null; }
  else if (e === 'land') { const k = clamp(-d.speed / 20, 0.12, 1); audio.play('land', { vol: 0.25 + k * 0.6, rate: 1.1 - k * 0.2 }); if (d.plat.d.kind !== 'grass') audio.play('step_wood1', { vol: 0.5 }); puff(p.x, p.y + 0.08, p.z, 5 + k * 12, { size: 0.35 + k * 0.2, speed: 1.5 + k * 2 }); squash = 0.1 + k * 0.22; landT = 0; if (d.speed < -18) { landT = 0.42; cam.shake = 0.25; } }
  else if (e === 'glide') { audio.play('rustle', { vol: 0.35, rate: 1.5 }); planeK = Math.max(planeK, 0.01); }
  else if (e === 'spring') { audio.play('plop', { vol: 0.9, rate: 0.8 }); audio.tone(180, 0.5, { to: 900, vol: 0.13, type: 'square' }); world.jacks.find((j) => j.q.on === d.on).k = 1; squash = -0.4; trick = 'flip'; puff(p.x, p.y + 0.6, p.z, 26, { color: CONFETTI, up: 4, grav: 6, size: 0.24, life: 0.9, speed: 3 }); }
  else if (e === 'letter') { const n = sim.got; audio.play('coin_clink', { vol: 0.4, rate: 1.2 }); audio.tone([523, 587, 659, 784, 880][n % 5] * (n % 10 > 4 ? 2 : 1), 0.18, { vol: 0.13 }); puff(d.x, d.y, d.z, 9, { color: 0xffe58a, size: 0.24, up: 1.5 }); hudAll(); const el = $('#hud-letters'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); if (n === sim.letters.length) { toast('Every letter found!'); audio.play('magic', { vol: 0.7 }); } }
  else if (e === 'arrive') { if (d.d.tip && state !== 'title') tip(document.body.classList.contains('touch') && d.d.touchTip || d.d.tip); }
  else if (e === 'check') { world.raiseFlag(d.id); if (world.boxes[d.id]) { audio.play('bell', { vol: 0.35, rate: 1.3 }); toast('Checkpoint', 0.9); } }
  else if (e === 'shake') audio.play('step_wood2', { vol: 0.9, rate: 0.6 });
  else if (e === 'crumble') { audio.play('step_wood3', { vol: 0.9, rate: 0.5 }); puff(d.x, d.y, d.z, 14, { color: 0xc99a66, size: 0.5, spread: 1 }); }
  else if (e === 'warn') { if (Math.hypot(sim.byId[d.on].x - p.x, sim.byId[d.on].z - p.z) < 14) audio.tone(900, 0.5, { to: 1300, vol: 0.04, type: 'square' }); }
  else if (e === 'strike') { if (Math.hypot(sim.byId[d.on].x - p.x, sim.byId[d.on].z - p.z) < 30) audio.play('thunder_near', { vol: 0.55, rate: 1.3 }); }
  else if (e === 'fell' || e === 'zapped') { toast(e === 'fell' ? 'Whoops! Back to the mailbox' : 'Zapped!'); audio.tone(420, 0.45, { to: 110, vol: 0.12 }); $('#flash').style.transition = 'none'; $('#flash').style.opacity = 0.85; requestAnimationFrame(() => { $('#flash').style.transition = 'opacity .45s'; $('#flash').style.opacity = 0; }); }
  else if (e === 'respawn') { landT = 0; trick = null; idle = 0; planeK = 0; snapCamera(); if (hero) { hero.root.rotation.set(0, p.facing, 0); hero.play('Dizzy', { fade: 0.05 }); trick = 'dizzy'; stepT = 0.9; } }
  else if (e === 'deliver' || e === 'finish') {
    const n = npcs.find((q) => q.d === d); hero.carry(Math.max(0, hero.parcels.length - 1)); n.actor.carry(1); hudAll(); audio.play('catch', { vol: 0.9 }); audio.play('win', { vol: e === 'finish' ? 0.8 : 0.45 }); toast(`Delivered to ${first(n.who)}!`, 1.8);
    puff(d.x, d.y + 1.4, d.z, 40, { color: CONFETTI, up: 5, grav: 7, size: 0.22, life: 1.4, speed: 3 }); n.actor.play('Cheer', { again: true }); n.cheer = 2.6; say(n, n.swapped ? ['Ooh, a delivery! Is this how it feels? I love it.'] : d.say, 3.6);
    if (e === 'finish') { state = 'finish'; results = { t: 0 }; hero.play('Victory', { again: true }); keys.clear(); }
  }
}

// ---------- loading a route ----------
async function load(i, { title = false } = {}) {
  const id = ++loadId; state = 'loading'; $('#loading').classList.remove('off'); hideAll(); document.body.classList.remove('playing');
  try {
    const L = LEVELS[i], s = new Sim(L, (e, d) => onEvent(e, d)), who = save.who;
    const cast = title ? [] : L.npcs.map((n) => (n.who === who ? 'pippa' : n.who));
    const [h, ...actors] = await Promise.all([loadCrew(who), ...cast.map(loadCrew)]); if (id !== loadId) return false;
    await world.build(L, s); if (id !== loadId) return false;
    hero && scene.remove(hero.root); npcs.forEach((n) => scene.remove(n.actor.root)); party?.crew.forEach((a) => scene.remove(a.root)); party = null; results = null; talk = null;
    index = i; level = L; sim = s; hero = h; scene.add(hero.root); autopilot = null;
    npcs = title ? [] : s.npcs.map((d, k) => { const a = actors[k]; a.root.position.set(d.x, d.y, d.z); scene.add(a.root); a.play(d.rest); a.update(k * 0.7); return { d, actor: a, who: cast[k], swapped: cast[k] !== d.who, cheer: 0, met: false }; });
    if (!title) hero.carry(2); hero.play('Idle'); Object.assign(cam, { yaw: 0, user: 0, pitch: 0, idle: 9 }); trick = null; landT = 0; planeK = 0; squash = 0; keys.clear(); snapCamera(); renderer.compile(scene, camera);
    $('#loading').classList.add('off'); return true;
  } catch (err) { console.error(err); $('#loading p').textContent = 'Some game files are missing. Please start the game with "Play Sky Hop".'; return false; }
}
const hideAll = () => { for (const s of ['#title', '#paused', '#results', '#ending', '#hud']) $(s).hidden = true; $('#tip').classList.remove('on'); $('#toast').classList.remove('on'); $('#bubble').classList.remove('on'); };

async function start(i) {
  audio.unlock(); if (!(await load(i))) return; state = 'playing'; $('#hud').hidden = false; document.body.classList.add('playing'); hudAll(); toast(level.name, 2); audio.setMusic(level.sky); audio.quiet(false); canvas.focus?.();
  const g = npcs[0]; if (g) { g.met = true; g.actor.play(g.d.clip); g.cheer = 3.4; say(g, g.swapped ? [`Morning, ${first(save.who)}! I'm on desk duty today, so the parcels are yours.`] : g.d.say); }
}
async function map() { if (!(await load(0, { title: true }))) return; state = 'title'; $('#title').hidden = false; drawTitle(); audio.setMusic('morning'); hero.play('Wave'); idle = 0; }

function drawTitle() {
  const R = $('#routes'), C = $('#couriers'); R.innerHTML = C.innerHTML = ''; let suggested = false;
  LEVELS.forEach((l, i) => {
    const b = document.createElement('button'), best = save.best[i], open = i === 0 || save.best[i - 1]; b.className = 'route'; b.disabled = !open;
    b.innerHTML = '<b></b><small></small><span class="mini"><i></i><i></i><i></i></span>'; b.querySelector('b').textContent = l.name; b.querySelector('small').textContent = best ? `Best ${clock(best.time)}, ${best.letters} of ${l.letters.length} letters` : open ? l.sub : 'Finish the route before this one';
    if (best) [true, best.all, best.fast].forEach((v, k) => v && b.querySelectorAll('i')[k].classList.add('on'));
    if (open && !best && !suggested) { b.classList.add('go'); suggested = true; } b.onclick = () => start(i); R.append(b);
  });
  if (!suggested) R.firstChild.classList.add('go');
  for (const who of Object.keys(CREW)) { const b = document.createElement('button'), open = save.crew.includes(who); b.textContent = open ? first(who) : '?'; b.title = open ? CREW[who].name : 'Deliver to them to unlock'; b.disabled = !open; b.setAttribute('aria-pressed', who === save.who); b.setAttribute('aria-label', b.title); b.onclick = async () => { audio.unlock(); audio.play('click'); save.who = who; store(); const h = await loadCrew(who); if (state !== 'title' || save.who !== who) return; scene.remove(hero.root); hero = h; scene.add(h.root); h.play('Wave'); idle = 0; drawTitle(); }; C.append(b); }
}
function mute() { save.muted = !audio.muted; audio.setMuted(save.muted); store(); $('[data-do=mute]').textContent = `Sound: ${save.muted ? 'off' : 'on'}`; }
function pause() { if (state === 'playing') { state = 'paused'; keys.clear(); $('#paused').hidden = false; $('#paused .main').focus(); audio.quiet(true); } else if (state === 'paused') { state = 'playing'; $('#paused').hidden = true; document.activeElement?.blur(); audio.quiet(false); } }
function act(what) { audio.unlock(); audio.play('click', { vol: 0.7 }); if (what === 'resume') pause(); else if (what === 'mute') mute(); else if (what === 'restart') start(index); else if (what === 'map') map(); else if (what === 'next') { if (index < LEVELS.length - 1) start(index + 1); else ending(); } }
document.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', () => act(b.dataset.do)));

function showResults() {
  state = 'results'; document.body.classList.remove('playing'); const got = sim.got, all = got === sim.letters.length, fast = sim.clock <= level.par, old = save.best[index];
  save.best[index] = { time: Math.min(sim.clock, old?.time ?? 1e9), letters: Math.max(got, old?.letters ?? 0), all: all || !!old?.all, fast: fast || !!old?.fast };
  const fresh = level.npcs.filter((n) => n.role !== 'giver' && !save.crew.includes(n.who)).map((n) => n.who); save.crew.push(...fresh); store();
  $('#hud').hidden = true; $('#tip').classList.remove('on'); $('#results').hidden = false; $('#res-route').textContent = level.name;
  $('#stamps').innerHTML = ''; for (const [on, big, small] of [[true, '2 / 2', 'Parcels'], [all, `${got} / ${sim.letters.length}`, 'Letters'], [fast, clock(sim.clock), `Under ${clock(level.par)}`]]) { const s = document.createElement('div'); s.className = `stamp${on ? ' on' : ''}`; const e = document.createElement('em'); e.textContent = big; s.append(e, small); $('#stamps').append(s); if (on) audio.play('step_wood1', { vol: 1, rate: 0.7, delay: 0.1 + 0.25 * ($('#stamps').children.length - 1) }); }
  $('#res-line').textContent = sim.falls ? `${sim.falls} ${sim.falls === 1 ? 'tumble' : 'tumbles'}. The parcels were fine.` : 'Not a single tumble. Very professional.';
  $('#res-new').textContent = fresh.length ? `New couriers: ${fresh.map(first).join(' and ')}` : ''; $('[data-do=next]').textContent = index < LEVELS.length - 1 ? 'Next route' : 'Open the last parcel';
}

// ---------- the ending ----------
async function ending() {
  if (!(await load(2, { title: true }))) return;
  $('#loading').classList.remove('off'); const others = Object.keys(CREW).filter((w) => w !== save.who), crew = await Promise.all(others.map(loadCrew)); $('#loading').classList.add('off');
  const f = sim.byId.ferry; sim.p.x = f.x + 1; sim.p.y = f.y; sim.p.z = f.z; sim.p.facing = 0.5; hero.root.position.set(f.x + 1, f.y, f.z); hero.carry(1); hero.play('Idle');
  const spots = [[-1.2, -0.4], [3.1, -0.9], [-3.1, 0.7], [1.2, -2.1], [-1.4, -2.3]], lead = others.indexOf('marlow') < 0 ? 0 : others.indexOf('marlow'); [crew[0], crew[lead]] = [crew[lead], crew[0]]; [others[0], others[lead]] = [others[lead], others[0]];
  crew.forEach((a, i) => { a.root.position.set(f.x + spots[i][0], f.y, f.z + spots[i][1]); a.root.rotation.y = i ? 0.4 : 1.3; a.root.visible = i === 0; a.play('Idle'); scene.add(a.root); });
  party = { t: 0, crew, others, next: 0, step: 0, f }; state = 'ending'; sim.letters.forEach((l) => { l.got = true; }); world.letters.forEach((l) => { l.pop = 9; }); world.ropes.forEach((r) => { r.visible = false; }); hero.root.scale.setScalar(1); audio.setMusic(null);
}
function stepParty(dt) {
  const P = party, me = first(save.who), lead = { who: P.others[0], actor: P.crew[0], d: { y: P.f.y } }; P.t += dt;
  const beats = [
    [0.4, () => say(lead, ['Read the label out loud, rookie.'], 3.2)], [3.8, () => say(lead, [`"To ${me}. Sky Courier, First Class."`], 3.2)], [7.2, () => { say(lead, ['It was for you the whole time. Open it!'], 2.6); }],
    [9.6, () => { hero.carry(0); hero.play('Cheer'); P.crew.forEach((a) => { a.root.visible = true; }); world.setSky('morning'); world.bulbs.forEach((b) => { b.material.opacity = 0.3; }); audio.play('train_horn', { vol: 0.5 }); audio.play('win'); audio.setMusic('party'); audio.quiet(false); toast('SURPRISE!', 2.4); talk = null; const p = hero.root.position; puff(p.x, p.y + 2, p.z, 160, { color: CONFETTI, up: 7, grav: 6, size: 0.26, life: 2.4, speed: 5 }); }],
    [11.4, () => { hero.play('Dance'); ['Groove', 'Dance', 'Arm pump', 'Clap', 'Cheer'].forEach((c, i) => P.crew[i].play(c)); }],
    [15.5, () => { save.end = true; store(); $('#ending').hidden = false; const all = Object.values(save.best), n = all.reduce((a, b) => a + b.letters, 0), t = LEVELS.reduce((a, l) => a + l.letters.length, 0), st = all.reduce((a, b) => a + 1 + !!b.all + !!b.fast, 0); $('#end-line').textContent = `${st} of 9 stamps, ${n} of ${t} letters. ${st === 9 ? 'A perfect record!' : 'The rest are still out there.'}`; }],
  ];
  while (P.step < beats.length && P.t >= beats[P.step][0]) { beats[P.step][1](); P.step++; } P.next = beats[P.step]?.[0] ?? P.t;
  if (P.step >= 4 && Math.random() < dt * 7) puff(P.f.x + (Math.random() - 0.5) * 12, P.f.y + 5.5, P.f.z + (Math.random() - 0.5) * 7, 5, { color: CONFETTI, up: 0, grav: 1.6, size: 0.24, life: 3, speed: 1 });
  P.crew.forEach((a) => a.update(dt)); hero.update(dt);
  const a = 0.35 + Math.sin(P.t * 0.16) * 0.55, r = P.step >= 4 ? 8.6 : 5.6, target = new THREE.Vector3(P.f.x + (P.step >= 4 ? 0.8 : 0), P.f.y + 1.15, P.f.z - 0.3);
  if (P.step >= 6 && innerWidth > 900) target.x += 2.4 * Math.cos(a), target.z -= 2.4 * Math.sin(a);
  const want = new THREE.Vector3(target.x + Math.sin(a) * r, target.y + r * 0.2, target.z + Math.cos(a) * r); if (P.t < 0.1) camera.position.copy(want); camera.position.lerp(want, 1 - Math.exp(-2.5 * dt)); cam.look.lerp(target, P.t < 0.1 ? 1 : 1 - Math.exp(-4 * dt)); camera.lookAt(cam.look); world.update(dt, target);
}

// ---------- the courier ----------
function stepHero(dt) {
  const p = sim.p, sp = Math.hypot(p.vx, p.vz), run = Math.hypot(input.x, input.z) > 0.05 && sp > 0.8; hero.root.position.set(p.x, p.y, p.z);
  const turn = Math.atan2(Math.sin(p.facing - hero.root.rotation.y), Math.cos(p.facing - hero.root.rotation.y)); hero.root.rotation.order = 'YXZ'; hero.root.rotation.y = p.facing;
  bank += (clamp(-turn / Math.max(dt, 0.004) * 0.13, -0.5, 0.5) - bank) * (1 - Math.exp(-7 * dt)); landT -= dt; stepT -= dt;
  if (state === 'finish') { /* keeps the victory pose */ }
  else if (p.ground) {
    if (trick === 'dizzy' && (run || stepT < 0)) trick = null; if (trick === 'flip') trick = null;
    if (run) { landT = 0; idle = 0; hero.play(sp > 4.5 ? 'Run' : 'Jog', { speed: sp > 4.5 ? sp / 6 : 0.6 + sp / 6, fade: 0.12 }); if (stepT <= 0) { stepT = 1.75 / Math.max(3, sp); const k = p.ground.d.kind; audio.play(`${k === 'grass' ? 'step_grass' : 'step_wood'}${1 + Math.floor(Math.random() * 3)}`, { vol: 0.3, rate: 0.95 + Math.random() * 0.2 }); if (sp > 5) puff(p.x, p.y + 0.06, p.z, 1, { size: 0.26, speed: 0.4, up: 0.5, life: 0.35 }); } }
    else if (landT > 0) hero.play('Hero landing', { once: true, from: 0.42, speed: 1.6, fade: 0.05 });
    else if (!trick) { idle += dt; hero.play(idle > 7 ? ['Groove', 'Wave', 'Arm pump'][Math.floor(idle / 7) % 3] : 'Idle', { fade: 0.18 }); }
  } else {
    idle = 0; if (p.gliding) { trick = null; hero.play('Glide', { fade: 0.14 }); }
    else if (trick === 'flip') hero.play('Backflip', { once: true, from: 0.2, speed: 1.9, fade: 0.06 });
    else if (p.vy > -3) hero.play('Jump', { once: true, from: 0.28, speed: 0.75, fade: 0.08 }); else hero.play('Fall', { fade: 0.2 });
  }
  squash += (0 - squash) * (1 - Math.exp(-11 * dt)); hero.root.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
  planeK = clamp(planeK + (p.gliding ? dt * 7 : -dt * 7), 0, 1); plane.visible = planeK > 0.02; const pop = planeK * (1.25 - planeK * 0.25), rise = p.inFan && p.gliding ? -0.2 : 0.06;
  hero.root.rotation.x = p.gliding ? rise : 0; hero.root.rotation.z = p.gliding ? bank : 0;
  plane.position.set(p.x, p.y + 0.36 + Math.sin(world.t * 7) * 0.03, p.z); plane.rotation.set(rise, p.facing, bank * 1.3, 'YXZ'); plane.scale.setScalar(Math.max(0.01, pop) * 1.25);
  if (p.gliding && Math.random() < dt * 40) for (const s of [-1, 1]) puff(p.x + Math.cos(p.facing) * s * 1.05 - Math.sin(p.facing) * 0.9, p.y + 0.5, p.z - Math.sin(p.facing) * s * 1.05 - Math.cos(p.facing) * 0.9, 1, { size: 0.16, speed: 0, up: 0, life: 0.55, spread: 0 });
  hero.update(dt, p.vx * Math.cos(p.facing) * 0 + turn * 6 + (p.ground ? 0 : p.vy * 0.03));
  let below = null; for (const q of sim.plats) if (q.state !== 'gone' && q.y <= p.y + 0.05 && sim.over(q, p.x, p.z, 0) && (!below || q.y > below.y)) below = q;
  spot.visible = !!below && !p.ground; if (below) { spot.position.set(p.x, below.y + 0.06, p.z); const h = p.y - below.y; spot.scale.setScalar(clamp(1.15 - h * 0.05, 0.5, 1.15)); spot.material.opacity = 0.5; }
  audio.loop('amb_wind', state === 'paused' ? 0.05 : clamp((p.ground ? 0.06 : 0.1) + (p.gliding ? 0.2 : 0) + Math.max(0, -p.vy - 8) * 0.02 + (p.inFan ? 0.2 : 0), 0, 0.5)); audio.loop('amb_birds', level.sky === 'morning' ? 0.16 : level.sky === 'golden' ? 0.08 : 0);
}
function stepCrew(dt) {
  const p = sim.p; let want = null;
  for (const n of npcs) {
    const d = Math.hypot(n.d.x - p.x, n.d.z - p.z); n.actor.root.visible = d < 60; if (d >= 60) continue;
    if (n.cheer > 0) { n.cheer -= dt; if (n.cheer <= 0) n.actor.play(n.d.role !== 'giver' && n.d.done ? 'Wave' : n.d.rest, { fade: 0.3 }); }
    if (n.d.near && !n.met && n.d.wait && !n.d.done) { n.met = true; if (!talk || talk.npc !== n) say(n, n.swapped ? ['Over here! I kept your spot warm.'] : n.d.wait, 3); if (n.d.rest !== 'Fix it') { n.actor.play('Over here'); n.cheer = 2; } }
    const face = d < 9 ? Math.atan2(p.x - n.d.x, p.z - n.d.z) : -(sim.byId[n.d.on].d.cam || 0) * -Math.PI / 180, r = n.actor.root.rotation; r.y += Math.atan2(Math.sin(face - r.y), Math.cos(face - r.y)) * (1 - Math.exp(-5 * dt)); n.actor.update(dt);
    if (n.d.role !== 'giver' && !n.d.done && !want) want = n;
  }
  marker.visible = !!want && state === 'playing'; if (want) { marker.position.set(want.d.x, want.d.y + 2.75 + Math.sin(world.t * 3) * 0.12, want.d.z); marker.scale.setScalar(clamp(camera.position.distanceTo(marker.position) * 0.055, 0.8, 1.8)); }
}

// ---------- camera ----------
function camGoal() {
  const p = sim.p, a = cam.yaw + cam.user, r = SET.cameraDistance * (innerWidth < innerHeight ? 1.15 : 1), h = SET.cameraHeight + cam.pitch * 8, ahead = 1.2;
  return [new THREE.Vector3(p.x + Math.sin(a) * r, p.y + h, p.z + Math.cos(a) * r), new THREE.Vector3(p.x - Math.sin(a) * ahead, p.y + 1.15, p.z - Math.cos(a) * ahead)];
}
function snapCamera() { if (!sim) return; cam.yaw = (sim.check.d.cam || 0) * Math.PI / 180; cam.user = 0; const [a, b] = camGoal(); cam.pos.copy(a); cam.look.copy(b); camera.position.copy(a); camera.lookAt(b); }
function stepCamera(dt) {
  const p = sim.p, g = p.ground?.d; if (g?.cam !== undefined) cam.want = g.cam; else if (g) cam.want = undefined; const target = ((g ? g.cam ?? lastCam(g) : cam.goal ?? 0)) * Math.PI / 180; if (g) cam.goal = target * 180 / Math.PI;
  cam.yaw += Math.atan2(Math.sin(target - cam.yaw), Math.cos(target - cam.yaw)) * (1 - Math.exp(-1.7 * dt)); cam.idle += dt; if (cam.idle > 2.2 && Math.hypot(p.vx, p.vz) > 2) { cam.user *= Math.exp(-1.6 * dt); cam.pitch *= Math.exp(-1.6 * dt); }
  if (state === 'finish' || state === 'results') { cam.user += (0.85 - cam.user) * (1 - Math.exp(-2.2 * dt)); cam.pitch += (-0.3 - cam.pitch) * (1 - Math.exp(-2.2 * dt)); }
  const [a, b] = camGoal(), k = 1 - Math.exp(-9 * dt), ky = 1 - Math.exp(-(p.ground || p.vy < -6 ? 6.5 : 3.6) * dt); cam.pos.x += (a.x - cam.pos.x) * k; cam.pos.z += (a.z - cam.pos.z) * k; cam.pos.y += (a.y - cam.pos.y) * ky; cam.look.x += (b.x - cam.look.x) * k; cam.look.z += (b.z - cam.look.z) * k; cam.look.y += (b.y - cam.look.y) * ky;
  camera.position.copy(cam.pos); cam.shake = Math.max(0, cam.shake - dt); if (cam.shake) camera.position.y += Math.sin(world.t * 70) * cam.shake * 0.25; camera.lookAt(cam.look);
  const f = (innerWidth < innerHeight ? 70 : 56) + (p.gliding ? 5 : 0); if (Math.abs(camera.fov - f) > 0.05) { camera.fov += (f - camera.fov) * (1 - Math.exp(-4 * dt)); camera.updateProjectionMatrix(); }
}
const lastCam = (g) => { for (let i = g.order; i >= 0; i--) if (level.islands[i].cam !== undefined) return level.islands[i].cam; return 0; };

// ---------- main loop ----------
const v3 = new THREE.Vector3(); let last = performance.now(), frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = clamp((now - last) / 1000, 0, 0.05); last = now; frames++; if (!sim || !hero || state === 'loading') { return; }
  tick(dt); renderer.render(scene, camera);
}
function tick(dt) {
  if (state === 'paused') return;
  if (state === 'ending') stepParty(dt);
  else {
    if (state === 'playing' || state === 'finish') {
      readInput(dt); if (state === 'finish') input.x = input.z = 0, input.jump = input.pressed = false;
      const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) { let inp = input; if (autopilot && state === 'playing') { inp = autopilot(sim, dt / n); input.x = inp.x; input.z = inp.z; } sim.step(dt / n, inp); input.pressed = false; }
      $('#hud-time').textContent = clock(sim.clock);
      if (state === 'finish') { const n2 = npcs.find((q) => q.d.role === 'end'); sim.p.facing = Math.atan2(cam.pos.x - sim.p.x, cam.pos.z - sim.p.z); if (n2) results.t += dt; if (results.t > 2.6) { showResults(); results.t = 0; } }
      stepHero(dt); stepCamera(dt);
    } else {
      if (results) results.t += dt; hero.update(dt); world.t += 0; plane.visible = spot.visible = false;
      if (state === 'title') { idle += dt; if (idle > 4 && hero.name === 'Wave') hero.play('Idle', { fade: 0.4 }); sim.step(dt, { x: 0, z: 0 }); hero.root.position.set(0, 0, 1.5); hero.root.rotation.set(0, 0.25, 0); hero.root.scale.setScalar(1); const w = innerWidth > 720 ? 1.5 : 0, t = world.t * 0.12; camera.position.set(0.7 - w + Math.sin(t) * 0.5, 2.0, 7.0); camera.lookAt(-w, 1.25, 0); marker.visible = false; }
      else stepCamera(dt);
    }
    if (state !== 'title') stepCrew(dt); world.update(dt, hero.root.position);
  }
  stepParts(dt);
  if (tipT > 0 && (tipT -= dt) <= 0) $('#tip').classList.remove('on'); if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('on');
  const B = $('#bubble');
  if (talk) { talk.t -= dt; const q = talk.npc.actor.root.position; v3.set(q.x, q.y + 2.05, q.z).project(camera); const show = true, away = v3.z > 1 || Math.abs(v3.x) > 1 || Math.abs(v3.y) > 1.05; B.classList.add('on'); B.classList.toggle('far', away); if (show) { const w = B.offsetWidth, h = B.offsetHeight; B.style.transform = away ? 'translate(16px,70px)' : `translate(${clamp((v3.x + 1) / 2 * innerWidth - w / 2, 8, innerWidth - w - 8)}px,${clamp((1 - v3.y) / 2 * innerHeight - h - 14, 62, innerHeight - h - 20)}px)`; } if (talk.t <= 0) { talk.lines.shift(); if (talk.lines.length) { talk.t = talk.hold; showLine(); } else { talk = null; B.classList.remove('on'); } } } else B.classList.remove('on');
}

// for the automatic tests
window.__SKY_HOP__ = { get state() { return state; }, get sim() { return sim; }, get hero() { return hero; }, get frames() { return frames; }, get info() { return renderer.info.render; }, get save() { return save; }, set autopilot(f) { autopilot = f; }, start, ending, camera, THREE };
audio.setMuted(save.muted); $('[data-do=mute]').textContent = `Sound: ${save.muted ? 'off' : 'on'}`; requestAnimationFrame(frame); map();
