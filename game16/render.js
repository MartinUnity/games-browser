<<<<<<< HEAD
/* ============================================================================
 * NEON PINBALL — canvas rendering: table, ball, flippers, bumpers, targets,
 * particles, screen shake and HUD flourishes.
 * ==========================================================================*/
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let dpr = 1;

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(CFG.W * dpr);
  canvas.height = Math.round(CFG.H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resizeCanvas);

/* ------------------------------------------------------------ background -- */
function initStars() {
  G.stars = [];
  for (let i = 0; i < 50; i++) {
    G.stars.push({
      x: Math.random() * CFG.W,
      y: Math.random() * CFG.H,
      r: rand(0.3, 1.2),
      speed: rand(2, 8),
      phase: rand(0, Math.PI * 2),
      twinkle: rand(1, 3),
    });
  }
}

function drawBackground() {
  // Base gradient.
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.H);
  grad.addColorStop(0, "#0a0a20");
  grad.addColorStop(0.5, "#070714");
  grad.addColorStop(1, "#0b0518");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.W, CFG.H);

  // Drifting starfield.
  for (const s of G.stars) {
    s.y += s.speed * 0.016;
    if (s.y > CFG.H + 2) { s.y = -2; s.x = Math.random() * CFG.W; }
    const a = 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(G.time * s.twinkle + s.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = "#9fd8ff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* --------------------------------------------------------------- table ---- */
function drawTable() {
  const tbl = G.table;
  if (!tbl) return;

  // Walls.
  ctx.strokeStyle = "#4d5a8a";
  ctx.lineWidth = CFG.WALL_THICK;
  ctx.lineCap = "round";
  for (const w of tbl.walls) {
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  }

  // Bumpers.
  for (const b of tbl.bumpers) {
    ctx.save();
    ctx.shadowColor = "#ff5d9a";
    ctx.shadowBlur = 18;
    const grad = ctx.createRadialGradient(b.x - b.r * 0.2, b.y - b.r * 0.2, 1, b.x, b.y, b.r);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.4, "#ff5d9a");
    grad.addColorStop(1, "#8a1040");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff5d9a";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Targets.
  for (const t of tbl.targets) {
    ctx.save();
    ctx.shadowColor = "#4de0ff";
    ctx.shadowBlur = 10;
    ctx.fillStyle = t.hit > 0 ? "#ffffff" : "rgba(77, 224, 255, 0.25)";
    roundRect(ctx, t.x, t.y, t.w, t.h, 4);
    ctx.fill();
    ctx.strokeStyle = "#4de0ff";
    ctx.lineWidth = 1.5;
    roundRect(ctx, t.x, t.y, t.w, t.h, 4);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#4de0ff";
    ctx.font = "bold 10px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t.label, t.x + t.w / 2, t.y + t.h / 2);
    ctx.restore();
  }

  // Slingshots.
  for (const s of tbl.slings) {
    ctx.save();
    ctx.shadowColor = "#ffd23d";
    ctx.shadowBlur = 8;
    ctx.fillStyle = "rgba(255, 210, 61, 0.3)";
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.lineTo(s.x3, s.y3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffd23d";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Bonus orbs.
  for (const b of tbl.bonus) {
    if (b.collected) continue;
    ctx.save();
    ctx.shadowColor = "#3dff8f";
    ctx.shadowBlur = 12;
    const pulse = 0.7 + 0.3 * Math.sin(G.time * 4 + b.x);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = "#3dff8f";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // Launch lane.
  ctx.strokeStyle = "rgba(77, 224, 255, 0.3)";
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(CFG.LAUNCH_X - 15, CFG.H);
  ctx.lineTo(CFG.LAUNCH_X - 15, CFG.DRAIN_Y - 20);
  ctx.stroke();
  ctx.setLineDash([]);
}

/* --------------------------------------------------------------- flippers -- */
function drawFlippers() {
  for (const f of [G.lFlipper, G.rFlipper]) {
    const tipX = f.pivot.x + Math.cos(f.angle) * CFG.FLIPPER_LEN;
    const tipY = f.pivot.y + Math.sin(f.angle) * CFG.FLIPPER_LEN;
    ctx.save();
    ctx.shadowColor = "#9d4dff";
    ctx.shadowBlur = 14;
    ctx.strokeStyle = "#9d4dff";
    ctx.lineWidth = CFG.FLIPPER_WIDTH;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(f.pivot.x, f.pivot.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    // Pivot dot.
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(f.pivot.x, f.pivot.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* ------------------------------------------------------------- ball ------ */
function drawBall() {
  const b = G.ball;
  if (!b || !b.active) return;

  // Trail.
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    const a = (i + 1) / b.trail.length;
    ctx.globalAlpha = a * 0.2;
    ctx.fillStyle = "#4de0ff";
    ctx.beginPath();
    ctx.arc(t.x, t.y, CFG.BALL_R * (0.4 + 0.6 * a), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.shadowColor = "#4de0ff";
  ctx.shadowBlur = 20;
  const grad = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, CFG.BALL_R);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.5, "#bffbff");
  grad.addColorStop(1, "#00b8d9");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(b.x, b.y, CFG.BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ----------------------------------------------------------- particles --- */
function drawParticles() {
  for (const p of G.particles) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    if (p.text) {
      ctx.fillStyle = p.color;
      ctx.font = "bold " + p.size + "px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillText(p.text, p.x, p.y);
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------------------------------------------------------- multiplier --- */
function drawMultiplier() {
  if (G.multiplier <= 1) return;
  const a = 0.7 + 0.3 * Math.sin(G.time * 3);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "#ffd23d";
  ctx.shadowColor = "#ffd23d";
  ctx.shadowBlur = 12;
  ctx.font = "bold 18px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("×" + G.multiplier, CFG.W / 2, 45);
  ctx.restore();
}

/* ----------------------------------------------------------- plunger ----- */
function drawPlunger() {
  if (G.plungerCharging <= 0) return;
  const charge = G.plungerCharging / CFG.PLUNGER_POWER;
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = "#ff5d9a";
  ctx.shadowColor = "#ff5d9a";
  ctx.shadowBlur = 10;
  const h = 30 * charge;
  roundRect(ctx, CFG.LAUNCH_X - 8, CFG.H - h, 16, h, 4);
  ctx.fill();
  ctx.restore();
}

/* ---------------------------------------------------------------- frame --- */
function render() {
  ctx.save();
  // Screen shake.
  if (G.shake > 0.1) {
    ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  }

  drawBackground();
  drawTable();
  drawFlippers();
  drawBall();
  drawPlunger();
  drawParticles();
  drawMultiplier();

  ctx.restore();

  // Vignette.
  const v = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, CFG.H * 0.35, CFG.W / 2, CFG.H / 2, CFG.H * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.4)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
}

/* --------------------------------------------------------- roundRect ----- */
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
=======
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
>>>>>>> aa0abe87e0084b3154084455817d0898a08e63de
