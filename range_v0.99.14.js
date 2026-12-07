// The shooting range: an outdoor range with a covered firing line, lanes, distance boards and a high backstop,
// and four timed courses, each with its own leaderboard. Targets are not bots: shots are tested against them
// directly (a flat face turned toward the firing line), so they are cheap and exact.
import { THREE, scene, sparks, SND } from './world_v0.99.14.js';

export const COURSES = [
  { id: 'speed', name: 'Speed', gun: 'viper', icon: '⚡', blurb: '20 pop-up targets, one after another. Clear them all as fast as you can.', unit: 'time' },
  { id: 'precision', name: 'Precision', gun: 'duke', icon: '◎', blurb: '60 seconds on ring targets. Bullseye is 10 points; misses cost 2.', unit: 'pts' },
  { id: 'long', name: 'Long Range', gun: 'needle', icon: '➶', blurb: '10 steel plates from 60 to 150 m, 15 rounds. Each hit scores its distance.', unit: 'pts' },
  { id: 'moving', name: 'Moving', gun: 'hornet', icon: '⇄', blurb: '45 seconds of targets sliding across the lanes. Headshots score double.', unit: 'pts' },
];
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
  const mesh = face(kind), t = { kind, x, z, y: o.y ?? (kind === 'pop' || kind === 'mover' ? 0 : 1.2), up: 0, want: 1, alive: true, vx: o.vx || 0, minX: o.minX ?? -W + 3, maxX: o.maxX ?? W - 3, mesh, dist: LINE_Z - z, life: o.life ?? Infinity };
  mesh.position.set(x, t.y, z); mesh.rotation.x = -Math.PI / 2; tg.group.add(mesh); tg.list.push(t);
  return t;
}
export function clearTargets() { for (const t of tg.list) tg.group?.remove(t.mesh); tg.list.length = 0; }
export const targets = () => tg.list;
// targets flip up from flat, slide (movers) and flip down again when hit or when their time runs out
export function updateTargets(dt) {
  for (let i = tg.list.length - 1; i >= 0; i--) {
    const t = tg.list[i];
    if (t.alive && (t.life -= dt) <= 0) { t.alive = false; t.expired = true; }
    t.want = t.alive ? 1 : 0; t.up += Math.sign(t.want - t.up) * Math.min(Math.abs(t.want - t.up), dt * 6);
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
    if (!t.alive || t.up < .7 || dir.z >= -1e-4) continue;
    const d = (t.z - origin.z) / dir.z; if (d <= 0 || d > maxD || (best && d > best.d)) continue;
    _p.copy(origin).addScaledVector(dir, d);
    const lx = _p.x - t.x, ly = _p.y - t.y;
    let hit = null;
    if (t.kind === 'ring') { const r = Math.hypot(lx, ly); if (r <= .5) hit = { ring: Math.max(1, 10 - Math.floor(r / .05)) }; }
    else if (t.kind === 'plate') { if (Math.hypot(lx, ly) <= .3) hit = {}; }
    else { if (Math.hypot(lx, ly - .98) <= .15) hit = { head: true }; else if (Math.abs(lx) <= .28 && ly >= 0 && ly <= .8) hit = { head: false }; }
    if (hit) best = { ...hit, d, t, point: _p.clone() };
  }
  return best;
}
export function knockDown(h) {
  const t = h.t; t.alive = false;
  if (t.kind === 'plate') { SND.ding?.() ?? SND.head?.(); sparks(h.point, 0xfff1c0, 10, 4); }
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
  if (c.id === 'moving') {
    if (live < 2 + Math.floor(c.t / 15)) { const d = rnd(12, 45), s = rnd(3, 6 + d / 10) * (Math.random() < .5 ? -1 : 1); addTarget('mover', s > 0 ? -W + 4 : W - 4, LINE_Z - d, { vx: s, life: rnd(4, 7) }); }
    if (c.t >= c.time) finish(c);
  }
}
function start(c) { clearTargets(); if (c.id === 'speed') popNext(c); }
function popNext(c) { const d = rnd(8, 40); addTarget('pop', laneX(), LINE_Z - d); c.left--; }
function finish(c) {
  c.done = true; c.ms = Math.round(c.t * 1000);
  for (const t of tg.list) t.alive = false;
  if (c.id === 'speed') c.score = 0;
  c.score = Math.max(0, Math.round(c.score));
}
// a shot was fired (call before the hit, if any)
export function courseShot(c) { if (!c || c.done || c.count > 0) return false; c.shots++; if (c.id === 'long') c.ammo--; return true; }
export function courseHit(c, h) {
  if (!c || c.done || c.count > 0) return;
  c.hits++; knockDown(h);
  if (c.id === 'precision') c.score += h.ring;
  if (c.id === 'long') c.score += Math.round(h.t.dist);
  if (c.id === 'moving') c.score += h.head ? 200 : 100;
  if (c.id === 'speed') c.score += 1;
}
export function courseMiss(c) { if (c && !c.done && c.count <= 0 && c.id === 'precision') c.score = Math.max(0, c.score - 2); }
export function courseHud(c) {
  const C = courseById(c.id);
  if (c.count > 0) return { big: String(Math.ceil(c.count)), sub: `${C.name.toUpperCase()} · GET READY` };
  const tm = c.time ? `${Math.max(0, c.time - c.t).toFixed(1)}s` : `${c.t.toFixed(2)}s`;
  const what = c.id === 'speed' ? `${c.total - c.left - tg.list.filter(t => t.alive).length}/${c.total} DOWN` : c.id === 'long' ? `${c.score} PTS · ${c.ammo} ROUNDS` : `${c.score} PTS`;
  return { big: tm, sub: `${C.name.toUpperCase()} · ${what} · ${c.shots ? Math.round(c.hits / c.shots * 100) : 0}% ACC` };
}
export const fmtResult = (id, r) => !r ? '-' : id === 'speed' ? `${(r.ms / 1000).toFixed(2)}s` : `${r.score} pts`;
// is result a better than b?
export const better = (id, a, b) => !b ? true : id === 'speed' ? a.ms < b.ms : a.score > b.score || (a.score === b.score && a.ms < b.ms);

export const RANGE_SQL = `-- Pastel Siege shooting range leaderboards (v0.99.13). Safe to run again.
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
  if course_ not in ('speed', 'precision', 'long', 'moving') then raise exception 'bad course'; end if;
  if score_ < 0 or ms_ < 1 or ms_ > 600000 then raise exception 'bad score'; end if;
  -- what is humanly possible: 20 targets take at least 4 s, Precision tops out near 10 points a shot for 60 s,
  -- Long Range can't pass 10 plates x 150 m, Moving can't pass about 4 headshots a second
  if (course_ = 'speed' and ms_ < 4000) or (course_ = 'precision' and score_ > 3000) or (course_ = 'long' and score_ > 1500)
     or (course_ = 'moving' and score_ > 40000) then raise exception 'bad score'; end if;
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
      order by s.user_id, case when course_ = 'speed' then s.ms else -s.score end, s.ms) t
    order by case when course_ = 'speed' then t.ms else -t.score end, t.ms limit 50;
end $$;
revoke execute on function public.top_range(text) from public, anon;
grant execute on function public.top_range(text) to authenticated;
`;
