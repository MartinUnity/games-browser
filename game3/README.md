# Grim Delve

A dark-fantasy top-down dungeon crawler for the browser. Ten floors of
escalating waves, a named boss at the bottom of every floor, a crypt shop
between floors, gem currency, combo scoring and a persistent highscore board.
No build step, no dependencies — open `index.html` and descend.

## Run

Just open `index.html` in any modern browser.

No server, no install, works offline. If you prefer a local server:

```sh
cd game3
python3 -m http.server 8080
# -> http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| `WASD` / arrows / touch drag | Move (virtual joystick on touch) |
| Mouse | Aim |
| Click / hold / `Space` / touch | Fire bolts |
| `P` or `Esc` | Pause / resume |
| `M` | Mute / unmute |
| House button (top-right) | Back to the game menu |

On touch devices the crossbow auto-aims at the nearest foe while you drag.

## Gameplay

- Clear the waves on each floor, then face its boss. Killing the boss opens
  the **stairs** — walk into the portal to descend.
- Kills within 2.5 s of each other build a **combo** (up to x5 score
  multiplier). Getting hit resets it.
- You start with 3 lives (max 5). Dying reopens the same floor with full
  health; your score, gems and upgrades are kept.
- Enemies drop **gems (◆)**, which are spent in the **Crypt Merchant** shop
  between floors.

### Shop upgrades

| Icon | Name | Effect |
|---|---|---|
| † | Honed Bolts | +15% bolt damage (5 levels) |
| » | Swift Draw | +12% fire rate (4 levels) |
| ❖ | Boots of Haste | +8% move speed (4 levels) |
| ♥ | Iron Heart | +25 max HP and +25 HP (4 levels) |
| ≡ | Piercing Shot | Bolts pierce +1 enemy (3 levels) |
| ✚ | Second Wind | +1 life (2 levels) |
| ⚗ | Healing Draught | Restore 50% HP (repeatable) |

## Floors

1. **The Damp Dark** — GRUB LORD
2. **Goblin Warrens** — CRYPT WARDEN
3. **Bone Gallery** — BONE COLLOSSUS
4. **Mire of Whispers** — SWAMP MATRON
5. **The Crypt** — DARK KNIGHT
6. **Halls of the Cult** — PLAGUE WITCH
7. **The Flesh Foundry** — FLESH GOLIATH
8. **Shadow Gallery** — SHADOW FIEND
9. **Gargoyle Watch** — DREAD GARGOYLE
10. **The Lich's Throne** — THE LICH KING

Six enemy types roam the floors: goblins (chasing), bats (erratic flyers),
skeletons (ranged duellists), slimes (slow tanks), cultists (fan volleys) and
wraiths (telegraphed dashing ghosts). Each floor is a fresh randomised layout
of stone pillars. Bosses cycle through **aimed**, **ring**, **spiral** and
**dash** patterns depending on which lord you face; the Lich King uses all
four. Destroy the 10th boss to win.

## Features

- 10 hand-tuned floors, 6 enemy types, 10 named bosses, 4 boss bullet patterns
- 7 shop upgrades bought with gem currency, combo multiplier, pillar cover
- Pre-rendered stone dungeon, flickering torches, spawn telegraphs,
  screen shake, particles, vignette
- Top-10 highscore board with initials (stored in `localStorage`)
- CC0 dungeon music (menu / dungeon / boss) with live-synthesized Web Audio SFX

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure, HUD and menu overlays |
| `style.css` | Dungeon theme and responsive scaling |
| `floors.js` | Tuning constants, enemy/boss defs, floor pools, upgrades |
| `audio.js` | Music player, procedural SFX, highscore storage |
| `render.js` | Canvas rendering (dungeon, torches, combatants, particles) |
| `game.js` | Game state, wave director, boss AI, collisions, shop, input |
| `../assets/audio/` | CC0 dungeon tracks (MP3, shared) |

## Credits

Background music from the
[OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org),
all released as **CC0** (public domain):

- Menu — "Dark Shrine Loop" by **qubodup**
- Dungeon — "Chip Bit Danger" by **Sudocolon**
- Boss — "Kuno Boss" by **Mopz**

Attribution is optional but appreciated.
