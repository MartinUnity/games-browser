# Hollow Pulse

A neon **bullet-hell (danmaku)** dodge game: eight spell cards, graze scoring, and screen-clear bombs.

## How to run

Open `game11/index.html` in a modern browser. No server needed — runs from `file://`.

## Controls

| Input | Action |
|---|---|
| **Arrows / WASD** | Move (tiny hitbox, fast walk) |
| **B** | Bomb — clears every bullet (+50 each), brief invincibility |
| **P / Esc** | Pause |
| **M** | Mute/unmute |

## Gameplay

You pilot a pixel-thin dot through eight named spell cards. Survive each card's timer to **capture** it; bullets kill on touch, but skimming one within the graze ring scores **+20** without harm.

Capture bonus per card:

| Bonus | Points |
|---|---|
| Base (per card, ×card number) | 1000 × (card + 1) |
| No-miss bonus | +2000 |
| No-bomb bonus | +1000 |
| Bullet cleared by capture/bomb | +50 each |

You have **3 lives** (a hit costs one, bullets clear on death) and **3 bombs**. Losing all lives ends the run; capturing all 8 cards wins.

## Spell cards

1. **FIRST CONTACT** — aimed fans + slow rings
2. **TWIN SPIRAL** — counter-rotating spirals
3. **RINGFIRE WALL** — falling walls with gaps + rings
4. **CROSSFIRE** — wide aimed fans + orbiting halo
5. **SIEVE** — double-offset walls
6. **NEON BLOOM** — 5-arm spirals + 24-bullet rings
7. **LAST WALTZ** — orbit + fans + staggered walls
8. **HOLLOW PULSE** — everything, faster and denser

## Scoring

- Graze: +20 per bullet skimmed (each bullet grazes once)
- Capture bonuses above; top-10 highscores with initials in `localStorage`

## Features

- 8 spell cards with parametric emitter patterns (spiral, ring, aimed fan, gap wall, orbit)
- Tiny hitbox + visible graze ring
- Bomb/capture bullet clears, screen flash + shake
- No-miss / no-bomb capture bonuses ( Touhou-style)
- Synthesized SFX (Web Audio API), CC0 background music
- Responsive scaling to any screen

## File table

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays, script tags |
| `style.css` | Theme, responsive scaling of the stage |
| `spells.js` | CFG constants, 8 spell-card definitions |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing (starfield, boss, bullets, player) |
| `game.js` | State machine, emitters, collisions, input, boot |
| `../assets/audio/menu.mp3` | CC0 menu music (shared) |
| `../assets/audio/dungeon.mp3` | CC0 gameplay music (shared) |
| `../assets/audio/boss.mp3` | CC0 boss music (shared) |

## Credits

Background music from the
[OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org),
all released as **CC0** (public domain):

- Menu — "Dark Shrine Loop" by **qubodup**
- Gameplay — "Chip Bit Danger" by **Sudocolon**
- Boss — "Kuno Boss" by **Mopz**

Attribution is optional but appreciated.
