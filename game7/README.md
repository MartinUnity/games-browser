# Neon Viper

A neon grid snake game with **9 circuits**, hunter AI, power-ups, and a shop between levels.

## How to run

Open `game7/index.html` in a modern browser. No server needed — runs from `file://`.

## Controls

| Input | Action |
|---|---|
| **Arrows / WASD** | Steer the viper |
| **Swipe** | Steer (touch) |
| **P / Esc** | Pause |
| **M** | Mute/unmute |

## Gameplay

You are the **viper**, a neon snake on a 24×15 grid. Each circuit (level) has a timer — collect the required number of **orbs** before it runs out. Eating orbs grows you; hitting a wall, a spike, an enemy snake, or your own tail costs a life. You have 3 lives to start.

Orbs:

| Orb | Effect |
|---|---|
| **Food** (green) | +1 segment, points (×combo) |
| **Gold** (yellow) | Big points; on the boss level, damages the Warden |
| **Toxin** (purple) | +4 segments, tiny points — a risky gamble |

A **combo** (×1 to ×5) builds as long as you keep eating within a 3-second window.

### Circuits

1. **WARM-UP** — empty grid, 4 blocks
2. **PATROL LANE** — 1 patrol snake
3. **TRAFFIC** — 2 patrols + 1 weaver
4. **HUNTED** — first chaser
5. **SPIKE FIELDS** — spike clusters, weavers + miner
6. **THE HUNT** — 2 chasers
7. **GAUNTLET** — 5 enemies mixed
8. **CHAOS GRID** — 3 chasers + 2 miners, fastest grid yet
9. **THE WARDEN** — final boss

### Enemies

| Type | Behavior |
|---|---|
| **Patrol** (orange) | Wanders in a straight line, bounces off obstacles |
| **Weaver** (pink) | Zigzags — turns 90° every few steps |
| **Chaser** (red) | Pathfinds toward you (BFS) |
| **Miner** (yellow) | Tiny single-cell drifter, easy to clip |
| **THE WARDEN** (purple) | Boss, 8 HP, pathfinds to you; each hit makes it **rage** (moves twice per tick) |

**Boss fight:** gold **sting** orbs spawn every ~7 s. Eat one to deal 1 damage to the Warden. It takes 8 stings.

### Power-ups

Spawn randomly on the grid (they expire after 9 s):

| Power-up | Effect |
|---|---|
| **GHOST** 👻 | 8 s — phase through enemies, walls, and your own tail |
| **SLOW-MO** 🐌 | 6 s — the whole grid runs 40% slower |
| **SHRINK** ✂️ | Drop 5 tail segments instantly |
| **SHIELD** 🛡️ | +1 shield charge (absorbs one hit) |
| **DOUBLE** ×2 | 10 s — double points |

### Shop (The Den)

Earn **orbs** (currency) for clearing circuits and spend them between levels:

| Upgrade | Effect |
|---|---|
| **CRYO CORE** ❄️ | −8% snake speed (max 5) |
| **SHIELD SKIN** 🛡️ | Start each level with +1 shield charge (max 3) |
| **MAGNET** ◉ | Auto-collect orbs within 3+ cells (max 3) |
| **TIME DILATION** ⏳ | +15% level time (max 4) |
| **SCORE BOOST** ★ | +25% score (max 4) |
| **SECOND WIND** ♥ | +1 max life (max 3) |
| **PHASE START** 👻 | Start each level with 3 s of ghost (max 2) |

## Scoring

- Food +10 × combo × double; gold +50; toxin +2
- Clear bonus: `200 × (level + 1) + 2 × remaining seconds`
- Boss kill: +500
- Victory: +100 per remaining life
- Top-10 highscores with initials saved in `localStorage`

## Features

- 9 circuits with escalating speed and enemy pressure
- 4 enemy AI types + a boss with rage mechanic
- 5 power-up types
- 7 persistent shop upgrades
- Combo scoring (×1–×5)
- Touch (swipe) support
- Synthesized SFX (Web Audio API)
- CC0 background music
- Screen shake, particles, popups

## File table

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Theme, responsive scaling of the stage |
| `levels.js` | CFG constants, power-ups, shop upgrades, enemy types, 9 level definitions |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing (grid, orbs, snakes, particles) |
| `game.js` | Game state, update loop, enemy AI (BFS), collisions, shop, input, boot |
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |
| `../assets/audio/boss.mp3` | CC0 boss music (shared) |

## Credits

Background music from the
[OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org),
all released as **CC0** (public domain):

- Menu — "Dark Shrine Loop" by **qubodup**
- Gameplay — "Chip Bit Danger" by **Sudocolon**
- Boss — "Kuno Boss" by **Mopz**

Attribution is optional but appreciated.
