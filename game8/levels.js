// Frostfall — tuning constants & level definitions

const CFG = {
  W: 960, H: 600,
  LAUNCH_X: 480, LAUNCH_Y: 560,   // launcher (cannon) position
  FIRE_SPEED: 900,                 // launch speed (px/s)
  GRAV: 700,                       // downward gravity (px/s^2)
  WALL_E: 0.88,                    // wall restitution (energy kept)
  CRYSTAL_E: 0.82,                 // crystal restitution
  MAX_SPEED: 1400,                 // ball speed cap
  BASE_BALL_R: 9,                  // base ball radius
  START_LIVES: 3, MAX_LIVES: 6,
  COMBO_WINDOW: 3.0,               // seconds to keep the combo alive
  POWERUP_DROP: 0.12,              // chance a broken crystal drops a power-up
  POWERUP_LIFE: 9.0,               // seconds a power-up stays before fading
  SUBSTEP: 240,                    // physics sub-steps per second
  AIM_MAX: 1.25,                   // max aim angle from straight-up (rad)
  CLEAR_FRAG: 6,                   // fragments earned per cleared level (base)
};

// Crystal types. Movement is a property of the type, set at spawn time.
const CRYSTAL_TYPES = {
  ice:   { r: 16, hp: 1,  pts: 10, color: "#7fd8ff", glow: "127,216,255" },
  frost: { r: 16, hp: 2,  pts: 20, color: "#4da6ff", glow: "77,166,255" },
  shard: { r: 11, hp: 1,  pts: 5,  color: "#c8efff", glow: "200,239,255" },
  ember: { r: 18, hp: 2,  pts: 25, color: "#ff9d40", glow: "255,157,64" },
  split: { r: 16, hp: 2,  pts: 20, color: "#7dff8f", glow: "125,255,143" },
  guard: { r: 20, hp: 4,  pts: 40, color: "#ff6fae", glow: "255,111,174" },
  core:  { r: 28, hp: 10, pts: 25, color: "#c89fff", glow: "200,159,255" },
};

// Temporary power-ups dropped by broken crystals.
const POWERUPS = [
  { id: "multi",  icon: "\u00D73", name: "TRISHOT", dur: 0,  w: 3, desc: "Your next 2 shots fire 3 balls" },
  { id: "freeze", icon: "\u2744", name: "FREEZE",  dur: 8,  w: 2, desc: "All crystals stop for 8s" },
  { id: "wide",   icon: "\u25CE", name: "WIDE",    dur: 12, w: 2, desc: "Balls grow +40% for 12s" },
  { id: "pierce", icon: "\u21F6", name: "PIERCE",  dur: 8,  w: 2, desc: "Balls pass through crystals for 8s" },
  { id: "net",    icon: "\u25A3", name: "NET",     dur: 0,  w: 2, desc: "+1 catch charge (catches a falling ball)" },
];

// Shop upgrades (spent between levels, persist for the run). Currency: fragments.
const SHOP = [
  { id: "over",  icon: "\u25B2", name: "OVERCHARGE", desc: "+1 ball damage",                max: 3, cost: 8,  per: 6 },
  { id: "bulk",  icon: "\u25CF", name: "BULK",       desc: "+12% ball size",                max: 3, cost: 8,  per: 6 },
  { id: "ammo",  icon: "\u2795", name: "EXTRA AMMO", desc: "+1 ball per level",             max: 3, cost: 10, per: 6 },
  { id: "score", icon: "\u2605", name: "SCORE BOOST",desc: "+25% score",                    max: 4, cost: 10, per: 6 },
  { id: "chain", icon: "\u26A1", name: "CHAIN",      desc: "30% chance to zap a neighbor",  max: 2, cost: 14, per: 8 },
  { id: "net",   icon: "\u25A3", name: "NET START",  desc: "Start each level with 1 net",   max: 2, cost: 12, per: 8 },
  { id: "life",  icon: "\u2665", name: "SECOND WIND",desc: "+1 max life (max 3)",           max: 3, cost: 15, per: 0 },
];

// Level definitions. crystals = [type, x, y]; boss flag on the final level.
const LEVELS = [
  {
    name: "FIRST FROST", balls: 8,
    crystals: [
      ["ice", 240, 180], ["ice", 360, 150], ["ice", 480, 130], ["ice", 600, 150],
      ["ice", 720, 180], ["ice", 360, 250], ["ice", 480, 250], ["ice", 600, 250],
    ],
  },
  {
    name: "FROST LINE", balls: 9,
    crystals: [
      ["frost", 200, 160], ["frost", 400, 160], ["frost", 600, 160], ["frost", 800, 160],
      ["ice", 300, 240], ["ice", 500, 240], ["ice", 700, 240],
      ["ice", 200, 320], ["ice", 400, 320], ["ice", 600, 320], ["ice", 800, 320],
    ],
  },
  {
    name: "SHARD DRIFT", balls: 9,
    crystals: [
      ["shard", 240, 140], ["shard", 360, 180], ["shard", 480, 140], ["shard", 600, 180],
      ["shard", 720, 140], ["shard", 300, 300], ["shard", 480, 300], ["shard", 660, 300],
      ["ice", 480, 240],
    ],
  },
  {
    name: "EMBER CACHE", balls: 10,
    crystals: [
      ["ember", 280, 200], ["ember", 680, 200],
      ["ice", 200, 150], ["ice", 360, 150], ["ice", 600, 150], ["ice", 760, 150],
      ["frost", 480, 150], ["frost", 480, 300],
    ],
  },
  {
    name: "SPLIT FORMATION", balls: 10,
    crystals: [
      ["split", 360, 180], ["split", 600, 180],
      ["ice", 240, 150], ["ice", 480, 150], ["ice", 720, 150],
      ["frost", 360, 300], ["frost", 600, 300],
      ["shard", 240, 240], ["shard", 720, 240],
    ],
  },
  {
    name: "GUARDIAN ICE", balls: 11,
    crystals: [
      ["guard", 320, 220], ["guard", 640, 220],
      ["ice", 240, 140], ["ice", 480, 140], ["ice", 720, 140],
      ["frost", 480, 280],
      ["ember", 320, 340], ["ember", 640, 340],
    ],
  },
  {
    name: "DEEP COLD", balls: 12,
    crystals: [
      ["ice", 200, 140], ["ice", 360, 140], ["ice", 520, 140], ["ice", 680, 140], ["ice", 840, 140],
      ["frost", 280, 240], ["frost", 520, 240], ["frost", 760, 240],
      ["shard", 360, 320], ["shard", 680, 320],
      ["ember", 480, 200],
    ],
  },
  {
    name: "GLACIER", balls: 12,
    crystals: [
      ["guard", 240, 180], ["guard", 720, 180],
      ["frost", 360, 140], ["frost", 600, 140],
      ["split", 480, 240],
      ["ember", 360, 320], ["ember", 600, 320],
      ["ice", 200, 300], ["ice", 760, 300],
      ["shard", 480, 140],
    ],
  },
  {
    name: "THE GLACIAL CORE", balls: 12, boss: true,
    crystals: [
      ["core", 480, 220],
      ["ice", 240, 180], ["ice", 720, 180], ["ice", 360, 300], ["ice", 600, 300],
    ],
  },
];
