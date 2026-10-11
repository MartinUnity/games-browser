const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
let bgDots = [];

function initCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CFG.W * dpr;
  canvas.height = CFG.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!bgDots.length) {
    for (let i = 0; i < 70; i++) {
      bgDots.push({ x: Math.random() * CFG.W, y: Math.random() * CFG.H, r: Math.random() * 1.3 + 0.3, ph: Math.random() * 6.283 });
    }
  }
}

function render(t) {
  G.t = t;
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  drawBg(t);
  if (grid) {
    drawBlocks();
    drawCells();
    drawPowerups(t);
    drawEnemies(t);
    drawPlayer(t);
  }
  drawParts();
  drawPopups();
  drawFlash();
  ctx.restore();
}

function drawBg(t) {
  ctx.fillStyle = "#070312";
  ctx.fillRect(-20, -20, CFG.W + 40, CFG.H + 40);
  ctx.fillStyle = "rgba(120, 140, 220, 0.35)";
  for (const d of bgDots) {
    ctx.globalAlpha = 0.2 + 0.25 * (1 + Math.sin(t / 900 + d.ph)) * 0.5;
    ctx.fillRect(d.x, d.y, d.r, d.r);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(77, 224, 255, 0.05)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= CFG.W; x += CFG.CELL) { ctx.moveTo(x, 0); ctx.lineTo(x, CFG.H); }
  for (let y = 0; y <= CFG.H; y += CFG.CELL) { ctx.moveTo(0, y); ctx.lineTo(CFG.W, y); }
  ctx.stroke();
}

function drawBlocks() {
  for (let y = 0; y < CFG.ROWS; y++) {
    for (let x = 0; x < CFG.COLS; x++) {
      if (!blocks[y * CFG.COLS + x]) continue;
      ctx.fillStyle = "#150a28";
      ctx.fillRect(x * CFG.CELL, y * CFG.CELL, CFG.CELL, CFG.CELL);
      ctx.strokeStyle = "rgba(192, 96, 255, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x * CFG.CELL + 2, y * CFG.CELL + 2, CFG.CELL - 4, CFG.CELL - 4);
    }
  }
}

function drawCells() {
  for (let y = 0; y < CFG.ROWS; y++) {
    for (let x = 0; x < CFG.COLS; x++) {
      const i = y * CFG.COLS + x;
      if (blocks[i]) continue;
      if (grid[i] === 2) {
        ctx.fillStyle = "rgba(77, 224, 255, 0.08)";
        ctx.fillRect(x * CFG.CELL + 1, y * CFG.CELL + 1, CFG.CELL - 2, CFG.CELL - 2);
      } else if (grid[i] === 1) {
        ctx.fillStyle = "rgba(255, 93, 154, 0.30)";
        ctx.fillRect(x * CFG.CELL + 2, y * CFG.CELL + 2, CFG.CELL - 4, CFG.CELL - 4);
      }
    }
  }
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = "rgba(255, 93, 154, 0.7)";
  ctx.lineWidth = 1.5;
  ctx.shadowColor = "#ff5d9a";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  for (let y = 0; y < CFG.ROWS; y++) {
    for (let x = 0; x < CFG.COLS; x++) {
      if (grid[y * CFG.COLS + x] === 1) ctx.strokeRect(x * CFG.CELL + 2, y * CFG.CELL + 2, CFG.CELL - 4, CFG.CELL - 4);
    }
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.setLineDash([]);
}

function drawPowerups(t) {
  for (const p of powerups) {
    const x = p.x * CFG.CELL + CFG.CELL / 2;
    const y = p.y * CFG.CELL + CFG.CELL / 2 + Math.sin(t / 300) * 3;
    ctx.strokeStyle = "#ffe14d";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#ffe14d";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    if (p.kind === "freeze") {
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        ctx.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 9);
        ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
      }
    } else if (p.kind === "bomb") {
      ctx.arc(x, y, 8, 0, 6.283);
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x + 12, y);
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x, y + 12);
    } else {
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
        const b = a + Math.PI / 5;
        if (k === 0) ctx.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
        else ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
        ctx.lineTo(x + Math.cos(b) * 4.5, y + Math.sin(b) * 4.5);
      }
      ctx.closePath();
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

function drawEnemies(t) {
  for (const e of enemies) {
    const frozen = G.freezeT > 0;
    if (e.type === "drifter") {
      ctx.fillStyle = "rgba(255, 64, 96, 0.9)";
      ctx.shadowColor = "#ff4060";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(e.px, e.py - 11);
      ctx.lineTo(e.px + 11, e.py);
      ctx.lineTo(e.px, e.py + 11);
      ctx.lineTo(e.px - 11, e.py);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === "weaver") {
      ctx.fillStyle = "rgba(255, 138, 61, 0.9)";
      ctx.shadowColor = "#ff8a3d";
      ctx.shadowBlur = 10;
      const a = Math.atan2(e.dy, e.dx);
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ang = a + (k * 2 * Math.PI) / 3;
        const ex = e.px + Math.cos(ang) * 12;
        const ey = e.py + Math.sin(ang) * 12;
        if (k === 0) ctx.moveTo(ex, ey);
        else ctx.lineTo(ex, ey);
      }
      ctx.closePath();
      ctx.fill();
    } else if (e.type === "hunter") {
      ctx.fillStyle = "rgba(192, 96, 255, 0.9)";
      ctx.shadowColor = "#c060ff";
      ctx.shadowBlur = 12;
      const a = Math.atan2(player.py - e.py, player.px - e.px);
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ang = a + (k * 2 * Math.PI) / 3;
        const ex = e.px + Math.cos(ang) * 12;
        const ey = e.py + Math.sin(ang) * 12;
        if (k === 0) ctx.moveTo(ex, ey);
        else ctx.lineTo(ex, ey);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffe14d";
      ctx.beginPath();
      ctx.arc(e.px, e.py, 3, 0, 6.283);
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(255, 93, 154, 0.95)";
      ctx.shadowColor = "#ff5d9a";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3 + t / 700;
        const ex = e.px + Math.cos(ang) * 22;
        const ey = e.py + Math.sin(ang) * 22;
        if (k === 0) ctx.moveTo(ex, ey);
        else ctx.lineTo(ex, ey);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#ffe14d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.px, e.py, 30, -Math.PI / 2, -Math.PI / 2 + 6.283 * (e.hp / 24));
      ctx.stroke();
    }
    if (frozen) {
      ctx.strokeStyle = "#9de8ff";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#9de8ff";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(e.px, e.py, e.r + 6, 0, 6.283);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }
}

function drawPlayer(t) {
  if (G.invuln > 0 && Math.floor(t / 120) % 2 === 0) return;
  ctx.shadowColor = "#4de0ff";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#d9f6ff";
  ctx.beginPath();
  ctx.arc(player.px, player.py, 8, 0, 6.283);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawParts() {
  ctx.globalCompositeOperation = "lighter";
  for (const p of G.parts) {
    ctx.globalAlpha = Math.max(0, p.t / 0.5);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x + p.vx * (0.5 - p.t), p.y + p.vy * (0.5 - p.t), 2.5, 2.5);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function drawPopups() {
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "center";
  for (const p of G.popups) {
    const k = p.t / p.life;
    ctx.globalAlpha = Math.min(1, k * 1.6);
    ctx.fillStyle = p.color;
    ctx.fillText(p.txt, p.x, p.y - (1 - k) * 26);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "start";
}

function drawFlash() {
  if (G.flash <= 0) return;
  ctx.fillStyle = "rgba(255, 255, 255, " + Math.min(0.4, G.flash * 1.5) + ")";
  ctx.fillRect(0, 0, CFG.W, CFG.H);
}
