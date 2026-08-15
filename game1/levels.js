/* ============================================================================
 * NEON BREAKER — configuration, brick types and level definitions.
 * ==========================================================================*/
"use strict";

const CFG = {
  W: 960,            // logical playfield width
  H: 600,            // logical playfield height
  PADDLE_Y: 552,     // paddle top y
  PADDLE_H: 16,
  PADDLE_W: 110,
  PADDLE_W_WIDE: 170,
  PADDLE_SPEED: 640, // px/s (keyboard)
  BALL_R: 8,
  BALL_SPEED: 400,   // base px/s
  BALL_SPEED_MAX: 680,
  SPEEDUP_PER_LEVEL: 14,
  MAX_BALLS: 6,
  MAX_LIVES: 5,
  START_LIVES: 3,
  MAX_LEVEL: 11,
  BRICK_COLS: 13,
  BRICK_TOP: 78,
  BRICK_H: 26,
  BRICK_GAP: 6,
  BRICK_SIDE: 26,
  POWERUP_FALL: 150,
  POWERUP_W: 40,
  POWERUP_H: 24,
  COMBO_WINDOW: 1.6, // seconds to keep a combo alive
  LASER_CD: 0.35,
  FIRE_TIME: 6,
  SLOW_TIME: 6,
  WIDE_TIME: 12,
  SHIELD_TIME: 8,
  CLEAR_DELAY: 1.6,  // pause shown after a level is cleared
};

// Brick cell codes:
//  1..3  normal bricks with 1..3 hp
//  4     unbreakable steel (does not count towards clearing the level)
//  5     bonus brick, 1 hp, high points, always drops a power-up
const BRICK_INFO = {
  1: { hp: 1, pts: 50,  color: "#00e5ff" },
  2: { hp: 2, pts: 100, color: "#3d7bff" },
  3: { hp: 3, pts: 150, color: "#8a5cff" },
  4: { hp: -1, pts: 0,  color: "#5a6478" },
  5: { hp: 1, pts: 300, color: "#ffd23d" },
};

const POWERUPS = {
  WIDE:   { color: "#3dff8f", label: "W", name: "Wide Paddle" },
  MULTI:  { color: "#00e5ff", label: "M", name: "Multi Ball" },
  SLOW:   { color: "#8a5cff", label: "S", name: "Slow Mo" },
  LASER:  { color: "#ffd23d", label: "L", name: "Laser" },
  FIRE:   { color: "#ff5a3c", label: "F", name: "Fireball" },
  SHIELD: { color: "#3d7bff", label: "D", name: "Shield" },
  LIFE:   { color: "#ff2d95", label: "+", name: "Extra Life" },
};

const POWERUP_TABLE = [
  ["WIDE", 22], ["MULTI", 20], ["SLOW", 18], ["LASER", 16],
  ["FIRE", 12], ["SHIELD", 8], ["LIFE", 4],
];

/* ------------------------------------------------------------------ levels */
// Each level: name + grid (BRICK_COLS chars per row).
//  '.' empty, '1'-'5' brick type (see BRICK_INFO).
const LEVELS = [
  { name: "Warm Up", grid: [
    "1111111111111",
    "1111111111111",
    "1111111111111",
    "1111111111111",
    "1111111111111",
    "1111111111111",
  ]},
  { name: "Checkers", grid: [
    "1.1.1.1.1.1.1",
    ".1.1.1.1.1.1.",
    "1.1.1.1.1.1.1",
    ".1.1.1.1.1.1.",
    "1.1.1.1.1.1.1",
    ".1.1.1.1.1.1.",
  ]},
  { name: "Pillars", grid: [
    "2.2.2.2.2.2.2",
    "2.2.2.2.2.2.2",
    "2.2.2.2.2.2.2",
    "2.2.2.2.2.2.2",
    "2.2.2.2.2.2.2",
    "2.2.2.2.2.2.2",
    "1.1.1.1.1.1.1",
  ]},
  { name: "Pyramid", grid: [
    "......5......",
    ".....515.....",
    "....51115....",
    "...5111115...",
    "..511111115..",
    ".51111111115.",
    "5111111111115",
  ]},
  { name: "Fortress", grid: [
    "4444444444444",
    "4...........4",
    "4.222222222.4",
    "4.2.......2.4",
    "4.2.55555.2.4",
    "4.2.......2.4",
    "4.222222222.4",
    "4...........4",
    "4444444444444",
  ]},
  { name: "Diamond", grid: [
    ".....222.....",
    "....22522....",
    "...2251522...",
    "..2251.1522..",
    "...2251522...",
    "....22522....",
    ".....222.....",
  ]},
  { name: "Zig Zag", grid: [
    "3232323232323",
    "1313131313131",
    "2121212121212",
    "3232323232323",
    "1313131313131",
    "2121212121212",
  ]},
  { name: "The Vault", grid: [
    "4454444444544",
    "4...........4",
    "4.333333333.4",
    "4.355555553.4",
    "4.351111153.4",
    "4.355555553.4",
    "4.333333333.4",
    "4...........4",
    "4444444444444",
  ]},
  { name: "Rainbow", grid: [
    "1234543212345",
    "2345432123454",
    "3454321234543",
    "4543212345432",
    "5432123454321",
    "4321234543212",
    "3212345432123",
  ]},
  { name: "Gauntlet", grid: [
    "3333333333333",
    "3...........3",
    "3.222222222.3",
    "3.244444442.3",
    "3.245555542.3",
    "3.244444442.3",
    "3.222222222.3",
    "3...........3",
    "3333333333333",
  ]},
  { name: "Final Wall", grid: [
    "5555555555555",
    "5444444444445",
    "5433333333345",
    "5432222222345",
    "5432511522345",
    "5432222222345",
    "5433333333345",
    "5444444444445",
    "5555555555555",
  ]},
];
