# Rift Runner

A neon side-scrolling cave flyer. Hold thrust, fight gravity, burn fuel,
blast drones and crystals, and skim six procedurally generated rift canyons.

## How to run

Open `game9/index.html` directly in a modern browser (`file://` works).

## Controls

| Input | Action |
|---|---|
| Hold `Up` / `W` / `X` / `Space` | Thrust upward |
| Touch / drag on the canvas | Thrust |
| `P` / `Esc` | Pause |
| `M` | Mute |

The blaster fires automatically toward the canyon ahead.

## Gameplay

- Six sectors. Each canyon is generated from a fixed seed per sector.
- Gravity constantly pulls the craft down; thrust burns fuel.
- Fuel cells restore fuel; running out ends the flight.
- Crystals score points when blasted; drones patrol the canyon.
- Collect checkpoints so a crash respawns deep in the canyon, not at the start.
- Combo multiplier rises with consecutive kills, decays after 3 seconds of inactivity.
- Between sectors you spend relics in the Hangar shop on permanent upgrades:
  thrust, tank capacity, blaster power, shield generator, magnet range, score
  multiplier, extra life.
- Sector 6 contains the Rift Warden boss with cycling bullet patterns.

## Features

- Procedural canyon generation with a guaranteed minimum passable gap.
- Combo scoring with multiplier display.
- Fuel management with low-fuel warning and fuel pickups.
- Shield charges as an extra damage buffer.
- Checkpoint respawn system.
- Persistent top-10 high scores via `localStorage`.
- Fully synthesized Web Audio SFX; CC0 background music.
- Responsive canvas scaling; touch input supported.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD, menu overlays, script tags |
| `style.css` | Neon theme, HUD, shop, responsive stage scaling |
| `sectors.js` | Tuning constants, sector definitions, shop, drone types, canyon generation |
| `audio.js` | Music playback, Web Audio SFX, high score storage |
| `render.js` | All canvas drawing |
| `game.js` | State, physics, collisions, drones, boss, shop, input, UI wiring |
| `../assets/audio/` | CC0 MP3 tracks (shared) |

## Audio credits

CC0 music from the OpenGameArt / Liberated Pixel Cup archive. SFX are
synthesized live with the Web Audio API.
