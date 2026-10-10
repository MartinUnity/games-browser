// Neon Tether — tuning constants + level definitions

const CFG = {
  W: 960,
  H: 600,
  groundY: 540,
  gravity: 980,
  maxTether: 470,
  gemPts: 100,
  distPerPx: 2,
  clearBonus: 500,
  start: { x: 120, y: 250, vx: 210, vy: 0 },
};

const LEVELS = [
  {
    name: "WARMUP",
    worldW: 1340,
    goalX: 1240,
    pegs: [
      { x: 300, y: 120 },
      { x: 540, y: 120 },
      { x: 780, y: 120 },
      { x: 1020, y: 120 },
    ],
    gems: [
      { x: 300, y: 270 },
      { x: 540, y: 270 },
      { x: 780, y: 270 },
      { x: 1020, y: 270 },
      { x: 650, y: 360 },
    ],
    spikes: [],
  },
  {
    name: "THE RIDGE",
    worldW: 1280,
    goalX: 1180,
    pegs: [
      { x: 280, y: 180 },
      { x: 500, y: 90 },
      { x: 720, y: 170 },
      { x: 960, y: 100 },
    ],
    gems: [
      { x: 280, y: 300 },
      { x: 500, y: 210 },
      { x: 720, y: 290 },
      { x: 960, y: 220 },
      { x: 620, y: 350 },
    ],
    spikes: [],
  },
  {
    name: "SPIKE ALLEY",
    worldW: 1240,
    goalX: 1140,
    pegs: [
      { x: 260, y: 150 },
      { x: 480, y: 150 },
      { x: 700, y: 150 },
      { x: 920, y: 150 },
    ],
    gems: [
      { x: 260, y: 290 },
      { x: 480, y: 290 },
      { x: 700, y: 290 },
      { x: 920, y: 290 },
    ],
    spikes: [
      { x: 380, y: 506, w: 120, h: 34 },
      { x: 620, y: 506, w: 120, h: 34 },
    ],
  },
  {
    name: "THE GAP",
    worldW: 1340,
    goalX: 1240,
    pegs: [
      { x: 300, y: 130 },
      { x: 660, y: 130 },
      { x: 1000, y: 130 },
    ],
    gems: [
      { x: 300, y: 270 },
      { x: 660, y: 270 },
      { x: 1000, y: 270 },
      { x: 480, y: 370 },
      { x: 820, y: 370 },
    ],
    spikes: [
      { x: 440, y: 506, w: 120, h: 34 },
      { x: 760, y: 506, w: 120, h: 34 },
    ],
  },
  {
    name: "TETHER MASTER",
    worldW: 1460,
    goalX: 1360,
    pegs: [
      { x: 240, y: 170 },
      { x: 470, y: 80 },
      { x: 700, y: 170 },
      { x: 930, y: 90 },
      { x: 1150, y: 160 },
    ],
    gems: [
      { x: 240, y: 300 },
      { x: 470, y: 200 },
      { x: 700, y: 300 },
      { x: 930, y: 210 },
      { x: 1150, y: 290 },
    ],
    spikes: [
      { baseX: 560, amp: 120, y: 506, w: 90, h: 34, speed: 1.6 },
      { baseX: 880, amp: 100, y: 506, w: 90, h: 34, speed: 2.0 },
    ],
  },
];
