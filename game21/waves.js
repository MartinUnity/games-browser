// NEON SENTINEL - game21
// Tuning constants, wave table

const CFG = {
  W: 960,
  H: 600,
  GROUND_Y: 566,        // top of the ground strip
  // batteries: three launchers, ammo reloads each wave
  BATTERY_AMMO: 10,
  INTERCEPTOR_SPEED: 420,   // px/s interceptor travel
  BLAST_GROW: 190,          // px/s blast radius growth
  BLAST_MAX_R: 62,          // px full blast radius
  BLAST_HOLD: 0.35,         // s at full radius before shrinking
  SMART_BLAST_MAX_R: 260,   // smart bomb screen-clear radius
  SMARTS_PER_WAVE: 1,
  // cities
  CITY_COUNT: 6,
  REBUILD_EVERY: 2,         // one city rebuilt after every N cleared waves
  // enemy speeds (px/s, scaled per wave)
  WARHEAD_SPEED: 55,
  MIRV_SPLIT_Y: 0.42,       // fraction of H where MIRVs split
  SEEKER_DODGE: 95,         // px/s seeker dodge acceleration away from blasts
  // scoring
  WARHEAD_BASE: 25,
  MIRV_BASE: 50,
  SEEKER_BASE: 125,
  CARRIER_BASE: 2000,
  AMMO_BONUS: 5,            // per unused interceptor × mult
  CITY_BONUS: 100,          // per surviving city × mult
  WIN_BONUS: 5000,
  MAX_MULT: 6,
};

// Nine waves. count: enemy warheads; mirv: fraction that split mid-fall;
// seekers: dodging smart bombs; carrier: boss satellite on wave 9.
const WAVES = [
  { name: "FIRST CONTACT",    quirk: "SLOW WARHEADS · LIGHT SALVO",      count: 10, mirv: 0.0,  seekers: 0, speed: 0.8, salvo: 2.4, boss: false },
  { name: "PICKING UP",       quirk: "MORE WARHEADS · FASTER FALL",      count: 14, mirv: 0.1,  seekers: 0, speed: 0.95, salvo: 2.1, boss: false },
  { name: "MIRV RAIN",        quirk: "SPLITTING WARHEADS",               count: 16, mirv: 0.25, seekers: 0, speed: 1.05, salvo: 1.9, boss: false },
  { name: "THE SEEKERS",      quirk: "SMART BOMBS DODGE YOUR BLASTS",    count: 16, mirv: 0.2,  seekers: 2, speed: 1.15, salvo: 1.8, boss: false },
  { name: "CROSSFIRE",        quirk: "DENSE SALVOS · FAST FALL",         count: 22, mirv: 0.3,  seekers: 2, speed: 1.25, salvo: 1.5, boss: false },
  { name: "SEEKER STORM",     quirk: "MORE SEEKERS · TIGHTER TIMING",    count: 22, mirv: 0.25, seekers: 3, speed: 1.35, salvo: 1.4, boss: false },
  { name: "FIRESTORM",        quirk: "HEAVY MIRV RAIN · FAST SALVOS",    count: 28, mirv: 0.4,  seekers: 3, speed: 1.45, salvo: 1.2, boss: false },
  { name: "THE GAUNTLET",     quirk: "EVERYTHING AT ONCE",               count: 32, mirv: 0.4,  seekers: 4, speed: 1.55, salvo: 1.1, boss: false },
  { name: "THE CORE CARRIER", quirk: "BOSS · CARRIER DROPS WARHEADS",    count: 18, mirv: 0.3,  seekers: 3, speed: 1.3,  salvo: 1.6, boss: true },
];

function quirksOf(W) {
  return W.quirk + " · MULT ×" + multOf(WAVES.indexOf(W) + 1);
}

// score multiplier ramps every two waves, capped
function multOf(waveNum) {
  return Math.min(CFG.MAX_MULT, 1 + Math.floor((waveNum - 1) / 2));
}

// battery / city layout — deterministic across waves
const BATTERY_X = [120, 480, 840];
const CITY_X = [215, 315, 415, 545, 645, 745];

// ---------- seeded random ----------

function seededRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
