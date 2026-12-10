# Sandbox War

One island, eight vehicles, far too many weapons. **Sandbox War** is a small 3D action game that runs in your
browser: pick a vehicle, load it up, take off from the airfield and blow things up. It runs straight from the file:
no build step, no server, no install.

![In action: attack run on the depot with bomb circle, radar and cockpit bar](docs/ingame.png)

![Start menu with game mode, difficulty and quick start](docs/menu.png)

## Play
**Online:** https://ralf1108.github.io/SandboxWar/

**Locally:** open `index.html` in Chrome, Edge or Firefox. That's it.

Works on desktop and on phones and tablets (touch controls).

## Features
- **Vehicles:** ground-attack jet, attack helicopter, star fighter, main battle tank, a 280 m hovering
  battlecruiser with 12 self-firing turrets, a 260 km/h combat motorbike with missile racks and a booster, a flying rocket bus, and a fast armoured star freighter.
- **Weapons:** autocannon, beam laser, twin laser, railgun, 120 mm tank gun, Sidewinder, Maverick, HARM,
  rocket pods, bombs, cluster bombs, carpet bombing, atomic, hydrogen and fusion bombs, plus drop tanks and
  boosters.
- **Game modes:**
  - *Career:* complete the mission with limited supplies.
  - *Mercenary:* everything costs money, everything you destroy pays.
  - *Free play:* unlimited ammo and fuel.
- **Difficulty:** Easy, Medium, Hard and Invulnerable.
- **Missions:** three islands: *Island hopping* (take off from a carrier and cut the bridges between small islands), *Strike in the north* (tank column, depot halls, fuel tanks) and *Iron road* (twin island split by a sea arm; stop three armoured
  trains on its own, more mountainous island and level the air base), each followed by a landing. Free play also offers a *Random island*: new terrain
  and unknown defences every time. Take out the radar tower first, or the enemy will see and shoot twice as far.
- **World:** an invented island with an airfield, four civilian towns, a harbour, a depot, a railway ring with two
  trains, flak, helicopters, fighter jets, a radar tower and an air base that keeps sending fighters and tanks.
- **Loadout screen:** choose a vehicle, main weapon and stores per hardpoint, with a mission map. Favourites can
  be saved, and each vehicle remembers its own loadout.
- **Players:** create a pilot, captain or racing driver with a silly portrait; account, skills and mission record are saved per player in the browser.
- **Skills:** spend your bounties on permanent upgrades: more speed, armour, ammunition, fuel, self-repair, and
  abilities such as Auto-aim and Auto-fire.
- **Easy start:** Quick start from the menu, step-by-step flight tips on the first sorties, a debrief with your
  numbers after every flight.
- **Controls:** mouse to look and aim plus W A S D to drive, the same on every vehicle of a class; touch on phones.
- **Everything is made in code:** all models, images and sounds are generated at runtime. No asset files.

![Loadout: vehicle, main weapon, missiles and bombs per hardpoint](docs/loadout.png)

![Main battle tank with missiles on the turret and a booster on the side](docs/tank.png)

![Combat motorbike with Mavericks, a rocket pod and a booster on the rear rack](docs/bike.png)

![Rocket bus with bombs and rocket pods under the stub wings and a booster on the roof](docs/bus.png)

![Star freighter: flat lifting body with cargo pods, gun dome and twin cannons](docs/freighter.png)

## Controls
On a PC the **mouse always looks around and aims**; the crosshair shows where the weapons fire. The keyboard drives.
Touch devices get a stick, a throttle slider and buttons.

| Class | Vehicles | W / S | A / D | E / Q | Released | Mouse |
|---|---|---|---|---|---|---|
| Aircraft (`plane`) | Jet, Star fighter, Rocket bus, Star freighter | throttle up / down, stays set | rudder | – | keeps its throttle | the aircraft flies to where you look |
| Hover (`hover`) | Attack helicopter | forward / back | sideways | climb / descend | stops and holds its height | the nose turns to your view |
| Hover (`hover`) | Battlecruiser | forward / back | turn | climb / descend | stops and holds its height | free look; bow gun follows the view |
| Ground (`ground`) | Tank, Motorbike | drive / brake, reverse | steer | – | slows down | tank: turret and gun follow; bike: front weapon follows |

| Key | Action |
|---|---|
| Left / right / middle mouse button | Main weapon / missile / bomb (also Space / M / B) |
| Arrow keys | Fly an aircraft by hand |
| N / Comma | Cycle bomb / missile |
| Shift, X, F | Booster, brake, flaps |
| C, V, K | Change view, look back, action cam (fire and follow the missile) |
| Esc | Pause (also releases the mouse) |

Press **H** in the game for the full key list.

## Development
- Plain JavaScript with [Three.js](https://threejs.org) r159 (MIT license, bundled in `vendor/`). Classic scripts
  instead of modules, so the game works from `file://`.
- The simulation (`js/terrain.js`, `js/flight.js`, `js/world.js`) has no dependency on Three.js or the DOM and
  runs in Node.
- Tests: `node test/sim.test.js` (flight, vehicles, weapons, mission and money, no browser needed).
- Every push to `main` runs the tests and deploys the game to GitHub Pages.
- Architecture and technical notes: [CLAUDE.md](CLAUDE.md), [IMPLEMENTATION.md](IMPLEMENTATION.md).

## License
MIT, see [LICENSE](LICENSE). All vehicles, the island and the mission are original designs.
