# Neon Breaker

A neon-styled arcade brick-breaker for the browser. 11 handcrafted levels,
power-ups, combo scoring, a persistent highscore board and fully procedural
sound — no external assets, no build step, no dependencies.

## Run

Just open `index.html` in any modern browser.

That's it. No server, no install, works offline. If you prefer a local
server (e.g. to share the folder):

```sh
cd game1
python3 -m http.server 8080
# -> http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| Mouse / touch / `←` `→` (or `A` `D`) | Move paddle |
| Click / tap / `Space` | Launch ball |
| `P` or `Esc` | Pause / resume |
| `M` | Mute / unmute |
| House button (top-right) | Back to the game menu |

## Gameplay

- Clear all breakable bricks to advance. **Steel bricks** (grey, riveted)
  cannot be destroyed and don't count towards the level.
- **Gold bricks** score 300 points and always drop a power-up.
- Consecutive brick hits without touching the paddle build a **combo**
  (up to x5 score multiplier).
- You have 3 lives (max 5). Ball speed increases with each level.

### Power-ups

| Letter | Effect |
|---|---|
| **W** | Wide paddle for 12 s |
| **M** | Splits balls (up to 6) |
| **S** | Slow motion for 6 s |
| **L** | Paddle lasers for the rest of the level |
| **F** | Fireball that pierces bricks for 6 s |
| **D** | Shield that saves the ball once |
| **+** | Extra life |

## Features

- 11 levels with escalating difficulty and distinct layouts
- 7 brick types (1–3 hp, steel, gold)
- 7 power-up types
- Combo multiplier with pitch-rising brick sound
- Particle effects, ball trails, screen shake
- Top-10 highscore board with initials (stored in `localStorage`)
- All sound effects + background music synthesized live with the
  Web Audio API — zero audio files
- Responsive layout with mouse, keyboard and touch support
- Auto-pause when the tab is hidden

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure, HUD and menu overlays |
| `style.css` | Neon theme and responsive scaling |
| `levels.js` | Tuning constants, brick/power-up defs, level grids |
| `audio.js` | Procedural SFX + music sequencer, highscore storage |
| `render.js` | Canvas rendering (background, bricks, entities, particles) |
| `game.js` | Game state, physics, power-ups, flow, input |

Level grids in `levels.js` use 13-column strings: `.` empty, `1`–`3` bricks
with 1–3 hp, `4` steel, `5` gold.
