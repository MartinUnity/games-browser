# Neon Flip

Gravity-flipping neon runner. Flip gravity with a tap, dodge obstacles, collect orbs, and reach the core.

## How to run

Open `game14/index.html` in a browser. No server needed — works from `file://`.

## Controls

| Input | Action |
|---|---|
| Space / Up / W / Click | Flip gravity |
| Escape | Pause / Resume |

## Gameplay

You control a glowing neon orb that auto-scrolls through obstacle courses. Press **Space**, **Up**, **W**, or **click/tap** to flip gravity — the orb will fall upward instead of downward. Navigate through platforms, gaps, spinning hazards, falling blocks, and narrowing corridors to reach the green goal line at the end of each level.

Collect golden orbs along the way for bonus points. Avoid collisions with obstacles or touching the floor/ceiling boundaries — either will destroy the orb and end your run.

## Scoring

| Source | Points |
|---|---|
| Orb collected | 50 |
| Pixel distance traveled | 1 per px |
| Level cleared | 500 |

## 8 levels

1. **WARMUP** — Gentle introduction with simple platforms and gaps
2. **ASCENT** — Tighter passages, more orbs to collect
3. **SPIN** — Rotating arm hazards appear
4. **NARROW** — Corridors squeeze you between walls
5. **RAIN** — Falling blocks rain down from above
6. **GAUNTLET** — Everything combined in a brutal run
7. **INFERNO** — Maximum density of every hazard type
8. **THE CORE** — The ultimate challenge. Clear it to win.

## Features

- Gravity-flipping mechanic with smooth physics
- 8 hand-crafted levels of increasing difficulty
- Spinning arms, falling blocks, corridors, gaps, and platforms
- Trail rendering with glow effects
- Particle system for flips, collections, and death
- Screen shake and flash on impacts
- Top-10 high score list with 3-letter initials
- Shared CC0 music tracks (menu, dungeon)
- Synthesized SFX (flip, grab, hurt, die, reach, win)
- Responsive 16:10 canvas scaling
- Pause overlay with resume/menu

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD, menu overlays, script tags |
| `style.css` | Neon theme, responsive stage, screen overlays |
| `levels.js` | CFG constants + 8 level definitions |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing (bg, obstacles, player, particles) |
| `game.js` | State machine, physics, collisions, input, UI |

## Credits

- Music: `menu.mp3`, `dungeon.mp3` from [assets/audio/](../assets/audio/) (CC0)
- All code and visuals: original
