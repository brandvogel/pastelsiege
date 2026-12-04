// Treasure chests hidden in buildings, and the friendly bots that unique gear summons to your side.
import { THREE, scene, world, lineOfSight, groundAt, rand, tracer, beam, sparks, flashLight, SND } from './world_v0.99.13.js';
import { at3 } from './audio_v0.99.13.js';
import { bots, Bot, puppetStep } from './bots_v0.99.13.js';
import { hctx } from './helpers_v0.99.13.js';
const V3 = THREE.Vector3;

// ---------- chests ----------
export const chests = []; // { i, x, y, z, g, lid, hold, open, t }
export const OPEN_TIME = .8; // seconds you have to stand next to a chest to get it open
function chestMesh() {
  const g = new THREE.Group(), mat = (color, x = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...x });
  const wood = mat(0x8a5a3a), dark = mat(0x4a3224), gold = mat(0xd4a73a, { metalness: .8, roughness: .3, emissive: 0x5a4210 });
  const add = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  add(g, new THREE.BoxGeometry(.72, .34, .46), wood, 0, .17, 0);
  for (const x of [-.27, .27]) add(g, new THREE.BoxGeometry(.07, .36, .48), gold, x, .17, 0);
  const lid = new THREE.Group(); lid.position.set(0, .34, -.23); g.add(lid); // hinged at the back
  const top = add(lid, new THREE.CylinderGeometry(.23, .23, .72, 18, 1, false, 0, Math.PI), wood, 0, 0, .23); top.rotation.z = Math.PI / 2; top.scale.x = .65;
  for (const x of [-.27, .27]) { const band = add(lid, new THREE.CylinderGeometry(.24, .24, .07, 18, 1, false, 0, Math.PI), gold, x, 0, .23); band.rotation.z = Math.PI / 2; band.scale.x = .67; }
  add(g, new THREE.BoxGeometry(.11, .13, .04), gold, 0, .31, .245);
  add(lid, new THREE.BoxGeometry(.68, .02, .42), dark, 0, 0, .23);
  return g;
}
// list = the map's chest spots; opened = indexes already emptied (a resumed run)
export function spawnChests(list = [], opened = []) {
  clearChests();
  list.forEach((s, i) => {
    const g = chestMesh(); g.position.set(s.x, s.y, s.z); g.rotation.y = Math.atan2(-s.x, -s.z); scene.add(g);
    const c = { i, x: s.x, y: s.y, z: s.z, g, lid: g.children.find(o => o.isGroup), hold: 0, open: opened.includes(i), t: rand(0, 3) };
    if (c.open) c.lid.rotation.x = -1.9;
    chests.push(c);
  });
}
export function clearChests() { for (const c of chests) { scene.remove(c.g); c.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); } chests.length = 0; }
export const openedChests = () => chests.filter(c => c.open).map(c => c.i);
// returns { near, done }: the chest you're working on (for the prompt), and one that has just come open
export function updateChests(dt, pl) {
  let near = null, done = null;
  for (const c of chests) {
    if (c.open) { c.lid.rotation.x = Math.max(-1.9, c.lid.rotation.x - dt * 7); continue; }
    const d = Math.hypot(c.x - pl.pos.x, c.z - pl.pos.z), close = d < 1.7 && Math.abs(pl.pos.y - c.y) < 1.3;
    // the only clue: a faint gold twinkle now and then, which you only see if you're looking in the right corner
    if ((c.t -= dt) <= 0) { c.t = rand(2.2, 4); if (d < 14) sparks(new V3(c.x, c.y + .6, c.z), 0xffd86b, 3, .8); }
    c.hold = close ? c.hold + dt : 0;
    if (close) near = c;
    if (c.hold >= OPEN_TIME) { c.open = true; done = c; near = null; sparks(new V3(c.x, c.y + .5, c.z), 0xffd86b, 22, 4); flashLight(new V3(c.x, c.y + .8, c.z), 0xffd86b, 10, 6, .4); }
  }
  return { near, done };
}

// ---------- friendly bots ----------
export const ALLY = {
  trooper: { body: 'trooper', color: 0x4f9dff, dmg: 24, rate: .42, range: 34, speed: 6.2, life: 35, name: 'Squad bot' },
  captain: { body: 'juggernaut', color: 0x2f6fd6, dmg: 46, rate: .3, range: 44, speed: 4.8, life: 50, name: 'Captain' },
};
export const allies = [];
export function summonAlly(kind, boost = 1) {
  const A = ALLY[kind], pl = hctx.player;
  let at = pl.pos;
  for (let i = 0; i < 16; i++) { const a = rand(0, Math.PI * 2), r = rand(1.5, 3.5), x = pl.pos.x + Math.cos(a) * r, z = pl.pos.z + Math.sin(a) * r; if (world.nav.free(x, z)) { at = new V3(x, 0, z); break; } }
  // a bot body, kept out of the enemy list: enemies can't hit it and your bullets pass it by
  const b = new Bot(A.body, at, { puppet: true });
  b.mats[0].color.set(A.color); b.visorMat?.emissive.set(0x7dffe0); b.group.userData.bot = null; b.bar.visible = b.mark.visible = false;
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.28, .035, 8, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7dffe0).multiplyScalar(2) }));
  halo.rotation.x = Math.PI / 2; halo.position.y = 2.55; b.group.add(halo);
  b.net = { x: at.x, z: at.z, yaw: pl.yaw + Math.PI, st: 'patrol', hp: b.hp };
  allies.push({ kind, b, life: A.life * boost, cd: rand(.2, .6), think: 0, target: null, path: null, pi: 0, side: allies.length % 2 ? 1 : -1 });
  beam(new V3(at.x, 0, at.z), new V3(at.x, 6, at.z), 0x7dffe0, .5, .7);
}
function removeAlly(i, fx = true) { const a = allies[i]; if (fx) { beam(a.b.pos.clone(), a.b.pos.clone().setY(6), 0x7dffe0, .4, .5); sparks(a.b.center(), 0x7dffe0, 14, 4); } a.b.remove(); allies.splice(i, 1); }
export function clearAllies() { while (allies.length) removeAlly(0, false); }
export function updateAllies(dt) {
  const pl = hctx.player;
  for (let i = allies.length - 1; i >= 0; i--) {
    const a = allies[i], A = ALLY[a.kind], b = a.b, N = b.net;
    if ((a.life -= dt) <= 0) { removeAlly(i); continue; }
    const eye = b.eye();
    if ((a.think -= dt) <= 0) { // pick the nearest enemy it can see, and where to walk
      a.think = rand(.25, .4);
      let best = null, bd = A.range;
      for (const e of bots) if (e.alive) { const c = e.center(), d = c.distanceTo(eye); if (d < bd && lineOfSight(eye, c)) { bd = d; best = e; } }
      a.target = best;
      const far = Math.hypot(pl.pos.x - b.pos.x, pl.pos.z - b.pos.z);
      if (far > 45) { N.x = b.pos.x = pl.pos.x + rand(-2, 2); N.z = b.pos.z = pl.pos.z + rand(-2, 2); a.path = null; } // lost you: warp back
      else if (!best && far > 4.5) { a.path = world.nav.findPath(b.pos, pl.pos); a.pi = 0; }
      else if (best && bd > 16) { a.path = world.nav.findPath(b.pos, best.pos); a.pi = 0; }
      else a.path = null;
    }
    let step = A.speed * dt;
    while (a.path && a.pi < a.path.length && step > 0) {
      const w = a.path[a.pi], dx = w.x - N.x, dz = w.z - N.z, d = Math.hypot(dx, dz);
      if (d < .6) { a.pi++; continue; }
      const m = Math.min(step, d); N.x += dx / d * m; N.z += dz / d * m; step = 0; N.yaw = Math.atan2(dx, dz);
    }
    const t = a.target;
    if (t && t.alive) {
      const c = t.center(); N.yaw = Math.atan2(c.x - b.pos.x, c.z - b.pos.z); N.st = 'engage';
      if ((a.cd -= dt) <= 0) {
        a.cd = A.rate * rand(.85, 1.25);
        const from = b.muzzle ? b.muzzle.getWorldPosition(new V3()) : eye, to = c.clone().add(new V3(rand(-.25, .25), rand(-.25, .35), rand(-.25, .25)));
        if (lineOfSight(from, c)) { tracer(from, to, 0x7dffe0, .08); flashLight(from, 0x7dffe0, 6, 5, .05); hctx.damage(t, A.dmg, to, to.clone().sub(from).normalize(), A.name); at3(from, () => SND.turret()); }
      }
    } else N.st = 'patrol';
    puppetStep(b, dt);
    const gy = groundAt(b.pos.x, b.pos.z, .3, .5, .5); if (gy > 0) b.group.position.y = gy;
    if (a.life < 5) b.group.visible = Math.sin(a.life * 18) > -.3;
  }
}
