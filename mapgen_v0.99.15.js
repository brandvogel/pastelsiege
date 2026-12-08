// Random map generator. Each floor rolls a theme and a size, from tiny arenas to huge open deserts.
// Boxes can float (y0 > 0): roofs, bridges, catwalks and lintels you can walk under or on top of.
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function makeBuilder(seed) {
  const boxes = [], decorList = [], pads = [], brks = [], doors = [], drains = [], spots = [], chests = [], r = mulberry(seed);
  const B = {
    r, boxes, decorList, pads, brks, doors, drains, spots, chests,
    // places inside buildings where a treasure chest could hide: one group per building (chests are picked afterwards)
    spot(...list) { spots.push(list.map(([x, y, z, where]) => ({ x, y, z, where }))); },
    box(x, z, w, d, h, color, y0 = 0, tex) { if (w > 0 && d > 0 && h > y0) boxes.push(tex ? { x, z, w, d, h, color, y0, tex } : { x, z, w, d, h, color, y0 }); },
    rock(x, z, w, d, h, color, y0 = 0) { B.box(x, z, w, d, h, color, y0, 'rock'); },
    slab(x, z, w, d, top, thick, color) { B.box(x, z, w, d, top, color, top - thick); },
    decor(x, y, z, w, h, d, color, shadow = true, kind = 'box') { decorList.push({ x, y, z, w, h, d, color, shadow, kind }); },
    // an invisible collider: stops you and your bullets, but isn't drawn (it sits inside something round that is)
    solid(x, z, w, d, h, y0 = 0) { if (w > 0 && d > 0 && h > y0) boxes.push({ x, z, w, d, h, color: 0, y0, hide: true }); },
    // a round (or oval) collider from three boxes: an octagon whose corners touch the circle, so it hugs the shape
    round(x, z, rx, rz, h, y0 = 0) {
      B.solid(x, z, rx * 1.848, rz * .765, h, y0); B.solid(x, z, rx * .765, rz * 1.848, h, y0); B.solid(x, z, rx * 1.306, rz * 1.306, h, y0);
    },
    // a rock you can't walk or shoot through. Small ones are low enough to step up onto.
    boulder(x, y, z, w, h, d, color, shadow = true) {
      B.decor(x, y, z, w, h, d, color, shadow, 'ball');
      const bot = y - h / 2, top = y + h / 2; if (top < .25) return;
      if (top < .75) { const k = Math.sqrt(Math.max(0, 1 - ((.15 - y) / (h / 2)) ** 2)); if (k > .3) B.round(x, z, w / 2 * k * .95, d / 2 * k * .95, .3); return; }
      // widest slice the player's body (feet to head) can touch
      const y0 = Math.max(0, bot), yc = Math.min(Math.max(y, y0), 1.8), k = Math.sqrt(Math.max(0, 1 - ((yc - y) / (h / 2)) ** 2));
      B.round(x, z, w / 2 * k * .96, d / 2 * k * .96, y + h / 2 * .75, y0);
    },
    pad(x, z) { pads.push({ x, z, r: 1.1 }); },
    // things that break when shot: glass panes (one hit) and wooden crates and planks (a few)
    brk(x, z, w, d, h, color, kind = 'wood', y0 = 0) { if (w > 0 && d > 0 && h > y0) brks.push({ x, z, w, d, h, y0, color, kind }); },
    door(x, z, axis, w, h, t = .45) { doors.push({ x, z, axis, w, h, t }); },   // a door that swings open when someone walks up
    drain(x, z, h) { drains.push({ x, z, h }); },                    // a rain spout pouring off a roof edge
    // dir: direction the stairs climb ('n' = -z, 's' = +z, 'e' = +x, 'w' = -x). (x,z) = outer edge centre of the bottom step.
    // base: the floor the stairs start on (for a flight that starts on a roof or an upper floor)
    stairs(x, z, dir, width, height, color, run = .55, rise = .33, base = 0, tex) {
      const n = Math.ceil(height / rise), [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir];
      for (let i = 0; i < n; i++) { const o = i * run + run / 2; B.box(x + dx * o, z + dz * o, dx ? run : width, dz ? run : width, base + Math.min(height, (i + 1) * rise), color, base, tex); }
      return n * run;
    },
    free(x, z, w, d, gap) { const hit = c => (c.y0 || 0) < 2 && x + w / 2 + gap > c.x - c.w / 2 && x - w / 2 - gap < c.x + c.w / 2 && z + d / 2 + gap > c.z - c.d / 2 && z - d / 2 - gap < c.z + c.d / 2; return !boxes.some(hit) && !brks.some(hit); },   // breakables count too, so nothing is placed inside a crate or sandbag
    pick(a) { return a[Math.floor(r() * a.length)]; },
  };
  return B;
}

const C = { coral: 0xe07a5f, mustard: 0xf2cc8f, sage: 0x81b29a, navy: 0x3d405b, paper: 0xfffaf0, ink: 0x2b2d42, sky: 0x9cc5d6, brick: 0xc8735a, steel: 0x8d99a6, wood: 0xb5734a, olive: 0x7d8a5a, sand: 0xd9c49a, stone: 0xd8cbb3, dark: 0xb9a888, leaf: 0x6f9f6a, rust: 0xb5523b };
// layout: how the floor is laid out. Without one it's a grid of lots, each holding a random feature (feats).
//   town: streets and blocks of full houses (lots: what fills each lot); rock: one big rock mass with mine tunnels,
//   metro tunnels, a natural cave system or open canyons carved through it. flora: how thickly the jungle grows.
//   river: chance a stream runs across the map. hills: chance of extra grassy hills between the lots.
const THEMES = [
  { id: 'toybox', name: 'Toybox Yard', bg: 0xf6efe2, floor: 0xeadfca, grid: [0xd8c8ab, 0xdfd1b6], wall: C.mustard, pal: [C.coral, C.mustard, C.sage, C.navy, C.paper], feats: { building: 2, house: 1, crates: 3, tower: 2, containers: 1, plaza: 1, trees: 1, ruins: 1, overpass: 1, tunnel: 1, hill: 1 } },
  { id: 'city', name: 'Downtown', bg: 0xe9eef0, floor: 0xcfc9bf, grid: [0xc4bdb1, 0xc9c2b6], wall: C.brick, pal: [C.brick, C.sky, C.mustard, C.paper, C.sage, C.coral], layout: 'town', lots: { building: 6, house: 2, park: 1, shops: 2, lot: 1 }, feats: { building: 4, cars: 2, plaza: 1, tower: 1, overpass: 1, tunnel: 1 } },
  { id: 'suburb', name: 'Maple Suburbs', bg: 0xeef3e8, floor: 0xcfe0b8, grid: [0xbcd0a2, 0xc3d6aa], wall: C.sage, pal: [C.paper, 0xf4d6c6, 0xd8e6c4, 0xf2e2b6, 0xcfe0ee, C.coral], layout: 'town', lots: { house: 8, park: 1, lot: 1 }, feats: { house: 3, trees: 3, hill: 1, plaza: 1, hedges: 1 } },
  { id: 'village', name: 'Hillside Village', bg: 0xeef2e4, floor: 0xcfe0b8, grid: [0xbcd0a2, 0xc3d6aa], wall: C.sage, pal: [C.paper, 0xf4d6c6, 0xd8e6c4, 0xf2e2b6, 0xcfe0ee, C.coral], layout: 'town', lots: { house: 5, park: 1, hill: 2, garden: 1 }, feats: { house: 2, hill: 3, trees: 3, cave: 1, tunnel: 1, pond: 1 }, river: .5 },
  { id: 'highlands', name: 'Green Highlands', bg: 0xe8f0ea, floor: 0xc6dcae, grid: [0xb4cc98, 0xbbd2a0], wall: C.sage, pal: [C.paper, 0xd8e6c4, C.wood, C.stone], feats: { hill: 5, house: 2, trees: 3, rocks: 2, cave: 2, tunnel: 1, pond: 1, ruins: 1 }, river: .75, empty: .08 },
  { id: 'jungle', name: 'Overgrown Jungle', bg: 0xe2ecdc, floor: 0xb9d29c, grid: [0xa9c48a, 0xb0ca92], wall: 0x5f8a6b, pal: [0x5f8a6b, C.stone, C.wood, 0x9c8f7e], feats: { bigtree: 5, treehouse: 2, temple: 1, ruins: 2, rocks: 1, hill: 2, cave: 1, pond: 1 }, flora: 1, river: .6, fogK: .55, empty: .1 },
  { id: 'temple', name: 'Lost Temple', bg: 0xe6ecd8, floor: 0xc4d4a0, grid: [0xb4c690, 0xbacb96], wall: C.stone, pal: [C.stone, C.dark, 0x9c8f7e, 0x8a9a6a], feats: { temple: 3, ruins: 4, bigtree: 3, treehouse: 1, hill: 1, tunnel: 1 }, flora: .6, fogK: .7 },
  { id: 'yard', name: 'Shipyard', bg: 0xefe6d6, floor: 0xd9d3c7, grid: [0xc9c1b1, 0xcfc7b8], wall: C.steel, pal: [C.coral, C.sage, C.sky, C.mustard, C.navy, C.rust], feats: { containers: 5, building: 2, tower: 2, tanks: 2, crates: 2, overpass: 1 } },
  { id: 'fort', name: 'Fortress', bg: 0xf3ead8, floor: 0xe6d3ad, grid: [0xd8c39a, 0xdcc8a0], wall: C.sand, pal: [C.stone, C.dark, C.sand, C.olive], feats: { trench: 3, tower: 3, ruins: 3, crates: 1, building: 1, cave: 2, tunnel: 1, hill: 1 }, keep: true },
  { id: 'desert', name: 'Dust Outpost', bg: 0xf7ead2, floor: 0xe9cf9f, grid: [0xdcc08d, 0xe0c592], wall: 0xd9a066, pal: [0xd9a066, C.brick, C.mustard, 0x8a7f72, C.paper], feats: { ruins: 3, building: 2, rocks: 3, tower: 1, tanks: 1, cars: 1, cave: 2, house: 1, dunes: 1 } },
  { id: 'canyon', name: 'Red Canyon', bg: 0xf6e1cc, floor: 0xe2bf96, grid: [0xd6b088, 0xdab58c], wall: C.rust, pal: [C.rust, 0xd9a066, C.brick, C.paper], layout: 'rock', rock: 'canyon', feats: { rocks: 3, cacti: 2, wreck: 1, tents: 1, ruins: 1 } },
  { id: 'garden', name: 'Hedge Garden', bg: 0xeef3e6, floor: 0xcfe0b8, grid: [0xbcd0a2, 0xc3d6aa], wall: C.sage, pal: [C.sage, 0x5f8a6b, C.paper, C.coral, C.mustard], feats: { hedges: 4, plaza: 2, trees: 3, tower: 1, house: 2, pond: 1, hill: 1 } },
  { id: 'frost', name: 'Frost Base', bg: 0xf1f5f8, floor: 0xe8eef2, grid: [0xd5dee4, 0xdce4ea], wall: C.sky, pal: [C.sky, C.navy, C.paper, C.coral, C.steel], feats: { building: 3, containers: 2, tower: 2, rocks: 2, tanks: 1, overpass: 1, scaffold: 1, cave: 2, house: 1, hill: 1 } },
  { id: 'market', name: 'Night Market', bg: 0xf4ece4, floor: 0xd9cfc2, grid: [0xcac0b2, 0xd0c6b8], wall: C.coral, pal: [C.coral, C.mustard, C.sky, C.sage, C.paper], feats: { stalls: 4, building: 2, plaza: 1, cars: 1, trees: 1, scaffold: 1 } },
  { id: 'caverns', name: 'Crystal Caverns', bg: 0xe9e4ec, floor: 0xd9cbb0, grid: [0xcbbd9f, 0xd1c3a6], wall: 0xa39a8a, pal: [0xa39a8a, 0x8a7f72, 0xb8ab96, C.stone], layout: 'rock', rock: 'caves', feats: { cave: 3, rocks: 3, crates: 1, hill: 1 }, fogK: .7 },
  { id: 'mine', name: 'Old Mine', bg: 0xece4da, floor: 0xd6c4a6, grid: [0xc8b494, 0xcdb99a], wall: 0x9c8f7e, pal: [0x9c8f7e, C.wood, C.rust, C.stone], layout: 'rock', rock: 'mine', feats: { rocks: 3, crates: 2, tents: 1, hill: 1, tower: 1 }, fogK: .8 },
  { id: 'metro', name: 'Underground Line', bg: 0xe6e9ec, floor: 0xcfc9bf, grid: [0xc4bdb1, 0xc9c2b6], wall: C.steel, pal: [C.steel, C.sky, C.mustard, C.paper, C.coral], layout: 'rock', rock: 'metro', feats: { building: 3, cars: 2, crates: 1, overpass: 1, plaza: 1 } },
  { id: 'works', name: 'Pipe Works', bg: 0xebe8e2, floor: 0xcdc8be, grid: [0xc0bab0, 0xc6c0b5], wall: C.steel, pal: [C.steel, C.rust, C.mustard, C.navy, C.sky], feats: { pipes: 4, tanks: 2, containers: 2, scaffold: 2, tower: 1, crates: 1 } },
];
// huge open maps get their own desert themes: long sightlines, dunes, cacti and wrecks
const DESERTS = [
  { id: 'desert', name: 'Great Dunes', bg: 0xf8ead0, floor: 0xedd3a0, grid: [0xe0c48e, 0xe5ca95], wall: 0xd9a066, pal: [0xd9a066, C.brick, C.mustard, 0x8a7f72, C.paper], feats: { dunes: 5, rocks: 3, cacti: 3, wreck: 2, ruins: 2, oasis: 1, tents: 2, cave: 2 }, sparse: .5 },
  { id: 'desert', name: 'Canyon Flats', bg: 0xf6e3cf, floor: 0xe4c39a, grid: [0xd8b68b, 0xdcba90], wall: C.rust, pal: [C.rust, 0xd9a066, C.brick, C.paper], feats: { rocks: 6, dunes: 3, cacti: 2, wreck: 1, ruins: 2, tower: 1, tents: 1, cave: 3, tunnel: 2 }, sparse: .45 },
];
// map sizes (half-width in metres). Every floor rolls one, so the tower mixes tiny brawls with huge open deserts.
const SIZES = [
  { id: 'tiny', label: 'TINY ARENA', min: 32, max: 40, w: 4, from: 1 },
  { id: 'small', label: 'SMALL', min: 48, max: 66, w: 5, from: 1 },
  { id: 'medium', label: 'MEDIUM', min: 85, max: 110, w: 3, from: 1 },
  { id: 'large', label: 'LARGE', min: 140, max: 175, w: 1.5, from: 2 },
  { id: 'huge', label: 'HUGE DESERT', min: 220, max: 250, w: .8, from: 3 },
];

export const MAP_NAMES = [...new Set([...THEMES, ...DESERTS].map(t => t.name))];
// a seed that rolls the wanted map type on this floor (null if that type can't appear there)
export function seedFor(name, floor) {
  for (let i = 1; i < 4000; i++) { const seed = i * 104729; if (generateMap(floor, seed).name === name) return seed; }
  return null;
}
export function generateMap(floor, seed = Math.floor(Math.random() * 1e9)) {
  const rr = mulberry(seed), themeRoll = rr(), sizeRoll = rr(), spanRoll = rr();
  const pool = SIZES.filter(s => floor >= s.from), total = pool.reduce((a, s) => a + s.w, 0);
  let x = sizeRoll * total, sz = pool[0]; for (const s of pool) { x -= s.w; if (x <= 0) { sz = s; break; } }
  const size = Math.round(sz.min + spanRoll * (sz.max - sz.min));
  const theme = sz.id === 'huge' ? DESERTS[Math.floor(themeRoll * DESERTS.length)] : THEMES[Math.floor(themeRoll * THEMES.length)];
  const def = {
    id: theme.id + '-' + seed, seed, name: theme.name, floor, size, sizeId: sz.id, sizeLabel: sz.label, wallH: 6, spawn: [0, size - 6],
    theme: { bg: theme.bg, floor: theme.floor, grid: theme.grid, fog: (sz.id === 'huge' ? [110, 420] : sz.id === 'tiny' ? [60, 200] : [70, 330]).map(f => Math.round(f * (theme.fogK || 1))), wall: theme.wall },
    build(B) {
      buildFloor(B, theme, size);
      def.chests = hideChests(B, seed);
      // The spawn pad must stay walkable. A staircase from a nearby building can reach into it on rare seeds,
      // which would drop the player inside the steps. If that happened, nudge the spawn to the closest clear spot.
      const [ox, oz] = def.spawn;
      if (!B.free(ox, oz, 1.4, 1.4, .35)) {
        let best = null;
        for (let r = 1; r <= 14 && !best; r++) for (let a = 0; a < 24; a++) {
          const ang = a / 24 * Math.PI * 2, x = ox + Math.cos(ang) * r, z = oz + Math.sin(ang) * r;
          if (Math.abs(x) < size - 3 && Math.abs(z) < size - 3 && B.free(x, z, 1.4, 1.4, .35)) { best = [x, z]; break; }
        }
        if (best) def.spawn = best;
      }
    },
  };
  return def;
}

// Treasure chests are rare: most floors have none. They only hide inside things (houses, buildings, caves, tunnels), in
// corners and places you have to go looking. This uses its own random numbers, so it never changes the layout of a map.
export const CHEST_CHANCE = .3, SECOND_CHEST = .12;   // chance a floor has a chest at all, and then a second one
function hideChests(B, seed) {
  const r = mulberry((seed ^ 0x5eed17) | 0);
  if (r() >= CHEST_CHANCE) return B.chests;
  // a chest needs a floor under it and no wall or furniture inside it
  const clear = s => !B.boxes.some(c => c.y0 < s.y + .7 && c.h > s.y + .08 && Math.abs(s.x - c.x) < c.w / 2 + .45 && Math.abs(s.z - c.z) < c.d / 2 + .35)
    && (s.y < .1 || B.boxes.some(c => Math.abs(c.h - s.y) < .06 && Math.abs(s.x - c.x) < c.w / 2 && Math.abs(s.z - c.z) < c.d / 2));
  const groups = B.spots.map(g => g.filter(clear)).filter(g => g.length);
  const want = r() < SECOND_CHEST ? 2 : 1;
  while (B.chests.length < want && groups.length) {
    const g = groups.splice(Math.floor(r() * groups.length), 1)[0];
    B.chests.push(g[Math.floor(r() * g.length)]);
  }
  return B.chests;
}

function buildFloor(B, T, S) {
  const r = B.r, pal = T.pal, col = () => B.pick(pal), info = { roofs: [], S };
  const spawn = [0, S - 6], nearSpawn = (x, z, rad) => Math.hypot(x - spawn[0], z - spawn[1]) < rad;
  const weights = Object.entries(T.feats), total = weights.reduce((s, [, w]) => s + w, 0);
  const pickFeat = () => { let x = r() * total; for (const [k, w] of weights) { x -= w; if (x <= 0) return k; } return 'crates'; };
  if (T.keep) FEATS.keep(B, 0, 0, Math.min(20, S * .4), r, col, info, T);
  // big pieces first: a river, then the town's streets or the rock mass; the lots below keep out of them
  const avoid = info.avoid = [], inAvoid = (x, z, m = 0) => avoid.some(a => x > a.x0 - m && x < a.x1 + m && z > a.z0 - m && z < a.z1 + m);
  if (T.river && r() < T.river) river(B, S, info, T);
  if (T.layout === 'town') townLayout(B, T, S, info, nearSpawn, col);
  if (T.layout === 'rock') rockLayout(B, T, S, info, spawn);
  // lay the arena out as a grid of lots, each holding one feature (tighter lots on tiny maps, emptier ones in the desert)
  const cell = S < 50 ? 14 : 20, n = Math.floor((S * 2 - 6) / cell), off = -((n - 1) * cell) / 2, empty = T.empty ?? T.sparse ?? .12;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const cx = off + i * cell + (r() - .5) * 4, cz = off + j * cell + (r() - .5) * 4;
    if (nearSpawn(cx, cz, S < 50 ? 8 : 11) || (T.keep && Math.hypot(cx, cz) < 16) || inAvoid(cx, cz, cell / 2)) continue;
    if (r() < empty) continue; // some open ground
    if (n > 6 && (i % 5 === 2 || j % 5 === 2) && r() < .8) continue; // wide avenues every 100m: long sightlines and quick routes across the map
    FEATS[pickFeat()](B, cx, cz, cell - 5, r, col, info, T);
  }
  if (T.flora) jungleFill(B, S, T, inAvoid, nearSpawn);
  // bridges between nearby rooftops of similar height
  const roofs = info.roofs;
  for (let a = 0; a < roofs.length; a++) for (let b = a + 1; b < roofs.length; b++) {
    const A = roofs[a], Bb = roofs[b]; if (Math.abs(A.h - Bb.h) > .4 || r() < .35) continue;
    const dx = Bb.x - A.x, dz = Bb.z - A.z;
    if (Math.abs(dz) < Math.min(A.d, Bb.d) / 2 - 1.5 && Math.abs(dx) < 26) {
      const x0 = Math.min(A.x, Bb.x) + (dx > 0 ? A.w : Bb.w) / 2, x1 = Math.max(A.x, Bb.x) - (dx > 0 ? Bb.w : A.w) / 2, z = (A.z + Bb.z) / 2;
      if (x1 - x0 > 2) bridge(B, (x0 + x1) / 2, z, x1 - x0 + .6, 2.4, A.h, 'x');
    } else if (Math.abs(dx) < Math.min(A.w, Bb.w) / 2 - 1.5 && Math.abs(dz) < 26) {
      const z0 = Math.min(A.z, Bb.z) + (dz > 0 ? A.d : Bb.d) / 2, z1 = Math.max(A.z, Bb.z) - (dz > 0 ? Bb.d : A.d) / 2, x = (A.x + Bb.x) / 2;
      if (z1 - z0 > 2) bridge(B, x, (z0 + z1) / 2, 2.4, z1 - z0 + .6, A.h, 'z');
    }
  }
  // scattered small cover, street clutter and jump pads (more of it than before, so open ground is never empty)
  const desert = !!T.sparse;
  for (let k = 0, t = 0; k < S * .85 && t < 3000; t++) {
    const x = (r() * 2 - 1) * (S - 4), z = (r() * 2 - 1) * (S - 4), w = 1 + r() * 1.6, d = 1 + r() * 1.6;
    if (nearSpawn(x, z, 6) || !B.free(x, z, w, d, 2.2) || (T.layout === 'rock' && inAvoid(x, z, 2)) || T.flora) continue;
    const kind = r();
    if (kind < .26) bags(B, x, z, w * 1.6, .7, 1.1);                                       // sandbags (they burst when shot)
    else if (kind < .44) B.brk(x, z, .9, .9, 1.3, B.pick([C.rust, C.sky, C.mustard, 0xd6453d]), 'barrel'); // barrel (red ones explode)
    else if (kind < .54) { if (desert) cactus(B, x, z, r); else { B.box(x, z, .22, .22, 4.2, C.ink); B.decor(x, 4.3, z, .7, .25, .7, C.mustard, false); B.decor(x + .3, 4.1, z, .35, .2, .35, 0xfff1c0, false); } } // lamp post or cactus
    else if (kind < .62) { B.box(x, z, 2, .55, .5, C.wood); B.box(x, z - .22, 2, .12, 1, C.wood, .5); }          // bench
    else if (kind < .69) { for (let q = 0; q < 3; q++) B.decor(x + q * .6 - .6, .3, z, .4, .6, .4, C.coral, false, 'cyl'); } // traffic cones
    else if (kind < .75) { B.decor(x, .25, z, 1.1, .5, 1.1, C.ink, false, 'cyl'); B.decor(x + .5, .25, z + .9, 1.1, .5, 1.1, C.ink, false, 'cyl'); } // tyre pile
    else if (kind < .8) { B.box(x, z, .15, .15, 2.4, C.steel); B.decor(x, 2.3, z, 1.4, .9, .08, B.pick([C.coral, C.mustard, C.sky, C.paper])); } // sign
    else { const hh = B.pick([1.2, 1.2, 2]); hh < 1.5 ? B.brk(x, z, w, d, hh, col(), 'stone') : B.box(x, z, w, d, hh, col()); }   // low blocks crumble when shot
    k++;
  }
  // jump pads sit at the foot of tall buildings, so each one clearly leads up onto a roof
  const tall = info.roofs.filter(f => f.h > 2.8).sort(() => r() - .5), want = Math.max(4, Math.floor(S / 7));
  let placed = 0;
  for (const f of tall) {
    if (placed >= want) break;
    const side = Math.floor(r() * 4), off = 2.6;
    const x = side === 0 ? f.x - f.w / 2 - off : side === 1 ? f.x + f.w / 2 + off : f.x + (r() - .5) * (f.w - 3);
    const z = side === 2 ? f.z - f.d / 2 - off : side === 3 ? f.z + f.d / 2 + off : f.z + (r() - .5) * (f.d - 3);
    if (Math.abs(x) > S - 6 || Math.abs(z) > S - 6 || nearSpawn(x, z, 8) || !B.free(x, z, 2.6, 2.6, 1)) continue;
    B.pad(x, z); placed++;
  }
}

// a sandbag wall, cut into short sections that each burst on their own when shot enough
function bags(B, x, z, w, d, h) {
  const along = w >= d, L = along ? w : d, n = Math.max(1, Math.round(L / 1.9)), seg = L / n;
  for (let i = 0; i < n; i++) { const o = -L / 2 + seg * (i + .5); along ? B.brk(x + o, z, seg, d, h, 0xc9b48a, 'sand') : B.brk(x, z + o, w, seg, h, 0xc9b48a, 'sand'); }
}
function cactus(B, x, z, r) {
  const h = 2 + r() * 2.2, g = B.pick([0x6f9f6a, 0x5f8a6b, 0x81b29a]);
  B.box(x, z, .55, .55, h, g);
  if (r() < .8) { const a = h * (.45 + r() * .2); B.box(x + .5, z, .5, .4, a + .35, g, a); B.box(x + .7, z, .4, .4, a + 1.1, g, a + .35); }
  if (r() < .6) { const a = h * (.3 + r() * .2); B.box(x - .5, z, .5, .4, a + .35, g, a); B.box(x - .7, z, .4, .4, a + .9, g, a + .35); }
  B.decor(x, h + .08, z, .3, .16, .3, 0xff9ecf, false, 'ball');
}

function bridge(B, x, z, w, d, h, axis) {
  B.slab(x, z, w, d, h, .35, 0x8d99a6);
  if (axis === 'x') { B.box(x, z - d / 2 + .1, w, .15, h + 1, 0x3d405b, h); B.box(x, z + d / 2 - .1, w, .15, h + 1, 0x3d405b, h); }
  else { B.box(x - w / 2 + .1, z, .15, d, h + 1, 0x3d405b, h); B.box(x + w / 2 - .1, z, .15, d, h + 1, 0x3d405b, h); }
}

// Wall along x or z from a to b at a fixed other coordinate, with door and window openings.
// band: optional trim stripes { ys: heights, off: offset from the wall centre } drawn only on solid wall, never across openings.
// base: the floor the wall stands on (upstairs walls); tex: a surface for the wall. An opening with open: true is a gap with no door.
function wall(B, axis, at, a, b, h, t, color, openings, band, base = 0, tex) {
  let cur = a; const seg = (s, e, top, y0 = base) => {
    if (e - s < .05) return; const m = (s + e) / 2, L = e - s; axis === 'x' ? B.box(m, at, L, t, top, color, y0, tex) : B.box(at, m, t, L, top, color, y0, tex);
    if (band) for (const y of band.ys) if (y > y0 + .15 && y < top - .15) axis === 'x' ? B.decor(m, y, at + band.off, L, .1, .06, C.ink, false) : B.decor(at + band.off, y, m, .06, .1, L, C.ink, false);
  };
  openings.sort((p, q) => p.at - q.at).forEach(o => {
    const s = o.at - o.w / 2, e = o.at + o.w / 2; if (s < cur + .3 || e > b - .3) return;
    seg(cur, s, h);
    const m = (s + e) / 2;
    if (o.door) { seg(s, e, h, base + (o.top || 2.6)); if (!o.open && !base && B.r() < .75) B.door(axis === 'x' ? m : at, axis === 'x' ? at : m, axis, e - s, 2.6, t); }
    else { // windows: one or more rows (sill, top), solid wall between them
      let y = base; for (const [lo, hi] of o.rows || [[1.1, 2.1]]) { seg(s, e, base + lo, y); y = base + hi;
        if (B.r() < .85) axis === 'x' ? B.brk(m, at, e - s, t, base + hi, 0x9fd6ec, 'glass', base + lo) : B.brk(at, m, t, e - s, base + hi, 0x9fd6ec, 'glass', base + lo); }
      seg(s, e, h, y);
    }
    cur = e;
  });
  seg(cur, b, h);
}

// rock cells laid out on a grid: solid where blocked[i][j], a ceiling slab where open (unless skylit). Runs of solid
// cells in a row are merged into one box so a cave costs a handful of boxes, not hundreds.
function rockGrid(B, x0, z0, n, m, cs, solid, top, ceil, color, r, tex = 'rock', sealed = false) {
  // solid cells get their own height: the outer ring steps down and the corners sink, so the hill has a rough,
  // natural outline instead of a box; a few outer cells are left out altogether
  const hgt = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => {
    if (!solid[i][j] || sealed) return top;   // sealed (the metro): a full-height outer wall with no gaps
    const edge = i === 0 || j === 0 || i === n - 1 || j === m - 1, corner = (i === 0 || i === n - 1) && (j === 0 || j === m - 1);
    if (corner) return r() < .4 ? 0 : top * (.35 + r() * .25);
    if (edge) return r() < .12 ? 0 : top - .4 - Math.floor(r() * 3) * .6;
    return top + (r() < .2 ? .5 : 0);
  }));
  for (let j = 0; j < m; j++) {
    let i = 0;
    while (i < n) {
      const k = solid[i][j], h = hgt[i][j];
      let e = i; while (e + 1 < n && solid[e + 1][j] === k && (k ? hgt[e + 1][j] === h : ceil[e + 1][j] === ceil[i][j])) e++;
      const x = x0 + (i + e + 1) / 2 * cs, z = z0 + (j + .5) * cs, w = (e - i + 1) * cs;
      if (k) { if (h > 0) B.box(x, z, w, cs, h, color, 0, tex); }
      else if (ceil[i][j] > 0) B.box(x, z, w, cs, top, color, ceil[i][j], tex);
      i = e + 1;
    }
  }
  // round boulders hug the foot of the hill and break up its straight edges (looks only)
  for (let k = 0; k < n * 2; k++) {
    const side = Math.floor(r() * 4), a = r() * n * cs, R = 1.2 + r() * 1.8;
    const x = side < 2 ? x0 + a : side === 2 ? x0 - R * .3 : x0 + n * cs + R * .3, z = side >= 2 ? z0 + a : side === 0 ? z0 - R * .3 : z0 + m * cs + R * .3;
    // keep the way in clear: skip a boulder that would sit in front of an opening in the hill's edge
    const L = side < 2 ? n : m, c0 = Math.max(0, Math.floor((a - R) / cs)), c1 = Math.min(L - 1, Math.floor((a + R) / cs)); let open = false;
    for (let c = c0; c <= c1; c++) { const [i, j] = side === 0 ? [c, 0] : side === 1 ? [c, m - 1] : side === 2 ? [0, c] : [n - 1, c]; if (!solid[i]?.[j]) open = true; }
    if (open) continue;
    B.boulder(x, R * .35, z, R * 2, R * 1.1, R * 1.8, color);
  }
}

const FEATS = {
  // a family house: rooms with doors, furniture to fight around, a tiled pitched roof, a fenced front yard,
  // and (on bigger lots) an upstairs reached by indoor stairs
  house(B, cx, cz, L, r, col, info, T) {
    const two = L >= 13 && r() < .6, w = two ? 11 + r() * Math.min(3, L - 12) : Math.min(L - 1, 8 + r() * 3), d = Math.min(L - 2, 8 + r() * 2.5);
    if (!B.free(cx, cz, w + 3, d + 3, .5)) return;
    const t = .35, H1 = 3.2, H = two ? 6.4 : H1, c = B.pick([0xfffaf0, 0xf4d6c6, 0xd8e6c4, 0xf2e2b6, 0xcfe0ee, 0xe8d5ea]), trim = B.pick([C.coral, C.navy, C.sage, C.wood]);
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const rows = two ? [[1, 2.1], [4.2, 5.3]] : [[1, 2.1]];
    const winRow = (len, skip) => { const o = [], k = Math.max(1, Math.floor(len / 3.2)); for (let i = 0; i < k; i++) { const at = -len / 2 + (i + .5) * len / k; if (!skip || Math.abs(at - skip) > 2) o.push({ at, w: 1.3, rows }); } return o; };
    const frontDoor = (r() - .5) * (w - 5);
    wall(B, 'x', z1 - t / 2, x0, x1, H, t, c, [{ at: cx + frontDoor, w: 1.6, door: true }, ...winRow(w, frontDoor).map(o => ({ ...o, at: o.at + cx }))]);
    const back = !two && r() < .6; wall(B, 'x', z0 + t / 2, x0, x1, H, t, c, [...(back ? [{ at: cx, w: 1.6, door: true }] : []), ...winRow(w, back ? 0 : null).map(o => ({ ...o, at: o.at + cx }))]);
    wall(B, 'z', x0 + t / 2, z0 + t, z1 - t, H, t, c, winRow(d - 1).map(o => ({ ...o, at: o.at + cz })));
    wall(B, 'z', x1 - t / 2, z0 + t, z1 - t, H, t, c, winRow(d - 1).map(o => ({ ...o, at: o.at + cz })));
    // inside: a partition wall with a doorway splits the ground floor into two rooms
    const px = cx + (r() - .5) * 2, stairBand = two ? 1.6 : 0;
    wall(B, 'z', px, z0 + t + stairBand, z1 - t, H1, .2, 0xf6f1e8, [{ at: (z0 + z1 + stairBand) / 2 + (r() - .5), w: 1.4, door: true }]);
    if (two) {
      // stairs along the back wall climb +x to the upstairs; the upper floor has a hole above them
      const sx = x0 + t + .1, run = B.stairs(sx, z0 + t + .75, 'e', 1.3, H1, C.wood);
      const hx = sx + run + .4, f = .25;
      B.slab((hx + x1 - t) / 2, z0 + t + .75, x1 - t - hx, 1.5, H1, f, C.wood);                  // back strip beside the hole
      B.slab(cx, (z0 + t + 1.5 + z1 - t) / 2, w - 2 * t, d - 2 * t - 1.5, H1, f, C.wood);         // the rest of the upper floor
      B.box(sx + run / 2, z0 + t + 1.55, run, .08, H1 + 1, C.wood, H1);                          // rail around the stairwell
      // upstairs furniture
      B.box(x1 - 2, cz + 1, 2, 1.6, H1 + .6, B.pick([0xcfe0ee, 0xf4d6c6]), H1); B.box(x1 - 2, cz + 1.9, 2, .25, H1 + 1.2, C.wood, H1); // bed + headboard
      B.box(x0 + 1.2, z1 - 1, 1.6, .5, H1 + 1.9, C.wood, H1, 'planks');                          // wardrobe
    }
    { const k = t + .55, list = [[x1 - k, 0, z0 + k, 'house'], [x0 + k, 0, z1 - k, 'house'], [x1 - k, 0, z1 - k, 'house']];
      if (two) list.push([x1 - k, H1, z1 - k, 'upstairs'], [x1 - k, H1, z0 + 2.4, 'upstairs'], [x1 - k, H1, z1 - k, 'upstairs']); // upstairs counts extra
      B.spot(...list); }
    // ground floor furniture: a sofa, a table, a kitchen counter, a bookshelf (some break when shot)
    const fx = (a, b) => x0 + t + .8 + (x1 - x0 - 2 * t - 1.6) * (a + r() * (b - a)), fz = (a, b) => z0 + t + stairBand + .8 + (z1 - z0 - 2 * t - stairBand - 1.6) * (a + r() * (b - a));
    { const x = fx(.05, .35), z = fz(.4, .7); B.box(x, z, 2.2, .9, .5, trim); B.box(x, z + .4, 2.2, .25, 1, trim); }                       // sofa
    { const x = fx(.6, .85), z = fz(.3, .6); B.brk(x, z, 1.6, 1, .8, C.wood, 'wood'); }                                                   // table
    B.box(x1 - t - .35, z1 - t - 2, .7, 3, .95, C.paper, 0, 'planks'); B.decor(x1 - t - .35, .97, z1 - t - 2, .72, .05, 3, C.ink, false); // kitchen counter
    if (!two) B.box(x0 + t + .25, cz, .5, 1.8, 2, C.wood, 0, 'planks');                                                                     // bookshelf
    // pitched roof: stepped rows of roof tiles that overhang the walls (you can climb up it)
    const rc = B.pick([C.coral, C.brick, 0x8a7f72, C.navy, 0x9a6b45]), steps = 5, sh = .42, over = .5;
    for (let k = 0; k < steps; k++) { const dd = d + 2 * over - k * (d + 2 * over) / steps; B.box(cx, cz, w + 2 * over, dd, H + (k + 1) * sh, rc, H + k * sh, 'shingle'); }
    B.box(x1 - 1.6, cz - d / 4, .9, .9, H + steps * sh + 1, C.brick, H + 1);                     // chimney
    B.decor(cx + frontDoor, 2.7, z1 + .35, 2.2, .12, .8, trim);                                     // porch awning
    // front yard: a picket fence with a gate gap, a path and a mailbox
    const fz1 = Math.min(z1 + 2.6, cz + L / 2 + 1);
    if (r() < .75) {
      const fw = w + 2;
      const gL = cx + frontDoor - 1.1, gR = cx + frontDoor + 1.1, fL = cx - fw / 2, fR = cx + fw / 2;   // fence ends and the gate gap
      B.box((fL + gL) / 2, fz1, gL - fL, .12, .95, 0xfffaf0); B.box((gR + fR) / 2, fz1, fR - gR, .12, .95, 0xfffaf0);
      B.decor(cx + frontDoor, .02, (z1 + fz1) / 2, 1.2, .02, fz1 - z1, 0xd8cbb3, false);
      B.box(cx + frontDoor + 1.6, fz1 + .4, .15, .15, 1.1, C.ink); B.decor(cx + frontDoor + 1.6, 1.2, fz1 + .4, .35, .25, .5, trim, false);
    }
    if (r() < .5) { const x = x0 - 1.4, z = cz + (r() - .5) * d; if (B.free(x, z, 1, 1, .3)) { B.box(x, z, .5, .5, 3, C.wood); B.decor(x, 3.8, z, 2.8, 2.2, 2.8, B.pick([C.leaf, C.sage]), true, 'ball'); } }
  },
  // a cave: a rocky hill with winding passages carved through it, a big chamber in the middle, light shafts from
  // holes in the roof, glowing crystals and a camp fire. You can climb the outside and fight on top too.
  cave(B, cx, cz, L, r, col, info = {}) {
    const cs = 3, n = Math.max(4, Math.floor((L + 2) / cs)), x0 = cx - n * cs / 2, z0 = cz - n * cs / 2;
    if (!B.free(cx, cz, n * cs, n * cs, .5)) return;
    const solid = Array.from({ length: n }, () => Array(n).fill(1)), ceil = Array.from({ length: n }, () => Array(n).fill(3.3));
    const top = 5.4, rc = B.pick([0xa39a8a, 0x8a7f72, 0xb8ab96, 0x9c8f7e]);
    // carve a winding path between random edge openings (a random walk that heads for the far side)
    const mid = Math.floor(n / 2), carve = (i, j) => { if (i >= 0 && j >= 0 && i < n && j < n) solid[i][j] = 0; };
    const entries = [[mid, 0], [mid, n - 1], [0, mid], [n - 1, mid]].sort(() => r() - .5).slice(0, 2 + (r() < .5 ? 1 : 0));
    for (const [ei, ej] of entries) {
      let i = ei, j = ej, g = 0;
      // walk toward the middle, now and then stepping sideways so the passage bends
      while ((i !== mid || j !== mid) && g++ < 80) {
        carve(i, j);
        if (r() < .22) { if (ei === mid) i = Math.max(1, Math.min(n - 2, i + (r() < .5 ? 1 : -1))); else j = Math.max(1, Math.min(n - 2, j + (r() < .5 ? 1 : -1))); carve(i, j); }
        if (i !== mid && (j === mid || r() < .5)) i += Math.sign(mid - i); else j += Math.sign(mid - j);
      }
    }
    // the big chamber: higher ceiling
    for (let i = mid - 1; i <= mid; i++) for (let j = mid - 1; j <= mid; j++) { carve(i, j); ceil[i][j] = 4.4; }
    // 1-2 light shafts: open sky over a passage (you can drop in from the top)
    let holes = 0; for (let k = 0; k < 20 && holes < 1 + (r() < .5); k++) { const i = 1 + Math.floor(r() * (n - 2)), j = 1 + Math.floor(r() * (n - 2)); if (!solid[i][j] && ceil[i][j] < 4) { ceil[i][j] = 0; holes++; } }
    rockGrid(B, x0, z0, n, n, cs, solid, top, ceil, rc, r);
    // the hill's top is lumpy: boulders to hide behind up there, and rough steps up one side
    for (let k = 0; k < 3; k++) B.rock(x0 + cs + r() * (n - 2) * cs, z0 + cs + r() * (n - 2) * cs, 1.5 + r() * 2, 1.5 + r() * 2, top + .8 + r() * .8, rc, top - .05);
    const off = n * cs / 2 + Math.ceil(top / .34) * .62, q = -1.5 * cs, lim = (info.S ?? 1e9) - 1.5;
    const at = sd => ({ n: [cx + q, cz + off], s: [cx + q, cz - off], e: [cx - off, cz + q], w: [cx + off, cz + q] })[sd]; // beside the entrances, not in front of them
    let side = B.pick(['n', 's', 'e', 'w']); if (at(side).some(v => Math.abs(v) > lim)) side = ['n', 's', 'e', 'w'].find(sd => at(sd).every(v => Math.abs(v) < lim)) || side; // never out past the arena wall
    const [sx, sz] = at(side);
    for (let i = 0, N = Math.ceil(top / .34), dx = { e: 1, w: -1 }[side] || 0, dz = { n: -1, s: 1 }[side] || 0; i < N; i++) { const o = i * .62 + .31; B.rock(sx + dx * o, sz + dz * o, dx ? .64 : 2.2, dz ? .64 : 2.2, Math.min(top, (i + 1) * .34), rc); }
    // inside: glowing crystals, a camp fire in the chamber, rubble to take cover behind
    const cc = B.pick([0x9b8cff, 0x7bd8e0, 0xff9ecf, 0x8fe3a8]);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!solid[i][j] && r() < .35) {
      const x = x0 + (i + .5) * cs + (r() - .5) * 1.6, z = z0 + (j + .5) * cs + (r() - .5) * 1.6;
      B.decor(x, .35, z, .35, .7 + r() * .6, .35, cc, false); B.decor(x + .25, .25, z + .1, .25, .5, .25, cc, false);
    }
    const fx = x0 + mid * cs, fz = z0 + mid * cs;
    { const nooks = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!solid[i][j] && Math.abs(i + .5 - mid) + Math.abs(j + .5 - mid) > 1.5) {
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solid[i + di]?.[j + dj]) nooks.push([x0 + (i + .5 + di * .3) * cs, 0, z0 + (j + .5 + dj * .3) * cs, 'cave']);
      }
      if (nooks.length) B.spot(...nooks); }
    B.decor(fx, .15, fz, 1.2, .3, 1.2, 0x8a7f72, false, 'cyl'); B.decor(fx, .45, fz, .5, .45, .5, 0xff8c42, false, 'ball');
    B.box(fx + 1.8, fz - 1.4, 1.4, 1, .9, rc, 0, 'rock');
  },
  // a tunnel: a long rock ridge with a lit passage through it, a side exit halfway, and steps up onto the top
  tunnel(B, cx, cz, L, r, col, info, T) {
    const along = r() < .5, len = L + 3, pw = 3.4, ph = 3.3, sw = 2.4, top = 5, metro = T.id === 'metro' || T.id === 'city';
    const tw = pw + 2 * sw; if (!B.free(cx, cz, along ? len : tw, along ? tw : len, .5)) return;
    const rc = metro ? 0xb9b4aa : B.pick([0xa39a8a, 0x8a7f72, 0xb8ab96]), lining = metro ? 'concrete' : 'rock';
    const put = (a, o, l, wd, h, y0 = 0, tex = 'rock') => along ? B.box(cx + a, cz + o, l, wd, h, rc, y0, tex) : B.box(cx + o, cz + a, wd, l, h, rc, y0, tex);
    const gap = r() < .7 ? (r() - .5) * len * .4 : null, side = r() < .5 ? -1 : 1, gw = 2.2;
    for (const s of [-1, 1]) {
      const o = s * (pw / 2 + sw / 2);
      if (gap !== null && s === side) { put((-len / 2 + gap - gw / 2) / 2, o, gap - gw / 2 + len / 2, sw, top, 0, lining); put((gap + gw / 2 + len / 2) / 2, o, len / 2 - gap - gw / 2, sw, top, 0, lining); put(gap, o, gw, sw, top, ph, lining); }
      else put(0, o, len, sw, top, 0, lining);
    }
    put(0, 0, len, pw, top, ph, lining); // the roof over the passage
    // lights along the ceiling, and rails on the floor in the metro
    for (let q = -len / 2 + 2; q < len / 2 - 1; q += 4) along ? B.decor(cx + q, ph - .08, cz, .6, .1, .25, 0xfff1c0, false) : B.decor(cx, ph - .08, cz + q, .25, .1, .6, 0xfff1c0, false);
    if (metro) for (const o of [-.7, .7]) along ? B.decor(cx, .05, cz + o, len, .1, .12, C.steel, false) : B.decor(cx + o, .05, cz, .12, .1, len, C.steel, false);
    // portals: a frame around each end
    for (const e of [-1, 1]) { put(e * (len / 2 + .15), 0, .3, pw + .6, ph + .6, ph, metro ? 'concrete' : 'rock'); }
    // rough steps up the side, boulders on top
    const N = Math.ceil(top / .34), so = tw / 2 + N * .62 - .31;
    for (let i = 0; i < N; i++) { const o = so - i * .62; put(len / 2 - 2.5, -side * o, 2.2, .64, Math.min(top, (i + 1) * .34), 0, 'rock'); }
    for (let k = 0; k < 2; k++) put((r() - .5) * (len - 4), (r() - .5) * 3, 1.4 + r(), 1.4 + r(), top + .9, top - .05, 'rock');
    { const at = (a, o, y) => along ? [cx + a, y, cz + o, y ? 'ridge' : 'tunnel'] : [cx + o, y, cz + a, y ? 'ridge' : 'tunnel'], in_ = pw / 2 - .55;
      B.spot(at(len / 2 - 3, in_, 0), at(-len / 2 + 3, -in_, 0), at(len * .15, -in_, 0), at(-len / 2 + 1.2, side * (pw / 2 + sw / 2), top)); }
    // a wrecked cart or crates inside for cover
    if (r() < .6) put((r() - .5) * (len - 6), 0, 2.4, 1.4, 1.2, 0, metro ? 'metal' : 'planks');
  },
  // climbable scaffolding: two decks joined by stairs, open sides to shoot through
  scaffold(B, cx, cz, L, r, col) {
    const w = 6 + r() * 4, d = 3.2, h1 = 3, h2 = 6, c = B.pick([C.mustard, C.coral, C.sky]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(cx + sx * (w / 2 - .1), cz + sz * (d / 2 - .1), .2, .2, h2 + 1, C.steel);
    B.slab(cx, cz, w, d, h1, .2, 0x8d99a6); B.slab(cx, cz, w, d, h2, .2, 0x8d99a6);
    B.box(cx, cz - d / 2 + .05, w, .1, h1 + .9, c, h1 + .6); B.box(cx, cz - d / 2 + .05, w, .1, h2 + .9, c, h2 + .6);
    B.stairs(cx - w / 2 + 1, cz + d / 2 + Math.ceil(h1 / .33) * .55, 'n', 1.3, h1, C.steel);
    B.box(cx + w / 2 - .8, cz, 1.4, d - .4, h1 + .33, C.wood, h1); // step box up to the top deck
    B.box(cx + w / 2 - .8, cz, 1.4, 1, h2, C.wood, h1 + .33);
    B.decor(cx, h2 + 1.4, cz - d / 2, w * .7, .9, .05, c); // banner
  },
  // market stalls: counters you can duck behind, striped awnings overhead
  stalls(B, cx, cz, L, r, col) {
    const n = 2 + Math.floor(r() * 3), rot = r() < .5;
    for (let k = 0; k < n; k++) {
      const o = (k - (n - 1) / 2) * 4.2, x = rot ? cx + o : cx, z = rot ? cz : cz + o, c = col();
      if (!B.free(x, z, 3.4, 2.4, .6)) continue;
      B.box(x, z, 3.2, 1.2, 1.1, C.wood);
      for (const a of [-1.5, 1.5]) B.box(rot ? x + a : x, rot ? z - .9 : z + a, .15, .15, 2.6, C.ink);
      B.decor(x, 2.7, rot ? z - .3 : z, rot ? 3.6 : 2.4, .18, rot ? 2.4 : 3.6, c);
      for (let q = 0; q < 3; q++) B.decor(x + (rot ? q - 1 : 0) * .9, 1.3, z + (rot ? 0 : q - 1) * .9, .45, .35, .45, B.pick([C.coral, C.mustard, C.sage, C.paper]), false, 'ball');
    }
    if (r() < .6) { const x = cx + (r() - .5) * 6, z = cz + (r() - .5) * 6; for (let q = -2; q <= 2; q++) B.decor(x + q * 1.4, 3.6 + Math.cos(q) * .2, z, .3, .3, .3, B.pick([C.mustard, 0xfff1c0, C.coral]), false, 'ball'); } // string lights
  },
  // big pipe runs: walk under the raised ones, take cover behind the low ones
  pipes(B, cx, cz, L, r, col) {
    const rot = r() < .5, len = L * (.7 + r() * .3);
    for (let k = 0; k < 2 + r() * 2; k++) {
      const o = (r() - .5) * (L - 4), y0 = B.pick([0, 0, 3]), R = B.pick([.9, 1.2, 1.6]), c = B.pick([C.steel, C.rust, C.sky]);
      const x = rot ? cx : cx + o, z = rot ? cz + o : cz;
      if (y0 === 0 && !B.free(x, z, rot ? len : R, rot ? R : len, .6)) continue;
      B.box(x, z, rot ? len : R, rot ? R : len, y0 + R, c, y0);
      if (y0 > 0) for (let q = -1; q <= 1; q += 2) B.box(rot ? x + q * len * .35 : x, rot ? z : z + q * len * .35, .4, .4, y0, C.ink);
      for (let q = -2; q <= 2; q++) B.decor(rot ? x + q * len / 5 : x, y0 + R / 2, rot ? z : z + q * len / 5, rot ? .2 : R + .1, R + .1, rot ? R + .1 : .2, C.ink, false); // flange rings
    }
    if (r() < .5) { const x = cx + (r() - .5) * 5, z = cz + (r() - .5) * 5; B.box(x, z, 1.6, 1.6, 2.2, C.mustard); B.decor(x, 2.5, z, .4, .5, .4, C.coral, false, 'cyl'); } // valve box
  },
  // sand dunes: low stepped mounds you can run up for height
  dunes(B, cx, cz, L, r) {
    const w = L * (.6 + r() * .4), d = L * (.4 + r() * .3), c = B.pick([0xe8cf9a, 0xe3c58c, 0xedd6a6]);
    for (let s = 0; s < 4; s++) {
      const k = 1 - s * .22, h = .34 * (s + 1);   // each tier is low enough to walk up
      B.box(cx + (r() - .5) * s, cz + (r() - .5) * s, w * k, d * k, h, c, h - .34);
    }
  },
  cacti(B, cx, cz, L, r) {
    for (let k = 0; k < 3 + r() * 5; k++) { const x = cx + (r() - .5) * L, z = cz + (r() - .5) * L; if (B.free(x, z, 1.6, 1.6, 1)) cactus(B, x, z, r); }
    if (r() < .5) { const x = cx + (r() - .5) * 4, z = cz + (r() - .5) * 4; B.box(x, z, 2.2, 1.8, 1.2, 0x8a7f72); }
  },
  // a wrecked truck or bus: solid cover with a climbable roof
  wreck(B, cx, cz, L, r, col) {
    const rot = r() < .5, w = rot ? 7 : 2.8, d = rot ? 2.8 : 7, c = B.pick([C.rust, 0xa36b4f, C.steel]), tilt = r() * .5;
    if (!B.free(cx, cz, w, d, 1)) return;
    B.box(cx, cz, w, d, 2.4 + tilt, c, .5);
    B.box(cx, cz, w - .4, d - .4, .5, C.ink);
    B.box(rot ? cx + w / 2 + .9 : cx, rot ? cz : cz + d / 2 + .9, rot ? 1.8 : 2.6, rot ? 2.6 : 1.8, 1.9, c, .5); // cab
    for (const q of [-1, 1]) for (const p of [-1, 1]) B.decor(rot ? cx + q * w / 3 : cx + p * 1.45, .45, rot ? cz + p * 1.45 : cz + q * d / 3, .9, .9, .9, C.ink, false, 'cyl');
    B.stairs(rot ? cx - w / 2 - 1.8 : cx, rot ? cz : cz - d / 2 - 1.8, rot ? 'e' : 's', 1.4, 2.4 + tilt, 0x8a7f72);
  },
  // an oasis: a pool ringed by palms and rocks, the only shade in the desert
  oasis(B, cx, cz, L, r) {
    const R = 4 + r() * 3;
    B.decor(cx, .03, cz, R * 2, .06, R * 2, 0x6fb6c9, false, 'cyl');
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + r() * .4, x = cx + Math.cos(a) * (R + 1.5), z = cz + Math.sin(a) * (R + 1.5);
      if (k % 2) { B.box(x, z, .45, .45, 4 + r() * 2, 0x9a6b45); B.decor(x, 6.2, z, 3.4, .6, 3.4, 0x6f9f6a, true, 'ball'); }
      else B.box(x, z, 1.6 + r(), 1.4 + r(), .9 + r(), 0xa39a8a);
    }
  },
  // a desert camp: tents to hide in, crates and a fire pit
  tents(B, cx, cz, L, r, col) {
    for (let k = 0; k < 2 + r() * 2; k++) {
      const x = cx + (r() - .5) * (L - 6), z = cz + (r() - .5) * (L - 6), c = col(), s = 3.2 + r();
      if (!B.free(x, z, s, s, 1)) continue;
      B.box(x, z, s, s, 1.2, c);
      B.box(x, z, s * .7, s * .7, 2.1, c, 1.2);
      B.box(x, z, s * .35, s * .35, 2.8, c, 2.1);
      B.box(x, z + s / 2 - .05, 1.1, .12, 1.7, C.ink, 0); // dark doorway flap (solid, it's decorative cover)
    }
    B.decor(cx, .15, cz, 1.4, .3, 1.4, 0x8a7f72, false, 'cyl'); B.decor(cx, .5, cz, .6, .5, .6, 0xff8c42, false, 'ball');
    for (let k = 0; k < 3; k++) { const x = cx + (r() - .5) * 6, z = cz + (r() - .5) * 6; if (B.free(x, z, 1.2, 1.2, .6)) B.box(x, z, 1.2, 1.2, 1.2, C.wood); }
  },
  building(B, cx, cz, L, r, col, info) {
    const w = 8 + r() * (L - 8), d = 8 + r() * (L - 8), h = B.pick([4, 4, 4.5, 7]), c = col(), t = .45;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    // every wall gets windows, spaced along it (a row upstairs too on tall buildings); some walls also get the door
    const rows = h > 6 ? [[1.1, 2.1], [4.1, 5.2]] : [[1.1, 2.1]];
    const ops = (len, door = true) => {
      const o = door ? [{ at: 0, w: 2.2, door: true }] : [], win = at => o.push({ at, w: 1.6, rows });
      if (door) { const a = len / 2 - 2.1; for (const sd of [-1, 1]) { const k = Math.floor((a + 1) / 2.8); for (let i = 0; i < k; i++) win(sd * (1.6 + (i + .5) * a / k)); } }
      else { const a = len - 1, k = Math.max(1, Math.floor((a + 1) / 2.8)); for (let i = 0; i < k; i++) win(-len / 2 + .5 + (i + .5) * a / k); }
      return o;
    };
    const shift = (o, base) => o.map(p => ({ ...p, at: p.at + base }));
    const ys = []; for (let y = 1.6; y < h - .6; y += 3) ys.push(y);
    wall(B, 'x', z0 + t / 2, x0, x1, h, t, c, shift(ops(w, r() < .7), cx), { ys, off: -t / 2 - .03 });
    wall(B, 'x', z1 - t / 2, x0, x1, h, t, c, shift(ops(w), cx), { ys, off: t / 2 + .03 });
    wall(B, 'z', x0 + t / 2, z0 + t, z1 - t, h, t, c, shift(ops(d - 2 * t, r() < .6), cz));
    wall(B, 'z', x1 - t / 2, z0 + t, z1 - t, h, t, c, shift(ops(d - 2 * t, r() < .6), cz));
    B.slab(cx, cz, w, d, h, .3, 0x8d99a6);
    // roof parapet with a gap where the outside stairs arrive
    const ph = h + .9, sxp = cx + w / 4;
    B.box(cx, z0 + .12, w, .25, ph, c, h); B.box(x0 + .12, cz, .25, d, ph, c, h);
    B.box((x0 + sxp - 1.4) / 2, z1 - .12, sxp - 1.4 - x0, .25, ph, c, h); B.box((sxp + 1.4 + x1) / 2, z1 - .12, x1 - sxp - 1.4, .25, ph, c, h);
    B.box(x1 - .12, cz, .25, d, ph, c, h);
    if (r() < .8 && Math.abs(z1 + Math.ceil(h / .33) * .55) < (info.S ?? 1e9) - 1) B.stairs(sxp, z1 + Math.ceil(h / .33) * .55, 'n', 2, h, 0x8d99a6);
    // interior cover and roof clutter
    for (let k = 0; k < 2 + r() * 3; k++) { const x = cx + (r() - .5) * (w - 3), z = cz + (r() - .5) * (d - 3), bw = 1.2 + r(), bd = 1.2 + r(), bh = B.pick([1.1, 1.6]); if (r() < .5) B.brk(x, z, bw, bd, bh, C.wood, 'wood'); else B.box(x, z, bw, bd, bh, B.pick([C.wood, C.paper, C.sand])); }
    B.drain(x0 - .12, z1 + .12, h); if (w > 10) B.drain(x1 + .12, z0 - .12, h); // rain spouts at two corners
    if (r() < .6) B.box(cx - w / 4, cz - d / 4, 1.8, 1.8, h + 1.1, 0x8d99a6, h);
    { const k = t + .6; B.spot([x0 + k, 0, z0 + k, 'building'], [x1 - k, 0, z0 + k, 'building'], [x0 + k, 0, z1 - k, 'building'], [x1 - k, 0, z1 - k, 'building']); }
    info.roofs.push({ x: cx, z: cz, w, d, h });
  },
  tower(B, cx, cz, L, r, col) {
    const ph = B.pick([4.5, 5.5, 6.5]), s = 4.2, c = col();
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => B.box(cx + a * (s / 2 - .2), cz + b * (s / 2 - .2), .4, .4, ph, C.wood));
    B.slab(cx, cz, s, s, ph, .3, C.wood);
    B.box(cx, cz - s / 2 + .08, s, .15, ph + 1.1, c, ph); B.box(cx - s / 2 + .08, cz, .15, s, ph + 1.1, c, ph); B.box(cx + s / 2 - .08, cz, .15, s, ph + 1.1, c, ph);
    B.box(cx - s / 4 - .5, cz + s / 2 - .08, s / 2 - 1, .15, ph + 1.1, c, ph); B.box(cx + s / 4 + .5, cz + s / 2 - .08, s / 2 - 1, .15, ph + 1.1, c, ph);
    B.stairs(cx, cz + s / 2 + Math.ceil(ph / .33) * .55, 'n', 1.6, ph, C.wood);
    B.decor(cx, ph + 2.6, cz, s + .6, .25, s + .6, c); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => B.decor(cx + a * (s / 2 - .2), ph + 1.85, cz + b * (s / 2 - .2), .15, 1.3, .15, C.wood));
  },
  containers(B, cx, cz, L, r, col) {
    for (let k = 0; k < 3 + r() * 4; k++) {
      const rot = r() < .5, [w, d] = rot ? [6.2, 2.6] : [2.6, 6.2], x = cx + (r() - .5) * (L - 6), z = cz + (r() - .5) * (L - 6);
      if (!B.free(x, z, w, d, 1.6)) continue;
      B.box(x, z, w, d, 2.7, col()); for (let i = -2; i <= 2; i++) B.decor(rot ? x + i * 1.1 : x - 1.32, 1.35, rot ? z - 1.32 : z + i * 1.1, rot ? .08 : .04, 2.4, rot ? .04 : .08, C.ink, false);
      if (r() < .45) { B.box(x + (r() - .5) * .6, z, w, d, 5.4, col(), 2.7); if (r() < .5) B.stairs(rot ? x : x + 1.3 + Math.ceil(5.4 / .33) * .55, rot ? z + 1.3 + Math.ceil(5.4 / .33) * .55 : z, rot ? 'n' : 'w', 1.4, 5.4, 0x8d99a6); }
    }
    if (r() < .5) { const x = cx + (r() - .5) * 4, z = cz + (r() - .5) * 4; B.box(x, z, 1.2, 1.2, 7, C.mustard); B.decor(x, 7.4, z, 6, .4, .5, C.mustard); }
  },
  crates(B, cx, cz, L, r, col) {
    for (let k = 0; k < 4 + r() * 6; k++) {
      const s = 1.2 + r() * 1.6, x = cx + (r() - .5) * L, z = cz + (r() - .5) * L, h = B.pick([1.2, 1.2, 1.8, 2.4]);
      if (!B.free(x, z, s, s, 1.8)) continue;
      if (h <= 1.8 && r() < .45) { B.brk(x, z, s, s, h, C.wood, 'wood'); continue; } // wooden crates you can shoot apart
      B.box(x, z, s, s, h, B.pick([C.wood, C.mustard, C.paper, col()]));
      if (r() < .35) B.box(x + (r() - .5) * .4, z + (r() - .5) * .4, s * .7, s * .7, h + s * .7, B.pick([C.wood, C.paper]), h);
    }
  },
  cars(B, cx, cz, L, r, col) {
    for (let k = 0; k < 2 + r() * 3; k++) {
      const along = r() < .5, x = cx + (r() - .5) * L, z = cz + (r() - .5) * L, [w, d] = along ? [2, 4.4] : [4.4, 2];
      if (!B.free(x, z, w, d, 1.5)) continue;
      const c = col(); B.box(x, z, w, d, 1.1, c); B.box(x, z, along ? 1.8 : 2.4, along ? 2.4 : 1.8, 1.75, C.ink, 1.1);
      [-1, 1].forEach(a => [-1, 1].forEach(b => B.decor(x + (along ? a * 1.02 : b * 1.4), .35, z + (along ? b * 1.4 : a * 1.02), along ? .12 : .7, .7, along ? .7 : .12, C.ink, false, 'cyl')));
    }
    B.box(cx + (r() - .5) * 6, cz + (r() - .5) * 6, 2.6, 9, 3, C.mustard);
  },
  plaza(B, cx, cz, L, r, col) {
    B.box(cx, cz, 4, 4, .9, C.paper); B.decor(cx, 1.4, cz, 1.2, 1, 1.2, C.sky, true, 'cyl'); B.decor(cx, 2.1, cz, 2.2, .2, 2.2, C.paper, true, 'cyl');
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => B.box(cx + a * 7, cz + b * 7, b ? 4 : 1, a ? 4 : 1, 1, C.sage));
    [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([a, b]) => { B.box(cx + a * 6, cz + b * 6, .25, .25, 4.5, C.ink); B.decor(cx + a * 6, 4.6, cz + b * 6, .6, .3, .6, C.mustard, false); });
    B.box(cx - 3, cz + 5, 2.4, .7, .9, C.wood); B.box(cx + 3, cz - 5, 2.4, .7, .9, C.wood);
  },
  trees(B, cx, cz, L, r) {
    for (let k = 0; k < 3 + r() * 4; k++) {
      const x = cx + (r() - .5) * L, z = cz + (r() - .5) * L; if (!B.free(x, z, .7, .7, 2)) continue;
      const h = 3 + r() * 2; B.box(x, z, .6, .6, h, C.wood);
      B.decor(x, h + .9, z, 3.4, 2.6, 3.4, B.pick([C.leaf, C.sage, 0x5f8a6b]), true, 'ball'); B.decor(x + .6, h + 1.8, z - .4, 2, 1.8, 2, C.sage, true, 'ball');
    }
  },
  ruins(B, cx, cz, L, r, col) {
    const c = col();
    for (let k = 0; k < 3 + r() * 3; k++) {
      const x = cx + (r() - .5) * (L - 4), z = cz + (r() - .5) * (L - 4), len = 3 + r() * 6, h = 1.2 + r() * 3.2;
      const ax = r() < .5;
      if (ax) { B.box(x, z, len, .6, h, c); B.box(x + len / 2 - .3, z + len / 4, .6, len / 2, h * .7, c); }
      else { B.box(x, z, .6, len, h, c); B.box(x + len / 4, z - len / 2 + .3, len / 2, .6, h * .6, c); }
      if (r() < .5 && h > 2) { const o = (r() - .5) * (len - 2.4); ax ? B.box(x + o, z, 2.4, .7, h + .6, c, h) : B.box(x, z + o, .7, 2.4, h + .6, c, h); } // a fallen block lying on top
      for (let q = 0; q < 3; q++) { const rx = x + (r() - .5) * 4, rz = z + (r() - .5) * 4, rw = .5 + r() * .6, rd = .5 + r() * .6, low = r() < .65;
        if (B.free(rx, rz, rw, rd, .15)) B.box(rx, rz, rw, rd, low ? .16 + r() * .16 : .85 + r() * .35, c); }   // rubble: step over it, or crouch behind it
    }
    if (r() < .5) { B.box(cx, cz, .8, .8, 5, c); B.box(cx + 4, cz, .8, .8, 5, c); B.slab(cx + 2, cz, 5.4, 1.4, 5.6, .6, c); }
  },
  rocks(B, cx, cz, L, r, col) {
    for (let k = 0; k < 3 + r() * 4; k++) {
      const x = cx + (r() - .5) * L, z = cz + (r() - .5) * L, s = 2 + r() * 4, h = 1 + r() * 3; if (!B.free(x, z, s, s, 1.5)) continue;
      const c = B.pick([0x8a7f72, 0xa39a8a, col()]); B.rock(x, z, s, s * (.6 + r() * .6), h, c); B.rock(x + s * .2, z - s * .05, s * .6, s * .45, h + 1 + r(), c, h - .1);
    }
  },
  tanks(B, cx, cz, L, r, col) {
    for (let k = 0; k < 1 + r() * 2; k++) {
      const x = cx + (r() - .5) * (L - 8), z = cz + (r() - .5) * (L - 8), R = 2.2 + r() * 1.5, h = 4 + r() * 4; if (!B.free(x, z, R * 2, R * 2, 2)) continue;
      // the collider follows the round tank (a square box inside it let you walk half a metre into the side)
      const c = col(); B.round(x, z, R, R, h); B.decor(x, h / 2, z, R * 2, h, R * 2, c, true, 'cyl'); B.decor(x, h + .15, z, R * 1.6, .3, R * 1.6, C.steel, true, 'cyl'); B.round(x, z, R * .8, R * .8, h + .3, h);
      B.stairs(x, z + R * .97 + Math.ceil(h / .33) * .55, 'n', 1.2, h, C.steel);
    }
  },
  hedges(B, cx, cz, L) {
    const hh = 2.3, g = 0x5f8a6b, s = L / 2;
    [[-s, 0, 'x'], [s, 0, 'x'], [0, -s, 'z'], [0, s, 'z']].forEach(([ox, oz, ax], i) => {
      const gap = (i % 2 ? .3 : -.3) * L;
      ax === 'x' ? (B.box(cx + ox, cz - s / 2 - gap / 2, .9, s - Math.abs(gap) / 2, hh, g), B.box(cx + ox, cz + s / 2 + 1.5, .9, s - 3, hh, g)) : (B.box(cx - s / 2 + 1.5, cz + oz, s - 3, .9, hh, g), B.box(cx + s / 2 - gap / 2, cz + oz, s - Math.abs(gap) / 2, .9, hh, g));
    });
    B.box(cx - 2, cz, 5, .9, hh, g); B.box(cx + 2, cz + 3, .9, 4, hh, g); B.decor(cx, 2.6, cz + 5, 1.4, 1.6, 1.4, C.coral, true, 'ball');
  },
  trench(B, cx, cz, L, r) {
    const bag = 0xc9b48a;
    for (let k = 0; k < 3; k++) { const z = cz - L / 3 + k * L / 3, w = L * (.5 + r() * .4); bags(B, cx + (r() - .5) * 4, z, w, 1, 1.15); if (r() < .6) bags(B, cx + w / 2, z + 1.2, 1, 3, 1.15); } void bag;
    for (let k = 0; k < 4; k++) { const x = cx + (r() - .5) * L, z = cz + (r() - .5) * L; B.box(x, z, 2, .45, .9, C.ink); B.box(x, z, .45, 2, .9, C.ink); }
  },
  overpass(B, cx, cz, L, r, col) {
    const along = r() < .5, len = L + 2, h = 4.5, c = col(), w = 4;
    const [sx, sz] = along ? [len, w] : [w, len];
    [-1, 1].forEach(s => { along ? B.box(cx + s * (len / 2 - 1), cz, 1.4, w, h, c) : B.box(cx, cz + s * (len / 2 - 1), w, 1.4, h, c); });
    B.box(cx, cz, 1.4, 1.4, h, c);
    B.slab(cx, cz, sx, sz, h + .4, .4, 0x8d99a6);
    if (along) { B.box(cx, cz - w / 2 + .1, len, .2, h + 1.4, C.ink, h + .4); B.box(cx, cz + w / 2 - .1, len, .2, h + 1.4, C.ink, h + .4); B.stairs(cx - len / 2 - Math.ceil(h / .33) * .55 + .2, cz, 'e', 2, h + .4, C.steel); }
    else { B.box(cx - w / 2 + .1, cz, .2, len, h + 1.4, C.ink, h + .4); B.box(cx + w / 2 - .1, cz, .2, len, h + 1.4, C.ink, h + .4); B.stairs(cx, cz + len / 2 + Math.ceil(h / .33) * .55 - .2, 'n', 2, h + .4, C.steel); }
  },
  keep(B, cx, cz, size, r, col, info) {
    const s = size * .45, h = 7, stone = C.stone, dark = C.dark;
    B.box(cx, cz, s, s, h, stone);
    B.box(cx - s / 2 + .3, cz, .6, s, h + 1, dark, h); B.box(cx + s / 2 - .3, cz, .6, s, h + 1, dark, h);
    B.box(cx - s / 4 - 1, cz - s / 2 + .3, s / 2 - 2, .6, h + 1, dark, h); B.box(cx + s / 4 + 1, cz - s / 2 + .3, s / 2 - 2, .6, h + 1, dark, h);
    B.box(cx - s / 4 - 1, cz + s / 2 - .3, s / 2 - 2, .6, h + 1, dark, h); B.box(cx + s / 4 + 1, cz + s / 2 - .3, s / 2 - 2, .6, h + 1, dark, h);
    B.stairs(cx, cz + s / 2 + Math.ceil(h / .33) * .55, 'n', 3, h, dark); B.stairs(cx, cz - s / 2 - Math.ceil(h / .33) * .55, 's', 3, h, dark);
    B.decor(cx, h + 3, cz, .15, 4, .15, C.ink); B.decor(cx + .9, h + 4.3, cz, 1.6, 1, .05, C.coral);
    info.roofs.push({ x: cx, z: cz, w: s, d: s, h });
  },
};

// ======================= landscapes: towns, jungles, rivers, hills, mines, caves, canyons =======================

// A builder that works in a lot's own coordinates, turned q quarter turns: things are drawn with the front of the
// lot at +z and come out facing the street, whichever side that is.
function turned(B, cx, cz, q) {
  const P = (x, z) => q === 0 ? [cx + x, cz + z] : q === 1 ? [cx - z, cz + x] : q === 2 ? [cx - x, cz - z] : [cx + z, cz - x];
  const S = (w, d) => q % 2 ? [d, w] : [w, d], DIR = ['s', 'w', 'n', 'e'];
  const T = {
    r: B.r, pick: B.pick,
    box(x, z, w, d, h, c, y0 = 0, tex) { const [X, Z] = P(x, z), [W, D] = S(w, d); B.box(X, Z, W, D, h, c, y0, tex); },
    slab(x, z, w, d, top, th, c, tex) { T.box(x, z, w, d, top, c, top - th, tex); },
    decor(x, y, z, w, h, d, c, sh, kind) { const [X, Z] = P(x, z), [W, D] = S(w, d); B.decor(X, y, Z, W, h, D, c, sh, kind); },
    brk(x, z, w, d, h, c, kind, y0) { const [X, Z] = P(x, z), [W, D] = S(w, d); B.brk(X, Z, W, D, h, c, kind, y0); },
    door(x, z, axis, w, h, t) { const [X, Z] = P(x, z); B.door(X, Z, q % 2 ? (axis === 'x' ? 'z' : 'x') : axis, w, h, t); },
    stairs(x, z, dir, width, height, c, run, rise, base, tex) { const [X, Z] = P(x, z); return B.stairs(X, Z, DIR[(DIR.indexOf(dir) + q) % 4], width, height, c, run, rise, base, tex); },
    spot(...list) { B.spot(...list.map(([x, y, z, w]) => { const [X, Z] = P(x, z); return [X, y, Z, w]; })); },
    drain(x, z, h) { const [X, Z] = P(x, z); B.drain(X, Z, h); },
    free(x, z, w, d, g) { const [X, Z] = P(x, z), [W, D] = S(w, d); return B.free(X, Z, W, D, g); },
    world: P,
  };
  return T;
}
// a floor slab with a rectangular hole cut out of it (the stairwell)
function slabHole(B, x0, x1, z0, z1, h, top, th, color, tex) {
  B.slab((x0 + x1) / 2, (z0 + h.z0) / 2, x1 - x0, h.z0 - z0, top, th, color, tex);
  B.slab((x0 + x1) / 2, (h.z1 + z1) / 2, x1 - x0, z1 - h.z1, top, th, color, tex);
  B.slab((x0 + h.x0) / 2, (h.z0 + h.z1) / 2, h.x0 - x0, h.z1 - h.z0, top, th, color, tex);
  B.slab((h.x1 + x1) / 2, (h.z0 + h.z1) / 2, x1 - h.x1, h.z1 - h.z0, top, th, color, tex);
}

// Furniture for one room. A room is { x0, x1, z0, z1, y } plus `ext`: the sides that are outside walls ('L','R','F','K'),
// the only walls big furniture is pushed against, so it never blocks an inside doorway.
function furnish(B, room, role, r, trim) {
  const { x0, x1, z0, z1, y } = room, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0;
  const ext = room.ext, side = ext[Math.floor(r() * ext.length)] || 'K';
  // a spot against wall `sd`, `f` of the way along it, for a thing w long and d deep
  const at = (sd, f, w, d) => sd === 'L' ? [x0 + d / 2 + .05, z0 + w / 2 + f * (D - w)] : sd === 'R' ? [x1 - d / 2 - .05, z0 + w / 2 + f * (D - w)]
    : sd === 'F' ? [x0 + w / 2 + f * (W - w), z1 - d / 2 - .05] : [x0 + w / 2 + f * (W - w), z0 + d / 2 + .05];
  const along = (sd, w, d) => sd === 'L' || sd === 'R' ? [d, w] : [w, d];   // footprint (x, z) of a thing against that wall
  const put = (sd, f, w, d, h, c, y0 = 0, tex) => { const [x, z] = at(sd, f, w, d), [fw, fd] = along(sd, w, d); B.box(x, z, fw, fd, y + h, c, y + y0, tex); return [x, z, fw, fd]; };
  const rug = c => B.decor(cx, y + .075, cz, W * .5, .02, D * .45, c, false);
  if (role === 'living') {
    const [sx, sz, fw, fd] = put(side, .5, 2.4, .9, .5, trim);             // sofa
    const back = { L: [-.35, 0], R: [.35, 0], F: [0, .35], K: [0, -.35] }[side];
    B.box(sx + back[0], sz + back[1], side === 'L' || side === 'R' ? .25 : fw, side === 'L' || side === 'R' ? fd : .25, y + 1, trim, y);
    rug(B.pick([0xe8c9a8, 0xc9d6e8, 0xe6c3c8]));
    B.brk(cx, cz, 1.2, .7, y + .45, C.wood, 'wood', y);                     // coffee table
    B.decor(cx, y + .5, cz, .3, .1, .2, B.pick([C.coral, C.sky]), false);  // a book on it
    const o = { L: 'R', R: 'L', F: 'K', K: 'F' }[side];                     // TV on the far side (looks only)
    const [tx, tz] = at(o, .5, 1.6, .4); B.decor(tx, y + .3, tz, o === 'L' || o === 'R' ? .4 : 1.6, .6, o === 'L' || o === 'R' ? 1.6 : .4, C.wood);
    B.decor(tx, y + 1.05, tz, o === 'L' || o === 'R' ? .08 : 1.3, .75, o === 'L' || o === 'R' ? 1.3 : .08, C.ink, false);
    if (ext.length > 1) { const s2 = ext.find(e => e !== side); put(s2, .15, .9, .9, .5, trim); }  // armchair
    B.decor(x0 + .4, y + .8, z0 + .4, .08, 1.6, .08, C.ink, false); B.decor(x0 + .4, y + 1.7, z0 + .4, .45, .35, .45, 0xfff1c0, false, 'cyl'); // floor lamp
  } else if (role === 'kitchen') {
    B.decor(cx, y + .07, cz, W - .1, .02, D - .1, 0xf3efe6, false);
    const s1 = side, [kx, kz, fw, fd] = put(s1, .5, Math.min(3.4, (s1 === 'L' || s1 === 'R' ? D : W) - .4), .65, .92, C.paper, 0, 'planks'); // counter
    B.decor(kx, y + .94, kz, fw + .02, .04, fd + .02, B.pick([C.ink, 0x8a7f72, C.navy]), false);
    B.decor(kx, y + .97, kz, Math.min(fw, .6), .02, Math.min(fd, .6), C.ink, false);        // stove top
    put(s1, s1 === 'L' || s1 === 'F' ? 0 : 1, .8, .75, 1.9, B.pick([C.paper, C.steel, C.sky]), 0, 'metal'); // fridge
    B.brk(cx, cz, 1.5, .9, y + .78, C.wood, 'wood', y);                     // dining table
    for (const [dx, dz] of [[-.95, 0], [.95, 0], [0, -.7], [0, .7]]) B.decor(cx + dx, y + .25, cz + dz, .45, .5, .45, C.wood);
    B.decor(cx, y + 2.6, cz, .5, .2, .5, 0xfff1c0, false, 'cyl');          // ceiling light
  } else if (role === 'bath') {
    B.decor(cx, y + .07, cz, W - .1, .02, D - .1, 0xdfeef2, false);
    put(side, 0, 1.7, .8, .6, C.paper, 0, 'tile');                         // tub
    { const [x, z] = at(side, 0, 1.7, .8); B.decor(x, y + .55, z, side === 'L' || side === 'R' ? .6 : 1.5, .06, side === 'L' || side === 'R' ? 1.5 : .6, 0x9fd6ec, false); }
    put(side, 1, .5, .6, .45, C.paper); put(side, .6, .6, .45, .85, C.paper, 0, 'tile');  // toilet, sink
    { const [x, z] = at(side, .6, .6, .05); B.decor(x, y + 1.5, z, side === 'L' || side === 'R' ? .04 : .6, .7, side === 'L' || side === 'R' ? .6 : .04, 0xcfe8f2, false); } // mirror
  } else if (role === 'bed' || role === 'kids') {
    const bc = B.pick([0xcfe0ee, 0xf4d6c6, 0xd8e6c4, 0xe8d5ea]);
    const [bx, bz, fw, fd] = put(side, .5, 1.6, 2.1, .55, C.wood);         // bed: its head against the wall
    B.decor(bx, y + .6, bz, fw - .1, .12, fd - .1, bc);
    const hd = { L: [-(fw / 2 - .1), 0], R: [fw / 2 - .1, 0], F: [0, fd / 2 - .1], K: [0, -(fd / 2 - .1)] }[side];
    B.decor(bx + hd[0] * .8, y + .72, bz + hd[1] * .8, side === 'L' || side === 'R' ? .35 : 1.2, .15, side === 'L' || side === 'R' ? 1.2 : .35, C.paper);
    if (role === 'kids') { B.box(bx, bz, fw, fd, y + 1.75, C.wood, y + 1.55); for (const a of [-1, 1]) for (const b of [-1, 1]) B.decor(bx + a * (fw / 2 - .05), y + .9, bz + b * (fd / 2 - .05), .08, 1.5, .08, C.wood); B.decor(bx, y + 1.85, bz, fw - .1, .12, fd - .1, B.pick([C.coral, C.mustard])); // bunk
      for (let k = 0; k < 6; k++) B.decor(cx + (r() - .5) * W * .5, y + .12, cz + (r() - .5) * D * .5, .25, .25, .25, B.pick([C.coral, C.mustard, C.sky, C.sage]), false); }
    put(side, side === 'L' || side === 'F' ? 1 : 0, .5, .45, .55, C.wood);   // nightstand
    if (ext.length > 1) { const s2 = ext.find(e => e !== side); put(s2, .5, 1.6, .6, 2, C.wood, 0, 'planks'); }  // wardrobe
    rug(bc);
  } else if (role === 'study') {
    const [dx, dz] = put(side, .5, 1.5, .7, .76, C.wood, 0, 'planks');      // desk
    B.decor(dx, y + 1.02, dz, .6, .45, .6, C.ink, false);
    if (ext.length > 1) { const s2 = ext.find(e => e !== side); put(s2, .5, 1.8, .4, 2, C.wood, 0, 'planks'); } // bookshelf
    for (let k = 0; k < 5; k++) B.decor(cx + (r() - .5) * W * .4, y + .03, cz + (r() - .5) * D * .4, .35, .04, .28, C.paper, false); // papers on the floor
  } else if (role === 'laundry') {
    put(side, .2, .75, .7, .9, C.paper, 0, 'metal'); put(side, .55, .75, .7, .9, C.paper, 0, 'metal');
    B.decor(cx, y + .07, cz, W - .1, .02, D - .1, 0xe6e9ec, false);
  }
}

// A proper family house on a lot (local coords: lot is lw x ld, street at +z). A hallway runs from the front door to
// the back; two rooms on each side (living room, kitchen, study, bathroom...). Bigger lots get an upstairs with
// bedrooms over a staircase in the hall, some a balcony over the porch, some a garage with a car. Fenced front yard,
// back yard with a shed, a pool, a swing set or a vegetable patch. Every room has corners where a chest can hide.
function bigHouse(B0, cx, cz, lw, ld, q, T) {
  const r = B0.r, B = turned(B0, cx, cz, q);
  if (lw < 12 || ld < 12) return FEATS.cottage(B0, cx, cz, Math.min(lw, ld), r, null, {}, T);
  const garage = lw >= 15.5 && r() < .55, gw = 4;
  const w = Math.min(lw - 1.6 - (garage ? gw : 0), 9.6 + r() * 3.4), d = Math.min(ld - 4.5, 8.6 + r() * 3.2);
  const two = d >= 9.6 && r() < .75, t = .3, H1 = 3.2, H = two ? 6.4 : H1;
  const hx = garage ? -gw / 2 : 0, hz = ld / 2 - 3.2 - d / 2, x0 = hx - w / 2, x1 = hx + w / 2, z0 = hz - d / 2, z1 = hz + d / 2;
  const c = B.pick([0xfffaf0, 0xf4d6c6, 0xd8e6c4, 0xf2e2b6, 0xcfe0ee, 0xe8d5ea, 0xf6e6d0]), trim = B.pick([C.coral, C.navy, C.sage, C.wood, C.mustard]), inner = 0xf6f1e8;
  const cw = 2.6, xc = x0 + 3.4 + r() * Math.max(0, w - 6.8 - cw) + cw / 2, xL = xc - cw / 2, xR = xc + cw / 2;
  const zm = z0 + d * (.42 + r() * .16);                                 // where front rooms meet back rooms
  const stF = z1 - t - 2, run = Math.ceil(H1 / .33) * .55, stB = stF - run; // stairs: from stF climbing toward the back
  const rows = two ? [[1, 2.1], [4.2, 5.3]] : [[1, 2.1]], rows1 = [[1, 2.1]];
  const wins = (a, b, skip = []) => { const o = [], k = Math.max(1, Math.floor((b - a) / 3)); for (let i = 0; i < k; i++) { const at = a + (i + .5) * (b - a) / k; if (skip.every(s => Math.abs(at - s) > 1.6)) o.push({ at, w: 1.2, rows }); } return o; };
  const balcony = two && r() < .5;
  // outside walls
  wall(B, 'x', z1 - t / 2, x0, x1, H, t, c, [{ at: xc, w: 1.5, door: true }, ...wins(x0, xL), ...wins(xR, x1)]);
  if (balcony) wall(B, 'x', z1 - t / 2, xL + .3, xR - .3, H, t, c, [{ at: xc, w: 1.2, door: true, open: true }], null, H1); // balcony door upstairs
  const backDoor = stB - (z0 + t) > 2 || !two;
  wall(B, 'x', z0 + t / 2, x0, x1, H, t, c, [...(backDoor ? [{ at: xc, w: 1.5, door: true }] : []), ...wins(x0, xL), ...wins(xR, x1)]);
  const gz0 = z1 - 6.6;
  wall(B, 'z', x0 + t / 2, z0 + t, z1 - t, H, t, c, [...wins(z0 + t, zm), ...wins(zm, z1 - t)]);
  wall(B, 'z', x1 - t / 2, z0 + t, z1 - t, H, t, c, garage ? [{ at: Math.max(gz0 + 1.2, zm + 1.1), w: 1.5, door: true }] : [...wins(z0 + t, zm), ...wins(zm, z1 - t)]);
  // inside: hallway walls with doors into each room, and walls between front and back rooms
  const floorWalls = (base, top) => {
    wall(B, 'z', xL, z0 + t, z1 - t, top, .18, inner, [{ at: (zm + z1) / 2, w: 1.5, door: true, open: !!base }, { at: (z0 + zm) / 2, w: 1.5, door: true, open: !!base }], null, base);
    const rDoors = [{ at: z1 - t - 1.1, w: 1.5, door: true, open: !!base }]; if (stB - (z0 + t) > 2) rDoors.push({ at: (z0 + t + stB) / 2, w: 1.5, door: true, open: !!base });
    wall(B, 'z', xR, z0 + t, z1 - t, top, .18, inner, base ? rDoors : rDoors, null, base);
    wall(B, 'x', zm, x0 + t, xL - .09, top, .18, inner, [{ at: x0 + t + 1.2, w: 1.5, door: true, open: !!base }], null, base);
    wall(B, 'x', zm, xR + .09, x1 - t, top, .18, inner, [{ at: x1 - t - 1.2, w: 1.5, door: true, open: !!base }], null, base);
  };
  floorWalls(0, H1);
  const room = (a, b, za, zb, y, ext) => ({ x0: a + .1, x1: b - .1, z0: za + .1, z1: zb - .1, y, ext });
  const LF = room(x0 + t, xL - .09, zm + .09, z1 - t, 0, ['L', 'F']), LB = room(x0 + t, xL - .09, z0 + t, zm - .09, 0, ['L', 'K']);
  const RF = room(xR + .09, x1 - t, zm + .09, z1 - t, 0, garage ? ['F'] : ['R', 'F']), RB = room(xR + .09, x1 - t, z0 + t, zm - .09, 0, garage ? ['K'] : ['R', 'K']);
  const downRoles = B.pick([['living', 'kitchen', 'study', 'bath'], ['living', 'kitchen', 'bath', 'laundry'], ['kitchen', 'living', 'living', 'bath']]);
  if (!two) downRoles[2] = 'bed';
  [LF, LB, RF, RB].forEach((rm, i) => furnish(B, rm, downRoles[i], r, trim));
  B.decor(hx, .03, hz, w - .1, .05, d - .1, B.pick([0xc9a27a, 0xb5845a, 0xd8b892]), false);                     // wooden floor (looks only, so bots can still walk in)
  B.decor(hx, H - .03, hz, w - 2 * t, .04, d - 2 * t, 0xfbf7f0, false);                                     // ceiling under the roof
  if (two) B.decor(hx, H1 - .27, hz, w - 2 * t, .03, d - 2 * t, 0xfbf7f0, false);
  B.decor(xc, .075, (z0 + z1) / 2, cw - .3, .02, d - 1, B.pick([0xb5734a, 0x9a6b45, 0xc9a27a]), false);   // hall runner
  const spots = [LF, LB, RF, RB].map(m => [m.x0 + .5, m.y, m.z0 + .5, 'house']).concat([LF, RB].map(m => [m.x1 - .5, m.y, m.z1 - .5, 'house']));
  if (two) {
    // staircase in the hall, against the right hall wall; upper floor with a hole over it and a rail round the hole
    const sx = xR - .65; B.stairs(sx, stF, 'n', 1.1, H1, C.wood, .55, .33, 0, 'planks');
    const hole = { x0: xR - 1.25, x1: xR, z0: stB, z1: stF };
    slabHole(B, x0 + t, x1 - t, z0 + t, z1 - t, hole, H1, .25, C.wood, 'planks');
    B.box(hole.x0 - .05, (hole.z0 + hole.z1) / 2 + .6, .08, hole.z1 - hole.z0 - 1.2, H1 + 1, C.wood, H1);
    B.box((hole.x0 + hole.x1) / 2, hole.z1 + .04, hole.x1 - hole.x0, .08, H1 + 1, C.wood, H1);
    floorWalls(H1, H);
    const u = m => ({ ...m, y: H1 });
    const upRoles = B.pick([['bed', 'bed', 'kids', 'bath'], ['bed', 'bath', 'bed', 'study'], ['kids', 'bed', 'bath', 'bed']]);
    [LF, LB, RF, RB].forEach((rm, i) => furnish(B, u(rm), upRoles[i], r, trim));
    spots.push(...[LF, LB, RF, RB].map(m => [m.x0 + .5, H1, m.z0 + .5, 'upstairs']), [LB.x1 - .5, H1, LB.z0 + .5, 'upstairs']);
    if (balcony) {
      B.slab(xc, z1 + .9, cw + 1.6, 1.8, H1, .2, C.wood, 'planks');
      B.box(xc, z1 + 1.75, cw + 1.6, .08, H1 + 1, trim, H1); B.box(xL - .75, z1 + .9, .08, 1.8, H1 + 1, trim, H1); B.box(xR + .75, z1 + .9, .08, 1.8, H1 + 1, trim, H1);
      for (const px of [xL - .7, xR + .7]) B.box(px, z1 + 1.7, .18, .18, H1 - .2, C.paper);  // porch posts under it
    }
  } else B.decor(xc, 2.9, z1 + .55, cw + .6, .12, 1.1, trim);           // porch roof
  B.spot(...spots);
  B.box(xc, z1 + .5, cw, .8, .15, C.stone);                              // front step
  // roof: stepped tiles rising to a ridge along the house, overhanging the walls; a chimney
  const rc = B.pick([C.coral, C.brick, 0x8a7f72, C.navy, 0x9a6b45, 0x6f7d8c]), steps = 6, sh = .38, over = .45;
  for (let k = 0; k < steps; k++) { const dd = (d + 2 * over) * (1 - k / steps); B.box(hx, hz, w + 2 * over, dd, H + (k + 1) * sh, rc, H + k * sh, 'shingle'); }
  B.box(x0 + 1.2, hz - d / 5, .8, .8, H + steps * sh + .9, C.brick, H + .4, 'brick');
  B.drain(x0 - .1, z1 + .1, H); B.drain(x1 + .1, z0 - .1, H);
  // the garage: a car inside, a wide opening onto the driveway, a flat roof
  if (garage) {
    const g0 = x1, g1 = x1 + gw, gzb = gz0;
    wall(B, 'z', g1 - t / 2, gzb, z1, 3, t, c, []); wall(B, 'x', gzb + t / 2, g0, g1, 3, t, c, [{ at: (g0 + g1) / 2, w: 1, rows: [[1.3, 2]] }]);
    B.box(g0 + .2, z1 - t / 2, .4, t, 3, c); B.box((g0 + g1) / 2, z1 - t / 2, gw, t, 3, c, 2.5);   // the opening (no door)
    B.slab((g0 + g1) / 2, (gzb + z1) / 2, gw + .3, z1 - gzb + .3, 3.1, .25, 0x8d99a6);
    const cc = B.pick([C.coral, C.sky, C.mustard, C.sage, C.navy]); B.box((g0 + g1) / 2, (gzb + z1) / 2 + .2, 1.9, 4.2, 1.05, cc); B.box((g0 + g1) / 2, (gzb + z1) / 2 + .1, 1.7, 2.3, 1.7, C.ink, 1.05);
    B.box(g1 - t - .3, gzb + 1.8, .5, 2.4, 1.8, C.wood, 0, 'planks');   // shelves
    B.decor((g0 + g1) / 2, .015, (z1 + ld / 2) / 2, 3, .02, ld / 2 - z1, 0xcfc9bf, false); // driveway
    B.spot([g0 + .6, 0, gzb + .6, 'garage']);
  }
  // front yard: path, fence with a gate (and a gap for the driveway), mailbox, a tree, flower beds
  const fz = ld / 2 - .4;
  B.decor(xc, .02, (z1 + fz) / 2, 1.2, .02, fz - z1, 0xd8cbb3, false);
  if (r() < .8) {
    const gaps = [[xc - .9, xc + .9]]; if (garage) gaps.push([x1 + .3, x1 + gw - .3]);
    let a = -lw / 2 + .2; for (const [g0, g1] of gaps.sort((p, q2) => p[0] - q2[0])) { if (g0 - a > .3) B.box((a + g0) / 2, fz, g0 - a, .12, .95, 0xfffaf0); a = g1; }
    if (lw / 2 - .2 - a > .3) B.box((a + lw / 2 - .2) / 2, fz, lw / 2 - .2 - a, .12, .95, 0xfffaf0);
    B.box(xc + 1.4, fz + .35, .14, .14, 1.1, C.ink); B.decor(xc + 1.4, 1.2, fz + .35, .35, .25, .5, trim, false);
  }
  for (const s of [-1, 1]) B.decor(xc + s * 2.2, .2, z1 + 1.1, 2, .4, .7, B.pick([0xff9ecf, C.mustard, C.coral, 0xc9a0dc]), false, 'ball');
  if (r() < .7) { const tx = garage ? x0 - 1 : B.pick([x0 - 1, x1 + 1]); if (Math.abs(tx) < lw / 2 - .8) { B.box(tx, ld / 2 - 1.6, .45, .45, 3.2, C.wood, 0, 'bark'); B.decor(tx, 4, ld / 2 - 1.6, 3, 2.4, 3, B.pick([C.leaf, C.sage, 0x5f8a6b]), true, 'ball'); } }
  // back yard
  const bz = (z0 - ld / 2) / 2, by = z0 - .5 + ld / 2;  // back yard centre and depth
  if (by > 2.5) {
    const kind = B.pick(['pool', 'shed', 'swing', 'veg', 'bbq']);
    if (kind === 'pool' && by > 4 && w > 7) { B.decor(hx, .03, bz, w * .6, .06, by - 2, 0x6fc6dc, false); for (const s of [-1, 1]) B.box(hx + s * (w * .3 + .2), bz, .4, by - 1.6, .25, C.paper, 0, 'tile'); B.box(hx, bz - (by - 2) / 2 - .2, w * .6 + .8, .4, .25, C.paper, 0, 'tile'); }
    else if (kind === 'shed') { const sx = hx + B.pick([-1, 1]) * (w / 2 - 1.5); wall(B, 'x', bz - 1.1, sx - 1.4, sx + 1.4, 2.4, .15, C.wood, []); wall(B, 'z', sx - 1.4, bz - 1.1, bz + 1.1, 2.4, .15, C.wood, []); wall(B, 'z', sx + 1.4, bz - 1.1, bz + 1.1, 2.4, .15, C.wood, []); wall(B, 'x', bz + 1.1, sx - 1.4, sx + 1.4, 2.4, .15, C.wood, [{ at: sx, w: 1, door: true, top: 2 }]); B.slab(sx, bz, 3.2, 2.6, 2.6, .2, C.navy, 'shingle'); B.spot([sx + .9, 0, bz - .6, 'shed']); }
    else if (kind === 'swing') { for (const s of [-1, 1]) B.box(hx + s * 1.6, bz, .15, .15, 2.4, C.coral); B.box(hx, bz, 3.4, .15, 2.55, C.coral, 2.4); for (const s of [-.6, .6]) B.decor(hx + s, .6, bz, .5, .06, .3, C.wood, false); }
    else if (kind === 'veg') { for (let k = 0; k < 3; k++) { B.box(hx - 2 + k * 2, bz, 1.4, Math.min(3, by - 1), .35, C.wood, 0, 'planks'); for (let m = 0; m < 3; m++) B.decor(hx - 2 + k * 2, .5, bz - 1 + m, .4, .3, .4, B.pick([C.leaf, C.sage, C.coral]), false, 'ball'); } }
    else { B.box(hx + 1, bz, .9, .6, 1, C.ink); B.brk(hx - 1.2, bz, 1.6, .9, .75, C.wood, 'wood'); }
    B.box(0, -ld / 2 + .25, lw - .4, .12, 1.4, C.wood, 0, 'planks');       // back fence
  }
}

// ---------- towns: streets, pavements, street lights, blocks of lots ----------
function townLayout(B, T, S, info, nearSpawn, col) {
  const r = B.r, P = S < 50 ? 30 : 40, road = 7, half = road / 2, R = Math.min(S - 2, 76);
  info.avoid.push({ x0: -R, x1: R, z0: -R, z1: R });
  const lines = []; for (let k = -Math.floor(R / P); k <= Math.floor(R / P); k++) if (Math.abs(k * P) < R - 6) lines.push(k * P);
  // asphalt, dashed centre lines, pavements, crossings
  for (const at of lines) for (const ax of ['x', 'z']) {
    const len = 2 * R;
    B.decor(ax === 'x' ? 0 : at, .02, ax === 'x' ? at : 0, ax === 'x' ? len : road, .02, ax === 'x' ? road : len, 0x6b6e78, false);
    for (const s of [-1, 1]) B.decor(ax === 'x' ? 0 : at + s * (half + .7), .05, ax === 'x' ? at + s * (half + .7) : 0, ax === 'x' ? len : 1.4, .08, ax === 'x' ? 1.4 : len, 0xd8d2c6, false);
    for (let q = -R + 2; q < R; q += 5) if (lines.every(l => Math.abs(q - l) > half + 1)) B.decor(ax === 'x' ? q : at, .035, ax === 'x' ? at : q, ax === 'x' ? 2.2 : .18, .02, ax === 'x' ? .18 : 2.2, 0xf6efe2, false);
  }
  for (const a of lines) for (const b of lines) for (let k = -2; k <= 2; k++) {  // zebra crossings
    B.decor(a + k * 1.2, .04, b + half + 1, .6, .02, 1.6, 0xf6efe2, false); B.decor(a + half + 1, .04, b + k * 1.2, 1.6, .02, .6, 0xf6efe2, false);
  }
  // street lights and trees along the pavements, the odd parked car
  for (const at of lines) for (let q = -R + 6; q < R - 4; q += 13) {
    if (lines.some(l => Math.abs(q - l) < half + 3)) continue;
    const s = (Math.round(q / 13) % 2) ? 1 : -1, o = at + s * (half + 1.1);
    for (const ax of ['x', 'z']) {
      const [x, z] = ax === 'x' ? [q, o] : [o, q]; if (nearSpawn(x, z, 5)) continue;
      if (r() < .55) { B.box(x, z, .18, .18, 4.6, C.ink); B.decor(x - (ax === 'z' ? s * .6 : 0), 4.6, z - (ax === 'x' ? s * .6 : 0), ax === 'z' ? 1.3 : .35, .18, ax === 'x' ? 1.3 : .35, C.ink, false); B.decor(x - (ax === 'z' ? s * 1.1 : 0), 4.45, z - (ax === 'x' ? s * 1.1 : 0), .45, .15, .45, 0xfff1c0, false); }
      else if (r() < .5) { B.box(x, z, .4, .4, 3, C.wood, 0, 'bark'); B.decor(x, 3.9, z, 2.6, 2.2, 2.6, B.pick([C.leaf, C.sage, 0x5f8a6b]), true, 'ball'); }
      if (r() < .22) { const cz = at - s * (half - 1.3), [x2, z2] = ax === 'x' ? [q + 6, cz] : [cz, q + 6], [w, d] = ax === 'x' ? [4.2, 1.9] : [1.9, 4.2];
        if (!nearSpawn(x2, z2, 7) && B.free(x2, z2, w, d, .3)) { B.box(x2, z2, w, d, 1.05, col()); B.box(x2, z2, ax === 'x' ? 2.3 : 1.7, ax === 'x' ? 1.7 : 2.3, 1.7, C.ink, 1.05); } }
    }
  }
  // blocks between the streets, split into lots that face the nearest street
  const edges = [-R, ...lines, R], lots = Object.entries(T.lots), tot = lots.reduce((a, [, w]) => a + w, 0);
  const pickLot = () => { let x = r() * tot; for (const [k, w] of lots) { x -= w; if (x <= 0) return k; } return 'house'; };
  for (let a = 0; a + 1 < edges.length; a++) for (let b = 0; b + 1 < edges.length; b++) {
    const bx0 = edges[a] + (a > 0 ? half + 1.5 : 0), bx1 = edges[a + 1] - (a + 1 < edges.length - 1 ? half + 1.5 : 0);
    const bz0 = edges[b] + (b > 0 ? half + 1.5 : 0), bz1 = edges[b + 1] - (b + 1 < edges.length - 1 ? half + 1.5 : 0);
    const bw = bx1 - bx0, bd = bz1 - bz0; if (bw < 11 || bd < 11) continue;
    const cols = Math.max(1, Math.floor(bw / 16)), rws = bd >= 26 ? 2 : 1, lw = bw / cols, ld = bd / rws;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rws; j++) {
      const lx = bx0 + (i + .5) * lw, lz = bz0 + (j + .5) * ld;
      if (nearSpawn(lx, lz, Math.max(lw, ld) / 2 + 4)) continue;
      // face the street: the near side in a two-row block, otherwise whichever side has a street
      const q = rws === 2 ? (j === 0 ? 2 : 0) : (b + 1 < edges.length - 1 ? 0 : 2);
      const kind = pickLot();
      if (kind === 'house') bigHouse(B, lx, lz, lw - .6, ld - .6, q, T);
      else if (kind === 'building') FEATS.building(B, lx, lz, Math.min(lw, ld) - 3, r, col, info);
      else if (kind === 'shops') shops(B, lx, lz, lw - 1, ld - 1, q, col);
      else if (kind === 'hill') FEATS.hill(B, lx, lz, Math.min(lw, ld) - 2, r, col, info, T);
      else if (kind === 'garden') { FEATS.pond(B, lx, lz, Math.min(lw, ld) - 3, r, col, info, T); }
      else if (kind === 'park') { FEATS.trees(B, lx, lz, Math.min(lw, ld) - 4, r); if (r() < .6) FEATS.plaza(B, lx, lz, 0, r, col); }
      else { FEATS.crates(B, lx, lz, Math.min(lw, ld) - 4, r, col); }            // an empty lot with junk
    }
  }
}
// a row of corner shops: big shop windows, awnings, counters and shelves inside, flat roofs you can get onto
function shops(B0, cx, cz, lw, ld, q, col) {
  const B = turned(B0, cx, cz, q), r = B.r, n = Math.max(1, Math.floor(lw / 6.5)), sw = lw / n, d = Math.min(ld - 2, 8), h = 3.6, t = .3, z1 = ld / 2 - 1, z0 = z1 - d;
  const spots = [];
  for (let k = 0; k < n; k++) {
    const x0 = -lw / 2 + k * sw, x1 = x0 + sw, xm = (x0 + x1) / 2, c = col(), aw = B.pick([C.coral, C.mustard, C.sky, C.sage]);
    wall(B, 'x', z1 - t / 2, x0, x1, h, t, c, [{ at: xm - sw * .18, w: 1.3, door: true }, { at: xm + sw * .18, w: sw * .3, rows: [[.6, 2.5]] }]);
    wall(B, 'x', z0 + t / 2, x0, x1, h, t, c, [{ at: xm, w: 1, door: true }]);
    if (k === 0) wall(B, 'z', x0 + t / 2, z0 + t, z1 - t, h, t, c, []);
    wall(B, 'z', x1 - t / 2, z0 + t, z1 - t, h, t, c, []);
    B.slab(xm, (z0 + z1) / 2, sw, d, h + .3, .3, 0x8d99a6);
    B.decor(xm, 2.9, z1 + .7, sw - .4, .15, 1.4, aw);
    B.decor(xm, 3.3, z1 + .02, sw * .6, .5, .06, C.paper, false);       // shop sign
    B.box(xm - sw * .15, (z0 + z1) / 2, 2, .7, 1.05, C.wood, 0, 'planks'); // counter
    B.box(x0 + .5, (z0 + z1) / 2, .6, d * .6, 2, C.wood, 0, 'planks');    // shelves
    for (let m = 0; m < 6; m++) B.decor(x0 + .5, .5 + (m % 3) * .55, (z0 + z1) / 2 + (m - 2.5) * .5, .4, .3, .3, B.pick([C.coral, C.mustard, C.sky, C.sage, C.paper]), false);
    spots.push([x1 - .8, 0, z0 + .8, 'shop']);
  }
  B.spot(...spots);
  B.stairs(-lw / 2 + 1, z0 - Math.ceil(h / .33) * .55, 's', 1.2, h, C.steel);   // back stairs onto the roofs
}

// ---------- rivers, hills, ponds ----------
// a shallow stream across the map that winds a little: wade through it or cross on the wooden bridges
function river(B, S, info, T) {
  const r = B.r, ax = r() < .5 ? 'x' : 'z', base = -S * .25 + (r() - .5) * S * .4, wd = 6 + r() * 4, seg = 10;
  let off = 0, lo = Infinity, hi = -Infinity;
  for (let q = -S; q < S; q += seg) {
    off = Math.max(-8, Math.min(8, off + (r() - .5) * 4)); const at = base + off, m = q + seg / 2;
    lo = Math.min(lo, at - wd / 2); hi = Math.max(hi, at + wd / 2);
    ax === 'x' ? B.decor(m, .03, at, seg + 1, .04, wd, 0x7cc4d6, false) : B.decor(at, .03, m, wd, .04, seg + 1, 0x7cc4d6, false);
    ax === 'x' ? B.decor(m, .02, at, seg + 1, .03, wd + 2.4, 0xbfae8a, false) : B.decor(at, .02, m, wd + 2.4, .03, seg + 1, 0xbfae8a, false);  // muddy banks
    for (let k = 0; k < 2; k++) if (r() < .6) { const s = r() < .5 ? -1 : 1, o = at + s * (wd / 2 + .4 + r()), p = m + (r() - .5) * seg, R2 = .6 + r() * .9;
      ax === 'x' ? B.boulder(p, R2 * .3, o, R2 * 2, R2, R2 * 1.6, 0x9c8f7e) : B.boulder(o, R2 * .3, p, R2 * 1.6, R2, R2 * 2, 0x9c8f7e); }
    if (r() < .5) { const o = at + (r() < .5 ? -1 : 1) * (wd / 2 + .2), p = m + (r() - .5) * seg; for (let k = 0; k < 4; k++) ax === 'x' ? B.decor(p + k * .3, .5, o, .06, 1, .06, 0x6f9f6a, false) : B.decor(o, .5, p + k * .3, .06, 1, .06, 0x6f9f6a, false); } // reeds
    if (Math.abs(q) % 40 < seg && Math.abs(q) > 4) {  // a bridge every 40m
      const bl = wd + 3; ax === 'x' ? B.box(m, at, 3, bl, .3, C.wood, 0, 'planks') : B.box(at, m, bl, 3, .3, C.wood, 0, 'planks');
      for (const s of [-1, 1]) ax === 'x' ? B.box(m + s * 1.4, at, .12, bl, 1.2, C.wood, .3) : B.box(at, m + s * 1.4, bl, .12, 1.2, C.wood, .3);
    }
  }
  info.avoid.push(ax === 'x' ? { x0: -S, x1: S, z0: lo - 1, z1: hi + 1 } : { x0: lo - 1, x1: hi + 1, z0: -S, z1: S });
}
// a round grassy hill: stacked terraces, each one low enough to walk up (bots walk round it)
function hill(B, cx, cz, R, h, color, tex = 'turf') {
  const n = Math.max(2, Math.round(h / .33)), r = B.r, ox = (r() - .5) * .8, oz = (r() - .5) * .8;
  for (let k = 0; k < n; k++) {
    const rad = R * (1 - k / n * .8), x = cx + ox * k / n, z = cz + oz * k / n, top = (k + 1) * .33;
    B.box(x, z, rad * 2, rad * 1.2, top, color, k * .33, tex); B.box(x, z, rad * 1.2, rad * 2, top, color, k * .33, tex);
    B.box(x, z, rad * 1.7, rad * 1.7, top, color, k * .33, tex);
  }
  return n * .33;
}

// ---------- the jungle ----------
// giant trees with buttress roots and hanging vines, ferns and bushes everywhere: hard to see far, easy to get jumped
function jungleTree(B, x, z, r, big) {
  const s = big ? 1.3 + r() * .8 : .6 + r() * .4, h = big ? 9 + r() * 5 : 5 + r() * 3, bark = B.pick([0x8a6a4f, 0x9a7b5c, 0x7d6450]);
  B.box(x, z, s, s, h, bark, 0, 'bark');
  if (big) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {  // buttress roots
    const L = 1.4 + r() * 1.2; B.box(x + dx * (s / 2 + L / 2), z + dz * (s / 2 + L / 2), dx ? L : .35, dz ? L : .35, .5 + r() * .9, bark, 0, 'bark');
  }
  const g = [0x4f7f5a, 0x5f8a6b, 0x6f9f6a, 0x4a7350];
  B.decor(x, h + .6, z, s * 6 + 3, 3.2, s * 6 + 3, B.pick(g), true, 'ball');
  B.decor(x + (r() - .5) * 3, h - .6, z + (r() - .5) * 3, s * 4 + 2, 2.4, s * 4 + 2, B.pick(g), true, 'ball');
  for (let k = 0; k < (big ? 5 : 2); k++) { const vx = x + (r() - .5) * s * 5, vz = z + (r() - .5) * s * 5, L = 2 + r() * (h - 3); B.decor(vx, h - L / 2, vz, .07, L, .07, 0x3f6b48, false); } // vines
}
function jungleFill(B, S, T, inAvoid, nearSpawn) {
  const r = B.r, k = T.flora, area = S * S;
  const nT = Math.min(280, Math.round(area / 45 * k)), nB = Math.min(520, Math.round(area / 16 * k));
  for (let i = 0, t = 0; i < nT && t < nT * 6; t++) {
    const x = (r() * 2 - 1) * (S - 3), z = (r() * 2 - 1) * (S - 3);
    if (nearSpawn(x, z, 7) || inAvoid(x, z) || !B.free(x, z, 2, 2, 1.6)) continue;
    jungleTree(B, x, z, r, r() < .25); i++;
  }
  for (let i = 0; i < nB; i++) {  // ferns and bushes: you can walk (and shoot) through them, but you can't see through
    const x = (r() * 2 - 1) * (S - 2), z = (r() * 2 - 1) * (S - 2); if (nearSpawn(x, z, 4) || !B.free(x, z, .5, .5, .2)) continue;
    const s = .9 + r() * 1.6; B.decor(x, s * .35, z, s * 1.6, s, s * 1.6, B.pick([0x5f8a6b, 0x6f9f6a, 0x7fae6e, 0x4f7f5a]), false, 'ball');
    if (r() < .15) B.decor(x, s * .8, z, .3, .3, .3, B.pick([0xff9ecf, C.coral, C.mustard]), false, 'ball'); // a flower
  }
  for (let i = 0; i < S / 8; i++) {  // fallen logs: low cover
    const x = (r() * 2 - 1) * (S - 6), z = (r() * 2 - 1) * (S - 6), ax = r() < .5, L = 4 + r() * 5;
    if (nearSpawn(x, z, 6) || inAvoid(x, z) || !B.free(x, z, ax ? L : 1.2, ax ? 1.2 : L, .8)) continue;
    B.box(x, z, ax ? L : 1, ax ? 1 : L, .95, 0x8a6a4f, 0, 'bark'); B.decor(x, 1, z, ax ? L * .6 : .7, .3, ax ? .7 : L * .6, 0x6f9f6a, false, 'ball');
  }
}

// ---------- rock: mine tunnels, metro tunnels, caves and canyons ----------
// One big rock mass over most of the map, carved out on a grid. Mines and the metro are a maze of corridors (with a few
// loops so you're never trapped) opening into big chambers; caves and canyons grow naturally (cellular automaton),
// then every pocket that can't be reached is filled in. Corridors are roofed; canyons are open to the sky.
// The metro is sealed: it fills the whole map, every corridor and station has a roof, and there's no way outside.
function rockLayout(B, T, S, info, spawn) {
  const r = B.r, mode = T.rock, caves = mode === 'caves', canyon = mode === 'canyon', maze = mode === 'mine' || mode === 'metro', metro = mode === 'metro';
  const cs = caves ? 3 : 4, R = metro ? S - 1 : Math.min(S - 2, caves ? 60 : 72), n = Math.floor(2 * R / cs), x0 = -n * cs / 2, z0 = x0;
  info.avoid.push({ x0, x1: -x0, z0, z1: -x0 });
  const G = v => Array.from({ length: n }, () => Array(n).fill(v)), solid = G(1), ceil = G(maze ? 3.6 : caves ? 3.4 : 0);
  const top = canyon ? 9 : maze ? 6.2 : 6, ok = (i, j) => i >= 0 && j >= 0 && i < n && j < n;
  const cellOf = (x, z) => [Math.floor((x - x0) / cs), Math.floor((z - z0) / cs)], mid = (i, j) => [x0 + (i + .5) * cs, z0 + (j + .5) * cs];
  const [si, sj] = cellOf(spawn[0], spawn[1]), spawnIn = ok(si, sj) && si > 0 && sj > 0 && si < n - 1 && sj < n - 1;
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  if (maze) {
    // random depth-first maze over the odd cells, then knock out extra walls for loops
    const seen = G(0), stack = [[1, 1]]; seen[1][1] = 1; solid[1][1] = 0;
    while (stack.length) {
      const [i, j] = stack[stack.length - 1], nb = N4.map(([a, b]) => [i + a * 2, j + b * 2]).filter(([a, b]) => a > 0 && b > 0 && a < n - 1 && b < n - 1 && !seen[a][b]);
      if (!nb.length) { stack.pop(); continue; }
      const [a, b] = nb[Math.floor(r() * nb.length)]; seen[a][b] = 1; solid[a][b] = 0; solid[(a + i) / 2][(b + j) / 2] = 0; stack.push([a, b]);
    }
    for (let i = 1; i < n - 1; i++) for (let j = 1; j < n - 1; j++) if (solid[i][j] && (i % 2) !== (j % 2) && r() < .14) solid[i][j] = 0;
    // big chambers, some open to the sky
    const nc = 3 + Math.floor(n / 10);
    for (let k = 0; k < nc; k++) {
      const w = 3 + Math.floor(r() * 3), d = 3 + Math.floor(r() * 3), i0 = 1 + Math.floor(r() * (n - w - 2)), j0 = 1 + Math.floor(r() * (n - d - 2)), sky = !metro && r() < .3;
      for (let i = i0; i < i0 + w; i++) for (let j = j0; j < j0 + d; j++) { solid[i][j] = 0; ceil[i][j] = sky ? 0 : 5.2; }
      info.chambers = (info.chambers || []).concat([{ i0, j0, w, d, sky }]);
    }
    // ways in from outside on every side (not in the metro: it's all underground)
    if (!metro) for (const [i, j] of [[0, 1], [n - 1, 1], [1, 0], [1, n - 1]]) for (let k = 0; k < 2; k++) {
      const p = 1 + 2 * Math.floor(r() * ((n - 2) / 2)); i === 0 || i === n - 1 ? (solid[i][p] = 0, ceil[i][p] = 0) : (solid[p][j] = 0, ceil[p][j] = 0);
    }
  } else {
    // natural caves / canyons: random fill smoothed into blobs
    const fill = canyon ? .43 : .46;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) solid[i][j] = i === 0 || j === 0 || i === n - 1 || j === n - 1 || r() < fill ? 1 : 0;
    for (let it = 0; it < 5; it++) {
      const nx = G(1);
      for (let i = 1; i < n - 1; i++) for (let j = 1; j < n - 1; j++) { let c = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) c += solid[i + a][j + b]; nx[i][j] = c >= 5 ? 1 : 0; }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) solid[i][j] = nx[i][j];
    }
    // ways in from each side: dig straight in until we hit open ground
    for (const [di, dj, i, j] of [[1, 0, 0, Math.floor(n * (.3 + r() * .4))], [-1, 0, n - 1, Math.floor(n * (.3 + r() * .4))], [0, 1, Math.floor(n * (.3 + r() * .4)), 0], [0, -1, Math.floor(n * (.3 + r() * .4)), n - 1]]) {
      let a = i, b = j; do { solid[a][b] = 0; ceil[a][b] = 0; a += di; b += dj; } while (ok(a, b) && solid[a][b]);
    }
  }
  // a clearing round the spawn point if it's inside the rock
  if (spawnIn) for (let i = si - 1; i <= si + 1; i++) for (let j = sj - 2; j <= sj + 1; j++) if (ok(i, j)) { solid[i][j] = 0; ceil[i][j] = metro ? 3.6 : 0; }
  if (spawnIn) for (let j = sj; j >= 1 && solid[si][j - 1]; j--) solid[si][j - 1] = 0;  // and a passage from it into the rock
  if (metro) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i === 0 || j === 0 || i === n - 1 || j === n - 1) solid[i][j] = 1;  // nothing open on the outer ring
  // join every open pocket to the main one (or fill tiny ones), so nothing is sealed off
  const comp = G(-1), comps = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!solid[i][j] && comp[i][j] < 0) {
    const list = [[i, j]]; comp[i][j] = comps.length;
    for (let k = 0; k < list.length; k++) { const [a, b] = list[k]; for (const [da, db] of N4) { const A = a + da, Bb = b + db; if (ok(A, Bb) && !solid[A][Bb] && comp[A][Bb] < 0) { comp[A][Bb] = comps.length; list.push([A, Bb]); } } }
    comps.push(list);
  }
  const main = spawnIn ? comp[si][sj] : comps.reduce((best, c, k) => c.length > (comps[best]?.length || 0) ? k : best, 0);
  comps.forEach((c, k) => {
    if (k === main || !comps[main]) return;
    if (c.length < 6) { for (const [a, b] of c) solid[a][b] = 1; return; }
    const [a0, b0] = c[Math.floor(c.length / 2)]; let best = null, bd = Infinity;
    for (const [a, b] of comps[main]) { const dd = Math.abs(a - a0) + Math.abs(b - b0); if (dd < bd) { bd = dd; best = [a, b]; } }
    let [a, b] = [a0, b0]; while (a !== best[0]) { a += Math.sign(best[0] - a); solid[a][b] = 0; } while (b !== best[1]) { b += Math.sign(best[1] - b); solid[a][b] = 0; }
  });
  // roofs: caves get higher roofs over wide spaces and the odd hole to the sky
  const openN = (i, j) => { let c = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (ok(i + a, j + b) && !solid[i + a][j + b]) c++; return c; };
  if (caves) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!solid[i][j] && ceil[i][j]) ceil[i][j] = r() < .05 ? 0 : openN(i, j) >= 9 ? 4.6 : 3.4;
  if (maze && !metro) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!solid[i][j] && ceil[i][j] === 3.6 && r() < .025) ceil[i][j] = 0;   // collapsed bits of roof
  const color = metro ? 0xb9b4aa : canyon ? B.pick([0xc9785a, 0xd08a64, 0xb9684c]) : B.pick([0xa39a8a, 0x8a7f72, 0x9c8f7e]);
  rockGrid(B, x0, z0, n, n, cs, solid, top, ceil, color, r, metro ? 'concrete' : 'rock', metro);
  // dressing
  const deadEnds = [];
  for (let i = 1; i < n - 1; i++) for (let j = 1; j < n - 1; j++) {
    if (solid[i][j]) continue;
    const [x, z] = mid(i, j), open4 = N4.filter(([a, b]) => !solid[i + a][j + b]), roof = ceil[i][j];
    if (open4.length === 1) deadEnds.push([i, j, open4[0]]);
    if (maze) {
      const ns = !solid[i][j - 1] || !solid[i][j + 1], ew = !solid[i - 1][j] || !solid[i + 1][j];
      if (ns && !ew) { for (const o of [-.7, .7]) B.decor(x + o, .05, z, .12, .1, cs, C.steel, false); if (!metro) for (let k = 0; k < 4; k++) B.decor(x, .03, z - 1.5 + k, 2, .06, .25, C.wood, false); }
      else if (ew && !ns) { for (const o of [-.7, .7]) B.decor(x, .05, z + o, cs, .1, .12, C.steel, false); if (!metro) for (let k = 0; k < 4; k++) B.decor(x - 1.5 + k, .03, z, .25, .06, 2, C.wood, false); }
      if (roof > 0 && roof < 4 && (i + j) % 2 === 0) {
        if (metro) B.decor(x, roof - .08, z, ns && !ew ? .3 : 1.4, .1, ns && !ew ? 1.4 : .3, 0xfff6d8, false);
        else { // timber props: two posts and a beam across the corridor, with a lamp
          if (ns && !ew) { for (const s of [-1, 1]) B.box(x + s * (cs / 2 - .2), z, .3, .3, roof, C.wood, 0, 'bark'); B.decor(x, roof - .2, z, cs, .3, .3, C.wood); }
          else if (ew && !ns) { for (const s of [-1, 1]) B.box(x, z + s * (cs / 2 - .2), .3, .3, roof, C.wood, 0, 'bark'); B.decor(x, roof - .2, z, .3, .3, cs, C.wood); }
          B.decor(x, roof - .55, z, .25, .3, .25, 0xffd27a, false);
        }
      }
    } else if (caves) {
      const wide = openN(i, j);
      if (wide < 9 && r() < .3) { const [a, b] = N4.find(([a, b]) => solid[i + a][j + b]) || [0, 0]; const cx2 = x + a * cs * .35, cz2 = z + b * cs * .35, cc = B.pick([0x9b8cff, 0x7bd8e0, 0xff9ecf, 0x8fe3a8]);
        B.decor(cx2, .4, cz2, .35, .8 + r() * .7, .35, cc, false); B.decor(cx2 + .25, .28, cz2 + .15, .25, .55, .25, cc, false); B.decor(cx2 - .2, .2, cz2 - .1, .2, .4, .2, cc, false); }
      if (wide === 9 && r() < .07) B.rock(x + (r() - .5), z + (r() - .5), .7 + r() * .5, .7 + r() * .5, 1 + r() * 1.6, color);   // stalagmite
      if (roof > 0 && r() < .18) B.decor(x + (r() - .5) * 2, roof - .45, z + (r() - .5) * 2, .3, .9, .3, color, false);       // stalactite
      if (wide === 9 && r() < .03) B.decor(x, .03, z, cs * 1.6, .05, cs * 1.4, 0x7cc4d6, false, 'cyl');                        // still pool
      if (r() < .05) B.decor(x + (r() - .5) * 2, .25, z + (r() - .5) * 2, .4, .5, .4, B.pick([0xc9f2a0, 0xa0e8f2]), false, 'ball'); // glowing mushroom
    } else if (canyon) {
      if (r() < .04) cactus(B, x + (r() - .5), z + (r() - .5), r);
      if (r() < .05) B.boulder(x, .25, z, 1.2 + r(), .6, 1 + r(), 0x9c8f7e);
      // natural arches over narrow passages
      const ns = solid[i - 1][j] && solid[i + 1][j], ew = solid[i][j - 1] && solid[i][j + 1];
      if ((ns || ew) && r() < .08) B.rock(x, z, ns ? cs * 3 : cs, ew ? cs * 3 : cs, 6.4 + r(), color, 5 + r());
    }
  }
  // chambers: mine carts, ore, crates; platforms and a wrecked train in the metro; a camp fire in the biggest cave
  for (const ch of info.chambers || []) {
    const [ax, az] = mid(ch.i0, ch.j0), w = ch.w * cs, d = ch.d * cs, cx = ax - cs / 2 + w / 2, cz = az - cs / 2 + d / 2;
    if (spawnIn && Math.abs(cx - spawn[0]) < w / 2 + 4 && Math.abs(cz - spawn[1]) < d / 2 + 4) continue;
    if (metro) {
      B.box(cx, cz - d / 2 + 1.6, w - 2, 3, .9, 0xd8d2c6, 0, 'tile');   // platform
      B.stairs(cx - w / 2 + 2.2, cz - d / 2 + 3.1 + .55 * 3, 'n', 1.6, .9, 0xd8d2c6);
      B.decor(cx, .05, cz + 1, w, .1, .12, C.steel, false); B.decor(cx, .05, cz + 2.4, w, .1, .12, C.steel, false);
      if (w >= 14 && r() < .7) { B.box(cx + 1, cz + 1.7, Math.min(w - 4, 14), 2.8, 3.1, B.pick([C.sky, C.coral, C.mustard]), .3, 'metal');
        for (let k = -2; k <= 2; k++) B.decor(cx + 1 + k * 2.4, 2.1, cz + 1.7 + 1.42, 1.4, .8, .05, 0x9fd6ec, false); }
      for (let k = 0; k < 2; k++) B.box(cx - w / 4 + k * w / 2, cz - d / 2 + 1, 1.8, .5, 1.35, C.wood, .9, 'planks');  // benches
      B.decor(cx, 2.9, cz - d / 2 + .2, 3, .7, .08, C.navy, false); B.decor(cx, 2.9, cz - d / 2 + .25, 2.6, .25, .06, C.paper, false); // station sign
      B.spot([cx - w / 2 + 1, .9, cz - d / 2 + .8, 'platform'], [cx + w / 2 - 1, .9, cz - d / 2 + .8, 'platform']);
    } else {
      for (let k = 0; k < 2 + r() * 2; k++) { const x = cx + (r() - .5) * (w - 4), z = cz + (r() - .5) * (d - 4); if (!B.free(x, z, 1.4, 2.2, .3)) continue;
        B.box(x, z, 1.3, 2, 1.1, C.rust, .3, 'metal'); B.decor(x, 1.2, z, 1.1, .3, 1.8, 0x5b5560, false, 'ball'); for (const s of [-1, 1]) B.decor(x + s * .7, .3, z, .1, .5, .5, C.ink, false, 'cyl'); }
      for (let k = 0; k < 3; k++) { const x = cx + (r() - .5) * (w - 3), z = cz + (r() - .5) * (d - 3); if (B.free(x, z, 1.2, 1.2, .5)) B.brk(x, z, 1.2, 1.2, 1.2, C.wood, 'wood'); }
      B.decor(cx, .15, cz, 1.2, .3, 1.2, 0x8a7f72, false, 'cyl'); B.decor(cx, .45, cz, .5, .45, .5, 0xff8c42, false, 'ball');
    }
  }
  if (caves || canyon) { // camp fires in a few wide places
    let k = 0; for (let t = 0; t < 200 && k < 3; t++) { const i = 2 + Math.floor(r() * (n - 4)), j = 2 + Math.floor(r() * (n - 4)); if (solid[i][j] || openN(i, j) < 9) continue; const [x, z] = mid(i, j); if (Math.hypot(x - spawn[0], z - spawn[1]) < 8) continue;
      B.decor(x, .15, z, 1.2, .3, 1.2, 0x8a7f72, false, 'cyl'); B.decor(x, .45, z, .5, .45, .5, 0xff8c42, false, 'ball'); if (B.free(x + 1.6, z, 1.2, 1.2, .3)) B.brk(x + 1.6, z, 1.1, 1.1, 1, C.wood, 'wood'); k++; }
  }
  // dead ends make the best hiding places for treasure
  deadEnds.sort(() => r() - .5).slice(0, 14).forEach(([i, j, [a, b]]) => { const [x, z] = mid(i, j); B.spot([x - a * cs * .3, 0, z - b * cs * .3, caves ? 'cave' : canyon ? 'canyon' : 'tunnel']); });
}

// ---------- new lot pieces ----------
Object.assign(FEATS, {
  // the old small house, still used on tight lots
  cottage: FEATS.house,
  // a full house on a lot, facing a random way
  house(B, cx, cz, L, r, col, info, T) { if (B.free(cx, cz, L, L, .3)) bigHouse(B, cx, cz, L + 2, L + 2, Math.floor(r() * 4), T); },
  hill(B, cx, cz, L, r, col, info, T) {
    const R = L / 2 * (.7 + r() * .3), h = 1.3 + r() * 1.7; if (!B.free(cx, cz, R * 2, R * 2, .5)) return;
    const sandy = T.id === 'desert' || T.id === 'canyon' || T.id === 'fort', snowy = T.id === 'frost';
    const top = hill(B, cx, cz, R, h, snowy ? 0xf2f6f8 : sandy ? 0xe3c58c : B.pick([0x9cc48a, 0xa9cc92, 0x8fbb80]), snowy ? 'plaster' : sandy ? 'rock' : 'turf');
    if (r() < .6 && !sandy) { B.box(cx, cz, .5, .5, top + 3, C.wood, top, 'bark'); B.decor(cx, top + 3.8, cz, 3.2, 2.6, 3.2, B.pick([C.leaf, C.sage]), true, 'ball'); }
    else if (r() < .5) B.rock(cx + 1, cz, 1.6, 1.2, top + 1.1, 0x9c8f7e, top);
  },
  pond(B, cx, cz, L, r) {
    const R = L / 2 * (.5 + r() * .3); if (!B.free(cx, cz, R * 2, R * 2, .5)) return;
    B.decor(cx, .03, cz, R * 2, .05, R * 1.6, 0x7cc4d6, false, 'cyl'); B.decor(cx, .02, cz, R * 2 + 1.5, .03, R * 1.6 + 1.5, 0xbfae8a, false, 'cyl');
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + r(), x = cx + Math.cos(a) * (R + .4), z = cz + Math.sin(a) * (R * .8 + .4); if (r() < .5) B.boulder(x, .3, z, 1 + r(), .7, 1 + r(), 0x9c8f7e); else for (let m = 0; m < 4; m++) B.decor(x + m * .25, .5, z, .06, 1, .06, 0x6f9f6a, false); }
    for (let k = 0; k < 4; k++) B.decor(cx + (r() - .5) * R, .07, cz + (r() - .5) * R, .7, .04, .7, 0x6f9f6a, false, 'cyl');  // lily pads
    B.box(cx + R * .6, cz, 3, 1.2, .3, C.wood, 0, 'planks');   // a little jetty
  },
  bigtree(B, cx, cz, L, r) { for (let k = 0; k < 1 + r() * 2; k++) { const x = cx + (r() - .5) * (L - 4), z = cz + (r() - .5) * (L - 4); if (B.free(x, z, 4, 4, 1)) jungleTree(B, x, z, r, true); } },
  // two huts up in the trees joined by a rope bridge, stairs up to the first
  treehouse(B, cx, cz, L, r) {
    const h = 4.4, s = 4, gap = Math.min(L - s - 1, 8), ax = r() < .5;
    const A = ax ? [cx - gap / 2, cz] : [cx, cz - gap / 2], Bp = ax ? [cx + gap / 2, cz] : [cx, cz + gap / 2];
    if (!B.free(cx, cz, ax ? gap + s : s, ax ? s : gap + s, .5)) return;
    for (const [x, z] of [A, Bp]) {
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(x + a * (s / 2 - .25), z + b * (s / 2 - .25), .5, .5, h + 2.6, 0x8a6a4f, 0, 'bark');
      B.slab(x, z, s + .6, s + .6, h, .3, C.wood, 'planks');
      wall(B, 'x', z - s / 2 + .1, x - s / 2, x + s / 2, h + 2.4, .15, C.wood, [{ at: x, w: 1.2, rows: [[1, 1.8]] }], null, h, 'planks');
      wall(B, 'x', z + s / 2 - .1, x - s / 2, x + s / 2, h + 2.4, .15, C.wood, [{ at: x, w: 1.1, door: true, open: true }], null, h, 'planks');
      wall(B, 'z', x - s / 2 + .1, z - s / 2 + .15, z + s / 2 - .15, h + 2.4, .15, C.wood, ax ? [{ at: z, w: 1.1, door: true, open: true }] : [{ at: z, w: 1.2, rows: [[1, 1.8]] }], null, h, 'planks');
      wall(B, 'z', x + s / 2 - .1, z - s / 2 + .15, z + s / 2 - .15, h + 2.4, .15, C.wood, ax ? [{ at: z, w: 1.1, door: true, open: true }] : [{ at: z, w: 1.2, rows: [[1, 1.8]] }], null, h, 'planks');
      B.box(x, z, s + 1, s + 1, h + 2.75, 0x6f9f6a, h + 2.4); B.decor(x, h + 3.4, z, s + 3, 2, s + 3, 0x5f8a6b, true, 'ball');
      B.spot([x - s / 2 + .5, h, z - s / 2 + .5, 'treehouse']);
    }
    // the bridge (through the side doors) and stairs up from the front of the first hut
    ax ? bridge(B, cx, A[1], gap - s + .4, 1.4, h, 'x') : bridge(B, A[0], cz, 1.4, gap - s + .4, h, 'z');
    if (!ax) B.box(cx, cz, 1.4, gap - s + .6, h, C.wood, h - .3, 'planks');
    const run = Math.ceil(h / .33) * .55; B.stairs(A[0], A[1] + s / 2 + .3 + run, 'n', 1.2, h, C.wood, .55, .33, 0, 'planks');
  },
  // a stepped stone temple: a pillared hall inside the bottom tier, steps up to a shrine on top
  temple(B, cx, cz, L, r) {
    const s = Math.max(11, Math.min(L + 1, 16)), h1 = 3.6, t = .8, st = 0xc9c0a8, moss = 0x6f9f6a;
    if (!B.free(cx, cz, s, s + 6, .5)) return;
    const x0 = cx - s / 2, x1 = cx + s / 2, z0 = cz - s / 2, z1 = cz + s / 2;
    wall(B, 'x', z1 - t / 2, x0, x1, h1, t, st, [{ at: cx - 2.6, w: 1.8, door: true, open: true, top: 2.8 }], null, 0, 'rock');
    wall(B, 'x', z0 + t / 2, x0, x1, h1, t, st, [{ at: cx, w: 1.8, door: true, open: true, top: 2.8 }], null, 0, 'rock');
    for (const xx of [x0 + t / 2, x1 - t / 2]) wall(B, 'z', xx, z0 + t, z1 - t, h1, t, st, [{ at: cz, w: 1.6, door: true, open: true, top: 2.8 }], null, 0, 'rock');
    B.slab(cx, cz, s, s, h1 + .4, .4, st, 'rock');
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(cx + a * s / 5, cz + b * s / 5, .8, .8, h1, st, 0, 'rock');  // pillars
    B.box(cx, cz - s / 4, 2.2, 1.2, 1, st, 0, 'rock'); B.decor(cx, 1.4, cz - s / 4, .7, .8, .7, 0xf2cc4f, false, 'ball');      // altar and idol
    for (const [a, b] of [[-1, 0], [1, 0]]) B.decor(cx + a * (s / 2 - 1.2), 1.8, cz + b, .2, .6, .2, 0xff8c42, false);       // torches
    // upper tiers stepped back, stairs up the front off to one side of the door
    let y = h1 + .4, w = s, front = z1, sx = cx + s / 4;
    const run = Math.ceil(y / .33) * .55; B.stairs(sx, z1 + run, 'n', 2, y, st, .55, .33, 0, 'rock');
    for (let k = 0; k < 2; k++) {
      const w2 = w - 4, d2 = w2, zc = front - 4 - d2 / 2, th = 1.8;
      B.box(cx, zc, w2, d2, y + th, st, y, 'rock');
      const run2 = Math.ceil(th / .33) * .55; B.stairs(sx, front - 4 + run2, 'n', 2, th, st, .55, .33, y, 'rock');
      for (let m = 0; m < 3; m++) B.decor(cx + (r() - .5) * w2, y + .3, zc + (r() - .5) * d2, 1.5, .6, 1.5, moss, false, 'ball');
      y += th; w = w2; front = zc + d2 / 2;
      if (w < 6) break;
    }
    // shrine on top
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(cx + a * 1.2, front - 2 + b * 1.2, .4, .4, y + 2.4, st, y, 'rock');
    B.slab(cx, front - 2, 3.4, 3.4, y + 2.8, .4, st, 'rock');
    B.spot([cx - s / 2 + 1.3, 0, cz - s / 2 + 1.3, 'temple'], [cx + s / 2 - 1.3, 0, cz - s / 2 + 1.3, 'temple'], [cx, y, front - 2, 'shrine']);
    for (let k = 0; k < 6; k++) { const vx = cx + (r() - .5) * s, vz = r() < .5 ? z1 + .45 : z0 - .45; B.decor(vx, h1 - 1, vz, .12, 2, .06, 0x3f6b48, false); } // vines down the walls
  },
});
