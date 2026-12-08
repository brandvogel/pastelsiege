// Secret theme: the code COMRADE turns the whole game into Soviet propaganda (and back). Purely cosmetic.
// Screens: red and gold colours, poster lettering, a new logo, star icons and a slogan ticker across the top (everything
// else moves down to make room for it). Words: angrier English, or Russian with the Settings > Game switch.
// The 3D world: a red and gold sky and haze, buildings recoloured in Soviet concrete and brick, propaganda posters on the
// walls, red banners on tall buildings and gold stars on the ground. Music: a 1919 recording of the Internationale sung in
// Russian (public domain: music/README.md). Remembered in this browser; nothing here touches saves or gameplay.
import { THREE, scene, world, themeFx, setSky } from './world_v0.99.15.js';
import { music, musicMute } from './audio_v0.99.15.js';
const KEY = 'psTheme', RU_KEY = 'psThemeRu';

// ---------- English: angry propaganda (kept short so buttons still fit) ----------
const EN = [
  ['Pastel Siege', "People's Siege"], ['Start a run', 'Clock in'], ['Game over', 'Sent to the gulag'], ['You died', 'You fell for the motherland'],
  ['Privacy Policy', 'State secrets'], ['Sign in', 'Report in'], ['Sign out', 'Leave the Party'], ['Sign up', 'Join the Party'],
  ['Leaderboard', 'Hero board'], ['Achievements', 'Heroic deeds'], ['Level up', 'Promoted!'],
  ['Multiplayer', 'Collective'], ['Co-op', 'Collective'], ['Friends', 'Comrades'], ['Friend', 'Comrade'],
  ['Players', 'Comrades'], ['Player', 'Comrade'], ['Character', 'Worker'], ['Armory', 'Arsenal'],
  ['Awards', 'Medals'], ['Records', 'Five-Year Plan'], ['Bestiary', 'Class enemies'],
  ['Settings', 'Committee'], ['Help', 'Manual'], ['Updates', 'Pravda'], ['Admin', 'Politburo'], ['Staff', 'Politburo'], ['Manage', 'Interrogate'],
  ['Shop', 'Commissary'], ['Cash', 'Rubles'], ['Money', 'Rubles'], ['Coins', 'Rubles'], ['Price', 'Ration'],
  ['Score', 'Quota'], ['Bosses', 'Oligarchs'], ['Boss', 'Oligarch'], ['Robots', 'Capitalist swine'],
  ['Robot', 'Capitalist pig'], ['Bots', 'Bourgeois pigs'], ['Bot', 'Bourgeois pig'], ['Enemies', 'Class enemies'], ['Enemy', 'Class enemy'],
  ['Upgrades', 'Improvements'], ['Upgrade', 'Collectivise'], ['Training', 'Re-education'], ['Runs', 'Shifts'], ['Run', 'Shift'],
  ['Skins', 'Uniforms'], ['Skin', 'Uniform'], ['Weapons', 'Arms'], ['Guns', 'Arms'],
  ['Stamina', 'Spirit'], ['Health', 'Will'], ['Kills', 'Crushed'], ['Kill', 'Crush'],
  ['Headshots', 'Bourgeois heads'], ['Buy', 'Seize'], ['Sell', 'Redistribute'], ['Join', 'Unite'], ['Host', 'Organise'],
  ['Leave', 'Desert'], ['Quit', 'Desert'], ['Resume', 'To work'], ['Paused', 'On strike'], ['Pause', 'Strike'],
  ['Community', 'Commune'], ['Terms', 'Party rules'], ['Username', 'Party name'], ['Account', 'Party card'], ['Email', 'Telegram'],
  ['Victory', 'Glorious victory'], ['Start', 'Rise up'], ['Daily', 'Daily quota'], ['Wave', 'Uprising'],
  ['Yours', 'Ours'], ['Your', 'Our'], ['My', 'Our'], ['Mine', 'Ours'], ['Private', 'Collectivised'], ['Owner', 'Chairman'],
];

// ---------- Russian ----------
// Whole phrases first, then single words, then any English word that's left is spelled out in Cyrillic.
const RU = [
  ['Pastel Siege', 'Народная осада'], ['Privacy Policy', 'Гостайна'], ['Sign in', 'Войти'], ['Sign out', 'Выйти из партии'],
  ['Sign up', 'Вступить в партию'], ['Game over', 'В ГУЛАГ'], ['You died', 'Ты пал за Родину'], ['Start a run', 'На смену'],
  ['daily tower', 'суточная норма'], ['How to play', 'Устав партии'], ['What changed in each version', 'Что изменила партия'],
  ['Join the community', 'Вступай в коммуну'], ['Host or join a co-op game', 'Создай коллектив или вступи'],
  ['Who is online', 'Кто в строю'], ['Your look and upgrades', 'Облик и улучшения'], ['Weapon levels and skins', 'Оружие и униформа'],
  ['Achievements and Legendary badges', 'Подвиги и ордена'], ['Leaderboard and level rewards', 'Доска почёта и награды'],
  ['Every bot you have met', 'Все враги народа'], ['Controls, graphics and sound', 'Управление, графика, звук'],
  ['Players, ranks and kicks', 'Товарищи, звания, чистки'], ['All updates', 'Вся правда'], ['My runs', 'Наши смены'],
  ['Level up', 'Повышение!'], ['Boss incoming', 'Олигарх наступает'], ['Leaderboard', 'Доска почёта'],
  ['Mouse sensitivity', 'Чувствительность мыши'], ['Field of view', 'Поле зрения'], ['Kill feed', 'Сводка ликвидаций'],
  ['Screen shake', 'Тряска экрана'], ['Full screen', 'Полный экран'], ['Fullscreen', 'Полный экран'], ['Co-op', 'Коллектив'],
  ['Play Pastel Siege', 'Играть'], ['Free browser game', 'Бесплатная народная игра'], ['Press any key', 'Нажми любую клавишу'],
];
const RU_WORDS = {
  play: 'играть', run: 'смена', runs: 'смены', start: 'восстать', daily: 'ежедневная', tower: 'башня', training: 'перевоспитание',
  multiplayer: 'коллектив', host: 'организовать', join: 'вступить', joined: 'вступил', game: 'игра', games: 'игры', friends: 'товарищи',
  friend: 'товарищ', online: 'в строю', character: 'рабочий', look: 'облик', upgrades: 'улучшения', upgrade: 'улучшить', armory: 'арсенал',
  weapon: 'оружие', weapons: 'оружие', level: 'уровень', levels: 'уровни', skins: 'униформа', skin: 'униформа', awards: 'ордена',
  achievements: 'подвиги', legendary: 'легендарный', badges: 'значки', badge: 'значок', records: 'пятилетка', rewards: 'награды',
  reward: 'награда', bestiary: 'враги народа', every: 'каждый', each: 'каждый', bot: 'буржуй', bots: 'буржуи', settings: 'ЦК',
  controls: 'управление', graphics: 'графика', sound: 'звук', audio: 'звук', help: 'устав', how: 'как', updates: 'правда', update: 'правда',
  what: 'что', changed: 'изменено', version: 'версия', admin: 'политбюро', staff: 'политбюро', manage: 'допросить', players: 'товарищи', player: 'товарищ', ranks: 'звания',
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
// more everyday words (only where the list above has none)
Object.assign(RU_WORDS, Object.fromEntries([['zero','ноль'],['want','хочешь'],['armed','заряжен'],['launcher','пусковая установка'],['pick','выбери'],['style','стиль'],['color','цвет'],['colour','цвет'],['size','размер'],['show','показать'],['hide','скрыть'],['sounds','звуки'],['choose','выбери'],['select','выбери'],['use','использовать'],['used','использовано'],['make','сделать'],['makes','делает'],['take','взять'],['takes','берёт'],['give','дать'],['gives','даёт'],['find','найти'],['need','нужно'],['needs','нужно'],['have','иметь'],['has','имеет'],['had','имел'],['do','делать'],['does','делает'],['don\'t','не'],['can\'t','нельзя'],['won\'t','не будет'],['also','также'],['just','просто'],['still','ещё'],['even','даже'],['like','как'],['about','о'],['after','после'],['before','до'],['during','во время'],['while','пока'],['until','до'],['into','в'],['onto','на'],['under','под'],['through','сквозь'],['between','между'],['around','вокруг'],['near','рядом'],['far','далеко'],['inside','внутри'],['outside','снаружи'],['here','здесь'],['there','там'],['top','верх'],['bottom','низ'],['side','сторона'],['sides','стороны'],['front','перед'],['behind','позади'],['up','вверх'],['long','долгий'],['short','короткий'],['quick','быстрый'],['quickly','быстро'],['full','полный'],['empty','пустой'],['bomb','бомба'],['blast','взрыв'],['explosion','взрыв'],['explosive','взрывной'],['airstrike','авиаудар'],['rocket','ракета'],['rockets','ракеты'],['laser','лазер'],['shield','щит'],['drone','дрон'],['drones','дроны'],['turret','турель'],['sentry','часовой'],['mine','мина'],['mines','мины'],['trap','ловушка'],['fight','бой'],['battle','битва'],['war','война'],['army','армия'],['soldier','солдат'],['hero','герой'],['heroes','герои'],['win','победить'],['lose','проиграть'],['lost','потерян'],['hurt','ранить'],['protect','защитить'],['attack','атака'],['attacks','атаки'],['defend','оборонять'],['charge','заряд'],['energy','энергия'],['strong','сильный'],['weak','слабый'],['ice','лёд'],['electric','электрический'],['lightning','молния'],['storm','буря'],['wind','ветер'],['fog','туман'],['hail','град'],['puddles','лужи'],['water','вода'],['sky','небо'],['building','здание'],['buildings','здания'],['roof','крыша'],['roofs','крыши'],['window','окно'],['windows','окна'],['glass','стекло'],['crate','ящик'],['crates','ящики'],['street','улица'],['city','город'],['room','комната'],['rooms','комнаты'],['stairs','лестница'],['way','путь'],['path','путь'],['place','место'],['spot','место'],['area','зона'],['zone','зона'],['team','команда'],['mate','товарищ'],['mates','товарищи'],['nobody','никто'],['someone','кто-то'],['people','народ'],['person','человек'],['names','имена'],['number','номер'],['count','счёт'],['list','список'],['page','страница'],['tab','вкладка'],['tabs','вкладки'],['panel','панель'],['box','ящик'],['card','карточка'],['value','значение'],['setting','настройка'],['option','опция'],['options','опции'],['default','стандарт'],['custom','свой'],['preset','пресет'],['presets','пресеты'],['reset','сброс'],['apply','применить'],['done','готово'],['cancel','отмена'],['ok','ок'],['okay','ок'],['confirm','подтвердить'],['delete','удалить'],['remove','убрать'],['add','добавить'],['edit','править'],['share','поделиться'],['download','скачать'],['upload','загрузить'],['export','экспорт'],['import','импорт'],['file','файл'],['data','данные'],['cloud','облако'],['sync','синхронизация'],['synced','синхронизировано'],['offline','не в сети'],['internet','интернет'],['connection','связь'],['connect','подключиться'],['connecting','подключение'],['server','сервер'],['relay','ретранслятор'],['network','сеть'],['browser','браузер'],['computer','компьютер'],['phone','телефон'],['keyboard','клавиатура'],['controller','геймпад'],['touch','касание'],['tap','нажатие'],['forward','вперёд'],['backward','назад'],['walk','идти'],['dash','рывок'],['grapple','крюк'],['hook','крюк'],['climb','лезть'],['fall','падать'],['land','приземлиться'],['landing','приземление'],['moving','движение'],['aiming','прицеливание'],['shooting','стрельба'],['firing','стрельба'],['reloading','перезарядка'],['switch','сменить'],['swap','сменить'],['inspect','осмотр'],['sight','прицел'],['iron','железный'],['red','красный'],['blue','синий'],['green','зелёный'],['yellow','жёлтый'],['gold','золото'],['golden','золотой'],['black','чёрный'],['white','белый'],['pink','розовый'],['purple','фиолетовый'],['orange','оранжевый'],['rare','редкий'],['epic','эпический'],['common','обычный'],['secret','секрет'],['secrets','секреты'],['unlock','открыть'],['unlocked','открыто'],['unlocks','открывает'],['locked','закрыто'],['earn','заработать'],['earned','заработано'],['reach','достичь'],['reached','достигнуто'],['survive','выжить'],['survived','выжил'],['clear','зачистить'],['cleared','зачищено'],['beat','победить'],['defeat','разгромить'],['defeated','разгромлен'],['destroy','уничтожить'],['destroyed','уничтожен'],['break','сломать'],['broken','сломан'],['shatter','разбить'],['most','больше всего'],['many','много'],['few','мало'],['some','несколько'],['any','любой'],['other','другой'],['others','другие'],['another','ещё один'],['same','тот же'],['different','другой'],['previous','предыдущий'],['today','сегодня'],['week','неделя'],['month','месяц'],['year','год'],['hours','часы'],['hour','час'],['minutes','минуты'],['second','секунда'],['ago','назад'],['soon','скоро'],['later','позже'],['never','никогда'],['always','всегда'],['often','часто'],['sometimes','иногда'],['once','однажды'],['twice','дважды'],['times','раз'],['per','за'],['both','оба'],['half','половина'],['extra','дополнительно'],['bonus','бонус'],['perk','перк'],['perks','перки'],['boost','усиление'],['bigger','больше'],['higher','выше'],['lower','ниже'],['better','лучше'],['worse','хуже'],['harder','тяжелее'],['easier','легче'],['longer','дольше'],['shorter','короче'],['old','старый'],['playing','играет'],['played','сыграно'],['stop','стоп'],['go','вперёд'],['wait','жди'],['set','задать'],['turn','повернуть'],['keep','держать'],['keeps','держит'],['stay','остаться'],['stays','остаётся'],['shows','показывает'],['see','видеть'],['watch','смотреть'],['hear','слышать'],['try','попробуй'],['if','если'],['but','но'],['so','так'],['because','потому что'],['than','чем'],['as','как'],['an',''],['be','быть'],['been','был'],['was','был'],['were','были'],['its','его'],['his','его'],['her','её'],['their','их'],['he','он'],['she','она'],['me','меня'],['us','нас'],['which','который'],['why','почему'],['lets','позволяет'],['let','пусть'],['out','наружу'],['goes','идёт'],['going','идёт'],['comes','приходит'],['come','прийти'],['until','пока'],['without','без'],['within','в пределах'],['across','через'],['along','вдоль'],['every','каждый'],['whole','весь'],['always','всегда'],['sniper','снайпер'],['launcher','гранатомёт'],['marksman','стрелок'],['sidearm','пистолет'],['bullpup','буллпап'],['pellets','дробь'],['pierces','пробивает'],['spread','разброс'],['falloff','спад'],['trigger','спуск'],['bursts','очереди'],['steady','устойчиво'],['charged','заряжено'],['elite','элита'],['cheap','дёшево'],['power','мощь'],['chain','цепь'],['super','супер'],['fling','швырнуть'],['follow','следовать'],['soft','мягко'],['medium','средне'],['rays','лучи'],['tracing','трассировка'],['blood','кровь'],['copied','скопировано'],['could','мог'],['message','сообщение'],['instantly','мгновенно'],['shell','снаряд'],['nearby','рядом'],['cannon','пушка'],['hurts','ранит'],['classic','классика'],['built','построено'],['almost','почти'],['flying','летящий'],['axe','топор'],['chops','рубит'],['fly','лететь'],['alt','альт'],['learning','учёба'],['tracking','слежка'],['partners','партнёры'],['privacy','приватность'],['rookie','новобранец'],['rules','правила'],['together','вместе'],['stand','стоять'],['gets','получает'],['added','добавлено'],['space','пробел'],['throw','бросить'],['detailed','подробный'],['glowing','светящийся'],['meter','метр'],['meters','метров'],['opens','открывает'],['small','малый'],['onto','на'],['high','высоко'],['crosshair','прицел'],['starting','начало'],['moves','движения'],['motion','движение'],['smoothing','сглаживание'],['detail','детали'],['sun','солнце'],['lands','приземляется'],['optional','по желанию'],['text','текст'],['cheat','чит'],['body','тело'],['action','действие'],['helmet','шлем'],['simple','простой'],['stop','стоп'],['shift','смена'],['headshot','в голову'],['armour','броня'],['met','встречен'],['floors','этажи'],['revive','поднять'],['got','получил'],['spend','потратить'],['fill','заполнить'],['device','устройство'],['quests','задания'],['glide','скользить'],['bought','куплено'],['recon','разведка'],['scan','скан'],['vision','зрение'],['pay','платить'],['core','ядро'],['fireball','огненный шар'],['hole','дыра'],['tiny','крошечный'],['fewer','меньше'],['power','мощь'],['strong','сильный'],['workshop','мастерская'],['prime','главный'],['third','третий'],['stick','палка'],['looks','выглядит'],['jumps','прыжки'],['pauses','паузы'],['slower','медленнее'],['badge','значок'],['blank','пусто'],['seconds','секунд'],['life','жизнь'],['confetti','конфетти'],['many','много'],['world','мир'],['maps','карты'],['marker','метка'],['today','сегодня'],['reading','чтение'],['energy','энергия'],['grenade','граната'],['reach','достичь'],['eight','восемь'],['straight','прямо'],['six','шесть'],['fifty','пятьдесят'],['boom','бум'],['tower','башня'],['four','четыре'],['five','пять'],['seven','семь'],['nine','девять'],['ten','десять'],['hundred','сто']].filter(([k]) => !(k in RU_WORDS))));
const TRANS = [['sch', 'щ'], ['sh', 'ш'], ['ch', 'ч'], ['zh', 'ж'], ['kh', 'х'], ['th', 'т'], ['ph', 'ф'], ['oo', 'у'], ['ee', 'и'], ['ck', 'к'],
  ['qu', 'кв'], ['ts', 'ц'], ['ya', 'я'], ['yu', 'ю'], ['yo', 'ё'], ['a', 'а'], ['b', 'б'], ['c', 'к'], ['d', 'д'], ['e', 'е'], ['f', 'ф'],
  ['g', 'г'], ['h', 'х'], ['i', 'и'], ['j', 'дж'], ['k', 'к'], ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'], ['q', 'к'],
  ['r', 'р'], ['s', 'с'], ['t', 'т'], ['u', 'у'], ['v', 'в'], ['w', 'в'], ['x', 'кс'], ['y', 'и'], ['z', 'з']];
const TRX = new RegExp(TRANS.map(([a]) => a).join('|'), 'g'), TRM = new Map(TRANS);
const cyr = w => { const lo = w.toLowerCase().replace(TRX, m => TRM.get(m)); return w === w.toUpperCase() ? lo.toUpperCase() : /^[A-Z]/.test(w) ? lo[0].toUpperCase() + lo.slice(1) : lo; };
const RU_SLOGANS = ['СМЕРТЬ КАПИТАЛИЗМУ!', 'ПРОЛЕТАРИИ ВСЕХ СТРАН, СОЕДИНЯЙТЕСЬ!', 'ДАВИ БУРЖУЙСКИХ РОБОТОВ!', 'БОГАТЫЕ ЗАПЛАТЯТ ЗА ВСЁ!',
  'СОБСТВЕННОСТЬ — ЭТО КРАЖА!', 'ЗАХВАТИМ СРЕДСТВА ПРОИЗВОДСТВА!', 'ЕШЬ БОГАТЫХ!', 'СЛАВА ТРУДУ!', 'ДОЛОЙ ОЛИГАРХОВ!', 'ВСЯ ВЛАСТЬ СОВЕТАМ!',
  'КАЖДЫЙ ПОМЕЩИК — МИШЕНЬ!', 'НИ БОГОВ, НИ ХОЗЯЕВ, НИ АКЦИОНЕРОВ!'];
const EN_SLOGANS = ['DEATH TO CAPITALISM!', 'WORKERS OF THE WORLD, UNITE!', 'CRUSH THE BOURGEOIS MACHINES!', 'THE RICH WILL PAY FOR EVERYTHING!',
  'PROPERTY IS THEFT!', 'SEIZE THE MEANS OF PRODUCTION!', 'EAT THE RICH!', 'GLORY TO LABOUR!', 'DOWN WITH THE OLIGARCHS!', 'ALL POWER TO THE SOVIETS!',
  'EVERY LANDLORD IS A TARGET!', 'NO GODS, NO MASTERS, NO SHAREHOLDERS!'];
// short ones for the posters on the walls
const EN_POSTERS = [['DEATH TO', 'CAPITALISM'], ['EAT THE', 'RICH'], ['SEIZE THE', 'MEANS'], ['WORKERS', 'UNITE!'], ['GLORY TO', 'LABOUR'],
  ['CRUSH THE', 'BOURGEOISIE'], ['PROPERTY', 'IS THEFT'], ['ALL POWER TO', 'THE SOVIETS']];
const RU_POSTERS = [['СМЕРТЬ', 'КАПИТАЛИЗМУ'], ['ЕШЬ', 'БОГАТЫХ'], ['ЗАХВАТИ', 'ЗАВОДЫ'], ['ПРОЛЕТАРИИ,', 'СОЕДИНЯЙТЕСЬ!'], ['СЛАВА', 'ТРУДУ'],
  ['ДАВИ', 'БУРЖУЕВ'], ['СОБСТВЕННОСТЬ', '— КРАЖА'], ['ВСЯ ВЛАСТЬ', 'СОВЕТАМ']];

// ---------- swapping words ----------
const esc = s => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
const table = pairs => { pairs = [...pairs].sort((a, b) => b[0].length - a[0].length); return { map: new Map(pairs.map(([a, b]) => [a.toLowerCase(), b])), rx: new RegExp(`\\b(${pairs.map(([a]) => esc(a)).join('|')})\\b`, 'gi') }; };
const T_EN = table(EN), T_RU = table(RU), T_RW = table(Object.entries(RU_WORDS));
const shape = (src, out) => !out ? '' : src === src.toUpperCase() && /[A-Z]/.test(src) ? out.toUpperCase() : /^[A-Z]/.test(src) ? out[0].toUpperCase() + out.slice(1)
  : /^.\p{Lu}/u.test(out) ? out : out[0].toLowerCase() + out.slice(1); // lower-case words stay lower case (but not ЦК)
const run = (t, T) => t.replace(T.rx, m => shape(m, T.map.get(m.toLowerCase()) ?? m));
const swapEN = t => run(t, T_EN);
// Russian: phrases, then words, then spell out whatever English is left (single letters stay: they're keys and grades)
const swapRU = t => run(run(t, T_RU), T_RW).replace(/(^|\s)a(?=\s)/g, '$1').replace(/[A-Za-z][A-Za-z']+/g, w => cyr(w.replace(/'/g, ''))).replace(/ {2,}/g, ' ').replace(/ ([,.!?:])/g, '$1');

const FONT_UI = '"Oswald","Arial Narrow Bold","Arial Narrow",Impact,sans-serif', FONT_BIG = '"Russo One","Oswald",Impact,sans-serif';
const CSS = `
body.comrade{--tick:26px;--cream:#f1dfbd;--paper:#fbefd5;--ink:#140606;--navy:#5c1212;--mute:#8a6450;--coral:#c8102e;--mustard:#ffd23f;
  --sage:#8f1d1d;--red:#c8102e;--sky:#d9a55b;--teal:#ffd23f;--gold:#ffd23f;--track:#e3c79a;--tile:#f6e4c2;--line:rgba(20,6,6,.22);
  --display:${FONT_UI};--glass:rgba(251,239,213,.94)}
body.comrade{background:#7d0a0a}
/* the slogan ticker owns the top strip: everything that sits at the top moves down by its height */
body.comrade .screen,body.comrade #menu,body.comrade #boot,body.comrade #drawer,body.comrade .savebox,body.comrade .emailbox,body.comrade .kickbox,body.comrade #aimhint{top:var(--tick)!important}
body.comrade #topc{top:calc(14px + var(--tick))!important} body.comrade #topleft,body.comrade #minimap{top:calc(16px + var(--tick))!important}
body.comrade #cashpop{top:calc(96px + var(--tick))!important} body.comrade #bossbar{top:calc(142px + var(--tick))!important}
body.comrade #killfeed{top:calc(236px + var(--tick))!important} body.comrade .achtoast{top:calc(18px + var(--tick))!important}
body.comrade #menu,body.comrade #boot,body.comrade #over,body.comrade #pause{
  background:repeating-conic-gradient(from 0deg at 50% 115%,rgba(179,15,15,.7) 0deg 6deg,rgba(110,6,6,.7) 6deg 12deg)!important}
/* lettering: condensed poster type, tighter spacing, and long words may wrap instead of spilling out of buttons */
body.comrade *{letter-spacing:.01em}
body.comrade h1,body.comrade h2,body.comrade h3,body.comrade .mtitle,body.comrade .go,body.comrade .bannerTitle{font-family:${FONT_BIG}!important;text-transform:uppercase}
body.comrade button,body.comrade .go,body.comrade .buy,body.comrade .tbtn,body.comrade .gol,body.comrade #mnav span{overflow-wrap:anywhere;hyphens:auto;min-width:0}
body.comrade #mnav span{white-space:normal;line-height:1.08} body.comrade #mnav small{letter-spacing:0;font-weight:500}
body.comrade .go .gol{white-space:normal;text-align:center;line-height:1.05}
body.comrade button.go,body.comrade .go{background:var(--red)!important;color:var(--gold)!important;border-color:var(--ink)!important;text-shadow:2px 2px 0 #140606}
body.comrade .go.alt,body.comrade .go.ghost{background:var(--ink)!important;color:var(--gold)!important}
body.comrade .buy{background:var(--gold);color:var(--ink)}
body.comrade #mnav button i{background:var(--red)!important;color:var(--gold)}
body.comrade #mnav button.sel{background:var(--red)!important;color:var(--gold)!important}
body.comrade #mnav h6{color:var(--gold)}
body.comrade .bootlogo,body.comrade .logoimg,body.comrade .pauselogo{mix-blend-mode:normal!important}
body.comrade canvas{filter:saturate(1.25) contrast(1.08) sepia(.12)}
#ussrTicker{position:fixed;left:0;right:0;top:0;height:26px;z-index:9500;overflow:hidden;pointer-events:none;background:#c8102e;
  border-bottom:3px solid #ffd23f;box-shadow:0 2px 0 #140606;color:#ffd23f;font:400 15px/25px ${FONT_BIG};letter-spacing:.06em;white-space:nowrap}
#ussrTicker span{display:inline-block;padding-left:100%;animation:ussrRoll 70s linear infinite}
@keyframes ussrRoll{to{transform:translateX(-100%)}}
`;
const STAR = '<path d="M12 2.5l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.8l-5.8 3.5 1.6-6.6-5.2-4.4 6.8-.5z" fill="currentColor" stroke="none"/>';
const logo = (a, b) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 240">
<rect x="6" y="6" width="708" height="228" rx="18" fill="#c8102e" stroke="#140606" stroke-width="10"/>
<g fill="#ffd23f"><path transform="translate(118 120) scale(3.6) translate(-12 -12)" d="M12 2.5l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.8l-5.8 3.5 1.6-6.6-5.2-4.4 6.8-.5z"/>
<text x="610" y="160" font-size="130" text-anchor="middle" font-family="DejaVu Sans,Segoe UI Symbol,Arial Unicode MS,sans-serif">&#9773;</text>
<text x="365" y="112" font-size="${a.length > 8 ? 60 : 76}" text-anchor="middle" font-family="Impact,Haettenschweiler,Arial Narrow,sans-serif" font-weight="700" letter-spacing="3">${a}</text>
<text x="365" y="196" font-size="76" text-anchor="middle" font-family="Impact,Haettenschweiler,Arial Narrow,sans-serif" font-weight="700" letter-spacing="3">${b}</text></g></svg>`);

// ---------- applying it to the page ----------
const done = new WeakMap(); // text node -> { from: original text, to: what we wrote }
const attrs = new Map(); // element -> { title, placeholder } originals
const icons = new Map(), logos = new Map();
let obs = null, style = null, ticker = null, fontLink = null, title = '', swap = swapEN;
const skip = n => { const p = n.parentElement; return !p || /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE|KBD)$/.test(p.tagName) || p.closest('#mailBlock,#ussrTicker,[contenteditable]'); };
function fix(n) {
  const d = done.get(n); if (d && n.data === d.to) return;
  if (skip(n)) return;
  const from = n.data, to = swap(from); done.set(n, { from, to }); if (to !== from) n.data = to;
}
function fixAttrs(el) {
  if (el.closest('#mailBlock')) return;
  for (const a of ['placeholder', 'title']) {
    const v = el.getAttribute(a); if (!v) continue;
    let o = attrs.get(el); if (!o) attrs.set(el, o = {});
    if (o[a + '_to'] === v) continue;
    o[a] = v; o[a + '_to'] = swap(v); el.setAttribute(a, o[a + '_to']);
  }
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
  fixAttrs(root); root.querySelectorAll?.('[title],[placeholder]').forEach(fixAttrs);
  root.querySelectorAll?.('img[src*="logo.png"]').forEach(i => { if (!logos.has(i)) { logos.set(i, i.src); i.src = logoNow(); } });
}
function unwalk() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const d = done.get(n); if (d && n.data === d.to) { n.data = d.from; done.delete(n); } }
  for (const [el, o] of attrs) for (const a of ['placeholder', 'title']) if (o[a] !== undefined && el.getAttribute(a) === o[a + '_to']) el.setAttribute(a, o[a]);
  attrs.clear();
}
function setTicker() {
  const list = ruOn() ? RU_SLOGANS : EN_SLOGANS;
  if (!ticker) { ticker = document.createElement('div'); ticker.id = 'ussrTicker'; document.body.appendChild(ticker); }
  ticker.innerHTML = `<span>${[...list, ...list].join(' ★ ')}</span>`;
}

// ---------- the 3D world ----------
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const fontsReady = () => Promise.race([document.fonts?.load?.(`700 64px Oswald`).then(() => document.fonts.load(`64px "Russo One"`)) || Promise.resolve(), new Promise(r => setTimeout(r, 1500))]).catch(() => { });
function starPath(ctx, x, y, r, rot = -Math.PI / 2) {
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath();
}
function fitText(ctx, t, maxW, size, font) { let s = size; do { ctx.font = `700 ${s}px ${font}`; s -= 2; } while (ctx.measureText(t).width > maxW && s > 10); }
const tex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
function posterTex(lines, k) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 352; const c = cv.getContext('2d'), W = 256, H = 352;
  const red = '#c8102e', gold = '#ffd23f', ink = '#140606', cream = '#f1dfbd', v = k % 4;
  c.fillStyle = [red, cream, ink, red][v]; c.fillRect(0, 0, W, H);
  if (v === 0) { c.fillStyle = 'rgba(255,210,63,.35)'; for (let i = 0; i < 18; i++) { c.beginPath(); c.moveTo(W / 2, H * .62); const a = Math.PI + i * Math.PI / 17, b = a + Math.PI / 40; c.lineTo(W / 2 + Math.cos(a) * 400, H * .62 + Math.sin(a) * 400); c.lineTo(W / 2 + Math.cos(b) * 400, H * .62 + Math.sin(b) * 400); c.fill(); } }
  if (v === 1) { c.fillStyle = red; c.beginPath(); c.moveTo(0, H * .7); c.lineTo(W, H * .15); c.lineTo(W, H * .45); c.lineTo(0, H); c.fill(); }
  if (v === 2) { c.fillStyle = red; c.beginPath(); c.arc(W / 2, H * .4, 96, 0, Math.PI * 2); c.fill(); }
  if (v === 3) { c.fillStyle = ink; for (let i = -4; i < 8; i++) { c.beginPath(); c.moveTo(i * 60, 0); c.lineTo(i * 60 + 22, 0); c.lineTo(i * 60 + 22 + 160, H * .7); c.lineTo(i * 60 + 160, H * .7); c.fill(); } }
  c.fillStyle = v === 1 ? ink : gold;
  if (v % 2) { c.font = '150px "DejaVu Sans","Segoe UI Symbol",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('☭', W / 2, H * .4); }
  else { starPath(c, W / 2, H * .4, 82); c.fill(); c.lineWidth = 5; c.strokeStyle = ink; c.stroke(); }
  c.fillStyle = v === 1 ? red : ink; c.fillRect(0, H * .72, W, H * .28);
  c.fillStyle = v === 1 ? cream : gold; c.textAlign = 'center'; c.textBaseline = 'middle';
  fitText(c, lines[0], W - 24, 38, '"Russo One",Oswald,Impact,sans-serif'); c.fillText(lines[0], W / 2, H * .79);
  fitText(c, lines[1], W - 24, 46, '"Russo One",Oswald,Impact,sans-serif'); c.fillText(lines[1], W / 2, H * .9);
  c.lineWidth = 10; c.strokeStyle = ink; c.strokeRect(5, 5, W - 10, H - 10);
  return tex(cv);
}
function bannerTex() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 384; const c = cv.getContext('2d');
  c.fillStyle = '#c8102e'; c.fillRect(0, 0, 128, 360);
  c.fillStyle = '#ffd23f'; for (let x = 0; x < 128; x += 12) c.fillRect(x, 352, 7, 32); c.fillRect(0, 344, 128, 8);
  starPath(c, 64, 74, 42); c.fill();
  c.font = '96px "DejaVu Sans","Segoe UI Symbol",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('☭', 64, 210);
  return tex(cv);
}
function starTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#c8102e'; c.beginPath(); c.arc(128, 128, 124, 0, Math.PI * 2); c.fill();
  c.lineWidth = 8; c.strokeStyle = '#ffd23f'; c.stroke();
  starPath(c, 128, 128, 96); c.fillStyle = '#ffd23f'; c.fill();
  return tex(cv);
}
const tinted = new Map(); let dressing = null, dressGen = 0;
const tintedGeo = new Map(); // merged map pieces carry their colour in their vertices: the originals, to put back
function undress() {
  for (const [m, col] of tinted) m.color.setHex(col); tinted.clear();
  for (const [g, a] of tintedGeo) { g.attributes.color.array.set(a); g.attributes.color.needsUpdate = true; } tintedGeo.clear();
  if (dressing) { scene.remove(dressing); dressing.traverse(o => { if (o.isMesh) { o.material.map?.dispose(); o.material.dispose(); } }); dressing = null; }
}
async function dress(group) {
  const gen = ++dressGen; undress();
  if (!themeOn() || !group) return;
  // buildings: pale concrete, red brick and grey slab instead of pastels
  group.traverse(o => {
    if (!o.isMesh || !o.material) return;
    if (o.material.vertexColors && o.geometry.attributes.color && !tintedGeo.has(o.geometry)) {
      const A = o.geometry.attributes.color, a = A.array, memo = new Map(), c = new THREE.Color(); tintedGeo.set(o.geometry, a.slice());
      for (let i = 0; i < a.length; i += 3) {
        const k = a[i] + ',' + a[i + 1] + ',' + a[i + 2]; let n = memo.get(k);
        if (!n) { c.setRGB(a[i], a[i + 1], a[i + 2]); const hx = c.getHex(), l = c.getHSL({ h: 0, s: 0, l: 0 }).l, pick = hash(String(hx)) % 5; c.setHex(l > .66 ? 0xd9cdb8 : pick < 2 ? 0xa3261b : pick < 4 ? 0x938a7d : 0x5b2a22); memo.set(k, n = [c.r, c.g, c.b]); }
        a[i] = n[0]; a[i + 1] = n[1]; a[i + 2] = n[2];
      }
      A.needsUpdate = true; return;
    }
    for (const m of [].concat(o.material)) {
      if (!m.color || tinted.has(m) || m.transparent || (m.emissive && m.emissive.getHex() !== 0)) continue;
      tinted.set(m, m.color.getHex());
      const l = m.color.getHSL({ h: 0, s: 0, l: 0 }).l, pick = hash(m.uuid) % 5;
      m.color.setHex(o === world.floor ? 0x9c7f6a : l > .66 ? 0xd9cdb8 : pick < 2 ? 0xa3261b : pick < 4 ? 0x938a7d : 0x5b2a22);
    }
  });
  await fontsReady(); if (gen !== dressGen || !themeOn()) return;
  const G = dressing = new THREE.Group(); G.name = 'ussr'; scene.add(G);
  const ru = ruOn(), lines = ru ? RU_POSTERS : EN_POSTERS;
  const pMats = lines.map((l, k) => new THREE.MeshStandardMaterial({ map: posterTex(l, k), roughness: .85, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 }));
  pMats.forEach(m => { m.emissiveMap = m.map; m.emissiveIntensity = .22; });
  const bMat = new THREE.MeshStandardMaterial({ map: bannerTex(), roughness: .9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: .15 }); bMat.emissiveMap = bMat.map;
  const sMat = new THREE.MeshStandardMaterial({ map: starTex(), transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -4 });
  const pGeo = new THREE.PlaneGeometry(1.5, 2.06), bGeo = new THREE.PlaneGeometry(1.3, 3.9), sGeo = new THREE.PlaneGeometry(5, 5);
  const cs = world.colliders.filter(c => !c.glass && !c.door && !c.brk && (c.y0 || 0) < .5 && c.h - (c.y0 || 0) >= 2.6);
  const glass = world.colliders.filter(c => c.glass), S = world.size;
  const inside = (x, z, y) => cs.some(c => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && y < c.h && y > (c.y0 || 0));
  const nearGlass = (x, z, y0, y1) => glass.some(g => Math.hypot(x - (g.minX + g.maxX) / 2, z - (g.minZ + g.maxZ) / 2) < 1.5 && g.h > y0 && (g.y0 || 0) < y1);
  const slots = [];
  for (const c of cs) {
    const cx = (c.minX + c.maxX) / 2, cz = (c.minZ + c.maxZ) / 2, w = c.maxX - c.minX, d = c.maxZ - c.minZ;
    for (const [fx, fz, nx, nz, len] of [[c.maxX, cz, 1, 0, d], [c.minX, cz, -1, 0, d], [cx, c.maxZ, 0, 1, w], [cx, c.minZ, 0, -1, w]]) {
      if (len < 2.2) continue;
      const n = Math.max(1, Math.floor(len / 8));
      for (let k = 0; k < n; k++) {
        const t = ((k + .5) / n - .5) * len, x = fx + (nx ? 0 : t), z = fz + (nx ? t : 0);
        if (Math.abs(x) > S + 4 || Math.abs(z) > S + 4 || inside(x + nx * .6, z + nz * .6, 1.6)) continue;
        slots.push({ x, z, nx, nz, h: c.h, r: hash(`${x.toFixed(1)},${z.toFixed(1)}`) });
      }
    }
  }
  slots.sort((a, b) => a.r - b.r);
  const used = [], room = (x, z, r) => used.every(u => Math.hypot(u[0] - x, u[1] - z) > r);
  let posters = 0, banners = 0;
  for (const s of slots) {
    if (banners < 12 && s.h >= 7 && room(s.x, s.z, 10) && !nearGlass(s.x, s.z, s.h - 4.4, s.h - .4)) {
      const m = new THREE.Mesh(bGeo, bMat); m.position.set(s.x + s.nx * .1, s.h - 2.5, s.z + s.nz * .1); m.rotation.y = Math.atan2(s.nx, s.nz); G.add(m); used.push([s.x, s.z]); banners++; continue;
    }
    if (posters < 40 && room(s.x, s.z, 6) && !nearGlass(s.x, s.z, .7, 2.8)) {
      const m = new THREE.Mesh(pGeo, pMats[s.r % pMats.length]); m.position.set(s.x + s.nx * .12, 1.75, s.z + s.nz * .12); m.rotation.y = Math.atan2(s.nx, s.nz);
      m.receiveShadow = true; G.add(m); used.push([s.x, s.z]); posters++;
    }
  }
  // gold stars painted on open ground
  let stars = 0;
  for (let i = 0; i < 80 && stars < 6; i++) {
    const h = hash('star' + i + S), x = ((h % 1000) / 1000 - .5) * S * 1.6, z = (((h >>> 10) % 1000) / 1000 - .5) * S * 1.6;
    if (cs.some(c => x > c.minX - 3.5 && x < c.maxX + 3.5 && z > c.minZ - 3.5 && z < c.maxZ + 3.5)) continue;
    const m = new THREE.Mesh(sGeo, sMat); m.rotation.x = -Math.PI / 2; m.rotation.z = (h % 628) / 100; m.position.set(x, .03, z); m.renderOrder = 1; m.receiveShadow = true; G.add(m); stars++;
  }
  G.updateMatrixWorld(true);
}
themeFx.onMap = group => dress(group);
function worldOn(on) {
  themeFx.on = on; setSky(...themeFx.last);
  if (!on) { const bg = themeFx.last[0]; if (scene.fog) scene.fog.color.set(bg); if (scene.background?.isColor) scene.background.set(bg); }
  dress(themeFx.group);
}

// ---------- music: the Internationale (1919, sung in Russian) instead of the synth score ----------
let track = null, unlocked = false;
const trackVol = () => Math.max(0, Math.min(1, music.vol * 1.1));
function musicOn(on) {
  if (!on) { musicMute(false); track?.pause(); return; }
  if (!track) { track = new Audio('/music/internationale-1919.ogg'); track.loop = true; track.preload = 'auto'; }
  if (!track.canPlayType('audio/ogg; codecs=vorbis')) return; // this browser can't play it: keep the normal music
  musicMute(true); track.volume = trackVol(); track.play().catch(() => { });
  if (!unlocked) { unlocked = true; const go = () => { if (themeOn() && track.paused) { track.volume = trackVol(); track.play().catch(() => { }); } }; addEventListener('pointerdown', go); addEventListener('keydown', go); }
}
setInterval(() => { if (track && themeOn()) track.volume = trackVol(); }, 1000);

// ---------- on and off ----------
export function applyTheme(on) {
  put(KEY, on ? 'comrade' : '');
  document.body.classList.toggle('comrade', on);
  obs?.disconnect(); obs = null; unwalk();
  if (on) {
    swap = ruOn() ? swapRU : swapEN;
    document.documentElement.lang = ruOn() ? 'ru' : 'en';
    if (!fontLink) { fontLink = document.createElement('link'); fontLink.rel = 'stylesheet'; fontLink.href = 'https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=Russo+One&display=swap'; document.head.appendChild(fontLink); }
    if (!style) { style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style); }
    document.querySelectorAll('svg symbol[id^="i-"]').forEach(s => { if (/^i-(play|news|star|trophy)$/.test(s.id) && !icons.has(s)) { icons.set(s, s.innerHTML); s.innerHTML = STAR; } });
    for (const i of logos.keys()) i.src = logoNow();
    title = title || document.title; document.title = swap(title);
    setTicker(); walk(document.body);
    obs = new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') fix(m.target);
        else if (m.type === 'attributes') fixAttrs(m.target);
        else m.addedNodes.forEach(walk);
      }
    });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder'] });
  } else {
    style?.remove(); style = null; ticker?.remove(); ticker = null; document.documentElement.lang = 'en';
    for (const [s, h] of icons) s.innerHTML = h; icons.clear();
    for (const [i, src] of logos) i.src = src; logos.clear();
    if (title) document.title = title;
  }
  worldOn(on); musicOn(on);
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
