// NEON RINK - game22
// Tuning constants, rink geometry, nine-rival ladder

const CFG = {
  W: 960,
  H: 600,

  // ---------- rink surface ----------
  RINK_X0: 46,
  RINK_X1: 914,
  RINK_Y0: 62,
  RINK_Y1: 538,
  CORNER_R: 36,      // rounded corner radius of the surface
  GOAL_MOUTH: 120,   // vertical opening cut into each side wall
  GOAL_DEPTH: 30,    // pocket depth behind each wall
  POST_R: 6,         // goal-post nub radius
  GOAL_LINE: 10,     // px the puck centre must cross to count

  // ---------- puck ----------
  PUCK_R: 11,
  PUCK_FRICTION: 0.55, // velocity retained per second while sliding (lower = grabbier ice)
  PUCK_MIN_SPEED: 34,  // below this the puck counts as stalled
  PUCK_MAX_SPEED: 1000,
  WALL_BOUNCE: 0.92,
  POST_BOUNCE: 0.96,
  STEP_PX: 10,         // puck collision substep
  MAX_SUBSTEPS: 6,

  // ---------- mallets ----------
  MALLET_R: 19,
  P_SPEED: 680,     // px/s mallet top speed
  P_THRUST: 1300,   // px/s^2 keyboard acceleration
  P_STEER: 2.4e-5,  // error fraction left per second when the player steers (small = snappy)
  AI_STEER: 1.6e-3, // same, for rival mallets (bigger = lazier windup)
  MALLET_PUSH: 0.5, // how much of a mallet's own velocity transfers through the puck

  // ---------- rules ----------
  OVERTIME: 35,     // sudden-death seconds
  WARN_AT: 10,      // seconds left that trigger the on-ice warning banner
  STALL_LIMIT: 5,   // seconds of dead puck before the faceoff is replayed

  // ---------- scoring ----------
  GOAL_BASE: 150,
  RAPID_WINDOW: 8,  // s between goals that keeps a rally alive
  RAPID_BONUS: 90,  // x streak
  SHOT_BONUS: 2,    // per px/s of strike speed, x mult
  MARGIN_BONUS: 140,
  TIME_BONUS: 14,   // per 5 s left, x mult
  SHUTOUT_BONUS: 900,
  WIN_BONUS: 6000,
  MAX_MULT: 6,

  // ---------- versus ----------
  VERSUS_GOALS: 7,
  VERSUS_TIME: 180,
};

// derived geometry — shared by render.js and game.js
const MIDX = (CFG.RINK_X0 + CFG.RINK_X1) / 2;
const CY = (CFG.RINK_Y0 + CFG.RINK_Y1) / 2;
const RINK_W = CFG.RINK_X1 - CFG.RINK_X0;
const RINK_H = CFG.RINK_Y1 - CFG.RINK_Y0;
const HALF_MOUTH = CFG.GOAL_MOUTH / 2;

// speed multiplier ramps with the ladder, capped
function multOf(rivalNum) {
  return Math.min(CFG.MAX_MULT, 1 + Math.floor((rivalNum - 1) / 2));
}

// Nine rivals. speed: mallet px/s, react: s between decisions, error: rad of aim
// scatter, depth: px the guard parks in front of its own net, race: goals to take
// the match, time: seconds on the clock. Perks: drift (ice current px/s), driftFlip
// (current reverses every N s), slick (puck slides farther), vortex (tractor at centre
// px/s), size (mallet scale), mallets (1 or 2).
const RIVALS = [
  { name: "FIRST SHIFT",   quirk: "SLOW · WILD SHOTS",              speed: 185, react: 0.62, error: 0.36, depth: 74, race: 3, time: 85, size: 1.0, mallets: 1 },
  { name: "CROSSWIND",     quirk: "ICE CURRENT PUSHES RIGHT",       speed: 215, react: 0.55, error: 0.30, depth: 70, race: 3, time: 95, size: 1.0, mallets: 1, drift: { x: 70, y: 0 } },
  { name: "TWIN PROTOCOL", quirk: "TWO MALLETS · STRIKE + GUARD",   speed: 245, react: 0.50, error: 0.26, depth: 66, race: 4, time: 100, size: 1.0, mallets: 2 },
  { name: "SLICK CIRCUIT", quirk: "LOW-FRICTION ICE · LONG SLIDES", speed: 255, react: 0.46, error: 0.24, depth: 62, race: 4, time: 105, size: 1.0, mallets: 1, slick: 1.22 },
  { name: "THE MAW",       quirk: "HEAVY MALLET · BRUTE HITS",      speed: 260, react: 0.44, error: 0.22, depth: 78, race: 5, time: 110, size: 1.35, mallets: 1 },
  { name: "VORTEX RING",   quirk: "CENTRE TRACTOR PULLS THE PUCK",  speed: 285, react: 0.40, error: 0.20, depth: 60, race: 5, time: 115, size: 1.0, mallets: 1, vortex: 165 },
  { name: "SWITCHBACK",    quirk: "CURRENT FLIPS EVERY 12 S",       speed: 300, react: 0.38, error: 0.18, depth: 64, race: 5, time: 120, size: 1.0, mallets: 1, drift: { x: 80, y: 0 }, driftFlip: 12 },
  { name: "NEEDLEWORK",    quirk: "NEEDLE THIN · DEAD-EYE AIM",     speed: 375, react: 0.30, error: 0.06, depth: 58, race: 6, time: 130, size: 0.8, mallets: 1 },
  { name: "THE CORE",      quirk: "BOSS · TWIN GUARD · FAST",       speed: 405, react: 0.24, error: 0.10, depth: 46, race: 7, time: 150, size: 1.15, mallets: 2, boss: true },
];

function quirksOf(R) {
  return R.quirk + " · MULT ×" + multOf(RIVALS.indexOf(R) + 1);
}

// ---------- seeded random (rink dressing) ----------

function seededRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
