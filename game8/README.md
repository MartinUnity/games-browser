# Frostfall

A neon ice-shooter with **9 caverns**, gravity-driven crystal balls, power-ups,
and a shop between levels.

## How to run

Open `game8/index.html` in a modern browser. No server needed — runs from `file://`.

## Controls

| Input | Action |
|---|---|
| **Mouse move** | Aim the cannon (dotted trajectory preview) |
| **Click / Tap / Space** | Fire a crystal ball |
| **← / → or A / D** | Nudge the aim (keyboard) |
| **P / Esc** | Pause |
| **M** | Mute / unmute |

## Gameplay

You stand over the frozen pit with a **cannon**. Fire gravity-bent crystal balls
up at a field of floating crystals and shatter every last one before you run out
of balls. Balls bounce off the walls and the crystals (losing a little energy
each bounce) — but once one falls out the bottom of the pit it's gone, unless you
have a **net** charge to catch it.

### Crystals

| Crystal | HP | Behavior |
|---|---|---|
| **Ice** (pale blue) | 1 | Static, easy to break |
| **Frost** (blue) | 2 | Drifts side to side |
| **Shard** (white) | 1 | Tiny, drifts in a small figure |
| **Ember** (orange) | 2 | **Explodes** on death, breaking neighbors |
| **Split** (green) | 2 | **Splits** into two shards when broken |
| **Guard** (pink) | 4 | Big, slow vertical patrol, high score |
| **Core** (violet) | 10 | The boss |

A **combo** (×1 to ×5) builds as long as you keep breaking within a 3-second window.

### Caverns

1. **FIRST FROST** — a loose arc of 8 ice crystals
2. **FROST LINE** — drifting frost + static ice
3. **SHARD DRIFT** — a swarm of tiny shards
4. **EMBER CACHE** — first embers (watch your aim)
5. **SPLIT FORMATION** — splitters that keep dividing
6. **GUARDIAN ICE** — 4-HP guards to chip down
7. **DEEP COLD** — a dense mixed field
8. **GLACIER** — guards, embers, splitters, all of it
9. **THE GLACIAL CORE** — the boss

### Boss

**The Glacial Core** has 10 HP and periodically sprouts extra ice crystals. Below
50% HP it **enrages** and sprouts them faster. Shatter the Core — and clear the
ice it spawns — to win the game.

### Power-ups

Broken crystals have a ~12% chance to drop a power-up. It falls to the pit and
fades after 9s — collect it by touching it with a live ball:

| Power-up | Effect |
|---|---|
| **TRISHOT** ×3 | Your next 2 shots fire 3 balls |
| **FREEZE** ❄ | All crystals stop for 8s |
| **WIDE** ◌ | Balls grow +40% for 12s |
| **PIERCE** ↔ | Balls pass through crystals for 8s |
| **NET** ▣ | +1 catch charge (catches a falling ball) |

### Shop (The Cache)

Earn **fragments** for clearing each cavern and spend them between levels.
Upgrades persist for the whole run:

| Upgrade | Effect |
|---|---|
| **OVERCHARGE** ▲ | +1 ball damage (max 3) |
| **BULK** ● | +12% ball size (max 3) |
| **EXTRA AMMO** ⊕ | +1 ball per level (max 3) |
| **SCORE BOOST** ★ | +25% score (max 4) |
| **CHAIN** ⚡ | 30% chance a break zaps a neighbor (max 2) |
| **NET START** ▣ | Start each level with 1 net (max 2) |
| **SECOND WIND** ♥ | +1 max life (max 3) |

## Scoring

- Crystal points × combo (×1–×5) × (1 + 0.25 × score boost)
- Clear bonus: `150 × level + 40 × balls left`
- Fragments per clear: `6 + 2 × (level + 1)`
- Victory: +100 per remaining life
- Top-10 highscores with initials saved in `localStorage`

## Features

- 9 caverns with escalating layouts
- 7 crystal types with distinct behavior (drift, split, explode, patrol)
- Gravity-ball physics: wall/crystal restitution + elastic ball-ball bounces
- 5 power-ups
- 7 persistent shop upgrades
- Combo scoring (×1–×5)
- Boss with periodic spawns and an enrage phase
- Mouse + touch + keyboard input, live trajectory preview
- Synthesized SFX (Web Audio API) + CC0 background music
- Screen shake, particles, floating score popups

## File table

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Theme, responsive scaling of the stage |
| `levels.js` | CFG constants, crystal types, power-ups, shop upgrades, 9 level definitions |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing (snow, walls, launcher, crystals, balls, particles) |
| `game.js` | Game state, update loop, ball physics, collisions, shop, input, boot |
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
