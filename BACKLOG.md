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

### game25 — Neon Beat ✅ DONE

**Status:** done
**Genre:** Rhythm — four-lane falling notes (D F J K)
**Concept:** Hit notes as they cross the hit line. All music is synthesized
live with Web Audio; charts are generated from the same note data the
sequencer plays, so what you hear is exactly what you hit.

Built with: 5 procedural synthwave tracks (92–160 BPM, 72–464 notes),
perfect/great/good/miss judgement, combo multiplier, HP bar with fail state,
S–D grades, sequential unlocks, per-track bests in localStorage.

### game26 — suggested: a card game

**Suggested for game26:** A card game — the one classic table genre still not
covered (rhythm was the other backlog suggestion; it is now game25). Concept:
**Neon Ace** — neon blackjack against a dealer AI: hit/stand/double, a
multi-deck shoe, escalating table limits, and a final "dealer boss" table with
a marked deck. Vanilla JS canvas cards + Web Audio SFX, no assets needed.
(Alternative if blackjack feels too thin: a small roguelike deckbuilder —
pick 1 of 3 cards after each fight.)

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

### 2026-12-22 — Built game25: Neon Beat (rhythm game)

**Done:** Created game25 — Neon Beat, a four-lane rhythm game with fully
procedural Web Audio music (zero audio assets).

**Files created:**
- `game25/songs.js` — 5 track definitions (compact pattern notation), seeded
  deterministic chart generation, pure scoring/judgement helpers
- `game25/audio.js` — synth instruments (explicit-ctx so they render offline),
  lookahead step sequencer, SFX, per-track best scores
- `game25/render.js` — lanes, notes, beat lines, receptors, canvas HUD,
  analyser-driven visualizer
- `game25/game.js` — state machine, input (keys + pointer), judgement, flow
- `game25/index.html`, `game25/style.css`, `game25/README.md`
- `game25/tools/harness.js` (fork of game23's with a mutable audio clock),
  `tools/chart-check.js`, `tools/smoke.js`
- `.devtools/nb-driver.js` — real-Chrome driver

**Also updated:** root `index.html` (game25 card), root `README.md` (table row
+ stale "newest is game22" fixed), `AGENTS.md` (golden rule 19: persistent
controls above the overlay layer; game25 tool rows; session protocol now
requires a next-game suggestion in every handover — user request),
`docs/MODULES.md`, `docs/notes.md`, `docs/history/CHANGELOG.md`.

**Verified (runs in transcript):**
- `node tools/chart-check.js` — 53/53 (chart determinism, playability
  constraints, judgement/scoring math, parser rejection)
- `node tools/smoke.js` — 49/49 (perfect bot → S rank / 100% acc / ALL
  PERFECT; fail bot → fail at 13.9 s; pause freezes songTime; input guards;
  unlock progression)
- `node .devtools/nb-driver.js` — 41/41 in real Chrome (live key-event bot
  14/14 PERFECT; songTime frozen across 700 ms while suspended; offline
  render 24/24 kicks within 20 ms of the grid; results/fail/localStorage)
- Mutation evidence for the topbar z-index fix: reverted → driver fails
  (overlay intercepts pointer events, exit 2); fixed → 41/41.

**Bugs found & fixed during the build:**
1. Overlay (z-index 10) covered the topbar (z-index 6) — mouse users could
   not mute/pause/home while any screen was up. Fixed: topbar z-index 20.
   NOTE: game1–game24 share the old pattern (topbar under overlay); left
   unchanged here (out of scope) — candidate for a future cleanup pass.
2. Canvas score collided with the fixed-size DOM topbar. Fixed: score moved
   to the top-left corner (no DOM elements there at any stage scale).

**Model attribution:** Mistral Vibe — recorded in `game25/README.md` Credits
and the root `index.html` card byline. (Exact underlying model version not
visible to the agent; "Mistral Vibe" used per golden rule 18.)

**Next step:** game26 — see Future Games (suggested: a card game, Neon Ace).

### 2026-12-22 — Fixed game24: Neon Nonogram (layout, audio, HUD overlap)

**User report:** game24 "fills the same squares with cyan no matter what" and
the 10x10 grid renders as a tiny square. Root causes found & fixed:

1. `calculateLayout()` reserved clue space as `size * 36` px — for 10x10 that
   was 360 px of a 600 px canvas, squeezing the grid to 200x200 px in the
   bottom-right corner; for 15x15 it produced 1 px cells (15 px grid total).
   Rewritten: clue space derived from the actual clue counts, whole
   clues+grid block centered, HUD strip reserved, iterated to a stable cell
   size. Grids now 320–450 px. `CELL_MAX` raised 36 -> 64 so small puzzles
   use the space. `drawClues` now uses the layout's clue font/slot metrics.
2. `audio.js` declared `const Audio = {...}`, shadowing the native
   `window.Audio` constructor — `startMusic()` threw "Audio is not a
   constructor" on the first click, so music never played and the one-shot
   listener leaked. Fixed with `new window.Audio(...)` (golden rule 20).
3. `#hud` right offset (134 px) let the HINTS box sit under the topbar
   buttons; increased to 184 px.

**Verified (runs in transcript):** new `.devtools/nn-verify.js` — 23 checks in
real Chrome. Pre-fix 8/23 (all 12 layouts + audio + HUD-overlap FAIL);
post-fix 23/23 (layout bounds/centering for all 12 puzzles, click
fill/unfill/mark/outside-click mapping at dpr 1 and 2, completion flow, zero
pageerrors). Screenshots in /tmp/nn-shots. Note: click mapping itself was
always correct — the "same squares" symptom came from the tiny corner grid
(clicks on the empty stage did nothing).

**Known, deferred:** topbar sits under `#overlay` (z-index) while a screen is
up — same repo-wide issue noted in the game25 handover; left for a cleanup
pass. Golden rules 20–21 added to AGENTS.md.

**Next step:** user re-tests game24 in a desktop browser. Future games per
Future Games section (game26 suggestion: Neon Ace card game).

### 2026-12-22 — Fixed game25: blind-mash exploit (ghost-tap penalty, rule 22)

**User report:** press+release D+F+J+K as fast as possible, never look at the
screen → all 5 tracks cleared. (Holding keys was already blocked by the
`e.repeat` guard; rapid press+release was the hole — empty presses were free.)

**Done:** Empty presses are no longer free. A mid-song press with no note in
the ±140 ms window is a ghost tap: combo reset, HP −2 × track drain,
`counts.empty++`, counts in the accuracy denominator, FC/AP flags require
zero ghost taps, and it can fail the track. Count-in (t < 0) and
post-last-note presses stay free; the pointer path penalizes identically.
Results screen shows the Empty count; menu/fail hints warn against mashing.
New `game25/tools/mash-check.js` (28 checks) + 3 new chart-check checks.
Golden rule 22 added to AGENTS.md.

**Verified (runs in transcript):**
- Pre-fix: mash-check fails 14/28 — mash bots @60 ms and @200 ms clear all 5
  tracks (state=results, miss=0, hp=100); ghost taps free (combo/HP
  untouched); chart-check fails its 2 new mutation checks; smoke baseline
  49/49.
- Post-fix: chart-check 56/56, smoke 49/49, mash-check 28/28 (mash bots fail
  every track in 0.5–14 s at both rates; timed bot clears all 5 at S/100%/
  empty=0), nb-driver 41/41 in real Chrome. `node --check` on all edited JS.

**Files:** `game25/game.js` (ghostTap, hitLane, counts.empty, res-empty),
`game25/songs.js` (CFG.GHOST_HP, accuracyOf, isFullCombo, isAllPerfect),
`game25/index.html` (hints + Empty row), `game25/tools/mash-check.js` (new),
`game25/tools/chart-check.js` (+3), `game25/README.md`, `AGENTS.md` (rule 22 +
tool rows), `docs/MODULES.md`, `docs/history/CHANGELOG.md`, `BACKLOG.md`.

**Next step:** user re-tests game25 in a desktop browser — mashing should now
fail within seconds; normal play should feel unchanged apart from occasional
ghost-tap penalties. Work is committed on branch `fix-game25-anti-mash`
(local only; push/PR on user request). Future games per Future Games section
(game26 suggestion: Neon Ace card game).

### 2026-12-22 — game25: bonus tracks + drop-in songs/ dir

**User request:** bonus tracks selectable as they want (right-side column on
the select screen), and an easier drop-in path for friend-contributed songs
(a `songs/` dir was the user's idea). PR #23 (anti-mash) was merged first, so
this branched fresh from main.

**Done:** `bonus: true` flag on `defineSong` — always unlocked, shown in the
BONUS column right of CAMPAIGN (stacks on narrow screens). `isUnlocked`
scans back to the previous *campaign* track so interleaved bonus songs never
break the progression chain; menu counter and NEXT TRACK walk the campaign
only (NEXT hides on bonus results). Drop-in convention: one self-contained
file per track in `game25/songs/` + one `<script>` line in index.html after
songs.js (auto-discovery is impossible under the file:// no-fetch rule).
First drop-in: `songs/ave-maria-pt2.js` — the friend's draft with quoting
fixed. `chart-check.js` now globs `songs/*.js` and checks id uniqueness;
smoke +10 bonus-flow checks; nb-driver +4; harness stub fixed so
`innerHTML=""` clears children like a real browser.

**Verified (runs in transcript):** pre-feature the new checks fail (smoke
2 FAILs, nb-driver 3 FAILs — no bonus column exists); post-feature
chart-check 65/65, smoke 59/59, mash-check 31/31 (mash bots fail the bonus
track too; timed bot clears it 112/112), nb-driver 45/45 in real Chrome plus
a select-screen screenshot showing both columns. Ave Maria chart mechanics:
112 notes, min same-lane gap 0.577 s, all 4 lanes used, 36.9 s.

**Files:** `game25/songs.js` (bonus flag), `game25/audio.js` (isUnlocked,
clearedCount), `game25/game.js` (makeSongButton/buildSongList two columns,
showResults NEXT rule, updateMenuCleared), `game25/index.html` (script tag,
select markup), `game25/style.css` (columns), `game25/songs/ave-maria-pt2.js`
(new), `game25/tools/{chart-check,smoke,harness}.js`, `.devtools/nb-driver.js`,
`game25/README.md` (Adding-tracks guide), `docs/MODULES.md`,
`docs/history/CHANGELOG.md`, `AGENTS.md` (tool counts), root `index.html` +
`README.md` (card/row wording), `BACKLOG.md`.

**Next step:** user reviews/merges the PR, then ears-checks whether Ave Maria
actually sounds like Ave Maria (mechanics validated; the tune is ears-only).
Friend adds more tracks by copying `songs/ave-maria-pt2.js` + one script
line + `node game25/tools/chart-check.js`. Future games per Future Games
section (game26 suggestion: Neon Ace card game).
