# Sandbox War

Standalone 3D combat simulator for the browser (Three.js, no build, no server). Its own name, fictional islands,
its own missions; all models and images are original designs in code. **Not a remake of an existing game and no
protected designs** (requests for vehicles from films, series or games are implemented as original designs).

All technical details (values, formulas, function names, test helpers): **[IMPLEMENTATION.md](IMPLEMENTATION.md)**.
Vehicle registry and the checklist for adding a vehicle: **[VEHICLES.md](VEHICLES.md)**. Skills: **[SKILLS.md](SKILLS.md)**.
For visitors: [README.md](README.md) with the action cam video at the top and a multiplayer picture (`docs/multiplayer.png`) (animated WebP, `docs/actioncam.webp`; GitHub does not play an MP4 from the repo inline) and screenshots in `docs/` (PNGs reduced to 256 colours; `docs/ingame.png` is the link preview image of `index.html`). GitHub: https://github.com/Ralf1108/SandboxWar,
playable online via GitHub Pages: https://ralf1108.github.io/SandboxWar/ (visits counted with GoatCounter, script in the `<head>` of `index.html`, dashboard https://ralf1108.goatcounter.com) (workflow `.github/workflows/pages.yml`: on every
push to `main` it first runs `node test/sim.test.js` (Node 26), then publishes `index.html`, `css`, `js`, `vendor`; it appends `?v=<commit>` to every
script and style sheet, writes the commit into `<meta name="build">` and into `version.txt`, and `js/update.js` reloads the page in the
main menu when `version.txt` names a newer commit: visitors get a new version without reloading by hand, a running game is never interrupted).

## Running and testing
- Play: open `index.html` in the browser (works directly from disk, no server needed).
- Test: `node test/sim.test.js` (251 simulation tests: flight, vehicles, weapons, mission, money, multiplayer; no browser).
- Screenshots: Edge headless on the GPU, **one at a time** (parallel software-rendered runs froze the PC):
  `msedge --headless=new --enable-gpu --use-angle=d3d11 --window-size=900,500 --virtual-time-budget=7000 --screenshot=out.png "file:///.../index.html?debug=..."`.
  Phone sizes via a helper page with an `<iframe>` (`&touch=1`); `?screen=hangar|loadout|fly|skills` open the menus. Debug parameters: see IMPLEMENTATION.md, section "Test helpers".
- Multiplayer pictures and tests: two or three headless Edge on the GPU at the same time are fine (Ralf, 2026-12-17), each with its
  own `--user-data-dir` and `--remote-debugging-port`, plus a local relay on port 8090. How: IMPLEMENTATION.md, "Multiplayer", "Picture".

## The game in brief
- **Flow:** first visit: create a player (name, one of six funny portraits: pilots, captains, racing drivers).
  Main menu (player card with account and record; Quick start = your vehicle on a random island; Fly; Multiplayer) →
  Fly (game mode, mission list on the left, map and description on the right, difficulty; a click on the map shows it
  large) → Hangar (your vehicles as cards, Choose weapons with a red warning for empty slots, Buy vehicle (two tabs: Ground vehicles, Aircraft = planes and hover) and Skill
  upgrades side by side, red Back on the left, green Take off on the right) → flight with step-by-step tips →
  debrief with numbers (fly again, change loadout, main menu).
- **Hangar during a flight:** standing at the airfield or on the carrier a "Hangar" button appears (key H). It opens
  the same hangar; entering it repairs, refuels and reloads everything for free (the reward for landing). Continue
  flight or H again resumes. Back buttons of the sub-screens lead to this hangar.
- **Pause** (Esc / P, also when the tab loses focus): Main menu (asks first; the flight counts in the record), Hangar
  (at the airfield) and Resume. Settings: gear at the top right of every menu (sound, climb direction, Graphics Auto / High / Low, diagnosis line), also in the pause menu and the debrief. A full-screen button sits left of the gear (desktop and touch; on touch a bubble points at it on the first visit); Settings can switch on a graphics diagnosis line. Name and account stand next to it and
  in flight (not on touch). Back buttons are red everywhere.
- **Money:** only purchases cost: a vehicle (once per player), a weapon per slot (Buy button in the slot list, half
  the price of the replaced weapon back) and skills (cart, Sell all gives 50 % back and asks first). A purchase is refused if the
  account is too small, so the account never goes negative. Take-off, fuel, ammunition, bomb bay, repair and
  reloading are free; the simulation charges nothing. Bought weapons belong to the player per vehicle (`me.paid`).
- **Game modes:** Career (each mission prescribes its vehicle, `W.MISSIONS[id].craft`; weapons free, no money),
  Mercenary (vehicles and weapons are bought, everything destroyed pays), Free play (everything on loan, unlimited
  ammunition and fuel). Difficulty: Easy, Medium, Hard, Invulnerable.
- **Missions** (`W.MISSIONS`): "Strike in the north" (tank column, depot halls, fuel tanks; Career: jet), "Iron road"
  (twin island split by a sea arm: three trains, flak at every station, hangars of the air base; Career: helicopter),
  "Island hopping" (take off from an aircraft carrier; bridges between small islands, radar, depot, outposts; Career:
  star fighter) and a "Random island" (new terrain seed and random defences, in every mode). Then land at or around
  the airfield (grass counts). While the radar tower stands, enemies see and shoot twice as far. Towns are civilian.
- **World:** a railway ring with trains (locomotive, rail gun, flak cars, wagons) runs from station to station; the
  air base sends two or three fighters and two hunter tanks every minute while a hangar stands. The combat area is the map: outside it a red banner says "Return to the combat area" with the metres left; 1500 m
  beyond the edge you explode (`W.BOUNDS`, not when invulnerable). No enemy fires at you
  near your airfield below 150 m; two own flak guns there shoot enemy jets.
- **Vehicles** (health, armour = % less damage per hit, top speed): Main battle tank (500, 30 %, 80 km/h), Heavy twin-gun tank (800, 40 %, 55; two 120 mm guns firing together, missile launchers left and right of the turret, booster on the rear deck), Combat
  motorbike (125, 0 %, 260), Battle bathtub (250, 10 %, 140; front gun, missiles left and right, booster at the back), Rattle roadster (150, 0 %, 110; old open-top car, gun in the radiator, missiles on the running boards), Battle tricycle (100, 0 %, 70; oversized kids' trike, gun on the handlebar, one booster), Attack helicopter (160, 5 %, 250), Flying phone booth (175, 5 %, 150; a classic red phone box hovering on four jets, missiles left and right, booster on the roof), Rocket bus (250, 10 %, 650), Ground-attack jet (200,
  10 %, 500, free), Star fighter (200, 5 %, 800), Star freighter (400, 15 %, 700, two main weapons), Battlecruiser
  (1667, 25 %, 350, 280 m, 12 selectable gun turrets). Prices in `W.PRICES`; table in VEHICLES.md.
- **Weapons:** main weapon (Cannon, Beam laser, Twin laser, Railgun; tank: 120 mm) and stores on the slots
  (Sidewinder, Maverick, HARM, Rocket pod, Bombs, Cluster bomb, Atomic, Hydrogen and Fusion bomb, Drop tank, Booster),
  plus the bomb bay (carpet bombing, size per vehicle). Weapons step: vehicle picture, below it one tile per slot with
  the main weapon as a tile in the middle; a click opens the list, hover shows a tooltip. Favourites can be saved;
  the loadout is remembered per vehicle. Radar (4 km, skill): markers, lock and auto-aim only work inside it. The Sidewinder locks wherever the mouse
  looks, also behind the aircraft, and turns round in an arc.
- **Controls (PC):** the mouse always looks around and aims (crosshair = where the weapons fire), W A S D drive, E / Q
  climb and descend; one command set per control class (aircraft: throttle stays, speed is held, S also sets the air
  brake; hover: stops and holds height when released; ground: slows down), see VEHICLES.md. Left button or Space:
  main weapon. Right button: selected missile or bomb (M / B on the keyboard). Middle button: short press switches
  missiles / bombs, held it is the binoculars (skill). Wheel: type. K action cam (a guided missile fired with it falls for half a second before its motor lights; not in normal fire; K or any fire button leads back, on touch a tap on the picture), C view, V rear view, H hangar, X
  brake (ground, hover), Shift booster, arrow keys fly aircraft by hand, F1 help. No landing flaps, automatic gear.
  Touch: stick and throttle slider on the left (slider held at the bottom = brake), weapon fields in one column on the right (missiles, bombs, main weapon in
  the corner; tap fires, hold fires on, swipe up or down switches the type, dots show the loaded types; the eye tab above the missiles is the action cam); a small red menu button
  under the map opens the pause menu (Main menu, Hangar, Resume). No other small buttons on phones except Boost.
  Kept lean so the game stays visible: name, account and full screen only in the pause menu, stick and slider fade while untouched,
  target text only name and distance (green = in range, grey = too far). Phones show speed and height as numbers plus an HP and a fuel bar
  (landscape bottom centre, portrait under the compass); tablets keep the round instruments.
- **Multiplayer:** one fixed room for everybody on the BlindSwitch relay (https://github.com/Ralf1108/Blindswitch, source in
  `D:\Projects\Blindswitch`): free play on the first island, together against its defences (no hits between players), up
  to 16 players (`MP.max` in `js/main.js`, option `maxMembers`: the relay checks it). The first one creates the world and is host, others get it from the host; start line on the runway by
  room number (1 at the back). Every other player has a colour by room number (`W.MP_COLORS`): a box of corners
  with number, name and distance around the vehicle, a coloured arrow on the map and a coloured dot on the radar. Shot down, or "Restart at hangar" in the Esc menu (above Resume): back on the own start slot in the hangar. Leaving to the main menu leaves the room.
  Esc menu → "Multiplayer options" (own screen; only the player with the lowest number can change it, the others see it): map (a mission island or a new random island; "New world" moves everybody), spawn a random batch of new enemies, auto-spawn on/off (off by default) with a slider for every 15 s to 5 min (the host throws the batches), reset the world. Kill counter: every player counts their own kills (the mission line shows "Kills: N" in every mode), it goes out in the position packet, stays over a respawn and shows in the name tags ("5 kills") and as a ranking table (number, name, kills) in the Esc menu. A joining player gets the world with all damage (wrecks, craters, scorched earth `world.burns`, felled trees). No pause in multiplayer: the world keeps running and the vehicle goes on while a menu is open. Local test: relay
  on `ws://localhost:8090` (used automatically from `file://`), tests in their own room (`&room=`).
  Direct links: players connect device to device with WebRTC where possible (same WiFi, or over the internet with the help of
  public STUN servers from Google and Cloudflare); the relay is then only for meeting and as fallback. The Esc menu shows
  "Connection: WiFi (direct)", "internet (direct)", "internet (via the server)" or "mixed". `&direct=0` relay only,
  `&stun=0` no STUN, `&netinfo=1` adds per player the way of the link and why (troubleshooting).
  No TURN server: without a direct link the data simply stays on the relay. The relay (BlindSwitch 1.0.5) runs on Azure
  and sleeps while nobody plays: the first player after a pause waits up to about 25 s; `/health` shows its state.
  Details and the reasons for the design: IMPLEMENTATION.md, section "Multiplayer".
- **Players:** Change player lists them with Edit (name and portrait, everything else stays) and Delete; profiles in the browser (`sandboxwar.players`): account, skills, record (flights, missions won,
  targets), bought vehicles and weapons, completed missions. The loadout per vehicle and the favourites are shared.
- **Skills:** permanent upgrades on a tile screen: ten base values in levels 1 to 10 (speed, armour, ammunition, fuel,
  self-repair, rate of fire, booster, bounty, range, radar) and abilities (Auto-aim, Auto-fire, Binoculars, Emergency
  repair). See SKILLS.md.
- **Displays:** crosshair, bomb circle (red = target inside), target markers, map top left, compass, analogue
  instruments by control class (`W.HUD`), radar scope in the bar (touch: under the map), weapon fields with image and
  count (EMPTY in red), a coloured badge for what a guided missile hunts (AIR blue, GROUND ochre, RADAR violet; icon only on
  phones and on the hangar tiles, `TF.Art.SEEK`), eye tab for the action cam, target name, distance and weapon ranges beside the aim ring (narrow phones: under it),
  release hint for nuclear weapons, hit marker, texts rising from destroyed targets. Desktop shows the same top right
  corner in flight as in the menus: name and account, full screen, gear (in flight it opens the pause menu; F1 help,
  Esc pause). Main menu and player choice show no game behind them (dark background,
  `html.front`, no 3D frame drawn); the pause menu keeps the running game visible; leaving a game also clears all effects. Sound is fully generated in the browser.

## Structure
All scripts attach themselves to `globalThis.TF` (classic scripts instead of modules, so `file://` works).

| File | Content | runs in Node |
|---|---|---|
| `vendor/three.min.js` | Three.js r188 (MIT), converted once into a classic script; how: IMPLEMENTATION.md, "Three.js" | – |
| `js/terrain.js` | Island layouts (`Te.LAYOUTS`: classic, twin, isles), height map, airfield or carrier, road, rail, towns, trees | yes |
| `js/flight.js` | Vehicle models (`F.KINDS`): jet, star fighter, helicopter, tank, heavy tank, battlecruiser, motorbike, bathtub, roadster, tricycle, phone booth, rocket bus, star freighter | yes |
| `js/world.js` | World state and tables: vehicles, weapons, skills, prices, missions, players, targets, projectiles, events, snapshot (charges no money) | yes |
| `js/update.js` | new version on the server: compares `<meta name="build">` with `version.txt` (at start, every 5 min, when the tab comes back) and reloads in the main menu; does nothing from `file://` or a local server | – |
| `js/blindswitchClient.js` | copy of `blindswitchClient.classic.js` from BlindSwitchClient (`D:\Projects\BlindSwitchClient`): the whole multiplayer network (relay client with packing, rooms, proof of work, direct WebRTC links). Never edit here: change the library, run its tests, copy the file over | yes |
| `js/render.js` | Three.js scene: terrain, sky, models, effects, cameras | – |
| `js/hud.js` | Displays on a 2D canvas, hit areas of the weapon panels | – |
| `js/input.js` | Keyboard, mouse, touch | – |
| `js/art.js` | SVG images: vehicles, stores, icons, portraits, title picture | – |
| `js/sound.js` | Sound (Web Audio, no sound files) | – |
| `js/main.js` | Menus (main menu, Fly, hangar, weapons, skills), players and money, mouse control, game loop | – |
| `IMPLEMENTATION.md` | technical reference of the current state (flow, money, controls, flight model, world, weapons, enemies, rendering, HUD, test helpers) | – |
| `SKILLS.md` | skills: values, prices, where they act | – |
| `VEHICLES.md` | table of the thirteen vehicles, registry and checklist for adding one, control classes, instruments per class | – |
| `README.md`, `docs/` | page for visitors with screenshots | – |

## Working rules
- Commit after every thematic step; keep CLAUDE.md (overview), IMPLEMENTATION.md (details), VEHICLES.md, SKILLS.md and README.md up to date. The docs describe the current state; history lives in git.
- Money is spent only in menus (`js/main.js`) and only if the account covers it; the simulation never charges.
- The simulation (`terrain`, `flight`, `world`) and the network library (`blindswitchClient`) stay free of Three.js and DOM (tests, multiplayer).
- Multiplayer exchanges only plain data (`world.mp.out` → `W.netApply`); new things that change the world for everybody
  (targets, damage, terrain) need a message and a simulation test with two worlds.
- New features get a simulation test; measure values with a Node script, don't guess.
- Vehicles are table entries (see VEHICLES.md); do not add vehicle `if` chains.
- Check every layout change also in phone landscape (740 × 360) and portrait.
- Coordinates: metres, y up, x east, −z north. Vehicle: front −Z, up +Y, right +X.
- All user-facing text (game UI, README, docs) is in English.

## Status
- Playable with thirteen vehicles, all weapons, three modes, three missions on three different islands plus random islands, money, sound, mouse and touch control, multiplayer; 251 tests green.
- Far targets (over 1.8 km) are drawn as simple boxes in one draw call (about 340 instead of 1440 draw calls on the runway); the diagnosis line starts with the frame rate (at most the screen refresh rate, via `requestAnimationFrame`).
- Desktop renders real shadows; sea with waves and shallows; reworked helicopter and battlecruiser models; the tank smashes trees into wood splinters.
- Checked by screenshot (desktop, phone landscape/portrait) and by simulation; mouse control via browser test helper.
- Checked with real clicks in a test browser: buying and swapping slot weapons, take-off, buying in the in-flight hangar (account stays consistent).
- Touch layout checked with real touch events in an emulated phone (740 × 360): stick, throttle, all weapon fields, type switch, action cam, pause.
- Multiplayer checked with two game windows on a local relay (join, positions, missile kill, enemy fire, respawn,
  host hand-over); not checked on the Azure relay, with more than two players or on a phone.
- Graphics setting Auto / High / Low; Auto switches off the shadow map and then lowers the resolution when the frame rate stays under 50. The diagnosis line shows the CPU time of game and drawing per frame. The simulation needs about 0.3 to 0.7 ms per frame after the box test for projectiles.
- Not checked: longer manual flying, a real touch device, frame rate on weak phones, favourites in Mercenary mode, the automatic graphics step-down on a really slow laptop (headless Edge runs at a fixed 30 fps).
- Open: damage effects on flight behaviour; enemy
  guided missiles; further missions.
