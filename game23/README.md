# Dragon's Bane

An open-world RPG in the spirit of the early console classics (the original
Dragon Quest is the touchstone): a tile world you walk across freely, random
encounters, turn-based combat, EXP and levels, towns with an inn and a
merchant, and one Dragon Lord waiting at the far corner of the map.

Everything is procedural — tiles, hero, monsters and SFX are drawn and
synthesized in code, so there are no binary art assets to ship. See
[`ASSETS.md`](ASSETS.md) if you want to drop in a real CC0 tileset later.

## Run

Open `index.html` in a browser — no server, no build step, works from `file://`.

```sh
cd game23
python3 -m http.server 8080   # -> http://localhost:8080
```

## Controls

| Key | Action |
|---|---|
| `Arrows` / `WASD` | Walk (roads are faster, forests slower) |
| `H` | Drink a tonic (out of combat) |
| `Enter` / `Space` | Face the Dragon Lord (while standing at his gate) |
| `Space` / `A` / `Enter` | Attack (in combat) |
| `T` | Drink a tonic (in combat — costs you the turn) |
| `F` | Flee (in combat — not from the Dragon Lord) |
| `Enter` / `Esc` | Leave town |
| `Q` | Save / load menu |
| `P` / `Esc` | Pause / resume |
| `M` | Mute / unmute |

Every key also has a button (`SAVE`, `MUTE`, `ATTACK`, `TONIC`, `FLEE`, inn,
shop and the keep's `FACE THE DRAGON LORD` buttons), and the house icon returns
to the game menu. On the menu screen `Enter` starts a new game, and `CONTINUE` is
disabled while no save exists. A keyboard-only player can `Tab` to any button and
press `Enter` to work it.

## Gameplay

### The world

- 40 x 30 tiles at 48 px (1920 x 1440 px), scrolling camera clamped to the map,
  generated from a random seed with a deterministic PRNG — a save stores its
  seed and rebuilds the same land.
- Terrain: grass, forest, water, mountain, road, bridge, town, cave, castle.
  Water and mountains block you; roads speed you up, forests slow you down.
- Lakes get a bridge through them and the towns are joined by roads; after the
  map is built, `carveConnections()` runs a flood fill from Start Town and cuts a
  bridge or a pass to anything it cannot reach. Every one of the 2000 seeds
  checked by `tools/play.js --reach` has all five towns, both caves and the keep
  walkable from the start.
- A minimap in the top-right shows the whole world, the towns, the keep and you.

| Terrain | Move cost | Encounter rate |
|---|---|---|
| Grass | 1.0 | 1.0x |
| Road | 0.75 (fast) | 0.5x |
| Bridge | 1.0 | 0.6x |
| Forest | 1.4 (slow) | 1.6x |
| Cave | 1.0 | 2.2x |
| Town / Castle | 1.0 | none |
| Water / Mountain | impassable | none |

Battles roll per tile entered (4.5% base on grass, scaled by the terrain's
danger weight), and you get three safe steps of grace after each fight so you
can walk away. Monsters are tiered 1-5 and only monsters at most one tier above
your level can appear, so a level-1 wanderer meets Slimes but never a Mimic.

### Places

| Place | Tiles | Notes |
|---|---|---|
| Start Town | (20, 15) | Where the hero begins |
| River Town | (9, 9) | North-west, up the road |
| Mountain Hamlet | (30, 5) | One-house hamlet in the north |
| Forest Keep | (6, 22) | South-west, through the trees |
| Southport | (33, 22) | South-east port town |
| Cave mouths | (5, 6), (25, 25) | Highest encounter rates, toughest tables |
| **Dragon Keep** | (36, 28) | The Dragon Lord — the gate asks first, he does not |

Towns are safe and open a panel with your stats and five actions. Nothing in
town is free — that is what gold is for:

| Action | Cost | Effect |
|---|---|---|
| INN · REST n g | `8 + 6 × level` | full HP |
| TONIC n g | `10 + 4 × level` | one tonic; heals 45% of max HP, usable in battle |
| WEAPON: … | 90 / 260 / 620 | Short Sword +4, Long Sword +8, Flame Blade +13 ATK |
| ARMOR: … | 80 / 240 / 600 | Leather Coat +3, Chain Mail +6, Mirror Mail +10 DEF |
| LEAVE TOWN | — | back to the road |

Each shop only offers the *next* tier up, and buttons grey out when you cannot
pay. Caves announce themselves once; the keep warns you the first time you come
into sight of it. Stepping onto the keep tile does **not** start the boss fight:
a panel reads back your level, steel and tonics and tells you what you still
lack. `Enter` (or the button) starts the fight; any movement key walks you back
off. That matters because the Dragon Lord cannot be fled from — without the gate
one wrong step at level 2 is a certain death.

### Combat

Turn-based, one hero against one monster, drawn on the canvas with a DOM
command panel along the bottom. Damage numbers, MISS and LEVEL UP float over
the fighters.

- Hero damage: `max(1, ATK + weapon bonus - floor(monster DEF / 2) + 0..2)`
- Monster damage: `max(1, monster ATK - floor((DEF + armour bonus) / 2) + 0..2)`
- 8% chance to dodge each incoming blow
- Tonic: heals 45% of max HP and costs you a turn
- Flee: 70% success; failing costs you the turn. The Dragon Lord refuses it.
- Victory grants EXP and gold; death is game over (score board, then a new hero)

### Monsters

Base stats, before the `+12%` scaling per hero level above 1. Encounter tables
differ per terrain (grass / forest / cave / road / bridge).

| Monster | Tier | HP | ATK | DEF | EXP | Gold | Where |
|---|---|---|---|---|---|---|---|
| Slime | 1 | 12 | 5 | 1 | 8 | 5 | grass, road |
| Spider | 1 | 14 | 6 | 1 | 11 | 6 | grass, forest |
| Ghoul | 1 | 17 | 7 | 2 | 14 | 8 | grass, cave |
| Goblin | 2 | 16 | 7 | 2 | 13 | 9 | grass, road, forest |
| Imp | 2 | 13 | 9 | 1 | 16 | 11 | forest, bridge |
| Wolf | 2 | 18 | 8 | 2 | 15 | 10 | grass, forest, road, bridge |
| Skeleton | 3 | 20 | 9 | 4 | 19 | 13 | road, cave, bridge |
| Zombie | 3 | 24 | 10 | 5 | 21 | 12 | cave |
| Mimic | 4 | 30 | 11 | 5 | 34 | 26 | cave, bridge |
| Orc | 4 | 27 | 11 | 4 | 26 | 17 | forest, cave |
| Dragon | 5 | 45 | 11 | 6 | 200 | 130 | caves only — ~6% of cave fights, and never before level 4 |

The **Dragon Lord** is a separate formula, not a multiplied Dragon:
`100 + 14 × level` HP, `11 + level` ATK, `5 + 0.5 × level` DEF, with
`380 + 30 × level` EXP and `260 + 25 × level` gold. He scales with you, so the
fight is decided by your levels and your gear rather than by luck.

### Growing stronger

Level up when the EXP bar fills (40 first, then x1.45 each time):
`+6 max HP` (with a full heal), `+2 ATK`, `+1 DEF`. The HUD shows your armour
and weapon (`MAIL / L.SWORD`), and the hero sprite actually changes: the tunic
turns to leather, chain and mirror mail, pauldrons appear, and the blade grows
and glows with its tier.

Score is `level × 100 + gold + kills × 8`, plus `1000` for slaying the Dragon
Lord. The top ten scores are kept with three-letter initials.

### Balance (Monte-Carlo over the real formulas)

Winning at the keep is a function of preparation. `tools/combat-sim.js` loads the
real monster tables, tier gate, gear and boss formula straight out of `world.js`,
and runs a seeded Monte-Carlo (`N=8000 node tools/combat-sim.js`, seed printed on
the first line), so the numbers below cannot drift from the game:

| Hero at the keep (full HP) | Win rate |
|---|---|
| Level 8, no gear | 0% |
| Level 8, Short Sword + Leather Coat | 2% |
| Level 9, Short Sword + Leather Coat + 1 tonic | 31% |
| Level 9, Long Sword + Chain Mail + 2 tonics | 100% |
| Level 10, Long Sword + Chain Mail, no tonics | 44% |
| Level 10, Flame Blade + Mirror Mail | 100% |
| Level 12, Flame Blade + Mirror Mail | 100% |

Field fights are almost never lethal — the road charges you in HP, not in lives.
Mean HP lost per winning fight without gear, L1 to L12: Slime 0-14% (nothing from L8 up), Goblin 9-20%, Wolf 12-31%, Skeleton 14-52%, Zombie 32-67%, Orc 37-75%, Mimic 38-81%, and a cave Dragon 75-90%. That attrition is what the inn and the tonic seller are for; over a whole grind the sim drinks one tonic every 6 grass fights, every 2.4 forest fights, and about one per fight in the caves.

Where the EXP and gold come from:

| Grinding here | EXP / kill | Gold / kill | Fights to L8 | to L10 |
|---|---|---|---|---|
| Grass | 14 | 9 | 65 | 124 |
| Road | 18 | 12 | — | — |
| Forest | 25 | 16 | 48 | 95 |
| Cave | 57 | 38 | 27 | 50 — but a Dragon waits in ~6% of those fights |

The full gear ladder costs 1890 gold, mid gear (Long Sword + Chain Mail) 500, so
a level-9 hero who has been paying for inns and tonics has to choose between the
good steel and being well stocked. That choice is the mid game.

`tools/play.js` is a different kind of probe: a bot that drives the real game
headlessly (walk, fight, shop, boss). Its last 100-seed sweep (`node
tools/play.js`) won 36 runs, died in 24 and hit its step cap in 40, at mean level
8.4, 78 kills and score 2032. Read that as the bot's policy limits — it only
pushes on a fully-stocked level-9 hero — not as a statement about player balance.

### Saving

`Q` (or the SAVE button) opens the journey menu: one slot, overwritten on save,
holding the world seed, position, stats, gold, EXP, gear and gear tiers, tonics,
step and kill counts, whether the keep was cleared, and a timestamp. The menu
screen's `CONTINUE` resumes it. Saves and high scores live in `localStorage`
(`dragons-bane-save-v2`, `dragons-bane-highscores-v2`), format version 3 — the
player object also carries empty `spells` / `mp` fields and free equipment
slots so future systems can be added without breaking old saves.

## Features

- 40x30 seeded, procedurally generated open world with roads, bridges and a
  post-generation pass that proves every town, cave and the keep are reachable
- Free walking with per-axis collision, terrain speed costs and a follow camera;
  the 960x600 stage and its DOM HUD scale as one layer, so the layout holds at
  any window size down to phone width
- Random encounters weighted per terrain and gated by monster tier, with
  post-fight grace steps
- Turn-based combat with damage variance, dodge, flee, tonics, hurt flashes,
  screen shake, floating damage numbers and a scrolling battle log
- 11 monster types with hand-drawn canvas sprites (slime, goblin, skeleton,
  brute, beast, spider, chest/mimic, ghost, imp, dragon)
- Five towns with an inn, a tonic seller and a tiered weapon/armour merchant;
  gear shows up on the hero sprite and in the HUD
- Two cave dungeons with their own tables, plus the Dragon Keep and its gate
  challenge (the boss fight is a choice, and the Dragon Lord refuses FLEE)
- EXP curve, levels, gold, HUD with HP and EXP bars, cached minimap
- Persistent single save + top-10 high scores in localStorage
- Win condition, game-over screen, pause menu, mute
- Shared CC0 music, live-synthesized Web Audio SFX, all procedural art

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD, combat/town/keep/save/pause/menu overlays, all inside one `#ui` scaling layer |
| `style.css` | RPG theme, stage scaling, HUD + overlay styling |
| `world.js` | `CFG`, tiles, `GEAR`, monster definitions and tiers, encounter tables, towns/keep/caves, `generateWorld(seed)` |
| `audio.js` | MP3 music wrapper, Web Audio SFX, `SaveSystem` (save + high scores) |
| `render.js` | World cache and tile painting, hero (gear-aware), combat arena, monsters, minimap, effects |
| `game.js` | State machine, movement, encounters, combat, shops, saving, input, loop |
| `ASSETS.md` | CC0 asset packs and how to wire them in |
| `tools/harness.js` | shared headless boot: stub DOM, canvas, audio and localStorage, then loads the real scripts |
| `tools/smoke.js` | headless smoke test — plays a whole run (menu, fight, shop, save, boss, death) through the harness |
| `tools/combat-sim.js` | Monte-Carlo balance probe, reads the real `world.js` data; seeded, so the numbers in the Balance section reproduce exactly (`N=8000` prints them) |
| `tools/play.js` | seeded playthrough bot — `--reach` proves connectivity over thousands of seeds, and full runs walk, fight, shop and beat the Dragon Lord headlessly |
| `../assets/audio/` | Shared CC0 music tracks |

Script load order: `world.js`, `audio.js`, `render.js`, `game.js`.

## Credits

Music is CC0 from the
[OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org), shared
with the other games in this repo:
`../assets/audio/menu.mp3` (menu), `../assets/audio/dungeon.mp3` (overworld),
`../assets/audio/boss.mp3` (battle). All sound effects are synthesized live
with Web Audio; all art is drawn procedurally in canvas.

## Future expansion ideas

The scaffolding (equipment slots, `spells` / `mp` fields, per-terrain tables,
monster tiers, save versioning) is deliberately in place for:

- **Magic** — MP, a spell list, and a `CAST` command; the fields already save
- **More slots** — helmets and shields; `defBonus` already sums every equipped
  slot, so a new column in `GEAR` is enough
- **Chests and dungeons** — the Mimic and the cave Dragon show the tables can
  carry real danger; the two cave tiles are ready to become multi-floor interiors
- **NPCs & quests** — talkable villagers, fetch/kill quests, a quest log
- **Day/night and weather** — terrain- and time-modified encounter tables
- **More bosses** — cave mini-bosses, and a score for each one slain
