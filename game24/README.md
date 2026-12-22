# Neon Nonogram

A neon-picross logic puzzle. Fill cells in a grid based on row and column
number clues to reveal hidden pixel-art pictures. Classic nonogram mechanics
with a neon twist: glowing filled cells, 12 hand-crafted puzzles of increasing
difficulty, timer and hint scoring.

## Run

Open `index.html` in a browser — no server, no build step, works from `file://`.

```sh
cd game24
python3 -m http.server 8080   # -> http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| Left-click / tap | Fill or unfill a cell |
| Right-click | Mark cell as empty (✕) |
| `H` | Use a hint (reveals one correct cell, −50 score) |
| `P` / `Esc` | Pause / resume |
| `M` | Mute / unmute |

Every action also has a button (hint 💡, pause ⏸, mute 🔊), and the house icon
returns to the game menu.

## Gameplay

### The rules

Each puzzle is a grid with number clues along the top (columns) and left side
(rows). A clue like `3` means "there is a run of 3 filled cells somewhere in
this row/column". A clue like `1 2` means "a single filled cell, then (after at
least one empty cell) a run of 2".

Fill cells to match all clues. The grid lights up as you go, and completed
rows/columns turn green. Solve all cells correctly to complete the puzzle and
reveal the hidden picture.

### Scoring

| Component | Points |
|---|---|
| Base | `size × size × 10` (e.g. 5×5 = 250, 15×15 = 2250) |
| Time bonus | `max(0, (par − elapsed) × 10)` per second under par |
| Perfect bonus | +200 if no hints used |
| Hint penalty | −50 per hint used |

Scores are summed across all 12 puzzles. The top 10 total scores are kept with
three-letter initials in `localStorage` (`neon-nonogram-highscores-v1`).

### Puzzles

12 hand-crafted puzzles from 5×5 (tutorial) to 15×15 (expert):

| # | Puzzle | Size | Par |
|---|---|---|---|
| 1 | Heart | 5×5 | 30s |
| 2 | Smiley | 5×5 | 30s |
| 3 | Star | 7×7 | 60s |
| 4 | Tree | 7×7 | 60s |
| 5 | Fish | 8×8 | 90s |
| 6 | Umbrella | 8×8 | 90s |
| 7 | Rocket | 10×10 | 120s |
| 8 | Castle | 10×10 | 150s |
| 9 | Dragon | 12×12 | 180s |
| 10 | Phoenix | 15×15 | 240s |
| 11 | Moon | 10×10 | 120s |
| 12 | Sword | 10×10 | 120s |

## Features

- 12 hand-crafted nonogram puzzles from 5×5 to 15×15
- Neon glow effects on filled cells, green highlights on completed rows/columns
- Timer with par-time bonuses, hint system with score penalty
- Puzzle select screen with completion indicators
- Score breakdown screen after each puzzle
- High score persistence (top 10, 3-letter initials)
- Pause menu, mute toggle
- All art drawn procedurally in canvas, SFX synthesized with Web Audio
- Shared CC0 music from `../assets/audio/menu.mp3`

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD, menu/select/pause/complete/win overlays |
| `style.css` | Neon theme, stage scaling, HUD + overlay styling |
| `levels.js` | `CFG`, puzzle definitions (solutions), clue computation |
| `audio.js` | Music player (shared MP3), Web Audio SFX, highscore storage |
| `render.js` | Canvas drawing: background, grid, cells, clues, particles |
| `game.js` | State machine, puzzle flow, input, scoring, UI wiring |
| `../assets/audio/` | Shared CC0 music tracks |

Script load order: `levels.js`, `audio.js`, `render.js`, `game.js`.

## Credits

Music is CC0 from the
[OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org), shared
with the other games in this repo: `../assets/audio/menu.mp3`.
All sound effects are synthesized live with Web Audio; all art is drawn
procedurally in canvas.

🤖 Built with Mistral Vibe (Mistral AI coding agent)
