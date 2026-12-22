# Neon Beat

A four-lane neon rhythm game. Notes fall down four lanes (D F J K); hit them
as they cross the hit line. All five tracks are **synthesized live with Web
Audio** — no audio files — and each chart is generated from the same note data
the sequencer plays, so *what you hear is exactly what you hit*, sample-accurate.

## Run

Open `index.html` in a browser — no server, no build step, works from `file://`.

```sh
cd game25
python3 -m http.server 8080   # -> http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| `D` `F` `J` `K` | Hit lanes 1–4 (arrow keys work too) |
| Click / tap a lane | Hit that lane with the mouse |
| `P` / `Esc` | Pause / resume (freezes the music mid-note) |
| `M` | Mute / unmute |

Every control also has a button (pause ⏸, mute 🔊, home 🏠) in the top-right
corner; the topbar stays clickable above every overlay screen.

## Gameplay

### Judgement

Each note is judged by how close your keypress is to its exact time:

| Judgement | Window (±) | Points | Accuracy weight | HP |
|---|---|---|---|---|
| PERFECT | 45 ms | 300 | 100% | +2.5 |
| GREAT | 90 ms | 200 | 70% | +1.5 |
| GOOD | 140 ms | 100 | 40% | +0.5 |
| MISS | past 140 ms | 0 | 0% | −5 × track drain |
| EMPTY (ghost tap) | press, no note in window | 0 | adds to denominator | −2 × track drain, combo reset |

- Points are multiplied by the combo multiplier: `1 + min(combo, 100)/100`
  (1× → 2× at 100 combo).
- **Anti-mash (golden rule 22):** an empty press mid-song is a *ghost tap* —
  it breaks the combo, drains 2 × track drain HP, and counts in the accuracy
  denominator. Blindly mashing all four keys therefore fails every track
  (verified by `tools/mash-check.js`). Presses during the count-in or after
  the last note was judged are still free.
- The HP bar starts at 60/100. If it hits 0, the track fails. Hits refill it,
  misses and ghost taps drain it, so survival is about consistency, not
  perfection.
- Grades by final accuracy: **S** ≥ 95, **A** ≥ 90, **B** ≥ 80, **C** ≥ 70,
  else **D**. Flags: FULL COMBO (no misses, no ghost taps), ALL PERFECT.
  The results screen breaks down Perfect/Great/Good/Miss/Empty.

### Tracks

Five procedural synthwave tracks, unlocked sequentially (clear a track to open
the next). Best score/grade per track is kept in `localStorage`
(`neon-beat-bests-v1`) with three-letter initials.

| # | Track | BPM | Bars | Notes | Length | Difficulty |
|---|---|---|---|---|---|---|
| 1 | First Light | 92 | 16 | 72 | 41.7 s | ★☆☆☆☆ |
| 2 | Neon Sunrise | 110 | 18 | 153 | 39.3 s | ★★☆☆☆ |
| 3 | Midnight Drive | 128 | 24 | 228 | 45.0 s | ★★★☆☆ |
| 4 | Laser Grid | 140 | 24 | 396 | 41.1 s | ★★★★☆ |
| 5 | Overdrive | 160 | 32 | 464 | 48.0 s | ★★★★★ |

(Note counts and lengths verified by `tools/chart-check.js`.)

## How the music works

- A song is pure data (`songs.js`): BPM, chord progression, and step patterns
  in a compact notation (`0 - 2 - 4+7 -` = degree, rest, degree, chord).
- `audio.js` synthesizes every voice at runtime: kick (pitch-drop sine), snare
  (bandpassed noise + body), hats/crash (highpassed noise), bass (saw + sub
  through a lowpass), lead (detuned squares through a dotted-eighth feedback
  delay), pad (detuned saws, slow attack). Noise is a deterministic LCG buffer.
- A lookahead scheduler (`Music.pump()`, 180 ms horizon, driven by the game
  loop plus a 40 ms interval) schedules 16th-note steps on the Web Audio clock.
- **One clock for everything:** `Music.songTime() = ctx.currentTime −
  startTime`. Notes, beat lines, judgement and music all read it. Pause calls
  `ctx.suspend()`, which freezes `currentTime` — verified in real Chrome:
  `songTime` was byte-identical across 700 ms of real time while suspended.
- **Charts come from the melody:** `buildChart()` walks the same lead pattern
  the sequencer plays and assigns lanes with a seeded PRNG (mulberry32), so
  charts are deterministic (fair high scores) and constrained to be playable:
  never the same lane twice in a row, ≥ 0.2 s between same-lane notes, max two
  notes at once.

## Testing

```sh
node tools/chart-check.js   # 56 checks: chart determinism, playability
                            # constraints, scoring/judgement math, parsers,
                            # ghost-tap accuracy/flag math
node tools/smoke.js         # 49 checks: boots the real scripts headlessly and
                            # plays full runs — perfect bot (S rank, 100% acc),
                            # fail bot, pause freeze, input guards, unlocks
node tools/mash-check.js    # 28 checks: anti-mash regression — ghost-tap
                            # penalties, blind mash bots (60/200 ms) FAIL all
                            # 5 tracks, timed bot still clears all 5.
                            # Pre-fix this tool fails 14 checks (mashers clear
                            # every track); post-fix all pass
node ../.devtools/nb-driver.js   # 41 checks in real Chrome: live key-event bot,
                            # pause clock-freeze probe, OfflineAudioContext
                            # render (24/24 kicks on the beat grid), results,
                            # fail, localStorage, screenshots -> /tmp/nb-shots
```

## Known limitations

- Tap notes only — no hold notes (a natural next step).
- No audio/latency calibration offset.
- Background tabs throttle timers, which can starve the music scheduler.

## Credits

Built by 🤖 Mistral Vibe (Mistral AI coding agent). Music: procedural
synthwave, composed as pattern data in `songs.js` and synthesized at runtime —
no samples, no external assets.
