# Changelog

## v0.99.15

- **Play on your phone or tablet**: full touch controls. A move stick appears wherever your left thumb lands (push
  it past the edge to sprint), drag anywhere on the right to look, and the FIRE button looks too while you hold
  it, so one thumb can aim and shoot. Buttons for aim, jump, crouch, reload, frag, dash, swap, melee, grapple,
  scan, shop, map and pause, plus gear, mutations and next wave when you can use them. Look with a second stick
  (hold it over to keep turning) or by swiping, and pick for each stick whether it follows your thumb or stays in
  one spot. **Edit buttons & sticks** lets you drag every button and both sticks wherever you like and give each
  its own size. The HUD moves out of your
  thumbs' way, phones start on lighter graphics, the game goes full screen and sideways on Android, and the screen
  stays awake while you play. On iPhone, tap Share and then Add to Home Screen to play full screen.
- **Touch aim assist**: while you move a thumb, the crosshair slows slightly over robots and drifts gently toward
  the closest one you can see. It never snaps and never aims for the head. Optional **Auto fire** shoots for you
  while your crosshair is on a robot. Both are touch only and are off in the aim trainers. Look speed, button size,
  see-through buttons, tap or hold to aim, and buzz on hits (Android) are in Settings > Game.
- **A phone leaderboard**: the Records page now has 💻 COMPUTER and 📱 PHONE boards. Touch runs go on the phone board,
  so aim assist never competes with a mouse. The game checks how a run was really played, not what the device
  claims to be. Aim assist only turns on after it sees two thumbs moving at once, and only ever helps a real finger.
  Using a mouse, keyboard or controller turns it off for the rest of that run, and a run that mixes the two
  doesn't count on either board.
- **Underground Line is fully underground**: the metro now fills the whole map. Every tunnel and station has a roof,
  there are no holes to the sky and no way outside, and no weather reaches you down there.
- **Smoother when frames drop**: a new Auto motion blur (now the default) only switches on when your frame rate falls
  behind, and smears the picture along the way you're turning, so it still looks smooth instead of jumpy. When the
  game is keeping up, there's no blur at all. Works on Medium and up; you can change it in Settings.
- **Lighter far away**: buildings far from you skip their fine surface bumps, which you can't see from there anyway.
  Up close they're back to full detail.
- **Aim trainers on the shooting range**: five new mini games next to the four courses, each with its own
  leaderboard. **Gridshot** (pop orbs on a grid, keep a streak going), **Tracking** (keep your bullets on an orb that
  zig-zags and drops), **Reflex** (your average reaction time over 10 rounds), **Micro** (tiny far-off orbs that
  shrink away) and **Friend or Foe** (shoot the robots, never the blue civilians).
- **The final kill**: the last robot of every wave goes down in slow motion, with the camera swinging round to
  watch. The better the shot, the bigger the mess: an arm or leg tears off spraying, a body shot bursts it, and a
  headshot blows the head apart, sets the body fountaining and splashes your screen. Explosions are the messiest
  of all. Solo only; you can switch it off in Settings (Final kill slow-mo).
- **More blood**: hits spray more and further, leave a mist, paint the walls behind in bigger splats, and deaths
  burst harder with more chunks and bigger pools.
- **More things break**: sandbag walls burst in sections, oil drums can be shot open (red ones explode and set off
  any others nearby), and low concrete blocks crumble. Bits of wood, sand and stone now fly off in their own colours.
- **Robots move more like people**: their legs have real knees now, so they bend as they walk and run. They
  breathe when standing still, lean and sway as they walk, and turn their heads to watch you. Same robots, a bit
  more polished: smoother rounder shapes, elbows and metal toe caps.
- **Graffiti**: somebody has been busy. Every map now has one big wall near the start with "benis cool" sprayed
  across it.
- **The daily banana is gone.**

## v0.99.14

- **Fire mode on the ammo counter**: a small badge next to your ammo shows how your gun fires. One bullet means
  single shot, three means burst, a row means full auto. Dots underneath show which setting you're on, and it
  flashes when you switch.
- **Better lighting everywhere**: a cooler sky light, a warm glow bouncing up off the ground, and a warmer, lower
  sun, so lit walls glow, shade turns soft blue and shadows stretch further.
- **Solid rocks**: big boulders around hills, rivers, ponds and canyons are solid now. You can't walk or shoot
  through them any more, small ones you can step up onto, and none of them block a cave entrance.
- **Round tanks feel round**: you could walk half a metre into the side of a storage tank. Not any more, and the
  stairs now meet the tank properly.
- **No more hopping up steps**: the rough rock steps up hills and over tunnels, and the tiers of sand dunes, were
  just too tall to walk up, so you had to jump every one. Now you can walk straight up them.
- **Tidier ruins**: rubble is either low enough to step over or tall enough to hide behind, so it stops snagging
  your feet, and fallen stones rest on top of the walls instead of floating in mid-air.
- **Fairer hitboxes**: a shot that hits something on a robot's head (goggles, a helmet rim, a visor) now counts
  as a headshot, and bullets pass through a robot's gun to the robot behind it instead of being soaked up.
- **Crouching players in PvP** are hit where they actually are. Before, a crouching player's head counted as
  lower than it looked, so a headshot only landed on the neck.
- Outdoor stairs no longer poke out through the arena wall, and top bunks have legs.
- **Faster on every preset**: the maps themselves are drawn in far fewer pieces. Busy towns like Downtown, Maple
  Suburbs and Dust Outpost were up to 10 times more work to draw than other maps, whatever preset you picked (every
  window, crate, door and jump pad was drawn on its own). Now they cost about the same as the rest. Windows and
  crates still smash the same way.
- **Faster big fights**: robots are drawn in far fewer pieces (about 40% fewer), which helps most on Macs and in
  busy waves. They still shatter into every last bolt when they die.
- **A much better graphics test** (Settings > Graphics > Test this Mac): it used to test on the menu, with a
  small map seen from the sky and nothing going on, and keep settings that only just kept up. So it could say
  60 FPS and then give you 30 in a real fight. It also saved more clouds, rain and ground detail than it had
  tested. Now it walks through a busy town at eye height with 22 robots, gunfire and explosions, tests every
  setting a bit bigger than it really is so there's room to spare, runs the winner again for 5 seconds before
  keeping it, and saves exactly what it tested. You can watch your FPS live while it runs. If your browser is
  holding the game at 30 FPS to save battery, it tells you instead of building a 30 FPS setup.
- **Hold FPS**: a setup made by the test remembers its frame rate. If real play keeps falling short of it, it
  turns down one more thing (and tells you what) until it holds. You can switch it off in Custom.
- **No more stuck at 60 on Mac**: on 120 Hz MacBooks the game could drop to a steady 60 FPS after a slow moment
  (like a map loading) and stay there for the rest of the session, whatever preset you picked. Now it starts over
  when you change graphics or a map loads, and goes back up to 120 by itself when there's room.
- **A new FPS counter** (Settings > HUD): a proper panel under your cash with real 1% lows, how long the game,
  the drawing and the graphics chip take each frame, and what's holding your frame rate back right now (your
  screen, a frame cap, the processor or the graphics chip), plus how fast it could go without that limit.
- **Custom graphics, rebuilt**: two meters show how hard your setup works the graphics chip and the processor,
  with every preset marked on them, next to your live FPS. Every option has a cost tag. New options: shadow
  range, shadow updates, soft or sharp shadow edges, bot shadow range and minimap updates, and resolution is a
  slider now. Hold **HOLD TO LOOK** to see the game behind the menu, save up to three setups, and share them with
  a code.

## v0.99.13

- **Unique weapons and unique gear**: two new tabs in the buy menu. Unlock them by playing, or find them. Gear includes
  a Squad Beacon and a Captain's Whistle that summon bots to fight on your team (press Z), Pocket Winter, a Treasure
  Compass, a Lucky Coin and a Phoenix Charm.
- **Treasure chests**: well hidden inside houses, buildings, caves and tunnels, and most floors have none. Inside is
  ammo, health or something unique that stays unlocked.
- **Armour**: a new buy menu tab with eleven suits, each with its own strengths.
- **More melee, with attachments**: a Boarding Spear, Flanged Mace, Butcher Cleaver, Frying Pan, Glow Blade and three
  unique melee weapons. Melee weapons now go in the Gunsmith with edges, handles, grip wraps and elemental cores.
- **New boss, Glacier**, and every boss has a new trick: shields, leaps, a magnet pull, bomb runs, frost and rocket
  volleys.
- **Champion page**: celebrates the best player on the leaderboard and plays back their runs.
- **PvP in co-op**: the host can now turn on PvP in the party menu, so everyone in the game can shoot each other as
  well as the bots. Bullets hurt less than they do against bots, so a fight lasts more than one shot, and a downed
  player can still be revived.
- **No more surprise hits in co-op**: if you dodge a bot's shot on your screen, it now really misses you. Before,
  players other than the host could take damage from shots they'd dodged. Sniper shots, Arc Walker zaps and Leech
  tethers aimed at your friends now show on your screen too.
- **Multiplayer is now called Co-op** in the menu.
- **Shooting range**: a new mode on the Play screen. Four courses (Speed, Precision, Long Range and Moving), each
  with a fixed gun and its own leaderboard. Beat your best, then beat everyone else's.
- **Maps rebuilt**: towns now have real streets, pavements, street lights and crossings, lined with full houses:
  a hallway, a living room, kitchen, bathroom and study, bedrooms upstairs, some with a garage, a balcony, a pool or
  a shed out the back. Six new kinds of landscape: Overgrown Jungle (giant trees, treehouses with rope bridges,
  rivers), Lost Temple, Green Highlands (hills and streams), Old Mine (a maze of timbered tunnels and caverns),
  Red Canyon and Maple Suburbs. Crystal Caverns is now one big cave system, and Underground Line a network of metro
  tunnels with stations and a wrecked train.
- **Kills hit harder**: a split-second freeze and a camera kick on every kill, longer for headshots and bosses.
  Turning off screen shake in Settings turns this off too.
- **Fairer co-op bosses**: bosses and the Titan get tougher for each extra player, and a few more elites show up.

## v0.99.12

- **Always on the newest version**: the game now updates itself while it's open. When a new version comes out, it
  reloads the next time you're on the menu, never during a run, in a co-op lobby or while you're typing.
- **Joining a friend's game works more reliably**: if the host's connection blips, their game now reopens the room
  straight away, and joining tries again before saying there's no game with that code.

## v0.99.11

- **Messages and gifts from staff**: the Pastel Siege team can now send a message to your screen, or a gift like cash,
  a heal or a special gun, straight into your game. Gifts that need a run wait for your next one.
- **Staff panel**: the staff tools have a new name and more of them, so moderators can sort out problems faster.

## v0.99.10

- **Join co-op games instantly**: joining a friend's game now connects straight away instead of trying another way for
  several seconds first.
- **Co-op on more networks**: co-op now connects through brandvogel.com, which school and work Wi-Fi lets through more
  often.

## v0.99.9

- **News by email**: the Pastel Siege team can now send news, like a new address or a big update, straight to the
  email on your account.

## v0.99.8

- **Co-op connections hold on better**: if the backup connection behind a co-op game drops, the game quietly opens it
  again, so friends can still join.

## v0.99.7

- **Bigger name tags**: other players' names and health bars in co-op are now about twice the size, so they're easy to
  read at a glance.

## v0.99.6

- **Smoother players in co-op**: other players glide between updates instead of jerking and bobbing up and down, their
  legs keep an even step, and they stop striding while they jump or fall.
- **New name tags**: sharper, the same size on screen at any distance, with a small health bar under the name.

## v0.99.5

- **Admins can drop into solo runs**: from the ADMIN page, an admin can now JOIN a signed-in player's solo run, not
  just co-op games, to help out or check a bug report. You always see a message when an admin joins, and your run
  becomes a co-op run from then on. Nothing changes for your friends: they still only see JOIN when you host co-op.

## v0.99.4

- **What's new on the Play screen**: the latest update's highlights sit in their own card on the front page, and the
  first time you open the game after an update, a box shows you everything that changed.
- **Updates page**: a new page in the side menu lists the changes in every version, newest first. They're also on the
  website at pastelsiege.com/changelog.
- **Discord**: join the Pastel Siege Discord from the Play screen or the side menu. Every new update is posted there
  automatically.

## v0.99.3

- **Stamina**: a new bar under your health. Sprinting, sliding, dashing, double jumps, wall runs and wall kicks use it,
  and it refills a moment after you stop (half as fast in the air). Run it dry and you're winded until it's back to a
  quarter: no sprinting or moves, and hops don't gain speed. A third upgrade track, **Stamina**, sits next to Health
  and Speed: each level adds 15 stamina and refills it faster (100 at the start, 250 maxed).
- **Every building has windows**: rows of windows spaced along every wall, and a second row upstairs on tall
  buildings. Before, short walls and some long ones were blank.
- **Movement reworked**: quick, even starts and stops (full speed in about 0.15 s, stopped in about 0.2 s) instead of a
  floaty blend; backpedalling and strafing a little slower than running forward; you keep your speed in the air when you
  let go of the keys, and air steering turns you without speeding you up.
- **No more jumping or vaulting through windows**, even broken ones. Shots, sight and grenades still pass through a
  broken window.
- **Buildings**: textures line up across the joins between wall pieces and start at the ground, a whole building uses
  one surface (no more brick turning into planks or plaster partway along a wall), and large soft patches of weathering
  and grime break up the repeating tiles.
- The Google and Discord sign-in buttons are exactly the same size.
- **Pick your username box can't vanish**: Esc no longer closes it, and it comes back on the menu until a new Google /
  Discord player has chosen a name.
- **Password reset fixed**: the reset link now always ends at a "Choose a new password" box with **New password** and
  **Confirm new password**. A reset or sign-in link opened in a different browser (or from another copy of the site) asks
  "This link signs you in as … Continue?" instead of being ignored, and an expired or used link says so and explains how
  to get a new one.

## v0.99.2

### More ways to sign in
- **Continue with Google** and **Continue with Discord** on the sign-in screen. New players pick their username once; a Google or Discord account with the same email as an existing account joins it.
- **Forgot password?** emails a reset link; opening it signs you in and asks for a new password.
- **Email me a sign-in link** signs you in without a password.
- Links only work in the browser that asked for them, so a forwarded link can't sign someone into your account.
- Google sign-in uses Google's own button, so Google names pastelsiege.com instead of the account server's address.
- New **Terms of Service** (`/terms`) and **Privacy Policy** (`/privacy`) pages, linked from the sign-in screen.

## v0.99.1

### Security headers
- New `vercel.json` gives the website proper security headers on Vercel (which ignores the old `_headers` file):
  - **Content-Security-Policy**: the page may only load code from itself and jsdelivr (three.js, PeerJS), and only connect to itself, Supabase, the relay and the PeerJS server, so an injected script can't load from or leak data to anywhere else.
  - **No embedding** on other sites (stops click-jacking and fake copies wrapping the real game), HTTPS-only (HSTS), no camera, microphone or location access, and safer referrer and opener settings.
  - **Caching**: versioned game files are cached forever; the page, `sw.js` and the manifest are always checked for updates.

### Faster on every computer
- **Fixed a big slowdown when a run starts.** The game was drawing about 80 gun pictures for the shop and menus *during* play, one per frame, each building a full 3D gun and compiling its shaders. That held many computers near 30 FPS on every preset for the first minutes of a run. Now only pictures you can actually see get drawn during a run (at most one a second), the rest wait for the menus, and compiled shaders are kept instead of thrown away after each picture.
- Shaders no longer make the browser stop and wait while they compile (the error checks that forced it are only on while developing), so new effects and guns appearing mid-fight don't hitch.
- Potato and Low drop the expensive extras on guns, robots and props (clear coat, sheen, brushed-metal streaks, fine bump maps): the biggest per-pixel cost on a gun that fills a big part of the screen.
- The FPS counter (Settings > HUD) now shows **CPU** and **GPU** time per frame, so it's clear whether the computer or the graphics chip is the limit.
- **Battery saver warning:** browsers in Energy Saver / Low Power Mode hold every page at 30 FPS whatever the settings. When the game sees frames arriving exactly 33 ms apart while it only needs a fraction of that, it says so once, with how to turn it off.

### Custom graphics
- **Custom** is always in the Quality list, and choosing it opens an editor: resolution, shadows, post effects, glow, edge smoothing, materials & effects, surface bumps, ground details, bot detail range, outline range, rain & snow, clouds, far bot updates and HUD updates. Each row says roughly how much it costs, so it's easy to see what to turn down first.
- **Start from** copies any preset into Custom as a starting point. The graphics test still builds a Custom preset, and now you can change it afterwards.

### Gun position
- Guns sit a little closer to the middle and higher, and move further in on narrower screens (16:10 laptops, tablets, phones), so the gun, the casings flying out and the reloads stay in view instead of behind the ammo panel.
- The ammo panel is smaller.

### Guns
- **Pistol slides cycle like the real thing:** they slam back about a third of their length, pause as the case flies, spring forward and settle. On the last round the slide locks back until you reload. Dual pistols too.
- **Spent cases stay on the floor** for 20 seconds (25 on High, 30 on Ultra, 12 on Potato), and twice as many can lie around at once.
- **Bassier, thumpier shots:** a kick-drum style thump (a fast pitch drop, lightly saturated so it comes through on laptop and phone speakers), a fuller low body, a softer crack, and the master compressor lets more of the punch through.
- **Reloads get slicker as your player level goes up**, on every gun (and up to 22% faster on top of each gun's level perks):
  - Lv 1-4: a careful mag swap. Lv 5-9: smoother and quicker.
  - Lv 10-14: the new mag twirls in your fingers; pistols drop the slide with the thumb instead of racking it.
  - Lv 15-19: a wrist flick throws the old mag clear, the new one flips end over end into the well.
  - Lv 20: the movie reload: flick the old mag away, toss the new one up spinning, roll the gun under it and catch it.
- **Detailed inspects** (hold the inspect key; three per gun, in turn): the full check (run your hand along it, turn it to see both sides, press-check the chamber, half-drop the mag to see the rounds, slap it home), the showcase (look down the sights, roll it to see underneath, tap the side), and the roll. Revolvers swing the cylinder out and spin it, break-actions crack open, bolt guns work the bolt.

### Melee
- Melee weapons are held higher and every swing stays on screen (overheads and upswings used to end below the bottom edge). Two-handed swings no longer stretch the off-hand arm across your view.
- **Five new melee weapons:** Combat Tomahawk, Crowbar, Kukri, Shock Baton (its hits stun bots for a moment, crackling with electricity) and a two-handed Fire Axe.

### Robots bleed oil
- Robots now spill **black oil with the odd squirt of glowing coolant** instead of blood, and their oil leaves shiny stains with a rainbow film like a real oil slick.
- Every hit throws **sparks** and sometimes an **electric arc** from torn wiring. Dying robots **short-circuit**: arcs crackle all over them with a blue-white flash and a shower of sparks. Their flying parts keep sparking as they tumble and scrape sparks off the floor.
- Settings: "Robot insides" (Oil & sparks, Red blood, Paint, Off) and "Gore" (Carnage, Over the top, Normal). Over the top is the default. Saves that had Red switch to Oil once (you can switch back).

### New robots
- **Rocketeer** (floor 8+): hangs back and fires splashing rockets.
- **Arc Walker** (9+): walks in close and arcs electricity into you; each zap slows you for a moment.
- **Sentry** (9+): a planted turret that never moves and never stops firing.
- **Leech** (10+): a drone that latches on, drains your health and heals itself with it.
- **Mortar** (11+): lobs shells from far away; a glowing orange ring shows where each will land.

### Bosses
- **Four bosses take turns**, one per floor, each with its own look and attacks, two rage phases (at 2/3 and 1/3 health: faster, bigger attacks, and backup arrives) and attacks that get stronger and more frequent the higher the floor:
  - **Warden** (now with glowing vents, exhaust stacks and a sensor mast): cannons and rockets, then **missile rain**, rings marking where shells land, more each phase.
  - **Ravager** (dark red, spiked shoulders and spine, horns): a shotgun up close, **charges** straight at you, and from phase 2 **slams the ground** (jump the shockwave).
  - **Tesla** (blue, with humming coils): chain lightning at long range, **lightning strikes** all around you, and an electric **overload nova** up close in phase 3.
  - **Overseer** (a giant flying eye): rapid fire and a burning **laser sweep** across the ground (two crossing sweeps from phase 2), and it calls Hornets.
- The admin panel can spawn each boss.

### Maps: doors, windows and things that break
- **Doors** in doorways: a proper frame, a panelled door with hinges and a handle on each side. They swing open (away from you) as soon as you or a bot walks up, and close behind you. Shut, they're solid: they block you, and bullets from both sides.
- **Glass windows** with a frame, a cross bar and a sill. You and the bots can see through them, but they stop bullets and bodies until they're broken: one shot or blast shatters them in a shower of glass.
- **Breakable wooden crates**, built like real ones (dark corner posts, plank faces, a cross brace, metal corner brackets). They take a few hits, then splinter apart into planks and dust, and bots path through the gap. Explosions break everything nearby.
- In co-op, broken glass and crates break for everyone.

### Weather
- **Wet ground, puddles and snow on the world itself.** In rain, floors and walls soak up over about 10 seconds, turning darker and glossy. Over the next half minute puddles collect in low spots on flat ground, with soaked dark edges. They mirror the sky (brightest at low angles, like real water), raindrops ripple their surface, and ray-traced reflections add the world on top when they're on. In snow, white settles on everything that faces up. Everything dries off or melts slowly once the weather clears.
- **Rain** is soft streaks that face you and slant with the wind, instead of thin lines, and there's more of it.
- **Splashes**: bright rings spread where drops land (twice as many as before), and close by little droplets jump up and fall back. Puddles ripple with every drop.
- **Hail**: a new weather. Ice pellets pour down and clatter all around, bounce off the ground, leave a light white cover, and sting (a little damage) when you're out in the open. Get under a roof.
- **Splashes under your feet**: walking on wet ground kicks up small splashes, running through puddles sends up big ones (with a splashy sound), landings splash, and slides spray water.
- **Runoff**: water pours off the corners of building roofs in the rain and splashes where it lands.
- **Snow footprints and slide trails**: once snow has settled you leave a trail of footprints (with a little kick of snow) and long grooves where you slide. None under roofs.
- Potato now has rain too (it had none), and rain is brighter and easier to see on every preset.
- **Admin panel > Weather tab**: switch to any weather instantly, keep it on every floor, turn night on or off, and set rain/snow amount, wind, puddles, snow cover, fog and splashes with sliders. SOAK / SETTLE NOW skips ahead, DRY OUT clears the ground, and LIGHTNING AT CROSSHAIR calls a strike where you aim (in any weather).

## v0.99.0 (unreleased)

### Changed: new player characters

- Players are armoured spacefighters, in co-op and on the Character screen. Each has a glossy helmet with a gold mirror visor, layered armour plates, pauldrons, gauntlets with a wrist computer, knee pads, mag boots and a life-support pack.
- Your look paints the character: **Shirt** colours the armour, **Pants** the legs and **Visor** the visor tint and every glowing strip. Hats and back items sit on the new body.
- Characters bend their knees when they walk and crouch, and hold their rifle with both hands.
- Each character is merged into about 35 draw calls, so four friends cost about the same as the old robots.
- Your first-person arms match: armour gauntlets in your shirt colour, a cream suit, dark gloves with armoured knuckles, and a vent and wrist computer glowing in your visor colour.

### Added: reload animations for every kind of gun

- Your left arm has a real elbow now, so the hand can reach anywhere and the arm follows.
- **Magazine guns** tilt to show the mag well. Empty reloads drop the old mag, which falls to the floor and stays there for a while. Partial reloads keep the old mag and put it away. Your hand fetches a fresh mag from the pouch, seats it and taps it home.
- Empty reloads then finish the gun's own way: ARs slap the bolt catch, AKs and SMGs rack their charging handle, bolt guns work the bolt, and pistols rack the slide, which stays locked back until then.
- **Shotguns and lever guns** load each round by hand, with the shell visible in your fingers, then pump at the end.
- **Revolvers** swing the cylinder out, dump all six cases, load and flick it shut.
- **Double barrels** break open, pop both hulls and load two fresh ones.
- **Bullpups and P90-style guns** reach behind the grip or over the top for the mag.
- Sounds follow the animation: mag release, pouch, seat, tap and rack.

### Added: more gun animations

- **First draw.** The first time you pull out each gun in a run, you rack it, check the mag, spin the cylinder or snap the action shut.
- **Idle fidgets.** Stand still for a while and you glance at your wrist computer or check that the mag is seated.
- Changing **fire mode** flicks the gun a little.
- **Pistols** are held at high ready, muzzle up, while sprinting.
- The gun tucks back when you stand right against a wall.
- The pump moves your hand with it.

### Changed: shell ejection

- Spent cases are real shapes: bottlenecked rifle brass, short pistol cases, bigger sniper cases and red shotgun hulls with brass heads.
- Cases come out of the gun's ejection port and tumble end over end. They bounce off walls and land on roofs and crates, not only the ground. They lie flat, tink as they bounce, and stay down for 3 seconds (Potato) up to 45 (Super Ultra).

### Changed: better guns

Guns have surface detail: stippled polymer grips, brushed metal, raised wood grain, and handling marks that change how shiny the paint is.

### Changed: the world looks more detailed

- **Surface relief.** Walls and ground have detail that catches the light: mortar lines, plank gaps, corrugated metal, paving seams and sand ripples. It's on from Medium up.
- **Ground clutter.** Pebbles, rocks and tufts of grass (or dry grass, snow lumps or toy bricks, depending on the map) are scattered over open ground. There are more on higher presets and none on Potato and Low.
- **Light.** The sun is lower, so buildings cast real shadows and walls have a lit side and a shaded side. The sky fill is a little softer.

### Added: ray tracing settings

- **Settings > Graphics > Ray tracing**: Off, Performance, Quality or Max, or Preset, where Super Ultra uses Max.
- Rays are traced through the scene for soft shadows in every corner, coloured light bouncing off nearby walls, glossy reflections (mirror-like on wet ground in the rain) and sun rays.
- Results are smoothed over several frames and follow the camera, so the noisy speckle of the old Super Ultra pass is gone. Performance and Quality work at half resolution, which is much cheaper.
- Ray-traced reflections and sun rays can each be turned off.
- New **motion blur** (Off, Low or High) smears the world when you turn fast. Your gun stays sharp.
- Pause screens get extra passes, so screenshots are smooth straight away.

### Changed: faster first-person drawing

The gun and arms you hold are merged per material: about 35 draw calls instead of 90 to 130.

### Added: a relay server for blocked networks

- `relay/` holds the backup relay that multiplayer already knew how to use but that was never written. It runs on a homelab behind a Cloudflare Tunnel, so school Wi-Fi sees an ordinary secure website. It's the fallback when a direct connection or the PeerJS matchmaking server is blocked.
- It refuses other websites, full games and floods of messages, and drops connections that go silent. It includes Docker and Docker Compose files, setup steps and tests.
- The game uses it automatically: `RELAY_URL` in `net_v0.99.0.js` points at `wss://relay.pastelsiege.com`.

## v0.98.0 (unreleased)

### Changed: the menus are redesigned

Same colours, fonts and chunky look, with one set of parts for every page.

- **Pages down the left.** Every page is always one click away in a side list, instead of hidden behind the ☰ button. On small windows the list slides out from the left.
- **A title bar on every page** with the page name, what it's for, fullscreen and your account.
- **Play** puts difficulty first, then one big DEPLOY, then Daily Tower and Training side by side. Your level, records and today's quests sit in their own column, with your streak and next level reward.
- **Settings**: on/off options are switches, every help note sits under its setting, and rows line up.
- **Armory** groups guns by type, with shorter cards.
- **Help** splits the controls into Moving, Shooting and Gear and menus, and lists every key you can rebind. The other help is split into cards.
- **Multiplayer, Records, Character, Awards and Bestiary** use the same card layout.
- **Pop-ups** (sign in, saves, email) have one title size, full-width fields and tidy button rows.
- **New icons.** Every button uses one hand-drawn icon set in the game's outline style, instead of a mix of emoji and symbols that looked different on each computer. That includes the page list, top bar, account, buy menu sections, pause, game over and close buttons.
- **New buttons.** Every button has one shape: an ink outline, a raised shadow and a soft bevel, and it sinks in when pressed. There are three sizes and an icon on every button. The top-bar **Sign in** button is now a solid navy button, and once you sign in it shows your initial, name and save status. Daily Tower, Training and "Which save do you want?" use large icon tiles.
- **More room around text.** Help notes, hints and messages no longer sit right against buttons and their shadows.
- **Pause** has a wider layout with settings beside the buttons, and **Game over** shows its stats in three even rows with Play again and Main menu side by side.

## v0.97.0

Versions now use semantic versioning: v97 is 0.97.0. Older entries are renumbered the same way.

### Fixed: "Which save do you want?"

- It no longer appears when progress is the same, when only settings or daily quests differ, or after signing out and back in.
- Nothing uploads while the question is unanswered, or before your account save has been checked, so it can't be overwritten first.

## v0.96.0

### Changed: accounts use real emails

- New accounts need a username, an email and a password, and the email must be confirmed before signing in.
- Accounts without an email must add and confirm one the next time the game opens. The box can't be closed, except by signing out.
- Sign in with your email. Accounts that haven't added one yet sign in with their username.
- While Supabase's "Confirm email" setting is off, new sign-ups are paused and nobody is asked for an email.

### Fixed: menus and HUD

- **Style-name clashes.** Detailed inspect no longer puts a solid panel over the game, mutation descriptions no longer fade away, and the HUD weapon name, armory cards and built-in mutation tag no longer pick up another element's style.
- **One set of button sizes.** Dialog rows, friends, admin and leaderboard buttons match; the graphics test button is small again; the top bar and pages span the full width.
- **One type scale** (10 to 64 px, 13 sizes instead of 34), larger settings explanations and popup titles, consistent card and screen titles, fewer corner radii and border widths.
- Co-op host buttons, HUD counters and top chips, Rampage/Frenzy banners, short-window Deploy button and assorted spacing. Overridden old styles removed.
- Minimap and name-tag text follow the Font setting.

### Fixed: game

- Glass Cannon, one-hit kills, Smite, Kill aura and executes now kill armoured bots.
- A Titan no longer jumps to phase 3 after continuing a run; friends' hits now advance its phases, and a friend's game no longer spawns its own backup.
- Continuing a run keeps night waves, door and weather effects on bots, the "took damage" flag and the run's XP.
- Joining a friend's game no longer deletes your saved run; importing a save from the pause menu is no longer overwritten by the current run.
- Controller A on the menu continues a saved run instead of replacing it.
- Daily Tower or a friend's game no longer changes your chosen difficulty.
- Co-op guests earn weapon XP and mutation progress for their kills.
- A grenade being cooked is put away when you pause or open a menu.
- Backspace now clears a keybind, and on-screen key hints follow your keybinds.
- The normal Leech MP has its own description again, and Pip-9 upgrades keep the Rapid-Fire Barrel bonus.
- Laser dot shows on walls; the boss bar names the Titan.
- An abandoned multiplayer attempt can no longer end a newer one, hosting errors stay on screen, and junk network data is rejected.
- Names and messages from other players are escaped before being shown.
- Account token refresh runs once at a time; space and arrows work in text boxes on game sites.

## v0.95.0 — 2026-11-26

### Fixed

- **Legacy saves are no longer wiped.** In `skins_v95.js` the migration check was swallowed by a trailing `//` comment, so a pre-checksum save was treated as tampered, deleted, and the player was told "SAVE PROTECTED". The check now runs and is covered by a regression test.
- **The admin Leech is reachable again.** It shared the id `leech` with the normal Leech MP, so both admin buttons handed over the SMG. The admin version is now `leechadmin`.
- **No more spawning inside a staircase.** On rare map seeds a staircase reached into the spawn pad. The generator now nudges the spawn to the closest clear spot.
- **Daily streaks survive clock changes.** "Yesterday" was calculated as `now - 24 hours`, which lands on the wrong calendar day after a daylight-saving switch. It now subtracts one day with `Date.setDate()`.
- **Rebinding reads the bindings you give it.** `rebind()` used the game's currently applied key map instead of the `binds` argument, so editing a copy could swap the wrong actions.
- **Multiplayer shots are validated.** A malformed `shot` message could throw or feed `NaN` into the tracer renderer.
- **The weapon card tells the truth.** It claimed "headshots one-tap" for every gun; it now reports the real headshot count. The Monolith suppressor's 10 m hearing radius is no longer shown as 14 m.
- **A damaged saved run can no longer break the menu.** `loadRun()` checks the pieces the Continue card reads before using them.

### Added

- `package.json` with `npm test` / `node --test` and a local `serve` script.
- 38 tests covering save sealing and migration, weapon and attachment data, map generation, daily quests, levelling, controls, crosshair share codes, and run rewards.
- `CHANGELOG.md` and a `.gitignore`.

### Changed

- All modules renamed from `*_v94.js` to `*_v95.js`, and the service-worker cache version bumped, so returning players receive the fixes instead of cached v0.94.0 files.
- `_headers` now uses proper `#` comments instead of pseudo C-style comments that were parsed as path rules.
- Removed a dead `JSON.parse` in the save-import confirmation.
