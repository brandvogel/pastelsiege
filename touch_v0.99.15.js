// Touch controls for phones and tablets: a move stick for the left thumb (it appears wherever your thumb lands),
// drag anywhere on the right to look, and buttons for everything else. The FIRE button also looks while you hold it,
// so you can shoot and aim with one thumb.
//
// It also keeps an honest record of how the run was played, for the leaderboards. Aim assist is only for real
// touch play, and the browser lets anyone pretend to be a phone, so the game never trusts "I'm a phone".
// Instead it looks at the input itself:
//  - assist only ever helps look moves that come from a real finger on the look area, never a mouse or controller;
//  - it only switches on after two thumbs have been seen moving at once, on their own (move + look). A mouse pretending
//    to be a finger (the browser's phone preview) can only make one touch, or two touches that move as exact mirror
//    images (its pinch gesture), so it never qualifies;
//  - any keyboard, mouse or controller input during the run turns assist off for the rest of that run, and a run
//    that used assist and then anything else doesn't go on the leaderboard;
//  - runs that qualify go on the leaderboard marked as phone runs, so phones and computers can be shown apart.
// hooks: press(code), release(code), look(dx, dy, fromFire), playing() -> bool, haptic(ms)

export const TOUCH_DEV = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0;
export const PHONE = TOUCH_DEV && !matchMedia('(any-hover: hover)').matches; // no mouse at all: a phone or tablet
export const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const STANDALONE = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;

const BTNS = [
  // [id, label, internal code, kind]  kind: 'hold' (press/release), 'tap'
  ['fire', 'FIRE', 'Mouse0', 'fire'],
  ['aim', 'AIM', 'Mouse2', 'hold'],
  ['jump', 'JUMP', 'Space', 'hold'],
  ['crouch', 'CROUCH', 'KeyC', 'hold'],
  ['reload', 'RELOAD', 'KeyR', 'tap'],
  ['nade', 'FRAG', 'KeyG', 'hold'],
  ['dash', 'DASH', 'KeyF', 'tap'],
  ['swap', 'SWAP', 'KeyX', 'tap'],
  ['melee', 'MELEE', 'Digit3', 'tap'],
  ['grapple', 'HOOK', 'KeyH', 'tap'],
  ['scan', 'SCAN', 'KeyK', 'tap'],
  ['gadget', 'GEAR', 'KeyZ', 'tap'],
  ['mutate', 'MUTATE', 'KeyN', 'tap'],
  ['next', 'NEXT WAVE', 'Enter', 'tap'],
  ['shop', 'SHOP', 'KeyB', 'tap'],
  ['map', 'MAP', 'KeyM', 'tap'],
  ['pause', 'II', 'Pause', 'tap'],
];

// Each stick can be FIXED (it stays where you put it in the layout editor; touch anywhere on its side of the screen
// and it works from there) or FLOATING (it appears wherever your thumb lands). Looking can also be a plain DRAG
// (swipe to turn, like a mouse) instead of a stick. The layout editor moves and resizes every button and both sticks.
// hooks.opts() -> { moveStick: 'fixed'|'float', look: 'drag'|'fixed'|'float', layout: { id: { x, y, s } } }
const HOME = { tStick: { x: .14, y: .7 }, tLook: { x: .62, y: .55 } };
export function makeTouch(hooks) {
  const root = document.createElement('div'); root.id = 'touch';
  root.innerHTML = `<div class="tstick" id="tStick" data-tb="tStick"><i></i></div><div class="tstick" id="tLook" data-tb="tLook"><i></i></div>`
    + BTNS.map(([id, label]) => `<button class="tb" data-tb="${id}" aria-label="${label}">${label}</button>`).join('')
    + `<div id="tEdit"><b>Drag a button or stick to move it. Tap one, then use the slider to resize it.</b><label>Size <input type="range" id="tEdS" min="0.6" max="1.8" step="0.05" value="1"></label><button class="go alt" id="tEdR">RESET</button><button class="go" id="tEdD">DONE</button></div>`;
  document.body.appendChild(root);
  const sticks = { move: { el: root.querySelector('#tStick') }, look: { el: root.querySelector('#tLook') } };
  for (const k in sticks) sticks[k].knob = sticks[k].el.firstChild;
  const T = {
    on: false, mx: 0, my: 0, sprint: false, lx: 0, ly: 0,
    // this run's record (saved with the run): seconds of two-thumb play, mirrored pairs, other input seen, assist used
    run: { two: 0, mirror: 0, indep: 0, other: false, assisted: false, touched: false },
    looking: false, editing: false,
  };
  const fingers = new Map(); // touch id -> { kind: 'stick'|'lstick'|'look'|'btn', x, y, ox, oy, id, dx, dy }
  let lastTwo = 0;
  const O = () => hooks.opts();

  const show = on => { if (T.on === on) return; T.on = on; root.classList.toggle('on', on); document.documentElement.classList.toggle('touchui', on); if (!on) releaseAll(); };
  T.show = show; T.release = () => releaseAll();
  T.resetRun = (saved) => { T.run = Object.assign({ two: 0, mirror: 0, indep: 0, other: false, assisted: false, touched: false }, saved || {}); };
  // assist only after real two-thumb play, and never once other input was used this run
  T.trusted = () => !T.run.other && T.run.two >= 1.5 && T.run.indep > T.run.mirror * 3;
  // what the run counts as on the leaderboard: 'touch', 'pc', or null when it shouldn't go up at all
  T.verdict = () => { if (T.run.assisted && (T.run.other || !T.trusted())) return null; return T.run.touched && T.trusted() ? 'touch' : 'pc'; };
  T.other = () => { if (hooks.playing()) T.run.other = true; };

  // ---- layout: every piece can sit anywhere (as a share of the screen) at its own size ----
  const pieces = () => root.querySelectorAll('[data-tb]');
  const homeOf = id => (O().layout || {})[id] || HOME[id];
  T.applyLayout = () => {
    const lay = O().layout || {}, o = O();
    for (const el of pieces()) {
      const id = el.dataset.tb, L = lay[id] || HOME[id];
      if (L) { el.style.left = L.x * 100 + '%'; el.style.top = L.y * 100 + '%'; el.style.right = el.style.bottom = 'auto'; el.style.translate = '-50% -50%'; }
      else { el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.translate = ''; }
      el.style.setProperty('--ts', lay[id]?.s || 1);
    }
    root.classList.toggle('look-drag', o.look === 'drag');
    idle();
  };
  // sticks rest at home (faded) until a thumb uses them
  function idle() { for (const k in sticks) { const s = sticks[k]; if (s.f) continue; const h = homeOf(k === 'move' ? 'tStick' : 'tLook'); s.el.style.left = h.x * 100 + '%'; s.el.style.top = h.y * 100 + '%'; s.knob.style.transform = ''; s.el.classList.remove('on', 'run'); } }

  function releaseAll() {
    for (const f of fingers.values()) if (f.kind === 'btn') up(f);
    fingers.clear(); T.mx = T.my = T.lx = T.ly = 0; T.sprint = false; T.looking = false; sticks.move.f = sticks.look.f = null; idle();
    root.querySelectorAll('.tb.down').forEach(b => b.classList.remove('down'));
  }
  function down(f) {
    const b = BTNS.find(x => x[0] === f.id); f.el.classList.add('down'); hooks.haptic?.(8);
    if (b[2] === 'Pause') { hooks.pause(); return; }
    hooks.press(b[2]);
    if (b[3] === 'tap') hooks.release(b[2]);
  }
  function up(f) {
    const b = BTNS.find(x => x[0] === f.id); f.el.classList.remove('down');
    if (b[3] !== 'tap' && b[2] !== 'Pause') hooks.release(b[2]);
  }
  const R = k => Math.max(46, Math.min(70, innerHeight * .13)) * (+getComputedStyle(root).getPropertyValue('--tb') || 1) * ((O().layout || {})[k === 'move' ? 'tStick' : 'tLook']?.s || 1); // stick radius in px
  // a stick starts: floating = right under the thumb, fixed = at its home spot
  function grab(k, f, t) {
    const s = sticks[k], fixed = (k === 'move' ? O().moveStick : O().look) === 'fixed';
    if (fixed) { const r = s.el.getBoundingClientRect(); f.ox = r.left + r.width / 2; f.oy = r.top + r.height / 2; }
    else { s.el.style.left = t.clientX + 'px'; s.el.style.top = t.clientY + 'px'; }
    f.fixed = fixed; s.f = f; s.el.classList.add('on'); stickAt(k, f, t);
  }
  function stickAt(k, f, t) {
    const s = sticks[k]; let sx = t.clientX - f.ox, sy = t.clientY - f.oy; const r = R(k), l = Math.hypot(sx, sy);
    // a floating stick follows your thumb past its edge, so it never "runs out"
    if (!f.fixed && l > r * 1.25) { const q = (l - r * 1.25) / l; f.ox += sx * q; f.oy += sy * q; s.el.style.left = f.ox + 'px'; s.el.style.top = f.oy + 'px'; sx = t.clientX - f.ox; sy = t.clientY - f.oy; }
    const ll = Math.min(r, Math.hypot(sx, sy)), a = Math.atan2(sy, sx), dz = .14, m = ll / r < dz ? 0 : (ll / r - dz) / (1 - dz);
    const sc = (O().layout || {})[k === 'move' ? 'tStick' : 'tLook']?.s || 1; s.knob.style.transform = `translate(${Math.cos(a) * ll / sc}px,${Math.sin(a) * ll / sc}px)`; // the stick's own size scales this back up
    if (k === 'move') { T.mx = Math.cos(a) * m; T.my = Math.sin(a) * m; T.sprint = T.my < -.85 && Math.hypot(sx, sy) > r * 1.1; s.el.classList.toggle('run', T.sprint); } // push past the edge to sprint
    else { T.lx = Math.cos(a) * m; T.ly = Math.sin(a) * m; }
  }

  function start(e) {
    if (T.editing || !hooks.playing()) return;
    e.preventDefault(); show(true); T.run.touched = true;
    for (const t of e.changedTouches) {
      const btn = t.target.closest?.('.tb'), f = { x: t.clientX, y: t.clientY, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0 };
      if (btn) { f.kind = 'btn'; f.id = btn.dataset.tb; f.el = btn; down(f); }
      else if (t.clientX < innerWidth * .42 && !sticks.move.f) { f.kind = 'stick'; grab('move', f, t); }
      else if (O().look !== 'drag' && !sticks.look.f) { f.kind = 'lstick'; grab('look', f, t); }
      else f.kind = 'look';
      fingers.set(t.identifier, f);
    }
  }
  function move(e) {
    if (!fingers.size) return; e.preventDefault();
    const moved = [];
    for (const t of e.changedTouches) {
      const f = fingers.get(t.identifier); if (!f) continue;
      const dx = t.clientX - f.x, dy = t.clientY - f.y; f.x = t.clientX; f.y = t.clientY; f.dx = dx; f.dy = dy;
      if (dx || dy) moved.push(f);
      if (f.kind === 'stick') stickAt('move', f, t);
      else if (f.kind === 'lstick') { stickAt('look', f, t); if (dx || dy) hooks.look(0, 0); }
      else if (f.kind === 'look' || (f.kind === 'btn' && f.id === 'fire')) hooks.look(dx, dy, f.kind === 'btn');
    }
    // two fingers moving in the same moment: real thumbs move on their own, the browser's pretend pinch mirrors exactly
    if (moved.length >= 2) {
      const [a, b] = moved;
      if (Math.abs(a.dx + b.dx) < .6 && Math.abs(a.dy + b.dy) < .6) T.run.mirror++; else T.run.indep++;
    }
  }
  function end(e) {
    let ours = false;
    for (const t of e.changedTouches) {
      const f = fingers.get(t.identifier); if (!f) continue; fingers.delete(t.identifier); ours = true;
      if (f.kind === 'btn') up(f);
      if (f.kind === 'stick') { T.mx = T.my = 0; T.sprint = false; sticks.move.f = null; idle(); }
      if (f.kind === 'lstick') { T.lx = T.ly = 0; sticks.look.f = null; idle(); }
    }
    if (ours && e.cancelable) e.preventDefault(); // no pretend mouse click afterwards
  }
  // listens on the whole page so a thumb that started on a button and slides off still lets go properly
  // (a touch on the HUD counts too; typing boxes and real menu buttons are left alone)
  addEventListener('touchstart', e => { const el = e.target; if (el.closest?.('input,textarea,select,a,button:not(.tb),.screen,#shop,#chatBox')) return; start(e); }, { passive: false });
  addEventListener('touchmove', move, { passive: false });
  addEventListener('touchend', end, { passive: false });
  addEventListener('touchcancel', end, { passive: false });

  // ---- the layout editor (Settings > Game > EDIT BUTTONS); works with a mouse too ----
  let sel = null, drag = null;
  // the panel gets out of the way: it sits at the top or bottom, away from whatever you're moving
  const dodge = el => { const p = root.querySelector('#tEdit'), y = el ? el.getBoundingClientRect().top / innerHeight : 1; p.classList.toggle('up', y >= .5); p.classList.toggle('down', y < .5); };
  const pick = el => { dodge(el); sel = el; root.querySelectorAll('.tsel').forEach(x => x.classList.remove('tsel')); if (el) { el.classList.add('tsel'); root.querySelector('#tEdS').value = (O().layout || {})[el.dataset.tb]?.s || 1; } };
  root.addEventListener('pointerdown', e => {
    if (!T.editing) return; const el = e.target.closest('[data-tb]'); if (!el || e.target.closest('#tEdit')) return;
    e.preventDefault(); pick(el); const r = el.getBoundingClientRect();
    drag = { el, id: e.pointerId, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) }; root.setPointerCapture?.(e.pointerId);
  });
  root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const x = Math.min(.98, Math.max(.02, (e.clientX - drag.dx) / innerWidth)), y = Math.min(.98, Math.max(.02, (e.clientY - drag.dy) / innerHeight));
    const lay = O().layout, id = drag.el.dataset.tb; lay[id] = { ...(lay[id] || {}), x, y }; T.applyLayout(); dodge(drag.el);
  });
  root.addEventListener('pointerup', () => { if (drag) { drag = null; hooks.save(); } });
  root.querySelector('#tEdS').addEventListener('input', e => {
    if (!sel) return; const lay = O().layout, id = sel.dataset.tb, r = sel.getBoundingClientRect();
    lay[id] = { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight, ...(lay[id] || {}), s: +e.target.value }; T.applyLayout(); hooks.save();
  });
  root.querySelector('#tEdR').onclick = () => { if (!confirm('Put every button and stick back where it started?')) return; for (const k in O().layout) delete O().layout[k]; pick(null); T.applyLayout(); hooks.save(); };
  root.querySelector('#tEdD').onclick = () => T.edit(false);
  T.edit = on => {
    T.editing = on; releaseAll(); pick(null); root.classList.toggle('edit', on); document.documentElement.classList.toggle('touchui', on || T.on); T.applyLayout();
    if (!on) hooks.editDone?.();
  };

  // called every frame: counts time with a move thumb and a look thumb both on the screen
  T.tick = dt => {
    let stick = false, look = false;
    for (const f of fingers.values()) { if (f.kind === 'stick' && (T.mx || T.my)) stick = true; if (f.kind === 'look' || f.kind === 'lstick' || f.id === 'fire') look = true; }
    T.looking = look;
    const now = performance.now();
    if (stick && look) { if (lastTwo) T.run.two += Math.min(.1, (now - lastTwo) / 1000); lastTwo = now; } else lastTwo = 0; // real time, so slow frames count the same
  };
  // which context buttons to show (mutate, next wave, gadget...) and the fire/aim state
  T.state = s => { for (const k in s) root.classList.toggle('has-' + k, !!s[k]); };
  T.applyLayout();
  return T;
}
