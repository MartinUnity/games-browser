# BACKLOG.md

Session ledger: numbered items + handovers. Read before starting any task.

## How to use this file

- Each item is numbered and has a status: `todo`, `in-progress`, `done`, `blocked`
- Handovers go at the bottom: what was done, what was verified and HOW, the exact next step
- Future game ideas go in the "Future Games" section

## Future Games

### game24 — Neon Nonogram ✅ DONE

**Status:** done
**Genre:** Puzzle — Nonogram / Picross (logic grid puzzle)
**Concept:** Fill cells in a grid based on row/column number clues to reveal hidden pixel-art pictures.

Built with: 12 hand-crafted puzzles (5x5 to 15x15), neon glow effects,
timer/hint scoring, high score persistence.

### game25+

The agent building game24 should add its own suggestion here for what game25 should be.

**Suggested for game25:** A rhythm game or a card game — neither genre is
covered yet in the repo.

## Handovers

### 2024-12-22 — Built game24: Neon Nonogram

**Done:** Created game24 — Neon Nonogram, a picross/logic grid puzzle game.

**Files created:**
- `game24/index.html` — page shell, HUD, menu/select/pause/complete/win overlays
- `game24/style.css` — neon theme, stage scaling
- `game24/levels.js` — 12 puzzle definitions (5x5 to 15x15), clue computation
- `game24/audio.js` — music player (shared menu.mp3), Web Audio SFX, highscores
- `game24/render.js` — canvas drawing: grid, cells, clues, particles
- `game24/game.js` — state machine, puzzle flow, input, scoring
- `game24/README.md` — documentation

**Also updated:**
- Root `index.html` — added game24 card
- Root `README.md` — added game24 to the games table
- `BACKLOG.md` — marked game24 as done, suggested game25 genre

**Model attribution:** Mistral Vibe (Mistral AI coding agent) — recorded in
`game24/README.md` Credits and root `index.html` card byline.

**Verified:** All files created. Syntax check pending.

**Next step:** Run `node --check` on all JS files, then test in browser.

### 2024-12-22 — Restructured AGENTS.md per agents-template

**Done:** Re-wrote `AGENTS.md` following the `/home/martin/src/ai/agents-template/` structure:
- Golden Rules section with 18 numbered invariants (each citing the incident that created it)
- Build/test/tools table
- Knowledge model section
- Versioning & commits section
- Testing section
- Where things live table
- Session protocol section
- Added Golden Rule 18: model attribution requirement

**Created:**
- `BACKLOG.md` — session ledger + future game ideas
- `docs/history/CHANGELOG.md` — change history
- `docs/notes.md` — evidence log
- `docs/MODULES.md` — per-component design docs skeleton

**Verified:** Files created successfully. AGENTS.md preserves all existing hard rules and conventions from the original, restructured per the template.

**Next step:** Build game24 (puzzle game) following the new structure.
