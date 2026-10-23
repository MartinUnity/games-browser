// NEON RACER - game16
// Tuning constants and level definitions

const LEVELS = [
  {
    name: "FIRST LAP",
    track: [
      { x: 100, y: 500, type: "obstacle", width: 80, height: 20 },
      { x: 200, y: 500, type: "obstacle", width: 80, height: 20 },
      { x: 300, y: 500, type: "obstacle", width: 80, height: 20 },
      { x: 400, y: 500, type: "obstacle", width: 80, height: 20 },
      { x: 500, y: 500, type: "obstacle", width: 80, height: 20 },
      { x: 600, y: 500, type: "obstacle", width: 80, height: 20 },
      { x: 700, y: 500, type: "obstacle", width: 80, height: 20 },
      { x: 800, y: 500, type: "obstacle", width: 80, height: 20 },
    ],
    powerups: [
      { x: 150, y: 150, type: "speed" },
      { x: 350, y: 150, type: "slide" },
      { x: 550, y: 150, type: "boost" },
    ],
    trackLength: 1000,
    difficulty: 1,
  },
];

const CFG = {
  CANVAS_W: 960,
  CANVAS_H: 600,
  PLAYER_W: 40,
  PLAYER_H: 40,
  PLAYER_SPEED: 200,
  PLAYER_MAX_SPEED: 400,
  PLAYER_SLIDE_DURATION: 0.5,
  PLAYER_BOOST_DURATION: 0.8,
  PLAYER_BOOST_STRENGTH: 350,
  OBSTACLE_SPEED: 120,
  OBSTACLE_SPAWN_INTERVAL: 1.5,
  POWERUP_SPAWN_INTERVAL: 4,
  POWERUP_SPEED_DURATION: 6,
  POWERUP_SPEED_BOOST: 50,
  MAX_LIVES: 3,
  LAPS_TO_WIN: 3,
  HIGHSCORE_KEY: "neon-racer-highscores-v1",
  SHARED_MUSIC_PATH: "../assets/audio/dungeon.mp3",
  SHARED_MUSIC_VOLUME: 0.4,
};

// Player state
let P = {
  x: 0,
  y: 300,
  hp: CFG.MAX_LIVES,
  score: 0,
  lap: 0,
  best: 0,
  speedBoost: 0,
  slideTimer: 0,
  boostTimer: 0,
  boostStrength: 0,
};

// Game state
let G = {
  level: 0,
  playing: false,
  paused: false,
  gameOver: false,
  win: false,
  dt: 0,
  lastUpdate: 0,
  player: P,
  obstacles: [],
  powerups: [],
};

// Initialize game state
function initGame() {
  G.player = { ...P };
  G.level = 0;
  G.playing = false;
  G.paused = false;
  G.gameOver = false;
  G.win = false;
  G.dt = 0;
  G.lastUpdate = 0;
  G.obstacles = [];
  G.powerups = [];
  if (G.player.hp <= 0) G.player.hp = CFG.MAX_LIVES;
}

// Start level
function startLevel(lvl) {
  G.level = lvl;
  G.playing = true;
  G.paused = false;
  G.gameOver = false;
  G.win = false;
  G.player.hp = CFG.MAX_LIVES;
  G.player.score = 0;
  G.player.lap = 0;
  G.obstacles = [];
  G.powerups = [];
}