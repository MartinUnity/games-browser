# Bastion

A grid-based **tower defense** for the browser. Glitch swarms march down a
circuit-board road toward your reactor — pick from four tower types, upgrade
them, and hold the core through twelve waves. No build step, no dependencies
— open `index.html` and defend.

## Run

Just open `index.html` in any modern browser.

No server, no install, works offline. If you prefer a local server:

```sh
cd games4
python3 -m http.server 8080
# -> http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| `1` / `2` / `3` / `4` or the bottom buttons | Choose a tower type to build |
| Mouse hover | Ghost preview with range circle (green = valid) |
| Click empty cell | Build the selected tower |
| Click a placed tower | Select it — upgrade or sell |
| `U` / `S` buttons in the panel | Upgrade (3 levels) / sell (70% refund) |
| `Space` / **CALL WAVE** button | Start the next wave (you call every wave) |
| Right-click / `Esc` | Cancel build mode / deselect |
| `P` | Pause / resume |
| `M` | Mute / unmute |
| House button (top-right) | Back to the game menu |

You can build and upgrade **mid-wave** — the build bar never closes.

## Gameplay

- Enemies spawn at the red portal and follow the single road to the core.
  If one reaches the core it deals damage and despawns; at **0 core HP** the
  run is over.
- Kill enemies for **gold (◈)** and score. Clearing a wave pays a gold bonus
  and score. Surviving with the core intact pays a final integrity bonus
  (`core HP × 100`).
- Score per kill scales with the wave number (×1.0 on wave 1 up to ×2.1 on
  wave 12).
- Top-10 highscore board with 3-letter initials, stored in `localStorage`
  (`bastion-highscores-v1`).

### Towers

| Key | Tower | Cost | Role |
|---|---|---|---|
| 1 | ◉ PULSE | ◈ 50 | Fast single-target rounds |
| 2 | ❄ FROST | ◈ 60 | Low damage, chills enemies (-45% speed) |
| 3 | ϟ TESLA | ◈ 90 | Lightning chains to 3 nearby foes |
| 4 | ○ MORTAR | ◈ 110 | Slow lobbed shells with area splash |

All towers have 3 levels: each level gives +45% damage, +7% range and a 10%
faster cooldown. Selling refunds 70% of everything spent on that tower.

### Enemies

| Foe | Behaviour |
|---|---|
| Mite | Tiny, fast, cheap — comes in swarms |
| Runner | Steady all-rounder |
| Speeder | Very fast, low HP |
| Tank | Slow, big HP, 2 core damage |
| Warden | Purple **shield ring** that must break first |
| HULK KING | Wave 9 boss |
| THE OVERSEER | Wave 12 final boss — replicates mites at 66% and 33% HP |

Enemy HP (and shields) scale +12% per wave.

## Waves

12 hand-tuned waves. Waves 9 and 12 are boss waves with the boss music track.
Wave 12 ends with THE OVERSEER, escorted by speeders and tanks.

## Features

- 4 tower types × 3 levels, upgrade/sell economy, player-paced waves
- 7 enemy types incl. shielded wardens and two named bosses (final boss
  replicates minions mid-fight)
- Chain lightning, slowing projectiles, lobs with splash, target = foe
  closest to the core
- Pre-rendered circuit-board map, animated road flow, pulsing core,
  lightning arcs, particles, floating gold popups, screen shake, vignette
- Top-10 highscore board with initials (stored in `localStorage`)
- CC0 music (menu / battle / boss) with live-synthesized Web Audio SFX

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure, HUD, build bar and menu overlays |
| `style.css` | Circuit theme and responsive scaling |
| `waves.js` | Tuning constants, tower/enemy defs, wave data, path |
| `audio.js` | Music player, procedural SFX, highscore storage |
| `render.js` | Canvas rendering (map, towers, enemies, effects) |
| `game.js` | Game state, wave director, targeting, input, UI wiring |
| `audio/` | CC0 music tracks (MP3) |

## Credits

Background music from the
[OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org),
all released as **CC0** (public domain):

- Menu — "Gem Popper Piano Tune" by **Mopz**
- Battle — "Tower Defense Theme 3" by **DST**
- Boss (waves 9 & 12) — "Determination" by **artisticdude**

Attribution is optional but appreciated.
