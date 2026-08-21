const CFG = {
  W: 960, H: 600,
  PLAYER_R: 13, PLAYER_SPEED: 260, PLAYER_HP: 100,
  BULLET_SPEED: 520, BULLET_R: 3.5, BULLET_LIFE: 1.4,
  PLAYER_FIRE_DELAY: 0.17, PLAYER_DMG: 10,
  START_LIVES: 3, MAX_LIVES: 5, HURT_INV: 0.85,
  MAX_WAVE: 10, WAVES_PER_LEVEL: [3, 3, 3, 3, 4, 4, 4, 4, 5, 5],
  WAVE_PAUSE: 2.0, SPAWN_WARN: 0.7, SPAWN_GAP: 0.15,
  BOSS_DELAY: 1.5, CLEAR_DELAY: 2.0, INTRO_T: 2.5,
  POWERUP_LIFE: 10, POWERUP_MAGNET: 80,
  MAX_PARTICLES: 120, MAX_BULLETS: 200, MAX_ENEMIES: 80,
  MAX_POWERUPS: 12, MAX_EBULLETS: 100,
  COMBO_WINDOW: 3.0,
  STAR_COUNT: 180, STAR_SPEED_MIN: 8, STAR_SPEED_MAX: 30,
};

const ENEMY_TYPES = {
  drifter: {
    hp: 18, speed: 80, r: 11, pts: 30, touch: 6, gold: [1, 3],
    color: "#f0c040", behavior: "chase"
  },
  blitzer: {
    hp: 10, speed: 200, r: 9, pts: 50, touch: 5, gold: [2, 4],
    color: "#ff6030", behavior: "erratic"
  },
  turret: {
    hp: 35, speed: 50, r: 14, pts: 80, touch: 8, gold: [3, 6],
    color: "#e040a0", behavior: "shoot",
    shoot: { cd: [1.6, 2.2], speed: 200, dmg: 8, n: 1 }
  },
  bruiser: {
    hp: 110, speed: 38, r: 19, pts: 130, touch: 14, gold: [5, 9],
    color: "#40c8d0", behavior: "chase"
  },
  bomber: {
    hp: 22, speed: 140, r: 12, pts: 70, touch: 0, gold: [2, 5],
    color: "#ff4040", behavior: "bomber"
  },
  shooter: {
    hp: 45, speed: 60, r: 13, pts: 100, touch: 7, gold: [4, 8],
    color: "#a060f0", behavior: "shoot",
    shoot: { cd: [1.2, 1.8], speed: 230, dmg: 7, n: 3, spread: 0.35 }
  },
  swarm: {
    hp: 8, speed: 165, r: 7, pts: 15, touch: 4, gold: [1, 2],
    color: "#60e860", behavior: "swarm"
  },
};

const BOSS_TYPES = [
  { name: "SENTINEL-1", hp: 250, r: 30, speed: 60, color: "#f0d040",
    patterns: ["aimed"], gold: 50 },
  { name: "RAVEN-X", hp: 340, r: 28, speed: 85, color: "#e06020",
    patterns: ["aimed", "ring"], gold: 60 },
  { name: "OBSIDIAN Golem", hp: 450, r: 34, speed: 45, color: "#d040a0",
    patterns: ["ring", "aimed"], gold: 70 },
  { name: "VOID REAPER", hp: 580, r: 32, speed: 75, color: "#c040e0",
    patterns: ["spiral", "aimed"], gold: 80 },
  { name: "PRISM CORE", hp: 720, r: 36, speed: 55, color: "#40e0d0",
    patterns: ["ring", "spiral", "aimed"], gold: 90 },
  { name: "NEBULA WRAITH", hp: 880, r: 34, speed: 80, color: "#8040f0",
    patterns: ["spiral", "ring", "dash"], gold: 100 },
  { name: "CHRONOS TITAN", hp: 1080, r: 40, speed: 50, color: "#f0a020",
    patterns: ["ring", "spiral", "aimed", "dash"], gold: 110 },
  { name: "VOID MOTHER", hp: 1300, r: 38, speed: 70, color: "#e02080",
    patterns: ["spiral", "aimed", "ring", "dash"], gold: 120 },
  { name: "THE SINGULARITY", hp: 1600, r: 42, speed: 60, color: "#40f0a0",
    patterns: ["ring", "spiral", "aimed", "dash"], gold: 130 },
  { name: "VOID OVERLORD", hp: 2200, r: 48, speed: 72, color: "#f0f040",
    patterns: ["ring", "spiral", "aimed", "dash"], gold: 200, final: true },
];

const LEVEL_NAMES = [
  "First Contact", "Scout Report", "Hard Landing",
  "Dark Sector", "Purge Protocol", "Iron Perimeter",
  "Deep Void", "Fractured Light", "Event Horizon",
  "The Overlord"
];

const SHOP_UPGRADES = [
  { id: "dmg",      icon: "\u2020", name: "Overclocked Bolts",  desc: "+15% damage",       max: 6, costs: [6, 10, 14, 20, 26, 34] },
  { id: "rate",     icon: "\u00BB", name: "Rapid Fire",         desc: "+12% fire rate",    max: 5, costs: [8, 12, 16, 22, 30] },
  { id: "speed",    icon: "\u2744", name: "Thruster Boost",     desc: "+8% speed",         max: 5, costs: [5, 8, 12, 16, 22] },
  { id: "vitality", icon: "\u2665", name: "Hull Reinforcement", desc: "+25 max HP, +25 HP", max: 5, costs: [8, 12, 18, 24, 32] },
  { id: "pierce",   icon: "\u275E", name: "Phase Rounds",       desc: "Bolts pierce +1",   max: 4, costs: [14, 20, 30, 40] },
  { id: "lives",    icon: "\u2726", name: "Spare Core",         desc: "+1 life",           max: 2, costs: [20, 30] },
  { id: "heal",     icon: "\u2695", name: "Emergency Repair",   desc: "Restore 50% HP",    max: 99, costs: [8] },
];

const POWERUP_TYPES = [
  { id: "shield",  icon: "\u25C7", color: "#40d0ff", desc: "Absorbs one hit",  dur: 0 },
  { id: "rapid",   icon: "\u26A1", color: "#ffe040", desc: "2x fire rate 8s",  dur: 8 },
  { id: "spread",  icon: "\u276B", color: "#ff8040", desc: "Spread shot 8s",   dur: 8 },
  { id: "homing",  icon: "\u27CD", color: "#80ff40", desc: "Homing bullets 8s", dur: 8 },
  { id: "emp",     icon: "\u25CE", color: "#ff4080", desc: "Clear screen",     dur: 0 },
  { id: "nuke",    icon: "\u26A1", color: "#ffffff", desc: "Screen nuke 5s",   dur: 5 },
];

const BOSS_PATTERNS = {
  aimed: { name: "aimed", desc: "Aimed burst" },
  ring:  { name: "ring",  desc: "360 ring" },
  spiral:{ name: "spiral", desc: "Rotating spiral" },
  dash:  { name: "dash",  desc: "Charge" },
};
