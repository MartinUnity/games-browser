# Changelog

One entry per significant change, newest first. Written for future maintainers: why the change exists, what the user asked for, what alternatives were rejected — not a diff summary.

## 2026-12-22 — game25: bonus tracks + drop-in songs/ directory

**What:** User request (after a friend hand-wrote a `defineSong` draft):
bonus tracks selectable in any order, shown in their own column on the right
of the select screen, and a drop-in mechanism so friends can add songs
without editing shared files.

**What changed:** `defineSong` accepts `bonus: true` (always unlocked, BONUS
column); the select screen is now two columns (campaign left, bonus right,
stacking on narrow screens); `BestScores.isUnlocked` scans back to the
previous *campaign* track so interleaved bonus songs never break the chain;
`clearedCount()` and the menu counter count campaign only; NEXT TRACK hides
on bonus results and never walks into a bonus track. New drop-in convention:
one self-contained file per track in `game25/songs/`, loaded via one
`<script>` line in index.html after songs.js — first contribution:
`songs/ave-maria-pt2.js` (friend's draft, quoting fixed). `chart-check.js`
now loads and validates every `songs/*.js` file and checks id uniqueness;
smoke/nb-driver gained bonus-flow checks; the harness stub was fixed so
`innerHTML=""` clears children like a real browser.

**Verification (runs in transcript):** pre-feature the new checks fail
(smoke 2 FAILs, nb-driver 3 FAILs — no bonus column exists); post-feature
chart-check 65/65 (Ave Maria validated: 112 notes, min same-lane gap
0.577 s, all 4 lanes used), smoke 59/59, mash-check 31/31 (mash bots fail
the bonus track too; timed bot clears it 112/112 perfect), nb-driver 45/45
in real Chrome including a screenshot of the two-column select screen.

**Alternatives rejected:** auto-discovering a songs/ folder — impossible
under the file:// + no-fetch rule (golden rule 1), so drop-in costs one
script line per track; a single shared bonus-songs.js — merge conflicts
between contributors; moving the 5 built-in tracks into songs/ as well —
churn on verified code with no benefit.

## 2026-12-22 — Fixed game25: anti-mash ghost-tap penalty (golden rule 22)

**What:** User report: press+release D+F+J+K (all four lanes, as fast as
possible, never looking at the screen) cleared every track. Holding keys was
already blocked by the `e.repeat` guard; rapid press+release was the hole.
Root cause: empty presses were free — no combo break, no HP cost, no accuracy
cost — so mash rate alone put a press inside every note's ±140 ms window
(same-lane notes are ≥ 0.2 s apart) and the extra presses cost nothing. The
only hard gate for passing is the HP fail state, so the penalty had to be
able to kill, not just dent the grade.

**What changed:** `game25/game.js` — new `ghostTap()`: an empty press mid-song
breaks combo, drains `CFG.GHOST_HP` (2) × track drain HP, increments
`counts.empty`, and can trigger the fail state; count-in (t < 0) and
post-last-note presses stay free; pointer presses penalize identically.
`songs.js` — `CFG.GHOST_HP`, `accuracyOf` counts ghost taps in the
denominator, `isFullCombo`/`isAllPerfect` require zero ghost taps.
`index.html` + `game.js` — results screen shows the Empty count, menu/fail
hints warn against mashing. New regression tool `game25/tools/mash-check.js`
(28 checks); `chart-check.js` +3 checks (56 total).

**Verification (runs in transcript):** pre-fix, mash-check fails 14/28 — mash
bots @60 ms and @200 ms clear all 5 tracks (state=results, miss=0, hp=100)
and ghost taps are free; chart-check fails its 2 new mutation checks; smoke
baseline 49/49. Post-fix: chart-check 56/56, smoke 49/49, mash-check 28/28
(mash bots die in 0.5–14 s on every track at both rates; the timed bot still
clears all 5 at S/100%/zero ghost taps), nb-driver 41/41 in real Chrome.
`node --check` on every edited JS file.

**Alternatives rejected:** a per-lane retrigger cooldown (the user's first
idea) — mashing *slower* than the cooldown still hits every note (the pre-fix
@200 ms mash bot cleared all 5 tracks with zero misses), and a cooldown large
enough to matter can swallow legitimate close double-hits (two same-lane
notes 200 ms apart can be pressed ~ε apart at the window midpoint). The
ghost-tap penalty instead makes blind mashing at ANY rate accumulate empty
presses faster than hits refill HP.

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
