# Changelog

One entry per significant change, newest first. Written for future maintainers: why the change exists, what the user asked for, what alternatives were rejected — not a diff summary.

## 2026-12-22 — Built game25: Neon Beat (rhythm game) + two process rules

**What:** Created game25 — Neon Beat, a four-lane rhythm game whose five
tracks are synthesized live with Web Audio; charts are generated from the same
note data the sequencer plays, so audio, notes and judgement share one clock.

**Why:** The backlog's suggestion for game25 was "a rhythm game or a card
game — neither genre is covered". Rhythm was picked because the repo's
canvas + Web Audio strength suits it and it needs zero audio assets. The user
also asked that every session end with a suggested next game, and that this
become part of the instructions.

**What changed:**
- `game25/` (songs.js, audio.js, render.js, game.js, index.html, style.css,
  README.md) + `game25/tools/` (harness.js, chart-check.js, smoke.js) +
  `.devtools/nb-driver.js`
- Root `index.html` card + `README.md` row; `AGENTS.md`: golden rule 19
  (persistent controls above the overlay layer), game25 tool rows, session
  protocol now requires a next-game suggestion in every handover
- Two bugs found by the browser driver and fixed with mutation evidence:
  topbar under the overlay (mute unreachable by mouse on any screen) and the
  canvas score colliding with the DOM topbar

**Verification:** chart-check 53/53, smoke 49/49, nb-driver 41/41 (real
Chrome; includes an OfflineAudioContext render proving 24/24 notated kicks
land within 20 ms of the beat grid, and a probe proving `ctx.suspend()`
freezes `currentTime`). Evidence rows in `docs/notes.md`.

**Alternatives rejected:** using the shared `assets/audio` MP3s — syncing a
chart to a pre-existing track whose beat grid is unknown is unreliable;
procedural music guarantees sample-accurate sync. Card game deferred to
game26 (see `BACKLOG.md`).

## 2024-12-22 — Built game24: Neon Nonogram

**What:** Created game24 — Neon Nonogram, a picross/logic grid puzzle game with 12 hand-crafted puzzles.

**Why:** The user wanted a puzzle game for game24. Nonogram/picross was chosen as a classic puzzle genre not yet covered in the repo, that doesn't duplicate existing games (game15 = territory-claiming, game18 = block-stacking).

**What changed:**
- Created `game24/` with full file structure: index.html, style.css, levels.js, audio.js, render.js, game.js, README.md
- 12 puzzles from 5x5 (Heart, Smiley) to 15x15 (Phoenix)
- Neon glow effects, timer/hint scoring, high score persistence
- Added card to root `index.html`, entry to root `README.md`
- Model attribution: Mistral Vibe

## 2024-12-22 — AGENTS.md restructured + game24 planned

**What:** Re-wrote the root `AGENTS.md` following the structure from `/home/martin/src/ai/agents-template/AGENTS.md`, and planned game24 as a Nonogram/Picross puzzle game.

**Why:** The user wanted a structured way to onboard AI agents to build new games. The template provides a proven workflow: versioned commits, changelog in lockstep, backlog/handover ledger, evidence log, and test harness patterns.

**What changed:**
- Restructured `AGENTS.md` into: Golden Rules → Build/test/tools → Knowledge model → Versioning → Testing → Where things live → Session protocol
- Preserved all 17 existing golden rules (invariants learned from building games 6 and 23)
- Added Golden Rule 18: model attribution requirement
- Created supporting docs: `BACKLOG.md`, `docs/history/CHANGELOG.md`, `docs/notes.md`, `docs/MODULES.md`
- Planned game24: Neon Nonogram (picross/logic grid puzzle)

**Alternatives rejected:** Keeping the old flat AGENTS.md — it mixed conventions with state and had no structure for handovers between sessions.

## 2026-12-22 — Fixed game24: Neon Nonogram (layout, audio, HUD overlap)

**What:** User-reported breakage fixed: the puzzle grid rendered tiny and in
the corner (clue space was a `size * 36` guess — 10x10 got a 200 px grid,
15x15 got 1 px cells), music never played (`const Audio` shadowed
`window.Audio`, so `new Audio()` threw on the first click), and the HINTS
HUD box overlapped the topbar buttons.

**What changed:** `game24/game.js` `calculateLayout` rewritten (clue space
from actual clue counts, block centered, HUD strip reserved, iterated to
convergence); `levels.js` `CELL_MAX` 36 -> 64; `audio.js` uses
`new window.Audio()`; `render.js` `drawClues` uses layout clue metrics;
`style.css` `#hud` right 134 -> 184 px. New regression harness
`.devtools/nn-verify.js` (23 checks).

**Verification:** nn-verify.js pre-fix 8/23 -> post-fix 23/23 in real Chrome
(layout bounds + centering for all 12 puzzles, click mapping at dpr 1 and 2,
completion flow, zero pageerrors). Golden rules 20–21 added to AGENTS.md.
