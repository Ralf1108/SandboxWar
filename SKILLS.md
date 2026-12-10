# Skills

Permanent upgrades bought with credits on the Skills page (start menu and loadout screen, test helper `?screen=skills`).
They are stored in the browser (`sandboxwar.skills`, `{ id: level }`), paid from the account (`sandboxwar.money`) and work
on every vehicle and in every game mode. Credits are earned in Mercenary mode. "Sell all skills" refunds the full price.

Definition: `W.SKILLS` in `js/world.js`. `W.skillSet(skills)` turns the levels into factors on the player (`p.sk`).
Without a `skills` field in the loadout (tests, old callers) everything is neutral and Auto-aim is on, as before.

## The shop screen
`showSkills()` in `js/main.js`: a nostalgic quartermaster catalogue (own design in the look of 16-bit era equipment
screens): item list with stock and price on the left, pixel picture (`A.pixelIcon(id)` in `js/art.js`, 12 × 12 grids in
`ICONS`), description, level crates and the Buy/Upgrade button on the right, cash display on top. Arrow keys select,
Enter buys, Esc leaves. A new skill needs an `ICONS` entry with its id (otherwise the speed picture is shown).

## Base values (level 0 to 10, price = base price × level)

| Skill | Per level | Base price | Where it acts |
|---|---|---|---|
| Engine tuning (`speed`) | +3 % top speed | 3,000 | `ac.spdK`: ground and hover speed limit; aircraft thrust × k² |
| Armour plating (`armor`) | +5 % health | 3,000 | `hurt()`: damage ÷ factor |
| Ammunition belts (`ammo`) | +5 % ammunition, bomb bay | 2,000 | `skillScale()` |
| Fuel tanks (`fuel`) | +5 % fuel | 1,500 | `fuelMax`, `fuel` |
| Self-repair (`regen`) | +1 % health per 10 s | 4,000 | player step |
| Fast loader (`firerate`) | +3 % rate of fire | 3,000 | `gunTimer` |
| Booster fuel (`booster`) | +10 % burn time | 1,500 | `boostMax` |
| Negotiator (`bounty`) | +5 % bounty | 2,500 | reward on destruction |
| Long barrels (`range`) | +4 % range of the main weapon | 2,500 | `W.gunOf(p)`: longer flight time or beam length |

All ten levels of one base value cost 55 × its base price (speed: 165,000 Cr).

## Abilities (bought once)

| Skill | Price | Effect |
|---|---|---|
| Auto-aim (`autoaim`) | 15,000 | The main weapon aims by itself at the enemy inside the aiming circle (`W.autoAim`); you fire. |
| Auto-fire (`autofire`) | 25,000 | Fires by itself while an enemy is under the crosshair (`W.underAim`); with Auto-aim the aiming circle is enough. |
| Binoculars (`sniper`) | 12,000 | Hold Z: four-times zoom (`TF.Render.zoom`), the mouse turns four times slower. |
| Emergency repair (`rescue`) | 20,000 | Once per sortie, being shot down is turned into 50 % health. |

The battlecruiser's turrets aim and fire by themselves regardless of skills.

## Adding a skill
Add an entry to `W.SKILLS` (`per`/`max`/`cost` or `feature: true`) and use `p.sk.<id>` where it should act. The page,
prices, storage and refund need no change. Add a simulation test.

## Radar
Base value, level 1 to 10, 2,500 Cr × level: +5 % radar range per level (4 km at the start, 6 km at level 10). Target markers, missile lock and auto-aim only work inside the radar range; the map shows everything.
