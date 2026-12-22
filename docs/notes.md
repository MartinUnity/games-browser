# Evidence Log

Dated, cited findings rows. Append a row for anything newly probed about external systems.

## Format

| Date | Finding | Evidence | Source |
|---|---|---|---|
| YYYY-MM-DD | What was discovered | How it was verified | Where it came from |

## Entries

| Date | Finding | Evidence | Source |
|---|---|---|---|
| 2026-12-22 | `AudioContext.suspend()` freezes `currentTime` — pausing via suspend is sample-accurate, no clock bookkeeping needed | `.devtools/nb-driver.js` probe in headless Chrome over `file://`: `Music.songTime()` read 8.1534 before and after 700 ms of real time while suspended; advanced again after `resume()` | Live probe, game25 driver run (transcript) |
| 2026-12-22 | `localStorage` persists on `file://` in Chrome (game high scores survive reloads) | nb-driver: after the results screen, `localStorage.getItem("neon-beat-bests-v1")` returned the saved entry; an initials re-submit updated the stored name | Live probe, game25 driver run |
| 2026-12-22 | `AnalyserNode` receives non-zero data in headless Chrome even with `--mute-audio` (muting happens at the output, not inside the graph) | nb-driver: `getByteFrequencyData` byte sum = 923 during live play | Live probe, game25 driver run |
| 2026-12-22 | `OfflineAudioContext` renders the game's `scheduleSongStep()` deterministically — a valid headless proof that procedural music is audible and on the beat grid | nb-driver offline render of 4 bars of "Midnight Drive": rms 0.0276, 24/24 notated kick transients within 20 ms of the grid | Live probe, game25 driver run |
