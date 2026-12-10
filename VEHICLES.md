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
| 5 | `js/main.js` | Flight tips in `COACH` (inside `coachSteps`), controls in `CONTROLS` if they differ from the jet. |
| 6 | `test/sim.test.js` | A simulation test. The registry test checks every entry automatically. |
| 7 | Docs | Vehicle list in CLAUDE.md and README.md, section below. |

The loadout screen, vehicle cards, per-vehicle loadouts, rearming with vehicle switch, the test helper
`&craft=name` and the camera read everything from the registry; they need no change.

## `W.CRAFT` fields (`js/world.js`)

| Field | Default | Meaning |
|---|---|---|
| `name`, `info` | – | Name and one-line description on the vehicle card |
| `armor` | 1 | Damage factor; energy in points = 100 / (0.5 × armor) |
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
- **`CONTROLS`** (`js/main.js`): `keys(inp, raw)` own key mapping, `mouse(inp, nx, ny, ac)` what the pointer steers,
  `keepKeys` if the keys keep steering in mouse mode.

## Combat motorbike (`bike`)

Own design. Rides only on the ground (`F.stepBike`): up to 72 m/s (260 km/h), with the booster about 415 km/h;
acceleration fades towards top speed, coasts without throttle. Steering is limited by 13 m/s² lateral acceleration
(1.6 rad/s at most) and the bike leans into the curve (up to about 53°). It does not turn while standing. Water and
slopes steeper than 0.8 stop it; trees and targets block it like the tank. Energy 125 points.

- **Stations:** left and right side (Sidewinder, Maverick, HARM or rocket pod), rear rack (booster). No bombs, no bomb bay.
- **Main weapon:** front slot under the headlight; all main weapons except the 120 mm gun.
- **Fuel:** 30 kg, about 12 minutes at full speed.
- **Controls:** W/S (or stick) throttle and brake, A/D or arrows steer; in mouse mode the pointer steers.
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
