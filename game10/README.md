# Neon Drift

A neon **Asteroids**-style shooter with thrust physics, splitting asteroids, power-ups, and a two-boss finale.

## How to run

Open `game10/index.html` in a modern browser. No server needed — runs from `file://`.

## Controls

| Input | Action |
|---|---|
| **Arrows / WASD** | Steer, thrust, and brake |
| **Space** | Fire (hold for rapid fire) |
| **B** | Screen-clear bomb |
| **P / Esc** | Pause |
| **M** | Mute/unmute |

## Gameplay

You pilot a lone ship in a floating asteroid belt. Ten waves of neon rocks drift in from the edges; **split the big ones, dodge the fragments, and don't touch anything**. Screen wraps on all edges.

Destroying an asteroid awards points and splits it into two smaller rocks:

| Rock | HP | Points | Splits into |
|---|---|---|---|
| **Large** (orange) | 3 | 20 | 2 Medium |
| **Medium** (orange) | 2 | 50 | 2 Small |
| **Small** (orange) | 1 | 100 | — (gone) |
| **Titan / Leviathan** (purple) | 16 / 26 | 2000 | 6 Small fragments |

Clearing a wave grants a bonus: `500 + 200 × (wave + 1) + 50 × lives`. You start with **3 lives**; each rock collision costs one. Beating the final titans wins the game.

### Waves

1. **FIRST BOUNTY** — 3 large rocks
2. **STEADY HAND** — 2 large, 2 medium
3. **SCATTER** — large + small fragments
4. **THE SWARM** — many small rocks
5. **HEAVY HITTERS** — heavy mixed formation
6. **TITAN** — first boss
7. **MEASURED ROCKS** — mixed, swarming
8. **GAUNTLET** — dense formation
9. **STORM** — fast small rocks
10. **LEVITHAN** — final boss

## Power-ups

Spawn occasionally on open space (they drift and expire after ~11 s):

| Power-up | Effect |
|---|---|
| **RAPID** ⚡ | Fire twice as fast (9 s) |
| **SPREAD** ✳ | Fire a 3-shot spread (9 s) |
| **SHIELD** 🛡️ | +1 shield charge (absorbs one hit, max 3) |
| **BOMB** 💣 | +1 screen-clear bomb (max 3) |

**Bomb** (`B`): destroys every rock on screen (awarding points and splitting fragments), hammers the current boss for 6 damage, and flashes the screen.

## Bosses

Each boss is a giant purple rock with a large HP pool shown in the boss bar. Keep firing — each hit chips its HP. When it falls it shatters into six fast fragments you still have to clear.

## Scoring

- Per rock: large 20, medium 50, small 100
- Boss kill: +2000
- Wave clear bonus (see above)
- Victory: +150 per remaining life
- Top-10 highscores with initials saved in `localStorage`

## Features

- 10 waves with escalating rock density
- Thrust-with-momentum flight + screen wrapping
- Multi-stage rock splitting (large → medium → small)
- 4 power-up types (timed + instant-use)
- 2 boss rocks with HP bars
- Screen shake, particles, thrust trail, glow
- Synthesized SFX (Web Audio API)
- CC0 background music
- Responsive scaling to any screen

## File table

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Theme, responsive scaling of the stage |
| `waves.js` | CFG constants, rock & power-up types, 10 wave definitions |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing (starfield, rocks, ship, bullets, particles) |
| `game.js` | Game state, update loop, collisions, power-ups, input, boot |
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
