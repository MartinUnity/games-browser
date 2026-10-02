// Hollow Pulse — all canvas drawing (reads shared state, no game logic)

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

let starfield = [];

function initCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CFG.W * dpr;
  canvas.height = CFG.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let seed = 0x9e3779b9;
  const rnd = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  starfield = [];
  for (let i = 0; i < 140; i++) {
    starfield.push({
      x: rnd() * CFG.W, y: rnd() * CFG.H,
      s: 1 + rnd() * 2, p: rnd() * 6.28, a: 0.3 + rnd() * 0.7,
      color: rnd() < 0.5 ? "#4de0ff" : "#c060ff",
    });
  }
}

function cardCol() {
  const i = Math.max(0, Math.min(G.card, SPELLS.length - 1));
  return SPELLS[i].col;
}

// ---------- background ----------

function drawBg(now) {
  ctx.fillStyle = "#05060d";
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  for (const s of starfield) {
    const a = 0.25 + 0.5 * Math.abs(Math.sin(now / 900 + s.p));
    ctx.globalAlpha = a * s.a;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

function drawArena() {
  const col = cardCol();
  ctx.shadowColor = col;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, CFG.W - 4, CFG.H - 4);
  ctx.shadowBlur = 0;
}

// ---------- boss ----------

function drawBoss(now) {
  const b = G.boss;
  const col = cardCol();
  const pulse = 1 + 0.08 * Math.sin(now / 140);
  const r = 26 * pulse;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.ang);
  ctx.shadowColor = col;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = col;
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const beat = 0.5 + 0.5 * Math.sin(now / 120);
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.35 + 0.3 * beat;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r + 8 + beat * 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

// ---------- bullets ----------

function drawBullets() {
  for (const b of G.bullets) {
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    if (b.kind === "big") {
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, Math.max(1, b.r * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
}

// ---------- player ----------

function drawPlayer(now) {
  if (!G.player) return;
  const p = G.player;
  ctx.globalAlpha = 0.15;
  ctx.strokeStyle = "#4de0ff";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, CFG.player.grazeR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.shadowColor = "#4de0ff";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#4de0ff";
  ctx.beginPath();
  ctx.arc(p.x, p.y, CFG.player.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (p.inv > 0) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.player.r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---------- particles / flash ----------

function drawParts() {
  ctx.globalCompositeOperation = "lighter";
  for (const p of G.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

function drawFlash() {
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, G.flash)})`;
    ctx.fillRect(0, 0, CFG.W, CFG.H);
  }
}

// ---------- frame ----------

function render(t) {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  drawBg(t);
  drawArena();
  if (G.state !== "menu") drawBoss(t);
  drawBullets();
  if (G.state !== "menu") drawPlayer(t);
  drawParts();
  drawFlash();
  ctx.restore();
}
