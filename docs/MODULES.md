# Modules

Per-component design docs. Read before touching a module — contracts, data shapes.

## Format

Each game is a self-contained module. For each game, document:
- **Purpose:** what the game does
- **Files:** file table with purposes
- **State shape:** key global objects and their structure
- **APIs:** functions other modules might call
- **Events:** what triggers what

## game23 — Dragon's Bane

_(To be filled in when working on game23)_

## game24 — TBD (Puzzle)

_(To be filled in when game24 is designed)_

## game25 — Neon Beat

**Purpose:** Four-lane rhythm game; procedural Web Audio music with charts
generated from the same note data — one clock for audio, notes and judgement.

**Files:**

| File | Purpose |
|---|---|
| `songs.js` | CFG, track data (compact pattern notation), chart generation, pure scoring helpers — loads first, no DOM |
| `audio.js` | Instruments (explicit-ctx), `scheduleSongStep()`, `Music` sequencer, `Audio` SFX, `BestScores` |
| `render.js` | Canvas drawing; reads `G`/`Music` at render time only |
| `game.js` | `G` state, input, judgement, song flow, UI wiring; boots on load |
| `songs/*.js` | Drop-in track files — one `defineSong` block each, pushed onto `SONGS`; loaded after `songs.js`, before `audio.js` (one `<script>` line per file in index.html) |

**State shape:** `G` — state (menu\|select\|playing\|paused\|results\|fail),
song, notes[] ({time, lane, midi, judged, result, hitDelta}), missCursor,
score, combo/maxCombo, counts {perfect,great,good,miss,empty} (empty = ghost
taps, rule 22), health, laneFlash/lanePress, particles/rings/floaters, result.
`Music` — song, playing/paused, startTime, step/stepTime/stepDur;
`songTime() = ctx.currentTime − startTime` (negative during the count-in).

**APIs:** `buildChart(song)`, `judgeTiming(delta)`, `comboMultiplier(combo)`,
`accuracyOf(counts, total)` (denominator includes `counts.empty`),
`gradeFor(acc)`, `scheduleSongStep(ac, dest, delay, song, step, t, stepDur)`
(also used by the offline render test),
`Music.start/pause/resume/stop/pump/songTime`,
`BestScores.submit/get/isUnlocked` (bonus tracks always unlocked; campaign
tracks unlock when the previous *campaign* track is cleared),
`BestScores.clearedCount()` (campaign clears only).

**Events:** keydown (D F J K / arrows → `hitLane`; P/Esc pause; M mute;
ignored while an INPUT is focused, Enter let through on a BUTTON) → judgement
→ score/HP → fail at HP 0; an empty press mid-song → `ghostTap()`: combo
reset, HP −`CFG.GHOST_HP` × track drain, `counts.empty++` (count-in and
post-last-note presses exempt; pointer path penalizes identically); frame
update → auto-miss past the good window, song end → results; clearing a track
unlocks the next via `BestScores`. The select screen renders two columns from
`SONGS`: campaign (left, sequential unlocks) and bonus (right, `bonus` flag,
always open); the menu counter and NEXT TRACK walk the campaign only.
