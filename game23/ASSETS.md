# Asset Sources for Dragon's Bane (game23)

This document lists free/open-source CC0 assets that can be used to enhance the game's visuals and audio.

## Current State

The game currently uses **procedural graphics**:
- Colored tiles with deterministic per-tile patterns painted on canvas
  (grass blades, water ripples, tree canopies, crags, houses, battlements,
  plank bridges, road cobbles)
- A drawn hero: cape, tunic, helmet, sword, walk bob and a step track
- Twelve hand-coded monster shapes in the battle arena (blob, goblin, skull,
  brute, beast, spider, chest, ghost, imp, dragon)
- Minimap with color-coded terrain, towns, the keep and your position

All of it is cached: the whole world is pre-painted once per seed into an
offscreen canvas and blitted per frame.

## Recommended Asset Packs (CC0 / Public Domain)

### Tilesets

1. **µFantasy Tileset by 0x72**
   - License: CC0
   - Size: 16x16 pixels
   - Includes: Terrain, buildings, characters, items
   - URL: https://0x72.itch.io/microfantasy
   - Extended version: https://revenger-wizard.itch.io/microfantasy-plus

2. **Fantasy Tiles by surt**
   - License: CC0
   - Simple fantasy-themed tiles
   - URL: https://opengameart.org/content/fantasy-tiles

3. **RPG Tileset by russpuppy**
   - License: CC0
   - Free RPG tileset with various terrain types
   - URL: https://opengameart.org/content/rpg-tileset

4. **16x16 RPG Tileset by SpringySpringo**
   - License: CC0
   - Version 0.2.0
   - URL: https://opengameart.org/content/16x16-rpg-tileset-v020

5. **Roguelike/RPG pack by Kenney**
   - License: CC0
   - 1,700+ tiles
   - URL: https://opengameart.org/content/roguelikerpg-pack-1700-tiles

6. **Tiny RPG Mountain Tileset by ansimuz**
   - License: CC0
   - Fantasy top-down tileset
   - URL: https://opengameart.org/content/tiny-rpg-mountain-tileset

7. **Pixel Gloomy Fantasy Tileset by Loota**
   - License: CC0
   - 32x32 pixels
   - URL: https://loota9.itch.io/pixel-fantasy-tileset

### Sprites

1. **Tiny RPG - Forest by ansimuz**
   - License: CC0
   - 16x16 pixels
   - Includes: Player character (archer), enemies (treant, mol)
   - URL: https://opengameart.org/content/tiny-rpg-forest

2. **RPG Assets (GB) by Chasersgaming**
   - License: CC0
   - Game Boy style sprites
   - URL: https://opengameart.org/content/rpg-assets-gb

3. **RPG Character 'Ranger' (Gameboy) by Chasersgaming**
   - License: CC0
   - 4-directional character with animations
   - URL: https://opengameart.org/content/rpg-character-ranger-gameboy

4. **Superpowers: RPG Battle System by Sparklin Labs**
   - License: CC0 1.0
   - 200 sprites, mixed sizes
   - URL: https://hydecogames.com/art/packs/superpowers-rpg-battle-system/
   - GitHub: https://github.com/sparklinlabs/superpowers-asset-packs/tree/master/rpg-battle-system

5. **Dark Fantasy Pixel Pack by willYEE**
   - License: CC0
   - 54 characters, 25 monsters, 455 weapons
   - Side-scrolling style but adaptable
   - URL: https://willyee.itch.io/dark-fantasy-pixel-pack-54-characters-25-monsters-455-weapons

### Music & Sound Effects

The game currently uses shared CC0 tracks from `../assets/audio/`:
- `menu.mp3` - Menu music
- `dungeon.mp3` - Overworld exploration
- `boss.mp3` - Battle music

Additional CC0 music can be found at:
- OpenGameArt: https://opengameart.org/art-search-advanced?field_art_type_tid%5B%5D=10
- Liberated Pixel Cup: https://lpc.opengameart.org/

## How to Add Assets

### For Tilesets

1. Download a tileset (e.g., µFantasy)
2. Extract the PNG files to `game23/assets/tiles/`
3. Update `render.js` to load and use the tile images instead of procedural patterns

Example modification:
```javascript
// In render.js, replace the pattern creation with:
const tileImages = {};
function loadTileImages() {
  // Load tileset image
  const tileset = new Image();
  tileset.src = "assets/tiles/tileset.png";
  tileset.onload = () => {
    // Parse tileset and create tileImages mapping
  };
}
```

### For Sprites

1. Download sprite sheets
2. Extract to `game23/assets/sprites/`
3. Update `render.js` to draw sprites from the sheets

Example:
```javascript
const playerSprite = new Image();
playerSprite.src = "assets/sprites/player.png";

function drawPlayer() {
  // Draw sprite instead of diamond shape
  ctx.drawImage(playerSprite, ...);
}
```

## Integration Notes

- The game uses a **48x48 pixel tile size** (CFG.TILE_SIZE)
- Most free tilesets are 16x16 or 32x32, so you may need to:
  - Scale them up (nearest-neighbor for pixel art)
  - Or adjust CFG.TILE_SIZE to match the tileset
- The world is **40x30 tiles** (CFG.WORLD_W x CFG.WORLD_H)
- The canvas is **960x600 pixels** (CFG.W x CFG.H)

## Current Color Scheme

The game uses these colors for terrain:
- Grass: #2a5c2a
- Water: #1a3a8f
- Forest: #1a4c1a
- Mountain: #5c4a3a
- Town: #8b6a4a
- Castle: #6a5a4a
- Cave: #3a2a1a
- Road: #5c4a2a
- Bridge: #6a5a3a

When adding real tilesets, you can match these colors or create your own palette.
