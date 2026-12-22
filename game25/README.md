# Neon Beat

A four-lane neon rhythm game. Notes fall down four lanes (D F J K); hit them
as they cross the hit line. Every track is **synthesized live with Web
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

Five procedural synthwave **campaign** tracks, unlocked sequentially (clear a
track to open the next), plus always-open **bonus tracks** in their own column
on the select screen (see *Adding tracks* below). Best score/grade per track
is kept in `localStorage` (`neon-beat-bests-v1`) with three-letter initials;
the menu counter and the NEXT TRACK button only walk the campaign.

| # | Track | BPM | Bars | Notes | Length | Difficulty |
|---|---|---|---|---|---|---|
| 1 | First Light | 92 | 16 | 72 | 41.7 s | ★☆☆☆☆ |
| 2 | Neon Sunrise | 110 | 18 | 153 | 39.3 s | ★★☆☆☆ |
| 3 | Midnight Drive | 128 | 24 | 228 | 45.0 s | ★★★☆☆ |
| 4 | Laser Grid | 140 | 24 | 396 | 41.1 s | ★★★★☆ |
| 5 | Overdrive | 160 | 32 | 464 | 48.0 s | ★★★★★ |

(Note counts and lengths verified by `tools/chart-check.js`.)

### Bonus tracks

Flagged `bonus: true`, always unlocked, shown in the **BONUS** column on the
right of the select screen — play them in any order. They live as drop-in
files in `songs/` and don't count toward the campaign counter or NEXT TRACK.

| Track | BPM | Bars | Notes | Length | Difficulty |
|---|---|---|---|---|---|
| Ave Maria (Grid) — community drop-in | 104 | 16 | 112 | 36.9 s | ★★☆☆☆ |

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

## Adding tracks (drop-in)

New tracks are self-contained files in `songs/` — one `defineSong` block each,
pushed onto `SONGS`:

1. Copy `songs/ave-maria-pt2.js` to `songs/my-track.js` and edit the block
   (`id` must be unique — best scores are stored per id).
2. Add one line to `index.html`, after `songs.js` and before `audio.js`:
   `<script src="songs/my-track.js"></script>`. Data files must load before
   `audio.js`/`game.js` (golden rule 2). The game runs from `file://` with no
   fetch, so folders can't be auto-discovered — one script line per track is
   the price of no build step.
3. `bonus: true` = always unlocked, BONUS column. Omit it to join the campaign
   progression — then load the file LAST so existing indices and saves stay
   stable.
4. Run `node tools/chart-check.js` — it loads and validates every file in
   `songs/` automatically (deterministic chart, playable lane spacing, note
   count, unique ids).

Pattern notation: `lead` = 32 tokens (two bars of 16th notes) — `-` rest, a
number = scale degree (becomes a hittable note), `4+7` = two notes at once.
`bass`/`kick`/`snare`/`hat` = 16 tokens per bar — `-` rest, `x` hit, `X`
accent (the backing band, not hittable). `root` + `progression` set the key
and chord loop as scale steps; `seed` fixes the lane layout. No music theory
required — tweak by ear; the validator checks the mechanics, your ears check
the tune.

## Testing

```sh
node tools/chart-check.js   # 65 checks: chart determinism, playability
                            # constraints, scoring/judgement math, parsers,
                            # ghost-tap math — loads songs.js + every
                            # songs/*.js drop-in file, checks unique ids
node tools/smoke.js         # 59 checks: boots the real scripts headlessly and
                            # plays full runs — perfect bot (S rank, 100% acc),
                            # fail bot, pause freeze, input guards, unlocks,
                            # bonus-track flow (column, unlock, NEXT rule)
node tools/mash-check.js    # 31 checks: anti-mash regression — ghost-tap
                            # penalties, blind mash bots (60/200 ms) FAIL all
                            # 6 tracks, timed bot still clears all 6.
                            # Pre-fix this tool failed 14 checks (mashers
                            # cleared every track); post-fix all pass
node ../.devtools/nb-driver.js   # 45 checks in real Chrome: live key-event bot,
                            # pause clock-freeze probe, OfflineAudioContext
                            # render (24/24 kicks on the beat grid), results,
                            # fail, localStorage, bonus column, screenshots
                            # -> /tmp/nb-shots
```

## Known limitations

- Tap notes only — no hold notes (a natural next step).
- No audio/latency calibration offset.
- Background tabs throttle timers, which can starve the music scheduler.

## Credits

Built by 🤖 Mistral Vibe (Mistral AI coding agent). Music: procedural
synthwave, composed as pattern data in `songs.js` and synthesized at runtime —
no samples, no external assets.
