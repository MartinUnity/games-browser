// NEON CHOMP - game17
// Tuning constants + maze and level definitions

const CFG = {
  W: 960,
  H: 600,
  COLS: 32,
  ROWS: 20,
  CELL: 30,
  PLAYER_SPEED: 5.0,      // tiles per second
  EYES_SPEED: 8.0,
  FRIGHT_SPEED: 2.6,
  LIVES: 3,
  SCATTER_TIME: 7,         // s per scatter phase
  CHASE_TIME: 20,          // s per chase phase
  FRUIT_TIME: 10,          // s a fruit stays on the grid
  FRUIT_AT: [0.3, 0.7],    // fraction of pellets eaten that spawn a fruit
  EXTRA_LIFE_AT: 10000,
};

// Mazes: 32x20 tile grids. Walls are rectangles; everything walkable that is
// not a wall gets a pellet, except the pen interior, the door and the tunnel
// edges. Both mazes share the pen (rows 8-11, cols 13-18) and the wrap tunnel
// on row 10 so ghost logic stays consistent.
const MAZES = [
  {
    name: "PRIME GRID",
    walls: [
      // border (gap on row 10 for the wrap tunnel)
      [0, 0, 32, 1], [0, 19, 32, 1],
      [0, 0, 1, 10], [0, 11, 1, 9],
      [31, 0, 1, 10], [31, 11, 1, 9],
      // upper half
      [2, 2, 4, 1], [7, 2, 4, 1], [12, 2, 8, 1], [21, 2, 4, 1], [26, 2, 4, 1],
      [2, 4, 2, 1], [5, 4, 4, 1], [10, 4, 4, 1],
      [18, 4, 4, 1], [23, 4, 4, 1], [28, 4, 2, 1],
      [2, 6, 3, 1], [6, 6, 3, 1], [10, 6, 4, 1],
      [18, 6, 4, 1], [23, 6, 3, 1], [27, 6, 3, 1],
      // pen (door carved at cols 15-16 of row 8)
      [13, 8, 6, 1],
      [13, 9, 1, 3], [18, 9, 1, 3], [13, 11, 6, 1],
      // pillars flanking the pen in the open 3-row band
      [5, 9, 1, 3], [9, 9, 1, 3], [22, 9, 1, 3], [26, 9, 1, 3],
      // lower half
      [2, 12, 4, 1], [7, 12, 4, 1], [12, 12, 8, 1], [21, 12, 4, 1], [26, 12, 4, 1],
      [2, 14, 4, 1], [7, 14, 3, 1], [11, 14, 3, 1],
      [18, 14, 3, 1], [22, 14, 3, 1], [26, 14, 4, 1],
      [2, 16, 3, 1], [6, 16, 3, 1], [10, 16, 4, 1],
      [18, 16, 4, 1], [23, 16, 3, 1], [27, 16, 3, 1],
      [2, 18, 4, 1], [7, 18, 4, 1], [12, 18, 8, 1], [21, 18, 4, 1], [26, 18, 4, 1],
    ],
    door: [[15, 8], [16, 8]],
    penCells: [[14, 9], [15, 9], [16, 9], [17, 9], [14, 10], [15, 10], [16, 10], [17, 10]],
    penCenter: [15, 9],
    exit: [15, 7],
    power: [[1, 1], [30, 1], [1, 17], [30, 17]],
    fruit: [15, 13],
    start: [14, 17],
    tunnelRow: 10,
  },
  {
    name: "PHASE LATTICE",
    walls: [
      [0, 0, 32, 1], [0, 19, 32, 1],
      [0, 0, 1, 10], [0, 11, 1, 9],
      [31, 0, 1, 10], [31, 11, 1, 9],
      // upper half
      [2, 2, 3, 1], [6, 2, 4, 1], [11, 2, 5, 1],
      [16, 2, 5, 1], [22, 2, 4, 1], [27, 2, 3, 1],
      [2, 4, 3, 1], [6, 4, 2, 1], [9, 4, 3, 1], [13, 4, 6, 1],
      [16, 4, 3, 1], [20, 4, 3, 1], [24, 4, 2, 1], [27, 4, 3, 1],
      [2, 6, 4, 1], [7, 6, 1, 1], [9, 6, 3, 1],
      [20, 6, 3, 1], [24, 6, 1, 1], [26, 6, 4, 1],
      // pen
      [13, 8, 6, 1],
      [13, 9, 1, 3], [18, 9, 1, 3], [13, 11, 6, 1],
      [3, 9, 1, 3], [7, 9, 1, 3], [24, 9, 1, 3], [28, 9, 1, 3],
      // lower half
      [2, 12, 3, 1], [6, 12, 4, 1], [11, 12, 5, 1],
      [16, 12, 5, 1], [22, 12, 4, 1], [27, 12, 3, 1],
      [2, 14, 3, 1], [6, 14, 2, 1], [9, 14, 3, 1], [13, 14, 6, 1],
      [16, 14, 3, 1], [20, 14, 3, 1], [24, 14, 2, 1], [27, 14, 3, 1],
      [2, 16, 4, 1], [7, 16, 1, 1], [9, 16, 3, 1],
      [20, 16, 3, 1], [24, 16, 1, 1], [26, 16, 4, 1],
      [2, 18, 3, 1], [6, 18, 4, 1], [11, 18, 5, 1],
      [16, 18, 5, 1], [22, 18, 4, 1], [27, 18, 3, 1],
    ],
    door: [[15, 8], [16, 8]],
    penCells: [[14, 9], [15, 9], [16, 9], [17, 9], [14, 10], [15, 10], [16, 10], [17, 10]],
    penCenter: [15, 9],
    exit: [15, 7],
    power: [[1, 1], [30, 1], [1, 17], [30, 17]],
    fruit: [15, 13],
    start: [14, 17],
    tunnelRow: 10,
  },
];

const LEVELS = [
  { name: "CIRCUIT WAKE",   maze: 0, ghosts: ["hunter", "ambusher"],                     speed: 3.8,  fright: 6.0, par: 75 },
  { name: "DATA STORM",     maze: 1, ghosts: ["hunter", "ambusher", "wanderer"],         speed: 4.0,  fright: 5.0, par: 80 },
  { name: "PACKET RUSH",    maze: 0, ghosts: ["hunter", "ambusher", "wanderer"],         speed: 4.15, fright: 4.5, par: 85 },
  { name: "GHOST LATTICE",  maze: 1, ghosts: ["hunter", "ambusher", "wanderer", "bouncer"], speed: 4.3, fright: 4.0, par: 90 },
  { name: "NULL MAZE",      maze: 0, ghosts: ["hunter", "ambusher", "wanderer", "bouncer"], speed: 4.45, fright: 3.5, par: 95 },
  { name: "FLICKER GRID",   maze: 1, ghosts: ["hunter", "ambusher", "wanderer", "bouncer"], speed: 4.6,  fright: 3.0, par: 100 },
  { name: "RED SHIFT",      maze: 0, ghosts: ["hunter", "ambusher", "wanderer", "bouncer"], speed: 4.75, fright: 2.5, par: 105 },
  { name: "DEEP BLUE",      maze: 1, ghosts: ["hunter", "ambusher", "wanderer", "bouncer"], speed: 4.9,  fright: 2.0, par: 110 },
  { name: "OVERLOAD",       maze: 0, ghosts: ["hunter", "ambusher", "wanderer", "bouncer"], speed: 5.1,  fright: 1.5, par: 120 },
];

const GHOST_INFO = {
  hunter:   { name: "SHIFT",  color: "#ff4d88", corner: [30, 17] },
  ambusher: { name: "VEKTOR", color: "#4dd8ff", corner: [1, 1] },
  wanderer: { name: "BYTE",   color: "#b26dff", corner: [30, 1] },
  bouncer:  { name: "ONYX",  color: "#ff9d40", corner: [1, 17] },
};
