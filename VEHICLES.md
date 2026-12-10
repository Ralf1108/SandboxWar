# Vehicles: registry and how to add one

Every vehicle is described by one entry per layer. There are no vehicle `if` chains to extend; anything without
an entry falls back to the jet. Vehicle-specific *features* (ship turrets, tank turret, helicopter rotor, automatic
landing gear of the jet) remain as small named special cases.

## Adding a vehicle (checklist)

| Step | File | What |
|---|---|---|
| 1 | `js/flight.js` | Parameters and `F.KINDS.name = { P, step }`. Without `step` the aeroplane model runs with `P`. |
| 2 | `js/world.js` | Entry in `W.CRAFT` (only what differs from `W.CRAFT_BASE`). |
| 3 | `js/render.js` | Body function in `BODIES` and store mounting in `MOUNTS` (both inside `planeModel`). |
| 4 | `js/art.js` | Station positions in `SLOTS` and the front view in `A.plane` (`if (craft === 'name')`). |
| 5 | `js/main.js` | Flight tips in `COACH` (inside `coachSteps`). Controls come from the class (`cls`). |
| 6 | `test/sim.test.js` | A simulation test. The registry test checks every entry automatically. |
| 7 | Docs | Vehicle list in CLAUDE.md and README.md, section below. |

The loadout screen, vehicle cards, per-vehicle loadouts, rearming with vehicle switch, the test helper
`&craft=name` and the camera read everything from the registry; they need no change.

## Control classes

Every vehicle belongs to one control class (`cls`). On a PC the mouse always looks around and aims; the keyboard
drives. The logic lives in `W.CONTROLS` (`js/world.js`) and is covered by simulation tests.

| Class | Vehicles | W / S | A / D | E / Q | Released | Mouse |
|---|---|---|---|---|---|---|
| Aircraft (`plane`) | Jet, Star fighter, Rocket bus, Star freighter | throttle up / down, stays set | rudder | – | keeps its throttle | the aircraft flies to where you look |
| Hover (`hover`) | Attack helicopter | forward / back | sideways | climb / descend | stops and holds its height | the nose turns to your view |
| Hover (`hover`) | Battlecruiser | forward / back | turn | climb / descend | stops and holds its height | free look; bow gun follows the view |
| Ground (`ground`) | Tank, Motorbike | drive / brake, reverse | steer | – | slows down | tank: turret and gun follow; bike: front weapon follows |

- **Aircraft:** the autopilot banks towards the view (up to 72°), pulls, and levels out on the view direction; on the
  ground the nose wheel steers and looking up lifts off. Arrow keys fly by hand; the view then follows the nose.
- **Hover:** throttle 50 % holds the height, E/Q give 100 % / 0 %. `turnToAim` decides whether the hull turns to the view.
- **Ground:** `turret: true` turns turret and gun to the view at their own rates.
- **Weapons:** `gimbal` (rad) is how far main weapon, rockets and the missile seeker swivel from the nose to the view:
  aircraft 0.1, helicopter 0.9, battlecruiser 1.2, motorbike 0.6, tank 0 (its turret is the aim).
- **Battlecruiser turrets** (`W.turretBears`): the turrets facing the view follow it and fire with the fire button:
  looking ahead the 4 bow turrets, astern the 4 stern turrets, to a side all 6 on that side (3 when looking steeply up
  or down, since top turrets cannot fire down), diagonally ahead 8. They aim at the enemy near the line of sight
  (within 4°, with lead) or at the ground point looked at. All other turrets keep choosing targets themselves. The HUD
  shows how many turrets follow the view.
- **Generous landing** (aircraft, `landMax` in the flight parameters: 85 m/s, star fighter and freighter 100 m/s): with
  the gear down and no faster than `landMax` an aircraft always touches down safely, however hard or tilted; it is set
  upright, sticks to the ground for 2 s (`holdT`, no bounce) and rolls. Crashes remain for: faster than `landMax`
  ("Landed too fast", HUD warning TOO FAST below 70 m), a dive steeper than 30 m/s sink or 40° nose down, inverted,
  belly landing, rough terrain above 270 km/h, water.
- A new vehicle only picks a class; a new kind of handling is a new entry in `W.CONTROLS`.

## `W.CRAFT` fields (`js/world.js`)

| Field | Default | Meaning |
|---|---|---|
| `name`, `info` | – | Name and one-line description on the vehicle card |
| `cls` | plane | Control class: `plane`, `hover` or `ground` |
| `gimbal` | 0.1 | How far (rad) the weapons swivel from the nose to the view |
| `turnToAim`, `turret` | false | Hull turns to the view (helicopter); turret and gun follow the view (tank) |
| `armor` | 1 | Damage factor; health in points = 100 / (0.5 × armor) |
| `bay` | 150 | Bomb bay capacity in small bombs (jet 150, star fighter 200, freighter 300, battlecruiser 500, rocket bus 100, helicopter 50, tank and bike 0); the loadout offers 0, half, full |
| `protect` | 0 | Armour in %: this share of every hit is stopped (tank 30, ship 25, freighter 15, jet and bus 10, heli and star 5, bike 0) |
| `vTop` (flight model) | – | Aircraft: speed where wave drag rises steeply (`cd0 · 2 · (V / vTop)^24`); sets the top speed, the booster ignores it |
| `x` | – | Lateral position of the 8 stations in metres (unused stations: 0) |
| `allowed(i)` | – | Stores that may hang on station `i`; always starts with `'none'`; `['none']` = station does not exist |
| `bay` | true | Has a bomb bay (carpet bombing) |
| `ground` | false | Ground vehicle: obstacles stop it instead of crashing it; stands still without fuel |
| `fuelRate` | 1 | Fuel consumption relative to the jet |
| `muzzle` | [−0.6, 9] | Main weapon muzzle: metres up and forward from the vehicle origin |
| `gunX`, `twinX` | null, 8.4 | Fixed lateral muzzles (star fighter); half distance of a twin weapon |
| `railUp`, `dropUp` | −1.5, −1.3 | Height from which missiles and bombs start |
| `hitR` | 0 | Own hit radius for enemy fire (0 = standard) |
| `heavyGun` | false | 120 mm gun instead of the autocannon |
| `sel` | 1 | Station selected first on the loadout screen |
| `slots` | null | Station names (otherwise "Station n") |
| `storesTitle` | Missiles and bombs | Heading of step 3 on the loadout screen |
| `view` | far 44, up 13, farCrash 48, eye [1.25, 3.2] | Chase camera distance and height; cockpit eye (up, forward) |
| `demo` | rockets and Mavericks | Loadout of the test helper `&craft=name`; must be allowed |

`W.craftDef(craft)` returns the entry (jet for unknown names).

## Other tables

- **`F.KINDS`** (`js/flight.js`): `{ P: parameters, step(ac, inp, dt, Terrain) }`. `P` needs at least `emptyMass`,
  `fuelMax`, `gearHeight` (origin above ground) and `stall`. `F.of(kind)` returns `P`.
- **`BODIES`** (`js/render.js`): `body(g, phong, add, lathe)` builds the model into group `g` (front −Z, origin = `ac.pos`)
  and must set `g.userData` to at least `{ legs: [], flaps: [], nozzles: [], elevators: [], ailerons: [], rudders: [], bayDoors: [], gear }`.
  Optional: `wheels`, `wheelR`, `pivot` (two-wheeler: leans around the contact line, wheels spin with `ac.spd`).
- **`MOUNTS`** (`js/render.js`): `(x, stationIndex) => { wb, parent?, x?, pylon?, bracket?, scale? }`: height of the
  station, what it hangs on, whether a pylon is drawn. For small vehicles return a scaled group as `parent`.
- **`SLOTS`** (`js/art.js`): `(i) => [x, y]` in the 700 × 176 front view, or nothing if the station does not exist.
- **`COACH`** (`js/main.js`): list of steps `{ h: html, done(player, state) }`; `k(keyboard, touch, mouse)` picks the wording.
- **`W.CONTROLS`** (`js/world.js`): one function per control class, `(inp, ac, craftDef, aim)`; see above.

## Combat motorbike (`bike`)

Own design. Rides only on the ground (`F.stepBike`): up to 72 m/s (260 km/h), with the booster about 415 km/h;
acceleration fades towards top speed, coasts without throttle. Steering is limited by 13 m/s² lateral acceleration
(1.6 rad/s at most) and the bike leans into the curve (up to about 53°). It does not turn while standing. Water and
slopes steeper than 0.8 stop it; trees and targets block it like the tank. Energy 125 points.

- **Stations:** left and right side (Sidewinder, Maverick, HARM or rocket pod), rear rack (booster). No bombs, no bomb bay.
- **Main weapon:** front slot under the headlight; all main weapons except the 120 mm gun.
- **Fuel:** 30 kg, about 12 minutes at full speed.
- **Controls:** class `ground`; the front weapon swivels 34° to the view.
- **Model:** stores hang in scaled groups (0.42, booster 0.4) on the side and rear racks; rider in orange.
- Test helper: `?debug=ground&craft=bike`, `?screen=loadout&craft=bike`.

## Rocket bus (`bus`)

Own design (a flying coach; not modelled on any film vehicle). Uses the aeroplane model with its own parameters
(`F.V`, no step function): 150 kN thrust, high drag, slow in pitch and roll (1.6 and 2.0 rad/s), 5 g limit.
Measured with the demo loadout: lifts off at about 255 km/h, reaches about 470 km/h. Energy 250 points.

- **Stations:** four under the stub wings (everything including nuclear weapons, drop tanks, boosters), two on the roof
  (guided missiles, rocket pod or booster). Bomb bay for carpet bombing.
- **Model:** cream body with teal bands, window row, stub wings with end plates, three rocket nozzles, roof rack with
  luggage and a dish; fixed wheels (no gear animation).
- Flight tips: those of the jet with its own lift-off speed (`plane(250)` in `COACH`); controls: jet.
- Test helper: `?debug=ground&craft=bus`, `?screen=loadout&craft=bus`.

## Star freighter (`freighter`)

Own design (a fast armoured hauler; not modelled on any film ship: angular octagonal lifting body with a central
canopy, cargo pods on the sides and round nozzles). Aeroplane model with its own parameters (`F.G`): 300 kN thrust,
low drag, late stall, 8 g. Measured with the demo loadout: lifts off at about 190 km/h, 550 km/h after 25 s. Energy 400 points.

- **Stations:** six under the hull (everything including nuclear weapons, drop tanks, boosters), bomb bay.
- **Main weapon:** twin muzzles under the bow (`gunX` ±1.0 m); all main weapons except the 120 mm gun.
- **Model:** fixed skids, gun dome on top (decoration, does not fire), three nozzles.
- Flight tips: `plane(190)`; controls: jet. Test helper: `?debug=ground&craft=freighter`.

## Instruments per control class
Defined in `W.HUD` (`js/world.js`), read by the HUD through `W.hudOf(craft)`. A vehicle overrides single fields with
`hud: {...}` in its `W.CRAFT` entry. No `if` on vehicle kinds in `js/hud.js`.

| Display | Aircraft | Hover | Ground |
|---|---|---|---|
| Main weapon, speed, health, fuel | yes | yes | yes |
| Throttle lever | yes | – | – |
| Altimeter, climb gauge | yes | yes | – |
| Horizon lines in the cockpit view | yes | yes | – |
| Flight path marker, g-load | yes | – | – |
| Warnings | STALL, PULL UP, TOO FAST | PULL UP | – |
| Speed scale | 0–900 km/h with green band | 0–500 (helicopter 0–300) | 0–100 (motorbike 0–500) |

Everywhere: crosshair, target markers, compass band, map, radar, booster bar, FUEL LOW. The missile panel and the bomb
panel appear only if the vehicle can carry such stores at all (tank and motorbike: no bomb panel).
Overrides: jet adds the GEAR warning and the Gear/Flaps lines, helicopter the ROTOR line, battlecruiser the turret line.
