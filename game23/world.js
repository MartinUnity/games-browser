// DRAGON QUEST STYLE RPG - game23
// World data: maps, tiles, encounter tables, town locations

const CFG = {
  W: 960,
  H: 600,
  TILE_SIZE: 48,
  MAP_W: 20,
  MAP_H: 15,
  PLAYER_SPEED: 160, // px/s
  ENCOUNTER_RATE: 0.008, // chance per frame of encounter while moving
  // Combat
  PLAYER_BASE_HP: 30,
  PLAYER_BASE_ATK: 8,
  PLAYER_BASE_DEF: 2,
  // World size in tiles
  WORLD_W: 40,
  WORLD_H: 30,
  // Starting position
  START_X: 20,
  START_Y: 15,
  // Town
  TOWN_SIZE: 5,
};

// Tile types
const TILE = {
  GRASS: 0,
  WATER: 1,
  FOREST: 2,
  MOUNTAIN: 3,
  TOWN: 4,
  CASTLE: 5,
  CAVE: 6,
  BRIDGE: 7,
  ROAD: 8,
};

// Tile definitions with movement costs and encounter rates
const TILE_DEFS = {
  [TILE.GRASS]: { name: "Grass", color: "#2a5c2a", moveCost: 1.0, encounterRate: 1.0, symbol: "." },
  [TILE.WATER]: { name: "Water", color: "#1a3a8f", moveCost: 0.0, encounterRate: 0.0, symbol: "~" },
  [TILE.FOREST]: { name: "Forest", color: "#1a4c1a", moveCost: 1.5, encounterRate: 1.5, symbol: "*" },
  [TILE.MOUNTAIN]: { name: "Mountain", color: "#5c4a3a", moveCost: 0.0, encounterRate: 0.0, symbol: "^" },
  [TILE.TOWN]: { name: "Town", color: "#8b6a4a", moveCost: 1.0, encounterRate: 0.1, symbol: "T" },
  [TILE.CASTLE]: { name: "Castle", color: "#6a5a4a", moveCost: 1.0, encounterRate: 0.0, symbol: "C" },
  [TILE.CAVE]: { name: "Cave", color: "#3a2a1a", moveCost: 1.0, encounterRate: 2.0, symbol: "O" },
  [TILE.BRIDGE]: { name: "Bridge", color: "#6a5a3a", moveCost: 1.0, encounterRate: 0.5, symbol: "=" },
  [TILE.ROAD]: { name: "Road", color: "#5c4a2a", moveCost: 0.8, encounterRate: 0.5, symbol: "#" },
};

// Monster types
const MONSTER = {
  SLIME: 0,
  GOBLIN: 1,
  SKELETON: 2,
  ORC: 3,
  WOLF: 4,
  DRAGON: 5,
  ZOMBIE: 6,
  SPIDER: 7,
  MIMIC: 8,
  GHOUL: 9,
};

// Monster definitions
const MONSTER_DEFS = {
  [MONSTER.SLIME]: { name: "Slime", hp: 12, atk: 4, def: 1, exp: 8, gold: 5, color: "#4dff4d", symbol: "s" },
  [MONSTER.GOBLIN]: { name: "Goblin", hp: 15, atk: 6, def: 2, exp: 12, gold: 8, color: "#ff8c4d", symbol: "g" },
  [MONSTER.SKELETON]: { name: "Skeleton", hp: 20, atk: 8, def: 4, exp: 18, gold: 12, color: "#ffffff", symbol: "k" },
  [MONSTER.ORC]: { name: "Orc", hp: 25, atk: 10, def: 3, exp: 25, gold: 15, color: "#8c4d2a", symbol: "o" },
  [MONSTER.WOLF]: { name: "Wolf", hp: 18, atk: 7, def: 2, exp: 15, gold: 10, color: "#6a6a6a", symbol: "w" },
  [MONSTER.DRAGON]: { name: "Dragon", hp: 50, atk: 15, def: 8, exp: 100, gold: 50, color: "#ff4d4d", symbol: "D", boss: true },
  [MONSTER.ZOMBIE]: { name: "Zombie", hp: 22, atk: 9, def: 5, exp: 20, gold: 12, color: "#4d8c4d", symbol: "z" },
  [MONSTER.SPIDER]: { name: "Spider", hp: 14, atk: 5, def: 1, exp: 10, gold: 6, color: "#8c2a8c", symbol: "p" },
  [MONSTER.MIMIC]: { name: "Mimic", hp: 28, atk: 12, def: 6, exp: 30, gold: 20, color: "#8c4d0a", symbol: "m" },
  [MONSTER.GHOUL]: { name: "Ghoul", hp: 16, atk: 6, def: 2, exp: 14, gold: 8, color: "#4d4d4d", symbol: "h" },
};

// Encounter tables for different terrain types
const ENCOUNTER_TABLES = {
  [TILE.GRASS]: [
    { monster: MONSTER.SLIME, weight: 30 },
    { monster: MONSTER.GOBLIN, weight: 25 },
    { monster: MONSTER.WOLF, weight: 20 },
    { monster: MONSTER.SPIDER, weight: 15 },
    { monster: MONSTER.ZOMBIE, weight: 10 },
  ],
  [TILE.FOREST]: [
    { monster: MONSTER.SPIDER, weight: 30 },
    { monster: MONSTER.WOLF, weight: 25 },
    { monster: MONSTER.GOBLIN, weight: 20 },
    { monster: MONSTER.ORC, weight: 15 },
    { monster: MONSTER.GHOUL, weight: 10 },
  ],
  [TILE.CAVE]: [
    { monster: MONSTER.ZOMBIE, weight: 25 },
    { monster: MONSTER.SKELETON, weight: 25 },
    { monster: MONSTER.MIMIC, weight: 20 },
    { monster: MONSTER.GHOUL, weight: 20 },
    { monster: MONSTER.ORC, weight: 10 },
  ],
  [TILE.ROAD]: [
    { monster: MONSTER.GOBLIN, weight: 35 },
    { monster: MONSTER.SLIME, weight: 30 },
    { monster: MONSTER.WOLF, weight: 20 },
    { monster: MONSTER.SKELETON, weight: 15 },
  ],
  [TILE.BRIDGE]: [
    { monster: MONSTER.GOBLIN, weight: 40 },
    { monster: MONSTER.ORC, weight: 30 },
    { monster: MONSTER.MIMIC, weight: 20 },
    { monster: MONSTER.SKELETON, weight: 10 },
  ],
  // Town and castle have no random encounters
  [TILE.TOWN]: [],
  [TILE.CASTLE]: [],
};

// Town locations
const TOWNS = [
  { name: "Start Town", x: 20, y: 15, size: 3 },
  { name: "River Town", x: 10, y: 8, size: 2 },
  { name: "Mountain Village", x: 30, y: 5, size: 2 },
  { name: "Forest Keep", x: 5, y: 20, size: 2 },
  { name: "Castle Town", x: 35, y: 25, size: 3 },
];

// Generate a deterministic world map
function generateWorld(seed = 42) {
  const rnd = seededRand(seed);
  const map = [];
  
  // Initialize with grass
  for (let y = 0; y < CFG.WORLD_H; y++) {
    map[y] = [];
    for (let x = 0; x < CFG.WORLD_W; x++) {
      map[y][x] = TILE.GRASS;
    }
  }
  
  // Add some terrain features
  // Water areas
  for (let i = 0; i < 3; i++) {
    const cx = Math.floor(rnd() * CFG.WORLD_W);
    const cy = Math.floor(rnd() * CFG.WORLD_H);
    const w = 3 + Math.floor(rnd() * 5);
    const h = 3 + Math.floor(rnd() * 5);
    for (let dy = -Math.floor(h/2); dy < Math.ceil(h/2); dy++) {
      for (let dx = -Math.floor(w/2); dx < Math.ceil(w/2); dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < CFG.WORLD_W && ny >= 0 && ny < CFG.WORLD_H) {
          if (Math.abs(dx) < w/2 - 1 && Math.abs(dy) < h/2 - 1) {
            map[ny][nx] = TILE.WATER;
          } else {
            map[ny][nx] = TILE.BRIDGE;
          }
        }
      }
    }
  }
  
  // Forest areas
  for (let i = 0; i < 4; i++) {
    const cx = Math.floor(rnd() * CFG.WORLD_W);
    const cy = Math.floor(rnd() * CFG.WORLD_H);
    const w = 4 + Math.floor(rnd() * 6);
    const h = 4 + Math.floor(rnd() * 6);
    for (let dy = -Math.floor(h/2); dy < Math.ceil(h/2); dy++) {
      for (let dx = -Math.floor(w/2); dx < Math.ceil(w/2); dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < CFG.WORLD_W && ny >= 0 && ny < CFG.WORLD_H) {
          if (Math.random() > 0.3) {
            map[ny][nx] = TILE.FOREST;
          }
        }
      }
    }
  }
  
  // Mountain areas
  for (let i = 0; i < 2; i++) {
    const cx = Math.floor(rnd() * CFG.WORLD_W);
    const cy = Math.floor(rnd() * CFG.WORLD_H);
    const w = 3 + Math.floor(rnd() * 4);
    const h = 3 + Math.floor(rnd() * 4);
    for (let dy = -Math.floor(h/2); dy < Math.ceil(h/2); dy++) {
      for (let dx = -Math.floor(w/2); dx < Math.ceil(w/2); dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < CFG.WORLD_W && ny >= 0 && ny < CFG.WORLD_H) {
          if (Math.abs(dx) + Math.abs(dy) < (w + h) / 3) {
            map[ny][nx] = TILE.MOUNTAIN;
          }
        }
      }
    }
  }
  
  // Roads connecting towns
  for (let i = 0; i < TOWNS.length - 1; i++) {
    const t1 = TOWNS[i];
    const t2 = TOWNS[i + 1];
    // Simple line between towns
    const steps = 20;
    for (let j = 0; j <= steps; j++) {
      const x = Math.round(t1.x + (t2.x - t1.x) * j / steps);
      const y = Math.round(t1.y + (t2.y - t1.y) * j / steps);
      if (x >= 0 && x < CFG.WORLD_W && y >= 0 && y < CFG.WORLD_H) {
        if (map[y][x] === TILE.GRASS || map[y][x] === TILE.FOREST) {
          map[y][x] = TILE.ROAD;
        }
      }
    }
  }
  
  // Place towns
  for (const town of TOWNS) {
    for (let dy = -Math.floor(town.size/2); dy <= Math.floor(town.size/2); dy++) {
      for (let dx = -Math.floor(town.size/2); dx <= Math.floor(town.size/2); dx++) {
        const nx = town.x + dx;
        const ny = town.y + dy;
        if (nx >= 0 && nx < CFG.WORLD_W && ny >= 0 && ny < CFG.WORLD_H) {
          map[ny][nx] = TILE.TOWN;
        }
      }
    }
  }
  
  // Place castle
  const castle = { x: 35, y: 25 };
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = castle.x + dx;
      const ny = castle.y + dy;
      if (nx >= 0 && nx < CFG.WORLD_W && ny >= 0 && ny < CFG.WORLD_H) {
        map[ny][nx] = TILE.CASTLE;
      }
    }
  }
  
  // Place cave
  const cave = { x: 5, y: 5 };
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = cave.x + dx;
      const ny = cave.y + dy;
      if (nx >= 0 && nx < CFG.WORLD_W && ny >= 0 && ny < CFG.WORLD_H) {
        map[ny][nx] = TILE.CAVE;
      }
    }
  }
  
  return map;
}

// Get encounter for current tile
function getRandomEncounter(tileType, playerLevel) {
  const table = ENCOUNTER_TABLES[tileType] || [];
  if (table.length === 0) return null;
  
  // Calculate total weight
  let totalWeight = 0;
  for (const entry of table) {
    totalWeight += entry.weight;
  }
  
  // Select based on weights
  let r = Math.random() * totalWeight;
  for (const entry of table) {
    r -= entry.weight;
    if (r <= 0) {
      const monsterDef = MONSTER_DEFS[entry.monster];
      // Scale monster stats based on player level
      const levelScale = 1 + (playerLevel - 1) * 0.1;
      return {
        type: entry.monster,
        name: monsterDef.name,
        hp: Math.floor(monsterDef.hp * levelScale),
        atk: Math.floor(monsterDef.atk * levelScale),
        def: Math.floor(monsterDef.def * levelScale),
        exp: Math.floor(monsterDef.exp * levelScale),
        gold: Math.floor(monsterDef.gold * levelScale),
        color: monsterDef.color,
        symbol: monsterDef.symbol,
        boss: monsterDef.boss || false,
      };
    }
  }
  
  return null;
}

// Check if tile is passable
function isPassable(tileType) {
  return TILE_DEFS[tileType].moveCost > 0;
}

// Get town at position
function getTownAt(x, y) {
  for (const town of TOWNS) {
    if (Math.abs(x - town.x) <= Math.floor(town.size/2) && 
        Math.abs(y - town.y) <= Math.floor(town.size/2)) {
      return town;
    }
  }
  return null;
}

// Seeded random number generator
function seededRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

// Save/load world state
const WorldState = {
  KEY: "dragon-quest-world-v1",
  
  save(state) {
    localStorage.setItem(this.KEY, JSON.stringify(state));
  },
  
  load() {
    try {
      const data = localStorage.getItem(this.KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },
  
  clear() {
    localStorage.removeItem(this.KEY);
  },
};
