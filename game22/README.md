# Neon Rink (game22)

Neon air hockey — one mallet, one puck, two nets and a clock. Beat nine rivals in
ladder order without dropping the ring; each rink carries its own quirk
(currents, slick ice, a twin-guard programme, a centre tractor, needle-thin mallets)
and the last one is a boss. Or duel a friend over one keyboard.

## How to run

Open `game22/index.html` in a browser — `file://` works, no server, no build step.

## Controls

| Action | Solo | Versus (one keyboard) |
|---|---|---|
| Move mallet | mouse (or `WASD`) | P1 `WASD` · P2 arrow keys |
| Pause | `P` / `Esc` | same |
| Mute | `M` | same |
| Menu / retry / resume | on-screen buttons | same |

You only ever control the mallet on **your** half of the ice. Crossing the
blue line is a denial — the mallet is pushed back, with a scrape of the boards.

## Gameplay

- **Strike, don't cradle.** The puck keeps whatever speed the last hit left it
  (with ice friction bleeding it off); a fast, square hit is worth far more than
  a nudge. The harder the last strike, the bigger the "RIPPER" bonus.
- **The clock decides a stale match.** Each match has a goal *race* (first to
  n) and a clock. Run out of time level and the rink goes to **golden goal** —
  next goal takes the ring. Two scoreless overtime periods hands the ring to the
  rival.
- **Rallies are worth it.** Goals within eight seconds of each other keep a
  streak alive and stack a rally bonus; goal margin, seconds left and a shutout
  all score at match clear. Scoring multiplier ramps with the ladder.
- **Own goals count.** Deflecting the puck into your own net is legal, and
  occasionally necessary.
- Perks are drawn on the ice and listed in the intro card, so you can read the
  rink before the faceoff whistle.

| Rival | Quirk |
|---|---|
| 1 FIRST SHIFT | slow, wild shots |
| 2 CROSSWIND | ice current pushes right |
| 3 TWIN PROTOCOL | strike + guard mallets |
| 4 SLICK CIRCUIT | low-friction ice, long slides |
| 5 THE MAW | heavy mallet, brute hits |
| 6 VORTEX RING | centre tractor pulls the puck |
| 7 SWITCHBACK | current flips every 12 s |
| 8 NEEDLEWORK | needle-thin, dead-eye aim |
| 9 THE CORE | boss, twin guard, fast |

## Files

| File | What it holds |
|---|---|
| `index.html` | Page shell, HUD, menu / intro / match-clear / pause / over / win overlays, script tags |
| `style.css` | Ice-blue palette, responsive 1.6:1 stage, DOM HUD |
| `rivals.js` | `CFG` tuning + rink geometry, the nine-rival ladder, quirk text, seeded random |
| `audio.js` | Shared MP3 music wrapper, synthesized Web Audio SFX, top-10 highscore storage |
| `render.js` | All canvas drawing — ice, boards, nets, posts, perk effects, mallets, puck trail, particles, banners |
| `game.js` | State machine, faceoffs, mallet control, rival AI, puck physics, collisions, goals, clock, overtime, scoring |

Script order in `index.html` is `rivals.js → audio.js → render.js → game.js`
(`game.js` boots the loop on load).

## Notable bits

- Single 960×600 logical canvas; `requestAnimationFrame` with `dt` clamped to
  50 ms, puck stepped in substeps (`STEP_PX`) so a fast puck can't tunnel the
  boards, and speed capped at `PUCK_MAX_SPEED`.
- Continuous mallet motion: desired velocity is approached with a per-second
  error fraction (`P_STEER` for the player, `AI_STEER` for rivals) rather than a
  velocity snap, so the mallets glide.
- Mallet→puck collisions transfer part of the mallet's own velocity
  (`MALLET_PUSH`) plus a strike boost from mallet speed — hitting *through* the
  puck is the right answer.
- Nets are real: a goal is only a goal once the puck clears the mouth line, and
  the mouth corners are circle posts that ping the puck.
- Rival AI splits into a guard (stands on the line, plays the goal-side angle of
  the puck) and a striker (skates behind the puck and pushes it at the far net),
  with per-rival speed, reaction time and aim scatter.
- Versus shares the whole match machine: two human mallets, no rival, first to
  `VERSUS_GOALS`.

## Credits

| Asset | Source |
|---|---|
| `../assets/audio/menu.mp3` | CC0 music, shared from the repo's `assets/audio/` (OpenGameArt / Liberated Pixel Cup archive) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (same shared archive) |
| `../assets/audio/boss.mp3` | CC0 boss music, used for rival 9 |

All sound effects (whistles, board pings, post pings, goal buzzers, ice scrape,
mallet clacks) are synthesized live with Web Audio. No other external assets.
