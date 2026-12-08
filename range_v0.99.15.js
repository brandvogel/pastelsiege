// The shooting range: an outdoor range with a covered firing line, lanes, distance boards and a high backstop,
// and four timed courses, each with its own leaderboard. Targets are not bots: shots are tested against them
// directly (a flat face turned toward the firing line), so they are cheap and exact.
import { THREE, scene, sparks, SND } from './world_v0.99.15.js';

export const COURSES = [
  { id: 'speed', name: 'Speed', gun: 'viper', icon: '⚡', blurb: '20 pop-up targets, one after another. Clear them all as fast as you can.', unit: 'time' },
  { id: 'precision', name: 'Precision', gun: 'duke', icon: '◎', blurb: '60 seconds on ring targets. Bullseye is 10 points; misses cost 2.', unit: 'pts' },
  { id: 'long', name: 'Long Range', gun: 'needle', icon: '➶', blurb: '10 steel plates from 60 to 150 m, 15 rounds. Each hit scores its distance.', unit: 'pts' },
  { id: 'moving', name: 'Moving', gun: 'hornet', icon: '⇄', blurb: '45 seconds of targets sliding across the lanes. Headshots score double.', unit: 'pts' },
  // aim trainers: glowing orbs that float in the air in front of the firing line
  { id: 'grid', name: 'Gridshot', gun: 'viper', icon: '▦', blurb: '60 seconds. Three orbs hang in front of you: every one you pop puts a new one somewhere else. Keep a streak going for bonus points.', unit: 'pts' },
  { id: 'track', name: 'Tracking', gun: 'hornet', icon: '◌', blurb: '30 seconds on one orb that zig-zags, dodges and drops. Every bullet that stays on it scores.', unit: 'pts' },
  { id: 'reflex', name: 'Reflex', gun: 'pip', icon: '⚑', blurb: '10 rounds. Wait for the orb, then shoot it as fast as you can. Firing too early adds 0.3 s. Scored on your average reaction time.', unit: 'time' },
  { id: 'micro', name: 'Micro', gun: 'duke', icon: '·', blurb: '45 seconds of tiny far-off orbs that shrink away. The quicker you hit one, the more it scores.', unit: 'pts' },
  { id: 'foe', name: 'Friend or Foe', gun: 'kestrel', icon: '☺', blurb: '45 seconds. Robots and blue civilians pop up. Shoot the robots (headshots double), never the civilians. A robot you miss costs points.', unit: 'pts' },
];
export const timed = id => courseById(id)?.unit === 'time';
export const courseById = id => COURSES.find(c => c.id === id);
export const LINE_Z = 70;       // the firing line (players stand behind it, looking toward -z)
const W = 26;                    // half-width of the shooting area between the side berms

// ---------- the map ----------
export function rangeMap() {
  const C = { rock: 0xa39a8a, wood: 0xb5734a, steel: 0x8d99a6, ink: 0x2b2d42, paper: 0xfffaf0, mustard: 0xf2cc8f, coral: 0xe07a5f, sand: 0xd9c49a, sage: 0x81b29a };
  const S = 95;
  return {
    id: 'range-1', seed: 1, name: 'Shooting Range', floor: 1, size: S, sizeId: 'large', sizeLabel: 'RANGE', wallH: 6, spawn: [-W + 2 + 2.5 * (W * 2 - 4) / 6, LINE_Z + 3], // the middle of lane 3
    theme: { bg: 0xeef0e6, floor: 0xd9c9a3, grid: [0xcbb994, 0xd1bf9a], fog: [140, 420], wall: C.rock },
    build(B) {
      // side berms and the backstop: tall earth banks that catch every shot
      for (const s of [-1, 1]) { B.rock(s * (W + 3), -12, 6, 150, 7, C.rock); B.rock(s * (W + 6.5), -12, 3, 150, 9.5, C.rock); }
      B.rock(0, -88, W * 2 + 12, 6, 12, C.rock); B.rock(0, -92.5, W * 2 + 12, 3, 15, C.rock);
      // the firing line: a covered shed with a bench for each lane
      const lanes = 6, lw = (W * 2 - 4) / lanes;
      B.slab(0, LINE_Z + 3, W * 2, 8, 3.6, .3, C.wood);
      for (const s of [-1, 1]) B.box(s * (W - .3), LINE_Z + 3, .6, 8, 3.6, C.wood);
      B.box(0, LINE_Z + 6.8, W * 2, .4, 3.6, C.wood);
      for (let i = 0; i <= lanes; i++) { const x = -W + 2 + i * lw; B.box(x, LINE_Z + 6.4, .25, .25, 3.6, C.wood); } // roof posts along the back (targets pop up in every lane, so nothing stands between you and them)
      for (let i = 0; i < lanes; i++) { const x = -W + 2 + (i + .5) * lw; B.box(x, LINE_Z - .1, lw - .8, .7, 1.05, C.wood, 0, 'planks'); B.decor(x, 1.08, LINE_Z - .1, lw - .7, .06, .8, C.ink, false); }
      B.decor(0, .02, LINE_Z - .9, W * 2, .02, .25, 0xd6453d, false); // red firing line on the ground
      // lane markers and distance boards every 25 m
      for (let d = 25; d <= 150; d += 25) {
        const z = LINE_Z - d;
        B.decor(0, .02, z, W * 2 - 2, .02, .15, 0xfffaf0, false);
        for (const s of [-1, 1]) { B.box(s * (W - 1), z, .2, .2, 2.6, C.ink); B.decor(s * (W - 1), 2.9, z, 2.2, 1, .1, C.mustard); }
      }
      for (let i = 1; i < lanes; i++) { const x = -W + 2 + i * lw; B.decor(x, .02, LINE_Z - 80, .12, .02, 158, 0xfffaf0, false); }
      // behind the line: a little camp with benches, crates of ammo and a scoreboard wall
      B.box(-14, LINE_Z + 12, 3, .7, .5, C.wood); B.box(14, LINE_Z + 12, 3, .7, .5, C.wood);
      B.box(-6, LINE_Z + 14, 1.4, 1.4, 1.2, C.wood, 0, 'planks'); B.box(-4.4, LINE_Z + 14, 1.4, 1.4, 1.2, C.sage, 0, 'planks');
      B.box(0, LINE_Z + 20, 14, .6, 4.5, C.paper); B.decor(0, 3.3, LINE_Z + 19.6, 12, 1.6, .1, C.coral);
      // flags showing the wind (just for the look) and lamp posts
      for (const s of [-1, 1]) { B.box(s * (W - 2), LINE_Z - 160 + 10, .2, .2, 7, C.ink); B.decor(s * (W - 2) + .8 * s, 6.4, LINE_Z - 150, 1.6, .9, .05, C.coral); }
    },
  };
}

// ---------- targets ----------
const tg = { list: [], group: null };
const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .7 });
function face(kind) {
  const g = new THREE.Group(), post = new THREE.Mesh(new THREE.BoxGeometry(.08, 1, .08), mat(0x5b4a3a)); post.position.y = -.5; g.add(post);
  if (kind === 'ring') {
    const cols = [0xfffaf0, 0x2b2d42, 0x9cc5d6, 0xe07a5f, 0xf2cc8f];
    cols.forEach((c, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.5 - i * .1, 40), new THREE.MeshStandardMaterial({ color: c, roughness: .8, side: THREE.DoubleSide })); m.position.z = .01 * i; g.add(m); });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, .05), mat(0xd9c49a)); board.position.z = -.04; g.add(board);
  } else if (kind === 'plate') {
    const m = new THREE.Mesh(new THREE.CircleGeometry(.3, 32), new THREE.MeshStandardMaterial({ color: 0xf6efe2, metalness: .5, roughness: .4, side: THREE.DoubleSide })); g.add(m);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(.6, .06, .06), mat(0x2b2d42)); ch.position.set(0, .34, -.03); g.add(ch);
  } else if (kind === 'orb') { // a glowing ball, radius 1 (scaled to its size), with a bright ring round it
    g.remove(post);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshStandardMaterial({ color: 0xff7aa8, emissive: 0xff4f8b, emissiveIntensity: 1.4, roughness: .35 })); g.add(ball);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, .06, 6, 32), new THREE.MeshBasicMaterial({ color: 0xfffaf0 })); g.add(ring); g.userData.ball = ball;
  } else if (kind === 'civ') { // a civilian: blue, round head with a smile, hands up. Don't shoot.
    const body = new THREE.Mesh(new THREE.BoxGeometry(.56, .8, .05), mat(0x9cc5d6)); body.position.y = .4; g.add(body);
    for (const sd of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(.1, .45, .05), mat(0x9cc5d6)); arm.position.set(sd * .36, .9, 0); arm.rotation.z = sd * -.3; g.add(arm); }
    const head = new THREE.Mesh(new THREE.CircleGeometry(.15, 24), new THREE.MeshStandardMaterial({ color: 0xfffaf0, side: THREE.DoubleSide })); head.position.set(0, .98, .03); g.add(head);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 4, 12, Math.PI), mat(0x2b2d42)); smile.position.set(0, .97, .05); smile.rotation.z = Math.PI; g.add(smile);
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(.018, 8), mat(0x2b2d42)); e.position.set(sd * .05, 1.02, .05); g.add(e); }
    const sign = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .02), mat(0xfffaf0)); sign.position.set(0, .55, .04); g.add(sign);
  } else { // a pastel robot silhouette: head and body
    const body = new THREE.Mesh(new THREE.BoxGeometry(.56, .8, .05), mat(0xe07a5f)); body.position.y = .4; g.add(body);
    const head = new THREE.Mesh(new THREE.CircleGeometry(.15, 24), new THREE.MeshStandardMaterial({ color: 0xf2cc8f, side: THREE.DoubleSide })); head.position.set(0, .98, .03); g.add(head);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(.16, .04, .02), mat(0x2b2d42)); eye.position.set(0, 1, .05); g.add(eye);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.ui = true; } });
  return g;
}
// x, z = where it stands; y = height of the face centre (silhouettes: their feet)
export function addTarget(kind, x, z, o = {}) {
  if (!tg.group) { tg.group = new THREE.Group(); scene.add(tg.group); }
  const mesh = face(kind), t = { kind, x, z, y: o.y ?? (kind === 'pop' || kind === 'mover' || kind === 'civ' ? 0 : 1.2), up: 0, want: 1, alive: true, vx: o.vx || 0, minX: o.minX ?? -W + 3, maxX: o.maxX ?? W - 3, mesh, dist: LINE_Z - z, life: o.life ?? Infinity,
    r: o.r || .35, shrink: o.shrink || 0, track: !!o.track, born: o.born ?? 0, vy: 0, ax: 0, ay: 0, cx: x, cy: o.y ?? 1.6, flash: 0 };
  mesh.position.set(x, t.y, z); if (kind !== 'orb') mesh.rotation.x = -Math.PI / 2; else mesh.scale.setScalar(.001); tg.group.add(mesh); tg.list.push(t);
  return t;
}
export function clearTargets() { for (const t of tg.list) tg.group?.remove(t.mesh); tg.list.length = 0; }
export const targets = () => tg.list;
// targets flip up from flat, slide (movers) and flip down again when hit or when their time runs out
export function updateTargets(dt) {
  for (let i = tg.list.length - 1; i >= 0; i--) {
    const t = tg.list[i];
    if (t.alive && (t.life -= dt) <= 0) { t.alive = false; t.expired = true; }
    t.want = t.alive ? 1 : 0; t.up += Math.sign(t.want - t.up) * Math.min(Math.abs(t.want - t.up), dt * (t.kind === 'orb' ? 12 : 6));
    if (t.kind === 'orb') {
      if (t.alive && t.track) { // the tracking orb: random pushes, pulled back toward the middle, so it zig-zags, dodges and drops
        if ((t.turn = (t.turn || 0) - dt) <= 0) { t.turn = .25 + Math.random() * .7; t.ax = (Math.random() * 2 - 1) * 26; t.ay = (Math.random() * 2 - 1) * 12; }
        t.vx += (t.ax - (t.x - t.cx) * 3 - t.vx * 1.6) * dt; t.vy += (t.ay - (t.y - t.cy) * 6 - t.vy * 2.2) * dt;
        t.x += t.vx * dt; t.y += t.vy * dt; t.y = Math.max(.6, Math.min(3.4, t.y));
      } else if (t.alive && t.vx) { t.x += t.vx * dt; if (t.x < t.minX || t.x > t.maxX) { t.vx *= -1; t.x = Math.max(t.minX, Math.min(t.maxX, t.x)); } }
      if (t.alive && t.shrink) { t.r -= t.shrink * dt; if (t.r < .035) { t.alive = false; t.expired = true; } }
      t.flash = Math.max(0, t.flash - dt * 6); const b = t.mesh.userData.ball; if (b) b.material.emissiveIntensity = 1.4 + t.flash * 3;
      t.mesh.position.set(t.x, t.y, t.z); t.mesh.scale.setScalar(Math.max(.001, t.r * t.up * (1 + t.flash * .25))); t.mesh.lookAt(t.x, t.y, LINE_Z + 10);
      if (!t.alive && t.up <= 0) { tg.group.remove(t.mesh); tg.list.splice(i, 1); }
      continue;
    }
    if (t.alive && t.vx) { t.x += t.vx * dt; if (t.x < t.minX || t.x > t.maxX) { t.vx *= -1; t.x = Math.max(t.minX, Math.min(t.maxX, t.x)); } }
    t.mesh.position.x = t.x; t.mesh.rotation.x = -Math.PI / 2 * (1 - t.up);
    if (!t.alive && t.up <= 0) { tg.group.remove(t.mesh); tg.list.splice(i, 1); }
  }
}
// the nearest standing target along a shot, closer than maxD. Returns where it hit and how well:
// ring targets give 1-10 by ring, silhouettes say whether it was the head, plates just ring.
const _p = new THREE.Vector3();
export function rangeRay(origin, dir, maxD) {
  let best = null;
  for (const t of tg.list) {
    if (t.kind === 'orb') { // a ball: hit if the shot passes within its radius
      if (!t.alive || t.up < .5) continue; const ox = t.x - origin.x, oy = t.y - origin.y, oz = t.z - origin.z, along = ox * dir.x + oy * dir.y + oz * dir.z;
      if (along <= 0 || along > maxD || (best && along > best.d)) continue;
      const miss2 = ox * ox + oy * oy + oz * oz - along * along, R = t.r * 1.08; if (miss2 > R * R) continue;
      best = { d: along, t, point: origin.clone().addScaledVector(dir, along - Math.sqrt(Math.max(0, R * R - miss2))) }; continue;
    }
    if (!t.alive || t.up < .7 || dir.z >= -1e-4) continue;
    const d = (t.z - origin.z) / dir.z; if (d <= 0 || d > maxD || (best && d > best.d)) continue;
    _p.copy(origin).addScaledVector(dir, d);
    const lx = _p.x - t.x, ly = _p.y - t.y;
    let hit = null;
    if (t.kind === 'ring') { const r = Math.hypot(lx, ly); if (r <= .5) hit = { ring: Math.max(1, 10 - Math.floor(r / .05)) }; }
    else if (t.kind === 'plate') { if (Math.hypot(lx, ly) <= .3) hit = {}; }
    else { if (Math.hypot(lx, ly - .98) <= .15) hit = { head: true }; else if (Math.abs(lx) <= .28 && ly >= 0 && ly <= .8) hit = { head: false }; else if (t.kind === 'civ' && Math.abs(Math.abs(lx) - .36) < .1 && ly > .65 && ly < 1.15) hit = { head: false }; }
    if (hit) best = { ...hit, d, t, point: _p.clone() };
  }
  return best;
}
export function knockDown(h) {
  const t = h.t; t.alive = false;
  if (t.kind === 'plate') { SND.ding?.() ?? SND.head?.(); sparks(h.point, 0xfff1c0, 10, 4); }
  else if (t.kind === 'orb') sparks(h.point, 0xff7aa8, 14, 5);
  else sparks(h.point, t.kind === 'ring' ? 0xfffaf0 : 0xe07a5f, 6, 3);
}

// ---------- the courses ----------
// Each course is a little state machine driven by tick(); score() says how it went.
// Results: { score, ms } where score is points (higher is better) and, on Speed, ms is the time (lower is better).
const rnd = (a, b) => a + Math.random() * (b - a);
const laneX = () => rnd(-W + 4, W - 4);
export function makeCourse(id) {
  const c = { id, t: 0, count: 3, score: 0, shots: 0, hits: 0, done: false, left: 0, msg: '' };
  if (id === 'speed') { c.total = 20; c.left = 20; }
  if (id === 'precision') c.time = 60;
  if (id === 'long') { c.total = 10; c.left = 10; c.ammo = 15; }
  if (id === 'moving') c.time = 45;
  if (id === 'grid') { c.time = 60; c.streak = 0; c.best = 0; }
  if (id === 'track') c.time = 30;
  if (id === 'reflex') { c.total = 10; c.left = 10; c.wait = 1.2; c.times = []; c.pen = 0; }
  if (id === 'micro') c.time = 45;
  if (id === 'foe') c.time = 45;
  return c;
}
export function tickCourse(c, dt) {
  if (c.done) return;
  if (c.count > 0) { const before = Math.ceil(c.count); c.count -= dt; if (Math.ceil(c.count) !== before && c.count > 0) SND.click?.(); if (c.count <= 0) { SND.wave?.(); start(c); } return; }
  c.t += dt;
  const live = tg.list.filter(t => t.alive).length;
  if (c.id === 'speed') { if (!live && c.left > 0) popNext(c); else if (c.left <= 0 && !live) finish(c); }
  if (c.id === 'precision') { if (live < 3) addTarget('ring', laneX(), LINE_Z - rnd(10, 25), { y: rnd(1, 1.6) }); if (c.t >= c.time) finish(c); }
  if (c.id === 'long') { if (!live && c.left > 0 && c.ammo > 0) { const d = 60 + (10 - c.left) * 10; addTarget('plate', laneX(), LINE_Z - d, { y: rnd(.8, 1.6) }); c.left--; } else if ((c.left <= 0 && !live) || c.ammo <= 0) finish(c); }
  if (c.id === 'grid') { while (tg.list.filter(t => t.alive).length < 3) gridOrb(c); if (c.t >= c.time) finish(c); }
  if (c.id === 'track') { if (!tg.list.length) addTarget('orb', 0, LINE_Z - 14, { y: 1.8, r: .42, track: true }); if (c.t >= c.time) finish(c); }
  if (c.id === 'reflex') {
    if (!live && c.left > 0) { if ((c.wait -= dt) <= 0) { addTarget('orb', rnd(-7, 7), LINE_Z - rnd(9, 15), { y: rnd(.9, 3), r: .3, born: c.t }); c.left--; c.wait = rnd(1, 2.8); } }
    else if (!live && c.left <= 0) finish(c);
  }
  if (c.id === 'micro') { if (live < 2) addTarget('orb', rnd(-12, 12), LINE_Z - rnd(20, 34), { y: rnd(.8, 3.6), r: .16, shrink: .055, born: c.t }); if (c.t >= c.time) finish(c); }
  if (c.id === 'foe') {
    for (const t of tg.list) if (t.expired && !t.counted) { t.counted = true; if (t.kind === 'pop') { c.score -= 50; c.msg = 'MISSED ONE -50'; } }
    if (live < 2 + Math.floor(c.t / 15) && (c.gap = (c.gap ?? 0) - dt) <= 0) { c.gap = rnd(.3, .9); addTarget(Math.random() < .3 ? 'civ' : 'pop', laneX(), LINE_Z - rnd(10, 40), { life: rnd(1.6, 2.6) - Math.min(.8, c.t / 60) }); }
    if (c.t >= c.time) finish(c);
  }
  if (c.id === 'moving') {
    if (live < 2 + Math.floor(c.t / 15)) { const d = rnd(12, 45), s = rnd(3, 6 + d / 10) * (Math.random() < .5 ? -1 : 1); addTarget('mover', s > 0 ? -W + 4 : W - 4, LINE_Z - d, { vx: s, life: rnd(4, 7) }); }
    if (c.t >= c.time) finish(c);
  }
}
function start(c) { clearTargets(); if (c.id === 'speed') popNext(c); }
// Gridshot orbs sit on an invisible 5 x 3 grid 12 m out, never two in the same cell
function gridOrb(c) {
  const taken = new Set(tg.list.filter(t => t.alive).map(t => t.cell)); let cell;
  do cell = Math.floor(Math.random() * 15); while (taken.has(cell) || cell === c.lastCell);
  const t = addTarget('orb', -4.4 + (cell % 5) * 2.2, LINE_Z - 12, { y: 1 + Math.floor(cell / 5) * 1.05, r: .36 }); t.cell = cell;
}
function popNext(c) { const d = rnd(8, 40); addTarget('pop', laneX(), LINE_Z - d); c.left--; }
function finish(c) {
  c.done = true; c.ms = Math.round(c.t * 1000);
  for (const t of tg.list) t.alive = false;
  if (c.id === 'speed') c.score = 0;
  if (c.id === 'reflex') { c.score = 0; c.ms = c.times.length ? Math.round((c.times.reduce((a, b) => a + b, 0) + c.pen) / c.times.length * 1000) : 600000; }
  c.score = Math.max(0, Math.round(c.score));
}
// a shot was fired (call before the hit, if any)
export function courseShot(c) { if (!c || c.done || c.count > 0) return false; c.shots++; if (c.id === 'long') c.ammo--; return true; }
export function courseHit(c, h) {
  if (!c || c.done || c.count > 0) return;
  c.hits++;
  if (c.id === 'track') { h.t.flash = 1; c.score += 10; sparks(h.point, 0xff7aa8, 3, 2); return; }   // the tracking orb never goes down
  knockDown(h);
  if (c.id === 'grid') { c.streak++; c.best = Math.max(c.best, c.streak); c.score += 100 + Math.min(10, c.streak) * 10; c.lastCell = h.t.cell; }
  if (c.id === 'reflex') { const rt = c.t - h.t.born; c.times.push(rt); c.msg = `${Math.round(rt * 1000)} ms`; }
  if (c.id === 'micro') { c.score += Math.round(50 + 250 * Math.max(0, h.t.r - .035) / (.16 - .035)); }
  if (c.id === 'foe') { if (h.t.kind === 'civ') { c.score -= 300; c.msg = 'CIVILIAN! -300'; SND.deny?.(); } else c.score += h.head ? 200 : 100; }
  if (c.id === 'precision') c.score += h.ring;
  if (c.id === 'long') c.score += Math.round(h.t.dist);
  if (c.id === 'moving') c.score += h.head ? 200 : 100;
  if (c.id === 'speed') c.score += 1;
}
export function courseMiss(c) {
  if (!c || c.done || c.count > 0) return;
  if (c.id === 'precision') c.score = Math.max(0, c.score - 2);
  if (c.id === 'grid') c.streak = 0;
  if (c.id === 'reflex' && !tg.list.some(t => t.alive)) { c.pen += .3; c.msg = 'TOO EARLY +0.3 s'; }
}
export function courseHud(c) {
  const C = courseById(c.id);
  if (c.count > 0) return { big: String(Math.ceil(c.count)), sub: `${C.name.toUpperCase()} · GET READY` };
  const tm = c.time ? `${Math.max(0, c.time - c.t).toFixed(1)}s` : `${c.t.toFixed(2)}s`;
  const what = c.id === 'speed' ? `${c.total - c.left - tg.list.filter(t => t.alive).length}/${c.total} DOWN` : c.id === 'long' ? `${c.score} PTS · ${c.ammo} ROUNDS`
    : c.id === 'grid' ? `${c.score} PTS · STREAK ${c.streak}` : c.id === 'reflex' ? `ROUND ${c.total - c.left}/${c.total}${c.msg ? ' · ' + c.msg : ''}`
    : c.id === 'foe' && c.msg ? `${c.score} PTS · ${c.msg}` : `${c.score} PTS`;
  if (c.id === 'reflex') { const n = c.times.length; return { big: n ? `${Math.round((c.times.reduce((a, b) => a + b, 0) + c.pen) / n * 1000)} ms` : '—', sub: `${C.name.toUpperCase()} · ${what}` }; }
  return { big: tm, sub: `${C.name.toUpperCase()} · ${what} · ${c.shots ? Math.round(c.hits / c.shots * 100) : 0}% ACC` };
}
export const fmtResult = (id, r) => !r ? '-' : id === 'speed' ? `${(r.ms / 1000).toFixed(2)}s` : id === 'reflex' ? `${r.ms} ms` : `${r.score} pts`;
// is result a better than b?
export const better = (id, a, b) => !b ? true : timed(id) ? a.ms < b.ms : a.score > b.score || (a.score === b.score && a.ms < b.ms);

export const RANGE_SQL = `-- Pastel Siege shooting range leaderboards (v0.99.15: adds the aim trainers). Safe to run again.
create table if not exists public.range_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  course text not null, score int not null default 0, ms int not null,
  created_at timestamptz not null default now());
create index if not exists range_scores_course on public.range_scores (course, score desc, ms);
alter table public.range_scores enable row level security;
revoke all on public.range_scores from anon, authenticated;
create or replace function public.submit_range(course_ text, score_ int, ms_ int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if course_ not in ('speed', 'precision', 'long', 'moving', 'grid', 'track', 'reflex', 'micro', 'foe') then raise exception 'bad course'; end if;
  if score_ < 0 or ms_ < 1 or ms_ > 600000 then raise exception 'bad score'; end if;
  -- what is humanly possible: 20 targets take at least 4 s, Precision tops out near 10 points a shot for 60 s,
  -- Long Range can't pass 10 plates x 150 m, Moving can't pass about 4 headshots a second
  if (course_ = 'speed' and ms_ < 4000) or (course_ = 'precision' and score_ > 3000) or (course_ = 'long' and score_ > 1500)
     or (course_ = 'moving' and score_ > 40000)
     -- aim trainers: Gridshot can't pass about 5 pops a second for 60 s, Tracking 20 hits a second for 30 s,
     -- nobody reacts in under 120 ms on average, Micro and Friend or Foe can't pass about 4 hits a second
     or (course_ = 'grid' and score_ > 60000) or (course_ = 'track' and score_ > 6000) or (course_ = 'reflex' and ms_ < 120)
     or (course_ = 'micro' and score_ > 54000) or (course_ = 'foe' and score_ > 36000) then raise exception 'bad score'; end if;
  if exists (select 1 from public.range_scores s where s.user_id = auth.uid() and s.created_at > now() - interval '5 seconds') then raise exception 'slow down'; end if;
  insert into public.range_scores (user_id, course, score, ms) values (auth.uid(), course_, score_, ms_);
end $$;
revoke execute on function public.submit_range(text, int, int) from public, anon;
grant execute on function public.submit_range(text, int, int) to authenticated;
-- each player's best on a course (top 50). Speed ranks by time, the rest by points.
create or replace function public.top_range(course_ text)
returns table (username text, role text, score int, ms int, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  return query select t.username, t.role, t.score, t.ms, t.created_at from (
    select distinct on (s.user_id) p.username, p.role, s.score, s.ms, s.created_at
      from public.range_scores s join public.profiles p on p.id = s.user_id
      where s.course = course_
      order by s.user_id, case when course_ in ('speed', 'reflex') then s.ms else -s.score end, s.ms) t
    order by case when course_ in ('speed', 'reflex') then t.ms else -t.score end, t.ms limit 50;
end $$;
revoke execute on function public.top_range(text) from public, anon;
grant execute on function public.top_range(text) to authenticated;
`;
