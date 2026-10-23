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

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Neon pinball theme, responsive scaling |
| `tables.js` | Table definitions (walls, bumpers, targets, slings, bonus orbs) |
| `audio.js` | Procedural Web Audio SFX + music + highscore storage |
| `render.js` | All canvas drawing (table, ball, flippers, particles) |
| `game.js` | State, physics, collisions, scoring, input, UI wiring |

## Credits

- All audio is synthesized at runtime via the Web Audio API — no external assets.
- No MP3 tracks used (fully procedural music).
