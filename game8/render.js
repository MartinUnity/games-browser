// Frostfall — all canvas drawing (reads shared state, no game logic)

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

// A regular polygon (crystal body) centered at cx,cy with radius r.
function poly(cx, cy, r, n, rot) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    ctx[i === 0 ? "moveTo" : "lineTo"](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
}

// Static snow field for the background.
const SNOW = [];
for (let i = 0; i < 46; i++) {
  SNOW.push({ x: Math.random() * CFG.W, y: Math.random() * CFG.H, s: 1 + Math.random() * 2, sp: 12 + Math.random() * 26 });
}

function drawBg(now) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
  g.addColorStop(0, "#0a1626");
  g.addColorStop(0.55, "#081120");
  g.addColorStop(1, "#060a14");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.W, CFG.H);

  // faint vertical ice streaks
  ctx.strokeStyle = "rgba(127,216,255,0.04)";
  ctx.lineWidth = 2;
  for (let x = 40; x < CFG.W; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CFG.H); ctx.stroke();
  }

  // drifting snow
  ctx.fillStyle = "rgba(200,235,255,0.35)";
  for (const f of SNOW) {
    const y = (f.y + (now / 1000) * f.sp) % CFG.H;
    ctx.globalAlpha = 0.15 + 0.2 * (f.s / 3);
    ctx.fillRect(f.x, y, f.s, f.s);
  }
  ctx.globalAlpha = 1;
}

function drawWalls() {
  const pulse = 0.5 + 0.3 * Math.sin(performance.now() / 400);
  // left / right / top ice walls
  ctx.strokeStyle = `rgba(127,216,255,${0.35 + 0.25 * pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, CFG.H); ctx.lineTo(2, 2); ctx.lineTo(CFG.W - 2, 2); ctx.lineTo(CFG.W - 2, CFG.H);
  ctx.stroke();
  // glowing top cap
  ctx.fillStyle = "rgba(127,216,255,0.10)";
  ctx.fillRect(2, 2, CFG.W - 4, 6);

  // bottom drain fissure (where balls are lost)
  const dg = ctx.createLinearGradient(0, CFG.H - 60, 0, CFG.H);
  dg.addColorStop(0, "rgba(255,70,90,0)");
  dg.addColorStop(1, "rgba(255,70,90,0.35)");
  ctx.fillStyle = dg;
  ctx.fillRect(2, CFG.H - 60, CFG.W - 4, 58);
  ctx.fillStyle = "rgba(255,70,90,0.5)";
  for (let x = 20; x < CFG.W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, CFG.H - 2); ctx.lineTo(x + 20, CFG.H - 18); ctx.lineTo(x + 40, CFG.H - 2);
    ctx.closePath(); ctx.fill();
  }
}

function drawLauncher(now) {
  const L = G.launch;
  const ang = G.aim; // radians from straight up (negative = left)
  // base
  ctx.fillStyle = "#12233a";
  rr(L.x - 34, L.y + 6, 68, 26, 8); ctx.fill();
  ctx.strokeStyle = "rgba(127,216,255,0.6)";
  ctx.lineWidth = 2;
  rr(L.x - 34, L.y + 6, 68, 26, 8); ctx.stroke();
  // barrel (rotates with aim)
  ctx.save();
  ctx.translate(L.x, L.y);
  ctx.rotate(ang);
  const bg = ctx.createLinearGradient(0, 0, 0, -46);
  bg.addColorStop(0, "#2b5f8f");
  bg.addColorStop(1, "#7fd8ff");
  ctx.fillStyle = bg;
  rr(-9, -50, 18, 54, 6); ctx.fill();
  ctx.strokeStyle = "rgba(200,239,255,0.7)";
  ctx.lineWidth = 2;
  rr(-9, -50, 18, 54, 6); ctx.stroke();
  // muzzle glow
  const mg = ctx.createRadialGradient(0, -50, 1, 0, -50, 16);
  mg.addColorStop(0, "rgba(200,239,255,0.9)");
  mg.addColorStop(1, "rgba(200,239,255,0)");
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(0, -50, 16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // ready indicator ring when balls remain
  if (G.ballsLeft > 0 && G.state === "play") {
    ctx.strokeStyle = `rgba(125,255,200,${0.4 + 0.3 * Math.sin(now / 200)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(L.x, L.y, 44, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawAim() {
  // trajectory preview dots (computed from G.aimPreview)
  const pts = G.aimPreview;
  if (!pts) return;
  ctx.fillStyle = "rgba(200,239,255,0.7)";
  for (let i = 0; i < pts.length; i++) {
    const a = 1 - i / pts.length;
    ctx.globalAlpha = a * 0.8;
    const s = 3 + a * 2;
    ctx.fillRect(pts[i][0] - s / 2, pts[i][1] - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}

function drawCrystal(c, now) {
  const def = CRYSTAL_TYPES[c.type];
  const frozen = G.freezeT > 0;
  // glow
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.r + 12);
  glow.addColorStop(0, `rgba(${def.glow},0.5)`);
  glow.addColorStop(1, `rgba(${def.glow},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 12, 0, Math.PI * 2); ctx.fill();

  // body shape per type
  let sides = 6, rot = now / 1400;
  if (c.type === "ice" || c.type === "split") { sides = 4; rot = Math.PI / 4; }
  else if (c.type === "shard") { sides = 3; rot = now / 900; }
  else if (c.type === "core") { sides = 6; rot = now / 2000; }
  const bodyColor = c.flash > 0 ? "#ffffff" : def.color;
  ctx.fillStyle = bodyColor;
  poly(c.x, c.y, c.r, sides, rot);
  ctx.fill();
  // facets
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - c.r * 0.6); ctx.lineTo(c.x + c.r * 0.4, c.y);
  ctx.lineTo(c.x - c.r * 0.3, c.y + c.r * 0.4);
  ctx.stroke();
  // inner highlight
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath(); ctx.arc(c.x - c.r * 0.3, c.y - c.r * 0.3, c.r * 0.22, 0, Math.PI * 2); ctx.fill();

  // hp cracks for damaged multi-hit crystals
  if (def.hp > 1 && c.hp < def.hp) {
    ctx.strokeStyle = "rgba(10,15,25,0.7)";
    ctx.lineWidth = 1.5;
    const cracks = def.hp - c.hp;
    for (let i = 0; i < cracks; i++) {
      const a = (i + 1) * 0.9;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + Math.cos(a) * c.r * 0.9, c.y + Math.sin(a) * c.r * 0.9);
      ctx.stroke();
    }
  }
  // core special: pulsing outer ring
  if (c.type === "core") {
    ctx.strokeStyle = `rgba(200,159,255,${0.4 + 0.4 * Math.sin(now / 120)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 6, 0, Math.PI * 2); ctx.stroke();
  }
  // frozen tint
  if (frozen) {
    ctx.fillStyle = "rgba(180,225,255,0.45)";
    poly(c.x, c.y, c.r + 2, sides, rot); ctx.fill();
  }
}

function drawBalls(now) {
  for (const b of G.balls) {
    const glow = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r + 10);
    glow.addColorStop(0, b.pierce > 0 ? "rgba(255,240,180,0.9)" : "rgba(200,239,255,0.9)");
    glow.addColorStop(1, b.pierce > 0 ? "rgba(255,240,180,0)" : "rgba(200,239,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 10, 0, Math.PI * 2); ctx.fill();
    const body = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 1, b.x, b.y, b.r);
    body.addColorStop(0, "#ffffff");
    body.addColorStop(1, b.pierce > 0 ? "#ffe08a" : "#7fd8ff");
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  }
  // held ball on the net
  if (G.netBall) {
    const b = G.netBall;
    ctx.fillStyle = "rgba(200,239,255,0.6)";
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(125,255,143,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawPowerup(p, now) {
  if (p.t < 2.5 && Math.floor(now / 150) % 2 === 0) return; // blink when expiring
  const pulse = 1 + 0.12 * Math.sin(now / 140);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(now / 800);
  ctx.strokeStyle = "rgba(125,255,143,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = (i % 2 === 0 ? 16 : 9) * pulse;
    ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.stroke();
  ctx.restore();
  ctx.font = "15px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#eafff0";
  ctx.fillText(p.icon, p.x, p.y + 1);
}

function drawZaps() {
  for (const z of G.zaps) {
    ctx.globalAlpha = Math.max(0, z.t / z.life);
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(z.x1, z.y1);
    const mx = (z.x1 + z.x2) / 2 + (Math.random() - 0.5) * 20;
    const my = (z.y1 + z.y2) / 2 + (Math.random() - 0.5) * 20;
    ctx.lineTo(mx, my);
    ctx.lineTo(z.x2, z.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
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
  ctx.font = "bold 15px 'Courier New', monospace";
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
  drawBg(now);
  drawWalls();
  if (G.state !== "menu") {
    drawAim();
    for (const c of G.crystals) drawCrystal(c, now);
    drawZaps();
    for (const p of G.powerups) drawPowerup(p, now);
    drawBalls(now);
    drawLauncher(now);
  }
  drawParticles();
  drawPopups();
  ctx.restore();
}
