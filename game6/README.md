# Void Surge

A neon twin-stick survival shooter with 10 levels, boss fights, a gem shop, and power-ups.

## How to run

Open `game6/index.html` in a modern browser. No server needed — runs from `file://`.

## Controls

| Input | Action |
|---|---|
| **WASD / Arrow keys** | Move ship |
| **Mouse cursor** | Aim direction |
| **Left click / Space** | Hold to fire |
| **P / Esc** | Pause |
| **M** | Mute/unmute |
| **Touch (mobile)** | Drag to move &amp; auto-fire |

## Gameplay

You pilot a ship through **10 levels** of increasingly difficult alien waves. Each level has 3–5 waves of enemies, followed by a boss fight. Between levels you visit the **Void Crypt** shop to spend gems on permanent upgrades.

### Power-ups

Dropped randomly by killed enemies:

| Power-up | Effect |
|---|---|
| **Shield** `◇` | Absorbs one hit |
| **Rapid** `⚡` | 2x fire rate for 8 seconds |
| **Spread** `✻` | 3-way spread shot for 8 seconds |
| **Homing** `⏎` | Bullets home in on enemies for 8 seconds |
| **EMP** `◎` | Instantly destroys all enemies and bullets on screen |
| **Nuke** `⚡` | Destroys all enemies and bullets; 5 s of invincibility |

### Shop upgrades (between levels)

| Upgrade | Effect |
|---|---|
| **Overclocked Bolts** † | +15% bullet damage (max 6) |
| **Rapid Fire** » | +12% fire rate (max 5) |
| **Thruster Boost** ❄ | +8% move speed (max 5) |
| **Hull Reinforcement** ♥ | +25 max HP, +25 HP (max 5) |
| **Phase Rounds** ⟞ | Bullets pierce +1 enemy (max 4) |
| **Spare Core** ✦ | +1 life (max 2) |
| **Emergency Repair** ⚕ | Restore 50% HP (repeatable) |

### Enemies

| Type | Behavior |
|---|---|
| **Drifter** | Slow, direct chase |
| **Blitzer** | Fast, erratic wobble |
| **Turret** | Holds distance, fires aimed shots |
| **Bruiser** | Slow tank with high HP |
| **Bomber** | Rushes in, explodes on contact |
| **Shooter** | Circles at range, 3-way burst |
| **Swarm** | Tiny, fast, numerous |

### Bosses

Each level ends with a unique boss that cycles through attack patterns:

1. **SENTINEL-1** — Aimed bursts
2. **RAVEN-X** — Aimed + 360 rings
3. **OBSIDIAN Golem** — Rings + aimed
4. **VOID REAPER** — Spiral + aimed
5. **PRISM CORE** — Ring + spiral + aimed
6. **NEBULA WRAITH** — Spiral + ring + charge
7. **CHRONOS TITAN** — Ring + spiral + aimed + charge
8. **VOID MOTHER** — Spiral + aimed + ring + charge
9. **THE SINGULARITY** — Ring + spiral + aimed + charge
10. **VOID OVERLORD** — All patterns combined

## Scoring

- Kill enemies for points (combo multiplier for fast kills)
- Bosses award gold gems on death
- Surviving all 10 levels awards up to 500 bonus points based on remaining HP
- Top 10 highscores saved in localStorage

## Features

- 10 levels with escalating difficulty
- 7 enemy types with distinct AI behaviors
- 10 unique boss fights with multi-pattern attacks
- Persistent upgrade shop between levels
- 6 power-up types (shield, rapid, spread, homing, EMP, nuke)
- Combo scoring system
- Touch support for mobile
- Synthesized SFX (Web Audio API)
- CC0 licensed background music
- DPR-aware canvas rendering
- Screen shake & particle effects

## File table

| File | Purpose |
|---|---|
| `index.html` | Page shell, inline theme/HUD/shop styling, menus, overlays, script tags |
| `waves.js` | CFG constants, enemy types, boss types, wave pools, shop upgrades, power-up types |
| `audio.js` | Music player, Web Audio SFX synthesis, highscores |
| `render.js` | All canvas drawing — player, enemies, boss, bullets, particles |
| `game.js` | Game state, update loop, AI, collisions, shop, input, boot |
| `audio/title.mp3` | CC0 menu music |
| `audio/urgent.mp3` | CC0 gameplay music |
| `audio/victory.mp3` | CC0 victory music |

## Credits

- **Music**: Dark Sci-Fi Audio Pack by SRG774 (CC0) — `title.mp3`, `urgent.mp3`, `victory.mp3`
  Source: https://opengameart.org/content/dark-sci-fi-audio-pack
