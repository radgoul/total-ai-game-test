// Sounds from files, and music played live note by note.
import { SET } from './settings.js';
const FILES = ['amb_birds', 'amb_wind', 'bell', 'catch', 'click', 'coin_clink', 'land', 'magic', 'plop', 'rustle', 'whoosh', 'win', 'thunder_far', 'thunder_near', 'step_grass1', 'step_grass2', 'step_grass3', 'step_wood1', 'step_wood2', 'step_wood3', 'train_horn', 'phone_ring', 'drone_whirr'];
let ctx, master, music, sfx; const buf = {}, loops = {};
export let muted = false;

export function unlock() {
  try {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      ctx = new C(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; const lim = ctx.createDynamicsCompressor(); master.connect(lim); lim.connect(ctx.destination);
      music = ctx.createGain(); music.gain.value = SET.music * 0.5; music.connect(master); sfx = ctx.createGain(); sfx.gain.value = SET.sounds; sfx.connect(master);
      for (const f of FILES) fetch(new URL(`../assets/sounds/${f}.wav`, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { buf[f] = b; if (loops[f]) { const v = loops[f].v; loops[f] = null; loop(f, v); } }).catch(() => {});
      setInterval(tick, 60);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { /* the game is fine without sound */ }
}
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.03); }
export function quiet(q) { if (ctx) music.gain.setTargetAtTime(SET.music * (q ? 0.18 : 0.5), ctx.currentTime, 0.15); }

export function play(name, { vol = 1, rate = 1, delay = 0 } = {}) {
  if (!ctx || !buf[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(sfx); s.start(ctx.currentTime + delay);
}
export function loop(name, v) {
  if (!ctx) return; let l = loops[name];
  if (!l?.g) { loops[name] = { v }; if (!buf[name]) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(sfx); s.start(); l = loops[name] = { g, v }; }
  l.v = v; l.g.gain.setTargetAtTime(v, ctx.currentTime, 0.12);
}
export function tone(f, len = 0.12, { type = 'triangle', vol = 0.12, delay = 0, to = f, out = sfx } = {}) {
  if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
}

// ---------- music: chords + a tune. Numbers are steps in semitones from the key; '.' is a rest. ----------
const N = (s) => s.trim().split(/\s+/).map((x) => (x === '.' ? null : +x));
const TUNES = {
  morning: { bpm: 112, key: 60, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], tune: N('7 . 12 . 16 . 14 12  9 . 12 . 9 . 7 .  5 . 9 . 12 . 14 16  14 . . . 11 . 7 .  7 . 12 . 16 . 19 16  21 . 19 . 16 . 12 .  17 . 16 . 14 . 12 9  7 . 11 . 14 . . .') },
  golden: { bpm: 126, key: 62, chords: [[0, 4, 7], [5, 9, 12], [9, 12, 16], [7, 11, 14]], tune: N('12 . 7 12 . 14 16 .  17 . 16 14 . 12 9 .  16 . 12 16 . 19 21 .  19 . 14 . 11 . 7 .  12 . 7 12 . 14 16 .  21 . 19 17 . 16 14 .  16 14 12 . 9 . 12 .  14 . . 11 7 . . .') },
  night: { bpm: 104, key: 57, chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], tune: N('12 . . 15 14 . 12 .  8 . . 12 . . 15 .  15 . 19 . 17 . 15 14  10 . 14 . 17 . . .  12 . . 15 19 . 17 .  20 . 19 . 15 . 12 .  15 . 14 . 10 . 7 .  14 . 10 . 14 . . .') },
  party: { bpm: 138, key: 60, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], tune: N('16 16 . 12 16 . 19 .  14 14 . 11 14 . 19 .  12 12 . 16 21 . 19 .  17 . 16 . 14 . 12 .  16 16 . 12 16 . 19 .  23 . 19 . 14 . 19 .  21 21 . 19 16 . 12 .  17 16 14 . 12 . . .') },
};
let song = null, step = 0, next = 0;
export function setMusic(name) { if (song === TUNES[name]) return; song = TUNES[name] || null; step = 0; if (ctx) next = ctx.currentTime + 0.15; }
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
let hatBuf;
function hat(at, v) { if (!hatBuf) { hatBuf = ctx.createBuffer(1, 1800, ctx.sampleRate); const d = hatBuf.getChannelData(0); for (let i = 0; i < 1800; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / 1800) ** 3; } const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500; s.buffer = hatBuf; g.gain.value = v; s.connect(f); f.connect(g); g.connect(music); s.start(at); }
function tick() {
  if (!ctx || !song || ctx.state !== 'running') return;
  if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.2) {
    const s = song, e = 60 / s.bpm / 2, i = step % 64, bar = Math.floor(i / 8) % 4, ch = s.chords[bar], d = next - ctx.currentTime, pass = Math.floor(step / 64) % 4;
    const n = s.tune[i]; if (n != null && pass !== 3) { tone(hz(s.key + 12 + n), 0.42, { type: 'triangle', vol: 0.17, delay: d, out: music }); tone(hz(s.key + 24 + n), 0.14, { type: 'sine', vol: 0.05, delay: d, out: music }); }
    if (i % 4 === 0 || i % 8 === 3) tone(hz(s.key - 24 + ch[i % 8 === 4 ? 2 : 0]), 0.36, { type: 'triangle', vol: 0.3, delay: d, out: music });
    if (i % 2 === 1 || pass === 3) tone(hz(s.key + ch[(i >> (pass === 3 ? 0 : 1)) % 3]), 0.22, { type: 'sine', vol: 0.11, delay: d, out: music });
    if (i % 8 === 0) for (const c of ch) tone(hz(s.key + c), e * 7.5, { type: 'sine', vol: 0.05, delay: d, out: music });
    hat(next, i % 4 === 2 ? 0.09 : 0.03); next += e; step++;
  }
}
