// NEON RACER - game16
// Rendering logic for endless neon runner

const Render = {
  canvas: null,
  ctx: null,
  stage: null,

  init() {
    this.stage = document.getElementById("stage");
    this.canvas = document.getElementById("game-canvas");
    this.canvas.width = CFG.CANVAS_W;
    this.canvas.height = CFG.CANVAS_H;
    this.ctx = this.canvas.getContext("2d");
  },

  draw() {
    const player = G.player;
    const level = LEVELS[player.level];

    // Clear canvas
    this.ctx.fillStyle = "#06040e";
    this.ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);

    // Draw track
    this.ctx.strokeStyle = "#40d0ff";
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([5, 5]);
    this.ctx.beginPath();
    this.ctx.moveTo(0, 300);
    this.ctx.lineTo(CFG.CANVAS_W, 300);
    this.ctx.stroke();
    this.ctx.setLineDash([]);

    // Draw player
    this.ctx.fillStyle = "#f0c040";
    this.ctx.fillRect(player.x - player.width/2, player.y - player.height/2, player.width, player.height);

    // Draw obstacles
    level.track.forEach(obstacle => {
      this.ctx.fillStyle = "#ff4080";
      this.ctx.fillRect(obstacle.x - obstacle.width/2, obstacle.y - obstacle.height/2, obstacle.width, obstacle.height);
    });

    // Draw powerups
    level.powerups.forEach(powerup => {
      this.ctx.fillStyle = "#60e860";
      this.ctx.beginPath();
      this.ctx.arc(powerup.x, powerup.y, 15, 0, Math.PI * 2);
      this.ctx.fill();
    });

    // Draw HUD
    this.drawHUD();
  },

  drawHUD() {
    const player = G.player;

    // Score
    this.ctx.fillStyle = "#40d0ff";
    this.ctx.font = "20px Arial";
    this.ctx.fillText(`Score: ${player.score}`, 20, 30);

    // Best
    this.ctx.fillStyle = "#8b83a8";
    this.ctx.fillText(`Best: ${player.best}`, 20, 60);

    // Lap
    this.ctx.fillStyle = "#f0c040";
    this.ctx.fillText(`Lap: ${player.lap}/${LEVELS[player.level].LAPS_TO_WIN}`, 20, 90);

    // Lives
    this.ctx.fillStyle = "#ff4080";
    this.ctx.fillText(`Lives: ${player.hp}`, 20, 120);
  },

  drawScreen(screenId) {
    const screen = document.getElementById(screenId);
    if (screen) {
      screen.style.display = "flex";
    }
  },

  hideScreen(screenId) {
    const screen = document.getElementById(screenId);
    if (screen) {
      screen.style.display = "none";
    }
  },
};

function drawScreen(screenId) {
  Render.drawScreen(screenId);
}

function hideScreen(screenId) {
  Render.hideScreen(screenId);
}