# Neon Sentinel (game21)

Neon missile-command defense — warheads rain on your six cities. Aim with the mouse, fire interceptors from three batteries, and blast everything out of the sky before the frontier falls.

## Run

Open `game21/index.html` directly from the filesystem (`file://`) or serve the repo over HTTP. No build step, no dependencies — vanilla JS only.

## Controls

| Input | Action |
|---|---|
| mouse | aim the crosshair |
| left click | launch an interceptor (fires from the closest battery with ammo) |
| X / C or right click | smart bomb — screen-clearing blast (1 per wave) |
| P / Esc | pause |
| M | toggle mute |
| click / touch | start, retry, menu buttons (also unlocks audio autoplay) |

## Gameplay

- **Six cities** and **three batteries** sit on the ground line. You lose when a wave ends with **zero cities** standing.
- **Click** to launch an interceptor that flies to your crosshair and detonates into an expanding blast — any warhead caught in a blast is destroyed.
- **Warheads** fall toward your cities and batteries, leaving glowing trails. **MIRVs** split into 2–3 independent warheads mid-fall.
- **Seekers** (gold smart bombs) actively dodge your interceptors — trap them with overlapping blasts or spend a smart bomb.
- Each battery holds **10 interceptors per wave**; destroyed batteries stay down.
- **Smart bombs** (1 per wave) wipe every airborne warhead, regardless of dodging.
- Wave 9 is the **Core Carrier**: a shielded satellite that drifts across the sky dropping warheads. Put 12 blasts into it while defending the ground.
- After every **two cleared waves**, engineers rebuild one lost city (needs at least one city standing).

### Waves

| # | Name | Quirk |
|---|---|---|
| 1 | FIRST CONTACT | Slow warheads, light salvo |
| 2 | PICKING UP | More warheads, faster fall |
| 3 | MIRV RAIN | Splitting warheads |
| 4 | THE SEEKERS | Smart bombs dodge your blasts |
| 5 | CROSSFIRE | Dense salvos, fast fall |
| 6 | SEEKER STORM | More seekers, tighter timing |
| 7 | FIRESTORM | Heavy MIRV rain, fast salvos |
| 8 | THE GAUNTLET | Everything at once |
| 9 | THE CORE CARRIER | Boss — carrier drops warheads |

## Scoring

| Event | Points |
|---|---|
| warhead destroyed | 25 × mult |
| MIRV destroyed | 50 × mult |
| seeker destroyed | 125 × mult |
| Core Carrier destroyed | 2000 × mult |
| unused interceptor (wave clear) | 5 × mult |
| city standing (wave clear) | 100 × mult |
| all nine waves | +5000 |

The multiplier ramps every two waves: ×1, ×1, ×2, ×2, ×3, ×3, ×4, ×4, ×5 (boss wave 9).

Highscores: top 10, 3-letter initials, `localStorage` key `neon-sentinel-highscores-v1`.

## Features

- 960×600 logical canvas, CSS-scaled stage
- Mouse-aimed interceptors with flight-time and expanding/contracting blast spheres
- Enemy trail rendering, MIRV splitting, blast-dodging seekers
- Boss carrier with HP bar, drift pattern, and warhead drops
- Per-wave ammo economy and one smart bomb per wave
- Wave-clear bonus tally (interceptors + cities) and city rebuilding
- Screen shake, particle bursts, score popups, neon glow throughout
- DOM HUD (score, best, wave, multiplier) plus in-canvas wave banner
- Pause, game-over, and win overlays with highscore entry
- Synthesized SFX for launches, pops, city hits, and the smart bomb
- Shared CC0 MP3 soundtrack (menu, gameplay, boss), mixed low so SFX sit on top

## Files

| File | Purpose |
|---|---|
| `index.html` | page shell, HUD, menu/intro/wave-clear/pause/game-over/win overlays, script tags |
| `style.css` | neon theme, responsive stage scaling |
| `waves.js` | tuning constants, 9-wave table, battery/city layout |
| `audio.js` | MP3 music wrapper, synthesized SFX, highscore storage |
| `render.js` | all canvas drawing (starfield, ground, cities, batteries, entities, blasts, crosshair) |
| `game.js` | state, update loop, spawning, collisions, input, UI wiring |

## Credits

| Asset | Source |
|---|---|
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |
| `../assets/audio/boss.mp3` | CC0 boss music (shared, wave 9) |

All SFX are synthesized live with Web Audio. Music is CC0 from the OpenGameArt / Liberated Pixel Cup archive.
