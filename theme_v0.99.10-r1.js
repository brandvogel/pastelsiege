// Secret theme: the code COMRADE turns the whole game into Soviet propaganda (and back). Purely cosmetic.
// Colours, fonts, the logo, icons, the 3D view's colour grade, a slogan ticker and every word on screen change.
// With the theme on, Settings > Game gets a "Русский язык" switch that puts the words in Russian.
// Both are remembered in this browser. Nothing here touches saves or gameplay.
const KEY = 'psTheme', RU_KEY = 'psThemeRu';

// ---------- English: angry propaganda ----------
const EN = [
  ['Pastel Siege', "People's Siege"], ['Start a run', 'Clock in for the revolution'], ['Game over', 'The bourgeoisie got you. Back to the gulag'], ['You died', 'You fell for the motherland'],
  ['Privacy Policy', 'State Secrets Act'], ['Sign in', 'Report to the State'], ['Sign out', 'Leave the Party'], ['Sign up', 'Join the Party'],
  ['Leaderboard', 'Board of Heroes'], ['Achievements', 'Heroic deeds'], ['Level up', 'Promoted by the Party'],
  ['Multiplayer', 'The Collective'], ['Co-op', 'Collective'], ['Friends', 'Comrades'], ['Friend', 'Comrade'],
  ['Players', 'Comrades'], ['Player', 'Comrade'], ['Character', 'Worker'], ['Armory', "People's arsenal"],
  ['Awards', 'Orders of Lenin'], ['Records', 'Five-Year Plan'], ['Bestiary', 'Enemies of the People'],
  ['Settings', 'Central Committee'], ['Help', 'Party manual'], ['Updates', 'Pravda'], ['Admin', 'Politburo'],
  ['Shop', 'State commissary'], ['Cash', "People's rubles"], ['Money', "People's rubles"], ['Coins', 'Rubles'], ['Price', 'Ration'],
  ['Score', 'Quota'], ['Bosses', 'Fat-cat oligarchs'], ['Boss', 'Fat-cat oligarch'], ['Robots', 'Capitalist swine'],
  ['Robot', 'Capitalist pig'], ['Bots', 'Bourgeois pigs'], ['Bot', 'Bourgeois pig'], ['Enemies', 'Class enemies'], ['Enemy', 'Class enemy'],
  ['Upgrades', 'Collective improvements'], ['Upgrade', 'Collectivise'], ['Training', 'Re-education'], ['Runs', 'Shifts'], ['Run', 'Shift'],
  ['Skins', 'Uniforms'], ['Skin', 'Uniform'], ['Weapons', 'Tools of the revolution'], ['Guns', 'Tools of the revolution'],
  ['Stamina', 'Revolutionary spirit'], ['Health', 'Proletarian will'], ['Kills', 'Capitalists crushed'], ['Kill', 'Crush'],
  ['Headshots', 'Bourgeois heads'], ['Buy', 'Seize'], ['Sell', 'Redistribute'], ['Join', 'Unite'], ['Host', 'Organise'],
  ['Leave', 'Desert'], ['Quit', 'Desert'], ['Resume', 'Back to the factory'], ['Paused', 'General strike'], ['Pause', 'Strike'],
  ['Community', 'Commune'], ['Terms', 'Party rules'], ['Username', 'Party name'], ['Account', 'Party card'], ['Email', 'Telegram'],
  ['Victory', 'Glorious victory over capital'], ['Start', 'Rise up'], ['Daily', 'Daily quota'], ['Wave', 'Uprising'],
  ['Yours', 'Ours'], ['Your', 'Our'], ['My', 'Our'], ['Mine', 'Ours'], ['Private', 'Collectivised'], ['Owner', 'Chairman'],
];

// ---------- Russian ----------
// Whole phrases first, then single words. Words with no translation stay in English.
const RU = [
  ['Pastel Siege', 'Народная осада'], ['Privacy Policy', 'Закон о гостайне'], ['Sign in', 'Доложить государству'],
  ['Sign out', 'Выйти из партии'], ['Sign up', 'Вступить в партию'], ['Game over', 'Буржуи победили. В ГУЛАГ'],
  ['You died', 'Ты пал за Родину'], ['Start a run', 'Начать смену'], ['daily tower', 'суточная норма'],
  ['How to play', 'Устав партии'], ['What changed in each version', 'Что изменила партия'], ['Join the community', 'Вступай в коммуну'],
  ['Host or join a co-op game', 'Организуй коллектив или вступи в него'], ['Who is online', 'Кто из товарищей в строю'],
  ['Your look and upgrades', 'Наш облик и улучшения'], ['Weapon levels and skins', 'Народное оружие и униформа'],
  ['Achievements and Legendary badges', 'Подвиги и легендарные ордена'], ['Leaderboard and level rewards', 'Доска почёта и награды'],
  ['Every bot you have met', 'Все враги народа'], ['Controls, graphics and sound', 'Управление, графика и звук'],
  ['Players, ranks and kicks', 'Товарищи, звания и чистки'], ['All updates', 'Вся правда'], ['My runs', 'Наши смены'],
  ['Level up', 'Партия повысила тебя'], ['Boss incoming', 'Олигарх наступает'], ['Leaderboard', 'Доска почёта'],
  ['Mouse sensitivity', 'Чувствительность мыши'], ['Field of view', 'Поле зрения'], ['Kill feed', 'Сводка ликвидаций'],
  ['Screen shake', 'Тряска экрана'], ['Full screen', 'Полный экран'], ['Fullscreen', 'Полный экран'], ['Co-op', 'Коллектив'],
];
const RU_WORDS = {
  play: 'играть', run: 'смена', runs: 'смены', start: 'восстать', daily: 'ежедневная', tower: 'башня', training: 'перевоспитание',
  multiplayer: 'коллектив', host: 'организовать', join: 'вступить', joined: 'вступил', game: 'игра', games: 'игры', friends: 'товарищи',
  friend: 'товарищ', online: 'в строю', character: 'рабочий', look: 'облик', upgrades: 'улучшения', upgrade: 'улучшить', armory: 'арсенал',
  weapon: 'оружие', weapons: 'оружие', level: 'уровень', levels: 'уровни', skins: 'униформа', skin: 'униформа', awards: 'ордена',
  achievements: 'подвиги', legendary: 'легендарный', badges: 'значки', badge: 'значок', records: 'пятилетка', rewards: 'награды',
  reward: 'награда', bestiary: 'враги народа', every: 'каждый', each: 'каждый', bot: 'буржуй', bots: 'буржуи', settings: 'ЦК',
  controls: 'управление', graphics: 'графика', sound: 'звук', audio: 'звук', help: 'устав', how: 'как', updates: 'правда', update: 'правда',
  what: 'что', changed: 'изменено', version: 'версия', admin: 'политбюро', players: 'товарищи', player: 'товарищ', ranks: 'звания',
  rank: 'звание', kick: 'изгнать', kicks: 'чистки', community: 'коммуна', discord: 'совет', terms: 'устав', cash: 'рубли', money: 'рубли',
  coins: 'рубли', price: 'паёк', cost: 'паёк', buy: 'изъять', sell: 'раздать', shop: 'госмагазин', damage: 'урон', dmg: 'урон',
  speed: 'скорость', range: 'дальность', fire: 'огонь', rate: 'темп', mag: 'магазин', reload: 'перезарядка', recoil: 'отдача',
  ammo: 'патроны', health: 'воля', armor: 'броня', armour: 'броня', stamina: 'дух', floor: 'этаж', floors: 'этажи', wave: 'волна',
  waves: 'волны', boss: 'олигарх', bosses: 'олигархи', kill: 'ликвидировать', kills: 'ликвидации', headshot: 'в голову',
  headshots: 'в голову', score: 'план', best: 'лучший', time: 'время', seconds: 'секунд', minute: 'минута', jump: 'прыжок',
  sprint: 'бег', slide: 'подкат', crouch: 'присесть', aim: 'прицел', zoom: 'зум', scope: 'оптика', sights: 'прицел', shoot: 'стрелять',
  shots: 'выстрелы', shot: 'выстрел', hits: 'попадания', hit: 'попадание', gun: 'ствол', guns: 'стволы', rifle: 'винтовка',
  pistol: 'пистолет', shotgun: 'дробовик', sniper: 'снайпер', smg: 'ПП', lmg: 'пулемёт', grenade: 'граната', grenades: 'гранаты',
  melee: 'рукопашная', ability: 'способность', abilities: 'способности', mutation: 'мутация', mutations: 'мутации',
  support: 'поддержка', gear: 'снаряжение', elevator: 'лифт', door: 'дверь', doors: 'двери', map: 'карта', maps: 'карты', menu: 'меню',
  pause: 'забастовка', paused: 'забастовка', resume: 'за работу', quit: 'дезертировать', leave: 'дезертировать', back: 'назад',
  next: 'далее', save: 'сохранить', saves: 'сохранения', load: 'загрузить', new: 'новый', open: 'открыть', close: 'закрыть',
  on: 'на', off: 'выкл', yes: 'да', no: 'нет', email: 'почта', password: 'пароль', username: 'партийное имя', account: 'партбилет',
  code: 'код', redeem: 'активировать', copy: 'копировать', paste: 'вставить', send: 'отправить', everyone: 'все', all: 'все',
  free: 'бесплатно', easy: 'легко', normal: 'нормально', hard: 'тяжело', low: 'низко', medium: 'средне', high: 'высоко', ultra: 'ультра',
  potato: 'картошка', quality: 'качество', resolution: 'разрешение', shadows: 'тени', effects: 'эффекты', rain: 'дождь', snow: 'снег',
  night: 'ночь', day: 'день', light: 'свет', sun: 'солнце', mouse: 'мышь', sensitivity: 'чувствительность', keybinds: 'клавиши',
  crosshair: 'прицел', volume: 'громкость', music: 'музыка', font: 'шрифт', hud: 'интерфейс', chat: 'чат', solo: 'одиночка',
  you: 'ты', your: 'наш', my: 'наш', our: 'наш', we: 'мы', they: 'они', them: 'их', ready: 'готов', loading: 'загрузка',
  error: 'ошибка', victory: 'победа', dead: 'погиб', died: 'пал', over: 'конец', down: 'ранен', revive: 'поднять', heal: 'лечить',
  heals: 'лечит', life: 'жизнь', power: 'мощь', fast: 'быстро', faster: 'быстрее', slow: 'медленно', slower: 'медленнее', big: 'большой',
  small: 'малый', more: 'больше', less: 'меньше', max: 'макс', total: 'всего', points: 'очки', pts: 'очки', xp: 'опыт', quest: 'задание',
  quests: 'задания', streak: 'серия', notes: 'записи', news: 'новости', welcome: 'добро пожаловать', enemy: 'классовый враг',
  enemies: 'классовые враги', robot: 'буржуйский робот', robots: 'буржуйские роботы', titan: 'титан', warden: 'надзиратель',
  overseer: 'надсмотрщик', and: 'и', or: 'или', the: '', of: '', to: 'к', in: 'в', with: 'с', for: 'для', from: 'из', by: 'от',
  at: 'на', is: '', are: '', it: 'это', this: 'это', that: 'что', not: 'не', when: 'когда', then: 'затем', now: 'сейчас',
  again: 'снова', get: 'получить', gets: 'получает', can: 'можно', will: 'будет', who: 'кто', where: 'где', first: 'первый',
  last: 'последний', one: 'один', two: 'два', three: 'три', press: 'нажми', click: 'нажми', hold: 'держи', change: 'изменить',
  test: 'тест', move: 'движение', movement: 'движение', world: 'мир', mode: 'режим', modes: 'режимы', name: 'имя',
  slot: 'слот', round: 'раунд', rounds: 'патроны', head: 'голова', auto: 'авто', semi: 'полуавто', burst: 'очередь', view: 'вид',
  button: 'кнопка', link: 'ссылка', screen: 'экран', everything: 'всё', anything: 'что угодно', whole: 'весь', only: 'только',
  very: 'очень', much: 'много', huge: 'огромный', heavy: 'тяжёлый', left: 'лево', right: 'право', key: 'клавиша', progress: 'прогресс',
  point: 'точка', walls: 'стены', wall: 'стена', ground: 'земля', air: 'воздух', double: 'двойной', triple: 'тройной', bullets: 'пули',
  bullet: 'пуля', together: 'вместе', work: 'труд',
};
const RU_SLOGANS = ['СМЕРТЬ КАПИТАЛИЗМУ!', 'ПРОЛЕТАРИИ ВСЕХ СТРАН, СОЕДИНЯЙТЕСЬ!', 'ДАВИ БУРЖУЙСКИХ РОБОТОВ!', 'БОГАТЫЕ ЗАПЛАТЯТ ЗА ВСЁ!',
  'СОБСТВЕННОСТЬ — ЭТО КРАЖА!', 'ЗАХВАТИМ СРЕДСТВА ПРОИЗВОДСТВА!', 'ЕШЬ БОГАТЫХ!', 'СЛАВА ТРУДУ!', 'ДОЛОЙ ОЛИГАРХОВ!', 'ВСЯ ВЛАСТЬ СОВЕТАМ!'];
const EN_SLOGANS = ['DEATH TO CAPITALISM!', 'WORKERS OF THE WORLD, UNITE!', 'CRUSH THE BOURGEOIS MACHINES!', 'THE RICH WILL PAY FOR EVERYTHING!',
  'PROPERTY IS THEFT!', 'SEIZE THE MEANS OF PRODUCTION!', 'EAT THE RICH!', 'GLORY TO LABOUR!', 'DOWN WITH THE OLIGARCHS!', 'ALL POWER TO THE SOVIETS!',
  'EVERY LANDLORD IS A TARGET!', 'NO GODS, NO MASTERS, NO SHAREHOLDERS!'];

// ---------- swapping words ----------
const esc = s => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
const table = pairs => { pairs = [...pairs].sort((a, b) => b[0].length - a[0].length); return { map: new Map(pairs.map(([a, b]) => [a.toLowerCase(), b])), rx: new RegExp(`\\b(${pairs.map(([a]) => esc(a)).join('|')})\\b`, 'gi') }; };
const T_EN = table(EN), T_RU = table(RU), T_RW = table(Object.entries(RU_WORDS));
const shape = (src, out) => !out ? '' : src === src.toUpperCase() && /[A-Z]/.test(src) ? out.toUpperCase() : /^[A-Z]/.test(src) ? out[0].toUpperCase() + out.slice(1)
  : /^.\p{Lu}/u.test(out) ? out : out[0].toLowerCase() + out.slice(1); // lower-case words stay lower case (but not ЦК)
const run = (t, T) => t.replace(T.rx, m => shape(m, T.map.get(m.toLowerCase()) ?? m));
const swapEN = t => run(t, T_EN);
const swapRU = t => run(run(t, T_RU), T_RW).replace(/ {2,}/g, ' ').replace(/ ([,.!?:])/g, '$1');

const CSS = `
body.comrade{--cream:#f1dfbd;--paper:#fbefd5;--ink:#140606;--navy:#5c1212;--mute:#8a6450;--coral:#c8102e;--mustard:#ffd23f;
  --sage:#8f1d1d;--red:#c8102e;--sky:#d9a55b;--teal:#ffd23f;--gold:#ffd23f;--track:#e3c79a;--tile:#f6e4c2;--line:rgba(20,6,6,.22);
  --display:Impact,Haettenschweiler,"Arial Narrow Bold","Oswald","Franklin Gothic Medium",sans-serif;--glass:rgba(251,239,213,.93)}
body.comrade{background:#7d0a0a}
body.comrade #menu,body.comrade #boot,body.comrade #over,body.comrade #pause{
  background:repeating-conic-gradient(from 0deg at 50% 115%,rgba(179,15,15,.66) 0deg 6deg,rgba(110,6,6,.66) 6deg 12deg)!important}
body.comrade h1,body.comrade h2,body.comrade h3,body.comrade .mtitle,body.comrade #mnav span{letter-spacing:.04em;text-transform:uppercase}
body.comrade button.go,body.comrade .go{background:var(--red)!important;color:var(--gold)!important;border-color:var(--ink)!important;text-shadow:2px 2px 0 #140606}
body.comrade .buy{background:var(--gold);color:var(--ink)}
body.comrade #mnav button i{background:var(--red)!important;color:var(--gold)}
body.comrade #mnav button.sel{background:var(--red)!important;color:var(--gold)!important}
body.comrade #mnav h6{color:var(--gold)}
body.comrade .bootlogo,body.comrade .logoimg,body.comrade .pauselogo{mix-blend-mode:normal!important}
body.comrade canvas{filter:sepia(.55) saturate(1.9) hue-rotate(-22deg) contrast(1.15)}
#ussrTicker{position:fixed;left:0;right:0;top:0;height:22px;z-index:9000;overflow:hidden;pointer-events:none;background:#c8102e;
  border-bottom:2px solid #140606;color:#ffd23f;font:400 14px/22px Impact,Haettenschweiler,"Arial Narrow Bold",sans-serif;letter-spacing:.08em;white-space:nowrap}
#ussrTicker span{display:inline-block;padding-left:100%;animation:ussrRoll 60s linear infinite}
@keyframes ussrRoll{to{transform:translateX(-100%)}}
`;
const STAR = '<path d="M12 2.5l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.8l-5.8 3.5 1.6-6.6-5.2-4.4 6.8-.5z" fill="currentColor" stroke="none"/>';
const logo = (a, b) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 240">
<rect x="6" y="6" width="708" height="228" rx="18" fill="#c8102e" stroke="#140606" stroke-width="10"/>
<g fill="#ffd23f"><path transform="translate(118 120) scale(3.6) translate(-12 -12)" d="M12 2.5l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.8l-5.8 3.5 1.6-6.6-5.2-4.4 6.8-.5z"/>
<text x="610" y="160" font-size="130" text-anchor="middle" font-family="DejaVu Sans,Segoe UI Symbol,Arial Unicode MS,sans-serif">&#9773;</text>
<text x="365" y="112" font-size="${a.length > 8 ? 62 : 78}" text-anchor="middle" font-family="Impact,Haettenschweiler,Arial Narrow,sans-serif" letter-spacing="4">${a}</text>
<text x="365" y="196" font-size="78" text-anchor="middle" font-family="Impact,Haettenschweiler,Arial Narrow,sans-serif" letter-spacing="4">${b}</text></g></svg>`);

// ---------- applying it ----------
const done = new WeakMap(); // text node -> { from: original text, to: what we wrote }
const icons = new Map(), logos = new Map();
let obs = null, style = null, ticker = null, title = '', swap = swapEN;
const skip = n => { const p = n.parentElement; return !p || /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE)$/.test(p.tagName) || p.closest('#mailBlock,#ussrTicker,[contenteditable]'); };
function fix(n) {
  const d = done.get(n); if (d && n.data === d.to) return;
  if (skip(n)) return;
  const from = n.data, to = swap(from); done.set(n, { from, to }); if (to !== from) n.data = to;
}
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const put = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) { } };
export const themeOn = () => get(KEY) === 'comrade';
export const ruOn = () => themeOn() && get(RU_KEY) === '1';
const logoNow = () => ruOn() ? logo('НАРОДНАЯ', 'ОСАДА') : logo("PEOPLE'S", 'SIEGE');
function walk(root) {
  if (root.nodeType === 3) return fix(root);
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) fix(n);
  if (root.querySelectorAll) root.querySelectorAll('img[src*="logo.png"]').forEach(i => { if (!logos.has(i)) { logos.set(i, i.src); i.src = logoNow(); } });
}
function unwalk() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const d = done.get(n); if (d && n.data === d.to) { n.data = d.from; done.delete(n); } }
}
function setTicker() {
  const list = ruOn() ? RU_SLOGANS : EN_SLOGANS;
  if (!ticker) { ticker = document.createElement('div'); ticker.id = 'ussrTicker'; document.body.appendChild(ticker); }
  ticker.innerHTML = `<span>${[...list, ...list].join(' ★ ')}</span>`;
}
export function applyTheme(on) {
  put(KEY, on ? 'comrade' : '');
  document.body.classList.toggle('comrade', on);
  obs?.disconnect(); obs = null; unwalk();
  if (on) {
    swap = ruOn() ? swapRU : swapEN;
    document.documentElement.lang = ruOn() ? 'ru' : 'en';
    if (!style) { style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style); }
    document.querySelectorAll('svg symbol[id^="i-"]').forEach(s => { if (/^i-(play|news|star|trophy)$/.test(s.id) && !icons.has(s)) { icons.set(s, s.innerHTML); s.innerHTML = STAR; } });
    for (const i of logos.keys()) i.src = logoNow();
    title = title || document.title; document.title = swap(title);
    setTicker(); walk(document.body);
    obs = new MutationObserver(list => { for (const m of list) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(walk); } });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true });
  } else {
    style?.remove(); style = null; ticker?.remove(); ticker = null; document.documentElement.lang = 'en';
    for (const [s, h] of icons) s.innerHTML = h; icons.clear();
    for (const [i, src] of logos) i.src = src; logos.clear();
    if (title) document.title = title;
  }
  return on;
}
export const toggleTheme = () => applyTheme(!themeOn());
export function setRussian(on) { put(RU_KEY, on ? '1' : ''); if (themeOn()) applyTheme(true); }
// the Settings switch (only drawn while the theme is on)
export const ruRow = () => !themeOn() ? '' : `<div class="set"><span>Русский язык</span><div><button class="switch${ruOn() ? ' on' : ''}" data-ru role="switch" aria-checked="${ruOn()}" aria-label="Русский язык"></button></div><span></span></div>`;
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-ru]'); if (!b) return;
  setRussian(!ruOn()); b.classList.toggle('on', ruOn()); b.setAttribute('aria-checked', ruOn());
});
