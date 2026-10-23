// NEON RACER - game16
// Main game logic, state, update loop, AI, collisions, input

let lastTime = 0;
let gameLoopRunning = false;

// Game state
const G = {
  level: 0,
  playing: false,
  paused: false,
  gameOver: false,
  win: false,
  dt: 0,
  lastUpdate: 0,
  highscores: [],
  player: {
    x: 0,
    y: 300,
    hp: 3,
    score: 0,
    lap: 0,
    best: 0,
    speedBoost: 0,
    slideTimer: 0,
    boostTimer: 0,
    boostStrength: 0,
  },
  obstacles: [],
  powerups: [],
};

// Main update loop
function update(dt) {
  if (G.paused || G.gameOver || G.win) return;

  // Clamp dt
  const clampedDt = Math.min(dt, 0.05);

  // Update player state
  updatePlayer(clampedDt);

  // Update obstacles
  updateObstacles(clampedDt);

  // Update powerups
  updatePowerups(clampedDt);

  // Check collisions
  checkCollisions();

  // Check win condition
  if (G.player.lap >= LEVELS[G.level].LAPS_TO_WIN) {
    G.playing = false;
    G.win = true;
    document.getElementById("final-score").textContent = G.player.score;
    drawWinOverlay();
  }

  // Check game over
  if (G.player.hp <= 0) {
    G.playing = false;
    G.gameOver = true;
    document.getElementById("final-score").textContent = G.player.score;
    drawGameOverOverlay();
  }
}

// Update player
function updatePlayer(dt) {
  const player = G.player;
  const level = LEVELS[G.level];
  const speed = player.speedBoost > 0 ? player.speedBoost : CFG.PLAYER_SPEED * (1 + G.level * 0.05);

  // Handle slide timer
  if (player.slideTimer > 0) {
    player.slideTimer -= dt;
    if (player.slideTimer <= 0) player.slideTimer = 0;
  }

  // Handle boost timer
  if (player.boostTimer > 0) {
    player.boostTimer -= dt;
    if (player.boostTimer <= 0) {
      player.boostTimer = 0;
      player.speedBoost = 0;
    }
  }

  // Simple movement - advance along track
  player.x += speed * dt;
  
  // Check if completed a lap
  if (player.x > CFG.CANVAS_W) {
    player.x = 0;
    player.y = 200 + Math.random() * 200;
    player.lap++;
  }

  return player;
}

// Update obstacles
function updateObstacles(dt) {
  G.obstacles.forEach(obstacle => {
    obstacle.x -= obstacle.speed * dt;
  });
}

// Update powerups
function updatePowerups(dt) {
  G.powerups.forEach(powerup => {
    powerup.x -= 100 * dt; // Powerups move slower
  });
}

// Check collisions
function checkCollisions() {
  const player = G.player;
  const level = LEVELS[G.level];

  // Check obstacle collisions
  level.track.forEach(obstacle => {
    if (player.x < obstacle.x + obstacle.width/2 && 
        player.x > obstacle.x - obstacle.width/2 &&
        player.y < obstacle.y + obstacle.height/2 &&
        player.y > obstacle.y - obstacle.height/2) {
      
      player.hp--;
      player.speedBoost = 0;
      player.slideTimer = 0;
      
    }
  });

  // Check powerup collisions
  level.powerups.forEach((powerup, idx) => {
    if (player.x < powerup.x + powerup.width && 
        player.x > powerup.x - powerup.width &&
        player.y < powerup.y + powerup.height &&
        player.y > powerup.y - powerup.height) {
      
      // Apply powerup effect
      switch(powerup.type) {
        case "speed":
          player.speedBoost = CFG.PLAYER_SPEED + CFG.POWERUP_SPEED_BOOST;
          setTimeout(() => {
            player.speedBoost = 0;
          }, CFG.POWERUP_SPEED_DURATION * 1000);
          break;
        case "slide":
          player.slideTimer = CFG.PLAYER_SLIDE_DURATION;
          break;
        case "boost":
          player.boostTimer = CFG.PLAYER_BOOST_DURATION;
          player.speedBoost = CFG.PLAYER_BOOST_STRENGTH;
          break;
      }
      
      // Remove powerup
      level.powerups.splice(idx, 1);
      
    }
  });
}

// Game loop
function gameLoop(time) {
  if (!gameLoopRunning) {
    lastTime = time;
    gameLoopRunning = true;
    requestAnimationFrame(gameLoop);
    return;
  }

  const dt = (time - lastTime) / 1000;
  lastTime = time;

  update(dt);
  Render.draw();

  if (G.playing) {
    requestAnimationFrame(gameLoop);
  }
}

// Start game loop
function startGameLoop() {
  if (gameLoopRunning) return;
  gameLoopRunning = true;
  requestAnimationFrame(gameLoop);
}

// Stop game loop
function stopGameLoop() {
  gameLoopRunning = false;
}

// Draw overlays
function drawGameOverOverlay() {
  hideScreen("menu");
  hideScreen("pause-overlay");
  hideScreen("win-overlay");
  Render.drawScreen("game-over-overlay");
  document.getElementById("final-score").textContent = G.player.score;
  loadHighscores("game-over-highscores");
}

function drawWinOverlay() {
  hideScreen("menu");
  hideScreen("pause-overlay");
  hideScreen("game-over-overlay");
  Render.drawScreen("win-overlay");
  document.getElementById("win-score").textContent = G.player.score;
  loadHighscores("win-list");
}

function drawPauseOverlay() {
  hideScreen("menu");
  hideScreen("game-over-overlay");
  hideScreen("win-overlay");
  Render.drawScreen("pause-overlay");
}

// Load highscores
function loadHighscores(elementId) {
  const key = CFG.HIGHSCORE_KEY;
  let scores = [];
  
  try {
    scores = JSON.parse(localStorage.getItem(key) || "[]");
  } catch (e) {
    scores = [];
  }
  
  const list = document.getElementById(elementId);
  if (list) {
    list.innerHTML = "";
    scores.slice(0, 10).forEach(score => {
      const item = document.createElement("div");
      item.textContent = `${score.name}: ${score.score}`;
      list.appendChild(item);
    });
  }
  
  return scores;
}

// Submit score
function submitScore(name, score) {
  const key = CFG.HIGHSCORE_KEY;
  let scores = JSON.parse(localStorage.getItem(key) || "[]");
  
  scores.push({ name, score });
  scores.sort((a, b) => b.score - a.score);
  scores = scores.slice(0, 10);
  
  localStorage.setItem(key, JSON.stringify(scores));
}

// Event listeners
function setupEventListeners() {
  // Start button
  document.getElementById("start-btn")?.addEventListener("click", () => {
    G.playing = true;
    G.paused = false;
    G.gameOver = false;
    G.win = false;
    hideScreen("menu");
    startGameLoop();
    Audio.init();
    Audio.playMusic();
  });

  // Mute button
  document.getElementById("mute-btn")?.addEventListener("click", () => {
    toggleMute();
    if (isMuted()) {
      Audio.pauseMusic();
    } else {
      Audio.playMusic();
    }
  });

  // Resume button
  document.getElementById("resume-btn")?.addEventListener("click", () => {
    G.paused = false;
    G.playing = true;
    G.gameOver = false;
    G.win = false;
    hideScreen("pause-overlay");
    hideScreen("game-over-overlay");
    hideScreen("win-overlay");
    startGameLoop();
    Audio.playMusic();
  });

  // Menu button
  document.getElementById("menu-btn")?.addEventListener("click", () => {
    G.paused = true;
    G.playing = false;
    hideScreen("pause-overlay");
    hideScreen("game-overlay");
    hideScreen("win-overlay");
    Render.drawScreen("menu");
    Audio.pauseMusic();
  });

  // Retry button
  document.getElementById("retry-btn")?.addEventListener("click", () => {
    G.playing = true;
    G.paused = false;
    G.gameOver = false;
    G.win = false;
    startGameLoop();
    hideScreen("game-over-overlay");
    hideScreen("pause-overlay");
    hideScreen("win-overlay");
  });

  // Back to menu link
  document.querySelector(".back-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    G.paused = true;
    G.playing = false;
    hideScreen("game-overlay");
    hideScreen("win-overlay");
    Render.drawScreen("menu");
    Audio.pauseMusic();
  });
}

// Initialize game
function initGame() {
  G.player.x = 0;
  G.player.y = 300;
  G.player.hp = CFG.MAX_LIVES;
  G.player.score = 0;
  G.player.lap = 0;
  G.player.best = 0;
  G.player.speedBoost = 0;
  G.player.slideTimer = 0;
  G.player.boostTimer = 0;
  G.player.boostStrength = 0;
  G.level = 0;
  G.playing = false;
  G.paused = false;
  G.gameOver = false;
  G.win = false;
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
}

// Initialize
function init() {
  initGame();
  Render.init();
  setupEventListeners();
  loadHighscores("menu-highscores");
}

// Boot
init();

// Expose functions globally
window.firstGesture = firstGesture;
window.toggleMute = toggleMute;
window.startLevel = startLevel;
window.initGame = initGame;
window.submitScore = submitScore;
window.loadHighscores = loadHighscores;
window.isMuted = isMuted;
window.G = G;
window.update = update;
window.updatePlayer = updatePlayer;
window.updateObstacles = updateObstacles;
window.updatePowerups = updatePowerups;
window.checkCollisions = checkCollisions;
window.gameLoop = gameLoop;
window.startGameLoop = startGameLoop;
window.stopGameLoop = stopGameLoop;
window.drawGameOverOverlay = drawGameOverOverlay;
window.drawWinOverlay = drawWinOverlay;
window.drawPauseOverlay = drawPauseOverlay;
window.loadHighscores = loadHighscores;