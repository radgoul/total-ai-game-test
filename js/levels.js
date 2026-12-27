// The three routes. x = right, y = up, z = towards you (so routes start by going to minus z).
//   r = round island,  w + d = square platform,  kind = how it looks
//   check = mailbox checkpoint,  cam = which way the camera looks (0 ahead, -90 right, 90 left)
//   move = slides back and forth,  crumble = falls after you step on it,  props = [name, x, z, turn, size]
const isle = (id, x, y, z, r, more = {}) => ({ id, x, y, z, r, kind: 'grass', ...more });
const slab = (id, x, y, z, w, more = {}) => ({ id, x, y, z, w, d: w, h: 0.5, kind: 'pallet', ...more });
const loose = (id, x, y, z) => ({ id, x, y, z, w: 2.7, d: 2.7, h: 0.7, kind: 'crate', crumble: true });
// letters: ring(island, how many, radius) around an island; arc(from, to, how many, height) through the air
const ring = (on, n, r, turn = 0) => ({ ring: on, n, r, turn });
const arc = (from, to, n, h = 1.8) => ({ arc: [from, to], n, h });
const up = (fan, n) => ({ up: fan, n });

function build(l) {
  const by = Object.fromEntries(l.islands.map((i, k) => { i.order = k; return [i.id, i]; }));
  l.springs ??= []; l.zaps ??= [];
  l.fans = (l.fans || []).map((f) => ({ r: 2, h: 9, ...f, x: by[f.on].x + (f.dx || 0), y: by[f.on].y, z: by[f.on].z + (f.dz || 0) }));
  const edge = (a, b, s) => { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), r = Math.min((a.r || a.w / 2) * 0.7, d / 3); return [a.x + dx / d * r * s, a.y, a.z + dz / d * r * s]; };
  l.letters = l.letters.flatMap((s) => {
    if (s.ring) return Array.from({ length: s.n }, (_, i) => { const a = s.turn + i / s.n * Math.PI * 2, o = by[s.ring]; return { x: o.x + Math.cos(a) * s.r, y: o.y + 0.95, z: o.z + Math.sin(a) * s.r }; });
    if (s.up !== undefined) { const f = l.fans[s.up]; return Array.from({ length: s.n }, (_, i) => ({ x: f.x, y: f.y + 3 + i * 1.7, z: f.z })); }
    const A = by[s.arc[0]], B = by[s.arc[1]], a = edge(A, B, 1), b = edge(B, A, 1);
    return Array.from({ length: s.n }, (_, i) => { const t = (i + 1) / (s.n + 1); return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t + 0.8 + Math.sin(t * Math.PI) * s.h, z: a[2] + (b[2] - a[2]) * t }; });
  });
  const SOLID = { booth: [0.7, 2.4], stall: [0.85, 1.6], cabinet: [0.55, 0.9], drum: [0.35, 0.8], tree: [0.3, 2], mast: [0.9, 9], puff: [0.35, 2.5], bigbox: [0.45, 0.6], globes: [0.25, 3] };
  l.solids = l.islands.flatMap((i) => (i.props || []).filter((p) => SOLID[p[0]]).map(([n, x, z, , s = 1]) => ({ x: i.x + x, y: i.y, z: i.z + z, r: SOLID[n][0] * s, h: SOLID[n][1] * s })));
  return l;
}

export const LEVELS = [
  build({
    name: 'Morning Post', sub: 'Learn to hop, then learn to fly', sky: 'morning', par: 45,
    islands: [
      isle('dock', 0, 0, 0, 5.6, { check: true, spawn: [0, 1.5], tip: 'Run with WASD or the arrow keys. Jump with SPACE.', touchTip: 'Drag on the left to run. Tap the button to jump.',
        props: [['booth', 3.6, -2.4, -0.7], ['globes', -4.2, 1.2, 0.4], ['bench', 3.9, 1.6, -1.6], ['bigbox', -3.9, -1.9, 0.4], ['box', -3.7, -0.9, 0.9], ['suitcase', 2.8, 3.2, 2.6], ['puff', -2.6, 4, 0, 1.1]] }),
      isle('hop1', 0, 0.5, -10, 2.7, { props: [['fruitbox', 1.5, -1, 0.5, 1.5]] }),
      isle('hop2', 3, 1.2, -16.6, 2.5, { props: [['puff', 1.4, -1, 0, 0.8]] }),
      slab('raft', 0, 2, -21.8, 3),
      isle('ledge', -4, 2.6, -27.4, 3.3, { check: true, tip: 'Big gap! Hold SPACE in the air to ride your paper plane.', touchTip: 'Big gap! Hold the button in the air to ride your paper plane.', props: [['caution', 1.9, -1.4, -0.4, 1.4], ['lamp', -2.4, -0.6, 0]] }),
      isle('soft', -4, 1.3, -41.4, 3.3, { props: [['puff', -1.9, -1.2, 0, 1], ['birdhouse', 2, 1, 0.5, 2]] }),
      isle('shop', -2, 1.9, -52, 4.8, { check: true, spawn: [0, 2.4], tip: 'The big fan blows up. Jump over it and hold SPACE to ride the wind.', touchTip: 'The big fan blows up. Jump over it and hold the button.',
        props: [['toolbox', -3.4, 0.9, 1.2, 1.5], ['drum', -3.6, -0.6, 0], ['drum', -3.1, -1.7, 1], ['barrow', 3.6, 1.2, -1], ['cone', 1.8, -3.6, 0], ['cone', -1.6, -3.9, 0], ['lamp', 3.6, -1.4, 0]] }),
      isle('high', 3.4, 8.2, -65.5, 3.1, { check: true, props: [['puff', 2, 0.6, 0, 1], ['chair', -0.9, -1.9, 0.3]] }),
      isle('high2', 8.8, 8.8, -72.4, 2.4),
      isle('grove', 14.6, 9.2, -79.6, 3.5, { check: true, props: [['tree', 1.9, -1.6, 0, 1.2], ['bench', 2.3, 0.9, -1.6], ['puff', -1.7, -2, 0, 1.1]] }),
      isle('step1', 13.4, 10.2, -87.2, 1.9, { kind: 'stone' }),
      isle('step2', 9.4, 11.2, -92.4, 1.9, { kind: 'stone' }),
      isle('view', 3.6, 12, -97.4, 3.2, { check: true, tip: 'The weather station is down there. Longest glide on the route, enjoy it!', touchTip: 'The weather station is down there. Longest glide on the route, enjoy it!', props: [['lamp', -1.6, -2, 0], ['puff', 1.9, 1.7, 0, 0.9]] }),
      isle('nook', -14.4, 1.7, -44, 2.6, { props: [['redmail', -1.3, -1.2, 0.6, 1.1], ['chair', 0.9, -1.3, -0.4]] }),
      isle('station', 8.8, 6, -121, 5.8, { check: true, spawn: [0, 3],
        props: [['birdhouse', -4.7, 0.6, 0.6, 2.2], ['tree', -3.9, -1.6, 0, 1.1], ['plant', 4, 1.4, 0, 1.2], ['stall', 3.7, -1.9, -0.8, 1.2], ['globes', -1.9, -4.3, 0], ['redmail', 1.6, -3.9, 0, 1.2], ['puff', 4.4, 0, 0, 1.2]] }),
    ],
    fans: [{ on: 'shop', dx: 0.6, dz: -2.6, h: 10 }],
    letters: [ring('dock', 3, 3, 0.9), arc('dock', 'hop1', 2, 1.5), arc('hop1', 'hop2', 2, 1.6), arc('hop2', 'raft', 1, 1.6), arc('raft', 'ledge', 1, 1.6), arc('ledge', 'soft', 4, 1.7), arc('soft', 'shop', 1, 1.6), up(0, 3), arc('high', 'high2', 1, 1.6), ring('nook', 4, 1.5), arc('high2', 'grove', 1, 1.7), arc('step1', 'step2', 1, 1.7), arc('step2', 'view', 1, 1.7), arc('view', 'station', 5, 3)],
    npcs: [
      { who: 'marlow', role: 'giver', on: 'dock', dx: -1.9, dz: -1.7, clip: 'Salute', rest: 'Idle', parcels: 2, say: ['Morning, rookie! Last night\'s wind threw our letters all over the sky.', 'Two parcels, one for Gus and one for Wren. Grab any letters you see!'] },
      { who: 'gus', role: 'deliver', on: 'shop', dx: -1.7, dz: 0, clip: 'Fix it', rest: 'Fix it', wait: ['Hold on, nearly fixed... is that parcel for me?'], say: ['My snacks! I mean, my spare parts. Same box, honestly.', 'Ride my big fan up. It has only exploded twice.'] },
      { who: 'wren', role: 'end', on: 'station', dx: 0, dz: -1.2, clip: 'Breathe', rest: 'Breathe', wait: ['I smell cardboard. And rain, on Thursday.'], say: ['New wind socks! You flew in on a north-easterly, very stylish.'] },
    ],
    path: ['dock', 'hop1', 'hop2', 'raft', 'ledge', 'soft', 'shop', { to: 'high', fan: 0 }, 'high2', 'grove', 'step1', 'step2', 'view', 'station'],
  }),

  build({
    name: 'Wind Season', sub: 'Rafts, springs and one brave test pilot', sky: 'golden', par: 65,
    islands: [
      isle('station', 0, 0, 0, 5.2, { check: true, spawn: [0, 1.5], tip: 'Balloon rafts drift. Wait for them, then hop on.',
        props: [['birdhouse', -3.6, -1.6, 0.6, 2.2], ['tree', 3.8, -1.4, 0, 1.1], ['redmail', 3.4, 1.6, -0.8, 1.2], ['plant', -3.8, 1.2, 0, 1.2], ['puff', 0.5, 4.2, 0, 1.2]] }),
      slab('raft1', 0, 0.4, -10, 3.2, { move: { x: 3.4, time: 6 } }),
      isle('rest1', 0, 1, -17.8, 2.8, { check: true, tip: 'This raft goes up and down. Hop on while it is low.', props: [['puff', 1.7, 1.2, 0, 0.8]] }),
      slab('lift', 4.2, 3.3, -23.6, 3.2, { move: { y: 1.8, time: 7 } }),
      isle('jackhill', 5, 5.2, -30.6, 3.4, { check: true, spawn: [0, 1], tip: 'Jump on the jack-in-the-box. It has been waiting for you.', props: [['lamp', 2.5, 0.6, 0], ['cone', -2.3, -1.2, 0]] }),
      isle('upper', 5, 9.7, -39.4, 3.2, { cam: -45, props: [['puff', -2, -1.4, 0, 1.1]] }),
      isle('hangar', 15.4, 9.7, -45, 4.8, { check: true, cam: -90, spawn: [-2, 0], tip: 'Fan to fan: stay on the plane and steer from one wind to the next.',
        props: [['guitar', 0.8, 3.7, 2.6, 1.3], ['fruitbox', -1.2, 3.7, 0.4, 1.6], ['cone', 3.6, 2.4, 0], ['cone', 3.6, -2.4, 0], ['caution', 3.9, 0, -1.6, 1.4], ['chair', 0.6, -3.7, 0.2], ['floodlight', 2.4, -3.6, 0.4, 1.4]] }),
      isle('blow1', 25.4, 6.5, -45, 1.9, { kind: 'stone' }),
      isle('blow2', 35.4, 7.5, -47, 1.9, { kind: 'stone' }),
      isle('far', 46, 10, -47, 3, { check: true, cam: -90, tip: 'Loose crates! They drop a moment after you land.', props: [['puff', 0.6, 2.2, 0, 0.9], ['lamp', 0.6, -2.3, 0]] }),
      loose('c1', 51.8, 10.6, -47), loose('c2', 56.6, 11.3, -49), loose('c3', 61.4, 12, -47),
      isle('rest2', 67, 12.5, -47, 3.2, { check: true, cam: -90, spawn: [-1.2, 0], props: [['cone', -0.6, 2.4, 0]] }),
      isle('crow', 76, 17, -47, 3, { cam: -90, props: [['lamp', 0.4, -2.2, 0], ['puff', -0.6, 2, 0, 0.9]] }),
      isle('blow3', 87.4, 11.5, -50, 1.9, { kind: 'stone' }),
      isle('rest3', 98, 15, -48, 3, { check: true, cam: -90, props: [['puff', 0.4, -2.1, 0, 0.9]] }),
      slab('raft2', 105, 15.4, -47, 3.2, { move: { z: 3, time: 5.5 } }),
      slab('raft3', 111.8, 15.9, -47, 3.2, { move: { z: 3, time: 5.5, phase: 0.5 } }),
      isle('nook', -10.4, 1.6, -20.4, 2.6, { props: [['tree', -1.1, -1.2, 0, 1], ['birdhouse', 1, -1.4, 0.2, 2]] }),
      isle('tower', 122, 16.3, -47, 6, { check: true, cam: -90, spawn: [-3, 0],
        props: [['mast', 3.6, -2.9, 0], ['signal', 2.6, 3.6, 0, 2.2], ['cabinet', 0.6, 3.9, 3.1], ['booth', -1.4, -4.1, 0.1], ['floodlight', 3.9, 1.6, -1.6, 1.4], ['globes', -2.6, 4, 0], ['drum', 4.6, -0.6, 0]] }),
    ],
    fans: [{ on: 'blow1', h: 10.5, r: 2.4 }, { on: 'blow2', h: 10, r: 2.4 }, { on: 'blow3', h: 10, r: 2.4 }],
    springs: [{ on: 'jackhill', dx: 0, dz: -2 }, { on: 'rest2', dx: 1.9, dz: 0 }],
    letters: [ring('station', 3, 2.8, 1.2), arc('station', 'raft1', 1, 1.6), arc('raft1', 'rest1', 2, 1.6), arc('lift', 'jackhill', 1, 2.2), arc('jackhill', 'upper', 3, 3), arc('upper', 'hangar', 2, 1.7), up(0, 3), up(1, 3), arc('blow2', 'far', 2, 4), arc('far', 'c1', 1, 1.5), arc('c1', 'c2', 1, 1.7), arc('c2', 'c3', 1, 1.7), ring('nook', 4, 1.5), arc('rest2', 'crow', 2, 3.2), up(2, 3), arc('rest3', 'raft2', 1, 1.7), arc('raft2', 'raft3', 1, 1.8), ring('tower', 3, 3, 0.2)],
    npcs: [
      { who: 'wren', role: 'giver', on: 'station', dx: -1.9, dz: -1, clip: 'Over here', rest: 'Breathe', parcels: 2, say: ['Strong winds all afternoon. Perfect flying weather, terrible hat weather.', 'One for Toby at the hangar, one for Juno in the radio tower.'] },
      { who: 'toby', role: 'deliver', on: 'hangar', dx: 1.4, dz: 1.6, clip: 'Power up', rest: 'Air guitar', wait: ['Is that my booster? Do NOT tell me it has instructions.'], say: ['YES. Page one says "do not". Do not what? We\'ll never know.', 'Those fans out there? I tested both. On purpose, even.'] },
      { who: 'juno', role: 'end', on: 'tower', dx: 0.8, dz: 0, clip: 'Phone call', rest: 'Phone call', wait: ['Shh, I\'m on with a cargo blimp. She\'s upset.'], say: ['Fresh batteries. You just saved the whole evening show.'] },
    ],
    path: ['station', 'raft1', 'rest1', 'lift', 'jackhill', { to: 'upper', spring: 0 }, 'hangar', { to: 'far', fan: 0, fan2: 1 }, 'c1', 'c2', 'c3', 'rest2', { to: 'crow', spring: 1 }, { to: 'rest3', fan: 2 }, 'raft2', 'raft3', 'tower'],
  }),

  build({
    name: 'Night Express', sub: 'One storm, one ferry, one last parcel', sky: 'night', par: 60,
    islands: [
      isle('tower', 0, 0, 0, 5.4, { check: true, spawn: [0, 1.5], tip: 'The ferry leaves tonight. Those crates won\'t hold you for long!',
        props: [['mast', -3.4, -2.6, 0], ['signal', 3.4, -2.2, 0, 2.2], ['cabinet', 3.6, 0.9, -1.8], ['globes', -4, 1.4, 0], ['floodlight', 2.6, 3.2, -2.4, 1.4]] }),
      loose('c1', 0, 0.8, -8.4), loose('c2', 0.6, 1.7, -13.6), loose('c3', 3.2, 2.6, -18.2),
      isle('calm', 7, 3.3, -23.8, 3, { check: true, tip: 'Storm cloud! When the ring glows, get off that spot.', props: [['lamp', 2.1, 0.6, 0], ['puff', -1.6, -1.5, 0, 0.9]] }),
      isle('nook', 16.6, 3.8, -25.6, 2.6, { props: [['guitar', 1.2, -1.3, 0.4, 1.3], ['chair', -0.6, -1.5, 0.2]] }),
      isle('storm1', 7, 3.9, -34.4, 3.7, { kind: 'stone' }),
      isle('storm2', 7, 4.5, -45.4, 3.7, { kind: 'stone' }),
      isle('top', 7, 9, -54.4, 3, { cam: 40, props: [['lamp', 1.9, -1.4, 0]] }),
      isle('ferryshop', -3.4, 9.5, -60.6, 4.7, { check: true, cam: 90, spawn: [2, 0], tip: 'Two fans to the next stop. Trust the plane.',
        props: [['toolbox', 0.8, -3.6, 0.2, 1.5], ['drum', -0.6, -3.8, 0], ['barrow', 1, 3.6, 2], ['lamp', -2.4, 3.2, 0], ['caution', -3.7, -1.4, 1.6, 1.4], ['cone', -3.7, 1.4, 0]] }),
      isle('blow1', -13.8, 6.5, -60.6, 1.9, { kind: 'stone' }),
      isle('blow2', -24, 8, -63, 1.9, { kind: 'stone' }),
      slab('lift', -34, 13, -63, 3.2, { cam: 90, move: { y: 2, time: 6 } }),
      isle('perch', -41, 14.4, -63, 3, { check: true, cam: 90, props: [['lamp', 0.4, -2.2, 0]] }),
      loose('c4', -46.8, 15.2, -64), loose('c5', -51.8, 16.1, -62), loose('c6', -56.8, 17, -64),
      isle('mid', -63, 17.6, -63, 2.9, { check: true, cam: 90, props: [['lamp', 0.4, -2.2, 0]] }),
      slab('raft', -70, 18, -63, 3.2, { cam: 90, move: { z: 3, time: 5.5 } }),
      isle('storm3', -78.8, 18.4, -63, 3.7, { kind: 'stone', cam: 90 }),
      isle('jackhill', -87.8, 18.9, -63.4, 2.9, { check: true, cam: 90, spawn: [1.2, 0], props: [['signal', -0.6, 2.2, 0, 2]] }),
      { id: 'ferry', x: -100.6, y: 23.2, z: -63.4, w: 14, d: 8, h: 0.8, kind: 'ferry', check: true, cam: 90, spawn: [4, 0],
        props: [['bench', -1.6, -3.1, 0], ['suitcase', 0.2, -3, 0.4], ['suitcase', 0.9, -3.2, -0.3, 0.85], ['bigbox', -5.8, 2.9, 0.3], ['box', -5, 3.1, 0.9], ['stall', -5.4, -2.6, 0.7, 1.2], ['guitar', 1.8, 3.3, 3.1, 1.3], ['plant', 5.6, -3.2, 0, 1.2]] },
    ],
    fans: [{ on: 'blow1', h: 10.5, r: 2.4 }, { on: 'blow2', h: 11, r: 2.4 }],
    springs: [{ on: 'storm2', dx: 0, dz: -2.5 }, { on: 'jackhill', dx: -1.7, dz: 0 }],
    zaps: [{ on: 'storm1', dx: 0, dz: 0, r: 2.5, time: 3.4 }, { on: 'storm2', dx: 0, dz: 0.9, r: 2.1, time: 3.4, phase: 1.5 }, { on: 'storm3', dx: 0, dz: 0, r: 2.5, time: 3.2 }],
    letters: [ring('tower', 3, 3, 0.6), arc('tower', 'c1', 1, 1.6), arc('c1', 'c2', 1, 1.7), arc('c3', 'calm', 1, 1.7), arc('calm', 'storm1', 2, 1.7), ring('storm1', 3, 1.6, 0.5), arc('storm1', 'storm2', 2, 1.7), arc('storm2', 'top', 2, 3.2), arc('top', 'ferryshop', 2, 1.7), up(0, 3), up(1, 3), arc('blow2', 'lift', 1, 4.6), arc('perch', 'c4', 1, 1.7), arc('c4', 'c5', 1, 1.7), arc('c5', 'c6', 1, 1.7), arc('mid', 'raft', 1, 1.8), ring('storm3', 3, 1.6, 0.5), ring('nook', 4, 1.5), arc('jackhill', 'ferry', 2, 3)],
    npcs: [
      { who: 'juno', role: 'giver', on: 'tower', dx: 1.7, dz: -1.4, clip: 'Over here', rest: 'Phone call', parcels: 2, say: ['Storm\'s in and the ferry is grounded. Gus needs this fuse, fast.', 'And one last box for Captain Marlow. No, I can\'t say what it is.'] },
      { who: 'gus', role: 'deliver', on: 'ferryshop', dx: 0, dz: -1.6, clip: 'Hammer', rest: 'Fix it', wait: ['Everything is fine! Ignore the smoke!'], say: ['The fuse! The ferry flies tonight, thanks to you.', 'Go on, catch the Captain. I know a shortcut.'] },
      { who: 'marlow', role: 'end', on: 'ferry', dx: -1.2, dz: 0, clip: 'Arms folded', rest: 'Arms folded', wait: ['Cutting it close, rookie.'], say: ['Funny thing about this parcel. Read the label again.'] },
    ],
    path: ['tower', 'c1', 'c2', 'c3', 'calm', 'storm1', 'storm2', { to: 'top', spring: 0 }, 'ferryshop', { to: 'lift', fan: 0, fan2: 1 }, 'perch', 'c4', 'c5', 'c6', 'mid', 'raft', 'storm3', 'jackhill', { to: 'ferry', spring: 1 }],
  }),
];
