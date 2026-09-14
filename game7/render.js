// Neon Viper — all canvas drawing (reads shared state, no game logic)

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

function initCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CFG.W * dpr;
  canvas.height = CFG.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cellXY(cx, cy) { return [cx * CFG.CELL, cy * CFG.CELL]; }

function drawBg() {
  ctx.fillStyle = "#07050f";
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  for (let y = 0; y < CFG.ROWS; y++) {
    for (let x = 0; x < CFG.COLS; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = "rgba(120, 255, 200, 0.02)";
        ctx.fillRect(x * CFG.CELL, y * CFG.CELL, CFG.CELL, CFG.CELL);
      }
    }
  }
  ctx.strokeStyle = "rgba(120, 255, 200, 0.04)";
  ctx.lineWidth = 1;
  for (let x = 1; x < CFG.COLS; x++) {
    ctx.beginPath(); ctx.moveTo(x * CFG.CELL, 0); ctx.lineTo(x * CFG.CELL, CFG.H); ctx.stroke();
  }
  for (let y = 1; y < CFG.ROWS; y++) {
    ctx.beginPath(); ctx.moveTo(0, y * CFG.CELL); ctx.lineTo(CFG.W, y * CFG.CELL); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(120, 255, 200, 0.25)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, CFG.W - 2, CFG.H - 2);
}

function drawWallsSpikes() {
  for (const [wx, wy, ww, wh] of G.walls) {
    const [x, y] = cellXY(wx, wy);
    const w = ww * CFG.CELL, h = wh * CFG.CELL;
    ctx.fillStyle = "#141c2e";
    rr(x + 2, y + 2, w - 4, h - 4, 6); ctx.fill();
    ctx.strokeStyle = "rgba(64, 160, 255, 0.5)";
    ctx.lineWidth = 2;
    rr(x + 2, y + 2, w - 4, h - 4, 6); ctx.stroke();
  }
  for (const [sx, sy] of G.spikes) {
    const [x, y] = cellXY(sx, sy);
    const c = CFG.CELL;
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 200 + sx + sy);
    ctx.fillStyle = `rgba(255, 60, 80, ${0.55 + 0.35 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(x + c * 0.5, y + 5);
    ctx.lineTo(x + c - 5, y + c - 5);
    ctx.lineTo(x + 5, y + c - 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 150, 160, 0.5)";
    ctx.beginPath();
    ctx.moveTo(x + c * 0.5, y + c * 0.35);
    ctx.lineTo(x + c * 0.72, y + c - 8);
    ctx.lineTo(x + c * 0.28, y + c - 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawOrb(o, now) {
  const [x, y] = cellXY(o.x, o.y);
  const cx = x + CFG.CELL / 2, cy = y + CFG.CELL / 2;
  const pulse = 1 + 0.15 * Math.sin(now / 180 + o.x * 3 + o.y);
  const colors = { food: ["#40ff80", "rgba(64,255,128,"], gold: ["#ffd240", "rgba(255,210,64,"], toxin: ["#c040ff", "rgba(192,64,255,"] };
  const [solid, glow] = colors[o.kind];
  const r = (o.kind === "gold" ? 12 : 10) * pulse;
  ctx.fillStyle = glow + "0.25)";
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = solid;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.28, 0, Math.PI * 2); ctx.fill();
}

function drawPowerup(p, now) {
  if (p.t < 3 && Math.floor(now / 150) % 2 === 0) return; // blink when expiring
  const [x, y] = cellXY(p.x, p.y);
  const cx = x + CFG.CELL / 2, cy = y + CFG.CELL / 2;
  const pulse = 1 + 0.1 * Math.sin(now / 150);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(now / 1000);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = (i % 2 === 0 ? 17 : 10) * pulse;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  ctx.font = "16px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.fillText(p.icon, cx, cy + 1);
}

function drawSnakeBody(cells, color, headColor, alpha, now, dir) {
  const n = cells.length;
  for (let i = n - 1; i >= 0; i--) {
    const [cx, cy] = cells[i];
    const [x, y] = cellXY(cx, cy);
    const t = n > 1 ? i / (n - 1) : 0;
    ctx.globalAlpha = alpha * (1 - t * 0.45);
    const pad = 4 + t * 3;
    ctx.fillStyle = i === 0 ? headColor : color;
    rr(x + pad, y + pad, CFG.CELL - pad * 2, CFG.CELL - pad * 2, i === 0 ? 10 : 8);
    ctx.fill();
    if (i === 0) {
      // eyes, offset toward direction
      const ex = dir ? dir[0] : 1, ey = dir ? dir[1] : 0;
      const cx2 = x + CFG.CELL / 2 + ex * 6, cy2 = y + CFG.CELL / 2 + ey * 6;
      const px = ey !== 0 ? 5 : 0, py = ex !== 0 ? 5 : 0;
      ctx.fillStyle = "#0a0a14";
      ctx.beginPath(); ctx.arc(cx2 - px, cy2 - py, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx2 + px, cy2 + py, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawEnemies(now) {
  for (const e of G.enemies) {
    if (e.dead) continue;
    const def = ENEMY_TYPES[e.type];
    const isBoss = e.type === "boss";
    const pad = isBoss ? 3 : 5;
    drawSnakeBody(e.cells, def.color, e.type === "chaser" ? "#ff7070" : def.color, isBoss ? 1 : 0.95, now, e.dir);
    if (isBoss) {
      const [hx, hy] = e.cells[0];
      const [x, y] = cellXY(hx, hy);
      const cx = x + CFG.CELL / 2, cy = y + CFG.CELL / 2;
      // crown spikes
      ctx.fillStyle = "#e0b0ff";
      ctx.beginPath();
      ctx.moveTo(cx - 12, y + 6); ctx.lineTo(cx - 7, y - 6); ctx.lineTo(cx - 2, y + 6);
      ctx.lineTo(cx + 3, y - 6); ctx.lineTo(cx + 8, y + 6); ctx.lineTo(cx + 12, y - 4);
      ctx.closePath(); ctx.fill();
      if (e.rageT > 0) {
        ctx.strokeStyle = `rgba(255, 80, 120, ${0.5 + 0.4 * Math.sin(now / 60)})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
}

function drawPlayer(now) {
  const P = G.snake;
  if (!P.cells.length) return;
  let alpha = 1;
  const ghost = G.buffs.ghost > 0;
  if (ghost) alpha = 0.55 + 0.2 * Math.sin(now / 90);
  else if (G.invulnT > 0 && Math.floor(now / 100) % 2 === 0) alpha = 0.4;
  drawSnakeBody(P.cells, "#18b068", "#7dffc0", alpha, now, P.dir);
}

function drawParticles() {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawPopups() {
  ctx.textAlign = "center";
  ctx.font = "bold 15px 'Segoe UI', sans-serif";
  for (const p of G.popups) {
    ctx.globalAlpha = Math.max(0, p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.fillText(p.txt, p.x, p.y - (1 - p.t / p.life) * 30);
  }
  ctx.globalAlpha = 1;
}

function render(now) {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake * 10, (Math.random() - 0.5) * G.shake * 10);
  }
  drawBg();
  drawWallsSpikes();
  for (const o of G.orbsF) drawOrb(o, now);
  if (G.powerup) drawPowerup(G.powerup, now);
  drawEnemies(now);
  if (G.state !== "menu") drawPlayer(now);
  drawParticles();
  drawPopups();
  ctx.restore();
}
