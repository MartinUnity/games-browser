# Neon Lander (game20)

Neon lunar lander — pilot your ship through nine landing sites. Manage fuel, fight gravity and wind, and touch down soft on every pad. One wrong tilt and you're scrap.

## Run

Open `game20/index.html` directly from the filesystem (`file://`) or serve the repo over HTTP. No build step, no dependencies — vanilla JS only.

## Controls

| Input | Action |
|---|---|
| A / D or ← / → | rotate the ship (counter-clockwise / clockwise) |
| W / ↑ / SPACE | fire the main engine (thrust) |
| P / Esc | pause |
| M | toggle mute |
| click / touch | start, retry, menu buttons (also unlocks audio autoplay) |

## Gameplay

- You pilot a neon lander from the top of the screen. **Gravity** pulls you down; **thrust** pushes opposite to where the ship points.
- **Landing pads** are flat glowing platforms. Touch down with:
  - vertical speed ≤ 75 m/s
  - horizontal speed ≤ 38 m/s
  - tilt ≤ 15° from vertical
- Miss any of those and you **crash** — lose a ship and retry the site.
- **Fuel** is limited. Thrusting burns fuel; grab floating **fuel canisters** (+35) to top up.
- **Wind** pushes you sideways on some sites. Later sites have **moving pads** that drift horizontally.
- Land on **all pads** on a site to clear it (most sites have one pad; some have two).
- Three ships, extra ship at 10,000 points. Clear all nine sites for the win screen.

### Sites

| # | Name | Quirk |
|---|---|---|
| 1 | FIRST TOUCHDOWN | Gentle gravity, wide pad |
| 2 | STABLE APPROACH | Light crosswind, two pads |
| 3 | GALE FORCE | Strong wind, narrow pad |
| 4 | LOW GRAVITY | Moon gravity, floaty, two pads |
| 5 | HEAVY WORLD | High gravity, tight pad |
| 6 | CANYON RUN | Deep canyon, precision landing |
| 7 | DRIFTING PADS | Moving platforms |
| 8 | FUEL CRISIS | Low fuel, find canisters |
| 9 | THE FINAL APPROACH | Boss — moving pad, gale wind |

## Scoring

| Event | Points |
|---|---|
| safe touchdown | 1000 |
| fuel remaining | +10 per unit |
| softness bonus | up to +500 (gentler = more) |
| under par | +10 per second |
| fuel canister | 150 |
| site cleared | +1000, plus +10 per second under par |
| all nine sites | +5000 |

Highscores: top 10, 3-letter initials, `localStorage` key `neon-lander-highscores-v1`.

## Features

- 960×600 logical canvas, CSS-scaled stage
- Full physics simulation: gravity, thrust vectoring, angular momentum, wind, air resistance
- Procedurally generated terrain (seeded sine-wave hills) with flattened landing pads
- 9 sites with rising difficulty: varied gravity, wind, moving pads, fuel scarcity
- Fuel management with floating canister pickups and low-fuel warning
- Real-time telemetry panel (vertical/horizontal speed, altitude, tilt, landing status)
- Velocity vector overlay, exhaust particles, crash/landing particle bursts
- Screen shake on crash, neon glow throughout
- DOM HUD (score, best, site, ships) plus canvas telemetry and mission panels
- Pause, game-over, and win overlays with highscore entry
- Continuous thrust rumble (Web Audio noise loop), synthesized SFX for all events
- Shared CC0 MP3 soundtrack (menu, gameplay, boss), mixed low so SFX sit on top

## Files

| File | Purpose |
|---|---|
| `index.html` | page shell, HUD, menu/intro/pause/game-over/win overlays, script tags |
| `style.css` | neon theme, responsive stage scaling |
| `levels.js` | tuning constants, 9-site table, seeded terrain generation |
| `audio.js` | MP3 music wrapper, synthesized SFX (incl. thrust loop), highscore storage |
| `render.js` | all canvas drawing (starfield, terrain, pads, ship, pickups, particles, panels) |
| `game.js` | state, physics, update loop, collision, input, UI wiring |

## Credits

| Asset | Source |
|---|---|
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |
| `../assets/audio/boss.mp3` | CC0 boss music (shared, site 9) |

All SFX are synthesized live with Web Audio. Music is CC0 from the OpenGameArt / Liberated Pixel Cup archive.
