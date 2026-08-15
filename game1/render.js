/* ============================================================================
 * NEON BREAKER — canvas rendering: background, bricks, paddle, balls,
 * power-ups, lasers, particles, screen shake and HUD flourishes.
 * ==========================================================================*/
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let dpr = 1;

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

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
  for (let i = 0; i < 70; i++) {
    G.stars.push({
      x: Math.random() * CFG.W,
      y: Math.random() * CFG.H,
      r: rand(0.5, 1.8),
      speed: rand(4, 16),
      phase: rand(0, Math.PI * 2),
      twinkle: rand(1, 3),
    });
  }
}

function drawBackground(dt) {
  // Base gradient.
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.H);
  grad.addColorStop(0, "#0a0a20");
  grad.addColorStop(0.6, "#070714");
  grad.addColorStop(1, "#0b0518");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.W, CFG.H);

  // Drifting starfield with twinkle.
  for (const s of G.stars) {
    s.y += s.speed * dt;
    if (s.y > CFG.H + 2) { s.y = -2; s.x = Math.random() * CFG.W; }
    const a = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(G.time * s.twinkle + s.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = "#9fd8ff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Danger line at the bottom.
  const pulse = 0.35 + 0.2 * Math.sin(G.time * 3);
  ctx.strokeStyle = "rgba(255, 45, 149, " + pulse + ")";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, CFG.H - 2);
  ctx.lineTo(CFG.W, CFG.H - 2);
  ctx.stroke();
}

/* ----------------------------------------------------------------- bricks -- */
function drawBrick(b) {
  const dmg = b.maxHp > 0 ? 1 - b.hp / b.maxHp : 0;
  ctx.save();

  // Glow.
  ctx.shadowColor = b.color;
  ctx.shadowBlur = b.bonus ? 18 : 10;

  // Body: fade towards dark as it takes damage.
  ctx.fillStyle = b.color;
  ctx.globalAlpha = b.unbreakable ? 0.9 : 0.35 + 0.65 * (1 - dmg);
  roundRect(ctx, b.x, b.y, b.w, b.h, 5);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Inner highlight.
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(ctx, b.x + 2, b.y + 2, b.w - 4, b.h / 2 - 2, 3);
  ctx.fill();

  // Cracks for damaged bricks.
  if (!b.unbreakable && dmg > 0) {
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = 1.5;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    ctx.beginPath();
    if (dmg > 0.3) {
      ctx.moveTo(b.x + b.w * 0.25, b.y);
      ctx.lineTo(cx, cy);
      ctx.lineTo(b.x + b.w * 0.6, b.y + b.h);
    }
    if (dmg > 0.6) {
      ctx.moveTo(b.x, cy);
      ctx.lineTo(cx, cy - 3);
      ctx.lineTo(b.x + b.w, cy + 2);
    }
    ctx.stroke();
  }

  // Hit flash.
  if (b.hitFlash > 0) {
    ctx.globalAlpha = Math.min(1, b.hitFlash / 0.12) * 0.7;
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, b.x, b.y, b.w, b.h, 5);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Rivets on steel bricks.
  if (b.unbreakable) {
    ctx.fillStyle = "rgba(20,24,36,0.9)";
    const rx = [b.x + 6, b.x + b.w - 6];
    const ry = [b.y + 6, b.y + b.h - 6];
    for (const px of rx) for (const py of ry) {
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bonus brick sparkle.
  if (b.bonus) {
    const t = G.time * 4 + b.x * 0.05;
    const a = 0.4 + 0.4 * Math.sin(t);
    ctx.fillStyle = "rgba(255,255,255," + a + ")";
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/* -------------------------------------------------------------- entities -- */
function drawPaddle() {
  const P = G.paddle;
  const x = P.x - P.w / 2;
  const y = CFG.PADDLE_Y;
  ctx.save();

  const hasLaser = P.laser;
  const main = hasLaser ? "#ffd23d" : "#00e5ff";
  ctx.shadowColor = main;
  ctx.shadowBlur = 16;

  const grad = ctx.createLinearGradient(0, y, 0, y + CFG.PADDLE_H);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.35, main);
  grad.addColorStop(1, "#0a2a3a");
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, P.w, CFG.PADDLE_H, 8);
  ctx.fill();

  // Cannon tips when laser is active.
  if (hasLaser) {
    ctx.fillStyle = "#ff5a3c";
    ctx.shadowColor = "#ff5a3c";
    ctx.shadowBlur = 10;
    for (const side of [-1, 1]) {
      const cx = P.x + side * (P.w / 2 - 8);
      roundRect(ctx, cx - 4, y - 8, 8, 10, 3);
      ctx.fill();
    }
  }

  // Shield bubble above the paddle.
  if (G.shield > 0) {
    const a = G.shield < 2 ? 0.3 + 0.3 * Math.sin(G.time * 10) : 0.5;
    ctx.strokeStyle = "rgba(61, 123, 255, " + a + ")";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#3d7bff";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(P.x, y + 4, P.w / 2 + 14, Math.PI, 0);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBall(b) {
  // Trail.
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    const a = (i + 1) / b.trail.length;
    ctx.globalAlpha = a * 0.25;
    ctx.fillStyle = G.fire > 0 ? "#ff5a3c" : "#00e5ff";
    ctx.beginPath();
    ctx.arc(t.x, t.y, b.r * (0.4 + 0.6 * a), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  if (G.fire > 0) {
    ctx.shadowColor = "#ff5a3c";
    ctx.shadowBlur = 24;
    const grad = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r * 1.6);
    grad.addColorStop(0, "#fff7c0");
    grad.addColorStop(0.5, "#ff9a3c");
    grad.addColorStop(1, "#ff3c1c");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 18;
    const grad = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.r);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.6, "#bffbff");
    grad.addColorStop(1, "#00b8d9");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPowerup(p) {
  const info = POWERUPS[p.type];
  const x = p.x - p.w / 2;
  const y = p.y - p.h / 2;
  ctx.save();
  ctx.shadowColor = info.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = "rgba(8, 10, 24, 0.9)";
  roundRect(ctx, x, y, p.w, p.h, 7);
  ctx.fill();
  ctx.strokeStyle = info.color;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, p.w, p.h, 7);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = info.color;
  ctx.font = "bold 15px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(info.label, p.x, p.y + 1);
  ctx.restore();
}

function drawLasers() {
  ctx.save();
  ctx.shadowColor = "#ffd23d";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#ffe98a";
  for (const l of G.lasers) {
    roundRect(ctx, l.x - 2, l.y, 4, 14, 2);
    ctx.fill();
  }
  ctx.restore();
}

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

function drawCombo() {
  if (G.combo < 3) return;
  const mult = 1 + Math.floor(Math.min(G.combo, 12) / 3);
  const a = clamp(G.comboTimer / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "#ffd23d";
  ctx.shadowColor = "#ffd23d";
  ctx.shadowBlur = 12;
  ctx.font = "bold 22px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("COMBO x" + mult, CFG.W / 2, 56);
  ctx.restore();
}

function drawLaunchHint() {
  if (G.state !== "playing") return;
  const b = G.balls[0];
  if (!b || !b.stuck) return;
  const a = 0.5 + 0.4 * Math.sin(G.time * 5);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "#8b93b8";
  ctx.font = "14px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CLICK OR PRESS SPACE TO LAUNCH", CFG.W / 2, CFG.H - 60);
  ctx.restore();
}

/* ------------------------------------------------------------------ frame -- */
function render(dt) {
  ctx.save();
  // Screen shake.
  if (G.shake > 0.1) {
    ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  }

  drawBackground(dt);

  for (const b of G.bricks) if (b.alive) drawBrick(b);
  if (G.state !== "menu") {
    drawPaddle();
    for (const p of G.powerups) drawPowerup(p);
    drawLasers();
    for (const b of G.balls) drawBall(b);
  }
  drawParticles();
  drawCombo();
  drawLaunchHint();

  ctx.restore();

  // Vignette (no shake).
  const v = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, CFG.H * 0.45, CFG.W / 2, CFG.H / 2, CFG.H * 0.85);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
}
