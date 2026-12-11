# Sandbox War – Implementation

Technical details of every part of the game. Overview, starting and working rules: [CLAUDE.md](CLAUDE.md).

## Current state (read this first)
This section is kept current. The sections below it hold the details and grew over time; where an older passage
disagrees with this section, this section is right.

**Flow.** New player (name, portrait) → main menu (player card, Quick start, Fly) → Fly (game mode, mission list with
map, difficulty) → Hangar (your vehicles, Choose weapons, Buy vehicle in Mercenary, Skill upgrades, Take off) → flight →
debrief. Standing at the airfield or carrier, H (or the Hangar button above the instruments) opens the same hangar
inside the running flight; H again or Continue flight resumes. Pause (Esc / P) has Main menu, Hangar (when standing at
the field) and Resume. Ending a game asks first; the flight then counts in the record and earned bounties are kept.

**Money (`main.js`, no money logic in the simulation).** The account only changes when the player buys something in a
menu: a vehicle (`W.PRICES`, once per player, `me.owned`), a weapon for a slot (`W.MONEY.stores`, Buy button in the slot
list; replacing a bought weapon gives back half its price) or skills (cart; Sell all gives 50 %). A purchase is refused
when the account is too small, so the account can never go negative. Take-off, fuel, gun ammunition, bomb bay, repair
and reloading are free: entering the hangar after landing calls `W.service` (everything full), the apron service area
does the same slowly. Bought weapons belong to the player per vehicle (`me.paid[craft][slot]`); in Mercenary the slots
always show exactly what is bought (`syncOwned`). Applying a favourite in Mercenary buys the differing slots as far as
the account allows. After every purchase `syncMoney` writes the account to the running flight and the profile.
Bounties are paid in Mercenary only.

**Game modes.** Career: each mission prescribes its vehicle (`W.MISSIONS[id].craft`: Strike in the north = jet,
Iron road = helicopter, Island hopping = star fighter, Random island = jet); weapons are free to choose, no money.
Mercenary: vehicles and weapons are bought, everything destroyed pays. Free play: everything is free and unlimited.

**Controls (desktop).**

| Action | Input |
|---|---|
| Look and aim | Mouse (click captures it, Esc releases it) |
| Main weapon | Left button or Space |
| Selected missile or bomb | Right button (M fires the missile, B drops the bomb) |
| Switch missiles / bombs | Middle button (short press) |
| Type of the selected weapon | Mouse wheel |
| Binoculars (skill) | Hold middle button or Z |
| Drive / throttle | W / S (aircraft: throttle stays; S also sets the air brake) |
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

Removed: landing flaps (F), R-twice abort, N / Comma / Enter, Page Up / Down, the G hangar key, the Repair / Refuel
buttons, the fuel and ammo rows of the weapons screen, the retro look.

Touch: stick, throttle slider, Gun / Missile / Bomb buttons, small buttons top right (Bomb, Missile, Action cam, Brake,
View, Back, Sound, Help, Pause); account and Hangar button sit under those buttons.

## Game idea
The player arms a ground-attack jet, takes off from an airfield on a fictional island, attacks ground targets
with autocannon, bombs and rockets, and lands again. Name, island, mission and all models are original designs;
no content from any other game is used.

## Flow
1. **Start menu** (on page load, later via "Settings"): game mode, difficulty, sound on/off, then
   "Continue to loadout". Everything is stored in `localStorage` (`sandboxwar.mode`, `sandboxwar.diff`,
   `sandboxwar.sound`).
   **Loadout screen** – everything on one page, no scrolling (desktop, phone landscape and portrait):
   header at the top with mode, difficulty and a "Settings" button, one sentence about the mission; on the left a
   front view, eight stations, cannon, fuel; on the right the weapon palette of the selected station with mass (and
   price in Mercenary mode), below it the description of the selected store; at the bottom account (Mercenary),
   take-off mass, "Take off".
   After a crash or a completed mission you return here automatically; a coloured strip at the top shows the result
   (destroyed targets, bounties, account). The loadout is kept; "Take off" launches the next sortie straight away.
   The controls are not shown here; at take-off the flight tips guide through the first steps (H shows all keys).
2. **Sortie:** The aircraft stands at the south end of the runway, facing north.
3. **End:** "Crashed" (2 s after impact) or "Mission successful"; from there back to the loadout.

## Controls
See the table in "Current state" at the top.

## Coordinates and time
Metres; y up, x east, −z north. Aircraft: front −Z, up +Y, right +X.
Euler order YXZ: yaw (+ = nose left), pitch (+ = nose up), roll (+ = left bank).
The simulation runs at a fixed 60 steps per second, independent of the frame rate.

## Flight model (`js/flight.js`)
Simple, but computed from forces. Values in `TF.Flight.P`.

| Quantity | Value |
|---|---|
| Empty mass | 8700 kg, plus up to 2800 kg fuel |
| Wing area | 47 m² |
| Thrust | 82 kN, decreases with air density |
| Lift | CL = 0.30 + 5.0 · α; stall from 15.5° (soft drop to 35 %) |
| Drag | CD = 0.070 + 0.055 · CL² + stores + gear 0.020 + air brake 0.09 |
| Rotation rates | pitch 1.35, roll 1.9, yaw 0.45 rad/s; effect grows with (V/75)² up to 1 |
| Load limit | +6.5 g / −2.5 g |

- The stick commands an angle of attack (`pitch · 1.35 / 6`, at most about 13°); the controller limits it
  to the load limit. The airframe aligns itself with the airflow like a weather vane (pitch and yaw), so turns
  follow from bank angle by themselves.
- Without input the aircraft flies stable at about 430 km/h. Lift-off with standard load after about
  350 m at about 230 km/h; top speed near the ground about 730 km/h.
- **Ground:** centre of gravity 2.2 m above ground. Tyres prevent sideways sliding, rolling resistance
  0.025 g, brake 0.45 g, nose-wheel steering via the rudder, nose 0° to 13°.
- **Crash:** water; touchdown with more than 5.5 m/s sink rate; without landing gear; bank over 17°,
  nose below −7° or above 23°; outside the airfield touching down at more than 40 m/s or rolling at
  more than 55 m/s.

## World (`js/terrain.js`)
- Map 12.8 × 12.8 km, 50 m grid (257 × 257 heights), computed from value noise with seed 7.
  The same seed produces the same island everywhere. Heights up to about 240 m, sea at 0 m.
- **Airfield** at (0, 2600), 12 m high: runway 2000 × 46 m north-south, taxiway, apron,
  three hangars, control tower, fuel depot. The terrain around it is levelled and flat to the north.
- **Depot** at (−900, −2700): three halls, two fuel tanks, two trucks.
- **Position** at (1500, −1300): six barracks and a radar tower (secondary targets).
- **Town** at (−2400, 400): 8 × 6 grid with houses, six high-rises in the centre, church, streets.
- **Harbour village** at (2500, 1700): 5 × 4 grid with houses and a church. Together 62 civilian buildings
  (`Terrain.TOWNS`).
- **Road** from (3300, −3900) via the position to the depot; the convoy drives on it.
- Rendering: terrain colours by height, slope and noise (sand, grass, dry patches, rock),
  grain texture for a sense of speed, 5200 trees, sea, sky dome with haze, clouds.

## Loadout (`js/world.js`)
The weapons are real types as carried by a ground-attack jet; values are simplified for gameplay.
The list is not taken from any other game.

| Weapon | Per station | Mass | Data |
|---|---|---|---|
| Cannon 30 mm | – | 0.7 kg per round | 1500 rounds (half: 750), 30 projectiles/s of 2 rounds each, 1000 m/s, damage 7, spread ±0.004 rad |
| Bombs 250 kg (4-rack) | 4 | 30 kg + 250 kg per bomb | free-fall, blast radius 45 m, damage 400 at the centre, decreasing linearly |
| Cluster bomb | 1 | 240 kg | opens 140 m above ground into 24 bomblets (radius 18 m, damage 130), spread circle about 40 m |
| Rocket pod (11 tubes: 1 centre, 10 in a ring) | 11 | 100 kg + 20 kg per rocket | unguided, 1.2 s burn at 420 m/s², blast radius 14 m, damage 170 |
| Maverick (air-to-ground) | 3 | 45 kg + 220 kg each | locks ground targets, 8 km, lock cone 20°, 320 m/s, damage 330 |
| HARM (anti-radiation) | 1 | 360 kg | locks only radar targets (radar tower, flak tank), 9 km, cone 26°, 600 m/s, damage 260 |
| Sidewinder (air-to-air) | 3 | 30 kg + 85 kg each | locks only air targets (helicopters, fighters), 4 km, cone 23°, 750 m/s, agile (2.6 rad/s), 9 s flight time, proximity fuse 18 m, damage 140 |
| Drop tank | 1 | 140 kg + fuel | +1100 kg fuel per tank, not a weapon; the fuel level applies to the total tank |

### Nuclear weapons (for fun)
| Weapon | Mass | Effect radius | Sink rate under drogue chute |
|---|---|---|---|
| Atomic bomb (fission) | 500 kg | 700 m | 32 m/s |
| Hydrogen bomb (fusion) | 1000 kg | 2000 m | 26 m/s |
| Fusion bomb (giant) | 1800 kg | 4800 m | 22 m/s |

- Hydrogen bomb and fusion bomb are physically the same principle; in the game the "Fusion bomb" is
  the largest tier. The radii are tailored to the 12.8 km island, not to scale.
- On every underwing station, 1 per station (not on the wingtips, `World.HEAVY`). They fall under a drogue
  chute (quickly slowed horizontally, sink rate limited) so the aircraft can get away. The aim point shows the fall time.
- Damage to targets 4000 at the centre, decreasing linearly to the edge. The blast wave also hits the
  player's own aircraft (at the centre 260 / 320 / 400 % condition, decreasing linearly). Dropped from 1500 m
  you escape; a low drop of the hydrogen bomb from 200 m costs over 80 % condition in the test.
- **Release hint in the HUD** (`World.nukeEscape`): when a nuclear weapon is selected, a line appears
  directly above the condition bar: red "Too close: only x km away at detonation (radius y km)" or green
  "Safe: x km away at detonation (radius y km)". On the ground it shows the blast radius.
  Debug: `?debug=nukehud&w=hbomb&h=1200`.
- Rendering: full-screen flash, growing fireball, blast-wave ring on the ground,
  mushroom cloud (rises for about 25 s, fades after 110 s).
- **Crater:** except at sea, every nuclear weapon blasts a crater into the height grid (`Terrain.applyCrater`,
  bowl with rim): atomic bomb 150 m radius / 35 m deep, hydrogen bomb 350 / 70, fusion bomb 700 / 120.
  It applies to physics and rendering, is part of the world state (`world.craters`, also in the snapshot) and
  disappears with a new world. Ground targets in the area sink with it, wrecks inside the crater disappear.
- **Destroyed scenery:** within the effect radius the ground turns black (inside) to brown (outside). Trees up to
  75 % of the radius are snapped and charred, pointing away from the centre; further out they are scorched; in the
  crater they disappear. Hangars, tower and tanks of the airfield become ruins, roads follow the crater.
- **Debris:** destroyed buildings (also by normal weapons) become rubble heaps with wall remains,
  vehicles become charred, tilted wrecks.

- **Eight stations** (`World.STATION_X`): six under the wing at ±2.2 / ±4.0 / ±6.6 m and two on the
  wingtips at ±8.75 m. The tips (`World.TIPS`) only take "empty" or Sidewinder
  (`World.allowed(i)`). Wingspan 17.5 m as on the real-world model.
  Stock per station in `player.left`; consumed alternately left and right.
- Mass and extra drag of stores feed into the flight model and decrease on release.
  Release only in the air. When a weapon type is empty, the selection switches to the next available one.
- **Guided missiles** lock, on release, the target with the smallest angle to the aircraft nose
  (`World.findLock`); the HUD frames it in red. Without a lock they launch anyway: their seeker
  searches ahead by itself in flight (cone 1.25 × lock cone, full range from the missile) and locks onto
  the first matching target (event `seekerlock`). If the target is destroyed, it keeps searching. In flight
  they turn towards the target with a limited turn rate and track it, even if it moves; ground targets
  are approached from above so no hill is in the way. The HUD reports "NO TARGET – seeker searches by itself
  after launch" as long as nothing is locked.
- Default: Sidewinder on both tips; inboard Maverick, rockets, 2 bombs, rockets, HARM.

## Targets
| Type | Hit points | Hit sphere | Notes |
|---|---|---|---|
| Tank (4, moving) | 100 | 5 m | primary target |
| Truck (4) | 40 | 4.5 m | |
| Flak tank (2) | 70 | 5 m | radar target; strongest air defence |
| Depot hall (3) | 220 | 13 m | primary target |
| Fuel tank (2) | 80 | 7 m | primary target |
| Barracks (6) | 120 | 9 m | |
| Radar tower (1) | 90 | 6 m | radar target |
| House | 60 | 7 m | civilian, not a target |
| High-rise (6) | 200 | 10 m | civilian, not a target |
| Church (2) | 120 | 9 m | civilian, not a target |
| Helicopter (2) | 45 | 7 m | air target; circles at 38 m/s over depot and position, crashes when shot down |
| Fighter (2) | 60 | 8 m | air target; patrols at 110 m/s at 750 and 900 m altitude in a circle over the island centre, pursues flying players within 4.5 km |

The convoy drives at 6 m/s to the depot and stops there; a wreck blocks those behind it.
Destroyed targets collapse, turn black and smoke for 40 s (the first 12 s with fire); in the last 15 s the smoke thins and then stops completely.

## Enemy fire and difficulty
Enemies fire in bursts (1.2 s fire, 2.4 s pause) at the nearest player in range.
They lead the target (projectile flight time times aircraft velocity); turns and altitude changes
therefore make the bursts miss. A projectile hits within 6 m of the aircraft.

| Enemy | Range | Rounds/s | Damage | Spread |
|---|---|---|---|---|
| Flak tank | 1700 m | 8 | 4 | 0.018 rad |
| Helicopter | 1200 m | 6 | 3 | 0.022 rad |
| Fighter | 900 m, only within 14° of the nose | 10 | 4 | 0.015 rad |
| Tank | 900 m | 4 | 2 | 0.030 rad |

**Radar tower:** it directs all enemies. While it stands, the ranges above apply and the fighters see 4.5 km. Once it is
destroyed, sight and range of all units, on the ground and in the air, are halved (flak 850 m, fighters see 2.25 km);
the HUD reports it. The HARM locks only the radar tower. Bounty in Mercenary mode: 10,000.

The player's aircraft takes twice as much: damage from enemy fire is halved (`W.ARMOR = 0.5`), in addition to the
difficulty.

| Difficulty | Spread | Damage | Rate of fire |
|---|---|---|---|
| Easy | × 1.9 | × 0.6 | × 0.7 |
| Medium | × 1 | × 1 | × 1 |
| Hard | × 0.6 | × 1.4 | × 1.3 |
| Invulnerable | Enemies fire as on Medium, but no damage: neither hits nor your own blast wave. Instead of crashing, the aircraft bounces horizontally off the ground (or water) | | |

Reference value from the test (30 s straight flight at 350 m altitude over a flak tank): Easy about 89 %
condition left, Hard shot down.

## Condition, fuel, service
- **Condition** 100 %. Below 45 % the aircraft trails smoke, below 20 % it burns. At 0 % it is
  out of control and crashes ("Shot down").
- **Fuel** 2800 kg, consumption 0.25 kg/s at idle up to 4 kg/s at full throttle (about 12 minutes
  at full throttle). Fuel mass counts towards flight weight. Empty tank: engines off.
- **Service:** if the aircraft stands on the yellow-marked apron in front of the hangars (`World.inService`,
  slower than 1 m/s), it is repaired (15 %/s), refuelled (150 kg/s), the cannon reloaded (60 rounds/s)
  and one external store re-hung every 1.5 s, until the state of the loadout selection is reached.
  The map shows the service area as a yellow dot.

## Aircraft model (rendering)
Original, fictional model built in code (`planeModel` in `js/render.js`), dimensions as in the flight model (17.5 m span):
fuselage as a body of revolution with rounded nose and tail cone, glass canopy with frame, seven-barrel cannon,
wing as a planform with rounded tips and rounded edges, drooped wingtips,
streamlined gear pods, two engines with intake lip, fan, spinner and nozzle, pylons,
horizontal stabiliser and two fins with the invented marking "TF 07". Skin: camouflage paint with panel joints,
rivet rows and fine noise as a canvas texture, gloss via Phong material.
Test view: `?debug=fly&cam=show&yaw=0.7&dist=15&up=4`.
Moving parts: the landing gear (three legs) swings forward into pods and fuselage in 2.2 s; the wheels
stay half visible when retracted. The landing flaps on the inner trailing edge lower by 43° in 1.2 s.
Test helper: `&gear=0` sets the gear immediately. (Landing flaps were removed.)
Chase view: 44 m behind and 13 m above the aircraft, looking slightly down so ground and stores
are in view.

## Crash and wreck
After a crash a wreck remains (`wreckModel` in `js/render.js`, rendering only): fuselage in two
parts, torn-off nose, torn-off engines, one wing on the centre section, the other broken off,
tilted tail, a wheel and about 20 debris pieces along the flight direction, plus a burnt patch.
It burns for 50 s and smokes for 90 s, thinning towards the end. In water only a few parts float in an oil slick. The camera
circles slowly around the crash site until the end screen appears. Debug: `?debug=crash&t=4`.

## Controls (additions)
- **Agility:** pitch and roll rate 1.6 times the original (2.16 / 3.04 rad/s), load limit 7.2 g.
- **Rudder (A/D, Q/E):** turns the nose and creates side force; without aileron input it gently banks the aircraft to
  about 28° so the turn is clean (about 35° heading change in 6 s).
- **Holding bank:** the aircraft stays in the turn as long as any control key is pressed (stick or
  rudder). Only after 3 s without any input does it level very gently (slowly increasing up to at most
  about 5° per second). The "rudder banks to 28°" assist only applies to real rudder input (A/D), not to
  steering via the stick.
- **Idle brakes:** without thrust there is extra engine drag (`idleDrag`), air brake (X) stronger.
  In 6 s without thrust from 504 to about 380 km/h.
- **Main weapon** is always on Space (touch: "Gun") and has its own panel on the left of the cockpit bar
  with picture and stock. **N** switches the external stores and the bomb bay (bombs, rockets, guided missiles, carpet bombing).
- **Weapons on the ground:** bombs, rockets, guided missiles and the bomb bay can also be released while standing or
  taxiing (a bomb on the ground explodes directly below the aircraft).
- **Guided missile out of range:** if a matching target is in the seeker cone but out of range ("TOO FAR"), the
  missile does not launch on pressing; the HUD reports "Target too far – max x km". Without a target in the cone it
  launches as before and searches by itself.
- **Landing gear automatic only:** there is no key and no button for it. Below 60 m above ground it extends,
  above 120 m it retracts; on the ground it is always extended.
- **Pause (Esc / P):** bottom left "Main menu" (game mode and difficulty), centre "Resume", right "Abort"
  (back to the loadout).
- **Guided missiles to the rear:** while V (rear view) is held, Sidewinder, Maverick and HARM lock targets
  behind the aircraft (seeker cone points backwards). The missile launches forward, turns around in a horizontal arc and
  approaches the target from the front. The guidance actually rotates about an axis for this (previously linear mixing,
  which barely turned for targets directly behind). Rocket pods stay unguided.
- **Armed light:** the stores of the selected weapon (bombs, rocket pods, guided missiles) glow at the rear with a
  pulsing red dot.
- **Model:** curved leading and trailing edges, elliptical wingtips, wing rises gently outwards.
  Ailerons (outboard), elevator and both rudders move visibly with stick and rudder.
- **Rear view:** hold **V** (button "Back") to show the view from the front looking back: impacts and pursuers.
- **Collision** with trees and buildings (trees are now in the simulation, `Terrain.trees()`): normally a crash;
  a building that is hit is destroyed. In Free play and on Invulnerable the aircraft is thrown around
  (speed −45 %, rotation) and does not crash; **U** (button "Upright") levels it, at least
  150 m above ground and 430 km/h. In Free play it also bounces off the ground.

## Nuclear explosions (rendering)
Each nuclear weapon has its own style (`NUKE_STYLE` in render.js); common to all: dazzling core, rising fireball,
briefly flashing condensation bell, fast blast-wave ring (2.5 s to the effect radius), followed by a glowing
fire ring (fusion bomb: flickering lightning ring), mushroom cloud of soft cloud puffs (cap, stem, base surge),
whose underside glows longest, a point light illuminating the terrain, and a coloured screen flash.
- **Atomic bomb:** yellow-orange, brown mushroom cloud.
- **Hydrogen bomb:** white-hot, violet ionisation glow, two condensation rings on the stem, red glowing core under the cap.
- **Fusion bomb:** blue plasma sphere whose centre stays on the ground (visible as a hemisphere), three orbiting energy rings, flickering lightning in the first 16 s, bluish cloud, blue flash.

In aiming mode a dashed red circle on the ground shows the effect radius of the selected nuclear weapon. A drop is safe
if at detonation the aircraft is horizontally further from the impact than the effect radius; altitude does not count
(not for blast-wave damage either). The HUD says e.g. "Safe: 5.0 km away at detonation (radius 2.0 km)".

## Bomb circle
If any target on the ground is inside the effect radius (enemies, buildings, including civilian ones), the circle is filled red,
the aim point turns red, and instead of "BOMB" / "CARPET" it reads "RELEASE". Otherwise it stays yellow.

## Radar
Bottom centre above the instrument row (phone portrait: bottom centre above stick and fire buttons) there is a radar in oblique view, heading up,
range 6 km with rings at 2 and 4 km and the forward field of view. Each contact sits on a stalk above
its foot point in the plane: stalk up = higher than me, down = lower (full length at 1.5 km difference).
Red (dot) ground targets, yellow (triangle) air targets, blue teammates; civilian buildings do not appear. Contacts out of
range sit faded at the edge. The disc sits top left below the map, so the centre of the picture stays free; below it "RADAR 6 km" and the load factor in g.

## Automatic pause
Leaving the tab or the browser window pauses the game as with Esc (pause screen with
Main menu, Resume, Abort). It only resumes with "Resume" or Esc.

## Main weapon aim assist
The crosshair has a larger circle (cone 0.1 rad ≈ 6° around the nose, `World.AUTOAIM`). If an enemy (not civilian)
up to 1.8 km is inside it, the circle turns red, the target gets a red ring and below it reads "AUTO x m". When firing,
the weapon then aims at it by itself: cannon, twin laser and railgun with lead for target motion, own speed and
projectile drop, the beam laser directly at the target. The cannon's spread remains. Without an enemy in the circle
the weapon fires straight ahead as before.

## Weapon groups
External stores form two groups, each with its own selection: **Rockets** (Sidewinder, Maverick, HARM, rocket pod; M fires,
Comma switches) and **Bombs** (bomb, cluster bomb, atomic, H- and fusion bomb, carpet bombing; B drops, N switches). The cockpit bar shows two weapon panels side by side: on the left the selected rocket (M · ,), on the right the selected
bomb (B · N), each with picture and count; the group used last has a yellow outline. If the bar does not fit the
width, all displays shrink. Below each
weapon panel is its selection list (desktop): below the rocket picture Sidewinder, Maverick, HARM, rockets, below the
bomb picture the bombs by strength and the carpet, each with name on the left and count on the right, the selected one with ▶. The whole
instrument bar moves up as far as the longer list needs, so both pictures stay at the same height.

## Rockets with short-range target seeking
Unguided rockets (rocket pod, 11 rounds) seek a target by themselves up to 600 m ahead of the nose (cone ±0.6 rad):
each rocket takes the target closest to the nose that is not yet being approached by another of your rockets, and turns
towards it at up to 3.5 rad/s. If all targets are taken or none is in range, the rocket flies straight, unguided.
Civilian buildings are not targeted. HUD with rockets selected: red diamond = free, yellow diamond with a bar = a rocket
already on its way; plus "ROCKETS: n targets locked (up to 600 m)".

## Packs and last loadout
- **Packs per station:** bombs 4, Sidewinder 4, Maverick 3, HARM 2, rocket pod 11 rounds, nuclear weapons 1.
  The 3D model shows up to 4 bombs (2 × 2) and up to 4 guided missiles (2 × 2) per station.
- **Last loadout:** on take-off (and when re-arming on the ground) the loadout is saved
  (`sandboxwar.lastLoadout`: stations, gun, ammunition, bay, fuel level). After reloading the page or in
  a new game it appears again on the loadout screen. Invalid entries are discarded; then the
  standard load applies.

## Engines and boosters
- **Glowing nozzles:** the engine nozzles glow with thrust from dark red through orange to bright yellow; from about 80 % thrust
  a short flame shows.
- **Booster:** external store for any underwing station (260 kg, 4,000 credits). Holding Shift (phone: button
  "Boost") gives 200 kN extra thrust per booster (the two engines: 82 kN), also on the ground during the take-off run. All boosters
  burn simultaneously, 10 s in total; the charge is shown in percent as a blue bar above the cannon panel.

  | Boosters | Extra thrust | Take-off run at full throttle (standard load) |
  |---|---|---|
  | 0 | – | 11.8 s, 385 m |
  | 1 | 200 kN | 4.6 s, 159 m |
  | 2 | 400 kN | 2.7 s, 96 m |
  | 4 | 800 kN | 1.4 s, 52 m |

  In flight with two boosters: 10 s from 396 km/h give 845 instead of 520 km/h. While burning: blue flame with shock
  diamonds at the pod, roaring sound. On the apron the boosters recharge, when re-arming they are full; in Free play unlimited.
- **Button bar:** "Boost" appears only with charged boosters, "Upright" only in Free play and Invulnerable (abort via Pause → Abort
  or key R).
- Test image: `?debug=fly&cam=show&yaw=0.35&dist=13&thr=1&boost=1&booster=1`.

## Attack helicopter
Selectable on the loadout screen under "Vehicle" (remembered with the loadout). Original design: slender
fuselage with tandem cockpit, engine hump, stub wings, gun turret under the nose, five-blade rotor, tail rotor,
skids.
- **Stores:** four stations on the stub wings (2–5): everything except nuclear weapons; no bomb bay. Guns as on the
  jet. Empty mass 5.2 t, fuel 1300 kg.
- **Flight model** (`F.stepHeli` in `js/flight.js`): the throttle sets the climb/sink rate: 50 % holds altitude,
  above it climbs (100 %: 18 m/s), below it sinks (0 %: 18 m/s). The rotor regulates the required thrust by itself, at most
  170 kN. Stick forward sets the speed (fully forward: top speed); released, it brakes by itself to a hover
  (from 180 km/h in about 10 s); back flies it backwards (up to 54 km/h); the nose tilts by itself for this (up to 24°); left/right banks it
  (sideways, in forward flight a turn). Rudder turns on the spot. Without input it levels itself. Top speed
  about 230 km/h; boosters push forward. Rockets always launch along the nose.
- **Rotor:** below 12 % thrust it spins down in about 4.5 s; the helicopter then falls freely (34 m/s after 5 s in the test).
  With thrust it spins up again in 2.5 s. The HUD reports "ROTOR x % – spinning down, add throttle!". On the ground it is
  stationary at the start and spins up with the first thrust.
- **Landing:** anywhere on solid ground, not too hard (below 7 m/s), not too tilted, not too fast; water is a crash.
  No landing gear and no flaps.
- Test helper: `?debug=fly&craft=heli`.

**Visible aim assist:** with aim assist, shots and the railgun trail visibly fly to the target; the trail ends there.

**Gun range:** cannon 2.2 km, beam laser 2.5 km, twin laser 2.9 km, railgun 4 km. Aim assist
works up to 1.8 km, for the railgun up to 4 km.

## Star fighter
Original design (not a replica): needle fuselage, forward-swept wings with two engine nacelles and blue nozzles,
dorsal fin, laser barrels on the wingtips, dark blue-grey with turquoise light lines.
- **Flight model:** that of the jet with its own values (`F.S`): 190 kN thrust, 6.5 t empty, little drag, stall only
  at about 29°. Lift-off after just over 100 m, over 700 km/h after 30 s.
- **Stores:** six stations (`W.STAR_X`, `W.STAR_ST`): 2 and 5 on top of the wings (`W.STAR_TOP`, only rockets and
  guided missiles), 1, 3, 4 and 6 below (everything including nuclear weapons). Bomb bay as on the jet.
  The gun fires from the wingtips (muzzles ±6.5 m). Fuel 2200 kg.
- Test helper: `?debug=fly&craft=star`.

## Battlecruiser
Original design (not a replica): about 280 m long, flat spindle hull (height 0.4 of the width) with two flat
side nacelles, flat deck superstructure with conning tower and masts, engine block with four blue nozzles in a row.
Hovers like an airship (`F.C`, `F.stepShip`).
- **Controls:** stick forward/back = speed (up to 340 km/h, backwards 72 km/h; released: stops), left/right or A/D turn
  (0.22 rad/s), throttle 50 % holds altitude (more climbs up to 20 m/s, less sinks). Stays at least 22 m above the
  ground (bow and stern checked too). Mouse: the pointer only rotates the camera around the ship.
- **12 gun turrets** (`W.SHIP_TURRETS`): 6 each on top and bottom (front, middle, rear; left and right). Each turret carries
  a selectable gun (`loadout.shipGuns`: cannon, beam laser, twin laser, railgun or empty; default
  `W.SHIP_DEFAULT`) and fires by itself with lead at military targets in its half-space. Values from the weapon
  (`W.turretOf`): range as the gun, at most 8 rounds/s, damage per second as the weapon; railgun with trail.
  Unlimited ammunition. Loadout screen: grid "top/bottom" × 6, a click switches the weapon, row "all".
- **Gun at the bow** (Space), muzzle 140 m ahead of the centre. **Two stations** under the hull (3 and 4, `W.SHIP_X`,
  everything including nuclear weapons), bomb bay possible. Stores launch 9 m below the centre.
- **Armour:** `armor 0.12` (1667 energy points); large hit target (60 m).
- Test helper: `?debug=ground&craft=ship`.

## Main battle tank
Generic modern main battle tank (flat hull, wide angular turret, long barrel with fume extractor, tracks with seven
road wheels). `F.T`, `F.stepTank`: `ac.hull` is the orientation of the hull (follows the terrain), `ac.q` the direction of turret
and barrel.
- **Controls:** W/S or arrow up/down drive (up to 70 km/h forward, 29 km/h reverse; accelerate 9 m/s², brake 16 m/s²),
  A/D or arrow left/right turn the hull, Q/E turn the turret, Page Up/Down raise/lower the barrel (-6° to +20°). X brakes.
  Mouse: turret turns towards the pointer, pointer up/down raises/lowers the barrel. Camera, crosshair and weapons follow turret and barrel.
  Stores are visible on the model: sides on the hull, turret roof turns with the turret.
- **Weapon:** 120 mm tank gun (40 rounds, every 3 s, 380 damage, range 4.3 km; high-explosive shell `W.SHELL`: explosion
  with 12 m radius); optionally beam laser, twin laser, railgun. No bay.
- **Four slots** (`W.TANK_X`, `W.TANK_NAMES`): side left (2), turret left (3), turret right (4), side right (5). Allowed:
  Sidewinder, Maverick, HARM, rocket pod, booster; no bombs. Stores launch 2.2 m above the centre.
  Boosters on the tank: top speed and acceleration × (1 + 0.6 per booster).
- **Terrain:** water, too-steep slopes, trees and buildings stop it. Armour `armor 0.4` (500 energy points).
- Test helper: `?debug=ground&craft=tank`.

## Energy and armour
Every vehicle has 100 % condition; incoming enemy damage = damage × `W.ARMOR` (0.5) × `W.CRAFT[c].armor`.
`W.energyOf(c)` converts this into energy points, shown on the loadout screen above the picture and on the
vehicle buttons: jet 200, helicopter 160, star fighter 200, tank 500, battlecruiser 1667.

## Mouse and control classes (`js/input.js`, `steer` in `js/main.js`, `W.CONTROLS` in `js/world.js`)
- **Buttons:** left = main weapon, right = rocket, middle = bomb (context menu and middle-click scrolling are off in flight).
- **Weapon panels:** clicking or tapping the cannon, rocket or bomb panel of the cockpit bar fires that weapon while
  held (`TF.Hud.hits`, `TF.Hud.hitTest`); also works on the phone.
- **The mouse always looks and aims (PC):** mouse movement (`Input.takeLook`, 0.0024 rad per pixel) turns the view
  direction `aim = { yaw, pitch }` in world angles (pitch ±69°). The chase and cockpit cameras look along it
  (`Render.aim`), and it goes into the simulation as `inp.aim`. There is no mouse/keyboard switch any more.
- **Command set per control class** (`W.control(p, inp, aim)`, table in VEHICLES.md): aircraft fly to the view, hover
  craft stop and hold their height when the keys are released, ground vehicles slow down.
- **Weapons follow the view** (`W.aimDir`): main weapon, rockets and the missile seeker point at `inp.aim` as far as the
  weapon swivels (`gimbal` in `W.CRAFT`); beyond that they stay at the edge of the swivel range.
- **Battlecruiser turrets and generous landing:** see VEHICLES.md, section "Control classes".
- **HUD:** crosshair = where the weapons fire; small yellow ring = where the mouse looks; green angle = nose, shown when
  it points elsewhere.
- **Mouse lock:** the first click into the game captures the pointer (Pointer Lock). Esc releases the mouse and pauses;
  "Resume" captures it again. Mouse movement during the pause is discarded. Touch devices have no `aim` and keep stick and slider.
- Test helper: `&ay=-25&ap=6` turns the view by that many degrees (left positive, up positive) at the start.

## Landing and braking
- **Nose down:** in the air the elevator is at least half effective; pushing always lowers the nose with at least 70 %
  of the pitch rate (from a 63° climb at 160 km/h level in 0.9 s).
- **Tolerant landing:** touchdown works up to 9 m/s sink rate, about 40° bank, nose -20° to +35°; off-airfield up to
  270 km/h. The aircraft does not bounce on touchdown. Helicopter: up to 9 m/s sink rate, 40° attitude, 126 km/h.
- **Air brake (X):** drag 0.5 (previously 0.22): in 5 s from 504 to about 300 km/h instead of 410.
- **Wheel brake (X on the ground):** just under 1 g; from 200 km/h to standstill in about 3 s.

## Pause
"Main menu" asks: "End the current game and go to the main menu?" with "No, keep playing" and "Yes, end game".

## Enemy models
Tank: tracked running gear with road wheels and skirts, sloped glacis plate, turret with mantlet, barrel with muzzle brake,
hatch, machine gun, antenna. Flak tank: turret with twin cannons and rotating search radar. Truck: six wheels, cab with windscreen and headlights, canvas cover
with hoops. Helicopter: glass canopy, four-blade rotor, spinning tail rotor, stub wings with rockets, skids.
Fighter: air intakes, delta wing, canted twin tail, two glowing nozzles. Camouflage colours vary slightly
per vehicle. Test image: `?debug=units&cam=cockpit&nohud=1` (ground) or `&air=1` (air).

## Explosions
Normal explosions (bombs, rockets, destroyed targets): fireball and smoke as before, plus a shower of sparks in all
directions, a bright flash ring spreading flat over the ground in 0.55 s (from size 8), and 8–36 debris chunks
that fly away in an arc, spin, some trailing smoke while burning, and lie on the ground for a few seconds (at most 400
at a time). Fusion bomb: mushroom cap 40 % smaller, halo weaker. Test image: `?debug=boom&t=0.3&size=45`.

## Re-arming on the ground
See "Flow" and "Money" in "Current state" at the top: H opens the hangar inside the flight, everything is serviced for free, `W.rearm` applies the chosen vehicle and weapons fully loaded.

## Projectile camera (K)
K fires the active weapon (the group last used with B or M) and the camera follows the projectile until
impact. Afterwards it stays pointed at the impact point for 3 s and then jumps back to the normal view;
a second K, C (view) or V (rear view) jumps back immediately. Button "Camera" in the button bar. If no external store is selected or it is empty,
the HUD reports "Nothing released – no bomb or missile selected". The simulation keeps running normally; as long as you do not steer, an autopilot holds altitude and keeps the wings level.
With V (rear view) held and K, the camera still follows the missile; only a new press of V ends it.

## Bomb bay and guns
- **Bomb bay** in the fuselage (`World.BAY`): selectable empty, 150 or 300 small bombs (8 kg each, 40 Cr).
  As weapon "Carpet bombing" (selectable with N like any other bomb): as soon as it is selected, the doors are open; hold
  release (B), then 12 bombs per second fall alternately from two rows with slight spread.
  Small bomb: blast radius 14 m, damage 120. The HUD shows the impact point with a ring ("CARPET").
  The doors close after a weapon change. The bay comes filled with 150 bombs by default. Service refills the bay.
- **Gun** (`World.GUNS`, loadout `gunType`), each with full or half load:

| Weapon | Stock | Rate of fire | Projectile | Damage | Notes |
|---|---|---|---|---|---|
| Cannon | 1500 rounds | 30/s (2 rounds per cycle) | 1000 m/s, drops | 7 | default, 0.7 kg per round |
| Beam laser (continuous beam) | 1000 energy (80 per second, lasts 12.5 s) | continuous beam | instant, up to 2.5 km | 110 per second | red continuous beam while held, hits the first target or the ground; tank in about 1 s |
| Twin laser | 1000 (2 per shot) | 6/s | 2200 m/s, straight | 24 per beam | fires from both wingtips, beams converge at 600 m |
| Railgun | 150 | 0.7/s | 7000 m/s, straight | 450 | one hit destroys a tank, 2 kg per projectile, 40 credits per shot; thick blue trail, rings every 4 m exactly centred on the beam axis, stays for 1.6 s |

On the loadout screen the gun button shows the stock as a number with ×, e.g. "Autocannon: 1500×"; a click
switches to half stock (750×).

  The lead point uses the projectile speed of the selected weapon (no drop for laser and railgun).

## Favourites
Button "★ Favourites" at the top right of the aircraft picture (phone landscape: in the header). It opens a list: a click loads,
"×" deletes, "+ New" shows a name field, "Save" (or Enter) stores the current loadout. The Start button
is at the bottom centre. The loadout (stations, gun, ammunition,
bay, fuel) is saved under a name in the browser (`localStorage` `sandboxwar.favs`, at most 8). A click on
a favourite loads it, "×" deletes it.

## Cockpit bar
A row of equally tall instruments (`js/hud.js`), each with value and label below. Desktop and
phone landscape: bottom centre (landscape between stick and fire buttons); phone portrait: top, below the button strip, with map, compass and radar below the instruments and only one caption line.
From the left:
- **Throttle lever** (desktop only; on the phone there is the throttle slider): the grip moves up with thrust.
- **Airspeed indicator:** 0–900 km/h over 300°, digits ×100, arcs green 250–700, yellow 700–800, red from 800.
- **Condition:** own aircraft from above, colour from green through yellow to red, flashing red below 25 %.
- **Fuel:** vertical gauge (F at the top, E at the bottom); with drop tanks a yellow line marks the main tank.
- **Altimeter:** long hand 1000 m per revolution, short hand 10 000 m; below it height above ground.
- **Variometer:** ±30 m/s, zero on the left, climb upwards.
- **Weapon panel:** picture of the selected weapon, count, below it name and cannon ammunition. Empty: red background with "EMPTY".
  On desktop the list of all weapons is to the right of it.

## Aiming aids
- **Guided missiles:** the box shows the target ahead of the nose, even up to three times the range. Below it
  are the distance and "IN RANGE" (red, pulsing box) or "TOO FAR (max x km)" (yellow, dashed).
  You can fire anyway; the seeker locks on as soon as the target is within its range.
  In flight guided missiles compute lead from target motion and hit air targets by proximity fuse.
- **Bombs – impact point:** yellow circle at the predicted impact (`World.predictBomb`). For bomb and
  cluster bomb additionally the effect radius as a ring on the ground (bomb 45 m, cluster bomb 40 m = spread plus
  blast radius); targets inside the ring get a red triangle, civilian buildings a white one. Nuclear weapons: only the point
  with fall time (the effect radius would be larger than the screen).
- **Cannon – lead point:** for the nearest target up to 1800 m within a 26° cone ahead of the nose, a yellow
  circle with a cross shows where to aim: target motion over the projectile flight time and projectile drop included,
  dashed line from target to point, distance next to it.

## Controls help
At take-off the flight tips appear (see "Onboarding"); the full key list is no longer overlaid automatically. **H**, **F1**
or the "Help" button show and hide them at any time. The pause screen (**P**, **Esc**, button
"Pause") shows them as well. The text lives in one place (`controlsHtml` in `js/main.js`).

**Buttons top right:** desktop only Help and Pause (everything else is on keys). Touch: Bomb, Missile, Camera, Upright, Brake, Boost, View, Back,
Sound, Help, Pause; in portrait as a strip across the full width (6 per row).
On the start, pause and end screens the bar is hidden.

## Sound
All sounds are generated by `js/sound.js` at runtime with Web Audio (oscillators and filtered noise); there are
no sound files. Sound starts with the first click in the menu (browsers require user input).

- **Continuous sounds:** engine (rumble, whine and jet noise follow the thrust), wind (follows the
  speed), cannon (rasp while firing).
- **Warning tones:** stall (fast beeping), guided-missile lock (high tone), below 15 %
  fuel (slow beeping).
- **Events:** release, rocket and missile launch, explosions, flak bursts,
  cannon impacts, hits on your own aircraft, crash, landing gear, weapon change, service,
  bounty, penalty, mission complete, nuclear explosion with long rumble.
- **Falling bomb:** after release the bomb whistles until impact – starting high and quiet, falling in
  pitch and getting louder, with slight flutter and air noise. The duration comes from the
  predicted fall time; for long falls (nuclear weapons under drogue chute) only the last 7 s whistle,
  lower than the normal bomb.
- **Distance:** explosions are quieter and duller with distance and arrive delayed by the sound travel time
  (at most 6 s).
- **On/off:** key **M** in flight or the "Sound" button on the start screen; stored in
  `localStorage` (`sandboxwar.sound`). During pause and after a crash the continuous sounds are silent.

## Game modes
Selectable on the start screen (`World.MODES`, stored in `localStorage` as `sandboxwar.mode`):

| Mode | Mission | Supplies | Money |
|---|---|---|---|
| **Career** (default) | yes | limited, service free | no |
| **Mercenary** | yes | limited, everything costs | yes |
| **Free play** | yes, but just for fun | ammunition and fuel unlimited (`player.infinite`) | no |

In Free play external stores, cannon ammunition and fuel are not consumed (display "∞").
Condition stays limited. So far there is one mission; further missions for Career and Mercenary are open.

## Money
Applies only in **Mercenary** mode. Currency: credits (Cr). All values are in `World.MONEY`;
`player.money === null` means no money.

| Purchase | Price |
|---|---|
| Bombs (2) | 3,000 |
| Cluster bomb | 2,500 |
| Rocket pod (11 rockets) | 3,000 |
| Maverick (2) | 12,000 |
| HARM | 8,000 |
| Sidewinder (2) | 8,000 |
| Drop tank (carrier, fuel extra) | 1,500 |
| Atomic bomb / Hydrogen bomb / Fusion bomb | 60,000 / 150,000 / 400,000 |

| Bounty | Amount |
|---|---|
| Truck 2,000 · Barracks 1,500 · Depot hall 5,000 · Fuel tank 5,000 | |
| Tank 6,000 · Radar tower 10,000 · Flak tank 8,000 · Helicopter 9,000 · Fighter 15,000 | |
| Mission complete and landed | 20,000 |
| Destroyed civilian building (Mercenary only: everything destroyed pays) | House 1,000 · Church 2,000 · High-rise 3,000 |

- **Starting account 70,000.** Nothing is charged at take-off or for service; see "Money" in "Current state" at the top.
- **Account** is shown top right in every menu and in flight; it is saved in the player profile (`sandboxwar.players`).

## Civilian buildings
Town and harbour village are not targets: no target markers, guided missiles do not lock them, on the map
they are small light dots. They can, however, be destroyed. `mission.civil` counts them; on the first
hit a message appears, the HUD shows the count, and at the end instead of "Mission
successful" it reads "Mission complete – with civilian damage". In Mercenary mode every destroyed civilian building pays
(see bounties); in Career it is later meant to depend on the respective mission.

## Mission
`fly` → all 9 primary targets destroyed → `rtb` → stand on the airfield (below 3 m/s) → `won`.

## HUD (`js/hud.js`)
Speed, load factor, altitude above sea and ground, climb rate, heading tape with bearing to the nearest
primary target (after mission completion to the airfield), bars for condition and fuel, red border on
hits, notice "SERVICE IN PROGRESS", cannon crosshair (point 1200 m ahead),
flight path marker, bomb aim point (predicted impact, also for the cluster bomb),
lock frame of the selected guided missile, picture of the selected weapon left of the weapon list, target markers (red = primary target,
yellow = secondary target), map, weapon stock, warnings STALL / PULL UP / GEAR / LOW FUEL,
horizon ladder in the cockpit view.

## Multiplayer (prepared, not yet built)
**Goal:** peer-to-peer over WebRTC data channels, join at any time as long as someone is still in the world.

**Already in place for it**
- The simulation (`terrain`, `flight`, `world`) knows neither graphics nor DOM.
- The world state is plain JSON: `World.snapshot()` / `World.restore()` (verified by test).
- Players live in `world.players` under an ID; `World.addPlayer()` places further
  aircraft offset on the runway. The renderer already draws all players.
- Inputs are a small object per player and step; one-off commands go through `World.command()`.
- Targets and projectiles have IDs; effects run as events (`world.events`).
- Randomness (cannon spread) comes from `world.rng` in the state, the island from the seed.

**Planned design**
- Signalling: WebRTC needs a signalling service to establish connections (address exchange only,
  no game data), e.g. a public PeerJS service. It is not possible without one in the browser.
- Room = fixed name. The first player registers under the room name and accepts joins.
  Every newcomer gets the snapshot and the list of the others from them and connects to everyone (mesh).
- Everyone simulates their own aircraft and sends attitude and velocity about 20 times per second;
  shots, releases and destructions go to everyone as events. The room host manages the targets.
- If the room host leaves the game, the player with the smallest ID takes over the room name
  and the targets. So the world persists as long as someone is there.
- Open: behaviour behind strict corporate firewalls (would need a relay service).

## Test helpers
`?screen=menu|players|newplayer|skills|loadout` open these screens with a test profile that is never saved (`&look=retro`: loadout draft in the shop style).

### Player profiles (main.js)
`sandboxwar.players` holds `[{ id, name, face, money, skills, stats: { sorties, won, kills, earned }, missions: { strike: { won, best, diffs, clean } } }]`,
`sandboxwar.player` the active id. `usePlayer()` makes the profile's account and skills current, `saveProfile()` writes them back (after purchases
and while flying), `record()` updates the record when the debrief appears (not in debug runs). The first player created takes over an old
`sandboxwar.money` / `sandboxwar.skills`. Portraits: `A.PORTRAITS` and `A.portrait(i)` in art.js (SVG, original designs). Missions are listed in `MISSIONS`.

### Loadout in two steps
`showLoadout()` has `step`: `craft` (vehicle cards and the facts of the selected vehicle) and `arms` (weapons). Rearming on the ground and
the screen after a flight open at `arms`; "‹ Vehicle" goes back to step 1. `&step=arms` opens step 2 directly.
`W.topSpeed(craft)` gives the top speed without stores (ground and hover from the model, aircraft measured in a 90 s run, memoised).

### Take-off run and help
`W.takeoff(loadout)` simulates full throttle with the view 12° up until the wheels leave the ground: `{ time, speed, dist }`, `null` for vehicles
that are not aircraft; results are memoised. The loadout screen shows it next to the take-off mass. `controlsHtml()` lists only the keys of the
current vehicle (control class, `W.hudOf` for bombs and missiles, `DRIVE` table for the driving line).

`?screen=skills` opens the Skills page with a few sample skills. Skills: see [SKILLS.md](SKILLS.md).
`&craft=heli|star|tank|ship|bike` (vehicle with its demo loadout from `W.CRAFT`, also with `?screen=loadout`). Vehicles in general: see [VEHICLES.md](VEHICLES.md).
`?screen=loadout` (opens the loadout screen directly, for screenshots), `?debug=ground` (immediately on the runway), `?debug=service&run=1` (damaged on the apron),
`?debug=flak&t=11` (pass over a flak tank), `?debug=town` (approach to the town),
`?debug=nuke&w=hbomb&t=14` (nuclear explosion over the depot, 14 s after), `?debug=fly` (on approach, paused), `?debug=strafe&t=2.6`
(cannon attack fast-forwarded), `?debug=bomb&t=3` (bomb drop fast-forwarded), `&cam=cockpit`, `&run=1` (do not pause).

## Onboarding, menus and feedback
- **Start menu:** title picture (`Art.hero`, SVG drawn in code), game mode, difficulty, sound, "Climb with"
  (`sandboxwar.invert`: arrow/stick down or up; flips `pitch` right after `Input.read`, mouse steering is unaffected),
  "Choose vehicle and weapons" and **Quick start** (takes off with the last loadout).
- **Flight tips** (`coachSteps`, `startCoach`, `stepCoach` in `js/main.js`, element `#coach`): one step at a time, each
  disappears when done (full throttle → lift off → follow the compass → fire → land). Own step lists for helicopter,
  tank and battlecruiser, own wording for touch. Shown until completed once (`sandboxwar.coach = done`); test helper `&coach=1`.
- **Loadout screen:** vehicle cards with a small front view and a one-line description (`W.CRAFT[..].info`); mission map
  (`drawBriefMap`: island from `Hud.mapImage()`, targets of a fresh world, labels, legend).
- **Loadout per vehicle:** `sandboxwar.loadouts` holds stations, gun, ammunition, bay, fuel and turrets per vehicle
  (`keepCraft`); switching the vehicle restores its last loadout.
- **Rearming with another vehicle:** `W.rearm` replaces the vehicle on the spot when `loadout.craft` differs (same place and
  heading; condition and fuel level in percent are kept).
- **Debrief** (`showEnd`): panel with main targets destroyed, military targets, civilian buildings, mission time and, in
  Mercenary mode, bounties and account; buttons "Change loadout", "Fly again", "Main menu".
- **Feedback:** hit marker (four strokes) at the crosshair on every hit of the own gun (`spark` event with `owner`);
  text rising from a destroyed target with the bounty (`destroyed` event carries `owner`, `name`, `civil`, `reward`; `Hud.pop`).
- **HUD text:** bold sans-serif with dark outline; important lines on a dark plate (`text(..., plate)`). The missile
  lock label moves below its frame when it would collide with the compass.
- **Page:** favicon (inline SVG), description and link preview (`og:` tags) in `index.html`. Storage keys were renamed
  from `tiefflug.*` to `sandboxwar.*`; old entries are migrated once in `js/input.js`.

## Look of the world
- **Shadows:** on desktop a 2048 shadow map follows the own vehicle (840 m edge length, `lightAt`); vehicles, targets,
  buildings and trees cast, terrain, runway and roads receive. Touch devices keep the soft blob (`R.shadows`, off with `?shadows=0`).
- **Sea:** dark floor plane 7 m down plus a translucent surface with a scrolling bump texture; shallow water near the beach
  shows the sand through. Sun disc on the sky dome.
- **Terrain colours:** light meadows and dark wood patches from two extra noise layers; firs are one merged three-tier mesh in five greens.
- **Models:** helicopter with olive camouflage, orange markings, canopy frames, sensor ball and yellow blade tips; battlecruiser
  with canted tail fins, cyan light bands, bow gun, two bridges, radar dome, keel fin and engine glow. Fin code is readable
  on both sides of each fin. Mushroom clouds use fire colours and darker smoke.

## Railway, towns and military base (`Te.RAIL`, `stepTrains`, `stepBase`)
- `Te.RAIL`: closed ring of 17 waypoints (18.8 km) with stops at Town, Westport, Depot, Base, Eastfield, Harbour; `Te.railPoint(s)`,
  `Te.railLength()`, `Te.railStops()`. `Te.init` blends the terrain to a smoothed profile (max slope 0.174); trees keep 30 m away.
- Two trains (`world.trains`), cars are targets with `rs` (position on the ring) and `train`. `W.TRAIN = { speed 24, accel 1.2,
  brake 2.5, gap 15, wait 12 }`. A destroyed car uncouples everything behind it; without a locomotive the train stands.
- Car types: `lok`, `waggon`, `flakwagen` (like flak), `kanonenwagen` (range 4.2 km, 0.3 shots/s, damage 26). Stations (`bahnhof`) are civilian.
- Base (`world.base`, site `basis`): 3 hangars, 2 flak. `W.BASE = { every 60, jets 4, tanks 4, tankSpeed 11, standoff 500 }`: every
  minute while a hangar stands 2–3 fighters (cap `round(4 × rate)`) and 2 hunter tanks (`jagdpanzer`, cap 4) with `wave: true`.
- Test views: `?debug=train` (`&car=n`), `?debug=base`.

## Missions and level generator (`W.MISSIONS`)
- `W.create({ seed, difficulty, mission })`; `world.mission = { id, primary: [types], left, state }`; `W.isPrimary(world, t)` replaces
  the old `TYPES.primary` flag everywhere (HUD, map, debrief).
- `strike`: panzer, halle, tanklager. `rails`: lok, kanonenwagen, flakwagen, hangar (9 main targets each).
- `random` (Free play only): `main.js` draws `levelSeed` (100–9099), so `Te.init` builds another island; `W.create` adds random
  flak, helicopters, jets, column vehicles and depot buildings and picks one of the two primary sets. Same seed = same level.
  `R.reset` rebuilds terrain, airfield and trees when `Te.seed` changed (`buildWorld`); the HUD map follows the seed.
  Menus return to the fixed island (seed 7). Test: `?debug=fly&mission=random&seed=4711`.
- The player record keeps each mission separately (`me.missions[id]`); random islands count as sorties only.
- Winning: all main targets destroyed, then standing still within `Te.nearAirfield` (flat area plus 450 m of grass).

## Controls and rules added later
(Chronological notes. Later lines override earlier ones; "Current state" at the top overrides all.)
- Mouse: left `fire`, right `secondary` (main.js maps it to `launch` or `release` by `W.groupOf(p.weapon)`), middle → command
  `swapgroup`, wheel → `wnext` / `wprev` (`W.nextWeapon(p, group, dir)`). `pointermove` keeps the view moving while a button is held.
- A fresh click releases a missile or bomb at once (`p.trigWas`); holding still uses `relTimer`.
- Speed hold (`W.CONTROLS.plane`): without W/S the aircraft remembers the highest speed reached (`aim.vHold`) and adds throttle when it
  gets slower; it never reduces below the set throttle.
- Landing: `F.LAND_SINK = 20` m/s crashes; HUD warns "SINK RATE" from 15 m/s below 120 m. Grass beside the runway is as good as the runway.
- Fuel gauge: caption "Fuel" instead of the mass.
- Battlecruiser: `p.pool[gunType]` holds turret ammunition per weapon type (`W.TURRET_STOCK = 0.25` of the gun's stock per turret);
  `W.ammoByGun(p)` feeds the list under the main weapon panel; rearming refills the pool.
- Target label: the marked target nearest to the crosshair shows type name, ★ for main targets, and distance.
- Sea: wave tiles 150 m, anisotropic filtering, slow drift (less shimmer from altitude).
- Air brake: in the plane class S reduces the throttle and sets `airbrake` and `brake` at once (no separate key; X remains for other classes, the touch button stays).
- Weapon panels (desktop): the missile and bomb fields show the selection lists directly (selected type amber with ▶, active group with an amber frame); the store images remain only on touch, where the fields are tap targets. The bar sits at the bottom edge again.
- Desktop weapon fields: right of the two lists one image tile (`wimg`) shows the selected store of the active group; it changes with the middle button and the wheel.
- Main menu: Quick start sets `forceMission = 'random'` (random island in every mode, counts as a sortie only); "Choose weapons" opens
  `showLoadout(null, null, 'arms')`; "Choose mission" (`showSetup`) holds the per-player mission record and a "Start mission" button.
- Weapons step without palette: a click on a station (button or picture) switches to the next allowed store, a right-click opens the
  list (`.slotmenu`, sorted by price, empty first); on touch a tap opens the list. Test: `?screen=loadout&step=arms&drop=3`.
  The mission map and legend moved to the mission screen (`?screen=mission`). The retro draft still shows its own palette.
- Menu flow: `showMenu` (Quick start, Choose mission, Fly) → `showSetup('mission' | 'fly')` → `showHangar` (skills, vehicle, weapons, Take off).
  `showSetup('mission')` sets Career; `'fly'` offers Mercenary and Free play plus the random island. The vehicle step's Back returns to the hangar.
  Settings are an overlay (`#setov`) opened by the gear (`#gear`), which shows whenever a menu is visible and no sortie runs.
  Test: `?screen=mission|fly|hangar|settings`.
- Weapons step layout (`.armwrap`): picture, then `.stations.slots` (one tile per selectable station, the main weapon tile `data-gun`
  inserted in the middle; click = next, right-click = list, `&drop=gun`), then ammo (full/half), bomb bay, fuel. `tip(t)` / `gunTip(k)`
  build the explanation used by the hover tooltip (`data-tip`, CSS only) and by the lists. The retro draft of the loadout was removed
  (the Quartermaster skill shop keeps its look).
- Flak (`flak`, `flakwagen`, `kanonenwagen` in `W.ENEMY_GUNS`): shells carry `blast` and a time fuse (`fuse` = relative fuse error);
  they burst at the end of the fuse (event `flakburst`: flash and dark puff, flak sound) and hurt everything within `blast` + hit
  radius, falling off to the edge. Measured at Medium, pass at 150 m: 9.8 % damage instead of 23.5 %. Other guns still need a direct hit.
- Range lines under the target label: main weapon and selected store show "in range (x km)" or "y closer (range x km)"; missiles
  that cannot lock this target type say so ("air targets only" ...); bombs point to the bomb circle.
- Hangar during a sortie: `#hangarBtn` (key G, command `hangar`) shows while `W.canRearm(p)` (standing, on or around the airfield:
  `Te.nearAirfield`). `openHangar` pauses and opens `showLoadout(null, world)`: repair, refuel, reload, other weapons, other vehicle
  (‹ Vehicle) and now also Skills (the account is synchronised with `p.money` before and after the shop). "Continue flight" resumes.
- Desktop weapon fields now come in pairs: list plus image (`wimgM`, `wimgB`) for missiles and for bombs; one 4 px amber frame encloses the active pair.
- Missions carry their own island: `W.MISSIONS[id].seed` (strike 7, rails 31). `rails` has `armoured: true`: a third train (two rail guns, two flak cars) and one flak at each station, 14 main targets. Menus show the island of the selected mission (`menuSeed`).
- Weapons step: a left click on a station or on the main weapon opens its list; cycling and the right-click were removed.
- Skill screen (`showSkills`): `.panel.loadout.skillshop` with tiles (`.st.skill`: icon, name, level pips, price); a click buys the
  next level, hover shows now/next. `TF.Art.icon(id)` holds 48 px SVG icons for all skills and for the hangar buttons
  (`skills`, `vehicle`, `weapons`, `takeoff`). The old Quartermaster markup and `pixelIcon` are no longer used by the screen.
- Back buttons (`#back`, `#menu`, `#sback`, `#setclose`, `.st.back`) are red in every menu.
- Two main weapons (`guns: 2` in `W.CRAFT`, star freighter): `loadout.gunType2`, player fields `gunType2`, `gun2`, `gunTimer2`, `full.gun2`.
  `shootMain(only)` fires one weapon from the given muzzles; for the second weapon the fields are swapped, fired and swapped back.
  Cost, rearm, apron service, ammo skill and `W.ammoByGun` include it. Weapons step: two gun tiles (`data-gun="1|2"`, `&drop=gun2`).
- Vehicle prices: `W.PRICES` / `W.priceOf(craft)`; `owns(c)` in main.js (always true outside Mercenary). The vehicle step shows the price on
  every card and in the facts; an unowned vehicle turns "Next" into "Buy · price"; `startGame` sends an unowned vehicle back to that step.
- Battlecruiser turret grid shows the gun image on every turret button.
- Fly screen (`showSetup`): mode row, `.misgrid` with `.mislist` (all missions including the random island, with record) and the briefing, difficulty, Back / Hangar. The separate "Choose mission" button is gone.
- Middle button (`swapgroup`): if the remembered type of the other group is missing or empty, the next loaded type of that group is taken.
- Mouse buttons without pointer lock: a click requests the lock and acts at once. Before, a refused lock swallowed every click (no fire, no switching).
  Checked with real mouse events through the DevTools protocol (headless Edge refuses the lock, so this case is reproducible there).
- Island layouts: `Te.LAYOUTS` (`classic`, `twin`, `isles`), each with `AIRFIELD`, `SITES`, `TOWNS`, `RAIL`, `ROAD`, `land(x, z, noise)`, `peak`, `trains`, `bridges`.
  `Te.init(seed, layout)` calls `Te.use(layout)`, which points `Te.AIRFIELD` … `Te.ROAD` at the active layout; `Te.key = seed + ':' + layout` is what
  render and map compare to rebuild. `W.create` picks the layout from `opts.layout`, the mission (`W.MISSIONS[id].layout`) or, for the random island, from the seed (classic or twin).
  Site convention: `[0]` depot, `[1]` position with radar, name `basis` = air base, name `outpost` = small outpost (hall, two fuel tanks, flak).
- `twin` (Iron road): elliptic landmass cut by a winding sea arm; the rail ring crosses it on two embankments. `isles` (Island hopping, seed 53): seven round islands (`ISLANDS`),
  one small rail ring with a single train, `bridges` as pairs of islands. `W.create` samples the line between two islands, finds the water and spans it with
  `bruecke` targets of at most 80 m (y = 13, primary in this mission, 10,000 Cr bounty). Vehicles cannot drive on bridges.
- Carrier (`AIRFIELD.carrier`): the deck is terrain (flat rectangle at 22 m with a 40 m ramp instead of 450 m), the hull is drawn around it (`buildAirfield`). `margin: 0` for `Te.nearAirfield`,
  `svc` = service strip relative to the deck (`W.inService`). The yellow lines mark the edge of the load-bearing deck.
- Difficulty: `W.DIFFICULTY[k].info` is shown under the buttons of the Fly screen and as tooltip.
- Binoculars: middle button held for 0.25 s (`Input.mid`); a shorter press sends `swapgroup`. Z still works.
- `W.CRAFT_ORDER`: order of the vehicle cards (ground, helicopter, bus, jets, freighter, battlecruiser). `W.boostGain(craft, n)`: measured speed gain with n boosters; the booster tooltip shows it in percent.
- Test helpers: `&mission=` now also selects the island; `?debug=bridge&mission=carrier` (`&n=`) looks at a bridge.
- Shots against buildings (`building` or `civil`): the hit sphere slides along the building's axis to the height of the shot (ground floor to `top`), so flat shots from a ground vehicle hit a high-rise. Before, the sphere of the high-rise started 4 m above the ground.
- Obstacles for ground vehicles (`tankBlock`): radius = trunk (`W.treeFoot`, 0.9 × size) or footprint (`W.footOf`: buildings 0.85 × r, vehicles 0.5 × r, optional `foot`) plus half the vehicle width (`body` in `W.CRAFT`: bike 0.5, tank 1.8). The vehicle is pushed out and slides past; only a frontal hit stops it. Before: tree crown radius and hit sphere + 3 m, and any contact froze the vehicle. Aircraft: trees taper towards the top, buildings use the footprint + 3 m.
- Health gauge: shows energy points "now/full" (`W.energyOf` × armour skill) instead of percent, caption "Energy"; captions longer than 7 characters are drawn 3 px smaller.
- Radar: `W.RADAR` = 4000 m, skill `radar` +5 % per level (`W.radarRange(p)`). Outside it: no target markers in the view, no blips on the radar scope, no missile lock by the player (`W.findLock` without `from`), no auto-aim. The map still shows everything; a missile in flight keeps its own seeker. Without a skills object (old tests) the factor is 3.
- Pause menu: both side buttons are called "End sortie" with a subtitle (to the main menu / to the hangar); the hangar one opens `showHangar`.
- HUD bar (desktop): radar scope sits in the bar between altimeter and climb gauge (ground vehicles: after the fuel gauge); touch keeps it under the map. Missile and bomb fields show only the image of the selected type with its count (EMPTY in red when none is left); the lists are gone, the wheel steps through the types, a thick amber frame marks the active field.
- Sense of speed: `R.rush` (0..1 from speed) widens the field of view (`R.fov`: ground up to +20°, aircraft +9°, booster +6°), moves the chase camera of ground vehicles closer and lower, and draws streaks at the screen edge above 0.55. `?debug=ground&craft=bike&drive=7` shows it; `&keys=KeyW,…` holds keys.
- Measuring flights (`W.takeoff`, `W.topSpeed`, `W.boostGain`) are wrapped in `probed()`: they run on their own island and restore the terrain of the running sortie afterwards.
- Trees and ground vehicles: `crashSpeed` (bike: 41.7 m/s = 150 km/h) – hitting a trunk with more than that speed towards it destroys the vehicle; `crush` (tank) – the tree is knocked over (`world.felled[tree.i]`, event `treefall`, render state 4: lies in the driving direction, stays green) and no longer blocks anything. `&at=x,z` places the debug vehicle.
- Store images always show a single piece (`A.store`); the count is a badge on the station tile in the weapons step (`.cnt`) and "8×" in the HUD field (sum of that type on board).
- Saved data: a leftover rename in `input.js` moved every `sandboxwar.*` entry to `sandboxwar.r.*` on each page load, so players, loadouts and settings were gone after every reload. It is replaced by a repair that moves such entries back (the least shifted copy wins). Checked with a headless Edge that is closed and reopened on the same profile: a `file://` page keeps its localStorage.
- `#cash`: account top right in every menu. `owns(c)` is true in Free play, otherwise the vehicle must be in `me.owned` or free; unowned cards get `.locked` (red). Key H opens the hangar, help is F1 only. `W.BOOST.time` = 40 s.
- Weapon fields: thin amber frame around the image of the active field only; above each field a tab with an eye ("fire + camera", hit areas `camM` / `camB` → commands `shotcamM` / `shotcamB`): releases that group and follows the projectile; K does the same for the active field.
- Top speeds set to 500 (jet), 800 (star fighter), 700 (star freighter), 650 (rocket bus), 250 (helicopter), 260 (bike), 80 (tank), 350 (battlecruiser) km/h: aircraft via `vTop` (wave drag rising with (V/vTop)^24, measured with a bisection script), the others via `speedMax`. "Energy" is called "Health" everywhere; new per-vehicle `protect` (armour %, applied in `hurt()`, `W.protectOf`).
- Hangar (`showHangar`): owned vehicles as `.fleet` cards (click = `switchCraft`, which keeps the per-vehicle loadout), Buy vehicle and Skill upgrades small side by side (`.hangarsmall`), then Choose weapons, Take off, Back. Fly screen: clicking `#bmap` opens `#mapzoom` with the map redrawn large (up to 1100 px); a click closes it.
- Bomb bay capacity per vehicle (`bay` = number, `W.bayMax`, `W.bayOptions` = 0 / half / full, `W.bayOf` caps a stored loadout). Vehicle facts: "Your skills" row removed; Main weapon, Stations and Bomb bay show only the number.
- Weapons in Mercenary mode are bought per slot: the slot list shows a Buy button (coin icon) per weapon; buying charges at once and refunds half of the paid weapon that was in the slot (`loadout.paid`, saved per vehicle and in the last loadout, not in favourites). `W.paidValue` is left out of the take-off charge; at take-off and after rearming everything is marked paid (`markPaid`), and `settleUsed` unmarks slots that were fired from. The account/purchase/remaining block and New account are gone; the Take off button shows the remaining fuel/ammo/refill cost. Weapons back button goes to the hangar (in flight: to the vehicle step).
- Hangar: Choose weapons above Buy vehicle / Skill upgrades; it shows "n of m slots empty" in red with a warning icon. User-facing "Station" is now "Slot".
- Skill screen: clicks put levels into a cart (green pips), the button becomes "Buy · total"; Space adds, Enter buys. Sell all refunds 50 %.
- Player name and account in the top-right badge (`#cash`), removed from the Fly and Skills headers. `&mode=soeldner` test parameter for screens.
- Safe zone: `W.safeAtBase(p)` (near the airfield or carrier and below 150 m AGL): no enemy fires at or hunts that player (hunter tanks still drive towards him). Rail gun range 4.2 → 3 km (half without radar).
- Pause menu: one row at the top with ‹ Main menu (asks first), ‹ Hangar (only when standing at the airfield, else disabled with a hint; the sortie continues) and Resume; the End sortie buttons are gone. `&pause=1` (with `debug`) opens it for screenshots.
- Action camera (K / eye tab) for missiles and rockets: the camera starts 45 m ahead of the missile and 12 m to the side, the simulation runs at 0.1 speed (`TF.Render.timeScale`, used by the main loop) until the missile has passed 30 m, then the camera chases it within 0.7 s to 16 m behind and 4.5 m above while time ramps back to normal. Bombs keep the old chase camera. Test helpers: `&shotcam=ms` (with `debug`) fires with the camera; `TF.Input.push(cmd)`.
- Own flak at the airfield or on the carrier (`world.allies`, two guns, drawn like targets but not in `world.targets`): `stepAllies` fires flak bursts at enemy jets within 2.4 km (`W.ALLY_FLAK`); never hits the player, is no target.
- Hangar in flight (Mercenary): Continue flight costs nothing; slots keep their remaining load unless bought again in the slot list (`loadout.refill`); Repair and Refuel are buttons left of Continue flight; Skills button and airfield text removed. Slow motion of the action camera runs one small simulation step per frame (smooth).
- Name and account badge also in flight (top right next to Help/Pause; on phones centred under the compass); the Account text left the top-left HUD line. Main weapon caption on desktop: "Left button".
- Trees run over by the tank shatter: `setTree(i, 5)` leaves a light stump, `spawnSplinters` throws ~26 light, elongated wooden chips (own InstancedMesh, no fire/smoke) plus green needle puffs.
- Target name and range rows sit under the aim ring (`H.ring`, bottom edge of the circle) instead of under the target, so the target stays visible at range.
- Missiles in flight use their own model per type (`missileModel`: aam slim with yellow bands, agm stubby with blue band and dark seeker, harm long with red band; body, nose cone, bands, tail and canard fins, nozzle, glowing flame core), pools `aamM`/`agmM`/`harmM`.
- Tank gun aims in world angles: `elevMin -0.4 … elevMax 0.45`, limited to hull pitch −0.3 … +0.45 rad, so aiming downhill works; gun model rotation = elev − hull pitch. Hull roll sign fixed (valley side lower).
- The K view is called "action cam" everywhere (weapon tab, banner, help, docs).
- Action cam: aim ring, target info and the NO TARGET hint are hidden while `TF.Render.follow` is set; instead a countdown panel right of centre shows "IMPACT IN" (target name if locked), seconds to impact (locked: distance / speed; unlocked: straight-line ground intersection), distance and speed; below 1.5 s it turns red and flashes.
- Air kills leave no standing fire or smoke (emitter only when the target is below 20 m AGL) and no floating wreck. Own flak (`world.allies`) blocks ground vehicles (`tankBlock`) and aircraft (`obstacles`, without being damaged).
- In-flight hangar: `openHangar` (button or H) shows `showHangar(world)` (keep = running world; `hangarKeep` set while that screen is open). It lists owned vehicles, Choose weapons (`showLoadout(null, keep, 'arms')`), Buy vehicle (`showLoadout(null, keep, 'craft')`), Skill upgrades, Repair/Refuel and Continue flight (`resumeRearmed`); a second H on that screen resumes. Back in the sub-screens returns to `showHangar(keep)`. Test helper `&hangar=ms` with `debug`.
- After take-off and after the hangar the selected secondary weapon is the missile group (`p.misW || p.bombW`), so a stray right click on the ground does not drop a bomb on yourself.
- In-flight hangar has a red "‹ Main menu" button (asks first: "End the current game…"); the pause menu's Hangar button also opens `showHangar(world)`.
- Weapons step has no Fuel row any more: every take-off starts with a full tank (`loadout.fuel = 1`, fuel no longer in `favKeys`/`craftKeys`); refuelling during a sortie is the Refuel button in the hangar.
- "End the current game?" is its own modal box (`confirmEndGame`, `#askov` over everything) with only the question and two buttons; used by the pause menu and the in-flight hangar.
- While the hangar or weapons screen is open during a sortie, the running world stays frozen in the background (`frozen`) instead of a fresh idle world at the start spot; no view jump after Continue flight, wrecks and craters stay. Example pilot name Rusty.
- Action cam: at launch the camera slowly circles the shooter (0.35 rad/s around the launch point) while the missile passes; with a locked target, 0.8 s before impact it cuts to a spot beside the target (slow motion 0.3) and circles it through the impact; without a target it circles the impact point. All aim marks, lock boxes and the bomb circle are hidden while it runs.
- Guided missiles fly wide arcs: turn rate is `W.MIS_ARC` (30 %) of `spec.turn` beyond 2 km and ramps to 100 % within 300 m of the target; ground-attack missiles loft higher (up to +420 m, 0.2 per m beyond 250 m). Measured: Maverick from 3 km still hits at 0–26° off-axis, peak deviation from the straight line 170 m instead of 120 m.
- Action cam orbits follow moving units: the launch orbit circles the shooter's current position, the impact orbit the target's current position until impact.
- Removed: landing flaps (key F, touch button, lift/drag terms, HUD line, sound) and the R-twice abort key; the pause menu ends a sortie.
- Hangar during a sortie services for free on entry (`W.service`: health, fuel, booster, gun ammo, every slot, bomb bay, turret pools) as the reward for landing; no Repair/Refuel buttons any more. Small bombs in the bay cost nothing. The action cam's impact shot runs at full speed (slow motion only at launch).
- Action cam impact shot: cuts 1.8 s before impact to a spot 70 m + 3·r beyond and beside the target, 16 m + r up, looking between target and incoming missile (missile and trail visible), full speed. Player stats say "flights" instead of "sorties" (also hangar tag, end-game box, Emergency repair text).
- Vehicle step is titled "Buy vehicle", weapons step "Choose weapons" (no step counter). Both footers: red Back/Hangar left, wide green button over the rest (58 px high); the weapons footer shows cost and take-off data inside the green button. The slot hint line under the weapons is gone. Hangar: a 34 px warning icon right of the Choose weapons text when slots are empty.
- Action cam test setting: no slow motion at launch either (`TF.Render.SLOWMO = true` brings it back); the yellow gaze ring is hidden while the action cam runs.
- Action cam launch slow motion back, a bit faster: 20 % speed (was 10 %), ramping to full within 0.6 s after the swoop.
- Destroyed targets: the `destroyed` event carries `dir` (unit velocity of the hitting missile/bomb/rocket; null for gun rounds). Debris gets 45–115 m/s along it, less sideways and upward scatter (in the air almost none upward), and horizontal air drag exp(-0.5·t): the missile seems to punch through.
- Hangar button (desktop): bottom centre, 10 px above the instrument bar and weapon tabs (`TF.Hud.barTop`); touch keeps its old place.

- Money model simplified (see "Current state"): `W.loadoutCost`, `W.paidValue`, `W.repair`, `W.refuel` and the paid apron service are gone; `W.rearm` always loads everything full; `W.MISSIONS[id].craft` is the Career vehicle. Unused keys removed (N, Comma, Enter, Page Up / Down). Weapon panel without any loaded type is neutral ("–"), red EMPTY only when a loaded type is spent. Lock box shows only LOCKED / TOO FAR; name, distance and ranges stand under the aim ring. Mission map labels avoid each other.
