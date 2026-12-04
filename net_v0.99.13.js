// Play with friends: one player hosts, up to 4 friends join with a short code. PeerJS (free) introduces the laptops
// to each other; after that they talk directly. The host is the hub: friends send their position to the host, and the
// host passes everyone's on to everyone else. Co-op runs (shared bots, waves and floors) are built on top in the game file.
// Everyone's character look (shirt, pants, visor, hat, back item, name tag) travels with their name.
import { THREE, scene, tracer, uiFont } from './world_v0.99.13.js';

const PEER_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX = 'pastelsiege-p1-';            // keeps our codes apart from other games on the same free server
const WORDS = ['PINK', 'MINT', 'PEACH', 'LILAC', 'SKY', 'LEMON', 'CORAL', 'SAGE', 'BERRY', 'CREAM'];
const COLS = [0xff8fab, 0x7bd8b5, 0x8fb8ff, 0xffc86b, 0xc49bff];
const MAX = 5, SEND_HZ = 15;
// Backup relay (a small server on the homelab, see relay/README.md): when a direct connection is blocked (school wifi), messages go
// through it instead, over a normal secure web connection. Blank = no relay, direct connections only.
// The same relay under two names: brandvogel.com isn't blocked by school and work filters the way the newer
// pastelsiege.com is. Tried in order; the one that worked is tried first next time.
const RELAY_URLS = ['wss://relay.brandvogel.com'], RELAY_URL = RELAY_URLS[0];

// ---------- character looks ----------
// The looks and the character model live in avatar_v*.js; they are passed on from here for the game file.
export { LOOK, DEFAULT_LOOK, cleanLook, tintRainbow, buildAvatar, lookColors } from './avatar_v0.99.13.js';
import { cleanLook, tintRainbow, buildAvatar, pick, DEFAULT_LOOK } from './avatar_v0.99.13.js';
const lookKey = l => Object.values(cleanLook(l)).join('|');
const disposeGroup = g => g.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose?.(); } });

export const net = { on: false, host: false, code: '', id: '', name: '', col: COLS[0], look: { ...DEFAULT_LOOK }, status: '', peers: new Map(), quiet: false, onGo: null, onChange: null, onMsg: null, onJoin: null };
let peer = null, hostConn = null, sendT = 0, attempt = 0; // attempt goes up every time a connection is dropped
const V3 = THREE.Vector3;

const changed = () => { try { net.onChange?.(); } catch (e) { } };
const setStatus = s => { net.status = s; changed(); };
// a quiet room (a solo run that admins may drop into) shows no status messages until someone joins
const hostStatus = s => net.quiet && !net.peers.size ? changed() : setStatus(s);
const clean = s => String(s || 'Player').replace(/[<>&"]/g, '').slice(0, 14) || 'Player';
// your look changed: tell everyone (friends tell the host, and the host passes it on in the player list)
export function setLook(l) { net.look = cleanLook(l); if (!net.on) return; if (net.host) roster(); else send(hostConn, { t: 'look', look: net.look }); }

function loadLib() {
  if (window.Peer) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = PEER_URL; s.onload = () => res();
    s.onerror = () => rej(new Error('Could not load the multiplayer library. Check you are online, and play on your own website (it does not work in the preview).'));
    document.head.appendChild(s);
  });
}
const errText = e => ({
  'peer-unavailable': 'No game with that code. Check the code, and that the host is still on the Friends screen.',
  'unavailable-id': 'That code is taken, trying another…',
  'network': 'Lost the connection to the matchmaking server.',
  'browser-incompatible': 'This browser can not do multiplayer. Try Chrome, Edge or Safari.',
  'server-error': 'The free matchmaking server is busy. Try again in a minute.',
}[e?.type] || e?.message || 'Something went wrong.');

// ---------- backup relay ----------
// The relay looks like one more way to connect: a relay friend is an object with the same open / send / close / on()
// as a direct PeerJS connection, so everything above and below treats them the same.
let relay = null; const rconns = new Map();
let relayFirst = 0;
function relayOpen(onMsg) {
  const urls = [...RELAY_URLS.slice(relayFirst), ...RELAY_URLS.slice(0, relayFirst)];
  const one = (url, wait) => new Promise((res, rej) => {
    let ws; try { ws = new WebSocket(url); } catch (e) { return rej(e); }
    const t = setTimeout(() => { try { ws.close(); } catch (e) { } rej(new Error('relay timeout')); }, wait);
    ws.onopen = () => { clearTimeout(t); res(ws); };
    ws.onerror = () => { clearTimeout(t); rej(new Error('relay unreachable')); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m && typeof m === 'object') onMsg(m); };
  });
  return (async () => {
    if (!urls.length) throw new Error('no relay');
    for (let i = 0; i < urls.length; i++) {
      try { const ws = await one(urls[i], i < urls.length - 1 ? 5000 : 8000); relayFirst = RELAY_URLS.indexOf(urls[i]); return ws; }
      catch (e) { if (i === urls.length - 1) throw e; }
    }
  })();
}
const rsend = m => { try { if (relay?.readyState === 1) relay.send(JSON.stringify(m)); } catch (e) { } };
function fakeConn(peerId, sendFn, closeFn) {
  const h = {}, c = { peer: peerId, open: true, relay: true, send: sendFn, close: () => { if (!c.open) return; c.open = false; closeFn(); }, on: (ev, fn) => { h[ev] = fn; }, fire: (ev, x) => h[ev]?.(x) };
  return c;
}
// host side: keep a room open on the relay under the same code, so blocked friends can still get in
async function relayHost(code, key, name) {
  const mine = attempt;
  try {
    const ws = await relayOpen(m => {
      if (m.r === 'ok') { if (!net.on) Object.assign(net, { on: true, host: true, code, col: COLS[0] }); hostStatus(`Hosting. Tell your friends the code ${code}`); }
      else if (m.r === 'taken') { if (!net.on) host(name, net.quiet); else setTimeout(() => { try { ws.close(); } catch (e) { } }, 2000); } // our old room is still there after a dropped connection: try again until it's gone
      else if (m.r === 'conn') {
        const c = fakeConn('r' + m.id, d => rsend({ r: 'to', id: m.id, d }), () => rsend({ r: 'kick', id: m.id }));
        rconns.set(m.id, c); if (net.peers.size >= MAX - 1) { c.send({ t: 'full' }); setTimeout(() => c.close(), 400); }
      }
      else if (m.r === 'from') { const c = rconns.get(m.id); if (c) onData(m.d, c); }
      else if (m.r === 'left') { const c = rconns.get(m.id); if (c) { c.open = false; rconns.delete(m.id); drop(c.peer); } }
    });
    if (mine !== attempt) { try { ws.close(); } catch (e) { } return; } // left or re-hosted while it was connecting
    relay = ws;
    ws.onclose = () => {
      if (relay === ws) relay = null;
      for (const c of rconns.values()) { c.open = false; drop(c.peer); } rconns.clear();
      if (mine === attempt && net.on && net.host) setTimeout(() => { if (mine === attempt && !relay) relayHost(code, key, name); }, 3000); // dropped: open the room again
    };
    rsend({ r: 'host', code: key });
  } catch (e) { if (mine === attempt && net.on && net.host) setTimeout(() => { if (mine === attempt && !relay) relayHost(code, key, name); }, 10000); }
}
// friend side: the normal way in. Returns true if it got in, 'none' / 'full', or false if the relay can't be reached.
async function relayJoin(code, key) {
  return new Promise(async res => {
    let done = false; const finish = v => { if (!done) { done = true; res(v); } };
    try {
      relay = await relayOpen(m => {
        if (m.r === 'ok') {
          try { peer?.destroy(); } catch (e) { } peer = null;
          const c = hostConn = fakeConn('host', d => rsend({ r: 'd', d }), () => { try { relay?.close(); } catch (e) { } });
          Object.assign(net, { on: true, host: false, code: String(code).toUpperCase() }); send(c, { t: 'hello', name: net.name, look: net.look, admin: net.asAdmin });
          setStatus(`Joined ${net.code}. Waiting for the host to start…`); finish(true);
        }
        else if (m.r === 'none' || m.r === 'full') { try { relay?.close(); } catch (e) { } finish(m.r); }
        else if (m.r === 'd' && hostConn?.relay) onData(m.d, hostConn);
        else if (m.r === 'closed' && net.on) { leave(true, true); setStatus('The host left the game.'); }
      });
      relay.onclose = () => { relay = null; if (net.on && hostConn?.relay) { leave(true, true); setStatus('Lost the connection to the game.'); } finish(false); };
      rsend({ r: 'join', code: key });
      setTimeout(() => { if (!done) { try { relay?.close(); } catch (e) { } finish(false); } }, 8000);
    } catch (e) { relay = null; finish(false); }
  });
}

// ---------- hosting ----------
// quiet: a solo run hosts a hidden room, so an admin can join it from the ADMIN page (the player is told when they do)
export async function host(name, quiet = false) {
  leave(true); net.quiet = quiet; hostStatus('Starting…');
  const code = WORDS[Math.floor(Math.random() * WORDS.length)] + '-' + (10 + Math.floor(Math.random() * 90)), key = code.replace('-', '').toLowerCase();
  net.name = clean(name); net.id = PREFIX + key;
  relayHost(code, key, name); // the relay room opens alongside the direct one (if there is a relay)
  const mine = attempt;
  try { await loadLib(); } catch (e) { if (mine === attempt && !RELAY_URL) hostStatus(e.message); return; } // blocked library: the relay alone can still host
  if (mine !== attempt) return;
  peer = new window.Peer(PREFIX + key);
  peer.on('open', id => { Object.assign(net, { on: true, host: true, code, id, col: COLS[0] }); hostStatus(`Hosting. Tell your friends the code ${code}`); });
  peer.on('connection', c => {
    c.on('open', () => { if (net.peers.size >= MAX - 1) { c.send({ t: 'full' }); setTimeout(() => c.close(), 400); } });
    c.on('data', d => onData(d, c));
    c.on('close', () => drop(c.peer)); c.on('error', () => drop(c.peer));
  });
  peer.on('error', e => { if (e.type === 'unavailable-id') return host(name, quiet); if (relay && net.on) return; hostStatus(errText(e)); if (!net.on && !relay) leave(true, true); }); // keep the message on screen
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
}
function roster() {
  const list = [{ id: net.id, name: net.name, col: net.col, look: net.look }, ...[...net.peers.values()].map(p => ({ id: p.id, name: p.name, col: p.col, look: p.look }))];
  for (const p of net.peers.values()) send(p.conn, { t: 'roster', list });
  changed();
}
function drop(id) {
  const p = net.peers.get(id); if (!p) return;
  removeAvatar(p); net.peers.delete(id);
  if (net.host) { roster(); hostStatus(`${p.name} left. Code ${net.code}`); }
}

// ---------- joining ----------
// Through the relay first: it gets in straight away, even on school or work Wi-Fi. A direct connection is only the
// backup, for when the relay can't be reached or doesn't know the game (a host on an old version of the game).
export async function join(code, name, admin = false) {
  leave(true); net.asAdmin = !!admin;
  const key = String(code || '').replace(/[^a-z0-9]/gi, '').toLowerCase(); if (!key) return setStatus('Type the code your friend gave you.');
  setStatus('Connecting…'); net.name = clean(name);
  const mine = attempt;
  let relayAnswer = false;
  if (RELAY_URL) {
    relayAnswer = await relayJoin(code, key);
    if (relayAnswer === 'none' && mine === attempt) { await new Promise(r => setTimeout(r, 3000)); if (mine === attempt) relayAnswer = await relayJoin(code, key); } // the host may be reconnecting
    if (relayAnswer === true || mine !== attempt) return;
    if (relayAnswer === 'full') { leave(true, true); return setStatus('That game is full (5 players max).'); }
  }
  const fail = why => { if (net.on || mine !== attempt) return; leave(true, true); setStatus(relayAnswer === 'none' ? errText({ type: 'peer-unavailable' }) : why); };
  try { await loadLib(); } catch (e) { return fail(RELAY_URL ? 'Could not reach the game. Check your internet and try again.' : e.message); }
  if (mine !== attempt) return;
  peer = new window.Peer();
  const slow = setTimeout(() => fail('Could not reach the host. Their Wi-Fi (or yours) might block connections.'), 10000);
  peer.on('open', myId => {
    if (mine !== attempt) return; net.id = myId;
    const c = hostConn = peer.connect(PREFIX + key);
    c.on('open', () => { if (mine !== attempt) return c.close(); clearTimeout(slow); Object.assign(net, { on: true, host: false, code: String(code).toUpperCase() }); send(c, { t: 'hello', name: net.name, look: net.look, admin: net.asAdmin }); setStatus(`Joined ${net.code}. Waiting for the host to start…`); });
    c.on('data', d => onData(d, c));
    c.on('close', () => { if (net.on && hostConn === c) { leave(true, true); setStatus('The host left the game.'); } });
  });
  peer.on('error', e => { if (net.on) return; clearTimeout(slow); fail(errText(e)); });
}

// ---------- messages ----------
function send(c, d) { try { if (c?.open) c.send(d); } catch (e) { } }
function toAll(d, except) { for (const p of net.peers.values()) if (p.id !== except) send(p.conn, d); }
function onData(d, c) {
  if (!d || typeof d !== 'object') return;
  if (net.host) {
    const id = c.peer;
    if (d.t === 'hello') {
      if (net.peers.has(id)) return; // already in
      if (net.peers.size >= MAX - 1) return;
      const used = new Set([net.col, ...[...net.peers.values()].map(p => p.col)]), col = COLS.find(x => !used.has(x)) ?? COLS[1];
      net.peers.set(id, { id, name: clean(d.name), col, look: cleanLook(d.look), conn: c, st: null });
      send(c, { t: 'welcome', col, id }); roster(); setStatus(`${clean(d.name)} joined! Code ${net.code}`);
      try { net.onJoin?.(id, clean(d.name), !!d.admin); } catch (e) { console.warn('co-op join', e); }
      return;
    }
    const p = net.peers.get(id); if (!p) return;
    d.id = id;
    if (d.t === 'st') { if (!cleanState(d)) return; p.st = d; p.seen = performance.now(); snap(p, d); toAll(d, id); }
    else if (d.t === 'shot') { showShot(d); toAll(d, id); }
    else if (d.t === 'look') { p.look = cleanLook(d.look); roster(); }
    else if (d.t === 'chat') { const now = performance.now(); if (now - (p.chatT || 0) < 800) return; p.chatT = now; hostChat(id, p.name, p.col, d.x, p.conn); } // at most one message a second each
    else { try { net.onMsg?.(d, id); } catch (e) { console.warn('co-op', e); } }
  } else {
    if (d.t === 'welcome') { net.col = cleanCol(d.col); if (typeof d.id === 'string') net.id = d.id; }
    else if (d.t === 'roster') {
      if (!Array.isArray(d.list)) return;
      const keep = new Set(d.list.map(x => x.id));
      for (const [id, p] of net.peers) if (!keep.has(id)) { removeAvatar(p); net.peers.delete(id); }
      for (const x of d.list) if (x.id !== net.id) { const p = net.peers.get(x.id), look = cleanLook(x.look); const col = cleanCol(x.col); if (p) { p.name = clean(x.name); p.col = col; p.look = look; } else net.peers.set(x.id, { id: x.id, name: clean(x.name), col, look, st: null }); }
      changed();
    }
    else if (d.t === 'st') { const p = net.peers.get(d.id); if (p && cleanState(d)) { p.st = d; p.seen = performance.now(); snap(p, d); } }
    else if (d.t === 'shot') showShot(d);
    else if (d.t === 'go') { try { net.onGo?.(d.mode); } catch (e) { } }
    else if (d.t === 'full') { leave(true, true); setStatus('That game is full (5 players max).'); }
    else if (d.t === 'chat') { const x = cleanChat(d.x); if (x) try { net.onChat?.({ id: d.id, n: clean(d.n), c: d.c, x }); } catch (e) { } }
    else if (d.t === 'chatno') { try { net.onChat?.({ sys: true, x: 'You are muted, so your message was not sent.' }); } catch (e) { } }
    else { try { net.onMsg?.(d, null); } catch (e) { console.warn('co-op', e); } }
  }
}
const cleanCol = c => Number.isInteger(c) && c >= 0 && c <= 0xffffff ? c : COLS[0];
// a player's position report: junk from a modded game must not reach the renderer (false = drop the message)
function cleanState(d) {
  if (!Array.isArray(d.p) || d.p.length !== 3 || !d.p.every(Number.isFinite)) return false;
  d.hp = Math.max(0, Math.min(300, +d.hp || 0)); d.mh = Math.max(1, Math.min(300, +d.mh || 100));
  for (const k of ['yaw', 'pitch', 'c', 'rv']) d[k] = Number.isFinite(d[k]) ? d[k] : 0;
  return true;
}
// host only: everyone starts the same mode at once
export function go(mode) { if (net.on && net.host) toAll({ t: 'go', mode }); }
// co-op game messages: the host talks to everyone (or one friend), friends talk to the host
export function toFriends(d) { if (net.on && net.host) toAll(d); }
export function toFriend(id, d) { const p = net.peers.get(id); if (p) send(p.conn, d); }
export function toHost(d) { if (net.on && !net.host) send(hostConn, d); }
export const isGuest = () => net.on && !net.host, isHost = () => net.on && net.host;

// ---------- chat ----------
// Messages go through the host like everything else. The host drops messages from anyone a moderator has muted
// (net.isMuted asks the database), then sends the rest to everyone, including back to whoever wrote it.
const cleanChat = x => String(x ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
async function hostChat(id, name, col, x, conn) {
  x = cleanChat(x); if (!x) return;
  let muted = false; try { muted = !!(await net.isMuted?.(name)); } catch (e) { }
  if (muted) { if (conn) send(conn, { t: 'chatno' }); return; }
  const m = { t: 'chat', id, n: name, c: col, x };
  toAll(m); try { net.onChat?.(m); } catch (e) { }
}
export function chat(x) {
  x = cleanChat(x); if (!x || !net.on) return;
  if (net.host) hostChat(net.id, net.name, net.col, x); else send(hostConn, { t: 'chat', x });
}

export function leave(quiet = false, keepStatus = false) {
  attempt++;
  for (const p of net.peers.values()) removeAvatar(p);
  net.peers.clear(); net.on = false; net.host = false; net.quiet = false; net.code = '';
  try { hostConn?.close(); } catch (e) { } try { peer?.destroy(); } catch (e) { } try { relay?.close(); } catch (e) { } relay = null; rconns.clear();
  peer = hostConn = null;
  if (!keepStatus) net.status = quiet ? '' : 'Left the game.';
  changed();
}
// the other players as the host last heard them (for the bots to target)
export const peerStates = () => [...net.peers.values()].filter(p => p.st && performance.now() - (p.seen || 0) < 3000).map(p => ({ id: p.id, name: p.name, col: p.col, st: p.st }));
// PvP: the other players you can see right now (on your map, not down), where their avatar stands
export const targets = () => [...net.peers.values()].filter(p => p.st && p.av?.g?.visible && !p.st.dn && p.st.hp > 0).map(p => ({ id: p.id, pos: p.av.g.position, c: p.st.c || 0 }));
export const nameOf = id => id === net.id ? net.name : net.peers.get(id)?.name || 'someone';
export const players = () => [{ id: net.id, name: net.name, col: net.col, look: net.look, me: true }, ...[...net.peers.values()].map(p => ({ id: p.id, name: p.name, col: p.col, look: p.look }))];

// ---------- other players: smooth playback ----------
// Positions arrive about 15 times a second, a little unevenly. Each player is drawn a short moment in the past
// (DELAY), moving in a straight line between the two updates on either side of that moment, so they glide instead
// of lurching after every message. Their walking speed comes from those updates too, so the legs keep an even step.
const DELAY = 120, KEEP = 1500;
function snap(p, d) {
  const now = performance.now(), ts = Number.isFinite(d.ts) ? d.ts : now; // older games send no time: use when it came in
  const b = p.buf || (p.buf = []);
  if (b.length && ts <= b[b.length - 1].t) { if (ts < b[b.length - 1].t - 2000) b.length = 0; else return; } // out of order (or their clock restarted)
  // their clock vs ours: the smallest gap seen is the one with the least network delay; it creeps up if the delay grows
  const off = now - ts; p.off = p.off == null || off < p.off ? off : p.off + (off - p.off) * .02;
  b.push({ t: ts, x: d.p[0], y: d.p[1], z: d.p[2], yaw: d.yaw, pitch: d.pitch, c: d.c });
  while (b.length > 2 && b[1].t < ts - KEEP) b.shift();
}
// where a player was at time t (their clock), and how fast they were going
function sample(b, t, out) {
  let i = b.length - 1; while (i > 0 && b[i - 1].t > t) i--;
  const B = b[i], A = b[Math.max(0, i - 1)];
  if (A === B || B.t <= A.t) { Object.assign(out, B); out.vx = out.vy = out.vz = 0; return out; }
  const span = B.t - A.t, jump = Math.hypot(B.x - A.x, B.z - A.z) > 8; // a teleport (a new floor, a respawn): don't slide across
  let k = (t - A.t) / span; k = jump ? (k < 1 ? 0 : 1) : Math.max(0, Math.min(k, 1 + Math.min(120, span) / span)); // past the newest: carry on for up to 120 ms
  const lp = (a, c) => a + (c - a) * k;
  out.x = lp(A.x, B.x); out.y = lp(A.y, B.y); out.z = lp(A.z, B.z); out.c = lp(A.c, B.c); out.pitch = lp(A.pitch, B.pitch);
  out.yaw = lerpAngle(A.yaw, B.yaw, Math.min(k, 1));
  const sec = span / 1000; out.vx = jump ? 0 : (B.x - A.x) / sec; out.vy = jump ? 0 : (B.y - A.y) / sec; out.vz = jump ? 0 : (B.z - A.z) / sec;
  return out;
}
const cur = {};

// ---------- every frame ----------
// me: { map, x, y, z, yaw, pitch, crouch, hp } (map is null when you're not in a game)
export function tick(dt, me) {
  if (!net.on) return;
  if ((sendT += dt) >= 1 / SEND_HZ) {
    sendT = 0;
    const d = { t: 'st', id: net.id, map: me.map, p: [+me.x.toFixed(2), +me.y.toFixed(2), +me.z.toFixed(2)], yaw: +me.yaw.toFixed(3), pitch: +me.pitch.toFixed(3), c: +me.crouch.toFixed(2), hp: Math.round(me.hp), mh: Math.round(me.maxHp || 100), dn: me.down ? 1 : 0, rv: me.rv ? +me.rv.toFixed(2) : 0, ts: Math.round(performance.now()) };
    if (net.host) toAll(d); else send(hostConn, d);
  }
  const now = performance.now();
  for (const p of net.peers.values()) {
    const s = p.st, show = s && me.map && s.map === me.map && now - (p.seen || 0) < 3000 && p.buf?.length;
    if (!show) { if (p.av) { p.av.g.visible = false; p.av.rev.visible = false; } continue; }
    if (p.av && p.av.key !== lookKey(p.look)) removeAvatar(p); // they changed their look
    const a = p.av || (p.av = makeAvatar(p));
    if (a.col !== p.col || a.name !== p.name) { a.col = p.col; drawTag(a, p.name, a.hpq); }
    const q = sample(p.buf, now - p.off - DELAY, cur);
    a.g.position.set(q.x, q.y, q.z); a.g.visible = true;
    a.g.rotation.y = q.yaw; a.aim.rotation.x = q.pitch;
    const dn = s.dn || s.hp <= 0;
    a.g.scale.setScalar(dn ? .6 : 1); a.g.rotation.z = s.dn ? 1.3 : 0; // knocked over while they are down
    // legs: an even stride from their ground speed; in the air (jumping, falling) the legs stop striding
    const speed = Math.hypot(q.vx, q.vz), air = Math.abs(q.vy) > 1.5;
    a.spd += (speed - a.spd) * Math.min(1, dt * 8);
    const want = air ? 0 : Math.min(1, a.spd / 4.5);
    a.amt += (want - a.amt) * Math.min(1, dt * 6);
    if (a.amt > .02) a.walk += dt * Math.min(a.spd, 9) * 1.55;
    a.pose(a.walk, a.amt, Math.max(0, Math.min(1, q.c || 0)));
    if (a.rainbow.length) tintRainbow(a.rainbow, now / 1000);
    // name tag: stays the same size on screen, a little smaller far away, with their health under the name
    const hpq = Math.round(Math.max(0, Math.min(1, s.hp / (s.mh || 100))) * 20) / 20;
    if (hpq !== a.hpq) drawTag(a, p.name, hpq);
    const dist = Math.hypot(q.x - me.x, q.y - me.y, q.z - me.z), k = Math.max(.75, Math.min(1, 12 / Math.max(dist, 1)));
    a.tag.scale.set(.44 * k, .11 * k, 1); a.tag.position.y = 2.1 - .5 * (q.c || 0);
    a.tag.material.opacity = dist > 70 ? .55 : 1;
    // downed friends: a pulsing REVIVE marker you can see through walls, filling up while someone revives them
    a.rev.visible = !!s.dn;
    if (s.dn) { const rv = Math.round((s.rv || 0) * 20) / 20; if (rv !== a.rv) drawRevive(a, rv); a.rev.position.set(a.g.position.x, a.g.position.y + 1.3 + Math.sin(now / 250) * .08, a.g.position.z); a.rev.scale.setScalar(.75 + Math.sin(now / 180) * .05); }
  }
}
export function shot(a, b, map) {
  if (!net.on) return;
  const d = { t: 'shot', id: net.id, map, a: [a.x, a.y, a.z].map(v => +v.toFixed(2)), b: [b.x, b.y, b.z].map(v => +v.toFixed(2)) };
  if (net.host) toAll(d); else send(hostConn, d);
}
let curMap = null;
export function setMap(m) { curMap = m; }
const shotPoint = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
function showShot(d) {
  if (typeof d.map !== 'string' || !d.map || d.map !== curMap) return;
  if (!shotPoint(d.a) || !shotPoint(d.b)) return; // junk from a modded game must not reach the renderer
  const p = net.peers.get(d.id);
  tracer(new V3(...d.a), new V3(...d.b), p?.col ?? 0xffc46b, .06);
}

// ---------- the friend robot ----------
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
function makeAvatar(p) {
  const A = buildAvatar(p.look), { g } = A; g.visible = false; // hidden until its first update puts it where they are (instead of sliding in from the map's middle)
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, sizeAttenuation: false })); tag.position.y = 2.1; tag.renderOrder = 20; g.add(tag);
  // the revive marker lives outside the robot so it stays upright while they lie on the floor
  const rev = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true })); rev.renderOrder = 21; rev.visible = false;
  scene.add(g, rev);
  const a = { ...A, tag, rev, rv: -1, walk: 0, spd: 0, amt: 0, hpq: 1, col: p.col, name: null, key: lookKey(p.look), tagId: cleanLook(p.look).tag };
  drawTag(a, p.name, 1); return a;
}
// name above the head, with a thin health bar: it shows through walls so you can always find each other. Drawn at
// twice the size it shows, so it stays sharp.
function drawTag(a, name, hp) {
  a.name = name; a.hpq = hp;
  const c = a.tagCv || (a.tagCv = document.createElement('canvas')); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.font = `800 52px ${uiFont()}`; const w = Math.min(500, x.measureText(name).width + 56), L = (512 - w) / 2;
  x.fillStyle = 'rgba(43,45,66,.88)'; x.beginPath(); x.roundRect(L, 8, w, 112, 26); x.fill();
  x.lineWidth = 5; x.strokeStyle = 'rgba(255,250,240,.9)'; x.stroke();
  const T = pick('tag', a.tagId);
  if (T.fx === 'rainbow') { const gr = x.createLinearGradient(L, 0, L + w, 0); ['#ff8fab', '#ffc86b', '#b6ff6b', '#7ff6ff', '#c49bff'].forEach((s, i) => gr.addColorStop(i / 4, s)); x.fillStyle = gr; }
  else x.fillStyle = '#' + (T.hex || a.col).toString(16).padStart(6, '0');
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 56, w - 40);
  // health: green, then yellow, then red
  const bw = w - 56, bx = 256 - bw / 2;
  x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.roundRect(bx, 92, bw, 12, 6); x.fill();
  if (hp > 0) { x.fillStyle = hp > .5 ? '#7bd8b5' : hp > .25 ? '#f2cc8f' : '#e07a5f'; x.beginPath(); x.roundRect(bx, 92, Math.max(12, bw * hp), 12, 6); x.fill(); }
  if (!a.tag.material.map) { a.tag.material.map = new THREE.CanvasTexture(c); a.tag.material.map.colorSpace = THREE.SRGBColorSpace; a.tag.material.map.anisotropy = 4; }
  a.tag.material.map.needsUpdate = true; a.tag.material.needsUpdate = true;
}
// green cross with a ring that fills as a friend revives them
function drawRevive(a, rv) {
  a.rv = rv;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(43,45,66,.8)'; x.beginPath(); x.arc(64, 54, 40, 0, 7); x.fill();
  x.lineWidth = 8; x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(64, 54, 40, 0, 7); x.stroke();
  if (rv > 0) { x.strokeStyle = '#7bd8b5'; x.beginPath(); x.arc(64, 54, 40, -Math.PI / 2, -Math.PI / 2 + rv * Math.PI * 2); x.stroke(); }
  x.fillStyle = '#7bd8b5'; x.fillRect(56, 32, 16, 44); x.fillRect(42, 46, 44, 16);
  x.font = `900 20px ${uiFont()}`; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(rv > 0 ? `${Math.round(rv * 100)}%` : 'REVIVE', 64, 122);
  a.rev.material.map?.dispose(); a.rev.material.map = new THREE.CanvasTexture(c); a.rev.material.map.colorSpace = THREE.SRGBColorSpace; a.rev.material.needsUpdate = true;
}
function removeAvatar(p) {
  if (!p.av) return;
  scene.remove(p.av.g, p.av.rev); disposeGroup(p.av.g); p.av.tag.material.map?.dispose(); p.av.rev.material.map?.dispose(); p.av = null;
}
