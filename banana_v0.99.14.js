// The banana: at the start of every new run a big banana with "Sidney Kirk" written on it waits in front of you.
// Stand next to it and stroke it by tapping the two lean keys left-right really fast. Once a day, a full stroke
// gives a cash multiplier for the run and a spin of the wheel for a rare gun. The game owns the rewards; this file
// only builds the banana, reads the stroking and shows the wheel.
import { THREE, scene, sparks, flashLight } from './world_v0.99.14.js';
const V3 = THREE.Vector3;

export const BANANA_GUNS = ['goliath', 'rail', 'leviathan', 'thunder', 'arclance', 'bear', 'vortex', 'oracle', 'boomtube', 'saw'];
const MULS = [[1.25, 40], [1.5, 32], [2, 20], [3, 8]]; // [multiplier, weight]
export const bananaReady = (prog, today) => prog.banana !== today;
export function pickMul(rnd = Math.random) { let r = rnd() * MULS.reduce((a, m) => a + m[1], 0); for (const [m, w] of MULS) if ((r -= w) < 0) return m; return MULS[0][0]; }

// stroking: each left-right change adds GAIN, the meter drains DRAIN per second, so you need about 6 taps a second
const GAIN = .075, DRAIN = .42, REACH = 3.6;

// ---------- the 3D banana ----------
let peelTex = null;
function peelTexture() {
  if (peelTex) return peelTex;
  const W = 2048, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  // along the banana (x): green-ish near the stem, ripe yellow in the middle, browning at the flower end
  const lg = g.createLinearGradient(0, 0, W, 0);
  lg.addColorStop(0, '#6f7a2a'); lg.addColorStop(.06, '#b9b437'); lg.addColorStop(.16, '#f2d43c'); lg.addColorStop(.5, '#f7da45');
  lg.addColorStop(.86, '#efcb35'); lg.addColorStop(.95, '#a9842a'); lg.addColorStop(1, '#3b2a12');
  g.fillStyle = lg; g.fillRect(0, 0, W, H);
  // the five ridges round the banana: darker seams, lighter faces
  for (let i = 0; i < 5; i++) {
    const y = (i / 5) * H, sg = g.createLinearGradient(0, y - 30, 0, y + 30);
    sg.addColorStop(0, 'rgba(120,90,20,0)'); sg.addColorStop(.5, 'rgba(120,90,20,.35)'); sg.addColorStop(1, 'rgba(120,90,20,0)');
    g.fillStyle = sg; g.fillRect(0, y - 30, W, 60); if (i === 0) { g.save(); g.translate(0, H); g.fillRect(0, -30, W, 60); g.restore(); }
  }
  // fine lengthwise streaks
  for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${Math.random() < .5 ? '255,245,180' : '150,110,30'},${.05 + Math.random() * .08})`; g.lineWidth = 1 + Math.random() * 2; const y = Math.random() * H, x = Math.random() * W; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 80 + Math.random() * 300, y + (Math.random() - .5) * 6); g.stroke(); }
  // sugar spots: little brown freckles, a few bigger bruises
  for (let i = 0; i < 520; i++) { const x = W * (.08 + Math.random() * .86), y = Math.random() * H, r = Math.random() < .93 ? 1 + Math.random() * 3.5 : 5 + Math.random() * 9;
    g.fillStyle = `rgba(${70 + Math.random() * 40},${40 + Math.random() * 25},${10},${.35 + Math.random() * .45})`; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 7); g.fill(); }
  // the name, written on the side in black marker
  const write = (y, sx, sy) => {
    g.save(); g.translate(W * .5, y); g.scale(sx, sy);
    g.font = "bold 132px 'Permanent Marker','Marker Felt','Comic Sans MS',cursive"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(25,18,10,.92)'; g.rotate(-.025); g.fillText('SIDNEY KIRK', 0, 0);
    g.globalAlpha = .25; g.fillText('SIDNEY KIRK', 3, 2); g.restore();
  };
  write(H * .75, 1, -1); write(H * .25, -1, 1); // front and back, each the right way round from its side
  peelTex = new THREE.CanvasTexture(cv); peelTex.colorSpace = THREE.SRGBColorSpace; peelTex.anisotropy = 8;
  return peelTex;
}
// the peel: a ring swept along a curved spine. Five soft ridges, fat in the middle, tapering to both ends.
function peelGeometry(L = .62, bend = 1.05, R = .075, segs = 72, ring = 40) {
  const pos = [], uv = [], idx = [], rad = L / bend; // the spine is an arc of length L
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, a = -bend / 2 + t * bend;
    const C = new V3(Math.sin(a) * rad, -Math.cos(a) * rad + rad, 0), N = new V3(-Math.sin(a), Math.cos(a), 0), B = new V3(0, 0, 1);
    const prof = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * .97 + .015))), .55) * (1 - .18 * t) , r = R * Math.max(.18, prof);
    for (let j = 0; j <= ring; j++) {
      const th = j / ring * Math.PI * 2, rr = r * (1 + .07 * Math.cos(5 * th));
      const p = C.clone().addScaledVector(N, Math.cos(th) * rr).addScaledVector(B, Math.sin(th) * rr * .92);
      pos.push(p.x, p.y, p.z); uv.push(t, j / ring);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  return { geo, ends: [0, 1].map(t => { const a = -bend / 2 + t * bend; return { p: new V3(Math.sin(a) * rad, -Math.cos(a) * rad + rad, 0), dir: new V3(Math.cos(a), Math.sin(a), 0).multiplyScalar(t ? 1 : -1) }; }) };
}
function bananaMesh() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const { geo, ends } = peelGeometry();
  const peel = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: peelTexture(), roughness: .48, metalness: 0, side: THREE.DoubleSide, emissive: 0xffd84a, emissiveMap: peelTexture(), emissiveIntensity: .05 })); peel.castShadow = true; body.add(peel);
  // the stem: a woody, slightly flared neck, and the black flower tip at the far end
  const stemM = new THREE.MeshStandardMaterial({ color: 0x5d4a22, roughness: .85 }), tipM = new THREE.MeshStandardMaterial({ color: 0x1e160c, roughness: .9 });
  const [s0, s1] = ends, stem = new THREE.Mesh(new THREE.CylinderGeometry(.012, .02, .09, 8), stemM);
  stem.position.copy(s0.p).addScaledVector(s0.dir, .04); stem.quaternion.setFromUnitVectors(new V3(0, 1, 0), s0.dir); body.add(stem);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.016, .014, .015, 8), tipM); cap.position.copy(s0.p).addScaledVector(s0.dir, .088); cap.quaternion.copy(stem.quaternion); body.add(cap);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.016, 10, 8), tipM); tip.position.copy(s1.p).addScaledVector(s1.dir, .004); body.add(tip);
  body.position.y = .12; body.scale.setScalar(1.5); // lying on its back across your view, name facing you
  // a little wooden stand with a cushion, so it reads as something special
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .7 }), cloth = new THREE.MeshStandardMaterial({ color: 0xb03a55, roughness: .9 });
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(.34, .42, 1.1, 20), wood); stand.position.y = -.55; stand.castShadow = stand.receiveShadow = true; g.add(stand);
  const cush = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .08, 28), cloth); cush.position.y = .04; cush.scale.z = .5; g.add(cush);
  const hand = handMesh(); hand.visible = false; hand.scale.setScalar(2.6); g.add(hand); // sized for the (giant) banana
  return { g, body, hand, glow: peel.material }; // no extra light: a new light makes every shader recompile (a stutter)
}
// the petting hand: an open palm, fingers together and pointing away from you, the wrist trailing towards you.
// Built at the origin with the palm's underside at y = 0, so it can be set right on top of the banana.
function handMesh() {
  const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: 0xe9b994, roughness: .62 }), nail = new THREE.MeshStandardMaterial({ color: 0xf3d6c4, roughness: .35 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  // palm: a soft flattened lump, a bit wider at the knuckles
  add(new THREE.SphereGeometry(1, 20, 14), skin, 0, .028, .02, 0, 0, 0, .05, .024, .062);
  add(new THREE.SphereGeometry(1, 16, 12), skin, 0, .03, -.03, 0, 0, 0, .052, .022, .03);
  // four fingers, slightly fanned, each three soft segments that drape down over the banana
  const F = [[-.036, .074, .06], [-.012, .084, .02], [.012, .08, -.02], [.035, .064, -.07]]; // [x, length, fan]
  const seg = new THREE.CapsuleGeometry(.0105, 1, 4, 10);
  for (const [x, len, fan] of F) {
    let px = x, py = .03, pz = -.055, pitch = .12; const parts = [.45, .32, .23];
    parts.forEach((k, i) => {
      const L = len * k, dz = -Math.cos(pitch) * L, dy = -Math.sin(pitch) * L;
      add(seg, skin, px + fan * L * .5, py + dy / 2, pz + dz / 2, Math.PI / 2 - pitch, 0, 0, 1 - i * .06, L, 1 - i * .06);
      px += fan * L; py += dy; pz += dz; pitch += .32;
      if (i === 2) add(new THREE.SphereGeometry(.0085, 8, 6), nail, px, py + .006, pz + .004, 0, 0, 0, 1, .4, 1.3);
    });
  }
  // thumb, resting along the side
  add(seg, skin, -.06, .02, -.005, Math.PI / 2 - .2, -.55, 0, 1.12, .05, 1.12);
  // wrist and forearm, running back towards you and up to where your camera is
  const arm = new THREE.Group(); arm.position.set(0, .03, .07); arm.rotation.x = .15; g.add(arm);
  const wrist = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin); wrist.scale.set(.036, .026, .04); arm.add(wrist);
  const fore = new THREE.Mesh(new THREE.CylinderGeometry(.028, .034, .12, 14), skin); fore.rotation.x = Math.PI / 2; fore.position.z = .06; arm.add(fore);
  return g;
}
// where the top of the peel is at a point along the banana (x across, in the stand's space)
const SPINE_R = .62 / 1.05, PEEL_SCALE = 1.5;
function peelTop(x) {
  const a = Math.asin(Math.max(-.5, Math.min(.5, x / (SPINE_R * PEEL_SCALE)))), t = a / 1.05 + .5;
  const r = .075 * Math.max(.18, Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * .97 + .015))), .55) * (1 - .18 * t));
  return .12 + PEEL_SCALE * (SPINE_R * (1 - Math.cos(a)) + r * .92);
}

// ---------- in the world ----------
let B = null; // { g, body, glow, meter, last, done, t, gone, x, z, eligible }
export function spawnBanana(x, z, eligible) {
  clearBanana();
  const m = bananaMesh(); m.g.position.set(x, 1.1, z); scene.add(m.g);
  B = { ...m, x, z, meter: 0, last: 0, done: false, t: 0, gone: -1, eligible, wob: 0, handT: 0, hx: 0, hv: 0 };
}
export const bananaPetting = () => !!B?.hand?.visible && B.gone < 0;
export function clearBanana() { if (B) scene.remove(B.g); B = null; }
// returns { near, meter, done } — done is true on the one frame the stroking finishes
export function updateBanana(dt, pl, keys) {
  if (!B) return { near: false };
  B.t += dt;
  if (B.gone >= 0) { // after a full stroke it spins up into the air and pops
    B.hand.visible = false; B.gone += dt; B.body.rotation.x += dt * (6 + B.gone * 20); B.body.position.y = .12 + B.gone * B.gone * 2.2;
    if (B.gone > 1.4) { sparks(B.g.position.clone().add(new V3(0, B.body.position.y, 0)), 0xffe27a, 40, 5); flashLight(B.g.position.clone(), 0xffe27a, 12, 8, .5); clearBanana(); }
    return { near: false };
  }
  const d = Math.hypot(B.x - pl.pos.x, B.z - pl.pos.z), near = d < REACH && !B.done;
  // which side you're leaning to: a change from one side to the other is one stroke
  const side = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0); let stroked = false;
  if (near && side && side !== B.last) { if (B.eligible) B.meter = Math.min(1, B.meter + GAIN); stroked = true; B.wob = 1; B.handT = 1; }
  // full: checked before the drain below, which would otherwise keep it just under 100%
  if (near && B.eligible && B.meter >= 1) { B.done = true; B.gone = 0; return { near: false, done: true, meter: 1 }; }
  if (side) B.last = side;
  // the hand slides along the top of the banana towards the side you're leaning, patting down on each stroke
  B.handT = near ? Math.max(0, B.handT - dt * .8) : 0; B.hand.visible = B.handT > 0;
  if (B.hand.visible) {
    const tx = (B.last || 0) * .26, k = Math.min(1, dt * 16), nx = B.hx + (tx - B.hx) * k; B.hv = (nx - B.hx) / Math.max(dt, 1e-3); B.hx = nx;
    const pat = Math.sin(Math.min(1, B.wob) * Math.PI) * .012;
    B.hand.position.set(B.hx, peelTop(B.hx) - .004 - pat, .015); B.hand.rotation.set(0, 0, Math.max(-.25, Math.min(.25, -B.hv * .015)));
    B.hand.rotation.y = Math.sin(B.t * 2) * .05;
  }
  B.meter = Math.max(0, B.meter - DRAIN * dt * (B.meter > .9 ? .5 : 1));
  // it wobbles and squishes while you stroke it, and gently bobs otherwise
  B.wob = Math.max(0, B.wob - dt * 5);
  B.body.rotation.z = Math.sin(B.t * 30) * .12 * B.wob; B.body.scale.set(1.5 * (1 + .06 * B.wob), 1.5 * (1 - .08 * B.wob), 1.5 * (1 + .04 * B.wob));
  B.g.rotation.y = Math.sin(B.t * .8) * .15; B.glow.emissiveIntensity = .05 + B.meter * .45 + Math.sin(B.t * 3) * .03;
  if (stroked && Math.random() < .35) sparks(B.g.position.clone().add(new V3(0, .2, 0)), 0xfff3a8, 3, 1.4);
  return { near, meter: B.meter, eligible: B.eligible, stroked };
}

// ---------- the wheel ----------
const CSS = `
#bwheel{position:fixed;left:50%;top:60%;transform:translate(-50%,-50%);z-index:60;pointer-events:none;text-align:center;font-family:var(--mono,monospace);transition:opacity .6s}
#bwheel .w{position:relative;width:270px;height:270px;margin:0 auto}
#bwheel svg{width:100%;height:100%;transition:transform 3.6s cubic-bezier(.12,.75,.12,1);filter:drop-shadow(0 6px 14px #0008)}
#bwheel .pin{position:absolute;left:50%;top:-8px;transform:translateX(-50%);border-left:13px solid transparent;border-right:13px solid transparent;border-top:24px solid #fff;filter:drop-shadow(0 2px 2px #0009);z-index:2}
#bwheel b{display:block;margin-top:10px;font-size:20px;color:#fff;text-shadow:0 2px 4px #000;min-height:28px}
#bananaPrompt{position:fixed;left:50%;top:62%;transform:translateX(-50%);display:none;text-align:center;pointer-events:none;background:var(--paper,#fff8e8);color:var(--ink,#222);border:3px solid var(--ink,#222);border-radius:12px;padding:8px 16px;font-family:var(--mono,monospace);font-size:12px;z-index:50}
#bananaPrompt.on{display:block} #bananaPrompt i{display:block;width:200px;height:8px;margin:6px auto 0;background:#e3d6bd;border-radius:4px;overflow:hidden} #bananaPrompt u{display:block;height:100%;width:0;background:linear-gradient(90deg,#f2d43c,#ff9ecf)}
#bananaPrompt kbd{display:inline-block;border:2px solid currentColor;border-radius:5px;padding:0 5px;margin:0 2px}`;
function css() { if (!document.getElementById('bananaCss')) { const st = document.createElement('style'); st.id = 'bananaCss'; st.textContent = CSS; document.head.appendChild(st); } }
export function bananaPrompt(r, keyL, keyR) {
  css(); let el = document.getElementById('bananaPrompt');
  if (!r?.near) { el?.classList.remove('on'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'bananaPrompt'; document.body.appendChild(el); }
  el.classList.add('on');
  el.innerHTML = r.eligible ? `<b>STROKE THE BANANA: TAP <kbd>${keyL}</kbd> <kbd>${keyR}</kbd> <kbd>${keyL}</kbd> <kbd>${keyR}</kbd> REALLY FAST</b><i><u style="width:${Math.round(r.meter * 100)}%"></u></i>`
    : `<b>SIDNEY KIRK HAS BEEN STROKED TODAY</b><br>Come back tomorrow for another blessing`;
}
function wheelSvg(names) {
  const n = names.length, R = 145, cols = ['#ff9ecf', '#9fd8ff', '#ffd84a', '#b9a4ff', '#9fffc8'];
  let s = '';
  names.forEach((nm, i) => {
    const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, am = (a0 + a1) / 2, tx = 150 + 92 * Math.cos(am), ty = 150 + 92 * Math.sin(am);
    s += `<path d="M150 150 L${150 + R * Math.cos(a0)} ${150 + R * Math.sin(a0)} A${R} ${R} 0 0 1 ${150 + R * Math.cos(a1)} ${150 + R * Math.sin(a1)} Z" fill="${cols[i % cols.length]}" stroke="#2a2238" stroke-width="2"/>`;
    s += `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="middle" font-size="9.5" font-weight="700" fill="#2a2238" transform="rotate(${am * 180 / Math.PI} ${tx} ${ty})">${nm}</text>`;
  });
  return `<svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="149" fill="#2a2238"/>${s}<circle cx="150" cy="150" r="18" fill="#2a2238" stroke="#ffd84a" stroke-width="4"/></svg>`;
}
// spins by itself (you keep playing), resolves to the gun id it lands on
export function spinWheel(names, { tick, win, rnd = Math.random } = {}) {
  css(); document.getElementById('bwheel')?.remove();
  const el = document.createElement('div'); el.id = 'bwheel'; el.innerHTML = `<div class="w"><div class="pin"></div>${wheelSvg(names)}</div><b>SPINNING...</b>`; document.body.appendChild(el);
  const i = Math.floor(rnd() * names.length), seg = 360 / names.length, svg = el.querySelector('svg');
  const deg = 360 * 6 + (360 - (i + .5) * seg) + (rnd() - .5) * seg * .6;
  requestAnimationFrame(() => requestAnimationFrame(() => { svg.style.transform = `rotate(${deg}deg)`; }));
  let n = 0; const ticker = setInterval(() => { if (++n < 24) tick?.(); }, 140);
  return new Promise(res => setTimeout(() => {
    clearInterval(ticker); win?.(); el.querySelector('b').textContent = `YOU WON: ${names[i].toUpperCase()}`;
    setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 700); }, 2200); res(i);
  }, 3800));
}
export function clearWheel() { document.getElementById('bwheel')?.remove(); document.getElementById('bananaPrompt')?.classList.remove('on'); }
