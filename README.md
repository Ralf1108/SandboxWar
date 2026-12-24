# Sandbox War

### ▶ [Play it now in your browser: ralf1108.github.io/SandboxWar](https://ralf1108.github.io/SandboxWar/)

No download, no install, no account. Click the link, create a pilot and take off.

**New: multiplayer.** Click *Multiplayer* in the main menu and fly with up to 8 players in one shared world.

Three islands, thirteen vehicles, far too many weapons. **Sandbox War** is a small 3D action game that runs in the
browser: pick a vehicle, load it up, take off from the airfield (or an aircraft carrier) and blow things up.

![Action cam: a Sidewinder locks an enemy helicopter, streaks past the jet in slow motion, the impact countdown runs and it hits at full speed](docs/actioncam.webp)

*The action cam (key **K**) follows your missile to the target.*

## What is it?
- An **arcade combat sandbox**: no flight-sim knowledge needed. Point with the mouse, the vehicle follows.
- **Thirteen vehicles**, from a tank, a heavy twin-gun tank, a combat motorbike, a battle bathtub, a rattling old roadster, a battle tricycle and a flying phone booth to a flying rocket bus and a 280 m hovering battlecruiser.
- **Missions** on several islands, a **random island** generator, and three game modes from "anything goes" to
  "every missile has to be bought".
- **Your own pilot** with a funny portrait, an account, a mission record and permanent skill upgrades, all saved
  in the browser.
- **Multiplayer:** one shared world for up to 8 players, together against the island's defences. One click, no lobby.
- Works on **desktop and phones** (stick and throttle for the left thumb, weapon fields for the right).

## Your first flight in 60 seconds
1. Open the [game](https://ralf1108.github.io/SandboxWar/), type a name and pick a portrait.
2. Press **Quick start**. You sit in the ground-attack jet on the runway of a random island.
3. Hold **W** to throttle up. At take-off speed, look up with the mouse and the jet climbs.
4. Follow the red **TARGET** arrow at the top. Fire the cannon with the **left mouse button**, missiles and bombs
   with the **right mouse button**.
5. Destroy the main targets, then land on or near the airfield. On the ground press **H** for the hangar:
   everything is repaired, refuelled and reloaded for free, and you can change weapons or even switch vehicles.
   **H** again continues the flight.

Tips: take out the radar tower first (while it stands, enemies see and shoot twice as far). Press **K** for the
action cam and watch your missile hit. **F1** shows all keys.

## Multiplayer
![Multiplayer: another player's jet ahead in a coloured frame with number, name, kills and distance](docs/multiplayer.png)

- **One click:** *Multiplayer* in the main menu puts you into the one shared world. No lobby, no room code.
- **Together:** free play (unlimited ammo and fuel, every vehicle), all players against the island's
  defences. You cannot hit each other.
- **Join any time:** the first player creates the world, everybody else drops into the running game and sees it as it is: wrecks, craters, scorched earth, flattened trees. Up to 8 players.
- **Start line:** everyone gets a number and a fixed place on the runway, number 1 at the back.
- **Other players** show their name, kills and distance above their vehicle and appear on the map and the radar.
- **Kill counter:** your kills stand next to the mission line; the Esc menu ranks everybody in the room by kills.
- **Direct connection:** players in the same WiFi, or anywhere when the network allows it, connect device to device; the server only introduces them and steps in when that does not work. On a direct connection the other players' devices see your IP address; the game asks before the first time, and "Server only" avoids it. The Esc menu shows which way your connection runs.
- **No pause:** the world keeps running while a menu is open, and your vehicle flies on. Land if you need a break.
- **Hangar as usual:** land or stand at the airfield, press **H** and change vehicle or weapons; the others see it.
- **Shot down?** A moment later you are back at the airfield with the hangar open.
- **Multiplayer options** (Esc menu → *Multiplayer options*; the player with the lowest number decides, the others see the settings):
  - **Map:** one of the mission islands or a new random island. *New world* moves everybody there, onto the runway.
  - **Spawn enemies:** a random batch onto the island: an outpost, tanks, fighters, helicopters, a train. Press it as often as you like.
  - **Auto-spawn:** on or off, a new batch every 15 s to 5 min (slider).
  - **Reset world:** new enemies on the same map, everybody back on the runway.
- **Leaving:** back to the main menu. When the last player leaves, the world is gone; the next one starts a fresh island.
- The browsers talk through the [BlindSwitch](https://github.com/Ralf1108/Blindswitch) relay; nothing is stored. Every browser simulates the world itself, so little data goes over the wire: about 0.4 KB/s per player, about 1 KB/s for the host under fire.
- **First one after a break?** The server sleeps while nobody plays. Joining can then take up to about half a minute.

## Menus
- **Quick start:** your vehicle on a random island.
- **Fly:** choose the game mode, the mission (with a map you can click to enlarge) and the difficulty. In Career
  every mission brings its own vehicle.

![Fly: game mode, mission list with map and description, difficulty](docs/fly.png)

- **Multiplayer:** one click and you stand on the runway of the shared world. Details below under
  [Multiplayer](#multiplayer).

- **Hangar:** your vehicles, weapons, buying vehicles and skill upgrades. The same hangar opens during a flight
  when you stand at the airfield; entering it services your vehicle for free.

![Hangar: your vehicles, weapons, skill upgrades, take off](docs/hangar.png)

- **Buy vehicle:** top speed, health, armour, take-off run, slots, bomb bay and price at a glance.
  Vehicles you do not own yet are red; a vehicle is bought once and then belongs to your pilot.

![Buy vehicle: thirteen vehicles in two tabs, ground vehicles and aircraft, with their values](docs/vehicle.png)

- **Choose weapons:** click a slot to open its list (with a tooltip for damage, blast and weight). In Mercenary
  mode you buy each weapon in its slot and it stays yours; swapping it gives half its price back. You can never
  spend more than you have, and take-off, fuel, ammunition and repairs cost nothing.

![Weapons: the vehicle in the centre, one tile per slot below](docs/loadout.png)

- **Skill upgrades:** put levels in the cart and buy them together; Sell all gives 50 % back (and asks first).
- **Settings** (gear at the top right): sound, climb direction, **Graphics** (*Auto* switches off the shadows and then
  lowers the resolution when the picture stutters on a weak laptop; *High*; *Low*) and a diagnosis line with frame rate
  and the time the game and the drawing take per frame.

![Skill upgrades: ten base values and four abilities](docs/skills.png)

## Features
- **Vehicles:** ground-attack jet, star fighter, rocket bus, star freighter (aircraft); attack helicopter, flying phone booth and
  battlecruiser (hover); main battle tank, heavy twin-gun tank, combat motorbike, battle bathtub, rattle roadster and battle tricycle (ground). Each has its own top speed, health,
  armour, slots and bomb bay.
- **Weapons:** autocannon, beam laser, twin laser, railgun, 120 mm tank gun, Sidewinder, Maverick, HARM, rocket
  pods, bombs, cluster bombs, carpet bombing, atomic, hydrogen and fusion bombs, plus drop tanks and boosters.
- **Game modes:**
  - *Career:* every mission gives you its vehicle (jet, helicopter, star fighter); arm it and complete the mission.
  - *Mercenary:* buy vehicles and weapons, earn a bounty for everything you destroy. Fuel, ammo and repairs are free.
  - *Free play:* unlimited ammo and fuel, all vehicles on loan.
- **Difficulty:** Easy, Medium, Hard and Invulnerable (each explained in the menu).
- **Missions:**
  - *Strike in the north:* tank column, depot halls and fuel tanks.
  - *Iron road:* a twin island split by a sea arm; stop three armoured trains and level the air base.
  - *Island hopping:* take off from a carrier and cut the bridges between small islands.
  - *Random island:* new terrain and unknown defences every time.
- **A living island:** trains with flak cars and a rail gun run from station to station, an air base sends
  fighters and hunter tanks, flak bursts in the sky, and your own flak at the airfield shoots enemy jets.
- **Skills:** speed, armour, ammunition, fuel, self-repair, rate of fire, booster, bounty, range and radar in ten
  levels, plus Auto-aim, Auto-fire, Binoculars and Emergency repair.
- **Physics you can see:** the tank tilts with the slope and smashes trees into splinters, the motorbike crashes
  into trunks above 150 km/h, aircraft land forgivingly as long as the gear is down and the speed is sane.
- **Everything is made in code:** all models, images and sounds are generated at runtime. No asset files.
- **Runs on modest hardware:** the whole game logic needs well under a millisecond per frame; far targets are drawn as
  simple boxes, and the *Auto* graphics setting steps down by itself if the graphics chip cannot keep up.

![Island hopping: attack run on a small island, with target info, radar and the cockpit bar](docs/islands.png)

| | |
|---|---|
| ![Main battle tank with missiles on the turret and a booster on the side](docs/tank.png) | ![Combat motorbike with Mavericks, a rocket pod and a booster on the rear rack](docs/bike.png) |
| **Main battle tank** | **Combat motorbike** |
| ![Rocket bus with bombs and rocket pods under the stub wings](docs/bus.png) | ![Star freighter: flat lifting body with cargo pods and twin cannons](docs/freighter.png) |
| **Rocket bus** | **Star freighter** |

## Controls
On a PC the **mouse always looks around and aims**; the crosshair shows where the weapons fire. The keyboard
drives. Touch devices get a stick and a throttle slider on the left and the weapon fields on the right: hold the main
weapon, tap missiles or bombs, use the arrows beside them to switch the type.

| Class | Vehicles | W / S | A / D | E / Q | Released | Mouse |
|---|---|---|---|---|---|---|
| Aircraft | Jet, Star fighter, Rocket bus, Star freighter | throttle up / down (S also air brake) | rudder | – | keeps its speed | the aircraft flies to where you look |
| Hover | Attack helicopter, Phone booth | forward / back | sideways | climb / descend | stops and holds its height | the nose turns to your view |
| Hover | Battlecruiser | forward / back | turn | climb / descend | stops and holds its height | free look; the turrets on that side follow |
| Ground | Tank, Heavy tank, Motorbike, Bathtub, Roadster, Tricycle | drive / brake, reverse | steer | – | slows down | tank: turret and gun follow; bike: front weapon follows |

| Key | Action |
|---|---|
| Left mouse button / Space | Main weapon |
| Right mouse button | Selected missile or bomb (M / B on the keyboard) |
| Middle mouse button | Short press: switch missiles / bombs. Hold: binoculars (skill) |
| Mouse wheel | Pick the missile or bomb type |
| K | Action cam: fire and follow the missile to the target |
| H | Hangar (at the airfield); H again: continue |
| Shift | Booster |
| X | Brake (ground vehicles and hover craft) |
| Z | Binoculars (skill) |
| U | Set the vehicle upright (Free play, Invulnerable) |
| T | Sound on / off |
| C, V | Change view, look back |
| Arrow keys | Fly an aircraft by hand |
| Esc / P | Pause (Esc also releases the mouse) |
| F1 | All keys for the current vehicle |

## Run it locally
Download or clone the repository and open `index.html` in Chrome, Edge or Firefox. It works straight from the
file: no build step, no server. Your pilots are saved in the browser.

## Development
- Plain JavaScript with [Three.js](https://threejs.org) r159 (MIT license, bundled in `vendor/`). Classic scripts
  instead of modules, so the game works from `file://`.
- The simulation (`js/terrain.js`, `js/flight.js`, `js/world.js`) has no dependency on Three.js or the DOM and
  runs in Node.
- Multiplayer runs over the [BlindSwitchClient](https://github.com/Ralf1108/BlindSwitchClient) library
  (`js/blindswitchClient.js`, a copy of its `blindswitchClient.classic.js`) and the
  [BlindSwitch](https://github.com/Ralf1108/Blindswitch) relay, with direct WebRTC links between the players where possible.
- Tests: `node test/sim.test.js` (241 tests: flight, vehicles, weapons, missions, money, skills and multiplayer; no browser needed).
- Every push to `main` runs the tests and deploys the game to GitHub Pages. An open main menu reloads by itself when a
  newer version is online; a running game is never interrupted.
- Architecture and technical notes: [CLAUDE.md](CLAUDE.md), [IMPLEMENTATION.md](IMPLEMENTATION.md),
  [VEHICLES.md](VEHICLES.md), [SKILLS.md](SKILLS.md).

## License
MIT, see [LICENSE](LICENSE). All vehicles, islands and missions are original designs.
