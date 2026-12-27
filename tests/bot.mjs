// A bot plays every route using the real rules, with no graphics. Run: node tests/bot.mjs
import { Sim } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';

// Returns a function (sim, dt) -> input. The browser test uses it too.
export function makeBot(level, skill = 1) {
  const path = level.path, name = (s) => (s ? s.to || s : 'end'); let at = 0, held = false, stage = 0;
  const bot = (sim, dt) => {
    const ahead = (q) => q.d.y + (q.d.move.y || 0) * Math.sin(((sim.time + 0.9) / q.d.move.time + (q.d.move.phase || 0)) * Math.PI * 2);
    const p = sim.p, inp = { x: 0, z: 0, jump: false, pressed: false };
    if (p.ground) { const i = path.findIndex((s) => name(s) === p.ground.id); if (i >= 0 && i !== at) { at = i; stage = 0;  } }
    const nextStep = path[at + 1], here = sim.byId[name(path[at])];
    let tx, tz, jump = false;
    const npc = sim.npcs.find((n) => n.on === here.id && n.role !== 'giver' && !n.done);
    const go = (x, z, slow = 0.1) => { const d = Math.hypot(x - p.x, z - p.z); if (d > slow) { inp.x = (x - p.x) / d * skill; inp.z = (z - p.z) / d * skill; } return d; };
    if (p.ground && npc) go(npc.x, npc.z);
    else if (nextStep) {
      const to = sim.byId[name(nextStep)], rad = (q) => q.d.r || q.d.w / 2;
      if (nextStep.spring !== undefined && !p.sprung && p.y < here.y + 1.2 && Math.hypot(p.x - here.x, p.z - here.z) < rad(here) + 1) {
        const s = level.springs[nextStep.spring]; go(here.x + s.dx, here.z + s.dz);
      } else if (nextStep.fan !== undefined && stage < 2) {
        const f = level.fans[stage === 0 ? nextStep.fan : nextStep.fan2 ?? nextStep.fan], d = go(f.x, f.z, 0.3);
        const edge = Math.hypot(p.x - here.x, p.z - here.z) > rad(here) - 0.5;
        jump = p.ground ? (d < 1.5 || edge) && !held : true;
        if (p.ground && p.ground.id !== here.id) jump = !held;
        if (d < f.r && p.y > f.y + f.h - 1.6) stage = stage === 0 && nextStep.fan2 !== undefined ? 1 : 2;
      } else {
        const zap = sim.zaps.find((z) => z.on === to.id), d = Math.hypot(to.x - p.x, to.z - p.z);
        const ready = (!to.d.move || (d - rad(to) - (rad(here) - Math.hypot(p.x - here.x, p.z - here.z)) < 5.4 && ahead(to) - p.y < 0.9 && to.y - p.y < 1.6)) && (nextStep.fan !== undefined || to.y - p.y < 1.4) && to.state !== 'gone' && (!zap || zap.phaseNow === 'calm');
        const edge = Math.hypot(p.x - here.x, p.z - here.z) > rad(here) - 0.45;
        if (p.ground) {
          const myZap = sim.zaps.find((z) => z.on === here.id);
          if (ready || myZap || !edge) go(to.x, to.z);
          jump = edge && (ready || myZap) && !held;
        } else { const away = go(to.x, to.z, 0.15); jump = p.vy > 0 || away > rad(to) * 0.6 || p.y < to.y + 0.2; }
      }
    }
    inp.jump = jump; inp.pressed = jump && !held && !!p.ground; held = jump; bot.now = `${name(path[at])} to ${name(path[at + 1])}`; return inp;
  };
  return bot;
}

export function play(level, { skill = 1, maxTime = 300, log, delay = 0 } = {}) {
  const fell = [], bot = makeBot(level, skill), dt = 1 / 120, sim = new Sim(level, (e) => { if (e === 'fell' || e === 'zapped') fell.push(`${e}: ${bot.now}`); });
  while (!sim.finished && sim.time < maxTime) { sim.step(dt, sim.time < delay ? { x: 0, z: 0 } : bot(sim, dt)); if (log && Math.round(sim.time * 120) % 60 === 0) console.log(sim.time.toFixed(1), bot.now, sim.p.x.toFixed(1), sim.p.y.toFixed(1), sim.p.z.toFixed(1), sim.p.ground?.id || '-'); }
  return { done: sim.finished, time: +sim.clock.toFixed(1), falls: sim.falls, got: sim.got, of: sim.letters.length, delivered: sim.npcs.filter((n) => n.done).length, fell };
}

// Tries many simple runs at each letter: from nearby islands, springs and fans.
function lostLetters(level) {
  const dt = 1 / 120, sim = new Sim(level), rad = (q) => q.d.r || q.d.w / 2;
  const go = (from, L, jumpAt, hold, first, high) => {
    const S = new Sim({ ...level, npcs: [], zaps: [], letters: [L] }), q = S.byId[from.id], p = S.p; S.time = 0; S.check = q; S.respawn(true); p.x = q.x; p.z = q.z; let was = false, left = !first;
    for (let t = 0; t < 7; t += dt) {
      if (!left && (first.dx !== undefined ? p.sprung : p.y > first.y + high)) left = true;
      const T = left ? L : first.dx !== undefined ? { x: q.x + first.dx, z: q.z + first.dz } : first, dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz), edge = Math.hypot(p.x - q.x, p.z - q.z) > rad(q) - 0.45;
      let jump = p.ground ? (left ? d < jumpAt || edge : edge || d < 2 && first.dx === undefined) : hold || !left || p.vy > 0; if (p.ground && was) jump = false;
      S.step(dt, { x: d > 0.1 ? dx / d : 0, z: d > 0.1 ? dz / d : 0, jump, pressed: jump && !was && !!p.ground }); was = jump;
      if (S.got) return true; if (S.falls) return false;
    } return false;
  };
  return sim.letters.map((L, i) => {
    const near = sim.plats.filter((q) => Math.hypot(q.x - L.x, q.z - L.z) < 26 && q.y < L.y + 6).sort((a, b) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z));
    for (const q of near) { for (const hold of [false, true]) for (const at of [0.2, 1, 2, 3, 4.5, 6]) if (go(q, L, at, hold)) return null;
      for (const s of sim.springs.filter((f) => f.on === q.id)) for (const hold of [false, true]) if (go(q, L, 0, hold, s)) return null;
      for (const f of level.fans.filter((f) => Math.hypot(f.x - q.x, f.z - q.z) < 16)) for (const h of [2, 4, 6, f.h - 2]) if (go(q, L, 0, true, f, h)) return null; }
    return { i, at: `${L.x.toFixed(1)},${L.y.toFixed(1)},${L.z.toFixed(1)}` };
  }).filter(Boolean);
}

if (globalThis.process?.argv[1]?.endsWith('bot.mjs')) {
  let ok = true; const test = (name, good, info = '') => { ok &&= good; console.log(good ? 'PASS' : 'FAIL', name, info); };
  const only = +process.argv[2]; if (only) { console.log(JSON.stringify(play(LEVELS[only - 1], { log: true, maxTime: 60, delay: +process.argv[3] || 0 }))); process.exit(); }
  for (const l of LEVELS) {
    const r = play(l); test(`${l.name}: finished, both parcels, no falls, under par`, r.done && r.falls === 0 && r.delivered === 2 && r.time < l.par, `${r.time}s, par ${l.par}s`);
    // start at 24 different moments, so rafts, crates and storms are met in every phase
    const runs = Array.from({ length: 24 }, (_, i) => play(l, { delay: i * 0.29 })), bad = runs.filter((q) => !q.done || q.falls > 0);
    test(`${l.name}: every start time can be finished`, runs.every((q) => q.done), `falls ${runs.reduce((a, q) => a + q.falls, 0)} in 24 runs ${bad.flatMap((q) => q.fell).slice(0, 4).join('; ')}`);
    const slow = play(l, { skill: 0.8 }); test(`${l.name}: a slower player can finish`, slow.done, `${slow.time}s, ${slow.falls} falls`);
    const lost = lostLetters(l); test(`${l.name}: every letter can be reached`, !lost.length, lost.map((q) => `no ${q.i} at ${q.at}`).join('; '));
    // nothing hides a mailbox, blocks a checkpoint, or stands in a crew member
    const clash = []; for (const d of l.islands) { const sp = d.spawn || [0, 0], a = (d.cam || 0) * Math.PI / 180, bx = -d.r * 0.66, bz = d.r * 0.42, box = d.check && d.order && d.r ? [bx * Math.cos(a) + bz * Math.sin(a), -bx * Math.sin(a) + bz * Math.cos(a)] : null;
      const crew = l.npcs.filter((n) => n.on === d.id).map((n) => [n.dx, n.dz]);
      for (const p of d.props || []) { const far = (q, m) => !q || Math.hypot(q[0] - p[1], q[1] - p[2]) > m; if (!far(box, 1)) clash.push(`${p[0]} on mailbox at ${d.id}`); if (!far(sp, 1.1) && d.check) clash.push(`${p[0]} on start at ${d.id}`); if (crew.some((c) => !far(c, 0.95))) clash.push(`${p[0]} on crew at ${d.id}`); if (d.r && Math.hypot(p[1], p[2]) > d.r * 0.97) clash.push(`${p[0]} off the edge of ${d.id}`); }
      for (const p of d.props || []) for (const q of d.props) if (p < q && Math.hypot(p[1] - q[1], p[2] - q[2]) < 0.6) clash.push(`${p[0]} in ${q[0]} at ${d.id}`); }
    test(`${l.name}: scenery is clear`, !clash.length, clash.join('; '));
  }
  process.exit(ok ? 0 : 1);
}
