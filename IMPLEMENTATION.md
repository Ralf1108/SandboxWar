# Sandbox War – Implementation

Technical reference for the game as it is now. Overview, starting and working rules: [CLAUDE.md](CLAUDE.md).
Vehicles and control classes: [VEHICLES.md](VEHICLES.md). Skills: [SKILLS.md](SKILLS.md). History: `git log`.

Name, islands, missions and all models are original designs; no content from any other game or film is used.

## Flow (`js/main.js`)
1. **New player** (`showNewPlayer`, first visit): name and one of six portraits (`A.PORTRAITS`, each with its own name and role).
2. **Main menu** (`showMenu`): player card (name, role, account, record), **Quick start** (the player's vehicle on a
   random island, `forceMission = 'random'`) and **Fly**.
3. **Fly** (`showSetup`): game mode row, mission list on the left (three missions and the random island, with the
   player's record), briefing with map and legend on the right (a click on `#bmap` opens the large map `#mapzoom`),
   difficulty with an explanation line, Back / Hangar.
4. **Hangar** (`showHangar`): the player's vehicles as cards (Career: only the mission vehicle), Choose weapons (red
   warning with an icon when slots are empty), Buy vehicle (Mercenary only) and Skill upgrades side by side, footer
   with red Back on the left and green Take off on the right.
5. **Flight:** the vehicle stands on the runway (or carrier deck), flight tips guide the first steps.
6. **Debrief** (`showEnd`): main targets, military targets, civilian buildings, time, in Mercenary bounties and
   account; Fly again, Change loadout, Main menu.

- **Hangar during a flight:** standing on or around the airfield (`W.canRearm`, `Te.nearAirfield`) the Hangar button
  (`#hangarBtn`, key H) opens `showHangar(world)`. On entry `W.service` makes everything full for free. The running
  world stays frozen in the background (`frozen`). Continue flight or H again resumes via `resumeRearmed` (`W.rearm`
  applies vehicle and weapons). A red Main menu button ends the game after a question.
- **Pause** (Esc / P, also when the tab or window loses focus): key list of the current vehicle, buttons at the bottom:
  Main menu (asks first), Hangar (only when standing at the field) and Resume.
- **End game** (`confirmEndGame`, modal `#askov`): the flight counts in the record, earned bounties are kept. H does
  nothing while the question is open.
- **Settings:** the gear `#gear` top right in every menu opens the overlay `#setov` (sound, climb direction, Graphics Auto / High / Low, diagnosis line); on touch it is hidden only in flight. Esc closes it before it ends the pause. Name and account stand next to it (`#cash`), also in flight; hidden where the screen shows them itself.
- **Back buttons** are red everywhere and sit left of the main (green) button.

## Game modes, missions, difficulty (`js/world.js`)
| Mode (`W.MODES`) | Vehicles | Weapons | Money |
|---|---|---|---|
| Career (`karriere`) | prescribed by the mission (`W.MISSIONS[id].craft`) | free choice | none |
| Mercenary (`soeldner`) | bought once per player | bought per slot | bounties for everything destroyed |
| Free play (`frei`) | all on loan | free; ammunition and fuel unlimited (`player.infinite`, display "∞") | none |

| Mission (`W.MISSIONS`) | Island (`layout`, `seed`) | Main targets | Career vehicle |
|---|---|---|---|
| Strike in the north (`strike`) | `classic`, 7 | tanks of the column, depot halls, fuel tanks (9) | Ground-attack jet |
| Iron road (`rails`) | `twin`, 31, `armoured` | locomotives, rail gun cars, flak cars, hangars of the air base (14) | Attack helicopter |
| Island hopping (`carrier`) | `isles`, 53 | bridge spans, radar, depot halls, fuel tanks | Star fighter |
| Random island (`random`) | classic or twin from a drawn seed (100–9099) | one of the first two sets, random defences | Ground-attack jet |

- `W.create({ seed, difficulty, mission, layout })`; `world.mission = { id, primary, left, state }`; `W.isPrimary(world, t)`.
- States: `fly` → all main targets destroyed → `rtb` → standing still within `Te.nearAirfield` (flat area plus 450 m of
  grass; carrier: the deck) → `won`.
- The record keeps each mission separately (`me.missions[id]`: won, best time, difficulties, clean); a random island
  counts as a flight only.
- **Civilian buildings** (towns, stations) are no targets: no markers, no missile lock. `mission.civil` counts
  destroyed ones; the debrief then says "Mission complete – with civilian damage".

| Difficulty (`W.DIFFICULTY`) | Spread | Damage | Rate of fire |
|---|---|---|---|
| Easy | × 1.9 | × 0.6 | × 0.7 |
| Medium | × 1 | × 1 | × 1 |
| Hard | × 0.6 | × 1.4 | × 1.3 (more fighters from the air base) |
| Invulnerable | as Medium, but no damage; the vehicle bounces instead of crashing | | |

The `info` text of each level is shown under the buttons of the Fly screen and as a tooltip. `aus` (enemies hold
fire) exists for tests only.

## Money (`js/main.js`; the simulation charges nothing)
The account only changes when the player buys something in a menu, and a purchase is refused when the account is too
small. The account can therefore never go negative.

- **Vehicle:** `W.PRICES` (jet 0, all others 3,000 to 400,000; list in the vehicle
  table below), once per player (`me.owned`). `owns(c)`: Career = the mission vehicle,
  Free play = everything, Mercenary = owned or free. Unowned cards are red (`.locked`); the button reads "Buy · price"
  or "Too expensive".
- **Weapon per slot** (Mercenary): the slot list has a Buy button per weapon (`W.MONEY.stores`). Replacing a bought
  weapon gives back half its price (shown as "Swap · +x" when the new one is cheaper); Remove gives the half back.
  Bought weapons belong to the player per vehicle: `me.paid[craft][slot]`, read through `paidOf()`. `syncOwned()`
  makes the slots show exactly what is bought. Main weapons are free.
- **Loadout per mode:** bought weapons (Mercenary) and the loaned loadout of the other modes are kept apart (`paidSlots`, `loanOf`): a visit to the Mercenary hangar does not empty the others.
- **Two tabs:** a `storage` listener takes over profiles saved by another tab, except during a flight.
- **Favourites** in Mercenary buy the slots that differ, as far as the account allows (same vehicle only).
- **Skills:** cart, bought together; Sell all (second tap confirms) gives back 50 % (see SKILLS.md).
- **Free:** take-off, fuel, gun ammunition, bomb bay, repair and reloading (`W.rearm` loads everything full,
  `W.service` on entering the hangar, the apron service area).
- `syncMoney()` writes the account to the running flight (`p.money`) and the profile after every purchase.
  `p.money === null` means the mode has no money.
- **Starting account 70,000** (`W.MONEY.start`).

| Store | Price |
|---|---|
| Bombs / Cluster bomb / Rocket pod | 3,000 / 2,500 / 3,000 |
| Maverick / HARM / Sidewinder | 12,000 / 8,000 / 8,000 |
| Drop tank / Booster | 1,500 / 4,000 |
| Atomic / Hydrogen / Fusion bomb | 60,000 / 150,000 / 400,000 |

| Bounty (`W.MONEY.reward`, Mercenary) | Amount |
|---|---|
| Truck / Barracks / Depot hall / Fuel tank | 2,000 / 1,500 / 5,000 / 5,000 |
| Tank, Hunter tank / Flak tank / Radar tower | 6,000 / 8,000 / 10,000 |
| Helicopter / Fighter / Hangar / Bridge span | 9,000 / 15,000 / 8,000 / 10,000 |
| Locomotive / Freight car / Flak car / Rail gun car | 8,000 / 1,500 / 8,000 / 15,000 |
| House / Church / High-rise / Station | 1,000 / 2,000 / 3,000 / 2,000 |
| Mission complete and landed | 20,000 |

The Negotiator skill raises bounties.

## Players and saved data (`localStorage`)
| Key | Content |
|---|---|
| `sandboxwar.players` | `[{ id, name, face, money, skills, owned, paid, stats: { sorties, won, kills, earned }, missions }]` (`sorties` is shown as "flights") |
| `sandboxwar.player` | id of the active player |
| `sandboxwar.mode`, `.diff`, `.mission` | last game mode, difficulty, mission |
| `sandboxwar.lastLoadout`, `.loadouts` | last loadout; loadout per vehicle (slots, main weapons, bay, turrets) |
| `sandboxwar.favs` | up to 8 named favourites |
| `sandboxwar.sound`, `.invert`, `.coach` | sound on/off, climb direction, flight tips done |

`usePlayer()` makes a profile current, `saveProfile()` writes account and skills back, `record()` updates the record at
the debrief and when a game is ended (not in debug runs). The first player takes over an old `sandboxwar.money` /
`sandboxwar.skills`. `js/input.js` repairs entries that an old bug had moved to `sandboxwar.r.*`. A `file://` page
keeps its storage. The loadout per vehicle and the favourites are shared by all players; bought vehicles and weapons are not.

## Controls
Desktop: the mouse always looks around and aims, the keyboard drives. One command set per control class
(`W.CONTROLS`, table in VEHICLES.md).

| Action | Input |
|---|---|
| Look and aim | Mouse (a click captures it, Esc releases it and pauses) |
| Main weapon | Left button or Space |
| Selected missile or bomb | Right button (M fires the missile, B drops the bomb) |
| Switch missiles / bombs | Middle button, short press (`swapgroup`) |
| Type of the selected weapon | Mouse wheel (`wnext` / `wprev`) |
| Binoculars (skill) | Hold the middle button for 0.25 s, or Z |
| Drive / throttle | W / S (aircraft: the throttle stays; S also sets air brake and wheel brake) |
| Steer / turn / strafe | A / D |
| Climb / descend (hover class) | E / Q |
| Fly by hand (aircraft) | Arrow keys |
| Booster | Shift |
| Brake (ground and hover) | X |
| View, look back | C, V |
| Action cam | K |
| Hangar (standing at the field) | H |
| Upright (Free play, Invulnerable) | U |
| Sound, help, pause | T, F1, P or Esc |

- **Mouse** (`js/input.js`, `steer` in `js/main.js`): `Input.takeLook` (0.0024 rad per pixel) turns the view
  `aim = { yaw, pitch }` (pitch ±69°); the cameras look along it (`Render.aim`) and it enters the simulation as
  `inp.aim`. A click requests the pointer lock and acts at once, so the buttons also work when the browser refuses
  the lock. The view keeps moving while a button is held.
- **Weapons follow the view** (`W.aimDir`): main weapon, rockets and missile seeker point at `inp.aim` as far as the
  weapon swivels (`gimbal` in `W.CRAFT`).
- **Release:** a fresh click releases at once (`p.trigWas`); holding uses `relTimer`. Stores can also be released on the ground.
- **Aircraft hold their speed** (`W.CONTROLS.plane`): without W / S the aircraft remembers the highest speed reached
  (`aim.vHold`) and adds throttle when it gets slower; it never goes below the set throttle.
- **Landing gear** is automatic (down below 60 m above ground, up above 120 m). There are no landing flaps.
- **Help** (`controlsHtml`): F1, the Help button and the pause screen list only the keys of the current vehicle
  (control class, `W.hudOf` for missiles and bombs, `DRIVE` table for the driving line).
- **Flight tips** (`coachSteps`, `startCoach`, `stepCoach`, element `#coach`): one step at a time, own lists per vehicle
  and own wording for touch; the lift-off speed comes from `W.takeoff` with the current loadout. Shown until completed
  once (`sandboxwar.coach`); test helper `&coach=1`.
- **Touch:** left hand steers: stick bottom left, the throttle slider right beside it. Holding the slider at the very
  bottom brakes (aircraft: air brake, `tstate.brake`); the slider turns red and its label reads BRAKE. Right hand fires: the weapon
  fields form one column at the right edge (`js/hud.js`, drawn on the canvas): missiles on top, bombs below, the main
  weapon in the corner (hold to fire; its hit area reaches the screen edges). A tap on a missile or bomb field fires
  on release, holding it longer than 0.22 s fires continuously, a swipe up or down (18 px) steps to the next or previous
  loaded type without firing (`weaponDown` in `js/input.js`). Dots left of the field show the loaded types, the
  selected one bright; the weapon name appears there for 2.5 s at the start and after each change (`fieldName`).
  Left of each of the two fields are two arrows that step through the loaded types (pale when only one type is
  loaded). An eye tab above the missile field fires with the action cam (none above the bombs). Tap targets are
  `TF.Hud.hits` (`fire`, `launch`, `release`, `camM`, `menu`), resolved by
  `TF.Hud.hitTest` in `js/input.js`; the swipe sends the commands `missile`, `missilePrev`, `weapon`, `weaponPrev`.
  A small red menu button (three bars) under the map (command `menu`) opens the pause menu (Main menu, Hangar, Resume).
  There are no DOM fire buttons and no second caption line under the fields. Name, account and the full-screen button are hidden in flight (they are in the pause menu); stick and slider fade to
  50 % while untouched; the target shows name and distance only, green = the main or selected weapon reaches it, grey = too far; of the small buttons only Boost is shown,
  and only with a booster on board (the others are hidden by CSS). **Phones** (short side under 480 px) show no round gauges but `strip`: speed and height as numbers, below them an HP
  and a fuel bar (landscape bottom centre, portrait under the compass, with the mission line below). **Tablets** keep the gauges: in landscape the health gauge is centred (under the Hangar button), speed left of it,
  altimeter and climb right of it, the fuel gauge right beside the throttle (portrait: one row at the top); the booster bar is left of the main weapon; the mission line is directly under the map with
  the radar below it. The class `touch` on `<html>` (coarse pointer or `&touch=1`) places the Hangar button at the bottom centre above the instruments.

**Safe margins** (camera cut-out, home bar): CSS variables `--sl --sr --st --sb` from `env(safe-area-inset-*)`, used by the style sheet and by
`insets()` in `js/hud.js`; `&notch=1` simulates a phone with a cut-out.

**Mouse buttons:** the browser sends `pointerdown` only for the first button held and `pointerup` only for the last; the ones
in between arrive as `pointermove` with `e.button >= 0`. `chord` in `js/input.js` reads them, so a missile can be fired while the gun fires.

**Names from other players** are foreign text: always through `esc()` before they go into `innerHTML`. `W.netApply` accepts only
known kinds, stores and crater sizes, because the room is open to everybody.

## Coordinates and time
Metres; y up, x east, −z north. Vehicle: front −Z, up +Y, right +X. Euler order YXZ: yaw (+ = nose left), pitch
(+ = nose up), roll (+ = left bank). The simulation runs at a fixed 60 steps per second, independent of the frame rate.

## Flight model (`js/flight.js`)
`F.KINDS[kind] = { P, step }`; without `step` the aeroplane model runs with `P`. The kinds are the thirteen vehicles
(table in VEHICLES.md). Values of the jet (`F.P`):

| Quantity | Value |
|---|---|
| Empty mass | 8700 kg, plus up to 2800 kg fuel |
| Wing area | 47 m² |
| Thrust | 82 kN, decreases with air density |
| Lift | CL = 0.30 + 5.0 · α; stall from 15.5° (soft drop to 35 %) |
| Drag | CD = 0.070 + 0.055 · CL² + stores + gear 0.020 + air brake 0.5 + idle drag 0.14; wave drag `cd0 · 2 · (V / vTop)^24` |
| Rotation rates | pitch 2.16, roll 3.04, yaw 0.48 rad/s; effect grows with (V/75)² up to 1 |
| Load limit | 7.2 g |

- The stick commands an angle of attack; the controller limits it to the load limit. The airframe aligns itself with
  the airflow like a weather vane, so turns follow from the bank angle.
- **Top speed:** `vTop` makes the drag rise steeply near the top speed (jet 500, bus 650, freighter 700, star fighter
  800 km/h); the booster pushes beyond it. Ground and hover vehicles use `speedMax` (tank 80, bike 260, helicopter 250,
  battlecruiser 350 km/h). The Engine tuning skill scales it (`ac.spdK`).
- **Rudder (A / D):** turns the nose and gently banks the aircraft (about 28°) for a clean turn. The aircraft holds its
  bank while a control is pressed and levels gently after 3 s without input.
- **Ground:** tyres prevent sideways sliding, rolling resistance 0.025 g, wheel brake just under 1 g, nose-wheel steering.
- **Generous landing** (`landMax`: 85 m/s, star fighter and freighter 100 m/s): with the gear down and no faster than
  `landMax` an aircraft always touches down safely; it is set upright, sticks to the ground for 2 s (`holdT`) and
  rolls. Grass beside the runway is as good as the runway. Crashes remain for: faster than `landMax` ("Landed too
  fast"; HUD warning TOO FAST below 70 m), sink rate above `F.LAND_SINK` = 20 m/s (HUD "SINK RATE" from 15 m/s below
  120 m), nose more than 40° down, inverted, rough terrain above 270 km/h, water.
- **Collisions:** trees (`Terrain.trees()`, tapering towards the top) and buildings (footprint + 3 m) crash an
  aircraft; a building that is hit is destroyed. In Free play and on Invulnerable the aircraft is thrown around
  instead and U sets it upright.
- **Displayed = real top speed:** `W.topSpeed` flies aircraft level at 300 m until the speed settles, `P.vTop` is tuned to it (without stores).
  Helicopter and phone booth tilt by a lead for the air drag (`lead` in `F.stepHeli`); a purely proportional control stopped at 211 instead of 250 km/h.
- **Measuring runs:** `W.takeoff(loadout)` (`{ time, speed, dist }`, null for non-aircraft), `W.topSpeed(craft)` and
  `W.boostGain(craft, n)` simulate and memoise; they are wrapped in `probed()`, which runs them on their own island
  and restores the terrain of a running flight.

Helicopter, battlecruiser, tank, heavy twin-gun tank (tank driving model with `F.HT`: 55 km/h; `gunX` with `gunF`/`gunU` puts the two 120 mm muzzles left and right, both fire on every shot; launchers ride on the turret), motorbike, bathtub (motorbike driving model with `F.TUB`: slower, leans only a quarter as much), phone booth (helicopter hover model with `F.PB`: four jets instead of a rotor, light, 150 km/h; the jet flames grow with the throttle, `userData.jets`), tricycle (same model with `F.TRI`: 70 km/h, hardly leans; only the main weapon and one booster slot), roadster (same model with `F.ROAD`: 110 km/h; the body hops and the scarf flutters, `userData.bounce` in render.js), rocket bus and star freighter: see "Vehicles" below and VEHICLES.md.

## World (`js/terrain.js`)
- Map 12.8 × 12.8 km, 50 m grid (257 × 257 heights) from value noise; the same seed and layout give the same island.
- **Layouts** (`Te.LAYOUTS`): `classic`, `twin` (elliptic landmass cut by a winding sea arm; the rail ring crosses it
  on two embankments), `isles` (seven round islands, one small rail ring, `bridges` as pairs of islands). Each layout
  has `AIRFIELD`, `SITES`, `TOWNS`, `RAIL`, `ROAD`, `land(x, z, noise)`, `peak`, `trains`, `bridges`.
  `Te.init(seed, layout)` calls `Te.use(layout)`; `Te.key = seed + ':' + layout` tells renderer and map when to rebuild.
- **Site convention:** `[0]` depot (halls, fuel tanks, trucks), `[1]` position with the radar tower and barracks, name
  `basis` = air base, name `outpost` = small outpost (hall, two fuel tanks, flak).
- **Airfield:** runway 2000 × 46 m, taxiway, apron with the yellow service area, hangars, tower. **Carrier**
  (`AIRFIELD.carrier`, isles): the deck is terrain (flat rectangle at 22 m), the hull is drawn around it; `margin: 0`
  for `Te.nearAirfield`, `svc` = service strip on the deck. Ground vehicles cannot leave the deck.
- **Railway:** closed ring of waypoints with stops at the towns and sites (`Te.railPoint(s)`, `Te.railLength()`,
  `Te.railStops()`); the terrain is blended to a smoothed profile (max slope 0.174), trees keep 30 m away.
- **Bridges** (isles): `W.create` samples the line between two islands, finds the water and spans it with `bruecke`
  targets of at most 80 m. Vehicles cannot drive on them.
- **Craters:** nuclear weapons blast a bowl into the height grid (`Terrain.applyCrater`); part of the world state.
- Towns are civilian (`Terrain.TOWNS`: houses, high-rises, churches): four on `classic` and `twin`, two on `isles`.
- Trains per layout: two (`classic`, `twin`), one (`isles`).

## Vehicles (`W.CRAFT`, details in VEHICLES.md)
| Vehicle | Class | Health | Armour | Top speed | Slots | Bomb bay | Price |
|---|---|---|---|---|---|---|---|
| Main battle tank (`tank`) | ground | 500 | 30 % | 80 km/h | 4 | – | 40,000 |
| Heavy twin-gun tank (`heavy`) | ground | 800 | 40 % | 55 | 3 | – | 90,000 |
| Combat motorbike (`bike`) | ground | 125 | 0 % | 260 | 3 | – | 15,000 |
| Battle bathtub (`tub`) | ground | 250 | 10 % | 140 | 3 | – | 10,000 |
| Rattle roadster (`roadster`) | ground | 150 | 0 % | 110 | 3 | – | 5,000 |
| Battle tricycle (`trike`) | ground | 100 | 0 % | 70 | 1 | – | 3,000 |
| Attack helicopter (`heli`) | hover | 160 | 5 % | 250 | 4 | 50 | 30,000 |
| Flying phone booth (`booth`) | hover | 175 | 5 % | 150 | 3 | – | 25,000 |
| Rocket bus (`bus`) | plane | 250 | 10 % | 650 | 6 | 100 | 50,000 |
| Ground-attack jet (`jet`) | plane | 200 | 10 % | 500 | 8 | 150 | free |
| Star fighter (`star`) | plane | 200 | 5 % | 800 | 6 | 200 | 80,000 |
| Star freighter (`freighter`) | plane | 400 | 15 % | 700 | 6, two main weapons | 300 | 150,000 |
| Battlecruiser (`ship`) | hover | 1667 | 25 % | 350 | 2, 12 turrets | 500 | 400,000 |

- **Health and armour:** enemy damage = damage × `W.ARMOR` (0.5) × `armor` of the vehicle; `W.energyOf(c)` turns this
  into health points. `protect` (armour %) additionally stops that share of every hit (`W.protectOf`, in `hurt()`).
  Below 45 % the vehicle smokes, below 20 % it burns, at 0 it is shot down.
- **Fuel:** jet 2800 kg, 0.25 kg/s at idle to 4 kg/s at full throttle (`W.FUEL`, scaled by `fuelRate`); empty tank:
  engines off. Every take-off starts full.
- **Order of the cards:** `W.CRAFT_ORDER` (ground, helicopter, bus, jets, freighter, battlecruiser).
- **Helicopter** (`F.stepHeli`): the rotor regulates thrust by itself; released, it brakes to a hover and holds its
  height. Below 12 % thrust the rotor spins down (HUD "ROTOR x %"). Lands anywhere on solid ground; water is a crash.
- **Battlecruiser** (`F.stepShip`): about 280 m long, hovers like an airship and stays at least 22 m above the ground.
  12 turrets (`W.SHIP_TURRETS`, `loadout.shipGuns`), each with a selectable gun; ammunition per weapon type in
  `p.pool` (`W.TURRET_STOCK` = 0.25 of the gun's stock per turret, `W.ammoByGun`). Turrets facing the view follow it
  and fire with the fire button (`W.turretBears`), the others pick targets themselves.
- **Tank** (`F.stepTank`): `ac.hull` follows the terrain (the valley side lies lower), `ac.q` is turret and barrel.
  120 mm gun (40 rounds, every 3 s, 380 damage, high-explosive shell `W.SHELL` with 12 m radius). The gun aims in world
  angles (`elevMin −0.4 … elevMax 0.45`, limited to hull pitch −0.3 … +0.45 rad), so aiming downhill works.
- **Obstacles for ground vehicles** (`tankBlock`): radius = trunk (`W.treeFoot`) or footprint (`W.footOf`: buildings
  0.85 × r, vehicles 0.5 × r) plus half the vehicle width (`body`). The vehicle slides past; only a frontal hit stops
  it. `crashSpeed` (bike: 150 km/h towards a trunk) destroys the vehicle; `crush` (tank) shatters the tree
  (`world.felled`, event `treefall`). Water and steep slopes stop ground vehicles. Own flak guns are obstacles too.
- **Two main weapons** (`guns: 2`, star freighter): `loadout.gunType2`, player fields `gunType2`, `gun2`, `gunTimer2`;
  `shootMain(only)` fires each from its own muzzle.

## Weapons (`js/world.js`)
**Main weapons** (`W.GUNS`, `loadout.gunType`; always fully loaded):

| Weapon | Stock | Rate of fire | Projectile | Damage | Notes |
|---|---|---|---|---|---|
| Cannon (`minigun`) | 1500 rounds | 30/s (2 rounds per cycle) | 1000 m/s, drops, 2.2 km | 7 | spread ±0.004 rad |
| Beam laser (`laser`) | 1000 energy (80 per second) | continuous beam | instant, up to 2.5 km | 110 per second | hits the first target or the ground |
| Twin laser (`dlaser`) | 1000 (2 per shot) | 6/s | 2200 m/s, straight, 2.9 km | 24 per beam | two muzzles |
| Railgun (`railgun`) | 150 | 0.7/s | 7000 m/s, straight, 4 km | 450 | blue trail |
| Tank gun 120 mm (`tankgun`) | 40 | 0.35/s | 1650 m/s, 4.3 km | 380 | tank only, high-explosive |

The Long barrels skill extends the range (`W.gunOf(p)`).

**Stores** (`W.STORES`, per slot; `W.allowed(i, craft)` says what a slot takes):

| Store | Per slot | Data |
|---|---|---|
| Bombs 250 kg (`bomb`) | 4 | free-fall, blast radius 45 m, damage 400 at the centre |
| Cluster bomb (`cluster`) | 1 | opens 140 m above ground into 24 bomblets (radius 18 m, damage 130) |
| Rocket pod (`rockets`) | 11 | 1.2 s burn at 420 m/s², radius 14 m, damage 170; each rocket seeks a free target up to 600 m ahead (cone ±0.6 rad) |
| Maverick (`agm`) | 3 | ground targets, 8 km, lock cone 0.45 rad, 320 m/s, damage 330 |
| HARM (`arm`) | 2 | radar targets (the radar tower), 9 km, cone 0.58 rad, 600 m/s, damage 260 |
| Sidewinder (`aam`) | 4 | air targets, 4 km, cone 0.52 rad, 750 m/s, 2.6 rad/s, proximity fuse 18 m, damage 140 |
| Drop tank (`tank`) | 1 | +1100 kg fuel |
| Booster (`boost`) | 1 | 200 kN per booster while Shift is held, 40 s in total (`W.BOOST`); the tooltip shows the measured speed gain |
| Atomic / Hydrogen / Fusion bomb | 1 | radius 700 / 2000 / 4800 m, see below |

- **Bomb bay** (`bay` per vehicle, `W.bayMax`, `W.bayOptions` = 0 / half / full, `W.bayOf` caps a stored loadout):
  weapon "Carpet bombing", 12 small bombs per second (radius 14 m, damage 120) while held; the doors open when selected.
- **Lock direction** (`W.findLock`): Maverick and HARM lock inside the weapon gimbal around the nose (`W.aimDir`).
  The Sidewinder locks along the free mouse look (`lastInput.aim`), also sideways and behind the aircraft; it leaves
  the rail forwards and turns round in an arc. With V (rear view) all guided missiles lock backwards.
- **Turning round** (`W.MIS_TURN_SPEED` = 280 m/s): while the target lies more than about 50° off the flight path a
  guided missile stays at turn speed and only accelerates once it points at the target. Otherwise the turn circle at
  full speed is larger than the distance and the missile orbits a close target.
- **Weapon groups:** missiles (Sidewinder, Maverick, HARM, rockets) and bombs (bomb, cluster, nuclear, carpet), each
  with its own selection (`p.misW`, `p.bombW`, `W.groupOf`, `W.nextWeapon`). After take-off and after the hangar the
  missile group is selected. An empty type stays selected and shows EMPTY; nothing switches by itself.
- **Radar** (`W.RADAR` = 4000 m, `W.radarRange(p)` with the Radar skill): outside it there are no target markers, no
  blips, no missile lock (`W.findLock`) and no auto-aim. The map shows everything; a missile in flight keeps its own seeker.
- **Guided missiles** lock the target nearest to the aim direction. Out of range they do not launch ("TOO FAR");
  without a target in the cone they launch and the seeker searches by itself (event `seekerlock`). They fly wide arcs:
  the turn rate is `W.MIS_ARC` (30 %) of `spec.turn` beyond 2 km and ramps to 100 % within 300 m; ground-attack
  missiles loft and dive from above. While V (rear view) is held they lock targets behind the vehicle.
- **Auto-aim and Auto-fire** are skills (`W.autoAim`, `W.underAim`, cone `W.AUTOAIM` 0.1 rad, up to 1.8 km, railgun
  4 km): the main weapon aims with lead at the enemy inside the aiming circle.
- **Nuclear weapons** (`W.NUKES`): fall under a drogue chute (sink 32 / 26 / 22 m/s). Damage 4000 at the centre,
  falling to the edge; the blast also hits the own vehicle. Crater 150 / 350 / 700 m radius. `W.nukeEscape` feeds the
  HUD line "Too close" / "Safe: x km away at detonation".
- **Shots against buildings:** the hit sphere slides along the building's axis from the ground floor to `top`, so flat
  shots from a ground vehicle hit a high-rise.
- **Destroyed targets:** the `destroyed` event carries `owner`, `name`, `civil`, `reward` and `dir` (direction of the
  hitting missile, bomb or rocket; null for gun rounds).

## Targets and enemies
| Type | Health | Notes |
|---|---|---|
| Tank, Hunter tank | 100 | column tanks are main targets in `strike`; hunter tanks drive towards the player |
| Truck | 40 | |
| Flak tank | 70 | |
| Depot hall / Fuel tank | 220 / 80 | |
| Barracks / Radar tower | 120 / 90 | |
| Helicopter / Fighter | 45 / 60 | air targets |
| Locomotive / Freight car / Flak car / Rail gun car | 160 / 60 / 80 / 150 | cars of a train |
| Hangar / Bridge span | 220 / 260 | |
| House / High-rise / Church / Station | 60 / 200 / 120 / 150 | civilian |

Enemy fire (`W.ENEMY_GUNS`, bursts of 1.2 s with 2.4 s pause, with lead):

| Enemy | Range | Rounds/s | Damage | Spread |
|---|---|---|---|---|
| Flak tank, Flak car | 1700 m | 5 | 12, shell with time fuse and 24 m burst | 0.045 rad |
| Rail gun car | 3000 m | 0.3 | 40, 32 m burst | 0.012 rad |
| Helicopter | 1200 m | 6 | 3 | 0.022 rad |
| Fighter | 900 m, within 0.25 rad of the nose | 10 | 4 | 0.015 rad |
| Tank, Hunter tank | 900 m | 4 | 2 | 0.030 rad |

- Flak shells burst at the end of their fuse (event `flakburst`) and hurt everything within the burst radius, falling
  off to the edge; the other guns need a direct hit.
- **Radar tower:** while it stands the ranges above apply; destroyed, sight and range of all enemies are halved
  (`W.RADAR_DOWN`).
- **Safe zone** (`W.safeAtBase(p)`): near the own airfield or carrier and below 150 m above ground no enemy fires at
  or hunts the player.
- **Own flak** (`world.allies`, two guns at the airfield or on the carrier, `W.ALLY_FLAK`): fires bursts at enemy jets
  within 2.4 km; never hits the player, is no target.
- **Trains** (`world.trains`, `stepTrains`, `W.TRAIN`): cars are targets with `rs` (position on the ring); a destroyed
  car uncouples everything behind it, without a locomotive the train stands. `armoured` missions add a third train
  and a flak at each station.
- **Air base** (`world.base`, `stepBase`, `W.BASE`): every 60 s while a hangar stands, two or three fighters (cap 4 ×
  difficulty rate) and two hunter tanks take off or drive out.
- **Wrecks:** destroyed targets collapse, turn black and smoke for 40 s. Air kills leave no fire or smoke in the air.

## Rendering (`js/render.js`)
- **Scene:** terrain coloured by height, slope and noise, firs as one merged mesh, sea with a scrolling wave texture
  and shallows, sky dome with sun, clouds. Desktop: a 2048 shadow map follows the own vehicle; touch devices keep a
  soft blob (`R.shadows`, off with `?shadows=0`). `R.reset` rebuilds terrain, airfield and trees when `Te.key` changed.
- **Models** are built in code: `BODIES` and `MOUNTS` per vehicle (see VEHICLES.md), enemy models, trains, buildings,
  and ordnance. `ordGeo(type)` builds one merged vertex-coloured geometry per missile, rocket and bomb type (`aam`, `agm`,
  `arm`, `rocket`, `bomb`, `cluster`, `bomblet`, `small`, `abomb`, `hbomb`, `fbomb`; nose towards +Z, lengths in `ORD_LEN`).
  The same geometry is used for shots in flight (`makeShotPools`, with engine flame or parachute) and, turned by 180°, for the
  stores on the pylons (`ordGet` per station, created on demand). Test picture of all of them: `?debug=ord` (`&d=` distance,
  `&tilt=1`). Stores are visible on the model of every vehicle.
- **Cameras:** chase, cockpit, down, rear (C, V). `R.rush` (0..1 from speed) widens the field of view (`R.fov`),
  moves the chase camera of ground vehicles closer and draws streaks at the screen edge. Binoculars: `TF.Render.zoom`.
- **Late ignition (action cam only):** a guided missile fired with the action cam first falls for 0.5 s with the motor
  off (no flame, smoke or motor sound), then ignites (event `ignite`) and flies to the target. `main.js` sets `inp.drop`,
  `W.MIS_DROP` holds the values, the missile carries `drop` (seconds left) and its nose `nx, ny, nz` (also sent in
  multiplayer). The fall runs at normal speed, the slow motion starts with the ignition. Without the action cam, for
  ground vehicles and with less than 15 m of air below, the motor lights at once. Rocket pods never drop.
- **Action cam** (K or the eye tab above a weapon field; `TF.Render.follow`): at launch the camera stands ahead of the
  missile and slowly circles the shooter in slow motion (20 % speed, `TF.Render.timeScale`), then chases the missile
  and ramps to full speed within 0.6 s. With a locked target it cuts 1.8 s before impact to a spot beside the target
  and shows the impact at full speed, then circles the wreck; the orbits follow moving units. Bombs use a chase
  camera. While it runs, aim marks are hidden and a panel shows "IMPACT IN" with seconds, distance and speed. A second
  K, C or V ends it, and so does a fresh press of any fire button (this press does not shoot until it is released and
  pressed again; a button held since before the launch does not count). On touch, where the weapon fields are hidden,
  a tap on the free picture ends it (`camback`).
- **Explosions:** fireball, smoke, sparks, flash ring and debris chunks; debris is flung along the direction of the
  hitting missile. Nuclear weapons have their own style each (`NUKE_STYLE`): flash, fireball, blast ring, mushroom
  cloud, crater, scorched ground and snapped trees.
- **Crash:** `wreckModel` leaves a wreck with debris and a burnt patch; the camera circles it until the debrief.

## HUD (`js/hud.js`)
- **Bar at the bottom** (desktop and phone landscape; phone portrait: at the top): the gauges of the control class
  (`W.HUD`, `W.hudOf(craft)`, table in VEHICLES.md). Desktop: the radar scope sits exactly in the screen centre; to
  its left health, speed, fuel, throttle lever and the main weapon (outermost); to its right altimeter, climb, missile
  field and bomb field. Gauges a class does not have are skipped, the rest closes up towards the radar. Touch: see
  "Touch" above (radar under the map).
- **Weapon fields:** image of the selected type with the count ("8×"); the active field has an amber frame. Red with
  EMPTY when a loaded type is spent, neutral with "–" when the vehicle carries no such store. Above each field an eye
  tab fires that group with the action cam. Captions: "Left button", "Right button", "Middle: switch".
- **Health gauge:** "now/full" in health points. **Fuel:** vertical gauge, caption "Fuel".
- **Aim:** crosshair = where the weapons fire, larger circle = auto-aim cone, small green angle = nose when it points
  elsewhere. The marked target nearest to the crosshair shows its name (★ = main target), distance and range lines
  ("in range" / "x closer") beside the aim ring (`H.ring`), under it on screens narrower than 560 px. The lock box at the target only says LOCKED or TOO FAR.
- **Bombs:** circle at the predicted impact (`W.predictBomb`) with the blast radius; red and "RELEASE" when a target is inside.
- **Map** top left (everything, service area, airfield), compass band with the bearing to the nearest main target,
  mission line, messages, hit marker at the crosshair, texts rising from destroyed targets (`Hud.pop`).
- **Warnings:** STALL, PULL UP, TOO FAST, SINK RATE, GEAR, FUEL LOW, ROTOR, by control class.
- `TF.Hud.barTop` is the top edge of the bar (the Hangar button sits above it); `Hud.mapImage()` feeds the mission map.

## Menus in detail (`js/main.js`, `css/style.css`)
- **Vehicle step** ("Buy vehicle", `showLoadout(.., 'craft')`): cards with picture, speed, health, armour and price;
  facts of the selected vehicle (top speed, health, armour, class, take-off run, main weapon, slots, bomb bay, price).
  Base values are shown plus the player's upgrades.
- **Weapons step** ("Choose weapons", `'arms'`): vehicle picture, below it one tile per slot with the main weapon as a
  tile in the middle (`data-gun`), count badge on each tile, bomb bay row, footer with red Hangar / Back and the wide
  green Take off / Continue flight (take-off mass and run inside). A click on a tile opens its list (`.slotmenu`,
  sorted by price); `tip(t)` / `gunTip(k)` build the tooltip texts. Battlecruiser: turret grid with gun images and an
  "all" row. Favourites: "★ Favourites" (load, delete, save under a name).
- **Skill screen** (`showSkills`): see SKILLS.md.
- **Icons and pictures** (`js/art.js`): `A.plane` (front views), `A.store`, `A.icon` (48 px SVG icons), `A.portrait`,
  `A.hero` (title picture).
- **Mission map** (`drawBriefMap`): island from `Hud.mapImage()`, targets of a fresh world, labels that avoid each other.

## Sound (`js/sound.js`)
Everything is generated at runtime with Web Audio (oscillators and filtered noise), no sound files; it starts with the
first click or key. Continuous sounds (engine, wind, cannon, laser, warning tones) follow the game state through
`S.update()`; events have short sounds (release, launch, explosions, flak bursts, hits, crash, gear, service, bounty,
mission complete, nuclear rumble). A falling bomb whistles until impact. Distant explosions are quieter, duller and
delayed by the travel time (at most 6 s). T switches sound on and off (`sandboxwar.sound`).

## Multiplayer
One fixed room for everybody, free play on the first island ("Strike in the north"), co-operative: players cannot hit
each other. Main menu → Multiplayer; back in the main menu the player has left. The world lives only in the browsers:
when the last player leaves, it is gone.

- **Relay:** [BlindSwitch](https://github.com/Ralf1108/Blindswitch) passes messages between the members of a room
  (client: the BlindSwitchClient library, `js/blindswitchClient.js`, global `BlindSwitch`). Room name and password go to `connect()`; with the password the library encrypts end to end (BlindSwitchClient 1.6.0, `secure.js`; new keys whenever somebody joins or leaves): the room ID is derived with PBKDF2 (2 × 600 000 rounds; "Encrypting …" for a moment, a second or two on a phone), the player names travel sealed under the keys of each pair of players (the relay sees "Player"), all data is sealed with keys of the connection, and a member shows up in `members` once the keys are exchanged. The password is public in the source, so this keeps the relay operator and the networks from reading along, not somebody who reads the source and sits in between
  (`MP` in `js/main.js`; both are public in the source, so the room is open to every player). A new room costs a proof
  of work: the relay answers the first `enter` with `proof` (challenge and `bits`, normally 18, up to 21 when the relay
  is busy), the library solves it (`BlindSwitch.solveProof`, own SHA-256; about a second in a browser, a few on a phone)
  and sends `enter` again for the same room. Joining an existing room needs no proof. The whole handshake must be done
  within 1 minute. Address: the Azure relay (`MP.prod`); from `file://` or localhost `ws://localhost:8090`;
  `&relay=ws://…` overrides. The Azure relay only accepts the origin `ralf1108.github.io`.
- **Azure relay:** BlindSwitch on Azure Container Apps, scaled to zero while nobody plays. The first player after a
  pause waits up to about 25 s while Azure starts it; the browser simply waits (the library has no own connect
  timeout). `<relay>/health` (same as `/healthz`) shows version, rooms, players and the traffic of the day, and wakes
  the relay up.
- **No TURN server:** when no direct link comes up (strict NAT, blocked UDP), the data stays on the relay. The relay does
  what a TURN server would do, but over the same WebSocket (port 443/TCP, passes every firewall that allows web pages),
  without extra accounts or a second server, and it only sees the members of the room, not what they send.
- **Library and direct links:** `mpOpen()` in `js/main.js` calls `BlindSwitch.connect()` from the BlindSwitchClient library
  (`js/blindswitchClient.js`, a copy of its `blindswitchClient.classic.js`, a classic script so the game still runs from `file://`; never edit it
  here). Every pair in the room opens one WebRTC data channel; messages switch over to it without overtaking older ones and fall
  back to the relay if a link fails. On the relay the library packs (Deflate, parts over 15 kB, text and binary in one queue, so
  in order); over a direct link nothing is packed and long messages (the world) go in parts of 16 000 characters. `c.ways()` (way: lan, internet, relay or mixed, and the counts) feeds `mpConnText()` in the Esc menu; with
  `&netinfo=1` `c.info(peer)` adds the candidate types and the pair in use. Without WebRTC (Node tests) it is the plain relay client.
- **Limits of the relay that matter** (relay 1.2.0, details in the BlindSwitch `SPECIFICATION.md`, section 6): 16 members
  per room on our relay, and the game asks for 16 as well (`MP.max`, option `maxMembers` of BlindSwitchClient 1.9.0; one more gets `full`), 16 KB per message (longer packed messages go in parts of 15000 bytes; larger closes the connection),
  64 KB/s per member counted per recipient (over it: dropped), 10 new rooms a minute and 30 attempts to enter a minute per
  address (`rate-limited`), 20 open connections per address. A room closes when nothing went through the relay in it for
  15 minutes (`bye` `idle`, also a room with one member; the client enters again and keeps its world) and after 12 hours
  (`expired`). 1 GB per UTC day for the whole relay: then nobody new gets in until midnight UTC. Too many strikes (broken
  handshakes, rate limits, a proof left unsolved) ban the address for a while (`banned`).
- **Connecting again:** the library does it (option `retry` of BlindSwitchClient, since 1.8.0). The first time it tries for
  2.5 minutes (the relay may still be waking up and refuse connections), then *Try again* appears. Once in the room it tries for
  ever after a lost connection, a restart of the relay, `idle` or `expired`. `mpLost()` keeps the player flying alone in the own
  copy of the world; back in the room `mpMembers()` fetches the host's world, or goes on with the own one when nobody else is there.
- **Rooms with direct links stay open:** traffic over direct links does not reach the relay. Since BlindSwitchClient 1.5.0
  each player sends a 6-byte sign of life over the relay after 4 minutes without other traffic there, so the relay does
  not close the room with `idle` while everybody plays directly.
- **Who does what:** every browser simulates the whole world and its own vehicle. The host (BlindSwitch: the member
  longest in the room) also runs enemy fire, reinforcements of the base and the own flak (`world.mp.host`); when it
  leaves, the next one takes over. The first player creates the world; a joining player asks the host (`hi`) and builds
  it from `W.netSnap` (`W.netWorld`).
- **Messages** (all plain data; the simulation fills `world.mp.out`, `W.netApply(world, peer, msg)` applies them):
  | Kind | Content | Sender |
  |---|---|---|
  | binary, 41 bytes (tank 49) | own position (float32), velocity, attitude, turret (int16), throttle, health, flags (bytes; 32 = main gun firing), kill count (uint16 at offset 39; every player counts their own kills, the others take the number from this packet and never count a mate's kill themselves), aim direction of the main gun (yaw, pitch, int16): `W.netPack(W.netState(p))`; 10 per second, once per second while nothing changes. The receiver makes the main-gun rounds itself (`remoteGun`, pictures without damage); no round of the main gun goes over the wire | everyone |
  | `p` | name, number, vehicle, stores, what is left | everyone, when it changes |
  | `s` | a new projectile (`a`: kind, position, velocity, life; `s`: only the fields that are set); the receiver flies it as a picture only (`ghost`: explosions, no damage) | owner |
  | `e` | an enemy shot: shooter id, room number of the player it aims at, dice value `r` (0–65535). Every computer computes the same round with `W.enemyShot` (lead on the player, spread and time fuse from a small random generator seeded with `r`) | host |
  | `d` | damage to a target (id, amount, whether by the sender's player) | whoever caused it |
  | `c`, `f` | nuclear crater, tree run over | whoever caused it |
  | `t` | a new enemy (reinforcement) | host |
  | `y` | moving enemies (only those that moved more than 1.5 m since the last report; positions in whole metres), trains, base timer once per second; every 5th message everything plus the health of all damaged targets (`W.netSync`) | host |
  | `hi`, `w`, `q` | ask for the world, the world, "who is here" | joiner, host, joiner |
  `s`, `d`, `c`, `f`, `e` are collected and sent 10 times per second as `{ k: 'b', l: [...] }`; `W.netRounds` packs them: rounds of the battlecruiser turrets with the same look and flight time become one entry `g` (whole numbers, each round as the difference to the previous one), all enemy shots one entry `E` (three numbers per shot).
- **Hits:** damage to targets counts once, on the computer of the player who fired, and is sent on; enemy rounds hit
  only on the computer of the player they hit (the host's copy of another player is never hurt).
- **Other players** are entries in `world.players` with `remote: true` (id `n<peer>`): no physics, they follow the
  last state with its velocity (`stepRemote`). The HUD shows name and distance above them, the map and radar show them.
- **Start line:** the number in the room (lowest free one, `num` of BlindSwitch) gives the place on the runway: number
  1 at the back, every further one `W.MP_ROW` (45 m) in front (`loadout.row`).
- **No pause:** Esc opens a menu titled "Menu" that says so. While it, the hangar or the weapons are open, the world
  keeps running and the own vehicle goes on with the throttle, drive keys and look direction it had (`mp.keep`,
  `W.control` with the frozen `aim`; weapons rest). Leaving the window or tab does not open the menu. When the browser
  stops drawing (tab in the background, window covered: no frame for 300 ms), a timer steps the world (`mpFrame`).
- **Hangar:** standing at the airfield, H opens the same hangar as in single player: other vehicle, other weapons,
  skills. The others see the new vehicle and stores (`p` message; checked with two windows: jet → helicopter).
- **Action cam:** works, but without the slow motion at launch (the own world would fall behind the others).
- **Multiplayer options** (Esc menu → "Multiplayer options", `mpOptions` in `js/main.js`): its own screen, open to
  everybody; only the player with the lowest number in the room (`mpLead`) can change anything, the others see the state
  greyed out. Back ("‹ Menu") returns to the Esc menu, Resume closes both.
  - **Map:** the mission islands (`W.MISSIONS`) and the random island; the current one says "playing now". Picking
    another one turns the yellow button into "New world: <map>" (asks once): `mpReset(map)` creates the world on that
    map (`mpMakeWorld`; random island: a new seed) and sends it to all (`r` with `W.netSnap`); everybody gets it with a new
    vehicle on the own start place (the carrier deck is long enough for 8 rows). The first player of an empty room starts
    on "Strike in the north".
  - **Reset world:** the same button with the current map: new enemies, everybody back on the runway. Others accept
    `r` only from that player.
  - **Spawn enemies** (`W.spawnWave`, limits in `W.SPAWN`): every press throws one random batch: an outpost on a free
    spot on land (hall or barracks, fuel tanks, flak, tanks, trucks, sometimes a radar, helicopters above it), one to
    three fighters from the sea, hunter tanks, and a train if the rail ring has room. Only the host's world throws
    (`t` messages for the new targets; a new train forms on the guest from its wagons); if the lowest number is not the
    host, it asks the host (`x`). The host tells everybody what came (`n`). Limits for what lives at once: 420 targets,
    12 fighters, 16 hunter tanks, 10 helicopters, 5 running trains; then the button answers "The island is full". New
    main targets put a finished mission back to "fly".
  - **Auto-spawn:** the "Auto-spawn ON/OFF" button switches it (off by default), the slider sets 15 to 300 s in 15 s
    steps (default 60 s). Message `{k:'a', s, on}` to everybody (`mp.auto`, `mp.autoOn`; newcomers get it from the host
    after `hi`); the host counts `mp.autoT` in `mpFrame` and throws a batch each time it reaches the interval.
- **Wrecks of reinforcements** (`W.tidy`): only the last `W.WRECKS` (120) stay, targets of the island itself always do (`world.firstExtra`); otherwise long sessions grow without end.
- **Unusable data:** `W.netApply` drops messages with unknown names or non-numbers, `W.netWorld` drops unknown targets and wagons.
- **Joining a running world:** the snapshot carries the targets with their health and wrecks, trains, base, own flak,
  nuclear craters, scorched earth (`world.burns`: every nuclear explosion, also of other players; the renderer burns the
  ground from it, `burnViews`) and the trees run over (`world.felled`; the renderer splinters them when it takes over a
  world, `felledFor`). Not carried: fire and smoke of fresh wrecks (they die out after 40 s anyway).
- **Shot down or crashed:** after 3.5 s back on the own start place with the hangar open (`mpRespawn`). No debrief,
  no mission end: when all main targets are gone, the world stays as it is until everybody has left.
- **Connection lost:** the player flies on alone (as host of the own world) and the client enters again every 5 s
  (30 s after `full`, `busy`, `rate-limited` or a ban; at once after `idle` or `expired`); if others are in the room
  then, it takes their world and keeps its vehicle.
- **Game mode:** multiplayer switches to Free play for the session (`mode`, `economy` are put back on leaving); money
  and the record are not touched except that ending the game counts one flight.
- **Not synchronised:** projectiles in flight when somebody joins, wrecks of players, sounds of other players' guns,
  collisions between players (they roll and fly through each other).

- **Size on the wire** (BlindSwitchClient on the relay, since protocol 6): every binary payload starts with a tag byte: 1 = binary
  (vehicle state), 2 = JSON packed with Deflate (`CompressionStream('deflate-raw')`, in browsers and Node), 3 = part of a long packed
  message, 4/5 = packed binary and its parts. Messages under 90 characters or bytes, or ones that do not get smaller, go as they are.
  Packing is asynchronous, so one promise chain per direction keeps the order of text and binary alike. Numbers are rounded before sending (positions to 0.1 m). Measured with two players on
  the local relay: joining 6 KB instead of 28 KB. With the main gun as a flag in the position packet (protocol 3; enemy shots as dice values since protocol 4; kill count in the position packet since protocol 5), measured
  over 30 s, two players flying at the enemies, one of them firing all the time and under flak fire: the firing host
  about 1 KB/s (before: the main gun alone about 1.5 KB/s, 30 rounds per second as single messages), the guest about
  0.4 KB/s (only its position).
- **Protocol number:** `MP.proto` is part of the room ID, so an old version from a browser cache lands in another room
  instead of sending data the new one cannot read. Raise it with every change of the message format.

### Decisions and what we learned
| Decision | Why |
|---|---|
| Every browser simulates everything; only data is exchanged | the simulation was already free of DOM and graphics, with ids for targets and a command and event interface; multiplayer needed no second code path, and the whole exchange is testable in Node (`test/sim.test.js`, two and three worlds) |
| Damage counts where the shot was fired and is sent as a number | subtracting health commutes, so the order of arrival does not matter; no computer has to decide about somebody else's hit |
| Other players' projectiles are pictures (`ghost`) | the explosion is seen everywhere, but the damage exists once; otherwise every hit would count per player |
| Enemy rounds hurt only on the computer of the player they hit | the host sees other players up to 0.1 s late; the player's own computer knows where the vehicle really is |
| The host only adds enemy fire, reinforcements and own flak | everything else moves the same on all computers; the host corrects positions twice a second and the health of damaged targets every 5 s, which also repairs lost messages |
| Host = the member longest in the room (BlindSwitch decides) | no election needed; everybody has the whole world, so a hand-over is one flag |
| Position in a binary packet, 10 per second, rest as JSON (packed with Deflate) | measured with two players: host about 2 KB/s, guest under 1 KB/s. The relay counts traffic per recipient and has 1 GB per day, so 8 players can use it up in a few hours, 16 about four times as fast (estimated, not measured) |
| Main gun as "firing" plus aim direction, rounds made by every receiver | 30 rounds per second were the largest part of the traffic (with three players about 18 MB in 30 minutes). Rounds of other players are pictures without damage anyway, so slightly different spread or missing aim assist on the receiver does not matter. Missiles and bombs still go as one message each (start point, start velocity, type, target id): they are few, and the start velocity decides the flight path |
| Enemy shots as shooter, target and a dice value | measured over 30 s under flak fire: 11.6 KB of rounds became 3.0 KB. The host still decides whether and at whom an enemy fires; the dice value makes spread and fuse the same everywhere. One small generator per shot instead of one per enemy: every shot stands alone, so a lost message or a player joining later cannot make the enemies' shots drift apart on different computers, and the dice value costs only two bytes |
| Scorched earth and felled trees are world data, not only pictures | a player joining later saw the island green again: the renderer had drawn them only from the explosion event |
| Own compact formats first, Deflate second | most messages are under 200 bytes, where a general compressor gains little; fixed-point numbers and leaving out empty fields gain more. Deflate is the only compressor every browser brings along, and it shrinks the snapshot from 16 KB to about 3 KB |
| Own SHA-256 (BlindSwitchClient) | the proof of work needs about 2^18 hashes; `crypto.subtle` is asynchronous per hash and far too slow for that, and it is missing on `file://` in some browsers |
| No pause, and the vehicle goes on | a paused host would stop the enemies for everybody. First version braked the vehicle when a menu opened and froze the picture: both looked like a pause |
| Leaving the window must not open the menu | two windows on one PC paused each other all the time |
| A timer steps the world when no frame is drawn | browsers stop `requestAnimationFrame` in background tabs and covered windows; a host there would freeze the enemies |
| No slow motion of the action cam in multiplayer | slow motion slows the whole local simulation; the own vehicle and world time would lag behind everybody else |
| Tests use their own room (`&room=`) | a test run on the local relay once joined the room somebody was playing in |
| Room name and password are public in the source | the room is meant to be public; the password only keeps the room ID from colliding with other applications on the relay |
| No TURN server, the relay is the fallback | a TURN server needs UDP, its own login data and a second server that pays for all fallback traffic; the relay is already there, runs over port 443/TCP and never sees the content |

- **Test:** local relay `blindswitch -config config.dev.json` (release binary from GitHub or `go run ./cmd/blindswitch`
  in `D:\Projects\Blindswitch`), then `index.html?screen=multi&name=Alice` in two windows (from disk the game uses
  `ws://localhost:8090`). `TF.Main.mp` exposes the session (`conn.num`, `host`, `world`, `conn.sent`, `conn.received`).
- **Automated check:** one headless Edge with a helper page that holds two `<iframe>`s of the game (one browser, so
  the rule "one at a time" holds); a Node script drives both through the DevTools protocol (`Runtime.evaluate` per
  execution context) and reads positions, targets and traffic. Screenshots with a virtual time budget do not work
  here: the network runs in real time.
- **Picture** (`docs/multiplayer.png`, 1280 × 720): local relay, then one headless Edge per player
  (`--headless=new --enable-gpu --use-angle=d3d11 --no-first-run --inprivate --remote-debugging-port=<port> --user-data-dir=<own folder>`,
  `index.html?screen=multi&name=Rusty&room=<own room>`). A Node script over the DevTools protocol sets the size with
  `Emulation.setDeviceMetricsOverride` (headless `--window-size` gives a smaller page; the override ends when the script disconnects,
  so set size, place and shoot in one run), puts both jets in the air with `Runtime.evaluate` (`TF.Main.world.players[TF.Main.ME].ac`:
  `pos`, `q`, `vel`, `onGround`, `gear`; forward is −z, the leader about 60 m ahead, a little higher and to the side) and takes
  `Page.captureScreenshot` after about 1.5 s. Reduce it to 256 colours (Pillow `quantize`). A fresh Edge profile may sign in to the
  Windows account and open a welcome tab: pick the tab whose URL contains `index.html`, delete the profile afterwards.
- **Not checked:** the Azure relay, more than two players, a lost connection with re-entry, a covered window, phones.

## Combat area
The map square (`Te.SIZE`, centred on 0) is the combat area. `W.outside(pos)` gives the metres beyond its edge (larger of
|x| and |z| minus half the size); `stepPlayerState` stores it as `p.outside`. The HUD shows a blinking red banner
"RETURN TO THE COMBAT AREA" with "destroyed in N m" (desktop and phone landscape at 20 % height, phone portrait in the
middle). More than `W.BOUNDS.kill` (1500 m) outside: explosion, health 0, `ac.crashed = 'Left the combat area'`
(multiplayer: respawn in the hangar as after being shot down). Invulnerable players only get the banner.
`W.create({ noBounds: true })` switches the limit off for test flights over long distances (nuclear bomb tests).

## Esc, pause and mouse capture
Esc while the mouse is captured: the browser releases the capture, `pointerlockchange` sends `lockpause`, the game
pauses. Esc in the pause menu resumes; `TF.Input.lock()` then waits until Esc is released (`lockWait`), because the
browser ends a capture taken while Esc is still down, which used to pause the game again at once. A capture lost within
400 ms after it was requested does not pause either. If the browser refuses the capture after a key press (Chrome does
this right after the user left it with Esc), the next click captures the mouse.

## Draw calls and far level of detail
Measured on the runway of the first island (desktop, 1100 × 700): 1438 draw calls, 619 000 triangles, 6.0 ms CPU per
`renderer.render`. Triangles come almost all from terrain and sea (578 000 in 174 meshes) and are cheap for any GPU.
The draw calls came from target models built from many small parts (a tank has 55, a flak gun 26, a wagon 17, a house 3),
over 1100 of them for targets farther than 2.5 km that are only a few pixels tall.
Far level of detail (`js/render.js`, `lodOf`, `lodAdd`, `lodFlush`): every target model with at least `LOD_MIN_PARTS` (2)
meshes gets a box of its size (85 %) and main colour (material of its largest part). Beyond `LOD_FAR` (1800 m, times
the binocular zoom) the model is hidden and the box drawn instead; all boxes are one `InstancedMesh` (one draw call,
up to 600 boxes). Wrecks get a dark box. Result on the same spot: 336 draw calls, 1.65 ms CPU per frame, no visible
difference in the screenshot comparison. Target groups are named `T:<type>` in the scene for measurements.
The frame rate is limited by the screen: the loop runs on `requestAnimationFrame`, which the browser calls once per
screen refresh (60 Hz screen: at most 60 frames, 144 Hz: at most 144). There is no extra cap.
`TF.Render.fps` (averaged every 0.5 s) is the first value of the diagnosis line, followed by the CPU time per frame
of the game (`TF.Render.perf.sim`: all simulation steps of the frame) and of drawing (`perf.draw`: `TF.Render.frame` and
the HUD; the GPU works after that and is not counted). If the frame rate is low while both numbers are small, the
graphics chip is the limit. `TF.Render.debug()` returns scene, renderer and camera for measurement scripts.

- **Graphics setting** (Settings → Graphics, `TF.Render.setGfx`, stored in `sandboxwar.gfx`): *Auto* (default) starts with
  full graphics; when the frame rate stays below 50 per second for 3 s (six half-second measurements, not while the tab
  is hidden, not on test pages with `debug=`), it steps down once each time: 1 shadow map off, 2 pixel ratio 1 (only if
  it was higher), 3 pixel ratio 0.8; the HUD says what it did, the step lasts until the page is reloaded. *High*: shadows
  (desktop) and full pixel ratio all the time. *Low*: no shadows, pixel ratio 1. `R.applyGfx` switches at runtime
  (materials are recompiled when the shadow map changes).
- **Simulation cost** (`node --cpu-prof`): every projectile tested every target exactly each step. A cheap box test
  first (`stepShots`: skip targets farther away than the flight distance of the step plus the hit radius) made a step 3×
  faster: 148 targets with the gun firing 0.94 → 0.32 ms, 383 targets 2.1 → 0.67 ms (desktop CPU, Node).


Effect particles (smoke, fire, sparks, glow, missile trails) are not sprites: `makeFx()` keeps a ring of `FX_MAX` (1600)
particles and writes the live ones each frame into two instanced quads (`InstancedBufferGeometry` with a small
`ShaderMaterial` that turns them to the camera): one for smoke (normal blending, fog), one for glow (additive). That is
two draw calls for all particles; before, every particle was its own sprite and draw call (a rocket salvo added about
230 calls). Missile and rocket trails emit smoke at most 45 times per second per missile, independent of the screen's
refresh rate. The clouds are one `InstancedMesh` (104 balls, one call) and a rocket pod with its 11 tube openings is one
merged mesh (`podGeo()`, via `ordMerge`).

Measured on the first island (desktop 1100 × 700, headless): runway 262 calls; rocket salvo of 16 rockets +2 calls for
the smoke (before about +230). Flying towards the targets adds calls because more targets come closer than the far
distance; that is the far level of detail above, not the effects.
## Other players on screen (multiplayer)
The `p` message carries the room number; `W.netApply` stores it as `p.num`. `W.playerColor(p)` picks from `W.MP_COLORS`
(16 colours, number 1 blue, 2 pink, 3 green …). The HUD draws a box of four corners around the vehicle (size from the
span of its stations or its hit radius, 9 to 90 px) with "number name · distance" and the kills above it, a coloured arrow on the map
and a coloured dot with a white rim on the radar (inside the radar range only). Own vehicle stays white on the map.

## Target badge of guided missiles
`W.MISSILES[type].seek` (air, ground, radar) decides the badge. `TF.Art.SEEK` holds label, colour and tooltip text,
`TF.Art.seekIcon` the 24×24 SVG symbol (aircraft, tank, radar dish). In flight `seekBadge` in `js/hud.js` draws a pill at
the bottom left of the weapon field: symbol and text if it fits next to the count, otherwise the symbol only (phones).
Hangar slot tiles show a round symbol badge at the top left (`.stations.slots .vs`); the tooltip starts with "VS AIR" etc.
`?screen=loadout&step=arms` opens the weapons step directly (test helper).

## Three.js
`vendor/three.min.js` is r188 as one classic script (`THREE` as a global), so `index.html` still works from `file://`.
Three.js itself ships only ES modules since r160, which browsers do not load from disk. Updating (outside the repo):
`npm pack three@<version>`, unpack, a file `entry.mjs` with `export * from './package/build/three.module.js';`, then
`npx esbuild entry.mjs --bundle --minify --format=iife --global-name=THREE --target=es2020 --legal-comments=inline --outfile=three.min.js`.
Put the "GENERATED" comment line on top, copy `LICENSE` to `vendor/THREE-LICENSE`, and compare screenshots of the debug
scenes before and after. Since r188 the draw calls in the diagnosis line include the shadow map (187 without, about 240 with shadows).

## Test helpers
- **Tests:** `node test/sim.test.js` (simulation only, no browser). `TF.Main` exposes `world`, `paused`, `ME` for
  browser checks; `TF.Input.push(cmd)` sends a command.
- **Screens:** `?screen=menu|fly|hangar|loadout|skills|newplayer|players|settings|multi` with a test profile that is never
  saved (`&name=` names it; `multi` enters the multiplayer room, `&room=` another room, `&relay=ws://…` another relay, `&direct=0` relay only, `&stun=0` no STUN, `&netinfo=1` link details in the Esc menu); `&step=arms`, `&drop=n|gun|gun2` (open a slot list), `&craft=`, `&mode=soeldner`, `&mission=`, `&touch=1`.
- **Scenes:** `?debug=ground` (on the runway), `fly` (in the air, paused), `service` (damaged on the apron), `crash`,
  `flak`, `town`, `train` (`&car=n`), `base`, `bridge` (`&n=`), `units` (`&air=1`), `boom`, `nuke`, `nukehud`,
  `strafe`, `bomb`.
- **Options:** `&run=1` (do not pause), `&t=` (fast-forward seconds), `&craft=` (vehicle with its `demo` loadout),
  `&mission=strike|rails|carrier|random`, `&seed=`, `&cam=cockpit|show` with `&yaw=&dist=&up=`, `&nohud=1`, `&dx=&dz=&alt=` (position for `debug=nuke`), `&size=` (explosion), `&pre=&norel=1` (`debug=bomb`),
  `&ay=&ap=` (view angles), `&at=x,z` (position), `&drive=` / `&keys=KeyW,…` (hold keys), `&thr=`, `&boost=1`,
  `&booster=n`, `&gear=0`, `&gun=`, `&bay=`, `&w=` (weapon), `&h=` (height), `&pause=1`, `&hangar=ms`, `&shotcam=ms`,
  `&coach=1`, `&zoom=`, `?shadows=0`.
- **Graphics levels and diagnosis:** `?gfx=high|low|safe` (stored in `sandboxwar.lowgfx`): full; simple (no shadow map,
  pixel ratio 1); safe (also no antialiasing, the browser picks the graphics chip). WebGL 2 is required: Three.js dropped WebGL 1 with r163; if the game did not start (`TF.Main` missing), a small script at the end of `index.html` (old JavaScript on purpose) shows `#nostart` with the reason. A lost WebGL context or a shader error goes one level
  down; if the context does not come back, the page reloads once per level (at most twice per tab). A line at the
  bottom left then shows GPU, WebGL version, draw calls and what happened; `?gl=1` shows it always. `?shadows=0`
  starts without the shadow map. Seen in the wild: Firefox on a laptop with Intel HD Graphics next to a GeForce lost
  the context right at the start (the browser used the Intel chip, not the GeForce).
- **Screenshots:** headless Edge on the GPU, one at a time (see CLAUDE.md); phone sizes through a helper page with an `<iframe>`.
- **Full screen:** `#fsbtn` left of the gear in every menu, on desktop and touch (when the browser offers `requestFullscreen`; iPhone Safari does not). On touch it is not shown in flight, only in the pause menu. Settings has a switch "Graphics diagnosis" (`sandboxwar.gl`) that shows the diagnosis line permanently. The hint bubble `#fshint` shows until it or the button is tapped (`sandboxwar.fsHint` in localStorage).
- **Action cam HUD:** while `TF.Render.follow` is set the whole cockpit bar (instruments, weapon fields, status line; on desktop also the radar) is drawn off screen and its hit areas are dropped; the impact countdown sits bottom centre, the banner small under the target bearing (`H.say(text, secs, true)`), the Hangar button is hidden.
- **Seeker tone (action cam):** `S.seeker(eta, dt)` plays tones while a guided missile with a locked target is followed (`H.eta`, `H.etaKind === 'missile'`). Each tone swells over 0.2 s and cuts off hard, flutters at 50 Hz (sawtooth tremolo), glides up slightly and has a short echo (45 ms delay with feedback). Gap: `min(3, 0.07 + 0.045 * eta²)` s (almost 3 s at 8 s to go, 0.8 s at 4 s, 0.25 s at 2 s, a trill in the last second). Pitch: starts at 1450 Hz and rises by exactly one step of 2.2 % per tone (no step is skipped, capped at 2900 Hz). Synthesised, no sound file. The lock tone is muted during the action cam.
- **Kill sound:** a destroyed target plays `S.blast(dist, big)` (crack, pressure wave, low thump, rumble, echo, crackling debris; synthesised). The listener is the action cam position while it runs; for the player's own kills the distance is capped at 60 m so it always cracks. The reward jingle follows 1.1 s later and quieter.
