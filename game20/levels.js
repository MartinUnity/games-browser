// NEON LANDER - game20
// Tuning constants, level table, terrain generation

const CFG = {
  W: 960,
  H: 600,
  LIVES: 3,
  SHIP_R: 14,          // collision radius
  THRUST: 460,         // px/s^2 main engine
  ROT_SPEED: 2.6,      // rad/s max rotation
  ROT_DAMP: 0.92,      // angular velocity damping per second (frame-rate independent approx)
  FUEL_RATE: 22,       // fuel units per second while thrusting
  MAX_FUEL: 140,
  EXTRA_LIFE_AT: 10000,
  MAX_LIVES: 5,
  // landing thresholds
  MAX_VY: 75,          // max vertical speed for a safe landing
  MAX_VX: 38,          // max horizontal speed
  MAX_TILT: 0.26,      // max angle from vertical (rad, ~15 deg)
  // scoring
  LAND_BASE: 1000,
  FUEL_BONUS: 10,      // per fuel unit remaining
  SOFT_BONUS: 500,     // max softness bonus
  PAR_BONUS: 10,       // per second under par
  CLEAR_BONUS: 1000,
  WIN_BONUS: 5000,
  PICKUP_SCORE: 150,
};

// Each level defines terrain shape, physics, and landing pads.
// pad: { x: 0..1 (relative), w: px width, yOff: px above base terrain, move: px/s horizontal drift (0 = static) }
// fuelPickups: number of floating fuel canisters
const LEVELS = [
  { name: "FIRST TOUCHDOWN", gravity: 240, wind: 0,    fuel: 120, seed: 101, par: 45,
    pads: [{ x: 0.55, w: 90, yOff: 0 }], pickups: 1, quirk: "GENTLE GRAVITY · WIDE PAD" },
  { name: "STABLE APPROACH", gravity: 300, wind: 15,   fuel: 110, seed: 202, par: 50,
    pads: [{ x: 0.30, w: 80, yOff: 20 }, { x: 0.70, w: 70, yOff: -10 }], pickups: 2, quirk: "LIGHT CROSSWIND" },
  { name: "GALE FORCE",      gravity: 320, wind: 45,   fuel: 100, seed: 303, par: 55,
    pads: [{ x: 0.50, w: 65, yOff: 0 }], pickups: 2, quirk: "STRONG WIND · NARROW PAD" },
  { name: "LOW GRAVITY",     gravity: 160, wind: -20,  fuel: 100, seed: 404, par: 60,
    pads: [{ x: 0.25, w: 75, yOff: 30 }, { x: 0.75, w: 75, yOff: 30 }], pickups: 2, quirk: "MOON GRAVITY · FLOATY" },
  { name: "HEAVY WORLD",     gravity: 420, wind: 0,    fuel: 90,  seed: 505, par: 55,
    pads: [{ x: 0.50, w: 55, yOff: 0 }], pickups: 3, quirk: "HIGH GRAVITY · TIGHT PAD" },
  { name: "CANYON RUN",      gravity: 300, wind: 25,   fuel: 95,  seed: 606, par: 65,
    pads: [{ x: 0.50, w: 50, yOff: 60 }], pickups: 3, quirk: "DEEP CANYON · PRECISION" },
  { name: "DRIFTING PADS",   gravity: 280, wind: 35,   fuel: 90,  seed: 707, par: 70,
    pads: [{ x: 0.35, w: 60, yOff: 10, move: 40 }, { x: 0.70, w: 55, yOff: -5, move: -30 }], pickups: 3, quirk: "MOVING PLATFORMS" },
  { name: "FUEL CRISIS",     gravity: 340, wind: 20,   fuel: 65,  seed: 808, par: 75,
    pads: [{ x: 0.50, w: 60, yOff: 0 }], pickups: 5, quirk: "LOW FUEL · FIND CANISTERS" },
  { name: "THE FINAL APPROACH", gravity: 380, wind: 55, fuel: 80, seed: 909, par: 80, boss: true,
    pads: [{ x: 0.50, w: 42, yOff: 20, move: 55 }], pickups: 4, quirk: "BOSS · MOVING PAD · GALE WIND" },
];

function quirksOf(L) {
  return L.quirk + " · PAR " + L.par + "S";
}

// ---------- seeded random ----------

function seededRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

// ---------- terrain generation ----------

// Generates a Float32Array of length W with the ground Y at each x pixel.
// Uses layered sine waves for smooth hills, then flattens pad regions.
function generateTerrain(seed, pads) {
  const rnd = seededRand(seed);
  const W = CFG.W;
  const heights = new Float32Array(W);

  // 4 sine waves with random params
  const waves = [];
  for (let i = 0; i < 4; i++) {
    waves.push({
      amp: 18 + rnd() * 55,
      freq: (2 + rnd() * 5) * Math.PI * 2 / W, // integer number of cycles across width
      phase: rnd() * Math.PI * 2,
    });
  }

  const baseY = CFG.H - 70 - rnd() * 30;

  for (let x = 0; x < W; x++) {
    let h = baseY;
    for (const w of waves) {
      h += w.amp * Math.sin(w.freq * x + w.phase);
    }
    // small jaggedness
    h += (rnd() - 0.5) * 6;
    heights[x] = h;
  }

  // smooth (3 passes of moving average)
  for (let pass = 0; pass < 3; pass++) {
    const copy = new Float32Array(heights);
    for (let x = 1; x < W - 1; x++) {
      heights[x] = (copy[x - 1] + copy[x] * 2 + copy[x + 1]) / 4;
    }
  }

  // clamp to screen
  for (let x = 0; x < W; x++) {
    heights[x] = Math.max(CFG.H * 0.35, Math.min(CFG.H - 8, heights[x]));
  }

  // save raw heights before flattening pads (for moving-pad restoration)
  const rawHeights = new Float32Array(heights);

  // flatten pads and record their Y
  const padData = [];
  for (const p of pads) {
    const cx = Math.floor(p.x * W);
    const halfW = Math.floor(p.w / 2);
    const startX = Math.max(0, cx - halfW);
    const endX = Math.min(W - 1, cx + halfW);
    // pad Y: average terrain height in the pad region, then apply offset
    let sum = 0, cnt = 0;
    for (let x = startX; x <= endX; x++) { sum += heights[x]; cnt++; }
    const padY = (cnt ? sum / cnt : baseY) + p.yOff;
    for (let x = startX; x <= endX; x++) heights[x] = padY;
    // smooth pad edges (blend 6px on each side)
    for (let x = startX - 6, k = 0; x < startX; x++, k++) {
      if (x < 0) continue;
      const t = k / 6;
      heights[x] = heights[x] * t + padY * (1 - t);
    }
    for (let x = endX + 1, k = 5; x <= endX + 6; x++, k--) {
      if (x >= W) continue;
      const t = k / 6;
      heights[x] = heights[x] * t + padY * (1 - t);
    }
    padData.push({ x: cx, startX, endX, y: padY, w: p.w, move: p.move || 0, baseX: cx });
  }

  return { heights, rawHeights, pads: padData, baseY };
}

// Rebuild terrain from raw heights + current pad positions.
// Used each frame so moving pads don't leave permanent scars.
function applyPadsToTerrain(rawHeights, pads, out) {
  const W = CFG.W;
  out.set(rawHeights);
  for (const p of pads) {
    const halfW = Math.round(p.w / 2);
    const startX = Math.max(0, p.startX);
    const endX = Math.min(W - 1, p.endX);
    for (let x = startX; x <= endX; x++) out[x] = p.y;
    // smooth edges
    for (let x = startX - 6, k = 0; x < startX; x++, k++) {
      if (x < 0) continue;
      const t = k / 6;
      out[x] = out[x] * t + p.y * (1 - t);
    }
    for (let x = endX + 1, k = 5; x <= endX + 6; x++, k--) {
      if (x >= W) continue;
      const t = k / 6;
      out[x] = out[x] * t + p.y * (1 - t);
    }
  }
}

// Sample terrain height at a given x (with linear interpolation)
function terrainAt(heights, x) {
  if (x <= 0) return heights[0];
  if (x >= CFG.W - 1) return heights[CFG.W - 1];
  const xi = Math.floor(x);
  const frac = x - xi;
  return heights[xi] * (1 - frac) + heights[xi + 1] * frac;
}

// Check if x is within any pad's flat region
function padAt(pads, x) {
  for (const p of pads) {
    if (x >= p.startX && x <= p.endX) return p;
  }
  return null;
}
