# AGENTS.md

Conventions for working in this repository.

## Repo layout

```
index.html      # Landing page — one card per game, links to gameN/index.html
README.md       # Repo overview
game1/          # Neon Breaker (arcade brick breaker)
game2/          # Starfall (vertical space shooter)
game3/          # Grim Delve (top-down dungeon crawler)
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
| `<data>.js` | Tuning constants / level or enemy definitions (e.g. `levels.js`, `stages.js`, `floors.js`) |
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
