// Neon Drift — all canvas drawing (reads shared state, no game logic)

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

function initCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CFG.W * dpr;
  canvas.height = CFG.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ---------- background ----------

function drawBg(now) {
  ctx.fillStyle = "#05060d";
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  for (const s of G.starfield) {
    const a = 0.25 + 0.5 * Math.abs(Math.sin(now / 900 + s.p));
    ctx.globalAlpha = a * s.a;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

// ---------- asteroids ----------

function rockVerts(radius) {
  const n = 9 + ((radius * 0.35) | 0);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = radius * (0.72 + Math.random() * 0.4);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function drawRocks() {
  for (const r of G.rocks) {
    const t = r.maxHp > 1 ? 1 - r.hp / r.maxHp : 0;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle);
    const def = ROCK_TYPES[r.size];
    // glow
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = `rgba(${hex2rgb(def.color)}, ${0.10 + 0.08 * t})`;
    ctx.beginPath();
    ctx.moveTo(r.verts[0][0], r.verts[0][1]);
    for (let i = 1; i < r.verts.length; i++) ctx.lineTo(r.verts[i][0], r.verts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // outline
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.verts[0][0], r.verts[0][1]);
    for (let i = 1; i < r.verts.length; i++) ctx.lineTo(r.verts[i][0], r.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ---------- ship ----------

function drawShip(now) {
  const s = G.ship;
  if (!s) return;
  if (s.deadT > 0) return;
  const blink = s.invulnT > 0 && Math.floor(now / 90) % 2 === 0;

  // thrust trail
  const trail = s.trail || [];
  for (let i = 0; i < trail.length; i++) {
    const a = (i / Math.max(1, trail.length)) * 0.5;
    ctx.globalAlpha = a;
    ctx.fillStyle = "#4de0ff";
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);

  // thrust flame
  if (s.thrusting) {
    const flick = 0.6 + 0.4 * Math.sin(now / 30);
    const len = 16 + flick * 10;
    ctx.fillStyle = `rgba(255, 160, 40, ${0.8 * flick})`;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(-8 - len, 0);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255, 240, 180, ${0.9 * flick})`;
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.lineTo(-8 - len * 0.5, 0);
    ctx.lineTo(-8, 3);
    ctx.closePath();
    ctx.fill();
  }

  // hull
  ctx.shadowColor = "#4de0ff";
  ctx.shadowBlur = 12;
  ctx.strokeStyle = blink ? "#ff88aa" : "#8fefff";
  ctx.fillStyle = blink ? "rgba(255,136,170,0.15)" : "rgba(90,220,255,0.12)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-9, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.restore();

  // shield ring
  if ((s.shieldT > 0 || G.shields > 0) && !blink) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 120);
    ctx.strokeStyle = `rgba(125, 255, 192, ${0.4 + 0.3 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 20 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function hex2rgb(h) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
  return `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`;
}

// ---------- bullets ----------

function drawBullets() {
  for (const b of G.bullets) {
    ctx.shadowColor = "#ffe14d";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#fff2a0";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

// ---------- powerups ----------

function drawPowerups(now) {
  for (const p of G.powerups) {
    const pulse = 1 + 0.12 * Math.sin(now / 180);
    const r = 14 * pulse;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.fillText(p.icon, p.x, p.y + 1);
  }
}

// ---------- particles / popups ----------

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
    ctx.fillText(p.txt, p.x, p.y - (1 - p.t / p.life) * 26);
  }
  ctx.globalAlpha = 1;
}

function drawFlash() {
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.6, G.flash)})`;
    ctx.fillRect(0, 0, CFG.W, CFG.H);
  }
}

function render(now) {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake * 10, (Math.random() - 0.5) * G.shake * 10);
  }
  drawBg(now);
  drawRocks();
  drawPowerups(now);
  drawBullets();
  if (G.state !== "menu") drawShip(now);
  drawParticles();
  drawPopups();
  drawFlash();
  ctx.restore();
}
