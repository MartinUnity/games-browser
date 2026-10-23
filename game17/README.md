# Neon Chomp (game17)

Neon maze chomper — eat every pellet in the grid, dodge four ghost programs, grab a power pellet and turn the tables. Wrap through the tunnel, time the fruit, and clear all nine circuits.

## Run

Open `game17/index.html` directly from the filesystem (`file://`) or serve the repo over HTTP. No build step, no dependencies — vanilla JS only.

## Controls

| Input | Action |
|---|---|
| WASD / arrows | move (turns are buffered — press early, the chomper turns at the next junction) |
| P / Esc | pause |
| M | toggle mute |
| click / touch | start, retry, menu buttons (also unlocks audio autoplay) |

## Gameplay

- You are the gold chomper. Eat all ~350 pellets in a circuit to clear the level.
- Four ghost programs hunt you, each with its own personality:
  - **SHIFT** (pink) — chases you directly
  - **VEKTOR** (cyan) — ambushes four tiles ahead of your heading
  - **BYTE** (purple) — wanders the maze, chasing at random intervals
  - **ONYX** (orange) — bounces between you and its corner
- Ghosts alternate between **scatter** (corners) and **chase** (you) phases.
- **Power pellets** (the pulsing ones) make ghosts vulnerable for a few seconds — eat them for 200 → 400 → 800 → 1600 points per chain.
- Eaten ghosts turn to eyes and crawl back to the pen; they respawn quickly.
- A **fruit** spawns twice per level below the pen — worth 400 + 100 × level.
- Row 10 is a **wrap tunnel** — exit one side, appear on the other.
- Ghosts leave the pen staggered; later levels are faster and give shorter fright windows.
- Nine levels across two mazes; clear them all for the win screen. An extra life at 10,000 points.

## Scoring

| Event | Points |
|---|---|
| pellet | 10 |
| power pellet | 50 |
| ghost eaten | 200 / 400 / 800 / 1600 (chain) |
| fruit | 400 + 100 × level |
| level cleared | +1000, plus +10 per second under par |
| all nine levels | +5000 |

Highscores: top 10, 3-letter initials, `localStorage` key `neon-chomp-highscores-v1`.

## Features

- 960×600 logical canvas, CSS-scaled stage
- BFS-driven ghost AI with four personalities, pen release timers and scatter/chase mode cycles
- 2 hand-authored 32×20 mazes, wrap tunnel, ghost pen with one-way door
- power-pellet fright chains, fruit bonuses, par-time level bonuses, extra life at 10k
- DOM HUD with score, best, level and lives
- pause, game-over, and win overlays with highscore entry
- shared CC0 MP3 soundtrack (menu + gameplay)

## Files

| File | Purpose |
|---|---|
| `index.html` | page shell, HUD, menu/intro/pause/game-over/win overlays, script tags |
| `style.css` | neon theme, responsive stage scaling |
| `levels.js` | tuning constants, maze wall-rectangle definitions, level table, ghost personalities |
| `audio.js` | MP3 music wrapper, synthesized SFX, highscore storage |
| `render.js` | all canvas drawing (maze, pellets, chomper, ghosts, fruit, effects) |
| `game.js` | state, update loop, movement, BFS ghost AI, collisions, input, UI wiring |

## Credits

| Asset | Source |
|---|---|
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |

All SFX are synthesized live with Web Audio. Music is CC0 from the OpenGameArt / Liberated Pixel Cup archive.
