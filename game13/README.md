# Neon Tether

A neon **gravity-swing tether platformer**: fire a grappling hook at ceiling pegs, swing on real pendulum arcs, and release to fly across a lava floor of spikes to reach the flag.

## How to run

Open `game13/index.html` in a modern browser. No server needed — runs from `file://`.

## Controls

| Input | Action |
|---|---|
| **Hold Space / ↓ / Left-click** | Fire the tether to the best peg above and swing |
| **Release** | Let go and fly off tangentially |
| **P / Esc** | Pause |
| **M** | Mute/unmute |

The hook auto-targets the peg that best carries you forward. Timing your release is everything — let go at the bottom of a swing to launch forward, or at the top to hang and re-aim.

## Gameplay

Swing from peg to peg without touching the lava floor or the spikes. Each level ends at the glowing green flag. Collect diamonds for bonus points and travel distance.

Scoring:

| Source | Points |
|---|---|
| Diamond collected | 100 |
| Distance travelled (per world px) | 2 |
| Level clear bonus | 500 |

Five levels, from a gentle warmup to the "Tether Master" gauntlet with moving spikes. Clear all five to win.

## Levels

1. **WARMUP** — evenly spaced pegs, no hazards
2. **THE RIDGE** — pegs at varying depths
3. **SPIKE ALLEY** — spike traps on the floor between pegs
4. **THE GAP** — wide gaps demanding long, timed swings
5. **TETHER MASTER** — irregular pegs and moving spikes

## Features

- Real pendulum physics: tethered ship swings as a constraint, releasing preserves tangential velocity
- Auto-targeting hook that picks the peg carrying you forward
- Parallax starfield, glow, screen shake and particle bursts
- Distance + gem + clear-bonus scoring, top-10 highscores with initials in `localStorage`
- Synthesized SFX (Web Audio API), CC0 background music
- Responsive scaling to any screen

## File table

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Theme, responsive scaling of the stage |
| `levels.js` | CFG constants and 5 level definitions |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing (background, pegs, tether, ship, gems) |
| `game.js` | State machine, pendulum physics, collisions, input, boot |
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |

## Credits

Background music from the
[OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org),
all released as **CC0** (public domain):

- Menu — "Dark Shrine Loop" by **qubodup**
- Gameplay — "Chip Bit Danger" by **Sudocolon**

Attribution is optional but appreciated.
