# Neon Cascade (game18)

Neon block stacker — steer falling tetrominoes into the well, complete the rows, and never let the stack touch the ceiling. Nine wells of increasing speed and weirdness: ruins to dig through, silhouettes to guess, random surges, and two boss wells.

## Run

Open `game18/index.html` directly from the filesystem (`file://`) or serve the repo over HTTP. No build step, no dependencies — vanilla JS only.

## Controls

| Input | Action |
|---|---|
| ← → (or A / D) | slide the piece left / right |
| ↓ (or S) | soft-drop one row (also re-times the fall clock) |
| ↑ (or X) | rotate clockwise (wall kicks included) |
| Z | rotate counter-clockwise |
| C | hold / swap the piece with the HOLD box (once per piece) |
| SPACE | hard-drop — slams the piece onto the stack |
| P / Esc | pause |
| M | toggle mute |
| click / touch | start, retry, menu buttons (also unlocks audio autoplay) |

## Gameplay

- You stack the seven tetrominoes into a 10×20 well. A full row flashes, then the well collapses.
- Each well has a **line goal** (8–16 rows). Reaching it clears the well and moves you on.
- **Topping out** — a lock touching the ceiling row — costs a life. The well is rebuilt with the *same* seeded ruins so a retry replays a familiar floor. Three lives, extra life at 10,000 points.
- Pieces rest for a short **lock delay** before hardening; sliding or rotating within the delay resets it — but only 15 times per piece, so you can never stall a piece forever.
- **Rotation uses wall kicks**, so pieces settle neatly in corners and against stacks.
- The **HOLD box** parks the awkward piece for later (one swap per piece).
- A **ghost outline** shows where the piece will land; higher wells hide it.
- A **prize cell** lights up mid-well twice per well — land a block on it for 400 + 100 × level.
- Per-well quirks (shown on the level intro):
  - **RUIN ROWS** — a seeded broken floor to untangle (same layout every retry)
  - **FREE SPIN** — pieces spawn in a random rotation
  - **SILHOUETTE** — the next-piece preview is colourless
  - **SURGES** — gravity briefly triples after a "SURGE INBOUND" warning
  - **PREVIEW** — how many upcoming pieces are revealed (down to 1 in OVERFLOW)
- Wells 8 and 9 are **boss wells** — the boss track plays behind the stacking.

## Scoring

| Event | Points |
|---|---|
| single / double / triple | 100 / 300 / 500 |
| quad (Tetris) | 800 |
| T-spin | +400 |
| back-to-back tough clear | +200 |
| combo (each extra clearing lock) | +50 × streak |
| perfect clear (well fully emptied) | +2000 |
| prize cell | 400 + 100 × level |
| well cleared | +1000, plus +10 per second under par |
| all nine wells | +5000 |

Highscores: top 10, 3-letter initials, `localStorage` key `neon-cascade-highscores-v1`.

## Features

- 960×600 logical canvas, CSS-scaled stage
- 7-bag randomiser, SRS-style rotation with a wall-kick table, lock delay with anti-stall tap cap
- seeded per-well ruins (retries rebuild the same floor), ghost projection, hold box
- T-spin detection (wedge check), back-to-back and combo chaining, perfect-clear detection
- prize cells, par-time bonuses, extra life at 10k, gravity surges with warning phase
- pre-glowed block sprites, flash-then-collapse clears, shatter particles on death and level clear
- canvas side panels (NEXT queue, HOLD box, STACK/LINES/GRAVITY gauges) + DOM HUD with score, best, level, lines, lives
- pause, game-over ("TOPPED OUT"), and win overlays with highscore entry
- shared CC0 MP3 soundtrack (menu + gameplay + boss)

## Files

| File | Purpose |
|---|---|
| `index.html` | page shell, HUD, menu/intro/pause/game-over/win overlays, script tags |
| `style.css` | neon theme, responsive stage scaling |
| `shapes.js` | tuning constants, tetromino definitions + generated rotations, level table, quirks |
| `audio.js` | MP3 music wrapper, synthesized SFX, highscore storage |
| `render.js` | all canvas drawing (well, blocks, piece/ghost, panels, flash, prize, effects) |
| `game.js` | state, update loop, piece logic, clears and scoring, surges, input, UI wiring |

## Credits

| Asset | Source |
|---|---|
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |
| `../assets/audio/boss.mp3` | CC0 boss music (shared, wells 8–9) |

All SFX are synthesized live with Web Audio. Music is CC0 from the OpenGameArt / Liberated Pixel Cup archive.
