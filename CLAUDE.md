# Sandbox War

Standalone 3D combat simulator for the browser (Three.js, no build, no server). Its own name, a fictional island,
its own mission; all models and images are original designs in code. **Not a remake of an existing game and no
protected designs** (the folder name `A10-Cuba` is only the project folder; requests for vehicles from films or
series are implemented as original designs).

All technical details (values, formulas, function names, test helpers): **[IMPLEMENTATION.md](IMPLEMENTATION.md)**.
Vehicle registry and the checklist for adding a vehicle: **[VEHICLES.md](VEHICLES.md)**. Skills: **[SKILLS.md](SKILLS.md)**.
For visitors: [README.md](README.md) with screenshots in `docs/`. GitHub: https://github.com/Ralf1108/SandboxWar,
playable online via GitHub Pages: https://ralf1108.github.io/SandboxWar/ (workflow `.github/workflows/pages.yml`: on every
push to `main` it first runs `node test/sim.test.js`, then publishes `index.html`, `css`, `js`, `vendor`).

## Running and testing
- Play: open `index.html` in the browser (works directly from disk, no server needed).
- Test: `node test/sim.test.js` (195 simulation tests: flight, vehicles, weapons, mission, money; no browser).
- Screenshots: Edge headless on the GPU, **one at a time** (parallel software-rendered runs froze the PC):
  `msedge --headless=new --enable-gpu --use-angle=d3d11 --window-size=900,500 --virtual-time-budget=7000 --screenshot=out.png "file:///.../index.html?debug=..."`.
  Phone sizes via a helper page with an `<iframe>` (`&touch=1`); `?screen=loadout` opens the loadout screen. Debug parameters: see IMPLEMENTATION.md, section "Test helpers".

## The game in brief
- **Flow:** first visit: create a player (name, one of six funny portraits: pilots, captains, racing drivers). Main menu (player card with
  account and record, two buttons: Quick start = your vehicle on a random island; Fly = game mode, mission list on the left (with random island)
  and its map and description on the right, difficulty, then Back / Hangar) → Hangar (your owned vehicles as cards to pick from, Choose weapons with a red warning for empty slots, Buy vehicle and Skill upgrades side by side, Take off). **Money:** only purchases cost (a vehicle once per player, a weapon per slot with the Buy button in the slot list and half the price of the replaced weapon back, skills); a purchase is refused if the account is too small, so it never goes negative. Take-off, fuel, ammunition, bomb bay, repair and reloading are free. Bought weapons belong to the player per vehicle (`me.paid`); skills go into a cart and are bought together, Sell all gives 50 % back. No enemy fires at you near your airfield below 150 m; two own flak guns at the airfield (or on the carrier) shoot enemy jets. Clicking the mission map in the Fly screen shows it large.
  Settings: gear at the top right of every menu (overlay). → sortie
  from the airfield with step-by-step flight tips → debrief with numbers (fly again, change loadout, main menu). Standing at the airfield a "Hangar" button appears (key H; help is F1): it opens the same Hangar screen as before take-off (owned vehicles, Choose weapons, Buy vehicle, Skill upgrades); entering it repairs, refuels and reloads everything for free (reward for landing); Continue flight (or H again) resumes the sortie. The bomb bay is free. Back buttons of the sub-screens lead to this hangar. Esc: pause with Main menu (asks first; the flight counts in the record), at the airfield the Hangar, and Resume. Leaving the tab or window pauses.
- **Game modes:** Career (each mission prescribes its vehicle, `W.MISSIONS[id].craft`: jet, helicopter, star fighter; weapons free, no money), Mercenary (vehicles and weapons are bought, everything destroyed pays),
  Free play (unlimited ammunition and fuel). Difficulty: Easy, Medium, Hard, Invulnerable.
- **Missions** (chosen under "Mission, game mode and difficulty", `W.MISSIONS`): "Strike in the north" (tank column, depot halls,
  fuel tanks), "Iron road" (twin island split by a winding sea arm: three trains, flak at every station, the hangars of the air base),
  "Island hopping" (take off from an aircraft carrier; small islands, bridges between three of them are main targets, plus radar, depot, outposts), and a "Random island" (level generator:
  new terrain seed and random defences). Then land at or around the airfield (grass counts). Radar tower: while it
  stands, enemies see and shoot twice as far. Four towns are civilian.
- **World:** a railway ring with two trains (locomotive, rail gun, flak cars, wagons) runs from station to station; the air base in
  the north sends two or three fighters and two hunter tanks every minute while a hangar stands.
- **Vehicles** (health in points, plus armour = % less damage per hit; top speeds tank 80, bike 260, heli 250, bus 650, jet 500, star 800, freighter 700, ship 350 km/h): Ground-attack jet (200), Attack helicopter (160), Star fighter (200),
  Main battle tank (500), Battlecruiser (1667, 280 m, hovers, 12 self-firing selectable gun turrets),
  Combat motorbike (125, 260 km/h, missiles left and right, booster at the rear, main weapon in front),
  Rocket bus (250, flying coach with stub wings: sluggish, four wing stations, two roof stations, bomb bay),
  Star freighter (400, flat lifting body, fast and tough, two separately chosen main weapons, six stations, bomb bay).
  Vehicles have a price (`W.PRICES`): in Career and Mercenary a vehicle is bought once per player (`me.owned`, unowned cards are red), the ground-attack jet is free; Free play lends everything.
  Name and account are shown top right in every menu (next to the settings gear) and in flight.
- **Loadout in two steps:** first "Choose your vehicle" (cards plus values: top speed, health, armour, class, take-off run, slots), then
  "Weapons": 1 · main weapon (Cannon, Beam laser, Twin laser, Railgun; tank: 120 mm),
  2 · rockets and bombs on the stations (Sidewinder, Maverick, HARM, Rocket pod, Bombs, Cluster bombs,
  Atomic, Hydrogen and Fusion bomb, Drop tank, Booster), plus Bomb bay (Carpet bombing); the tank is always full at take-off.
  Favourites can be saved; the loadout is remembered per vehicle. Rearming on the ground can also switch the vehicle.
  Stations and main weapon: a click opens the list (stores sorted by price). The mission map lives in the
  mission screen. Back button and take-off run (speed, seconds, metres for aircraft) are shown.
  Weapons step: vehicle picture in the middle, below it one tile per station with the main weapon as an equal tile in the centre
  (hover shows a tooltip with effect, damage, blast and weight), then ammo, bomb bay and fuel.
- **Controls (PC):** the mouse always looks around and aims (crosshair = where the weapons fire), W A S D drive, E/Q
  climb and descend; one command set per control class (aircraft: throttle stays and the speed is held, S also sets the air brake, flies to the view; hover: stops and
  holds height when released; ground: slows down when released), see VEHICLES.md. Left button or Space fires the main weapon (K fires the selected missile with an action camera: flyby in slow motion, then chase),
  right button the selected missile or bomb, middle button: short press switches missiles/bombs, held it is the binoculars (skill), the wheel picks the type (Space, M and B also fire from the keyboard),
  C view, V rear view, K action cam (flyby, chase, countdown to impact), arrow keys fly aircraft by hand.
  Touch: stick, throttle slider, buttons, tap on the weapon panel. In-game help with F1.
- **Players:** profiles in the browser (`sandboxwar.players`): account, skills, record (flights, missions won, targets), bought vehicles and weapons and completed
  missions belong to the player. The chosen loadout per vehicle and the favourites are shared.
- **Skills:** permanent upgrades bought with credits on a tile screen in the look of the weapons step (one icon per skill, click buys the next level): ten base values in levels 1 to 10 (speed, armour, ammunition,
  fuel, self-repair, rate of fire, booster, bounty, range, radar) and abilities (Auto-aim, Auto-fire, Binoculars, Emergency repair).
  The vehicle step shows base value plus the player's upgrades. Aim assist
  for the main weapon is now the Auto-aim skill.
- **Displays:** crosshair with aim assist, bomb circle (red = target inside), target markers, radar, map, analogue
  instruments, weapon panels with lists, release hint for nuclear weapons, name, distance and weapon ranges of the target below the aim ring, hit marker, texts rising from destroyed targets.
  Instruments depend on the control class (`W.HUD`, see VEHICLES.md): ground vehicles show no altimeter, climb gauge or throttle lever.
  Map and radar sit top left, the centre stays free; desktop has only Help and Pause buttons. Sound fully generated in the browser.

## Structure
All scripts attach themselves to `globalThis.TF` (classic scripts instead of modules, so `file://` works).

| File | Content | runs in Node |
|---|---|---|
| `vendor/three.min.js` | Three.js r159 (MIT, last version with a classic script build) | – |
| `js/terrain.js` | Island layouts (`Te.LAYOUTS`: classic, twin, isles), height map, airfield or carrier, road, rail, towns, trees | yes |
| `js/flight.js` | Vehicle models: jet, star fighter, helicopter, tank, battlecruiser | yes |
| `js/world.js` | World state: players, targets, weapons, projectiles, mission, money, events, snapshot | yes |
| `js/render.js` | Three.js scene: terrain, sky, models, effects, cameras | – |
| `js/hud.js` | Displays on a 2D canvas, hit areas of the weapon panels | – |
| `js/input.js` | Keyboard, mouse, touch | – |
| `js/art.js` | SVG images for loadout and HUD | – |
| `js/sound.js` | Sound (Web Audio, no sound files) | – |
| `js/main.js` | Menus, loadout screen, mouse control, game loop | – |
| `IMPLEMENTATION.md` | technical details; its first section "Current state" is authoritative, older sections below are partly historical | – |
| `SKILLS.md` | skills: values, prices, where they act | – |
| `VEHICLES.md` | vehicle registry, adding a vehicle, control classes, motorbike, rocket bus, star freighter | – |

## Working rules
- Commit after every thematic step; keep CLAUDE.md (overview) and IMPLEMENTATION.md (details) up to date.
- The simulation (`terrain`, `flight`, `world`) stays free of Three.js and DOM (tests, future multiplayer mode).
- New features get a simulation test; measure values with a Node script, don't guess.
- Vehicles are table entries (see VEHICLES.md); do not add vehicle `if` chains.
- Check every layout change also in phone landscape (740 × 360) and portrait.
- Coordinates: metres, y up, x east, −z north. Vehicle: front −Z, up +Y, right +X.
- All user-facing text (game UI, README, docs) is in English.

## Status
- Playable with eight vehicles, all weapons, three modes, three missions on three different islands plus random islands, money, sound, mouse and touch control; 195 tests green.
- Desktop renders real shadows; sea with waves and shallows; reworked helicopter and battlecruiser models; the tank smashes trees into wood splinters.
- Checked by screenshot (desktop, phone landscape/portrait) and by simulation; mouse control via browser test helper.
- Not checked: the random island by hand (only one screenshot and tests), the mission picker by screenshot, longer manual flying, a real touch device, frame rate on weak phones.
- Open: stores on the tank and ship models are not visible; damage effects on flight behaviour; enemy
  guided missiles; further missions; multiplayer (prepared, see IMPLEMENTATION.md).
