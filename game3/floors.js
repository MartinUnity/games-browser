/* ============================================================================
 * GRIM DELVE — configuration, enemy/boss definitions, floors and upgrades.
 * ==========================================================================*/
"use strict";

const CFG = {
  W: 960,             // logical playfield width
  H: 600,             // logical playfield height
  WALL: 26,           // stone wall thickness around the arena
  PLAYER_R: 13,
  PLAYER_SPEED: 240,  // px/s (keyboard / touch joystick)
  PLAYER_HP: 100,
  BOLT_SPEED: 540,
  BOLT_R: 4.5,
  BOLT_LIFE: 1.15,
  FIRE_DELAY: 0.38,   // seconds between shots
  PLAYER_DMG: 12,
  START_LIVES: 3,
  MAX_LIVES: 5,
  COMBO_WINDOW: 2.5,  // seconds a kill-streak stays alive
  HURT_INV: 0.9,      // i-frames after taking a hit
  RESPAWN_INV: 2.5,
  GEM_MAGNET: 95,     // px radius where gems fly to the player
  GEM_R: 6,
  MAX_FLOOR: 10,
  WAVE_PAUSE: 1.3,    // breather between waves
  SPAWN_WARN: 0.9,    // spawn-portal telegraph duration
  SPAWN_GAP: 0.25,    // stagger between individual spawns in a wave
  BOSS_DELAY: 1.2,    // pause after the last wave before the boss rises
  CLEAR_DELAY: 1.6,   // pause after the boss dies before stairs / victory
  STAIRS_R: 27,
  FLOOR_INTRO_TIME: 1.6,
  EBULLET_R: 5,
};

/* ---------------------------------------------------------------- enemies -- */
// `shoot` = ranged attacker: cd [min,max] s between volleys, `n` bolts with
// `spread` rad between them. `erratic` = bats, `dash` = wraiths.
const ENEMIES = {
  goblin:   { hp: 26,  speed: 95,  r: 13, pts: 50,  touch: 8,  gems: [1, 2], color: "#79c26b" },
  bat:      { hp: 14,  speed: 175, r: 11, pts: 40,  touch: 7,  gems: [1, 1], color: "#b06be8", erratic: true },
  skeleton: { hp: 42,  speed: 72,  r: 14, pts: 80,  touch: 9,  gems: [1, 2], color: "#d8d8e0",
              shoot: { cd: [1.8, 2.6], speed: 190, dmg: 10, n: 1 } },
  slime:    { hp: 95,  speed: 42,  r: 17, pts: 100, touch: 12, gems: [2, 3], color: "#3fb89b" },
  cultist:  { hp: 55,  speed: 82,  r: 14, pts: 120, touch: 9,  gems: [2, 3], color: "#c0503c",
              shoot: { cd: [2.4, 3.2], speed: 215, dmg: 9, n: 3, spread: 0.42 } },
  wraith:   { hp: 32,  speed: 150, r: 12, pts: 150, touch: 10, gems: [2, 3], color: "#7fd4ff", dash: true },
};

// Which enemy types roam each floor (0-based).
const FLOOR_POOL = [
  ["goblin", "goblin", "bat"],
  ["goblin", "goblin", "bat", "skeleton"],
  ["goblin", "bat", "skeleton", "slime"],
  ["goblin", "skeleton", "slime", "cultist"],
  ["bat", "skeleton", "cultist", "wraith"],
  ["skeleton", "slime", "cultist", "wraith"],
  ["slime", "cultist", "wraith", "skeleton"],
  ["cultist", "wraith", "slime", "skeleton"],
  ["wraith", "cultist", "slime", "wraith"],
  ["wraith", "wraith", "cultist", "skeleton"],
];

/* ------------------------------------------------------------------ bosses -- */
// One named boss at the end of every floor. patterns: aimed | ring | spiral | dash.
const BOSSES = [
  { name: "GRUB LORD",      hp: 280,  r: 32, speed: 55,  color: "#8bc34a", patterns: ["aimed"] },
  { name: "CRYPT WARDEN",   hp: 380,  r: 34, speed: 62,  color: "#cfd8dc", patterns: ["aimed", "ring"] },
  { name: "BONE COLLOSSUS", hp: 500,  r: 38, speed: 58,  color: "#eceff1", patterns: ["ring", "aimed"] },
  { name: "SWAMP MATRON",   hp: 600,  r: 38, speed: 72,  color: "#4db89b", patterns: ["aimed", "spiral"] },
  { name: "DARK KNIGHT",    hp: 720,  r: 36, speed: 92,  color: "#8a9bb0", patterns: ["ring", "dash"] },
  { name: "PLAGUE WITCH",   hp: 820,  r: 36, speed: 68,  color: "#9575cd", patterns: ["spiral", "aimed"] },
  { name: "FLESH GOLIATH",  hp: 950,  r: 42, speed: 48,  color: "#e57373", patterns: ["ring", "spiral"] },
  { name: "SHADOW FIEND",   hp: 1080, r: 36, speed: 108, color: "#5c6bc0", patterns: ["spiral", "dash"] },
  { name: "DREAD GARGOYLE", hp: 1250, r: 40, speed: 82,  color: "#78909c", patterns: ["ring", "spiral", "aimed"] },
  { name: "THE LICH KING",  hp: 1500, r: 44, speed: 88,  color: "#b39ddb", patterns: ["aimed", "ring", "spiral", "dash"], final: true },
];

/* ------------------------------------------------------------------ floors -- */
const FLOORS = [
  "The Damp Dark",
  "Goblin Warrens",
  "Bone Gallery",
  "Mire of Whispers",
  "The Crypt",
  "Halls of the Cult",
  "The Flesh Foundry",
  "Shadow Gallery",
  "Gargoyle Watch",
  "The Lich's Throne",
];

/* ---------------------------------------------------------------- upgrades -- */
// Bought in the shop between floors, paid in gems (◆). `costs[i]` is the price
// of the (i+1)th purchase. `max` = how many times it can be bought.
const UPGRADES = [
  { id: "dmg",      icon: "†", name: "Honed Bolts",     desc: "+15% bolt damage",      max: 5, costs: [5, 8, 12, 16, 22] },
  { id: "rate",     icon: "»", name: "Swift Draw",      desc: "+12% fire rate",        max: 4, costs: [5, 8, 12, 18] },
  { id: "speed",    icon: "❖", name: "Boots of Haste",  desc: "+8% move speed",        max: 4, costs: [4, 7, 10, 14] },
  { id: "vitality", icon: "♥", name: "Iron Heart",      desc: "+25 max HP, +25 HP",    max: 4, costs: [6, 10, 14, 20] },
  { id: "pierce",   icon: "≡", name: "Piercing Shot",   desc: "Bolts pierce +1 enemy", max: 3, costs: [10, 16, 24] },
  { id: "lives",    icon: "✚", name: "Second Wind",     desc: "+1 life",               max: 2, costs: [14, 22] },
  { id: "heal",     icon: "⚗", name: "Healing Draught", desc: "Restore 50% HP",        max: 99, costs: [7] },
];
