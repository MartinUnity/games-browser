// Neon Viper — tuning constants & level definitions

const CFG = {
  COLS: 24, ROWS: 15, CELL: 40,
  W: 960, H: 600,
  START_LEN: 3,
  START_LIVES: 3, MAX_LIVES: 6,
  COMBO_WINDOW: 3.0,      // seconds to keep the combo alive
  POWERUP_LIFE: 9.0,      // seconds a power-up orb stays on the grid
  POWERUP_EVERY: [11, 16],// random interval between power-up spawns (s)
  FOOD_PTS: 10, GOLD_PTS: 50, TOXIN_PTS: 2,
  TOXIN_GROW: 4,          // segments added by a toxin orb
  MAX_ORBS: 2,            // regular orbs kept on the grid at all times
  GOLD_EVERY: 7.0,        // seconds between gold stings on the boss level
  GOLD_MAX: 2,
};

// Temporary power-ups that spawn on the grid
const POWERUPS = [
  { id: "ghost",  icon: "\u{1F47B}", name: "GHOST",   dur: 8,  w: 3, desc: "Phase through enemies and yourself" },
  { id: "slow",   icon: "\u{1F40C}", name: "SLOW-MO", dur: 6,  w: 2, desc: "The whole grid runs 40% slower" },
  { id: "shrink", icon: "\u2702\uFE0F", name: "SHRINK", dur: 0,  w: 2, desc: "Drop 5 tail segments instantly" },
  { id: "shield", icon: "\u{1F6E1}\uFE0F", name: "SHIELD", dur: 0,  w: 2, desc: "Gain 1 shield charge" },
  { id: "double", icon: "\u00D72",   name: "DOUBLE",  dur: 10, w: 2, desc: "Double points" },
];

// Shop upgrades (spent between levels, persist for the run)
const SHOP = [
  { id: "cryo",   icon: "\u2744\uFE0F", name: "CRYO CORE",     desc: "-8% snake speed",                max: 5,  cost: 8,  per: 4 },
  { id: "shield", icon: "\u{1F6E1}\uFE0F", name: "SHIELD SKIN", desc: "+1 shield charge (max 3)",       max: 3,  cost: 12, per: 0 },
  { id: "magnet", icon: "\u25C9",       name: "MAGNET",        desc: "Auto-collect orbs within 3+ cells", max: 3, cost: 12, per: 0 },
  { id: "time",   icon: "\u23F3",       name: "TIME DILATION", desc: "+15% level time",                max: 4,  cost: 10, per: 0 },
  { id: "score",  icon: "\u2605",       name: "SCORE BOOST",   desc: "+25% score",                     max: 4,  cost: 10, per: 0 },
  { id: "life",   icon: "\u2665",       name: "SECOND WIND",   desc: "+1 max life (max 3)",            max: 3,  cost: 15, per: 0 },
  { id: "phase",  icon: "\u{1F47B}", name: "PHASE START",   desc: "Start each level with 3s ghost (max 2)", max: 2,  cost: 14, per: 0 },
];

// Enemy snake types
const ENEMY_TYPES = {
  patrol: { len: 4, color: "#ff9d2e" },
  weaver: { len: 3, color: "#ff4da6" },
  chaser: { len: 3, color: "#ff4455" },
  miner:  { len: 1, color: "#f0e040" },
  boss:   { len: 8, color: "#b060ff" },
};

// Level definitions. walls = [x, y, w, h] rects; spikes = [x, y] lethal cells.
// enemies = { t: type, n: count, every: ticks per step (2 = half speed) }.
const LEVELS = [
  {
    name: "WARM-UP", food: 10, time: 110, tick: 150,
    walls: [[5,3,2,2],[17,3,2,2],[5,10,2,2],[17,10,2,2]],
    spikes: [],
    enemies: [],
  },
  {
    name: "PATROL LANE", food: 12, time: 110, tick: 145,
    walls: [[8,4,8,1],[8,10,8,1]],
    spikes: [],
    enemies: [{ t: "patrol", n: 1, every: 1 }],
  },
  {
    name: "TRAFFIC", food: 13, time: 115, tick: 140,
    walls: [[11,0,2,5],[11,10,2,5]],
    spikes: [],
    enemies: [{ t: "patrol", n: 2, every: 1 }, { t: "weaver", n: 1, every: 1 }],
  },
  {
    name: "HUNTED", food: 14, time: 115, tick: 135,
    walls: [[4,4,3,1],[17,4,3,1],[4,10,3,1],[17,10,3,1]],
    spikes: [],
    enemies: [{ t: "chaser", n: 1, every: 1 }, { t: "patrol", n: 1, every: 2 }],
  },
  {
    name: "SPIKE FIELDS", food: 15, time: 120, tick: 130,
    walls: [[7,7,2,1],[15,7,2,1]],
    spikes: [[5,3],[6,3],[5,4],[17,3],[18,3],[18,4],[5,10],[6,10],[5,11],[17,10],[18,10],[18,11],[12,2],[11,12]],
    enemies: [{ t: "weaver", n: 2, every: 1 }, { t: "miner", n: 1, every: 2 }],
  },
  {
    name: "THE HUNT", food: 16, time: 120, tick: 125,
    walls: [[3,5,10,1],[11,9,10,1]],
    spikes: [],
    enemies: [{ t: "chaser", n: 2, every: 1 }, { t: "miner", n: 1, every: 2 }],
  },
  {
    name: "GAUNTLET", food: 18, time: 125, tick: 118,
    walls: [[6,3,1,4],[17,3,1,4],[6,8,1,4],[17,8,1,4],[11,6,2,3]],
    spikes: [[3,7],[20,7],[12,2],[11,12]],
    enemies: [{ t: "chaser", n: 2, every: 1 }, { t: "weaver", n: 2, every: 1 }, { t: "patrol", n: 1, every: 2 }],
  },
  {
    name: "CHAOS GRID", food: 20, time: 130, tick: 112,
    walls: [[4,4,1,3],[8,8,1,3],[15,4,1,3],[19,8,1,3],[11,2,2,1],[11,12,2,1]],
    spikes: [[6,6],[17,6],[6,9],[17,9],[12,7]],
    enemies: [{ t: "chaser", n: 3, every: 1 }, { t: "miner", n: 2, every: 2 }],
  },
  {
    name: "THE WARDEN", food: 20, time: 200, tick: 110, boss: true,
    walls: [[8,5,2,1],[14,9,2,1]],
    spikes: [],
    enemies: [{ t: "patrol", n: 2, every: 2 }],
    boss: { name: "THE WARDEN", hp: 8, len: 8 },
  },
];
