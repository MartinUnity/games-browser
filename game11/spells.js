/* Hollow Pulse — tuning constants + spell card definitions */
const CFG = {
  W: 960, H: 600,
  player: { speed: 260, r: 3, grazeR: 17, lives: 3, bombs: 3 },
  bulletMax: 900,
  grazePts: 20, capBase: 1000, capNoMiss: 2000, capNoBomb: 1000,
  bombPts: 50,
};

const SPELLS = [
  {
    name: "FIRST CONTACT", dur: 20, col: "#4de0ff",
    path: { kind: "circle", cx: 480, cy: 190, r: 110, spd: 0.6 },
    emitters: [
      { kind: "aim", n: 5, spread: 60, spd: 130, size: 4, every: 1.4, col: "#4de0ff" },
      { kind: "ring", n: 14, d: 14, spd: 95, size: 4, every: 2.6, col: "#7dffc0" },
    ],
  },
  {
    name: "TWIN SPIRAL", dur: 22, col: "#ff5d9a",
    path: { kind: "slideH", x0: 240, x1: 720, y: 160, spd: 140 },
    emitters: [
      { kind: "spiral", a: 3, d: 24, spd: 120, size: 4, every: 0.16, t0: 0, col: "#ff5d9a" },
      { kind: "spiral", a: 3, d: -24, spd: 120, size: 4, every: 0.16, t0: 0.08, col: "#c060ff" },
    ],
  },
  {
    name: "RINGFIRE WALL", dur: 22, col: "#ffb040",
    path: { kind: "slideV", y0: 140, y1: 300, x: 480, spd: 90 },
    emitters: [
      { kind: "wall", n: 24, gap: 3, spd: 150, size: 5, every: 2.0, col: "#ffb040" },
      { kind: "ring", n: 18, d: 10, spd: 110, size: 4, every: 1.6, col: "#ffe14d" },
    ],
  },
  {
    name: "CROSSFIRE", dur: 24, col: "#7dffc0",
    path: { kind: "eight", cx: 480, cy: 220, rx: 300, ry: 120, spd: 0.7 },
    emitters: [
      { kind: "aim", n: 9, spread: 130, spd: 170, size: 4, every: 1.1, col: "#7dffc0" },
      { kind: "orbit", n: 10, rad: 70, spin: 140, spd: 90, size: 4, every: 1.5, col: "#4de0ff" },
    ],
  },
  {
    name: "SIEVE", dur: 24, col: "#c060ff",
    path: { kind: "slideH", x0: 200, x1: 760, y: 150, spd: 170 },
    emitters: [
      { kind: "wall", n: 28, gap: 3, spd: 140, size: 4, every: 1.8, t0: 0, col: "#c060ff" },
      { kind: "wall", n: 28, gap: 3, spd: 140, size: 4, every: 1.8, t0: 0.9, col: "#ff5d9a" },
      { kind: "ring", n: 20, d: 18, spd: 100, size: 3, every: 2.2, col: "#ffe14d" },
    ],
  },
  {
    name: "NEON BLOOM", dur: 26, col: "#ff5d9a",
    path: { kind: "circle", cx: 480, cy: 240, r: 170, spd: 0.85 },
    emitters: [
      { kind: "spiral", a: 5, d: 31, spd: 130, size: 4, every: 0.14, t0: 0, col: "#ff5d9a" },
      { kind: "spiral", a: 5, d: -31, spd: 130, size: 4, every: 0.14, t0: 0.07, col: "#c060ff" },
      { kind: "ring", n: 24, d: 15, spd: 105, size: 3, every: 3.0, col: "#4de0ff" },
    ],
  },
  {
    name: "LAST WALTZ", dur: 28, col: "#4de0ff",
    path: { kind: "eight", cx: 480, cy: 230, rx: 260, ry: 140, spd: 0.95 },
    emitters: [
      { kind: "orbit", n: 14, rad: 90, spin: 170, spd: 110, size: 4, every: 1.2, col: "#4de0ff" },
      { kind: "aim", n: 7, spread: 90, spd: 200, size: 5, every: 1.3, col: "#ffe14d" },
      { kind: "wall", n: 26, gap: 3, spd: 130, size: 4, every: 2.6, t0: 1.3, col: "#c060ff" },
    ],
  },
  {
    name: "HOLLOW PULSE", dur: 30, col: "#ff2d55",
    path: { kind: "circle", cx: 480, cy: 210, r: 150, spd: 1.1 },
    emitters: [
      { kind: "spiral", a: 4, d: 27, spd: 140, size: 4, every: 0.12, t0: 0, col: "#ff2d55" },
      { kind: "spiral", a: 4, d: -27, spd: 140, size: 4, every: 0.12, t0: 0.06, col: "#ff5d9a" },
      { kind: "ring", n: 26, d: 21, spd: 115, size: 3, every: 2.4, col: "#ffe14d" },
      { kind: "aim", n: 11, spread: 150, spd: 220, size: 5, every: 1.6, col: "#4de0ff" },
      { kind: "wall", n: 26, gap: 4, spd: 150, size: 4, every: 3.2, t0: 1.5, col: "#c060ff" },
    ],
  },
];
