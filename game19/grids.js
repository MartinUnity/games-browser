// NEON BOMBER - game19
// Tuning constants, grid table, enemy and power-up definitions

const CFG = {
  W: 960,
  H: 600,
  COLS: 15,
  ROWS: 13,
  CELL: 40,
  BOARD_X: 180, // px origin of the 15x13 arena inside the stage
  BOARD_Y: 48,
  LIVES: 3,
  FUSE: 2.2,        // s a bomb burns before it blows
  BLAST_TIME: 0.42, // s a blast cell stays lethal
  MOVE_TIME: 0.16,  // s to cross one cell at speed 1
  INVULN: 2.2,      // s of mercy after a hit
  POWERUP_CHANCE: 0.3, // chance a destroyed crate hides a power-up
  EXTRA_LIFE_AT: 10000,
  MAX_BOMBS: 8,
  MAX_FIRE: 8,
  MAX_SPEED: 1.9,
  MAX_LIVES: 5,
  VERSUS_WINS: 3,      // rounds needed to take a versus match
  VERSUS_DENSITY: 0.5, // crate share in the mirrored versus arena
  VERSUS_MOBS: 2,      // hostiles at round 1 (one more every second round)
};

const TILE = { EMPTY: 0, HARD: 1, SOFT: 2 };

// speed is seconds per cell before the grid's own speed multiplier is applied
const ENEMY_TYPES = {
  drifter: { name: "DRIFTER", color: "#4dd8ff", speed: 0.46, score: 100, passSoft: false, chase: false },
  hunter: { name: "HUNTER", color: "#ff4d88", speed: 0.40, score: 200, passSoft: false, chase: true },
  phantom: { name: "PHANTOM", color: "#9d4dff", speed: 0.58, score: 300, passSoft: true, chase: true },
};

const POWERUPS = {
  bomb: { label: "BOMB", color: "#ffd44d" },
  fire: { label: "FIRE", color: "#ff9d40" },
  speed: { label: "SPEED", color: "#3dff8f" },
  life: { label: "LIFE", color: "#ff4d88" },
  shield: { label: "SHIELD", color: "#4dd8ff" },
};

// weighted draw — bombs and fire show up most often, lives are rare
const POWERUP_BAG = ["bomb", "bomb", "fire", "fire", "speed", "speed", "shield", "life"];

// Nine grids. density = share of open cells that start as crates,
// speed = enemy pace multiplier, par = seconds for the clear bonus.
const GRIDS = [
  { name: "TEST CHAMBER", density: 0.42, speed: 1.00, par: 60, enemies: { drifter: 3 } },
  { name: "CRATE YARD", density: 0.50, speed: 1.05, par: 70, enemies: { drifter: 3, hunter: 1 } },
  { name: "HUNTER GRID", density: 0.52, speed: 1.10, par: 75, enemies: { drifter: 2, hunter: 2 } },
  { name: "PHASE MAZE", density: 0.55, speed: 1.14, par: 85, enemies: { hunter: 2, phantom: 2 } },
  { name: "TIGHT CORNERS", density: 0.60, speed: 1.18, par: 90, enemies: { hunter: 3, phantom: 1 } },
  { name: "GHOST FIELD", density: 0.58, speed: 1.22, par: 95, enemies: { drifter: 2, phantom: 3 } },
  { name: "PRESSURE", density: 0.62, speed: 1.26, par: 100, enemies: { hunter: 3, phantom: 2 } },
  { name: "OVERLOAD", density: 0.66, speed: 1.30, par: 110, enemies: { hunter: 4, phantom: 2 } },
  { name: "CORE WARDEN", density: 0.50, speed: 1.30, par: 120, enemies: { hunter: 2 }, boss: true },
];

function quirksOf(L) {
  const q = [];
  for (const key of Object.keys(L.enemies)) {
    const n = L.enemies[key];
    q.push(n + " " + ENEMY_TYPES[key].name + (n > 1 ? "S" : ""));
  }
  if (L.boss) q.push("CORE WARDEN");
  q.push("PAR " + L.par + "S");
  return q.join(" · ");
}
