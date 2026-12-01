// Secret theme: the code COMRADE turns the whole game into Soviet propaganda (and back). Purely cosmetic.
// Colours, fonts, the logo, icons, the 3D view's colour grade and every word on screen (menus, HUD, banners, shop)
// change. It's remembered in this browser. Nothing here touches saves or gameplay.
const KEY = 'psTheme';
const WORDS = [
  ['Pastel Siege', "People's Siege"], ['Game over', 'Sent to the gulag'], ['You died', 'You fell for the motherland'],
  ['Privacy Policy', 'State Secrets Act'], ['Sign in', 'Report to the state'], ['Sign out', 'Leave the Party'],
  ['Sign up', 'Join the Party'], ['Leaderboard', 'Honour Board'], ['Achievements', 'Heroic deeds'],
  ['Multiplayer', 'Collective'], ['Co-op', 'Collective'], ['Friends', 'Comrades'], ['Friend', 'Comrade'],
  ['Players', 'Comrades'], ['Player', 'Comrade'], ['Character', 'Worker'], ['Armory', "People's armory"],
  ['Awards', 'Medals of Labour'], ['Records', 'Five-Year Plan'], ['Bestiary', 'Enemies of the People'],
  ['Settings', 'Central Committee'], ['Help', 'Party manual'], ['Updates', 'Pravda'], ['Admin', 'Politburo'],
  ['Shop', 'State store'], ['Cash', 'Rubles'], ['Money', 'Rubles'], ['Coins', 'Rubles'], ['Score', 'Quota'],
  ['Bosses', 'Capitalist overlords'], ['Boss', 'Capitalist overlord'], ['Robots', 'Bourgeois robots'],
  ['Robot', 'Bourgeois robot'], ['Bots', 'Capitalist bots'], ['Bot', 'Capitalist bot'], ['Upgrades', 'Collective improvements'],
  ['Upgrade', 'Collectivise'], ['Training', 'Re-education'], ['Runs', 'Shifts'], ['Run', 'Shift'], ['Skins', 'Uniforms'],
  ['Skin', 'Uniform'], ['Weapons', 'Tools of revolution'], ['Guns', 'Tools of revolution'], ['Stamina', 'Work ethic'],
  ['Kills', 'Liberations'], ['Buy', 'Requisition'], ['Sell', 'Redistribute'], ['Join', 'Unite'], ['Host', 'Organise'],
  ['Leave', 'Defect'], ['Quit', 'Defect'], ['Resume', 'Back to work'], ['Paused', 'On strike'], ['Pause', 'Strike'],
  ['Community', 'Commune'], ['Terms', 'Party rules'], ['Username', 'Party name'], ['Account', 'Party card'],
  ['Victory', 'Glorious victory'], ['Start', 'Begin'], ['Yours', 'Ours'], ['Your', 'Our'], ['My', 'Our'], ['Mine', 'Ours'],
].sort((a, b) => b[0].length - a[0].length);
const MAP = new Map(WORDS.map(([a, b]) => [a.toLowerCase(), b]));
const RX = new RegExp(`\\b(${WORDS.map(([a]) => a.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')).join('|')})\\b`, 'gi');
const shape = (src, out) => src === src.toUpperCase() && /[A-Z]/.test(src) ? out.toUpperCase() : /^[A-Z]/.test(src) ? out[0].toUpperCase() + out.slice(1) : out.toLowerCase();
const swap = t => t.replace(RX, m => shape(m, MAP.get(m.toLowerCase()) || m));

const CSS = `
body.comrade{--cream:#f1dfbd;--paper:#fbefd5;--ink:#1c0b0b;--navy:#5c1212;--mute:#8a6450;--coral:#c8102e;--mustard:#ffd23f;
  --sage:#8f1d1d;--red:#c8102e;--sky:#d9a55b;--teal:#ffd23f;--gold:#ffd23f;--track:#e3c79a;--tile:#f6e4c2;--line:rgba(28,11,11,.2);
  --display:Impact,Haettenschweiler,"Arial Narrow Bold","Oswald","Franklin Gothic Medium",sans-serif;--glass:rgba(251,239,213,.93)}
body.comrade{background:#7d0a0a}
body.comrade #menu,body.comrade #boot,body.comrade #over,body.comrade #pause{
  background:repeating-conic-gradient(from 0deg at 50% 115%,rgba(179,15,15,.62) 0deg 6deg,rgba(120,8,8,.62) 6deg 12deg)!important}
body.comrade h1,body.comrade h2,body.comrade h3,body.comrade .mtitle,body.comrade #mnav span{letter-spacing:.04em;text-transform:uppercase}
body.comrade button.go,body.comrade .go{background:var(--red)!important;color:var(--gold)!important;border-color:var(--ink)!important;text-shadow:2px 2px 0 #1c0b0b}
body.comrade .buy{background:var(--gold);color:var(--ink)}
body.comrade #mnav button i{background:var(--red)!important;color:var(--gold)}
body.comrade #mnav button.sel{background:var(--red)!important;color:var(--gold)!important}
body.comrade #mnav h6{color:var(--gold)}
body.comrade .bootlogo,body.comrade .logoimg,body.comrade .pauselogo{mix-blend-mode:normal!important}
body.comrade canvas{filter:sepia(.5) saturate(1.8) hue-rotate(-20deg) contrast(1.12)}
body.comrade #mnav button i svg,body.comrade .ic{color:inherit}
`;
const STAR = '<path d="M12 2.5l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.8l-5.8 3.5 1.6-6.6-5.2-4.4 6.8-.5z" fill="currentColor" stroke="none"/>';
const LOGO = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 240">
<rect x="6" y="6" width="708" height="228" rx="18" fill="#c8102e" stroke="#1c0b0b" stroke-width="10"/>
<g fill="#ffd23f"><path transform="translate(118 120) scale(3.6) translate(-12 -12)" d="M12 2.5l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.8l-5.8 3.5 1.6-6.6-5.2-4.4 6.8-.5z"/>
<text x="610" y="160" font-size="130" text-anchor="middle" font-family="DejaVu Sans,Segoe UI Symbol,Arial Unicode MS,sans-serif">&#9773;</text>
<text x="365" y="112" font-size="78" text-anchor="middle" font-family="Impact,Haettenschweiler,Arial Narrow,sans-serif" letter-spacing="4">PEOPLE'S</text>
<text x="365" y="196" font-size="78" text-anchor="middle" font-family="Impact,Haettenschweiler,Arial Narrow,sans-serif" letter-spacing="4">SIEGE</text></g></svg>`);

const done = new WeakMap(); // text node -> { from: original text, to: what we wrote }
const icons = new Map(), logos = new Map();
let obs = null, style = null, title = '';
const skip = n => { const p = n.parentElement; return !p || /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE)$/.test(p.tagName) || p.closest('#mailBlock,[contenteditable]'); };
function fix(n) {
  const d = done.get(n); if (d && n.data === d.to) return;
  if (skip(n)) return;
  const from = n.data, to = swap(from); done.set(n, { from, to }); if (to !== from) n.data = to;
}
function walk(root) {
  if (root.nodeType === 3) return fix(root);
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) fix(n);
  if (root.querySelectorAll) root.querySelectorAll('img[src*="logo.png"]').forEach(i => { if (!logos.has(i)) { logos.set(i, i.src); i.src = LOGO; } });
}
export const themeOn = () => { try { return localStorage.getItem(KEY) === 'comrade'; } catch (e) { return false; } };
export function applyTheme(on) {
  try { on ? localStorage.setItem(KEY, 'comrade') : localStorage.removeItem(KEY); } catch (e) { }
  document.body.classList.toggle('comrade', on);
  if (on) {
    if (!style) { style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style); }
    document.querySelectorAll('svg symbol[id^="i-"]').forEach(s => { if (/^i-(play|news|star|trophy)$/.test(s.id) && !icons.has(s)) { icons.set(s, s.innerHTML); s.innerHTML = STAR; } });
    title = title || document.title; document.title = swap(title);
    walk(document.body);
    if (!obs) {
      obs = new MutationObserver(list => { for (const m of list) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(walk); } });
      obs.observe(document.body, { subtree: true, childList: true, characterData: true });
    }
  } else {
    obs?.disconnect(); obs = null; style?.remove(); style = null;
    for (const [s, h] of icons) s.innerHTML = h; icons.clear();
    for (const [i, src] of logos) i.src = src; logos.clear();
    if (title) document.title = title;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const d = done.get(n); if (d && n.data === d.to) n.data = d.from; }
  }
  return on;
}
export const toggleTheme = () => applyTheme(!themeOn());
