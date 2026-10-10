# Neon Frontier (game15)

Neon territory-claiming grid game — a Qix/Waqo-style loop-closer. Move through
unclaimed ground, leave a trail, come back to claimed ground, and everything you
fenced becomes yours. The void-walkers roam the grid and will cut your trail.

## Run

Open `game15/index.html` directly from the filesystem (`file://`) or serve the
repo over HTTP. No build step, no dependencies — vanilla JS only.

## Controls

| Input | Action |
|---|---|
| WASD / arrows | move along the grid (one cell at a time) |
| P / Esc | pause |
| M | toggle mute |
| click | start / retry / menu buttons (also unlocks audio autoplay) |

## Gameplay

- You start on the claimed border frame. Moving into open ground marks a trail.
- Returning to any claimed cell closes a loop: every pocket you fenced is
  claimed at once — bigger loops score more.
- Enemies walk the grid; touching one costs a life. They also cut your trail,
  so a loop can silently fail if a drifter crosses it.
- Reach the level's CLAIM target to advance. 10 levels, 3 lives.
- Power-ups spawn on the grid: **FREEZE** (enemies stop, the boss takes
  damage), **BOMB** (claims a 5×5 patch and hits the boss), **SPARK** (claims
  score ×2 for 8 s).
- Level 10 boss **CORE REAPER**: 24 HP, damages only via bombs and freeze
  burn, and spawns drifter minions every few seconds.

## Scoring

| Event | Points |
|---|---|
| closed loop | `n × (10 + min(n, 40))` for n cells (×2 with SPARK) |
| bomb claim | `n × 40` |
| power-up / boss kill | +5000 for the reaper |
| level clear | +1000, plus +10 per second under par |

Highscores: top 10, 3-letter initials, `localStorage` key `neon-frontier-highscores-v1`.

## Levels

1. FIRST LIGHT — 85% · 2 drifters
2. TWIN CURRENTS — 85% · 3 drifters + weaver
3. CROSSFIRE — 85% · void walls
4. HUNTER'S RUN — 88% · a hunter chases you
5. THE MAZE — 88% · interior void blocks
6. LATTICE — 88% · weavers + shelves
7. STORM GRID — 90% · fast drifters
8. TWIN REAPERS — 90% · two hunters, side walls
9. NARROWLAND — 90% · hunters in corridors
10. CORE REAPER — 85% · the boss

## Features

- 960×600 logical canvas, CSS-scaled stage, `requestAnimationFrame` with clamped `dt`
- flood-fill loop closing (Qix rule) with pending-trail cells
- enemy AI: drifter (random walk), weaver (turning walk), hunter (BFS chase), reaper (boss + minion spawner)
- Web Audio SFX (all synthesized) + shared CC0 MP3 soundtrack
- DOM HUD + menu/pause/game-over/win overlays, score popups, particles, screen shake
- pause, mute, intro countdowns, highscore entry on both end screens

## Files

| File | Purpose |
|---|---|
| `index.html` | page shell, HUD, menu/pause/over/win overlays, script tags |
| `style.css` | neon theme, responsive stage scaling |
| `levels.js` | `CFG` tuning constants + 10 `LEVELS` definitions (enemies, void walls, targets) |
| `audio.js` | MP3 music wrapper, synthesized SFX, highscore storage |
| `render.js` | all canvas drawing (grid, trail, enemies, player, effects) |
| `game.js` | state, update loop, trail/claim logic, enemy AI, input, UI wiring |

## Credits

| Asset | Source |
|---|---|
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |
| `../assets/audio/boss.mp3` | CC0 boss music (shared) |

All SFX are synthesized live with Web Audio. Music is CC0 from the
OpenGameArt / Liberated Pixel Cup archive.
