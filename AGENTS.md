# AGENTS.md

Conventions for working in this repository.

## Subagents

Spawn subagents to the extend it makes sense and can be done.

## Repo layout

```
index.html      # Landing page — one card per game, links to gameN/index.html
README.md       # Repo overview
gameN/          # Self-contained games (see table below)
assets/audio/   # Shared CC0 MP3 tracks (menu, dungeon, boss)
_deploy/        # Deploy config yaml
sync-to-pv.sh   # rsync-to-deployment script
```

| # | Game | Genre |
|---|---|---|
| 1 | Neon Breaker | brick breaker |
| 2 | Starfall | vertical space shooter |
| 3 | Grim Delve | top-down dungeon crawler |
| 4 | Bastion | tower defense |
| 5 | Bubble Caverns | dino platformer |
| 6 | Void Surge | twin-stick survival shooter |
| 7 | Neon Viper | grid snake |
| 8 | Frostfall | gravity ice-shooter |
| 9 | Rift Runner | canyon flyer |
| 10 | Neon Drift | thrust-and-fire asteroids |
| 11 | Hollow Pulse | bullet-hell dodging |
| 12 | Trajectory Strike | artillery-style shooter |
| 13 | Neon Tether | gravity-swing tether platformer |
| 14 | Neon Flip | gravity-flipping neon runner |
| 15 | Neon Frontier | neon territory-claiming grid (Qix-style) |
| 16 | Neon Pinball | neon arcade pinball |
| 17 | Neon Chomp | maze chomper (Pac-Man-style) |
| 18 | Neon Cascade | neon block-stacking well game (Tetris-style) |
| 19 | Neon Bomber | neon grid bomber (Bomberman-style, 2-player versus) |
| 20 | Neon Lander | neon lunar lander (physics, fuel, wind, moving pads) |
| 21 | Neon Sentinel | neon missile-command defense (interceptors, cities, MIRVs, seekers, boss carrier) |
| 22 | Neon Rink | neon air hockey (mallet/puck, nine-rival ladder, ice perks, golden goal, 2-player versus) |
| 23 | Dragon's Bane | open-world RPG (seeded tile world, turn-based combat, leveling, towns with inn + gear shop, tonics, caves, tiered monsters, scaling Dragon Lord boss) |

New games go here as the next free number.

## Hard rules

- **Vanilla JS only.** No frameworks, npm, build step, or bundler.
- **Must run from `file://`** — no fetch() of local files, no ES modules
  (plain `<script src>` tags), no CORS-dependent features.
- No external assets except MP3s in `audio/` inside the game directory, or
  the shared `assets/audio/` at the repo root (referenced as `../assets/audio/…`
  — works both from `file://` and over HTTP). Shared tracks currently:
  `menu.mp3`, `dungeon.mp3`, `boss.mp3` (used by games 3, 7–11, 13–15, 17–22;
  game11 uses `dungeon.mp3` for its gameplay loop). Music must be CC0
  (OpenGameArt / Liberated Pixel Cup archive), credited in the game's README.
  SFX are synthesized live (exception: game1 has fully procedural music, no MP3s).
- Prefer the shared `assets/audio/` for tracks that already exist there before
  adding a per-game copy.
- `localStorage` is fine (used for highscores).

## Per-game file layout

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Theme, responsive scaling of the stage (exception: game6 uses an inline `<style>` block) |
| `<data>.js` | Tuning constants / level definitions (`levels.js`, `stages.js`, `floors.js`, `waves.js`, `sectors.js`, `spells.js`, `rivals.js`, `world.js`, …) |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing (reads shared state, no game logic) |
| `game.js` | State, update loop, AI, collisions, input, UI wiring |
| `audio/` | Game-specific CC0 MP3 tracks (shared tracks live in `assets/audio/` at repo root instead) |
| `README.md` | How to run, controls, gameplay, features, file table, credits |

Script load order in `index.html` is always:

```html
<script src="<data>.js"></script>
<script src="audio.js"></script>
<script src="render.js"></script>
<script src="game.js"></script>
```

`game.js` last: it boots the loop on load. All other files only define globals.

## Conventions inside a game

- One logical canvas size (960×600 landscape; game2 is 600×800 portrait), CSS-scaled to fit.
- `requestAnimationFrame` loop with clamped `dt` (max ~0.05 s).
- Music: tiny wrapper handling the autoplay policy — retry `play()` on the
  first user gesture; pause/resume with the game.
- Highscores: top-10 list, 3-letter initials, `localStorage` under a versioned key (e.g. `grim-delve-highscores-v1`).
- HUD is DOM (absolutely positioned over the canvas), not canvas text, except floating score popups.
- Each game keeps its own palette in `style.css` `:root` variables.

## Adding a new game

1. Create `gameN/` as the next free number.
2. Follow the file layout and script order above.
3. Write its `README.md` (run, controls, gameplay, features, files, credits).
4. Add a card in the root `index.html`.
5. List the game in the root `README.md`.

## Verification

- Syntax-check JS with `node --check <file>` after edits.
- No test suite; verify by opening `gameN/index.html` in a browser.
- `game23/tools/` holds node dev harnesses for that game (not loaded by the
  game itself): `smoke.js` plays a whole run against stubbed DOM/canvas/
  localStorage, `combat-sim.js` Monte-Carlos the balance from the real
  `world.js` data, `play.js` is a slower walking bot. Run them from `game23/`.

## Lessons (learned building game6; details in `game6/`)

- Overlay divs need `class="screen"` (`position: absolute; inset: 0;`) — otherwise
  `#stage { overflow: hidden }` clips them and the UI silently never appears.
- Pierce collisions: consume the bullet (`pierce--` + splice/`break`) *after* the
  `if (hp <= 0)` branch; consuming first makes plain bullets unable to kill.
- Audio: the first `AudioContext.resume()` / `Audio().play()` must happen inside a
  user gesture — wire `firstGesture()` to a button click. Music volume ~0.22 so
  0.5-gain SFX aren't drowned out; `sfxGain` is created lazily in `Audio.init()`,
  check before using it directly.
- Level flow: start each level in an `intro` countdown state; generate wave
  definitions only when entering `playing`; reset entity arrays per level.
- Shop transitions: `Music.pause()` before opening the shop UI; rebuild the UI on
  resume (state is lost). "Next Level" should call `startLevel(G.level + 1)`
  directly — don't chain via `openShop()`.
- Bosses: cycle a patterns array via `patternIdx % patterns.length` every 2–3 s;
  final boss includes all patterns; a windup+charge dash gives contact damage;
  HP scales with level.
- Twin-stick feel: clamped speed + direct WASD (no momentum), aim toward cursor;
  spawn from edges (not corners), 80–100 px from player; cap bullets ~200 and
  clean up off-screen; combo = timer reset after ~3 s inactivity, shown
  visually; instant-use power-ups (EMP, nuke) beat timed ones — nuke should
  grant invincibility, not just destruction.
- Keep `submitScore()` generic (look the input up by several possible IDs) so
  game-over and win screens can share one form.
- `continue`/`return` inside an `if` that isn't inside a loop exits the whole
  function; guard with `if (cond) { ... }` instead.
