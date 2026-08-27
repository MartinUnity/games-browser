# Bubble Caverns

A bubble-spitting dino platformer in the spirit of 1980s arcade bubble
games: trap monsters in bubbles, float them into clusters, and pop them all
at once. Ten caves, each with its own layout, monster mix and theme.

## How to run

No build step, no server. Just open `game5/index.html` in a browser
(works from `file://`).

## Controls

| Key | Action |
|---|---|
| `←` `→` or `A` `D` | Run |
| `Space` / `W` / `↑` | Jump (fixed height) |
| `X` / `K` / `C` | Spit bubble |
| `P` | Pause |
| `M` | Mute |

## Gameplay

- **Trap & pop.** A bubble that touches a monster traps it. The bubble then
  floats up — land on it, or jump up through it, to pop it and score. A
  bubble that sticks to a platform or reaches the top of the cave pops on
  its own after a while, dropping the monster back where it was caught.
- **Kiss.** A bubble fired at point-blank range traps *and* pops instantly.
  Great for fast monsters.
- **Chain pops.** Popping a bubble also pops any bubble touching it. Kill
  counts double per extra monster: 1000 / 2000 / 4000 / 8000 … up to 64000,
  and each monster drops a juicier fruit bonus.
- **Depth.** Caves have a front and a back layer. Jumping in front of a back
  platform sticks you to it; walk off its edge to drop back to the front.
- **Items.** Defeated monsters drop fruit for bonus points. Power-ups float
  in from above:
  - **Green candy** — fast bubbles (higher speed, faster fire) for the rest of the cave.
  - **Yellow shoes** — running speed for 20 s.
  - **Heart** — freezes all monsters for 5 s; bump frozen ones to kill them,
    and it banishes the Skel.
- **Time.** Each cave has a clock. When it hits zero, **HURRY UP!** — every
  monster turns red and speeds up, and after ten seconds the **Skel**
  appears: invincible, and it homes in. Banish it with a heart or by dying
  and touching its ghost while you respawn-flicker.
- **Water & lightning.** In some caves, popping a blue balloon releases a
  flood of water that sweeps monsters away (they turn to point-diamonds),
  and ⚡ lightning bubbles drift down — pop one for a screen-wide bolt.
- **Lives.** 3 lives, extra lives at 30k / 100k / 400k. Top-10 highscores
  (with initials) are kept in `localStorage`.

### Caves

| # | Cave | Twist |
|---|---|---|
| 1 | Mossy Entrance | Four box-walkers, gentle climb |
| 2 | The Long Bar | Walkers split across a central ledge |
| 3 | Middle Ground | Back-layer platforms |
| 4 | First Flyers | Whale flyers arrive, bonus item drops early |
| 5 | The Flood | Water balloons — pop them to flood the floor |
| 6 | Rolling Stones | Rock-rollers join |
| 7 | Stoner Drop | Rollers march down from upper ledges + flyers |
| 8 | Kiss Alley | Single-tile ledges; shoes are biased in |
| 9 | Sky Fall | Monsters drop from above, a lightning bubble drifts in |
| 10 | The Loop | Holes in the floor — anything that falls loops back to the top |

### Monsters

| Monster | Behaviour |
|---|---|
| Box-walker | Walks, drops off edges, hops onto ledges |
| Whale | Bounces diagonally off walls |
| Pulpul | Pink bear, flies faster and homes on you |
| Rock-roller | Walks like a box-walker, hurls rolling rocks |
| Drunk | Fast walker, tosses boomerang bottles |
| Water balloon | Drifts down; popping it releases a flood |
| Skel | Invincible timer boss; dashes at you, gets faster |

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, HUD + menu overlays |
| `style.css` | Cave theme, responsive stage scaling |
| `levels.js` | The 10 cave definitions (platform grids, monster mixes) |
| `audio.js` | Music player, Web Audio SFX, highscore storage |
| `render.js` | All canvas drawing + hand-authored pixel sprites |
| `game.js` | State, update loop, AI, collisions, input, UI wiring |
| `audio/music.mp3` | CC0 background track |

## Credits

- Background music: **"Happy Adventure (Loop)" by TinyWorlds**, CC0,
  [OpenGameArt](https://opengameart.org/content/happy-adventure-loop).
- All sound effects synthesized live with the Web Audio API.
- All sprites are original pixel art drawn in code (no external image files).
