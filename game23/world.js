// DRAGON'S BANE - game23 (open-world RPG)
// World data: tiles, terrain rules, monsters, encounter tables, towns, world generation

const CFG = {
  W: 960,
  H: 600,
  TILE_SIZE: 48,
  PLAYER_SPEED: 170,        // px/s on plain grass
  ENCOUNTER_RATE: 0.045,
  TONIC_HEAL: 0.45,          // share of max HP a tonic restores
  GRACE_STEPS: 3,            // safe tiles after a battle or a load    // chance per world-step on grass
  // Combat baseline
  PLAYER_BASE_HP: 32,
  PLAYER_BASE_ATK: 9,
  PLAYER_BASE_DEF: 3,
  // World size in tiles
  WORLD_W: 40,
  WORLD_H: 30,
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

// moveCost: 1 = normal speed, >1 slower, 0 = impassable
// encounterRate: multiplier on CFG.ENCOUNTER_RATE
const TILE_DEFS = {
  [TILE.GRASS]:    { name: "Grass",    color: "#2a5c2a", moveCost: 1.0, encounterRate: 1.0, symbol: "." },
  [TILE.WATER]:    { name: "Water",    color: "#1a3a8f", moveCost: 0.0, encounterRate: 0.0, symbol: "~" },
  [TILE.FOREST]:   { name: "Forest",   color: "#1a4c1a", moveCost: 1.4, encounterRate: 1.6, symbol: "*" },
  [TILE.MOUNTAIN]: { name: "Mountain", color: "#5c4a3a", moveCost: 0.0, encounterRate: 0.0, symbol: "^" },
  [TILE.TOWN]:     { name: "Town",     color: "#8b6a4a", moveCost: 1.0, encounterRate: 0.0, symbol: "T" },
  [TILE.CASTLE]:   { name: "Castle",   color: "#6a5a4a", moveCost: 1.0, encounterRate: 0.0, symbol: "C" },
  [TILE.CAVE]:     { name: "Cave",     color: "#3a2a1a", moveCost: 1.0, encounterRate: 2.2, symbol: "O" },
  [TILE.BRIDGE]:   { name: "Bridge",   color: "#6a5a3a", moveCost: 1.0, encounterRate: 0.6, symbol: "=" },
  [TILE.ROAD]:     { name: "Road",     color: "#5c4a2a", moveCost: 0.75, encounterRate: 0.5, symbol: "#" },
};

// Monster types
const MONSTER = {
  SLIME: 0,
  GOBLIN: 1,
  SKELETON: 2,
  ORC: 3,
  WOLF: 4,
  ZOMBIE: 5,
  SPIDER: 6,
  MIMIC: 7,
  GHOUL: 8,
  IMP: 9,
  DRAGON: 10,
};

const MONSTER_DEFS = {
  [MONSTER.SLIME]:   { name: "Slime",    hp: 12, atk: 5,  def: 1, exp: 8,   gold: 5,   tier: 1, color: "#4dff6a", shape: "blob" },
  [MONSTER.GOBLIN]:  { name: "Goblin",   hp: 16, atk: 7,  def: 2, exp: 13,  gold: 9,   tier: 2, color: "#7ddc5a", shape: "goblin" },
  [MONSTER.SKELETON]:{ name: "Skeleton", hp: 20, atk: 9,  def: 4, exp: 19,  gold: 13,  tier: 3, color: "#e8e4f2", shape: "skull" },
  [MONSTER.ORC]:     { name: "Orc",      hp: 27, atk: 11, def: 4, exp: 26,  gold: 17,  tier: 4, color: "#c8703a", shape: "brute" },
  [MONSTER.WOLF]:    { name: "Wolf",     hp: 18, atk: 8,  def: 2, exp: 15,  gold: 10,  tier: 2, color: "#9aa4c8", shape: "beast" },
  [MONSTER.ZOMBIE]:  { name: "Zombie",   hp: 24, atk: 10, def: 5, exp: 21,  gold: 12,  tier: 3, color: "#5f9e5a", shape: "brute" },
  [MONSTER.SPIDER]:  { name: "Spider",   hp: 14, atk: 6,  def: 1, exp: 11,  gold: 6,   tier: 1, color: "#a04dc8", shape: "spider" },
  [MONSTER.MIMIC]:   { name: "Mimic",    hp: 30, atk: 11, def: 5, exp: 34,  gold: 26,  tier: 4, color: "#c8a04d", shape: "chest" },
  [MONSTER.GHOUL]:   { name: "Ghoul",    hp: 17, atk: 7,  def: 2, exp: 14,  gold: 8,   tier: 1, color: "#b9a8d8", shape: "ghost" },
  [MONSTER.IMP]:     { name: "Imp",      hp: 13, atk: 9,  def: 1, exp: 16,  gold: 11,  tier: 2, color: "#ff5d4d", shape: "imp" },
  [MONSTER.DRAGON]:  { name: "Dragon",   hp: 45, atk: 11, def: 6, exp: 200, gold: 130, tier: 5, color: "#ff4d4d", shape: "dragon" },
};

// Shops stock one tier at a time — the next one you can afford to buy.
const GEAR = {
  weapons: [
    { name: "Wooden Staff", atk: 0,  cost: 0 },
    { name: "Short Sword",  atk: 4,  cost: 90 },
    { name: "Long Sword",   atk: 8,  cost: 260 },
    { name: "Flame Blade",  atk: 13, cost: 620 },
  ],
  armors: [
    { name: "Cloth Garb",   def: 0,  cost: 0 },
    { name: "Leather Coat", def: 3,  cost: 80 },
    { name: "Chain Mail",   def: 6,  cost: 240 },
    { name: "Mirror Mail",  def: 10, cost: 600 },
  ],
};

// Encounter tables per terrain (weight-based)
const ENCOUNTER_TABLES = {
  [TILE.GRASS]: [
    { monster: MONSTER.SLIME, weight: 30 },
    { monster: MONSTER.GOBLIN, weight: 24 },
    { monster: MONSTER.WOLF, weight: 20 },
    { monster: MONSTER.SPIDER, weight: 14 },
    { monster: MONSTER.GHOUL, weight: 12 },
  ],
  [TILE.FOREST]: [
    { monster: MONSTER.SPIDER, weight: 26 },
    { monster: MONSTER.WOLF, weight: 24 },
    { monster: MONSTER.GOBLIN, weight: 20 },
    { monster: MONSTER.IMP, weight: 15 },
    { monster: MONSTER.ORC, weight: 15 },
  ],
  [TILE.CAVE]: [
    { monster: MONSTER.ZOMBIE, weight: 24 },
    { monster: MONSTER.SKELETON, weight: 26 },
    { monster: MONSTER.MIMIC, weight: 20 },
    { monster: MONSTER.GHOUL, weight: 18 },
    { monster: MONSTER.ORC, weight: 12 },
    { monster: MONSTER.DRAGON, weight: 6 },   // tier 5: only from level 4 up
  ],
  [TILE.ROAD]: [
    { monster: MONSTER.GOBLIN, weight: 34 },
    { monster: MONSTER.SLIME, weight: 28 },
    { monster: MONSTER.WOLF, weight: 22 },
    { monster: MONSTER.SKELETON, weight: 16 },
  ],
  [TILE.BRIDGE]: [
    { monster: MONSTER.WOLF, weight: 30 },
    { monster: MONSTER.IMP, weight: 28 },
    { monster: MONSTER.MIMIC, weight: 22 },
    { monster: MONSTER.SKELETON, weight: 20 },
  ],
  // Towns, castle, water and mountains are safe
  [TILE.TOWN]: [],
  [TILE.CASTLE]: [],
  [TILE.WATER]: [],
  [TILE.MOUNTAIN]: [],
};

// Points of interest
const TOWNS = [
  { name: "Start Town",     x: 20, y: 15, size: 3 },
  { name: "River Town",     x: 9,  y: 9,  size: 3 },
  { name: "Mountain Hamlet", x: 30, y: 5, size: 1 },
  { name: "Forest Keep",    x: 6,  y: 22, size: 3 },
  { name: "Southport",      x: 33, y: 22, size: 3 },
];

const CASTLE = { x: 36, y: 28, name: "Dragon Keep" };
const CAVE = { x: 5, y: 6 };
const CAVE2 = { x: 25, y: 25 };
const CAVES = [CAVE, CAVE2];

// Build a deterministic world from a seed. Returns a grid of TILE values.
function generateWorld(seed = 42) {
  const rnd = seededRand(seed);
  const WW = CFG.WORLD_W, WH = CFG.WORLD_H;
  const map = [];

  for (let y = 0; y < WH; y++) {
    map[y] = new Array(WW).fill(TILE.GRASS);
  }

  // Impassable border of mountains keeps the camera inside the map
  for (let x = 0; x < WW; x++) { map[0][x] = TILE.MOUNTAIN; map[WH - 1][x] = TILE.MOUNTAIN; }
  for (let y = 0; y < WH; y++) { map[y][0] = TILE.MOUNTAIN; map[y][WW - 1] = TILE.MOUNTAIN; }

  const blob = (cx, cy, w, h, put) => {
    for (let dy = -Math.ceil(h / 2); dy <= Math.ceil(h / 2); dy++) {
      for (let dx = -Math.ceil(w / 2); dx <= Math.ceil(w / 2); dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx <= 0 || nx >= WW - 1 || ny <= 0 || ny >= WH - 1) continue;
        const d = Math.hypot(dx / (w / 2), dy / (h / 2));
        if (d <= 1.0) map[ny][nx] = put(d, rnd);
      }
    }
  };

  // Lakes (with a bridge crossing so the map stays connected)
  for (let i = 0; i < 4; i++) {
    const cx = 3 + Math.floor(rnd() * (WW - 6));
    const cy = 3 + Math.floor(rnd() * (WH - 6));
    const w = 4 + Math.floor(rnd() * 5);
    const h = 3 + Math.floor(rnd() * 4);
    blob(cx, cy, w, h, () => TILE.WATER);
    // bridge straight through the middle of each lake
    const by = Math.max(1, Math.min(WH - 2, cy));
    for (let x = Math.max(1, cx - Math.ceil(w / 2)); x <= Math.min(WW - 2, cx + Math.ceil(w / 2)); x++) {
      if (map[by][x] === TILE.WATER) map[by][x] = TILE.BRIDGE;
    }
  }

  // Forests
  for (let i = 0; i < 6; i++) {
    const cx = 3 + Math.floor(rnd() * (WW - 6));
    const cy = 3 + Math.floor(rnd() * (WH - 6));
    const w = 5 + Math.floor(rnd() * 6);
    const h = 4 + Math.floor(rnd() * 5);
    blob(cx, cy, w, h, (d, r) => (r() > 0.55 + d * 0.3 ? TILE.GRASS : TILE.FOREST));
  }

  // Mountain ranges — full blobs with ragged edges, plus a few lone peaks
  for (let i = 0; i < 3; i++) {
    const cx = 5 + Math.floor(rnd() * (WW - 10));
    const cy = 5 + Math.floor(rnd() * (WH - 10));
    const w = 6 + Math.floor(rnd() * 5);
    const h = 5 + Math.floor(rnd() * 4);
    blob(cx, cy, w, h, (d, r) => (d + r() * 0.3 < 1.05 ? TILE.MOUNTAIN : TILE.GRASS));
  }
  for (let i = 0; i < 10; i++) {
    const x = 2 + Math.floor(rnd() * (WW - 4));
    const y = 2 + Math.floor(rnd() * (WH - 4));
    if (map[y][x] === TILE.GRASS) map[y][x] = TILE.MOUNTAIN;
  }

  // Clearings around each town so buildings never sit inside a lake or a range
  for (const t of TOWNS) {
    const r = t.size + 1;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = t.x + dx, ny = t.y + dy;
        if (nx <= 0 || nx >= WW - 1 || ny <= 0 || ny >= WH - 1) continue;
        if (map[ny][nx] === TILE.WATER || map[ny][nx] === TILE.MOUNTAIN) map[ny][nx] = TILE.GRASS;
      }
    }
  }

  // Roads linking the towns in order, bridges over water
  for (let i = 0; i < TOWNS.length - 1; i++) {
    const a = TOWNS[i], b = TOWNS[i + 1];
    const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    for (let j = 0; j <= steps; j++) {
      const x = Math.round(a.x + (b.x - a.x) * j / steps);
      const y = Math.round(a.y + (b.y - a.y) * j / steps);
      if (x <= 0 || x >= WW - 1 || y <= 0 || y >= WH - 1) continue;
      if (map[y][x] === TILE.MOUNTAIN) continue;
      map[y][x] = map[y][x] === TILE.WATER ? TILE.BRIDGE : TILE.ROAD;
    }
  }

  // Towns
  for (const t of TOWNS) {
    const r = Math.floor(t.size / 2);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = t.x + dx, ny = t.y + dy;
        if (nx <= 0 || nx >= WW - 1 || ny <= 0 || ny >= WH - 1) continue;
        map[ny][nx] = TILE.TOWN;
      }
    }
  }

  // Cave entrances
  for (const c of CAVES) {
    for (let dy = -1; dy <= 0; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = c.x + dx, ny = c.y + dy;
        if (nx <= 0 || nx >= WW - 1 || ny <= 0 || ny >= WH - 1) continue;
        if (map[ny][nx] !== TILE.TOWN && map[ny][nx] !== TILE.CASTLE) map[ny][nx] = TILE.CAVE;
      }
    }
  }

  // The castle — the Dragon Lord lives here
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = CASTLE.x + dx, ny = CASTLE.y + dy;
      if (nx <= 0 || nx >= WW - 1 || ny <= 0 || ny >= WH - 1) continue;
      map[ny][nx] = TILE.CASTLE;
    }
  }

  // Landmarks can still end up sealed in by a lake or a range — cut the
  // cheapest corridor so every seed is walkable end to end.
  carveConnections(map);

  return map;
}

// Anything not reachable from Start Town on foot gets a corridor: Dijkstra over
// the whole map where blocked tiles are expensive, so the cut goes through the
// thinnest stretch of water or rock (bridges over lakes, passes through ranges).
function carveConnections(map) {
  const WW = CFG.WORLD_W, WH = CFG.WORLD_H;
  const at = (x, y) => map[y][x];
  const openTile = (t) => t !== TILE.WATER && t !== TILE.MOUNTAIN;
  const blocked = (t) => t === TILE.WATER || t === TILE.MOUNTAIN;

  const reachableFrom = (sx, sy) => {
    const seen = new Set([sy * WW + sx]);
    const q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx <= 0 || nx >= WW - 1 || ny <= 0 || ny >= WH - 1) continue;
        if (!openTile(at(nx, ny)) || seen.has(ny * WW + nx)) continue;
        seen.add(ny * WW + nx);
        q.push([nx, ny]);
      }
    }
    return seen;
  };

  for (const target of [...TOWNS.slice(1), ...CAVES, CASTLE]) {
    const reached = reachableFrom(TOWNS[0].x, TOWNS[0].y);
    if (reached.has(target.y * WW + target.x)) continue;

    // cheapest route from the landmark to any already-reachable tile
    const cost = new Map([[target.y * WW + target.x, 0]]);
    const prev = new Map();
    const q = [{ x: target.x, y: target.y, d: 0 }];
    let hit = null;
    while (q.length) {
      let bi = 0;
      for (let i = 1; i < q.length; i++) if (q[i].d < q[bi].d) bi = i;
      const cur = q.splice(bi, 1)[0];
      if (cur.d > (cost.get(cur.y * WW + cur.x) ?? Infinity)) continue;
      if (reached.has(cur.y * WW + cur.x)) { hit = cur; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx, ny = cur.y + dy;
        if (nx <= 0 || nx >= WW - 1 || ny <= 0 || ny >= WH - 1) continue;
        const t = at(nx, ny);
        const nd = cur.d + (blocked(t) ? 5 : 1);
        if (nd < (cost.get(ny * WW + nx) ?? Infinity)) {
          cost.set(ny * WW + nx, nd);
          prev.set(ny * WW + nx, cur.y * WW + cur.x);
          q.push({ x: nx, y: ny, d: nd });
        }
      }
    }
    if (!hit) continue;

    for (let k = hit.y * WW + hit.x; prev.has(k); k = prev.get(k)) {
      const x = k % WW, y = Math.floor(k / WW);
      if (at(x, y) === TILE.WATER) map[y][x] = TILE.BRIDGE;
      else if (at(x, y) === TILE.MOUNTAIN) map[y][x] = TILE.GRASS;
    }
  }
}

// Build a monster instance scaled to the hero's level
function makeMonster(type, playerLevel) {
  const def = MONSTER_DEFS[type];
  if (!def) return null;
  const s = 1 + (Math.max(1, playerLevel) - 1) * 0.12;
  return {
    type,
    name: def.name,
    hp: Math.round(def.hp * s),
    maxHp: Math.round(def.hp * s),
    atk: Math.round(def.atk * s),
    def: Math.round(def.def * s),
    exp: Math.round(def.exp * s),
    gold: Math.round(def.gold * s),
    color: def.color,
    shape: def.shape,
    boss: !!def.boss,
  };
}

// The castle boss — sized to a prepared hero, not to the level curve alone.
// Winning wants roughly L12 plus decent steel and a couple of tonics.
function makeBoss(playerLevel) {
  const lv = Math.max(1, playerLevel);
  const def = MONSTER_DEFS[MONSTER.DRAGON];
  return {
    type: MONSTER.DRAGON,
    name: "Dragon Lord",
    hp: 100 + lv * 14,
    maxHp: 100 + lv * 14,
    atk: 11 + Math.round(lv * 1.0),
    def: 5 + Math.round(lv * 0.5),
    exp: 380 + lv * 30,
    gold: 260 + lv * 25,
    color: def.color,
    shape: def.shape,
    boss: true,
  };
}

// Weighted random encounter for a terrain type. Monsters more than one tier
// above the hero stay away, so a first-level wanderer never runs into a Mimic.
function getRandomEncounter(tileType, playerLevel) {
  const table = ENCOUNTER_TABLES[tileType];
  if (!table || !table.length) return null;

  const cap = Math.max(1, playerLevel) + 1;
  const tierOf = (e) => MONSTER_DEFS[e.monster].tier || 1;
  let pool = table.filter((e) => tierOf(e) <= cap);
  if (!pool.length) {
    const minTier = Math.min(...table.map(tierOf));
    pool = table.filter((e) => tierOf(e) === minTier);
  }

  let total = 0;
  for (const e of pool) total += e.weight;

  let r = Math.random() * total;
  for (const e of pool) {
    r -= e.weight;
    if (r <= 0) return makeMonster(e.monster, playerLevel);
  }
  return null;
}

function tileDef(tileType) {
  return TILE_DEFS[tileType] || TILE_DEFS[TILE.GRASS];
}

function isPassable(tileType) {
  return tileDef(tileType).moveCost > 0;
}

// True when (tx, ty) is part of a town rectangle
function getTownAt(tx, ty) {
  for (const t of TOWNS) {
    const r = Math.floor(t.size / 2);
    if (Math.abs(tx - t.x) <= r && Math.abs(ty - t.y) <= r) return t;
  }
  return null;
}

// Small deterministic PRNG so a seed always yields the same world
function seededRand(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
