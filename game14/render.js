const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

let stars = [];

function initCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CFG.W * dpr;
  canvas.height = CFG.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  stars = [];
  for (let i = 0; i < CFG.bgStars; i++) {
    stars.push({
      x: Math.random() * CFG.W,
      y: Math.random() * CFG.H,
      r: Math.random() * 1.2 + 0.3,
      a: Math.random() * 0.5 + 0.2,
      speed: Math.random() * 0.3 + 0.1,
    });
  }
}

function drawBg(now) {
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.H);
  grad.addColorStop(0, "#0a0520");
  grad.addColorStop(0.5, "#070312");
  grad.addColorStop(1, "#0d0620");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.W, CFG.H);

  for (const s of stars) {
    const sx = ((s.x - G.camera.x * s.speed * 0.3) % CFG.W + CFG.W) % CFG.W;
    const sy = s.y;
    const flicker = s.a + Math.sin(now * 0.003 + s.x) * 0.15;
    ctx.globalAlpha = Math.max(0.05, flicker);
    ctx.fillStyle = "#c8c0f0";
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWorld(now) {
  const p = G.player;
  const camX = G.camera.x;

  // Floor and ceiling lines
  ctx.strokeStyle = "rgba(77, 224, 255, 0.15)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(CFG.W, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, CFG.H);
  ctx.lineTo(CFG.W, CFG.H);
  ctx.stroke();

  // Grid lines (parallax)
  ctx.strokeStyle = "rgba(77, 224, 255, 0.04)";
  const gridSpacing = 60;
  const gridOffset = -(camX * 0.5) % gridSpacing;
  for (let x = gridOffset; x < CFG.W; x += gridSpacing) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CFG.H);
    ctx.stroke();
  }
  for (let y = 0; y < CFG.H; y += gridSpacing) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CFG.W, y);
    ctx.stroke();
  }

  // Obstacles
  const level = LEVELS[G.levelIdx];
  for (const obs of level.obstacles) {
    const ox = obs.x - camX;
    if (ox > CFG.W + 100 || ox + (obs.w || 0) < -100) continue;

    if (obs.type === "platform") {
      drawPlatform(ox, obs.y, obs.w, obs.h);
    } else if (obs.type === "gap") {
      drawGap(ox, obs.w);
    } else if (obs.type === "spinner") {
      drawSpinner(obs, camX, now);
    } else if (obs.type === "falling") {
      drawFalling(obs, now, camX);
    } else if (obs.type === "corridor") {
      drawCorridor(ox, obs.w, obs.topH, obs.botH);
    }
  }

  // Orbs
  for (const orb of level.orbs) {
    if (orb.collected) continue;
    const ox = orb.x - camX;
    if (ox > CFG.W + 30 || ox < -30) continue;
    const bob = Math.sin(now * 0.004 + orb.x * 0.01) * 3;
    drawOrb(ox, orb.y + bob);
  }

  // Goal
  const goalX = level.worldW - 60 - camX;
  if (goalX < CFG.W + 60 && goalX > -60) {
    drawGoal(goalX);
  }

  // Trail
  if (p && p.alive) {
    drawTrail(p);
  }

  // Player
  if (p && p.alive) {
    drawPlayer(p);
  }

  // Particles
  drawParticles();
}

function drawPlatform(x, y, w, h) {
  ctx.shadowColor = "var(--cyan)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "rgba(77, 224, 255, 0.7)";
  ctx.fillRect(x, y, w, h);
  ctx.shadowBlur = 0;

  // Highlight
  ctx.fillStyle = "rgba(77, 224, 255, 0.3)";
  ctx.fillRect(x, y, w, 2);
}

function drawGap(x, w) {
  // Gaps are just empty spaces - nothing to draw, they're holes in floor/ceiling
  // We draw warning indicators
  ctx.fillStyle = "rgba(255, 64, 96, 0.15)";
  ctx.fillRect(x, 0, w, 12);
  ctx.fillRect(x, CFG.H - 12, w, 12);
}

function drawSpinner(obs, camX, now) {
  const ox = obs.x - camX;
  const angle = now * 0.002 + obs.x;
  const cx = ox;
  const cy = obs.y;
  const r = obs.r;
  const armLen = obs.armLen;

  // Center circle
  ctx.shadowColor = "var(--magenta)";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "rgba(255, 93, 154, 0.8)";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Arms
  ctx.strokeStyle = "rgba(255, 93, 154, 0.6)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 2; i++) {
    const a = angle + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * armLen, cy - Math.sin(a) * armLen);
    ctx.lineTo(cx + Math.cos(a) * armLen, cy + Math.sin(a) * armLen);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

function drawFalling(obs, now, camX) {
  const ox = obs.x - camX;
  const phase = (now * 0.001 * obs.speed * 0.01) % 1;
  const y = obs.y + phase * (CFG.H - obs.y - obs.h) * 0.6;

  ctx.shadowColor = "var(--red)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "rgba(255, 64, 96, 0.7)";
  ctx.fillRect(ox, y, obs.w, obs.h);
  ctx.shadowBlur = 0;

  // Warning indicator
  ctx.fillStyle = "rgba(255, 64, 96, 0.2)";
  ctx.fillRect(ox, 0, obs.w, y);
}

function drawCorridor(x, w, topH, botH) {
  // Top wall
  ctx.shadowColor = "var(--red)";
  ctx.shadowBlur = 6;
  ctx.fillStyle = "rgba(255, 64, 96, 0.5)";
  ctx.fillRect(x, 0, w, topH);

  // Bottom wall
  ctx.fillRect(x, CFG.H - botH, w, botH);
  ctx.shadowBlur = 0;

  // Edge highlights
  ctx.fillStyle = "rgba(255, 64, 96, 0.8)";
  ctx.fillRect(x + w - 2, 0, 2, topH);
  ctx.fillRect(x + w - 2, CFG.H - botH, 2, botH);
}

function drawOrb(x, y) {
  ctx.shadowColor = "var(--gold)";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "rgba(255, 225, 77, 0.9)";
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
  ctx.beginPath();
  ctx.arc(x - 1.5, y - 1.5, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawGoal(x) {
  const pulse = 0.7 + Math.sin(Date.now() * 0.005) * 0.3;

  ctx.shadowColor = "var(--green)";
  ctx.shadowBlur = 20 * pulse;
  ctx.fillStyle = `rgba(61, 255, 143, ${0.6 * pulse})`;
  ctx.fillRect(x - 8, 40, 16, CFG.H - 80);

  ctx.shadowBlur = 0;
  ctx.fillStyle = `rgba(61, 255, 143, ${0.9 * pulse})`;
  ctx.fillRect(x - 3, 40, 6, CFG.H - 80);
}

function drawPlayer(p) {
  const px = p.x - G.camera.x;
  const py = p.y;
  const r = CFG.playerR;

  // Outer glow
  ctx.shadowColor = p.gravity > 0 ? "var(--cyan)" : "var(--magenta)";
  ctx.shadowBlur = 20;

  ctx.fillStyle = p.gravity > 0 ? "rgba(77, 224, 255, 0.9)" : "rgba(255, 93, 154, 0.9)";
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();

  // Inner bright core
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  ctx.beginPath();
  ctx.arc(px - 2, py - 2, r * 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Gravity indicator ring
  ctx.strokeStyle = p.gravity > 0 ? "rgba(77, 224, 255, 0.4)" : "rgba(255, 93, 154, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px, py, r + 4, 0, Math.PI * 2);
  ctx.stroke();
}

function drawTrail(p) {
  const px = p.x - G.camera.x;
  const trail = p.trail;
  if (trail.length < 2) return;

  for (let i = 1; i < trail.length; i++) {
    const t = i / trail.length;
    const alpha = t * 0.4;
    const r = CFG.playerR * t * 0.6;
    const tx = trail[i].x - G.camera.x;
    const ty = trail[i].y;

    ctx.fillStyle = p.gravity > 0
      ? `rgba(77, 224, 255, ${alpha})`
      : `rgba(255, 93, 154, ${alpha})`;
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles() {
  ctx.globalCompositeOperation = "lighter";
  for (const p of G.parts) {
    const px = p.x - G.camera.x;
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(px, p.y, p.r * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function drawFlash() {
  if (G.flash > 0) {
    ctx.globalAlpha = G.flash;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    ctx.globalAlpha = 1;
    G.flash = Math.max(0, G.flash - 0.04);
  }
}

function drawShake() {
  if (G.shake > 0) {
    const sx = (Math.random() - 0.5) * G.shake;
    const sy = (Math.random() - 0.5) * G.shake;
    ctx.translate(sx, sy);
    G.shake = Math.max(0, G.shake - 1.5);
    return true;
  }
  return false;
}

function render(now) {
  ctx.save();

  drawBg(now);

  const shaking = drawShake();

  ctx.beginPath();
  ctx.rect(0, 0, CFG.W, CFG.H);
  ctx.clip();

  drawWorld(now);

  drawFlash();

  ctx.restore();

  if (shaking) ctx.setTransform(Math.min(window.devicePixelRatio || 1, 2), 0, 0, Math.min(window.devicePixelRatio || 1, 2), 0, 0);
}
