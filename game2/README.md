# Starfall

A chiptune-flavoured vertical space shooter for the browser. Eight stages of
escalating enemy waves, a named boss at the end of every stage, power-ups,
combo scoring, screen-clearing bombs and a persistent highscore board.
No build step, no dependencies — open `index.html` and fly.

## Run

Just open `index.html` in any modern browser.

No server, no install, works offline. If you prefer a local server:

```sh
cd game2
python3 -m http.server 8080
# -> http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| Mouse / touch drag / `WASD` / arrows | Fly (auto-fire is always on) |
| `Space` / right-click / `BOMB` button | Bomb — clears enemy fire, damages everything |
| `P` or `Esc` | Pause / resume |
| `M` | Mute / unmute |
| House button (top-right) | Back to the game menu |

## Gameplay

- Fly your ship, auto-fire melts enemies. Each kill within 2.4 s of the last
  extends your **combo** (up to x5 score multiplier).
- You have 3 ships (max 5). Getting hit drops your weapon by one level and
  clears the screen of enemy fire.
- **Bombs** (start with 3, max 5) wipe enemy bullets and hit every enemy and
  the boss.
- **Enemy bullets can be shot down** for a small score bonus.

### Power-ups

| Letter | Effect |
|---|---|
| **P** | Weapon upgrade (4 levels: single, twin, tri, quad spread) |
| **S** | Shield bubble — 9 s of invulnerability |
| **R** | Rapid fire for 8 s |
| **B** | Extra bomb |
| **+** | Extra life |

Tanks always drop one; other enemies drop with ~13 % chance; bosses drop two.

## Stages

1. **First Contact** — drones learn to fear you
2. **Drone Swarm** — sheer numbers
3. **Crossfire** — weavers and gunners
4. **Heavy Metal** — tanks and elites arrive
5. **The Gauntlet** — everything, faster
6. **Elite Squad** — diamond-armed killers
7. **Storm Front** — dense and furious
8. **Final Assault** — and THE EMPEROR

Each stage ends with a boss (WARDEN, SPECTER, MANTIS, JUGGERNAUT, OBSIDIAN,
HYDRA, LEVIATHAN, THE EMPEROR) that cycles through aimed bursts, rotating
rings, fans and — from stage 4 on — twin spirals. The final boss is faster
and meaner. Clearing a stage pays a bonus; destroy the 8th boss to win.

## Features

- 8 hand-tuned stages, 6 enemy types, 4 boss bullet patterns
- 4 weapon levels, 5 power-ups, bombs, combo multiplier
- Parallax starfield, nebulae, particles, screen shake, bomb shockwaves
- Top-10 highscore board with initials (stored in `localStorage`)
- Real chiptune background music + jingles (CC0) with live-synthesized SFX

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure, HUD and menu overlays |
| `style.css` | Deep-space theme and responsive scaling |
| `stages.js` | Tuning constants, enemy/power-up defs, stage wave schedules |
| `audio.js` | Music player, procedural SFX, highscore storage |
| `render.js` | Canvas rendering (background, ship, enemies, boss, particles) |
| `game.js` | Game state, wave director, boss AI, collisions, input |
| `audio/` | CC0 chiptune tracks (MP3) |

## Credits

Background music: "NES Shooter Music (5 tracks, 3 jingles)" by **SketchyLogic**,
released as **CC0** (public domain) on the
[OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org/content/nes-shooter-music-5-tracks-3-jingles).
Attribution is optional but appreciated.
