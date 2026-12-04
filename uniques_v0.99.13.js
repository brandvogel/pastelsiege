// Unique weapons, unique gear, armour suits and treasure chest loot. Plain data and rules (no 3D), so tests can load it.

// ---------- armour suits (Buy menu > Armour) ----------
// Bought during a run and kept until it ends; you wear one at a time. dr = damage you shrug off, plate = armour points
// it fills when you buy it, speed = move speed change, blast = extra cut to explosion damage, regen = HP per second,
// thorns = share of damage thrown back at a close attacker, melee = melee damage bonus, stamina = faster refill,
// unique = can't be bought until you've unlocked it (see how / stat / goal, or find it in a chest: chestOnly).
export const ARMOUR = [
  { id: 'padded', name: 'Padded Jacket', icon: '🧥', price: 350, dr: .1, plate: 50, speed: 0, desc: 'Cheap and comfy. A bit less damage and some plate.' },
  { id: 'scout', name: 'Scout Weave', icon: '🪶', price: 600, dr: .06, plate: 25, speed: .08, desc: 'Light weave that lets you run.' },
  { id: 'runner', name: 'Courier Kit', icon: '👟', price: 900, dr: .04, plate: 25, speed: .12, stamina: .5, desc: 'The fastest suit. Stamina comes back 50% quicker.' },
  { id: 'hazmat', name: 'Hazard Suit', icon: '☣', price: 1200, dr: .08, plate: 60, speed: 0, blast: .55, desc: 'Explosions barely tickle.' },
  { id: 'ceramic', name: 'Ceramic Rig', icon: '🛡', price: 1400, dr: .18, plate: 150, speed: -.03, desc: 'Heaps of plate for the price.' },
  { id: 'thorn', name: 'Bramble Mail', icon: '🌵', price: 1600, dr: .12, plate: 75, speed: -.02, thorns: .5, desc: 'Bots that hit you from close by get hurt back.' },
  { id: 'riot', name: 'Riot Plate', icon: '⛨', price: 1900, dr: .28, plate: 100, speed: -.08, blast: .25, desc: 'Slow, but you can stand in the thick of it.' },
  { id: 'medic', name: 'Medic Harness', icon: '✚', price: 2200, dr: .08, plate: 50, speed: 0, regen: 2, desc: 'Slowly patches you up while you fight.' },
  { id: 'brawler', name: 'Bruiser Harness', icon: '🥊', price: 2400, dr: .15, plate: 75, speed: .04, melee: .4, desc: 'Made for melee: +40% melee damage.' },
  { id: 'exo', name: 'Titan Exo-Frame', icon: '🤖', price: 5500, dr: .35, plate: 200, speed: -.04, blast: .3, melee: .25, unique: true, stat: 'titans', goal: 1, how: 'Beat a Titan', desc: 'Salvaged Titan plating on a powered frame.' },
  { id: 'prism', name: 'Prism Aegis', icon: '💎', price: 4000, dr: .24, plate: 125, speed: .06, regen: 1.5, thorns: .3, unique: true, chestOnly: true, how: 'Only found in a treasure chest', desc: 'A little of everything, in crystal.' },
];

// ---------- unique gear (Buy menu > Unique gear) ----------
// active gear uses charges and is set off with the gadget key; passive gear works for the rest of the run once bought.
export const UGEAR = [
  { id: 'beacon', name: 'Squad Beacon', icon: '📡', price: 2200, active: true, max: 3, stat: 'kills', goal: 100, how: 'Get 100 kills', desc: 'Summons 2 friendly bots that fight on your team for 35 seconds.' },
  { id: 'captain', name: "Captain's Whistle", icon: '📯', price: 3800, active: true, max: 2, stat: 'wardens', goal: 3, how: 'Beat 3 floor bosses', desc: 'Summons a heavy Captain bot with a hard-hitting cannon for 50 seconds.' },
  { id: 'winter', name: 'Pocket Winter', icon: '❄', price: 1800, active: true, max: 3, stat: 'doors', goal: 12, how: 'Go through 12 elevator doors', desc: 'Freezes every bot within 22 m for 4.5 seconds. Bosses are only slowed.' },
  { id: 'compass', name: 'Treasure Compass', icon: '🧭', price: 1200, max: 1, stat: 'chests', goal: 1, how: 'Open a treasure chest', desc: 'Shows unopened chests on your minimap for the rest of the run.' },
  { id: 'coin', name: 'Lucky Coin', icon: '🪙', price: 3000, max: 1, stat: 'earned', goal: 150000, how: 'Earn $150,000 in total', desc: '+25% cash from everything for the rest of the run.' },
  { id: 'phoenix', name: 'Phoenix Charm', icon: '🔥', price: 4500, max: 1, chestOnly: true, how: 'Only found in a treasure chest', desc: 'The next time you would die, you get back up at half health.' },
];
export const ugearById = id => UGEAR.find(g => g.id === id);
export const armourById = id => ARMOUR.find(a => a.id === id);

// ---------- unlocking ----------
// A unique thing is yours to buy once you've earned it (a lifetime stat) or found it in a chest (saved in prog.found).
export function unlocked(item, prog) {
  if (!item.unique && !item.stat && !item.chestOnly) return true;
  if (prog?.found?.[item.id]) return true;
  return !!item.stat && (prog?.life?.[item.stat] || 0) >= item.goal;
}
export const unlockText = (item, prog) => item.stat ? `${item.how} (${Math.min(prog?.life?.[item.stat] || 0, item.goal).toLocaleString()} / ${item.goal.toLocaleString()}) or find it in a chest` : item.how;
// every unique thing there is, as { kind, item }. weapons: the weapon list (passed in, to keep this file import-free)
export const uniquePool = weapons => [
  ...weapons.filter(w => w.unique).map(item => ({ kind: 'weapon', item })),
  ...UGEAR.map(item => ({ kind: 'gear', item })),
  ...ARMOUR.filter(a => a.unique).map(item => ({ kind: 'armour', item })),
];

// ---------- chests ----------
// What a chest holds. Unique finds favour things you haven't unlocked yet.
export const CHEST_ODDS = { ammo: .36, health: .34, unique: .3 };
export function rollChest(prog, weapons, rnd = Math.random) {
  const x = rnd();
  if (x < CHEST_ODDS.ammo) return { kind: 'ammo' };
  if (x < CHEST_ODDS.ammo + CHEST_ODDS.health) return { kind: 'health' };
  const all = uniquePool(weapons), locked = all.filter(u => !unlocked(u.item, prog)), pool = locked.length ? locked : all;
  const u = pool[Math.floor(rnd() * pool.length)];
  return { kind: 'unique', what: u.kind, id: u.item.id, name: u.item.name, fresh: locked.length > 0 };
}
