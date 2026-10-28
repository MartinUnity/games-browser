/* ============================================================================
 * NEON PINBALL — table definitions, physics constants, scoring.
 * ==========================================================================*/
"use strict";

const CFG = {
  W: 600,
  H: 800,
  BALL_R: 8,
  GRAVITY: 420,
  BALL_MAX_SPEED: 900,
  FLIPPER_LEN: 52,
  FLIPPER_WIDTH: 12,
  FLIPPER_SPEED: 22,       // rad/s
  FLIPPER_HIT_BOOST: 180,  // extra velocity on hit
  BUMPER_BOUNCE: 1.15,     // energy multiplier on bumper hit
  BUMPER_PTS: 50,
  TARGET_PTS: 100,
  SLING_PTS: 25,
  SLING_BOUNCE: 0.7,
  PLUNGER_POWER: 800,   // must clear the ~620px lane to reach the top deflector
  BALLS_PER_GAME: 3,
  TABLES: 5,
  DRAIN_Y: 780,
  LAUNCH_X: 540,
  LAUNCH_Y: 700,
  L_FLIP_PIVOT: { x: 210, y: 730 },
  R_FLIP_PIVOT: { x: 390, y: 730 },
  GAP_X: 300, // center gap between flippers
  LANE_LEFT: 50,
  LANE_RIGHT: 550,
  WALL_THICK: 6,
  MULTIPLIER_MAX: 5,
  BONUS_TARGET_PTS: 200,
};

/* ------------------------------------------------------------------ tables */
// Each table: name + entities.
//  walls: [{x1,y1,x2,y2}] — line segments
//  bumpers: [{x,y,r}] — circular bumpers
//  targets: [{x,y,w,h,label}] — scoring targets
//  slings: [{x1,y1,x2,y2,x3,y3}] — triangular deflectors
//  lanes: [{x1,y1,x2,y2}] — funnel walls
//  bonus: [{x,y,r,label}] — bonus orbs

const TABLES = [
  {
    name: "Classic",
    desc: "Warm up the flippers",
    bumpers: [
      { x: 300, y: 180, r: 28 },
      { x: 200, y: 300, r: 24 },
      { x: 400, y: 300, r: 24 },
    ],
    targets: [
      { x: 120, y: 420, w: 40, h: 14, label: "A" },
      { x: 440, y: 420, w: 40, h: 14, label: "B" },
      { x: 300, y: 500, w: 40, h: 14, label: "C" },
    ],
    slings: [
      { x1: 130, y1: 620, x2: 160, y2: 660, x3: 100, y2: 660 },
      { x1: 470, y1: 620, x2: 500, y2: 660, x3: 440, y2: 660 },
    ],
    bonus: [
      { x: 300, y: 380, r: 12, label: "★" },
    ],
    walls: [
      { x1: 50, y1: 100, x2: 50, y2: 700 },
      { x1: 550, y1: 100, x2: 550, y2: 700 },
      { x1: 50, y1: 100, x2: 150, y2: 60 },
      { x1: 450, y1: 60, x2: 550, y2: 100 },
      { x1: 150, y1: 60, x2: 450, y2: 60 },
    ],
  },
  {
    name: "Bumper Rush",
    desc: "All bumpers, no targets",
    bumpers: [
      { x: 300, y: 150, r: 30 },
      { x: 180, y: 280, r: 26 },
      { x: 420, y: 280, r: 26 },
      { x: 250, y: 420, r: 22 },
      { x: 350, y: 420, r: 22 },
    ],
    targets: [
      { x: 120, y: 530, w: 36, h: 14, label: "D" },
      { x: 460, y: 530, w: 36, h: 14, label: "E" },
    ],
    slings: [
      { x1: 130, y1: 620, x2: 160, y2: 660, x3: 100, y2: 660 },
      { x1: 470, y1: 620, x2: 500, y2: 660, x3: 440, y2: 660 },
    ],
    bonus: [
      { x: 300, y: 300, r: 12, label: "★" },
      { x: 200, y: 500, r: 10, label: "●" },
      { x: 400, y: 500, r: 10, label: "●" },
    ],
    walls: [
      { x1: 50, y1: 100, x2: 50, y2: 700 },
      { x1: 550, y1: 100, x2: 550, y2: 700 },
      { x1: 50, y1: 100, x2: 150, y2: 60 },
      { x1: 450, y1: 60, x2: 550, y2: 100 },
      { x1: 150, y1: 60, x2: 450, y2: 60 },
    ],
  },
  {
    name: "Slalom",
    desc: "Thread the needle",
    bumpers: [
      { x: 300, y: 200, r: 26 },
      { x: 150, y: 350, r: 22 },
      { x: 450, y: 350, r: 22 },
      { x: 300, y: 500, r: 20 },
    ],
    targets: [
      { x: 100, y: 450, w: 30, h: 12, label: "F" },
      { x: 470, y: 450, w: 30, h: 12, label: "G" },
      { x: 200, y: 580, w: 30, h: 12, label: "H" },
      { x: 400, y: 580, w: 30, h: 12, label: "I" },
    ],
    slings: [
      { x1: 130, y1: 620, x2: 160, y2: 660, x3: 100, y2: 660 },
      { x1: 470, y1: 620, x2: 500, y2: 660, x3: 440, y2: 660 },
    ],
    bonus: [
      { x: 300, y: 350, r: 12, label: "★" },
      { x: 170, y: 470, r: 10, label: "●" },
      { x: 430, y: 470, r: 10, label: "●" },
    ],
    walls: [
      { x1: 50, y1: 100, x2: 50, y2: 700 },
      { x1: 550, y1: 100, x2: 550, y2: 700 },
      { x1: 50, y1: 100, x2: 150, y2: 60 },
      { x1: 450, y1: 60, x2: 550, y2: 100 },
      { x1: 150, y1: 60, x2: 450, y2: 60 },
      // Center divider
      { x1: 280, y1: 250, x2: 280, y2: 350 },
      { x1: 320, y1: 250, x2: 320, y2: 350 },
    ],
  },
  {
    name: "Pinball Blitz",
    desc: "Everything at once",
    bumpers: [
      { x: 300, y: 140, r: 30 },
      { x: 170, y: 260, r: 24 },
      { x: 430, y: 260, r: 24 },
      { x: 240, y: 390, r: 20 },
      { x: 360, y: 390, r: 20 },
      { x: 300, y: 520, r: 18 },
    ],
    targets: [
      { x: 100, y: 430, w: 30, h: 12, label: "J" },
      { x: 470, y: 430, w: 30, h: 12, label: "K" },
      { x: 170, y: 560, w: 28, h: 12, label: "L" },
      { x: 430, y: 560, w: 28, h: 12, label: "M" },
      { x: 300, y: 620, w: 36, h: 12, label: "N" },
    ],
    slings: [
      { x1: 130, y1: 620, x2: 160, y2: 660, x3: 100, y2: 660 },
      { x1: 470, y1: 620, x2: 500, y2: 660, x3: 440, y2: 660 },
    ],
    bonus: [
      { x: 300, y: 300, r: 12, label: "★" },
      { x: 150, y: 480, r: 10, label: "●" },
      { x: 450, y: 480, r: 10, label: "●" },
      { x: 200, y: 640, r: 10, label: "●" },
      { x: 400, y: 640, r: 10, label: "●" },
    ],
    walls: [
      { x1: 50, y1: 100, x2: 50, y2: 700 },
      { x1: 550, y1: 100, x2: 550, y2: 700 },
      { x1: 50, y1: 100, x2: 150, y2: 60 },
      { x1: 450, y1: 60, x2: 550, y2: 100 },
      { x1: 150, y1: 60, x2: 450, y2: 60 },
    ],
  },
  {
    name: "The Vault",
    desc: "Maximum chaos",
    bumpers: [
      { x: 300, y: 130, r: 32 },
      { x: 160, y: 240, r: 26 },
      { x: 440, y: 240, r: 26 },
      { x: 220, y: 370, r: 22 },
      { x: 380, y: 370, r: 22 },
      { x: 300, y: 470, r: 20 },
      { x: 180, y: 550, r: 18 },
      { x: 420, y: 550, r: 18 },
    ],
    targets: [
      { x: 90, y: 400, w: 28, h: 12, label: "P" },
      { x: 470, y: 400, w: 28, h: 12, label: "Q" },
      { x: 140, y: 530, w: 26, h: 12, label: "R" },
      { x: 460, y: 530, w: 26, h: 12, label: "S" },
      { x: 250, y: 600, w: 26, h: 12, label: "T" },
      { x: 350, y: 600, w: 26, h: 12, label: "U" },
    ],
    slings: [
      { x1: 130, y1: 620, x2: 160, y2: 660, x3: 100, y2: 660 },
      { x1: 470, y1: 620, x2: 500, y2: 660, x3: 440, y2: 660 },
    ],
    bonus: [
      { x: 300, y: 280, r: 12, label: "★" },
      { x: 140, y: 450, r: 10, label: "●" },
      { x: 460, y: 450, r: 10, label: "●" },
      { x: 220, y: 570, r: 10, label: "●" },
      { x: 380, y: 570, r: 10, label: "●" },
      { x: 300, y: 530, r: 10, label: "●" },
    ],
    walls: [
      { x1: 50, y1: 100, x2: 50, y2: 700 },
      { x1: 550, y1: 100, x2: 550, y2: 700 },
      { x1: 50, y1: 100, x2: 150, y2: 60 },
      { x1: 450, y1: 60, x2: 550, y2: 100 },
      { x1: 150, y1: 60, x2: 450, y2: 60 },
      // Center posts
      { x1: 270, y1: 300, x2: 270, y2: 400 },
      { x1: 330, y1: 300, x2: 330, y2: 400 },
    ],
  },
];
