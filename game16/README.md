# Neon Pinball

A neon arcade pinball game. Five tables of increasing complexity with bumpers, targets, slingshots, bonus orbs, and a score multiplier. Flip, bounce, and rack up points before the ball drains.

## How to run

Open `index.html` in a browser. No server needed — runs from `file://`.

## Controls

| Key | Action |
|---|---|
| ← / A | Left flipper |
| → / D | Right flipper |
| Space (hold) | Charge plunger |
| Space (release) | Launch ball |
| P / Esc | Pause |
| M | Mute |

## Gameplay

- **5 tables** with increasing entity density. Clear a table by collecting all bonus orbs. Targets give bonus score.
- **Bumpers** bounce the ball with an energy boost and score points.
- **Targets** score bonus points and must all be hit to clear the table.
- **Slingshots** deflect the ball and give small points.
- **Bonus orbs** (green) increase the score multiplier when all are collected.
- **3 balls** per game. Lose them all → game over.
- **Score multiplier** (up to ×5) multiplies all points.

## Features

- Neon pinball table rendering with glow effects
- Physics: gravity, substep collision, flipper angular velocity
- 5 hand-crafted tables
- Score multiplier system
- Combo tracking
- Screen shake on impacts
- Procedural SFX (Web Audio)
- Procedural background music (Web Audio)
- Top-10 highscores (localStorage)
- Touch-friendly (though keyboard is the primary input)
=======
# Neon Racer (game16)

Endless neon runner — dodge obstacles, collect power-ups, and race to beat your high score.

## Run

Open `game16/index.html` directly from the filesystem (`file://`) or serve the repo over HTTP. No build step, no dependencies — vanilla JS only.

## Controls

| Input | Action |
|---|---|
| WASD / arrows | move along the track |
| Space | slide (dodge obstacles) |
| P / Esc | pause |
| M | toggle mute |
| click / touch | start, retry, menu buttons (also unlocks audio autoplay) |

## Gameplay

- You advance automatically along a neon track.
- Obstacles spawn along the track; dodging them scores points.
- Return to the track after dodging to continue scoring.
- Collect power-ups: **SPEED** (temporary speed boost), **SLIDE** (dodge ability), **BOOST** (immediate speed increase).
- Reach the level's lap target to advance.
- Game ends when you lose all lives.

## Scoring

| Event | Points |
|---|---|
| obstacle dodged | 100 per obstacle |
| power-up collected | 500 per power-up |
| level cleared | +1000, plus +10 per second under par |

Highscores: top 10, 3-letter initials, `localStorage` key `neon-racer-highscores-v1`.

## Features

- 960×600 logical canvas, CSS-scaled stage
- endless runner mechanics with obstacle avoidance
- power-up system: speed, slide, boost
- DOM HUD with score, lap counter, and lives display
- pause, game-over, and win overlays with highscore entry
- shared CC0 MP3 soundtrack (dungeon.mp3)
>>>>>>> aa0abe87e0084b3154084455817d0898a08e63de

## Files

| File | Purpose |
|---|---|
<<<<<<< HEAD
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Neon pinball theme, responsive scaling |
| `tables.js` | Table definitions (walls, bumpers, targets, slings, bonus orbs) |
| `audio.js` | Procedural Web Audio SFX + music + highscore storage |
| `render.js` | All canvas drawing (table, ball, flippers, particles) |
| `game.js` | State, physics, collisions, scoring, input, UI wiring |

## Credits

- All audio is synthesized at runtime via the Web Audio API — no external assets.
- No MP3 tracks used (fully procedural music).
=======
| `index.html` | page shell, HUD, menu/pause/game-over/win overlays, script tags |
| `style.css` | neon theme, responsive stage scaling |
| `levels.js` | tuning constants + level definitions (obstacles, power-ups) |
| `audio.js` | MP3 music wrapper, synthesized SFX, highscore storage |
| `render.js` | all canvas drawing (track, player, obstacles, effects) |
| `game.js` | state, update loop, collision logic, input, UI wiring |

## Credits

| Asset | Source |
|---|---|
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |

All SFX are synthesized live with Web Audio. Music is CC0 from the OpenGameArt / Liberated Pixel Cup archive.
