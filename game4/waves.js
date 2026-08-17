/* ============================================================================
 * BASTION — configuration, towers, enemies and wave definitions.
 * A grid-based tower defense: hold the core against twelve waves.
 * ==========================================================================*/
"use strict";

const CFG = {
  W: 960,             // logical playfield width
  H: 600,             // logical playfield height
  CELL: 40,           // grid cell size
  COLS: 24,           // 24 x 15 buildable grid
  ROWS: 15,
  CORE_CELL: [21, 4], // where the reactor sits
  CORE_MAX: 20,       // core hit points
  START_GOLD: 220,
  SELL_RATIO: 0.7,    // refund of total spent when selling
  MAX_LEVEL: 3,       // max tower level
  MAX_WAVE: 12,
  BULLET_SPEED: 430,
  SLOW_FACTOR: 0.55,  // speed multiplier while chilled
  SLOW_DUR: 1.3,
  CHAIN_RANGE: 110,   // tesla chain reach between foes
  CHAIN_FALLOFF: 0.7,
  WAVE_GOLD_BASE: 45, // gold bonus for clearing a wave
  WAVE_GOLD_PER: 5,
  WAVE_SCORE_BASE: 100,
};

// Path as grid waypoints (col, row). First one is off-screen (spawn),
// the last one feeds the core. No two segments cross.
const PATH = [
  [-1, 2], [3, 2], [3, 6], [8, 6], [8, 2], [13, 2],
  [13, 9], [5, 9], [5, 12], [17, 12], [17, 4], [20, 4],
];

/* ----------------------------------------------------------------- towers -- */
// kind: bullet | arc | shell. `upg` = cost of level 2 and level 3.
// Per level: dmg x1.45, range x1.07, cooldown x0.90.
const TOWERS = {
  pulse: {
    name: "PULSE", icon: "\u25C9", cost: 50, upg: [60, 95],
    range: 115, dmg: 13, rate: 0.55, color: "#4dd8ff", kind: "bullet",
    desc: "Fast single-target rounds",
  },
  frost: {
    name: "FROST", icon: "\u2744", cost: 60, upg: [70, 110],
    range: 100, dmg: 6, rate: 0.9, color: "#8fc7ff", kind: "bullet", slow: true,
    desc: "Chills foes (-45% speed)",
  },
  tesla: {
    name: "TESLA", icon: "\u03DF", cost: 90, upg: [105, 160],
    range: 125, dmg: 20, rate: 1.05, color: "#ffd23d", kind: "arc", chains: 3,
    desc: "Lightning chains to 3 foes",
  },
  mortar: {
    name: "MORTAR", icon: "\u25CD", cost: 110, upg: [125, 185],
    range: 200, dmg: 34, rate: 1.9, color: "#ff7a3d", kind: "shell", splash: 58,
    desc: "Lobs shells, area blast",
  },
};

const TOWER_ORDER = ["pulse", "frost", "tesla", "mortar"];

/* --------------------------------------------------------------- enemies -- */
// `shield` = extra HP pool that must break first. `core` = core damage on
// breakthrough. `boss` enemies get a name plate and bigger HP bar.
const ENEMIES = {
  mite:    { hp: 16,  speed: 112, r: 8,  pts: 8,    gold: 4,   core: 1,  color: "#a3ff4d", sides: 3 },
  runner:  { hp: 34,  speed: 82,  r: 11, pts: 12,   gold: 7,   core: 1,  color: "#3dff8f", sides: 5 },
  speeder: { hp: 26,  speed: 155, r: 10, pts: 15,   gold: 8,   core: 1,  color: "#ffe14d", sides: 4 },
  tank:    { hp: 150, speed: 46,  r: 15, pts: 30,   gold: 16,  core: 2,  color: "#ff9d2e", sides: 6 },
  warden:  { hp: 80,  shield: 90, speed: 58, r: 13, pts: 40,   gold: 20,  core: 2,  color: "#b06be8", sides: 6 },
  hulkKing:  {
    hp: 950,  speed: 34, r: 20, pts: 300,  gold: 120, core: 5,
    color: "#ff4d6d", sides: 6, boss: true, name: "HULK KING",
  },
  overseer: {
    hp: 3000, speed: 26, r: 24, pts: 1000, gold: 400, core: 10,
    color: "#ff2e6d", sides: 8, boss: true, name: "THE OVERSEER",
  },
};

/* ------------------------------------------------------------------ waves -- */
// Each wave is a list of groups: { t: type, n: count, gap: s between spawns,
// delay: s after wave start }. Enemy HP/scale grows with wave number.
const WAVES = [
  [{ t: "runner", n: 6, gap: 1.1, delay: 0 }],
  [{ t: "runner", n: 8, gap: 0.9, delay: 0 }, { t: "mite", n: 6, gap: 0.5, delay: 4 }],
  [{ t: "mite", n: 10, gap: 0.45, delay: 0 }, { t: "speeder", n: 4, gap: 1.0, delay: 5 }],
  [{ t: "runner", n: 8, gap: 0.8, delay: 0 }, { t: "tank", n: 2, gap: 3.0, delay: 3 }],
  [{ t: "speeder", n: 8, gap: 0.7, delay: 0 }, { t: "mite", n: 10, gap: 0.4, delay: 6 }],
  [{ t: "warden", n: 3, gap: 2.5, delay: 0 }, { t: "runner", n: 8, gap: 0.7, delay: 4 }],
  [{ t: "tank", n: 4, gap: 2.2, delay: 0 }, { t: "speeder", n: 8, gap: 0.6, delay: 5 }],
  [{ t: "warden", n: 5, gap: 2.0, delay: 0 }, { t: "mite", n: 14, gap: 0.35, delay: 4 }, { t: "tank", n: 3, gap: 2.5, delay: 8 }],
  [{ t: "hulkKing", n: 1, gap: 1, delay: 2 }, { t: "mite", n: 12, gap: 0.5, delay: 6 }],
  [{ t: "tank", n: 6, gap: 1.8, delay: 0 }, { t: "warden", n: 6, gap: 1.8, delay: 3 }, { t: "speeder", n: 10, gap: 0.5, delay: 10 }],
  [{ t: "speeder", n: 12, gap: 0.5, delay: 0 }, { t: "warden", n: 8, gap: 1.4, delay: 4 }, { t: "tank", n: 6, gap: 1.6, delay: 10 }],
  [{ t: "overseer", n: 1, gap: 1, delay: 3 }, { t: "speeder", n: 10, gap: 0.6, delay: 8 }, { t: "tank", n: 4, gap: 2.0, delay: 14 }],
];

// Waves 9 and 12 (0-based 8 and 11) play the boss track and carry a boss.
const BOSS_WAVES = { 8: true, 11: true };
