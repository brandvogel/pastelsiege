import test from 'node:test';
import assert from 'node:assert/strict';

import { WEAPONS } from '../weapons_v0.99.13.js';
import { ATTACH, compatible, computeWeapon, slotsFor } from '../attachments_v0.99.13.js';
import { ARMOUR, UGEAR, unlocked, uniquePool, rollChest } from '../uniques_v0.99.13.js';
import { generateMap, makeBuilder, MAP_NAMES, seedFor } from '../mapgen_v0.99.13.js';
import { story } from '../champion_v0.99.13.js';
import { setBinds, bindIn, keyOf } from '../controls_v0.99.13.js';

const uniques = uniquePool(WEAPONS);

test('every unique item has its own id and a way to get it', () => {
  const ids = uniques.map(u => u.item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const { item } of uniques) {
    assert.ok(item.how, `${item.id} says how to get it`);
    assert.ok(item.chestOnly || (item.stat && item.goal > 0), `${item.id} can be earned or found`);
    assert.ok(!unlocked(item, { life: {}, found: {} }), `${item.id} starts locked`);
    assert.ok(unlocked(item, { found: { [item.id]: 1 } }), `${item.id} stays unlocked once found`);
    if (item.stat) assert.ok(unlocked(item, { life: { [item.stat]: item.goal } }), `${item.id} unlocks when earned`);
  }
});

test('armour and gear numbers are sane', () => {
  for (const a of ARMOUR) { assert.ok(a.dr > 0 && a.dr < .5, a.id); assert.ok(a.plate > 0 && a.price > 0, a.id); }
  for (const g of UGEAR) assert.ok(g.price > 0 && g.max >= 1, g.id);
});

test('chests give ammo, health or something unique, favouring locked finds', () => {
  assert.equal(rollChest({}, WEAPONS, () => 0).kind, 'ammo');
  assert.equal(rollChest({}, WEAPONS, () => .5).kind, 'health');
  const all = Object.fromEntries(uniques.map(u => [u.item.id, 1])), last = uniques.at(-1).item.id;
  delete all[last];
  const got = rollChest({ found: all }, WEAPONS, () => .99);
  assert.deepEqual([got.kind, got.id, got.fresh], ['unique', last, true]);
});

test('melee weapons take attachments that change them', () => {
  const melee = WEAPONS.filter(w => w.melee);
  assert.ok(melee.length >= 18);
  for (const w of melee) {
    assert.deepEqual(slotsFor(w), ['edge', 'haft', 'wrap', 'core'], w.id);
    for (const a of ATTACH.filter(x => compatible(x, w))) {
      const c = computeWeapon(w, { [a.slot]: a.id });
      for (const k of ['dmg', 'rpm', 'reach', 'arc', 'cleave', 'mobility', 'wt']) assert.ok(Number.isFinite(c[k]), `${w.id} + ${a.id}: ${k}`);
    }
  }
  const long = computeWeapon(WEAPONS.find(w => w.id === 'knife'), { haft: 'longhaft', core: 'voltcore' });
  assert.ok(long.reach > 2.4); assert.deepEqual(long.attMuts, ['arc']);
});

test('guns never take melee parts', () => {
  for (const w of WEAPONS.filter(w => !w.melee)) assert.ok(!slotsFor(w).some(s => ['edge', 'haft', 'wrap', 'core'].includes(s)), w.id);
});

test('chests are rare, deterministic and never buried in a wall', () => {
  let floors = 0; const N = 400;
  for (let s = 1; s <= N; s++) {
    const def = generateMap(1 + s % 6, s * 7919), B = makeBuilder(def.seed + 1); def.build(B);
    const again = generateMap(1 + s % 6, s * 7919), B2 = makeBuilder(again.seed + 1); again.build(B2);
    assert.deepEqual(def.chests, again.chests);
    assert.ok(def.chests.length <= 2);
    if (def.chests.length) floors++;
    for (const c of def.chests) assert.ok(!B.boxes.some(b => b.y0 < c.y + .6 && b.h > c.y + .1 && Math.abs(c.x - b.x) < b.w / 2 + .3 && Math.abs(c.z - b.z) < b.d / 2 + .2), `chest inside a box on ${def.name} ${def.seed}`);
  }
  assert.ok(floors > N * .1 && floors < N * .4, `chests on ${floors} of ${N} floors`);
});

test('the staff map picker can find every map type', () => {
  for (const n of MAP_NAMES) { const seed = seedFor(n, 4); assert.ok(seed != null, n); assert.equal(generateMap(4, seed).name, n); }
});

test('the champion page tells runs oldest first and finds the record', () => {
  const S = story([{ score: 50, floor: 2, kills: 4, at: 2 }, { score: 90, floor: 6, kills: 3, at: 1 }, { score: 0 }]);
  assert.deepEqual(S.list.map(r => r.score), [90, 50]);
  assert.deepEqual([S.best, S.floor, S.kills, S.total], [90, 6, 4, 140]);
});

test('the new gadget key never steals a key you had rebound', () => {
  setBinds({ jump: 'KeyZ' }); assert.equal(bindIn('KeyZ'), 'Space'); assert.equal(keyOf('gadget'), '');
  setBinds({}); assert.equal(bindIn('KeyZ'), 'KeyZ');
});
