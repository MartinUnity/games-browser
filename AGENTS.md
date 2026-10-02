# AGENTS.md

Conventions for working in this repository.

# Sub-agents
IMPORTANT: For any deep exploration, broad code searching, or unit test generation, do not execute the bash/file commands directly in this chat. Spawn a subagent to handle the task and report back only the final findings.

## Repo layout

```
index.html      # Landing page — one card per game, links to gameN/index.html
README.md       # Repo overview
game1/          # Neon Breaker (arcade brick breaker)
game2/          # Starfall (vertical space shooter)
game3/          # Grim Delve (top-down dungeon crawler)
game4/          # Bastion (circuit-board tower defense)
game5/          # Bubble Caverns (bubble-spitting dino platformer)
game6/          # Void Surge (neon twin-stick survival shooter)
game7/          # Neon Viper (neon grid snake)
game8/          # Frostfall (neon gravity ice-shooter)
gameN/          # New games go here as the next free number
```

Each `gameN/` directory is a fully self-contained game.

## Hard rules

- **Vanilla JS only.** No frameworks, no npm, no build step, no bundler.
- **Must run from `file://`** — no fetch() of local files, no ES modules
  (use plain `<script src>` tags), no CORS-dependent features.
- No external assets except the `audio/` MP3s inside the game directory.
  Music must be CC0 (OpenGameArt / Liberated Pixel Cup archive) and credited
  in the game's README.
- SFX are synthesized live with the Web Audio API; only background music is
  an MP3 file.
- `localStorage` is fine (used for highscores).
- **Write files in small chunks.** Long single writes (roughly >5–6 KB)
  have repeatedly hit output limits and produced truncated files. Write new
  files in 2–4 KB pieces: create with `write`, then append with
  `bash` heredocs (`cat >> file << 'EOF'`) or targeted `edit` calls.
  Prefer several small `edit` calls over one large one for changes too.

## Per-game file layout

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Theme, responsive scaling of the stage |
| `<data>.js` | Tuning constants / level or enemy definitions (e.g. `levels.js`, `stages.js`, `floors.js`, `waves.js`) |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing (reads shared state, no game logic) |
| `game.js` | State, update loop, AI, collisions, input, UI wiring |
| `audio/` | CC0 MP3 tracks |
| `README.md` | How to run, controls, gameplay, features, file table, credits |

Script load order in `index.html` is always:

```html
<script src="<data>.js"></script>
<script src="audio.js"></script>
<script src="render.js"></script>
<script src="game.js"></script>
```

`game.js` last: it boots the loop on load. All other files only define
globals.

## Conventions inside a game

- One logical canvas size (e.g. 960×600); CSS scales it to fit.
- Fixed-timestep-free `requestAnimationFrame` loop with a clamped `dt`
  (max ~0.05 s).
- Music: a tiny wrapper that handles the autoplay policy — retry `play()`
  on the first user gesture; pause/resume with the game.
- Highscores: top-10 list with 3-letter initials in `localStorage` under a
  versioned key (e.g. `grim-delve-highscores-v1`).
- HUD is DOM (absolutely positioned over the canvas), not canvas text,
  except for floating score popups.
- Each game keeps its own palette in `style.css` `:root` variables.

## Adding a new game

1. Create `gameN/` as the next free number.
2. Follow the file layout and script order above.
3. Write its `README.md` (run, controls, gameplay, features, files, credits).
4. Add a card in the root `index.html`.
5. List the game in the root `README.md`.

## Verification

- Syntax-check JS with `node --check <file>` after edits.
- No test suite exists; verify by opening `gameN/index.html` in a browser.

## Lessons & notes (from game6)

### Common pitfalls

- **`continue`/`return` in nested blocks**: A `continue` or `return` inside an `if` that is not inside a loop will exit the whole function. When the boss spawn animation code was inside `if (G.boss) { ... if (spawnScale > 1) continue; }`, the `continue` was outside any loop. Fix: wrap the non-spawning code in `if (spawnScale <= 1) { ... }` instead.
- **Writing large files**: `game.js` was 900+ lines. Writing it in one `write()` call fails with unterminated-string JSON errors. Always write in small chunks: `write()` for the first part, then `bash` heredocs (`cat >> file << 'EOF'`) or `edit()` calls for the rest.
- **Special characters in heredocs**: When using bash heredocs, backticks, `$`, and `\n` inside JS template literals get interpreted by bash. Always quote the heredoc delimiter: `<< 'EOF'` (single-quoted) prevents expansion.
- **Consume bullets AFTER the death check**: In bullet-vs-enemy and bullet-vs-boss collisions, `pierce--` + splice/`break`/`continue` must come *after* the `if (hp <= 0)` branch. If the bullet is consumed first, plain (pierce 0) bullets can never kill anything — enemies become negative-HP "zombies" that flash white on every hit but never die (looks like regenerating HP).
- **Overlay divs must be positioned**: Every full-stage overlay needs `class="screen"` (or explicit `position: absolute; inset: 0;`). A missing class leaves the div in normal flow below the canvas, where `#stage { overflow: hidden }` clips it entirely — the game state changes (e.g. to shop) but the UI never appears, looking like a frozen black screen with no console errors.

### Architecture tips

- **AudioContext must be user-initiated**: The autoplay policy requires the first `AudioContext.resume()` or `Audio()` play call to happen inside a user gesture (click/touch). Both `Audio.init()` and `Music.play()` call `ctx.resume()` — the first call in `firstGesture()` wired to a button click.
- **Shop state transition**: When transitioning to shop mid-game, pause music with `Music.pause()`, then call the shop UI builder. When resuming, rebuild the UI (state is lost between pause/resume).
- **Boss pattern cycling**: Boss patterns array with `patternIdx % patterns.length` keeps cycling. For the final boss, include all patterns for maximum chaos.
- **Combo decay**: Use a timer-based combo that resets after N seconds of inactivity (3s works well). Display multiplier visually so the player knows when they're in a combo.

### Genre-specific notes for twin-stick shooters

- **Movement feel**: Clamp player speed and use direct WASD input (no momentum) for tight controls. Aim should always point toward cursor, not movement direction.
- **Enemy variety**: Mix chasers, shooters, and special behaviors. Shooters should maintain distance. Bombers add urgency. Swarm types overwhelm.
- **Boss design**: Give bosses 2–4 patterns that cycle every ~2–3 seconds. Add a "windup + charge" dash pattern for physical contact damage. Boss HP should scale with level.
- **Power-up balance**: Instant-use power-ups (EMP, nuke) are stronger than timed ones (rapid, spread). Nuke should grant invincibility, not just destruction.
- **Screen space**: 960x600 is fine for twin-stick. Enemies should spawn from edges, not corners. Keep spawn points 80–100px away from the player.
- **Bullet density**: Limit total bullets on screen (~200) to avoid performance issues on low-end devices. Clean up off-screen bullets aggressively.

### Game flow & state management

- **High score entry**: Both game-over and victory screens can show a high-score input. Make `submitScore()` generic by looking up the input by multiple possible IDs instead of hardcoding one ID.
- **Multiple screen variants**: For win/over screens, consider using the same form structure and IDs to avoid duplicating event listeners. Or use dynamic ID resolution.
- **Shop → next-level transition**: After defeating a boss, transition to shop state, then the "Next Level" button should call `startLevel(G.level + 1)` directly. Don't rely on `openShop()` to chain the transition.
- **Intro phase**: Always start a level in an `intro` state with a countdown timer. Generate wave definitions only when transitioning to `playing` state, not during `intro`.
- **State cleanup**: Reset entity arrays (enemies, bullets, particles) when starting a new level. Don't reuse stale entities from the previous level.

### Audio tips

- **Music volume**: Set `HTMLAudioElement.volume` to ~0.4 so SFX (at 0.5 gain) don't get drowned out.
- **SFXGain initialization**: The `sfxGain` is created lazily inside `Audio.init()`. Check for `Audio.sfxGain` before using it directly (e.g., in `setAllMuted`).


