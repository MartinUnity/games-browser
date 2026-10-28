# Neon Bomber (game19)

Neon grid bomber — plant bombs, blast the crates, wipe out the hostiles and step through the exit. Nine grids, chain reactions, five power-ups, and a Core Warden waiting at the end. Or grab a friend: **2-player versus** on one keyboard, last bomber standing takes the round.

## Run

Open `game19/index.html` directly from the filesystem (`file://`) or serve the repo over HTTP. No build step, no dependencies — vanilla JS only.

## Controls

**1 player**

| Input | Action |
|---|---|
| WASD / arrows | move one cell at a time (hold to keep walking) |
| SPACE / X | plant a bomb on the cell you are standing on |
| P / Esc | pause |
| M | toggle mute |

**2 players (versus)**

| Input | Player 1 | Player 2 |
|---|---|---|
| move | W A S D | arrow keys |
| plant bomb | SPACE / X | ENTER / Numpad 0 / right Shift |
| pause / mute | P or Esc / M | — |

Click / touch on the menu buttons also unlocks audio autoplay.

## Gameplay

### Solo

- You are the cyan bomber in a 15×13 arena. Every grid is seeded, so a retry after dying rebuilds the same layout.
- **Bombs** burn for 2.2 s, then throw a cross-shaped blast `FIRE` cells in each direction. Blasts stop at hard walls and are absorbed by the first crate they hit.
- **Crates** hide the exit and power-ups. Blast them for points; roughly one in three drops a pickup.
- **Chain reactions** — a blast that touches another bomb lights it immediately. Each link raises the chain counter, which multiplies crate and hostile scores.
- **The exit** is buried under a crate far from your spawn. It only opens once every hostile on the grid is dead (and the Core Warden is scrap). Step on it to clear the grid.
- **Hostiles:**
  - **DRIFTER** (cyan) — wanders the open lanes, turns at random
  - **HUNTER** (pink) — BFS-paths straight to you
  - **PHANTOM** (violet) — paths to you *through* crates
- **Power-ups:** `BOMB` (+1 simultaneous bomb), `FIRE` (+1 blast range), `SPEED` (+18% move speed), `SHIELD` (absorbs one hit, 12 s), `LIFE` (+1 life).
- **Core Warden** (grid 9) — a floating 2×2 core that ignores walls, homes in on you, and spawns minions every 6.5 s. Blasts hurt it; it takes 12 hits.
- Dying costs a life and resets your loadout to base (classic bomber rules). Three lives, extra life at 10,000 points.
- Clear all nine grids for the win screen.

### Versus (2 players)

- Both bombers start in opposite corners of a **mirrored arena** — every crate is reflected through the centre, so neither side gets better cover. The layout is re-seeded each round.
- Each bomber has their own loadout, their own bomb count and their own bomb colour (cyan / pink). Blasts hurt **everyone**, including the bomber who planted them.
- **Hostiles stay in** as shared chaos: 2 at round 1, one more every second round (max 4). Hunters and phantoms chase whichever bomber is nearest.
- A round ends when one bomber is left standing. **First to 3 rounds** takes the match. A double KO awards nothing and the round is replayed.
- `LIFE` pickups become a 6-second shield in versus, since there are no spare lives.
- No exit and no score entry in versus — the win screen shows the round tally.

## Scoring

| Event | Points |
|---|---|
| crate destroyed | 10 × (1 + chain) |
| DRIFTER / HUNTER / PHANTOM | 100 / 200 / 300 × (1 + chain) |
| power-up picked up | 50 |
| Core Warden destroyed | 3000 |
| grid cleared | +1000, plus +10 per second under par |
| all nine grids | +5000 |

Highscores (solo): top 10, 3-letter initials, `localStorage` key `neon-bomber-highscores-v1`.

## Features

- 960×600 logical canvas, CSS-scaled stage
- 9 seeded solo grids with rising crate density, hostile mix and pace
- 2-player versus: mirrored arena, per-player loadouts and bomb colours, best-of-5 rounds
- grid-stepped movement with smooth interpolation, bomb-blocking and step-off-your-own-bomb rules
- cross-blast propagation with crate absorption and bomb chain reactions
- BFS hostile AI (hunters path around crates, phantoms path through them, both target the nearest bomber)
- floating boss with contact damage, minion spawns and blast-hit cooldown
- five power-ups, shield absorption, extra life at 10k, par-time clear bonus
- DOM HUD (score, best, grid/round, lives/wins) plus canvas loadout panels per mode
- pause, game-over and win overlays with highscore entry (solo)
- layered explosion SFX (lowpass-swept noise body + sub thump) for bombs, chains and the boss
- shared CC0 MP3 soundtrack (menu, gameplay, boss), mixed low (0.10) so the blasts sit on top

## Files

| File | Purpose |
|---|---|
| `index.html` | page shell, HUD, menu/intro/pause/game-over/win overlays, script tags |
| `style.css` | neon theme, responsive stage scaling |
| `grids.js` | tuning constants, tile codes, grid table, enemy and power-up definitions |
| `audio.js` | MP3 music wrapper, synthesized SFX, highscore storage |
| `render.js` | all canvas drawing (arena, crates, bombs, blasts, hostiles, boss, panels) |
| `game.js` | state, update loop, grid movement, bombs, blasts, hostile AI, boss, versus rounds, input, UI wiring |

## Credits

| Asset | Source |
|---|---|
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |
| `../assets/audio/boss.mp3` | CC0 boss music (shared, grid 9) |

All SFX are synthesized live with Web Audio. Music is CC0 from the OpenGameArt / Liberated Pixel Cup archive.
