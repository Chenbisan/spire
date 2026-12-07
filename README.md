# Spire

**Play:** https://chenbisan.github.io/spire/

An offline idle tower-defense game for the browser. One spire in the center, waves of geometric enemies, and permanent progression between runs: every upgrade is bought outside the run, so each run tests your build. It has no servers, accounts, paid currency or timers.

## Play

Open `index.html` in a browser. It has no build step and no dependencies apart from Google Fonts, and it works straight from the file system (no server needed).

To run it from a local server (useful for testing on other devices on your network):

```sh
npx serve .
# or
python -m http.server 8000
```

## How it plays

- **Runs:** the spire fires automatically. A new wave starts every 30 s of game time: enemies spawn for the first 15 s, then there's a break. Waves start at 10 enemies and grow every 10 waves by less and less, stopping at 156 from wave 6,000 (`CFG.spawnCount`, `CFG.lateWave`). Spawn chances are per rank pool (`POOLS`): each pool ramps from `freq` to `fmax` by wave `full` and is split evenly between its types that have arrived (each type arrives at `from` ÷ tier^1.2, `CFG.fromPow`). From wave 6,000 to 10,000 Normal and Veteran chances halve and Elite and Super Elite chances grow 1.5× (`CFG.lateNormal`, `CFG.lateElite`), ending at about 25% / 75%. A boss arrives every 10 waves. Enemies never overlap by more than 10% of their combined size: a crowd forms a wall and newcomers stop or slide into gaps, and enemies are drawn as outlines with a light fill so they stay readable when packed.
- **Enemy stats:** the top bar shows this wave's Basic enemy (♥ health, ⚔ attack, » speed, ⚖ weight). Tap it for a table of every type (spawn chance per rank, stats, wave summary) and a Your spire tab with your current stats. Weight decides who shoves whom in a crowd, and is meant for future knockback.
- **Enemies** come in ranks (`RK`, `RANKS`), each type with its own shape and colour:
  - *Normal:* Basic (grey square).
  - *Veteran:* Fast (yellow triangle), Ranged (purple diamond, stops at 90% of your range and shoots), Tank (orange pentagon).
  - *Elite* (from tier 3): Shielded (blue octagon, shield blocks the first 3 hits), Healer (green cross, heals nearby enemies), Splitter (magenta star, splits into 2 half-health Splitters, twice), Charger (lime arrowhead: immovable, ignores the crowd, charges in your range for 3 s then rams the spire for 10× its attack), Protector (brown shield: damage aimed at enemies within 40 m of it hits the Protector instead, at half).
  - *Super Elite* (from tier 6; 10× a Basic's coins, 3× an Elite's alloy): Lancer (violet four-pointed star: heavy, ignores the crowd, stops just inside your range like Ranged, charges a beam for 4 s shown as a thickening line to the spire, then fires it for 5× its attack; every 8 s; triggers Thorns).
  - *Special Elite* (from tier 9; 20× a Basic's coins, 8× an Elite's alloy; rare: 0.5% → 2% of spawns, at most 4 on the field): Hacker (cyan fork: very fast, light and fragile, ignores the crowd). At the spire it doesn't attack: it hacks one of your Ultimates (each Hacker picks a different one), draining 2 random levels of it per second (`ET.hacker.hackRate`) until it has none left and shuts off, so a heavily levelled Ultimate holds out longer (600 levels: 300 s); killing it restores every level at once. A dashed line links it to the spire and a chip under the arena shows the levels left. With every Ultimate already hacked, it attacks instead.
  - *Boss:* red hexagon, every 10th wave, 20× a Basic's weight. It stops when its near edge is 30 m from the spire and, on arrival and every 10 s, launches 10 spikes from its back that fan out and curve in on the spire (25% of its attack each; spikes are the only enemy attack that doesn't trigger Thorns).
- **Coins** are per rank (`RANK_COIN`): Normal 2, Veteran 3, Elite 5, Super Elite 20, Special Elite 40, Boss 70, before wave, tier and bonus multipliers.
- **Spire stats:** Attack has damage, attack speed, crits and super crits, range (no cap, but past level 113 each level also costs 2% more than the extra on the one before: `sw`, priced by `upCost`), damage per distance, multishot (chance + extra targets) and bounce shots (chance + bounces + range, capped at 40% of range). Defense has health, regen, barrier (a shield sized as a share of max health, shown in its own blue bar next to health; once broken it comes back at full after a recharge timer that starts at 5:00 and upgrades shorten), defense, plating (divides the damage left after defense, uncapped, ×1.04 a level, first level 10M coins), thorns (up to 99% of the attacker's max health; Super Elites resist 50% of it, Special Elites and Bosses 70%), lifesteal, death defy, and knockback (chance + force, divided by the enemy's weight). Utility has only Coins per kill for now (cash, cash interest, starting cash and the free upgrade chances went with in-run upgrades in 1.79). Crit and super crit chance go up to 500%: past 100% every hit procs and the extra scales the bonus (`critRoll`/`critDmg` in js/sim.js), so the average always equals `critX`. Other caps (1.75): range 1,000 m, damage per distance 4%/m, multishot, bounce and knockback chance 100%, barrier 300% of max health, barrier recharge 10 s, defense 90%, thorns 200%, death defy 70%, lifesteal 50%.
- **Coins:** earned from kills, permanent, spent in the Workshop (tower stats). There are no in-run upgrades or cash (removed in 1.79): their power is folded into the Workshop's per-level gains (`wf`/`wr` × `CFG.fold`, 1.25).
- **Shards:** paid when a run on tier 2+ ends, based on kills (kills × `shardPerKill` × the tier's shard multiplier, (tier − 1)^1.5 up to tier 3, then ×2 per tier), permanent, spent in the Lab (meta upgrades).
- **Chips** drop from bosses and buy **Equipment**: items that add a mechanic rather than plain stats (Second Wind, Wave Rush, Bastion: blocks part of every hit on the spire at the cost of attack speed), equipped into slots (2 free, more from the Lab's Equipment slots research, up to 18) and levelled to 5 stars. Plain stat boosts come from the Workshop instead.
- **Alloy** drops from elites and buys **Modules** (currently under maintenance, `MOD.off`: they give no bonuses and alloy is saved for later): one per slot (Cannon, Armor, Core, Generator), 2 choices each, levelled to 40. Every 10 levels a module ranks up (Common → Rare → Epic → Legendary), boosting its special effect.
- Both are bought directly (no random draws) and can be swapped mid-run.
- **Respec:** Workshop sections, ultimates, equipment and modules can each be refunded (`respec()` in `js/loadout.js`): Workshop levels at today's prices with the current Lab discount; Ultimates the chips actually paid for them (`save.ultPaid`, tracked from 1.79.8, never more than today's prices, since older levels were cheaper or came free with conversions); equipment and modules in full. So players can try builds freely.
- **Workshop builds:** 5 renamable presets (`save.wsp`, `usePreset()` in `js/loadout.js`). The live build is always `save.ws`; switching refunds it at today's prices and buys the chosen preset back at the same prices, so it costs nothing. Players can switch at any time, even mid-run.
- **Capped stats** (1.79): each has `ct`, the tier where a typical buyer reaches its cap; `capLevel()` turns that into a Workshop level from `CFG.capCoin`/`capGrow`. Most go up in a straight line; defense, death defy and barrier recharge (`gr`) close the same share of the gap every level, so each level gives the same % more effective health. Defense caps at 99%.
- **Tiers:** reaching wave 2,500 (`CFG.tierUnlockWave`) unlocks the next tier, which has tougher enemies and more coins. One constant step per tier (two for attack), all the way to tier 100: enemy health ×130 (`CFG.tierHp`); attack, a separate step so tougher tiers don't also hit harder, ×30 (`CFG.tierAtk`) up to tier 8, then ×1.5 (`CFG.tierAtkLate`, from `CFG.atkPivot`) so hits keep pace with health × plating instead of one-shotting late spires; coins ×8 (`CFG.tierCoin`); shards, chips and alloy keep their tier 1–3 amounts, then grow ×2 per tier (`CFG.tierLoot`). Big numbers go K, M, B, T, then aa, ab … zz.
- **Final wave and milestones:** reaching wave 10,000 (`CFG.finalWave`) stops spawning; destroying every enemy left clears the tier. 30 milestones per tier (`MILESTONES`, rewards from `msReward`) pay coins, alloy, chips and shards the first time each wave is reached; Records → Milestones lists them.
- **Enemy growth** is polynomial (`CFG.hpMul` / `dmgMul`, and weight via `wtMul`): health ×(1 + (wave − 1)/50)^2.5, attack the same with ^1.25. Together with the tier step, this is tuned in the balance sims so tiers 2–6 unlock after about 6, 8, 18, 41 and 56 hours of play including offline time. The field holds at most 5,000 enemies (`CFG.enemyCap`, plus a `cap` per type in `ET`).
- **Records:** the clock button (top right) has a Lifetime stats sheet (earnings, combat, upgrades, per-tier bests) and a Battle history that lists your last 30 runs: tier, wave, coins, coins per hour, shards, kills and run time, with best waves and runs you ended early marked.
- **Ultimate weapons** (Ultimates tab, paid in chips): Chain Lightning, Frost Field, Shockwave, Gravity Well, Laser, Missiles and Firebomb. Strength tracks (damage, Force, Pull) have 200 levels and grow as a power of level/10; level n costs `ULT.cost` = 200 × (1 + n/10)^1.5 × 1.12^n chips (`ULT.grow`), so each level costs about 12% more than the last, keeping pace with chip income (×2 per tier) well past tier 20. Capped stats (chance, slow, cooldowns, durations) have shorter tracks (`lv`, e.g. Max slow 30% → 95% in 26 levels); each of their levels costs every strength-track step it spans (`ultCost`), so every track costs the same to finish and all four move through the medals together. Each ultimate has its own price multiplier (`cost`: Chain Lightning and Laser ×1.5, Frost Field and Missiles ×1.25, Gravity Well and Firebomb ×1, Shockwave ×0.75). Medals come from how complete the ultimate is (`ULT.medals`): Silver 5%, Gold 12%, Platinum 20%, Emerald 35%, Diamond 50%, Prismatic 70%. Silver, Gold and Platinum add bonuses; Emerald, Diamond and Prismatic are milestones for now. The last 30% is headroom for later tiers. Frost Field is an always-on field with its own radius in metres (the view zooms out to fit it) that adds unlimited frost stacks on a tick; Chain Lightning triggers off your shots; the others auto-fire on their cooldown or can be set to Manual. The tab shows one collapsible row per ultimate with ×1 / ×10 / Max buying. Ultimate damage is spire damage × the average crit multiplier (`critX` in js/ults.js: 1 + crit × (crit damage − 1) + crit × super crit × crit damage × (super crit damage − 1)) × the Damage track, which grows base × (1 + level/10)^`ULT.dmgPow` (0.6). Ultimates don't roll crits unless one says so (Chain Lightning Silver). Frost Field's radius has no cap (`open` track): 80 m + 5 m a level, level n costing 1.25 × (1 + n/10)^1.5 × 1.25^n chips; its first 184 levels (1,000 m) count towards medals. It's meant to sit 50–120 m past spire range.
- **Targeting:** the 🎯 Target button under the arena opens target priority: drag enemy types above Closest to shoot them first, in order.
- **Auto-restart:** a run that ends restarts after a short countdown, which you can change or turn off in Settings.
- **Background running:** a run keeps going while the game is open, even in a hidden tab, driven by a small worker ticker (`CFG.bgTick`, `bgBudget`, `bgMaxGap`).
- **Battle history:** the last 30 runs. Tap one for its details: the killing blow (enemy, attack, damage), damage taken per enemy type, enemies on the field at the end, Equipment, and the spire's stats when the run ended.
- **Offline earnings** (only for time the game is closed; paid when it's opened again): your best coins, shards and boss chips per game-hour (from runs of at least 2 game-minutes) is paid out while you're away at 60% efficiency (`CFG.offlineEff`), as if the game ran at your fastest unlocked speed (8×, up to 24× with Overdrive). There is no cap: every hour away counts. Shards are paid offline the same way, from your best shards per game-hour.

### Lab

Paid in shards. Research can't be refunded. The Lab tab groups research into Combat, Economy and Systems, with ×1 / ×10 / Max buying and a dot on sections with something affordable.

| Research | Effect |
|---|---|
| Overdrive | Unlocks 12×, 16×, 24× game speed |
| Equipment slots | 2 free, +1 per level up to 18 (16 levels). 500 shards, ×3.2 per level |
| Workshop discount | Workshop prices × 0.01^(level/200): about 2.3% off the remaining price per level, −99% at level 200. Cost ×1.3 per level × 200/(200 − level) |
| Damage research | Spire damage ×1.03 per level, compounding, no cap |
| Health research | Spire health ×1.03 per level, compounding, no cap |
| Bounty research | +4% coins per kill per level, no cap |
| Salvage research | +4% shards, chips and alloy per level, no cap |

Research has no cap: each level costs more (×1.35–1.4), and shard income grows ×2 per tier, so there's always a next level.

### Controls

- **?** (top right) explains the rules and every enemy type
- **Gear** (top right) opens Settings: options, save backup, end run, reset

- `Space` pause / resume
- `1`–`8` game speed (unlocked speeds only)
- **FPS** button shows frame rate, simulation cost and entity counts

## Tuning

All balance numbers are in `js/config.js`:

- `POOLS` sets spawn chances per rank; `ET` uses `weight` for push/knockback resistance.
- `CFG`: crowd spacing (`sepGap`, `sepPush`), wave length, enemy scaling, spawn counts, tier multipliers, rewards (including `shardPerKill`), offline rules
- `ST`: tower stats, Workshop per-level gains and coin costs
- `ET`: enemy types: rank, shape, colour, stats, abilities, and the name and description shown in Help (shapes are in `SHAPES`)
- `LAB`: Lab research, effects and costs
- `CARDS` / `CARD` (equipment), `MODS` / `MOD` / `MOD_SLOTS` / `RARITY`, `DROPS`: cards, modules, their prices, and chip/alloy drop rates

## Code layout

| File | What's in it |
|---|---|
| `index.html` | Markup and script order |
| `css/style.css` | All styles and theme colours |
| `js/config.js` | Balance and content tables (`CFG`, `ST`, `LAB`, `ET`) |
| `js/util.js` | `$`, number formatting, toast |
| `js/save.js` | localStorage save/load, offline earnings |
| `js/sim.js` | Run state, stats, fixed-step `update()` |
| `js/render.js` | Canvas drawing |
| `js/loadout.js` | Equipment and Modules: combined effects, the two tabs, buying and equipping |
| `js/ults.js` | Ultimate weapons: behaviour, effects, the Ultimates tab and manual fire buttons |
| `js/update.js` | "New version available" banner and refresh |
| `js/ui.js` | HUD, overlays, upgrade panel, Settings and Help windows, controls, auto-restart |
| `js/main.js` | Main loop and boot (loaded last) |
| `tests/` | Headless tests for saves, migrations and their refunds, Workshop builds, offline earnings and end-of-run payouts (`node --test`, Node 18+, no dependencies) |

These are classic `<script>` files, not ES modules, so the game keeps working from `file://` (browsers block module imports there). They share one global scope and load in the order listed in `index.html`. Code that runs at load time may only use things from files above it; anything inside a function can use any file.

## Tech notes

- Plain HTML, CSS and JS using Canvas 2D, with no build step.
- Spire shots and Ranged enemy shots are hitscan: they land the moment they're fired (a bounce shot jumps through its whole chain in the same step) and nothing is tracked in flight, so range, attack speed, multishot and bounces cost the same however far shots go. Each shot leaves a fading tracer that ends at its target, kept at least `shotPx` screen px wide and at most `streakPx` screen px (or `streakMax` m, if longer) long so it reads at any zoom without crossing the arena. At most `maxTracers` are drawn, replacing the oldest, and they fade in real time so they look the same at every game speed. Frost Field Platinum melts a Ranged shot with 2% chance per 10 m of field it crosses (`meltShot`). Boss spikes still fly their curve. When the view zooms far out, enemies are drawn bigger (never less than `enemyPx` screen px for a Fast, in proportion) and so is the spire (`towerPx`); hitboxes don't change.
- Fixed-timestep simulation (60 Hz) with render interpolation, so motion is smooth at any refresh rate and game speed adds simulation steps instead of skipping frames.
- Object pooling for enemies and projectiles, and batched drawing per enemy type.
- Only one tab saves at a time: each page load claims the save (`spire-tab` in localStorage), and an older tab stops saving and asks to be reloaded.
- Particles, damage numbers, tracers, hit flashes and the Healer pulse age in real time (in `frame()` or by `performance.now()` stamps), so they look the same at every game speed.
- Saves to `localStorage` (`spire-save-v1`). Settings → Copy backup code exports a save, and Import restores it. Saves are tied to the site the game runs on, so use a backup code when moving between hosts.

## Versioning

Spire uses [Semantic Versioning](https://semver.org). The current version is `APP_VERSION` in `js/config.js`. It's shown at the bottom of the Settings tab and links to the changelog.

- **Major:** old saves can't be loaded as-is (save format change without a migration), or the game is substantially reworked.
- **Minor:** new features or content, such as an ability, a Lab research or an enemy type.
- **Patch:** bug fixes, balance tweaks, and refactors players won't notice.

To release:

1. Bump `APP_VERSION` in `js/config.js`.
2. Add a `## X.Y.Z — date` section at the top of `CHANGELOG.md`, written for players.
3. Commit, push to `main`, then tag the commit `vX.Y.Z`.

Players with the hosted game open see a "Version X is available" banner within about 10 minutes of the push (sooner when they switch back to the tab). It compares the live `APP_VERSION` with the one they're running, so a change that doesn't bump `APP_VERSION` won't be announced.

The save format has its own number (`v` in the save, `spire-save-v1` key), which only changes when the save layout changes.

## Ideas / next up

- More equipment (each adding a new mechanic)
- More Lab research
