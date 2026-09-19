// RIFT RUNNER — all canvas drawing (reads shared state, no game logic)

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

const scr = (wx) => wx - G.camX;

function drawBg() {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
  g.addColorStop(0, "#0a0820");
  g.addColorStop(0.5, "#0c0a24");
  g.addColorStop(1, "#080618");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.W, CFG.H);

  // parallax star field (3 layers)
  const cam = G.camX;
  for (let layer = 0; layer < 3; layer++) {
    const par = 0.15 + layer * 0.22;
    const step = 90 - layer * 22;
    const off = -((cam * par) % step);
    ctx.fillStyle = `rgba(150,180,255,${0.10 + layer * 0.05})`;
    for (let x = off; x < CFG.W; x += step) {
      for (let y = 30 + layer * 18; y < CFG.H - 40; y += step) {
        const jx = ((x * 7 + y * 13 + layer * 97) % 17);
        const jy = ((x * 3 + y * 11 + layer * 53) % 17);
        ctx.fillRect(x + jx, y + jy, 2, 2);
      }
    }
  }
  // horizon glow band that follows the canyon midline
  ctx.fillStyle = "rgba(90,60,180,0.06)";
  ctx.fillRect(0, CFG.H * 0.35, CFG.W, CFG.H * 0.3);
}

function surfaceX(col) { return col * CFG.COLW - G.camX; }

function drawCanyon() {
  const C = CANYON;
  const c0 = Math.max(0, Math.floor(G.camX / CFG.COLW) - 1);
  const c1 = Math.min(C.cols, Math.floor((G.camX + CFG.W) / CFG.COLW) + 1);

  // floor rock (below floor line)
  ctx.beginPath();
  ctx.moveTo(surfaceX(c0), CFG.H + 4);
  for (let c = c0; c <= c1; c++) ctx.lineTo(surfaceX(c), C.floor[c]);
  ctx.lineTo(surfaceX(c1), CFG.H + 4);
  ctx.closePath();
  fillRock("#131a30");

  // ceiling rock (above ceiling line)
  ctx.beginPath();
  ctx.moveTo(surfaceX(c0), -4);
  for (let c = c0; c <= c1; c++) ctx.lineTo(surfaceX(c), C.ceil[c]);
  ctx.lineTo(surfaceX(c1), -4);
  ctx.closePath();
  fillRock("#161232");

  // glowing edges
  neonEdge(C.ceil, c0, c1, "#40d0ff", 0.9);
  neonEdge(C.floor, c0, c1, "#38ffb0", 0.9);
}

function fillRock(color) {
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = "rgba(120,140,220,0.25)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function neonEdge(arr, c0, c1, color, glow) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12 * glow;
  ctx.beginPath();
  for (let c = c0; c <= c1; c++) {
    const x = surfaceX(c), y = arr[c];
    if (c === c0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSpikes() {
  const C = CANYON;
  for (const sp of C.spikes) {
    const x1 = sp.col1 * CFG.COLW - G.camX;
    const x0 = sp.col0 * CFG.COLW - G.camX;
    if (x1 < -30 || x0 > CFG.W + 30) continue;
    ctx.save();
    ctx.fillStyle = "rgba(255,70,90,0.9)";
    ctx.shadowColor = "#ff4060"; ctx.shadowBlur = 8;
    ctx.beginPath();
    const base = sp.side === "floor" ? C.floor[sp.col0] : C.ceil[sp.col0];
    ctx.moveTo(x0, base);
    for (let c = sp.col0; c < sp.col1; c++) {
      const bx = c * CFG.COLW - G.camX;
      const tip = sp.side === "floor" ? C.floor[c] - sp.h : C.ceil[c] + sp.h;
      ctx.lineTo(bx + CFG.COLW / 2, tip);
      ctx.lineTo(bx + CFG.COLW, sp.side === "floor" ? C.floor[c + 1] : C.ceil[c + 1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawCrystals() {
  const C = CANYON;
  for (const cr of C.crystals) {
    if (cr.dead) continue;
    const x0 = cr.x - G.camX, x1 = cr.col1 * CFG.COLW - G.camX;
    if (x1 < -30 || x0 > CFG.W + 30) continue;
    const full = cr.hp >= 3;
    const col = full ? "#50e0ff" : "#ff70c0";
    ctx.save();
    ctx.fillStyle = full ? "rgba(60,210,255,0.55)" : "rgba(255,110,180,0.55)";
    ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.shadowColor = col; ctx.shadowBlur = 14;
    for (let c = cr.col0; c < cr.col1; c++) {
      const bx = c * CFG.COLW - G.camX;
      const base = cr.side === "floor" ? C.floor[c] : C.ceil[c];
      const hh = cr.h * (0.6 + 0.4 * Math.sin((c - cr.col0) * 1.3 + 1));
      const tip = cr.side === "floor" ? base - hh : base + hh;
      ctx.beginPath();
      ctx.moveTo(bx, base);
      ctx.lineTo(bx + CFG.COLW * 0.5, tip);
      ctx.lineTo(bx + CFG.COLW, base);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPickups(now) {
  for (const p of G.pickups) {
    if (p.taken) continue;
    const x = scr(p.x);
    if (x < -30 || x > CFG.W + 30) continue;
    const y = p.y;
    const bob = Math.sin(now / 260 + p.x) * 3;
    const style = {
      relic: ["#ffd240", "rgba(255,210,64,"],
      fuel:  ["#40d0ff", "rgba(64,208,255,"],
      shield:["#b060ff", "rgba(176,96,255,"],
    }[p.type];
    const [solid, glow] = style;
    ctx.fillStyle = glow + "0.22)";
    ctx.beginPath(); ctx.arc(x, y + bob, 14, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(now / 500);
    ctx.fillStyle = solid;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * 8, Math.sin(a) * 8);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#061018";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(p.type === "relic" ? "\u25C8" : (p.type === "fuel" ? "\u26FF" : "\u{1F6E1}"), x, y + bob + 1);
  }
}

function drawDrones(now) {
  for (const d of G.drones) {
    if (d.dead) continue;
    const x = scr(d.x), y = d.y;
    if (x < -30 || x > CFG.W + 30) continue;
    const def = DRONE_TYPES[d.kind];
    const r = def.r;
    ctx.save();
    ctx.fillStyle = "rgba(20,10,30,0.9)";
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.shadowColor = def.color; ctx.shadowBlur = 12;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + now / 900;
      ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(x - r * 0.4, y, 3.2, 0, Math.PI * 2); ctx.fill();
    if (d.kind === "shooter") {
      ctx.strokeStyle = def.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r - 8, y); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBullets() {
  ctx.save();
  ctx.strokeStyle = "#c8fff0"; ctx.lineWidth = 3;
  ctx.shadowColor = "#40ffb0"; ctx.shadowBlur = 8;
  for (const b of G.bullets) {
    const x = scr(b.x);
    if (x < -20 || x > CFG.W + 20) continue;
    ctx.beginPath(); ctx.moveTo(x - 8, b.y); ctx.lineTo(x + 6, b.y); ctx.stroke();
  }
  ctx.restore();
  for (const b of G.ebullets) {
    const x = scr(b.x);
    if (x < -20 || x > CFG.W + 20) continue;
    ctx.fillStyle = "#ff8050";
    ctx.shadowColor = "#ff5030"; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(x, b.y, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawCraft(now) {
  const c = G.craft;
  const x = CFG.CRAFT_X, y = c.y;
  const tilt = Math.max(-0.5, Math.min(0.5, c.vy * 0.0011));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (c.thrust) {
    const f = 10 + Math.random() * 12;
    ctx.fillStyle = "rgba(80,220,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(-14, 6); ctx.lineTo(-14 - f, 0); ctx.lineTo(-14, -6); ctx.closePath();
    ctx.fill();
  }
  const blink = G.invulnT > 0 && Math.floor(now / 90) % 2 === 0;
  ctx.globalAlpha = blink ? 0.4 : 1;
  ctx.fillStyle = "#101826";
  ctx.strokeStyle = "#7dffc0";
  ctx.lineWidth = 2;
  ctx.shadowColor = "#40ff80"; ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-6, -12); ctx.lineTo(-14, 0); ctx.lineTo(-6, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#c8ffe0";
  ctx.beginPath(); ctx.arc(6, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  if (G.shields > 0) {
    ctx.strokeStyle = "rgba(90,180,255," + (0.5 + 0.3 * Math.sin(now / 120)) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawBoss(now) {
  const b = G.boss;
  if (!b || b.dead) return;
  const x = scr(b.x), y = b.y;
  ctx.save();
  ctx.strokeStyle = "#c060ff"; ctx.lineWidth = 3;
  ctx.shadowColor = "#c060ff"; ctx.shadowBlur = 18;
  ctx.fillStyle = "rgba(40,20,70,0.85)";
  rr(x - 26, y - b.halfH, 52, b.halfH * 2, 12); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,110,180," + (0.5 + 0.4 * Math.sin(now / 150)) + ")";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 16 + 3 * Math.sin(now / 200), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ff70c0";
  ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
  for (let k = -1; k <= 1; k += 2) {
    ctx.strokeStyle = "rgba(176,96,255,0.6)";
    ctx.beginPath();
    ctx.arc(x, y + k * b.halfH * 0.6, 10, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawParticles() {
  for (const p of G.particles) {
    const x = scr(p.x);
    if (x < -20 || x > CFG.W + 20) continue;
    ctx.globalAlpha = Math.max(0, p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawPopups() {
  ctx.textAlign = "center";
  ctx.font = "bold 15px 'Segoe UI', monospace";
  for (const p of G.popups) {
    const x = scr(p.x);
    ctx.globalAlpha = Math.max(0, p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.fillText(p.txt, x, p.y - (1 - p.t / p.life) * 28);
  }
  ctx.globalAlpha = 1;
}

function render(now) {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake * 10, (Math.random() - 0.5) * G.shake * 10);
  }
  drawBg();
  if (G.state !== "menu" && CANYON) {
    drawCanyon();
    drawSpikes();
    drawCrystals();
    drawPickups(now);
    drawDrones(now);
    drawBoss(now);
    drawBullets();
    drawCraft(now);
  }
  drawParticles();
  drawPopups();
  ctx.restore();
}
