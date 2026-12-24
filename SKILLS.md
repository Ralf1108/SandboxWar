# Skills

Permanent upgrades bought with credits on the Skill upgrades screen (hangar, test helper `?screen=skills`).
They belong to the player profile (`sandboxwar.players`: `skills`, `{ id: level }`), are paid from the player's account and work
on every vehicle and in every game mode. Credits are earned in Mercenary mode. "Sell all" gives back 50 % of what was paid and asks for a second tap.
The vehicle facts in the hangar show each base value plus the player's upgrades. During a flight the skill screen is
reached through the hangar (H at the airfield); purchases apply when the flight continues.

Definition: `W.SKILLS` in `js/world.js`. `W.skillSet(skills)` turns the levels into factors on the player (`p.sk`).
Without a `skills` field in the loadout (tests, old callers) everything is neutral and Auto-aim is on, as before.

## The shop screen
`showSkills()` in `js/main.js`: tiles in the look of the weapons screen, two rows of five base values and one row of
abilities, each with an icon (`A.icon` in `js/art.js`), level pips and price. A click puts the next level into the cart;
"Buy" buys the whole cart (disabled when the account is too small), "clear" empties it. Without a cart the button is
"Sell all" (50 % back).

## Base values (level 0 to 10, price = base price × level)

| Skill | Per level | Base price | Where it acts |
|---|---|---|---|
| Engine tuning (`speed`) | +3 % top speed | 3,000 | `ac.spdK`: ground and hover speed limit; aircraft thrust × k² |
| Armour plating (`armor`) | +5 % health | 3,000 | `hurt()`: damage ÷ factor |
| Ammunition belts (`ammo`) | +5 % ammunition, bomb bay | 2,000 | `skillScale()` |
| Fuel tanks (`fuel`) | +5 % fuel | 1,500 | `fuelMax`, `fuel` |
| Self-repair (`regen`) | +1 % health per 10 s | 4,000 | player step |
| Fast loader (`firerate`) | +3 % rate of fire (no effect on the beam laser) | 3,000 | `gunTimer` |
| Booster fuel (`booster`) | +10 % burn time | 1,500 | `boostMax` |
| Negotiator (`bounty`) | +5 % bounty | 2,500 | reward on destruction |
| Long barrels (`range`) | +4 % range of the main weapon | 2,500 | `W.gunOf(p)`: longer flight time or beam length |
| Radar (`radar`) | +5 % radar range (4 km at the start, 6 km at level 10) | 2,500 | `W.radarRange(p)`: target markers, radar scope, missile lock and Auto-aim work only inside it; the map shows everything |

All ten levels of one base value cost 55 × its base price (speed: 165,000 Cr).

## Abilities (bought once)

| Skill | Price | Effect |
|---|---|---|
| Auto-aim (`autoaim`) | 15,000 | The main weapon aims by itself at the enemy inside the aiming circle (`W.autoAim`); you fire. |
| Auto-fire (`autofire`) | 25,000 | Fires by itself while an enemy is under the crosshair (`W.underAim`); with Auto-aim the aiming circle is enough. |
| Binoculars (`sniper`) | 12,000 | Hold the middle mouse button (or Z): four-times zoom (`TF.Render.zoom`), the mouse turns four times slower. |
| Emergency repair (`rescue`) | 20,000 | Once per flight, being shot down is turned into 50 % health. A hangar visit makes it ready again. |

The battlecruiser's turrets aim and fire by themselves regardless of skills.

## Adding a skill
Add an entry to `W.SKILLS` (`per`/`max`/`cost` or `feature: true`), an icon with the same id in `IC` (`js/art.js`,
otherwise the star icon is shown) and use `p.sk.<id>` where it should act. The page, prices, storage and refund need
no change. Add a simulation test.
