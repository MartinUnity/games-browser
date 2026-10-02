// Neon Drift — tuning constants & wave definitions

const CFG = {
  W: 960, H: 600,
  SHIP_R: 12,
  ROT: 4.2,         // rad/s rotation
  THRUST: 340,      // accel px/s^2
  MAX_SPEED: 340,
  FRICTION: 0.6,    // per-second velocity damping
  BRAKE: 0.78,      // per-second multiplier while braking
  BULLET_SPEED: 560,
  BULLET_LIFE: 0.85, // s
  BULLET_LIMIT: 40,
  FIRE_RATE: 0.20,  // s between shots (base)
  TRAIL_LEN: 8,
  START_LIVES: 3,
  MAX_LIVES: 6,
  INVULN_T: 2.0,
  POWERUP_LIFE: 11, // s a power-up floats on screen
  POWERUP_EVERY: [9, 15],
  CLEAR_BONUS_BASE: 500,
  VICTORY_PER_LIFE: 150,
};

// Asteroid size definitions. splits = sizes spawned on death.
const ROCK_TYPES = {
  boss:   { radius: 92, hp: 22, score: 0, color: "#c060ff", splits: ["large", "large"] },
  large:  { radius: 46, hp: 3, score: 20, color: "#ffb040", splits: ["medium", "medium"] },
  medium: { radius: 28, hp: 2, score: 50, color: "#ffa040", splits: ["small", "small"] },
  small:  { radius: 16, hp: 1, score: 100, color: "#ff9050", splits: [] },
};

// Power-up definitions
const POWERUPS = [
  { id: "rapid",  icon: "\u26A1", name: "RAPID",    dur: 9,  w: 3, desc: "Fire 2x faster", color: "#ffe14d" },
  { id: "spread", icon: "\u2020", name: "SPREAD",   dur: 9,  w: 3, desc: "Fire a 3-shot spread", color: "#4de0ff" },
  { id: "shield", icon: "\u{1F6E1}\uFE0F", name: "SHIELD", dur: 0, w: 2, desc: "+1 shield charge (absorbs a hit)", color: "#7dffc0" },
  { id: "bomb",   icon: "\u2620", name: "BOMB",     dur: 0, w: 2, desc: "+1 screen-clear bomb", color: "#ff5d7a" },
];

// Wave definitions. rocks = target sizes to spawn. boss optional.
const WAVES = [
  { name: "FIRST BOUNTY", rocks: ["large", "large", "large"] },
  { name: "STEADY HAND", rocks: ["large", "large", "medium", "medium"] },
  { name: "SCATTER", rocks: ["large", "large", "medium", "small", "small", "small"] },
  { name: "THE SWARM", rocks: ["medium", "medium", "medium", "small", "small", "small", "small"] },
  { name: "HEAVY HITTERS", rocks: ["large", "large", "large", "medium", "medium", "small", "small"] },
  { name: "TITAN", rocks: [], boss: { name: "TITAN", hp: 16 } },
  { name: "MEASURED ROCKS", rocks: ["large", "large", "medium", "medium", "medium", "small", "small", "small"] },
  { name: "GAUNTLET", rocks: ["large", "large", "large", "large", "medium", "small", "small", "small", "small"] },
  { name: "STORM", rocks: ["large", "medium", "medium", "small", "small", "small", "small", "small", "small"] },
  { name: "LEVITHAN", rocks: [], boss: { name: "LEVITHAN", hp: 26 } },
];
