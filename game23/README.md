# Dragon Quest

A classic open-world RPG adventure for the browser, inspired by the early Dragon Quest games. Explore a vast tile-based world, encounter monsters in random battles, gain experience, level up, and grow stronger. Visit towns to heal, discover caves and castles, and become the ultimate hero.

## Run

Just open `index.html` in any modern browser.

No server, no install, works offline. If you prefer a local server:

```sh
cd game23
python3 -m http.server 8080
# -> http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| `Arrow Keys` / `WASD` | Move around the world |
| `P` or `Esc` | Pause / resume |
| `M` | Mute / unmute |
| `S` | Open save menu |
| House button (top-right) | Back to the game menu |

### Combat Controls
| Input | Action |
|---|---|
| `ATTACK` button | Attack the monster |
| `FLEE` button | Attempt to escape from battle |

### Town Controls
| Input | Action |
|---|---|
| `HEAL` button | Restore HP (costs 50% of max HP in gold) |
| `LEAVE TOWN` button | Return to the world map |

## Gameplay

### World Exploration
- The world is a large tile-based map with various terrains: grass, forests, water, mountains, roads, bridges, towns, caves, and castles.
- Different terrains have different movement costs and encounter rates.
- Forests and caves have higher encounter rates, while towns and castles are safe from random battles.
- Roads allow faster travel with reduced encounter rates.

### Combat
- Battles are turn-based: you attack, then the monster attacks.
- Damage is calculated as: `Attack - (Defense / 2)` (minimum 1 damage)
- You can attempt to flee from battle with a 70% success rate.
- Defeating monsters grants EXP and gold.

### Stats and Progression
- **Level**: Start at level 1, gain levels by earning EXP.
- **HP**: Health points. Restored fully when entering towns or leveling up.
- **Attack**: Determines damage dealt in combat.
- **Defense**: Reduces damage taken from enemy attacks.
- **Gold**: Currency earned from defeating monsters. Used for healing in towns.
- **EXP**: Experience points. Fill the EXP bar to level up.

### Level Up
Each level up grants:
- +5 Max HP (and full heal)
- +2 Attack
- +1 Defense
- EXP requirement increases by 50% each level

### Terrain Types

| Terrain | Encounter Rate | Movement Speed |
|---|---|---|
| Grass | Normal | Normal |
| Forest | High | Slow |
| Water | None | Impassable |
| Mountain | None | Impassable |
| Town | Very Low | Normal |
| Castle | None | Normal |
| Cave | Very High | Normal |
| Bridge | Low | Normal |
| Road | Low | Fast |

### Monster Types

| Monster | HP | Attack | Defense | EXP | Gold |
|---|---|---|---|---|---|
| Slime | 12 | 4 | 1 | 8 | 5 |
| Goblin | 15 | 6 | 2 | 12 | 8 |
| Skeleton | 20 | 8 | 4 | 18 | 12 |
| Orc | 25 | 10 | 3 | 25 | 15 |
| Wolf | 18 | 7 | 2 | 15 | 10 |
| Dragon | 50 | 15 | 8 | 100 | 50 |
| Zombie | 22 | 9 | 5 | 20 | 12 |
| Spider | 14 | 5 | 1 | 10 | 6 |
| Mimic | 28 | 12 | 6 | 30 | 20 |
| Ghoul | 16 | 6 | 2 | 14 | 8 |

Monster stats scale with your level (10% increase per level).

### Towns
- **Start Town** (20, 15): Your starting location
- **River Town** (10, 8): A small riverside village
- **Mountain Village** (30, 5): A town nestled in the mountains
- **Forest Keep** (5, 20): A fortified town in the forest
- **Castle Town** (35, 25): Near the grand castle

Entering a town fully restores your HP.

### Save System
- Game automatically saves your progress
- Use the save menu (press S) to manually save
- High scores are tracked based on your level and gold

## Features

- Large open world (40x30 tiles) with procedural generation
- 9 different monster types with scaling difficulty
- Turn-based combat system
- 5 towns to discover and heal at
- Special locations: caves and castle
- EXP and leveling system
- Gold collection and spending
- Minimap showing the entire world
- Save/load system using localStorage
- High score board
- CC0 music tracks (shared with other games)
- Live-synthesized Web Audio SFX

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure, HUD and menu overlays |
| `style.css` | RPG theme and responsive scaling |
| `world.js` | World generation, tile definitions, monster definitions, encounter tables |
| `audio.js` | Music player, procedural SFX, save/load system |
| `render.js` | Canvas rendering (world, player, combat, minimap) |
| `game.js` | Game state, world navigation, combat system, input, UI wiring |
| `../assets/audio/` | CC0 music tracks (shared) |

## Credits

Background music from the [OpenGameArt / Liberated Pixel Cup archive](https://lpc.opengameart.org), all released as **CC0** (public domain):

- Menu — "Dark Shrine Loop" by **qubodup**
- Overworld — "Chip Bit Danger" by **Sudocolon**
- Battle — "Kuno Boss" by **Mopz**

Attribution is optional but appreciated.

## Future Expansion Ideas

The game is designed with expansion in mind. Future additions could include:

- **Equipment System**: Weapons, armor, helmets, shields with various stats
- **Magic System**: MP, spells (heal, fire, ice, etc.)
- **Inventory**: Items, potions, scrolls
- **Quests**: NPCs with quests to complete
- **Dungeons**: Multi-level dungeons with bosses
- **Day/Night Cycle**: Different monsters at different times
- **Weather**: Affects encounters and movement
- **Mounts**: Faster travel
- **Classes**: Different character classes with unique abilities
- **Party System**: Multiple characters in your party
