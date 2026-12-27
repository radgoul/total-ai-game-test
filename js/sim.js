// The rules of the game with no graphics in it, so a test can play whole routes in a blink.
import { SET } from './settings.js';

const HALF = 0.32, TALL = 1.5, THICK = 0.9, STEP_UP = 0.36;
const toward = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

export class Sim {
  constructor(level, emit = () => {}) {
    this.level = level; this.emit = emit; this.time = 0;
    this.plats = level.islands.map((d) => ({ d, id: d.id, x: d.x, y: d.y, z: d.z, px: d.x, py: d.y, pz: d.z, state: 'ok', t: 0, seen: false }));
    this.byId = Object.fromEntries(this.plats.map((p) => [p.id, p]));
    this.letters = level.letters.map((l) => ({ ...l, got: false }));
    this.npcs = level.npcs.map((n) => { const i = this.byId[n.on].d; return { ...n, x: i.x + n.dx, y: i.y, z: i.z + n.dz, done: false }; });
    this.springs = level.springs.map((s) => ({ ...s }));
    this.fans = level.fans; this.zaps = level.zaps.map((z) => ({ ...z, phaseNow: 'calm' }));
    this.got = 0; this.falls = 0; this.clock = 0; this.finished = false; this.running = true;
    this.check = this.plats[0];
    this.p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: null, coyote: 0, buffer: 0, gliding: false, sprung: false, inFan: false, facing: Math.PI, airTop: 0, lastY: 0 };
    this.respawn(true);
  }

  respawn(first = false) {
    const c = this.check, s = c.d.spawn || [0, 0], p = this.p;
    Object.assign(p, { x: c.x + s[0], y: c.y + 0.01, z: c.z + s[1], vx: 0, vy: 0, vz: 0, ground: null, coyote: 0, buffer: 0, gliding: false, sprung: false, inFan: false, airTop: c.y, lastY: c.y });
    p.facing = Math.PI + (c.d.cam || 0) * Math.PI / 180;
    if (!first) { for (const q of this.plats) if (q.d.crumble) { q.state = 'ok'; q.t = 0; } this.emit('respawn'); }
  }

  over(p, x, z, pad) {
    const d = p.d;
    if (d.r) return Math.hypot(x - p.x, z - p.z) < d.r + pad;
    return Math.abs(x - p.x) < d.w / 2 + pad && Math.abs(z - p.z) < d.d / 2 + pad;
  }

  movePlatforms(dt) {
    for (const p of this.plats) {
      p.px = p.x; p.py = p.y; p.pz = p.z;
      const m = p.d.move;
      if (m) {
        const s = Math.sin((this.time / m.time + (m.phase || 0)) * Math.PI * 2);
        p.x = p.d.x + (m.x || 0) * s; p.y = p.d.y + (m.y || 0) * s; p.z = p.d.z + (m.z || 0) * s;
      }
      if (p.d.crumble && p.state !== 'ok') {
        p.t += dt;
        if (p.state === 'shake' && p.t > SET.crumbleDelay) { p.state = 'gone'; p.t = 0; this.emit('crumble', p); }
        else if (p.state === 'gone' && p.t > SET.crumbleBack) { p.state = 'ok'; p.t = 0; this.emit('uncrumble', p); }
      }
    }
  }

  // input: { x, z } world direction (length up to 1), jump: held, pressed: went down since the last step
  step(dt, input) {
    const p = this.p; this.time += dt;
    this.movePlatforms(dt);
    if (this.running && !this.finished) this.clock += dt;

    let g = p.ground;
    if (g) { p.x += g.x - g.px; p.z += g.z - g.pz; p.y = g.y; if (g.state === 'gone') { p.ground = g = null; } }
    p.coyote = g ? SET.coyote : Math.max(0, p.coyote - dt);
    p.buffer = input.pressed ? SET.buffer : Math.max(0, p.buffer - dt);

    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = SET.jump; p.ground = g = null; p.coyote = p.buffer = 0; p.sprung = false; p.airTop = p.y; this.emit('jump');
    }

    // run
    const len = Math.hypot(input.x, input.z), k = len > 1 ? 1 / len : 1, top = p.gliding ? SET.glideSpeed : SET.runSpeed;
    const tx = input.x * k * top, tz = input.z * k * top;
    const a = (len > 0.05 ? (g ? SET.groundAccel : SET.airAccel) : (g ? SET.groundStop : SET.airStop)) * dt;
    const ex = tx - p.vx, ez = tz - p.vz, e = Math.hypot(ex, ez);
    if (e <= a) { p.vx = tx; p.vz = tz; } else { p.vx += ex / e * a; p.vz += ez / e * a; }
    if (len > 0.05) {
      const want = Math.atan2(input.x, input.z), diff = Math.atan2(Math.sin(want - p.facing), Math.cos(want - p.facing));
      p.facing += diff * (1 - Math.exp(-(g ? 16 : 9) * dt));
    }

    // up and down
    const oldY = p.y;
    let fan = null;
    if (!g) for (const f of this.fans) if (Math.hypot(p.x - f.x, p.z - f.z) < f.r && p.y > f.y - 1 && p.y < f.y + f.h) fan = f;
    p.inFan = !!fan;
    const was = p.gliding;
    if (g) { p.vy = 0; p.gliding = false; } else {
      p.gliding = input.jump && (fan ? p.vy < SET.fanLift + 1 : p.vy < (was ? 9 : -0.4)) && !(p.sprung && p.vy > 1);
      if (p.gliding && !was) this.emit('glide');
      if (p.gliding && fan) p.vy = toward(p.vy, SET.fanLift * Math.min(1, Math.max(0, (fan.y + fan.h - p.y) / 2.2)), 38 * dt);
      else if (p.gliding && p.vy <= 0) p.vy = toward(p.vy, -SET.glideSink, (p.vy < -SET.glideSink ? 60 : 14) * dt);
      else p.vy -= (p.vy > 0 ? (input.jump || p.sprung || p.gliding ? SET.riseGravity : SET.cutGravity) : SET.fallGravity) * dt;
      p.vy = Math.max(-SET.maxFall, p.vy);
    }
    p.x += p.vx * dt; p.z += p.vz * dt;
    let y = p.y + p.vy * dt;

    // sides, ledge help, head bumps
    for (const q of this.plats) {
      if (q.state === 'gone') continue;
      const thick = q.d.h || THICK;
      if (oldY >= q.y - 0.02 || y + TALL <= q.y - thick || !this.over(q, p.x, p.z, HALF)) continue;
      if (oldY >= q.y - STEP_UP && p.vy <= 3) { y = q.y; p.vy = Math.min(0, p.vy); continue; }
      if (oldY + TALL <= q.y - thick + 0.05) { if (p.vy > 0) { p.vy = 0; y = oldY; } continue; }
      if (q.d.r) {
        const dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot(dx, dz) || 1, R = q.d.r + HALF;
        p.x = q.x + dx / l * R; p.z = q.z + dz / l * R;
      } else {
        const ox = q.d.w / 2 + HALF - Math.abs(p.x - q.x), oz = q.d.d / 2 + HALF - Math.abs(p.z - q.z);
        if (ox < oz) p.x += Math.sign(p.x - q.x || 1) * ox; else p.z += Math.sign(p.z - q.z || 1) * oz;
      }
    }
    for (const s of this.level.solids) {        // big props you can't walk through
      const dx = p.x - s.x, dz = p.z - s.z, l = Math.hypot(dx, dz) || 1;
      if (l < s.r + HALF && y < s.y + s.h && y > s.y - 1) { p.x = s.x + dx / l * (s.r + HALF); p.z = s.z + dz / l * (s.r + HALF); }
    }

    // landing
    let land = null;
    if (p.vy <= 0) for (const q of this.plats) {
      if (q.state === 'gone' || !this.over(q, p.x, p.z, HALF * 0.75)) continue;
      const reach = g === q ? 0.1 : 0;
      if (oldY >= Math.min(q.py, q.y) - 0.03 && y <= q.y + reach && (!land || q.y > land.y)) land = q;
    }
    if (land) {
      const drop = p.airTop - land.y, speed = p.vy;
      p.y = land.y; p.vy = 0; p.sprung = false; p.gliding = false;
      if (!g) this.emit('land', { drop, speed, plat: land });
      p.ground = land; p.airTop = p.lastY = land.y;
      if (land.d.crumble && land.state === 'ok') { land.state = 'shake'; land.t = 0; this.emit('shake', land); }
      if (!land.seen) { land.seen = true; this.emit('arrive', land); }
      if (land.d.check && this.check !== land && !(land.d.order < this.check.d.order)) { this.check = land; this.emit('check', land); }
    } else { p.y = y; p.ground = null; p.airTop = Math.max(p.airTop, y); }

    for (const s of this.springs) {
      const q = this.byId[s.on], sx = q.x + s.dx, sz = q.z + s.dz;
      if (p.vy <= 0.1 && Math.hypot(p.x - sx, p.z - sz) < 0.85 && p.y > q.y - 0.2 && p.y < q.y + 0.95) {
        p.vy = s.v || SET.springJump; p.ground = null; p.coyote = 0; p.sprung = true; p.gliding = false; p.airTop = p.y; this.emit('spring', s);
      }
    }
    for (const l of this.letters) if (!l.got) {
      const dx = p.x - l.x, dy = p.y + 0.8 - l.y, dz = p.z - l.z;
      if (dx * dx + dy * dy * 0.7 + dz * dz < 1.45) { l.got = true; this.got++; this.emit('letter', l); }
    }
    for (const n of this.npcs) {
      n.near = Math.hypot(p.x - n.x, p.z - n.z) < 7 && Math.abs(p.y - n.y) < 3.5;
      if (n.role === 'giver' || n.done || !p.ground || p.ground.id !== n.on || Math.hypot(p.x - n.x, p.z - n.z) > 3.2) continue;
      n.done = true;
      if (n.role === 'end') { this.finished = true; this.emit('finish', n); } else this.emit('deliver', n);
    }
    for (const z of this.zaps) {
      const q = this.byId[z.on], t = (this.time + (z.phase || 0)) % z.time, was2 = z.phaseNow;
      z.phaseNow = t > z.time - 0.3 ? 'strike' : t > z.time - 1.35 ? 'warn' : 'calm'; z.k = (t - (z.time - 1.35)) / 1.05;
      const hit = Math.hypot(p.x - q.x - z.dx, p.z - q.z - z.dz) < z.r;
      if (z.phaseNow !== was2 && z.phaseNow !== 'calm') this.emit(z.phaseNow, z);
      if (z.phaseNow === 'strike' && hit && p.y < q.y + 3 && p.y > q.y - 0.5 && !this.finished) { this.falls++; this.emit('zapped', z); this.respawn(); return; }
    }
    if (p.y < Math.min(p.lastY, this.check.y) - 13) { this.falls++; this.emit('fell'); this.respawn(); }
  }
}
