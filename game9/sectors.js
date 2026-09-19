// RIFT RUNNER — tuning constants, sector definitions, shop, canyon generator

const CFG = {
  W: 960, H: 600, COLW: 8,
  CRAFT_X: 170, CRAFT_R: 13,
  START_LIVES: 3, MAX_LIVES: 6,
  GRAVITY: 560, THRUST: 1520, MAX_UP: 380, MAX_DOWN: 540,
  BASE_FUEL: 100, DRAIN: 4.2, THRUST_DRAIN: 3.2,
  FUEL_CELL: 30, SHIELD_MAX: 4,
  BULLET_SPEED: 760, BULLET_LIFE: 2.4, FIRE_CD: 0.16,
  ENEMY_BULLET_SPEED: 300,
  COMBO_WINDOW: 3.0,
  MAGNET_BASE: 0,
  COL_START: 40, COL_START_Y: 300,
};

// Sector (canyon) definitions. Difficulty ramps from wide open lanes to
// narrow, obstacle-packed tunnels. S6 is the boss gauntlet.
const SECTORS = [
  { name: "FIRST LIGHT",  cols: 470, scroll: 160, gapBase: 250, gapMin: 150,
    spikeP: 0.06, crystalP: 0.05, droneGap: 110, shooters: 0, drain: 4.0, boss: false },
  { name: "SHARDWORKS",   cols: 500, scroll: 178, gapBase: 225, gapMin: 138,
    spikeP: 0.09, crystalP: 0.07, droneGap: 92,  shooters: 1, drain: 4.4, boss: false },
  { name: "THE PINCH",    cols: 540, scroll: 198, gapBase: 205, gapMin: 122,
    spikeP: 0.12, crystalP: 0.08, droneGap: 78,  shooters: 2, drain: 4.8, boss: false },
  { name: "GLASSMAZE",    cols: 580, scroll: 218, gapBase: 185, gapMin: 110,
    spikeP: 0.15, crystalP: 0.10, droneGap: 66,  shooters: 3, drain: 5.2, boss: false },
  { name: "RIFT SPINE",   cols: 620, scroll: 238, gapBase: 168, gapMin: 98,
    spikeP: 0.18, crystalP: 0.12, droneGap: 56,  shooters: 4, drain: 5.6, boss: false },
  { name: "THE WARDEN",   cols: 500, scroll: 150, gapBase: 300, gapMin: 220,
    spikeP: 0.02, crystalP: 0.02, droneGap: 70,  shooters: 2, drain: 3.4, boss: true },
];

// Persistent shop upgrades (spent with relics between sectors)
const SHOP = [
  { id: "thrust", icon: "\u25B2", name: "ION THRUST",    desc: "+12% thrust power",        max: 5,  cost: 10, per: 5 },
  { id: "tank",   icon: "\u26FF", name: "FUEL TANK",     desc: "+18% max fuel",            max: 5,  cost: 10, per: 5 },
  { id: "blaster",icon: "\u2716", name: "TWIN BLASTER",  desc: "+40% fire rate",           max: 4,  cost: 12, per: 6 },
  { id: "shield", icon: "\u{1F6E1}\uFE0F", name: "HULL PLATING", desc: "Start each sector with +1 shield", max: 3, cost: 14, per: 0 },
  { id: "magnet", icon: "\u25C9", name: "TRACTOR FIELD", desc: "Pull in nearby pickups",   max: 3,  cost: 12, per: 0 },
  { id: "score",  icon: "\u2605", name: "SCORE MATRIX",  desc: "+25% score",               max: 4,  cost: 10, per: 0 },
  { id: "life",   icon: "\u2665", name: "SPARE HULL",    desc: "+1 max life (max 6)",      max: 3,  cost: 16, per: 0 },
];

// Enemy drone archetypes
const DRONE_TYPES = {
  floater: { r: 12, color: "#40d0ff", hp: 2, pts: 40 },
  shooter: { r: 14, color: "#ff7040", hp: 3, pts: 80, fire: 2.4 },
  boss:    { r: 18, color: "#c060ff", hp: 4, pts: 120, fire: 2.0 },
};

// Deterministic PRNG so a sector plays the same way on retry.
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIN_PASS = 74;   // guaranteed flyable vertical gap everywhere

// Builds the canyon heightmaps + static feature lists for a sector.
function buildCanyon(sector, seed) {
  const W = CFG.W, H = CFG.H, COLW = CFG.COLW;
  const cols = sector.cols;
  const rng = makeRng(seed);
  const floor = new Float64Array(cols + 1);
  const ceil = new Float64Array(cols + 1);
  const floorH = new Float64Array(cols + 1); // obstacle height eaten from floor
  const ceilH = new Float64Array(cols + 1);  // obstacle height eaten from ceiling
  const PAD_TOP = 60, PAD_BOT = H - 18;
  const slopeC = 2.4, slopeG = 6;

  let center = H / 2, gap = sector.gapBase;
  const maxGap = PAD_BOT - PAD_TOP - 24;
  for (let i = 0; i <= cols; i++) {
    gap += (rng() * 2 - 1) * slopeG;
    if (gap < sector.gapMin) gap = sector.gapMin;
    if (gap > sector.gapBase + 45) gap = sector.gapBase + 45;
    if (gap > maxGap) gap = maxGap;
    const lo = PAD_TOP + gap / 2, hi = PAD_BOT - gap / 2;
    center += (rng() * 2 - 1) * slopeC;
    if (center < lo) center = lo;
    if (center > hi) center = hi;
    floor[i] = center + gap / 2;
    ceil[i] = center - gap / 2;
  }

  const effFloor = floor.slice(), effCeil = ceil.slice();
  const spikes = [], crystals = [];

  function canFit(side, i0, i1, h) {
    for (let c = i0; c < i1; c++) {
      const nf = floorH[c] + (side === "floor" ? h : 0);
      const nc = ceilH[c] + (side === "ceil" ? h : 0);
      if ((floor[c] - nf) - (ceil[c] + nc) < MIN_PASS) return false;
    }
    return true;
  }
  function commit(side, i0, i1, h) {
    for (let c = i0; c < i1; c++) {
      if (side === "floor") { floorH[c] += h; effFloor[c] = floor[c] - floorH[c]; }
      else { ceilH[c] += h; effCeil[c] = ceil[c] + ceilH[c]; }
    }
  }

  // Obstacles live only in the middle of the run (clean start + end zones).
  for (let i = 28; i < cols - 18; i += 2) {
    if (rng() < sector.spikeP) {
      const span = 2 + ((rng() * 2) | 0);
      const side = rng() < 0.5 ? "floor" : "ceil";
      const h = 24 + rng() * 42;
      if (canFit(side, i, i + span, h)) {
        commit(side, i, i + span, h);
        spikes.push({ col0: i, col1: i + span, side, h });
      }
    }
    if (rng() < sector.crystalP) {
      const span = 3 + ((rng() * 3) | 0);
      const side = rng() < 0.5 ? "floor" : "ceil";
      const h = 26 + rng() * 40;
      if (canFit(side, i, i + span, h)) {
        commit(side, i, i + span, h);
        crystals.push({ x: i * COLW, col0: i, col1: i + span, side, h, hp: 3, dead: false });
      }
    }
  }

  const effCenter = c => (effFloor[c] + effCeil[c]) / 2;
  const effGap = c => effFloor[c] - effCeil[c];

  const pickups = [], drones = [], checkpoints = [];

  // Checkpoints on wide sections, every ~110 cols.
  for (let i = 0; i <= cols; i += 110) {
    if (i === 0 || effGap(i) >= 110) checkpoints.push(i);
  }
  if (checkpoints[0] !== 0) checkpoints.unshift(0);

  // Fuel / relic / shield pickups along the corridor.
  for (let i = 40; i < cols - 20; i += 70 + ((rng() * 70) | 0)) {
    if (effGap(i) < 110) continue;
    const r = rng();
    const type = r < 0.30 ? "fuel" : (r < 0.16 ? "shield" : "relic");
    pickups.push({ x: i * COLW, y: effCenter(i), type });
  }

  // Static-in-world drones (the camera slides them into view from the right).
  const shooterFrac = sector.shooters / 6;
  for (let i = 70; i < cols - 20; i += sector.droneGap) {
    if (effGap(i) < 120) continue;
    const kind = rng() < shooterFrac ? "shooter" : "floater";
    const amp = Math.max(0, Math.min(40, effGap(i) / 2 - 34));
    drones.push({
      x: i * COLW, y0: effCenter(i), amp,
      phase: rng() * Math.PI * 2, speed: 1 + rng() * 2,
      kind, hp: DRONE_TYPES[kind].hp, dead: false, fireT: rng() * 2,
    });
  }

  return {
    cols, floor, ceil, effFloor, effCeil, spikes, crystals,
    pickups, drones, checkpoints,
    bossStartX: sector.boss ? (cols - 30) * COLW : 0,
  };
}

function canyonSample(arr, worldX) {
  const c = worldX / CFG.COLW;
  let i = Math.floor(c);
  const max = arr.length - 2;
  if (i < 0) i = 0;
  if (i > max) i = max;
  const t = c - i;
  return arr[i] * (1 - t) + arr[i + 1] * t;
}
