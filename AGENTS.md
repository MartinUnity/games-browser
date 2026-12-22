# games-browser — agent rules

games-browser is a collection of small browser games. Each game lives in its own `gameN/` folder, is written in vanilla JS with canvas + Web Audio, and needs no build step or server — just open the game's `index.html`. The source of truth for each game's design is its own `README.md`; this file holds only rules that are true in EVERY session. Everything else lives in the docs index at the bottom — read those on demand.

## Golden Rules (invariants — each exists because of a real bug)

1. **Vanilla JS only.** No frameworks, npm, build step, or bundler. Every game must run from `file://` — no fetch() of local files, no ES modules, no CORS-dependent features. Plain `<script src>` tags only.

2. **Script load order is fixed.** In every game's `index.html`: `<data>.js` → `audio.js` → `render.js` → `game.js`. `game.js` last: it boots the loop on load. All other files only define globals.

3. **Overlay divs need `class="screen"`** (`position: absolute; inset: 0;`) — otherwise `#stage { overflow: hidden }` clips them and the UI silently never appears. (Learned building game6.)

4. **Pierce collisions:** consume the bullet (`pierce--` + splice/`break`) *after* the `if (hp <= 0)` branch; consuming first makes plain bullets unable to kill. (Learned building game6.)

5. **Audio: the first `AudioContext.resume()` / `Audio().play()` must happen inside a user gesture** — wire `firstGesture()` to a button click. Music volume ~0.22 so 0.5-gain SFX aren't drowned out; `sfxGain` is created lazily in `Audio.init()`, check before using it directly. (Learned building game6.)

6. **Level flow:** start each level in an `intro` countdown state; generate wave definitions only when entering `playing`; reset entity arrays per level. (Learned building game6.)

7. **Shop transitions:** `Music.pause()` before opening the shop UI; rebuild the UI on resume (state is lost). "Next Level" should call `startLevel(G.level + 1)` directly — don't chain via `openShop()`. (Learned building game6.)

8. **Bosses:** cycle a patterns array via `patternIdx % patterns.length` every 2–3 s; final boss includes all patterns; a windup+charge dash gives contact damage; HP scales with level. (Learned building game6.)

9. **Twin-stick feel:** clamped speed + direct WASD (no momentum), aim toward cursor; spawn from edges (not corners), 80–100 px from player; cap bullets ~200 and clean up off-screen; combo = timer reset after ~3 s inactivity, shown visually; instant-use power-ups (EMP, nuke) beat timed ones — nuke should grant invincibility, not just destruction. (Learned building game6.)

10. **Keep `submitScore()` generic** (look the input up by several possible IDs) so game-over and win screens can share one form. (Learned building game6.)

11. **`continue`/`return` inside an `if` that isn't inside a loop exits the whole function**; guard with `if (cond) { ... }` instead. (Learned building game6.)

12. **Overlays leak:** a state transition must hide *every* other overlay, not just show its own — a leftover transparent overlay with `pointer-events: none` still lets its children swallow clicks. Decorative `.hint` text needs `pointer-events: none` for the same reason. (Learned building game6.)

13. **Scaling canvas + DOM HUD together:** keep the canvas at its native size inside a fixed `960x600` `#ui` layer and `transform: scale(var(--ui-s))` that layer with `--ui-s = stage.clientWidth / 960`, recomputed on resize. `#stage` keeps `aspect-ratio` so the picture never stretches, and canvas coordinates stay 1:1 with the DOM overlay coordinates. (Learned building game6.)

14. **A global `keydown` calling `preventDefault()` on Enter kills Enter-activation of focused buttons** (Space survives because it activates on keyup). Let Enter through when `document.activeElement` is a BUTTON and skip the game's own Enter action then, or keyboard users cannot work the shop/continue buttons. (Learned building game6.)

15. **A boss that attacks the instant you step on his tile kills low-level players by accident** — make the endgame tile a "face him / walk away" gate instead. (Learned building game23.)

16. **Procedural maps need an explicit connectivity pass:** flood fill from the start, Dijkstra from each landmark to the nearest reachable tile, carve bridges or passes. Verify it over thousands of seeds, not by eye. (Learned building game23.)

17. **A status/toast element keeps its last text until something replaces it**, so a browser test that asserts "no message this time" must blank the element (and its `visible` class) before the action, then read it back — plus a state counter (e.g. `Object.keys(G.cavesSeen).length`) so the DOM read is not the only proof. (Learned building game23.)

18. **Model attribution:** the agent building each game must write what model was used into the game's `README.md` (Credits section) and, if applicable, the root `index.html` card byline. Format: `🤖 Model Name` or `🤖 ?` if unknown.
19. **Persistent controls sit above the overlay layer.** A full-stage `#overlay` (z-index 10) covers a topbar at z-index 6 — mouse users then cannot reach mute/pause/home while any screen is up. Give the topbar a higher z-index than `#overlay`, and keep canvas-drawn HUD read-outs out of corners occupied by fixed-size DOM controls (DOM chrome does not scale with the canvas, so no fixed canvas offset clears it at every stage size). (Learned building game25 — `.devtools/nb-driver.js` caught the overlay swallowing mute clicks; reverting the fix makes the driver fail.)
20. **Native globals can be shadowed.** A top-level `const Audio = {…}` shadows `window.Audio`, so `new Audio(url)` for the HTML audio element throws "Audio is not a constructor" — use `new window.Audio(url)` for the native constructor (repo convention since game2). (Learned building game24 — music never played; the throw fired on the first click.)
21. **Puzzle-grid layout comes from real data and is verified in a browser.** Reserve clue space from the actual clue counts (widest row/clue stack), not a per-size guess, and check every puzzle size in a browser driver — a `size * 36` clue-space guess rendered 10×10 at 200 px in the corner and 15×15 at 15 px in game24. (Learned building game24 — `.devtools/nn-verify.js` checks bounds + centering for all 12 puzzles.)
22. **Rhythm games need an anti-mash rule (ghost-tap penalty).** If presses with no note in the hit window are free, mashing all lane keys clears every chart blind: same-lane notes are ≥0.2 s apart and windows ±0.14 s, so any mash rate under ~5 Hz/lane lands a press inside every window and nothing punishes the extras. Empty presses must break combo, drain HP (scaled like misses) and count in the accuracy denominator; count-in and post-song presses stay free. A per-lane retrigger cooldown does NOT fix it — mash slower than the cooldown and every note is still hit — and can swallow legitimate close double-hits. (Learned building game25 — user cleared all 5 tracks mashing D+F+J+K blind; `game25/tools/mash-check.js` fails pre-fix with mash bots clearing every track, passes post-fix.)

**The earning rule.** This list is not authored upfront, it is EARNED. When the live system teaches you something the hard way (a bug, a silent misbehavior, a doc that lied), add a numbered invariant that would have prevented it. Never delete or weaken a rule because it looks obvious in hindsight. Never add a rule without citing the incident that created it. A rule without an incident is speculative cargo culting — leave the list short instead.

## Build / test / tools

| Command | What it does / when to run it |
|---|---|
| `node --check <file>` | Syntax-check JS after edits — run before committing |
| `game23/tools/smoke.js` | Headless smoke test for game23 — plays a whole run through the harness |
| `game23/tools/combat-sim.js` | Monte-Carlo balance probe for game23 — seeded, reproducible |
| `game23/tools/play.js` | Pathfinding playthrough bot for game23 — `--reach` proves connectivity |
| `.devtools/dq-driver.js` | Playwright driver for browser testing — drives real Chrome over `file://` and `http://` |
| `game25/tools/chart-check.js` | Chart + scoring-logic validator for game25 — 65 headless checks (determinism, playability, judgement math, ghost-tap math; loads songs.js + songs/*.js drop-ins, unique ids) |
| `game25/tools/smoke.js` | Headless full-run bot test for game25 — perfect/fail bots, pause freeze, input guards, bonus-track flow (59 checks) |
| `game25/tools/mash-check.js` | Anti-mash regression test for game25 — ghost-tap penalties, blind mash bots must fail all tracks, timed bot must clear them (31 checks) |
| `.devtools/nb-driver.js` | Playwright driver for game25 — real Chrome, live key-event bot, OfflineAudioContext music render, bonus column (45 checks) |

## The knowledge model

- The source of truth for each game's design is its own `README.md`. The root `README.md` and `index.html` are landing pages — they summarize, they don't define.
- `AGENTS.md` holds only invariants and conventions. State, findings, and history live in `BACKLOG.md`, `docs/notes.md`, and `docs/history/CHANGELOG.md`.
- Nothing is a fact about an external system until one of our own probes answered on the live thing; cite doc + evidence in `docs/notes.md`.
- Each game's `README.md` must credit the AI model used to build it (see Golden Rule 18).

## Versioning & commits

Default mode is **freeform**: plain commits, no tags, no changelog bookkeeping enforced by tooling. However, each game addition should have a clear commit message describing what was built.

- Never revert a change you did not make; preserve unrelated and unsaved work.
- When committing, use the format:
  ```
  git commit -m "Game N - <Name>: <brief description>

  Generated by Mistral Vibe.
  Co-Authored-By: Mistral Vibe <vibe@mistral.ai>"
  ```

## Testing

- Run `node --check <file>` after **any** JS source change.
- For game23 specifically, run the harnesses in `game23/tools/` after changes.
- The mutation rule and the evidence rule are owned by the personal layer (`~/.vibe/AGENTS.md` → `/home/martin/src/ai/agents-template/personal/AGENTS.md`): every bug fix ships assertions that FAIL against the pre-fix code, and "verified" only counts with the corresponding run in the transcript.
- Browser verification: open `gameN/index.html` in a browser. `.devtools/dq-driver.js` can drive real Chrome for automated pixel/DOM assertions.

## Where things live (read on demand)

| Doc | Read it when... |
|---|---|
| `BACKLOG.md` | before starting a task — numbered items + handovers, future game ideas |
| `docs/notes.md` | before trusting recall about ANY external-system fact |
| `docs/MODULES.md` | before touching a module — contracts, data shapes |
| `docs/history/CHANGELOG.md` | when asking "why does this rule exist" |
| `gameN/README.md` | before working on game N — its design is canonical there |

## Session protocol

- **Before starting a task:** read its `BACKLOG.md` row; before trusting a recalled fact about an external system, check `docs/notes.md`.
- **Ending a session:** append a handover to `BACKLOG.md` that includes a **suggested next game** (genre + one-line concept) in the Future Games section, so the next session has a starting point; new external-system findings go to `docs/notes.md` (dated, with the evidence cited); add entries to `docs/history/CHANGELOG.md` for significant changes.
- **Discipline:** never grow THIS file with state, findings or history — put them in the doc they belong to. A constitution that accumulates state stops being read and starts being skimmed.
- **Model attribution:** when building a new game, remember to write the model name in the game's `README.md` Credits section and the root `index.html` card byline.
