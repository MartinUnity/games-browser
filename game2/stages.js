/* ============================================================================
 * STARFALL — configuration, enemy types, power-ups and stage definitions.
 * ==========================================================================*/
"use strict";

const CFG = {
  W: 600,             // logical playfield width
  H: 800,             // logical playfield height (portrait)
  PLAYER_SPEED: 470,  // px/s (keyboard)
  PLAYER_R: 13,
  FIRE_RATE: 7,       // shots/s per barrel
  BULLET_SPEED: 640,
  EBULLET_SPEED: 230,
  START_LIVES: 3,
  MAX_LIVES: 5,
  START_BOMBS: 3,
  MAX_BOMBS: 5,
  RESPAWN_INVULN: 2.4,
  RAPID_TIME: 8,
  RAPID_MULT: 1.6,
  COMBO_WINDOW: 2.4,  // seconds a kill-streak stays alive
  STAGE_INTRO_TIME: 2.4,
  CLEAR_DELAY: 3.2,   // pause after the boss is destroyed
  BOMB_DAMAGE: 12,
  BULLET_PTS: 10,     // for shooting down enemy fire
  POWERUP_FALL: 130,
  POWERUP_R: 16,
};

// Enemy types. `fire` is shots per second (0 = harmless).
const ENEMIES = {
  drone:  { hp: 1, pts: 100, r: 14, speed: 115, fire: 0,   color: "#ff9d2e" },
  darter: { hp: 1, pts: 150, r: 12, speed: 160, fire: 0,   color: "#ff5a3c" },
  weaver: { hp: 2, pts: 250, r: 16, speed: 125, fire: 0.8, color: "#2ee6c8" },
  gunner: { hp: 3, pts: 300, r: 17, speed: 95,  fire: 1.0, color: "#b06bff" },
  elite:  { hp: 2, pts: 400, r: 15, speed: 195, fire: 1.2, color: "#ff4dd8" },
  tank:   { hp: 7, pts: 500, r: 26, speed: 55,  fire: 0.7, color: "#c0c8d8" },
};

const POWERUPS = {
  POWER:  { color: "#ffe14d", label: "P", name: "Power Up" },
  SHIELD: { color: "#3d7bff", label: "S", name: "Shield" },
  RAPID:  { color: "#ff9d2e", label: "R", name: "Rapid Fire" },
  BOMB:   { color: "#2ee6c8", label: "B", name: "Extra Bomb" },
  LIFE:   { color: "#ff4d6d", label: "+", name: "Extra Life" },
};

const POWERUP_TABLE = [
  ["POWER", 30], ["RAPID", 22], ["SHIELD", 18], ["BOMB", 16], ["LIFE", 8],
];
const DROP_CHANCE = 0.13;

/* ------------------------------------------------------------------ stages */
// Each stage: name, music track, difficulty multipliers, wave schedule and a
// boss. A wave is a list of spawn items; each item spawns `n` enemies of
// `type` starting `gap` seconds apart, offset by `spread` px each from the
// centre point `x` (fraction of the field width). Weaver items fly in from
// the left ("L") / right ("R") edge at height `y` (fraction) instead.
const sp = (type, n, x, gap, spread) => ({ type, n, x, gap, spread });
const sw = (type, n, side, y, gap) => ({ type, n, side, y, gap });

const STAGES = [
  {
    name: "First Contact", music: "stage1",
    speed: 1.0, bullet: 1.0,
    waves: [
      { t: 1,  items: [sp("drone", 4, 0.5, 0.5, 100)] },
      { t: 7,  items: [sp("drone", 5, 0.3, 0.35, 70), sp("drone", 5, 0.7, 0.35, 70)] },
      { t: 14, items: [sp("darter", 3, 0.5, 1.0, 0)] },
      { t: 20, items: [sp("drone", 6, 0.5, 0.3, 80)] },
      { t: 26, items: [sp("gunner", 2, 0.5, 3.5, 260)] },
      { t: 33, items: [sp("darter", 4, 0.5, 0.8, 0), sp("drone", 4, 0.5, 0.4, 90)] },
    ],
    boss: { name: "WARDEN", hp: 55, color: "#ff5a3c", bossAt: 40 },
  },
  {
    name: "Drone Swarm", music: "stage1",
    speed: 1.06, bullet: 1.09,
    waves: [
      { t: 1,  items: [sp("drone", 5, 0.5, 0.3, 85)] },
      { t: 6,  items: [sp("drone", 4, 0.25, 0.4, 70), sp("drone", 4, 0.75, 0.4, 70)] },
      { t: 12, items: [sp("darter", 4, 0.5, 0.7, 0)] },
      { t: 18, items: [sp("drone", 7, 0.5, 0.22, 70)] },
      { t: 25, items: [sw("weaver", 2, "L", 0.2, 1.2), sw("weaver", 2, "R", 0.32, 1.2)] },
      { t: 32, items: [sp("gunner", 2, 0.5, 4, 240), sp("darter", 3, 0.5, 0.9, 0)] },
      { t: 39, items: [sp("drone", 8, 0.5, 0.18, 60)] },
    ],
    boss: { name: "SPECTER", hp: 75, color: "#9d6bff", bossAt: 46 },
  },
  {
    name: "Crossfire", music: "stage2",
    speed: 1.12, bullet: 1.18,
    waves: [
      { t: 1,  items: [sw("weaver", 2, "L", 0.25, 1.2), sw("weaver", 2, "R", 0.35, 1.2)] },
      { t: 8,  items: [sp("gunner", 2, 0.5, 3.5, 260)] },
      { t: 15, items: [sp("drone", 6, 0.5, 0.3, 80), sp("darter", 3, 0.5, 0.8, 0)] },
      { t: 22, items: [sw("weaver", 2, "L", 0.3, 1.1), sw("weaver", 2, "R", 0.45, 1.1), sp("gunner", 1, 0.5, 0, 0)] },
      { t: 30, items: [sp("darter", 5, 0.5, 0.6, 0)] },
      { t: 36, items: [sw("weaver", 3, "L", 0.3, 1.0), sw("weaver", 3, "R", 0.4, 1.0), sp("drone", 4, 0.5, 0.4, 90)] },
    ],
    boss: { name: "MANTIS", hp: 95, color: "#2ee6c8", bossAt: 44 },
  },
  {
    name: "Heavy Metal", music: "stage2",
    speed: 1.18, bullet: 1.27,
    waves: [
      { t: 1,  items: [sp("tank", 1, 0.5, 0, 0), sp("drone", 4, 0.2, 0.4, 60)] },
      { t: 9,  items: [sp("tank", 2, 0.5, 6, 200)] },
      { t: 18, items: [sp("elite", 3, 0.5, 1.2, 160)] },
      { t: 26, items: [sp("gunner", 2, 0.5, 3, 240), sp("darter", 4, 0.5, 0.7, 0)] },
      { t: 34, items: [sp("tank", 1, 0.5, 0, 0), sp("elite", 2, 0.5, 1.6, 0)] },
      { t: 41, items: [sp("drone", 8, 0.5, 0.18, 60)] },
    ],
    boss: { name: "JUGGERNAUT", hp: 115, color: "#ff9d2e", bossAt: 50 },
  },
  {
    name: "The Gauntlet", music: "stage3",
    speed: 1.24, bullet: 1.36,
    waves: [
      { t: 1,  items: [sp("drone", 6, 0.5, 0.25, 75)] },
      { t: 6,  items: [sp("elite", 4, 0.5, 1.0, 150)] },
      { t: 13, items: [sw("weaver", 2, "L", 0.2, 1.0), sw("weaver", 2, "R", 0.3, 1.0), sw("weaver", 2, "L", 0.5, 1.0)] },
      { t: 20, items: [sp("tank", 2, 0.5, 5, 220)] },
      { t: 28, items: [sp("darter", 6, 0.5, 0.5, 0)] },
      { t: 35, items: [sp("gunner", 3, 0.5, 3, 180)] },
      { t: 43, items: [sp("elite", 4, 0.5, 0.9, 140), sp("drone", 5, 0.5, 0.3, 80)] },
    ],
    boss: { name: "OBSIDIAN", hp: 135, color: "#c0c8d8", bossAt: 52 },
  },
  {
    name: "Elite Squad", music: "stage3",
    speed: 1.3, bullet: 1.45,
    waves: [
      { t: 1,  items: [sp("elite", 5, 0.5, 0.8, 120)] },
      { t: 9,  items: [sp("gunner", 2, 0.5, 3.5, 260)] },
      { t: 17, items: [sp("elite", 3, 0.3, 1.0, 0), sp("elite", 3, 0.7, 1.0, 0)] },
      { t: 25, items: [sw("weaver", 2, "L", 0.25, 1.0), sw("weaver", 2, "R", 0.4, 1.0), sp("tank", 1, 0.5, 0, 0)] },
      { t: 33, items: [sp("darter", 8, 0.5, 0.4, 0)] },
      { t: 40, items: [sp("elite", 6, 0.5, 0.7, 90)] },
    ],
    boss: { name: "HYDRA", hp: 155, color: "#ff4dd8", bossAt: 49 },
  },
  {
    name: "Storm Front", music: "stage4",
    speed: 1.36, bullet: 1.54,
    waves: [
      { t: 1,  items: [sp("drone", 8, 0.5, 0.2, 60)] },
      { t: 7,  items: [sw("weaver", 3, "L", 0.25, 0.9), sw("weaver", 3, "R", 0.4, 0.9)] },
      { t: 14, items: [sp("tank", 2, 0.5, 4, 220), sp("darter", 4, 0.5, 0.6, 0)] },
      { t: 22, items: [sp("elite", 5, 0.5, 0.8, 110)] },
      { t: 30, items: [sp("gunner", 3, 0.5, 2.5, 170)] },
      { t: 38, items: [sp("darter", 10, 0.5, 0.3, 0)] },
      { t: 45, items: [sp("tank", 2, 0.5, 5, 220), sp("elite", 3, 0.5, 1.0, 0)] },
    ],
    boss: { name: "LEVIATHAN", hp: 175, color: "#3d7bff", bossAt: 55 },
  },
  {
    name: "Final Assault", music: "stage4",
    speed: 1.42, bullet: 1.63,
    waves: [
      { t: 1,  items: [sp("elite", 6, 0.5, 0.7, 100)] },
      { t: 8,  items: [sw("weaver", 3, "L", 0.2, 0.8), sw("weaver", 3, "R", 0.35, 0.8)] },
      { t: 15, items: [sp("tank", 3, 0.5, 3.5, 160)] },
      { t: 24, items: [sp("darter", 8, 0.5, 0.4, 0), sp("drone", 6, 0.5, 0.25, 80)] },
      { t: 32, items: [sp("gunner", 4, 0.5, 2, 150)] },
      { t: 41, items: [sp("elite", 6, 0.5, 0.6, 90), sw("weaver", 2, "L", 0.45, 1.0), sw("weaver", 2, "R", 0.55, 1.0)] },
      { t: 50, items: [sp("tank", 2, 0.5, 4, 220), sp("darter", 6, 0.5, 0.5, 0)] },
    ],
    boss: { name: "THE EMPEROR", hp: 210, color: "#ff2d55", bossAt: 59 },
  },
];
