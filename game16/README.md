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

## Files

| File | Purpose |
|---|---|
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