/* ============================================================================
 * STARFALL — canvas rendering: background, ship, enemies, bullets, boss,
 * power-ups, particles, shockwaves and screen shake.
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
  const layers = [
    { n: 34, rMin: 0.4, rMax: 0.9, speed: 22, color: "#3a4a8a" },
    { n: 26, rMin: 0.7, rMax: 1.4, speed: 55, color: "#7a8fd0" },
    { n: 16, rMin: 1.0, rMax: 1.9, speed: 110, color: "#cfe0ff" },
  ];
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      G.stars.push({
        x: Math.random() * CFG.W,
        y: Math.random() * CFG.H,
        r: rand(L.rMin, L.rMax),
        speed: L.speed,
        color: L.color,
      });
    }
  }
}

function drawBackground(dt) {
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.H);
  grad.addColorStop(0, "#0b0620");
  grad.addColorStop(0.55, "#070516");
  grad.addColorStop(1, "#03030c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.W, CFG.H);

  // Faint drifting nebulae.
  const t = G.time;
  ctx.globalAlpha = 0.07;
  const n1 = ctx.createRadialGradient(
    CFG.W * (0.3 + 0.08 * Math.sin(t * 0.11)), CFG.H * (0.25 + 0.05 * Math.cos(t * 0.07)), 40,
    CFG.W * 0.3, CFG.H * 0.25, 320);
  n1.addColorStop(0, "#9d4dff");
  n1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = n1;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  const n2 = ctx.createRadialGradient(
    CFG.W * (0.72 + 0.06 * Math.cos(t * 0.09)), CFG.H * (0.6 + 0.06 * Math.sin(t * 0.13)), 40,
    CFG.W * 0.72, CFG.H * 0.6, 300);
  n2.addColorStop(0, "#2ee6c8");
  n2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = n2;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.globalAlpha = 1;

  // Parallax starfield.
  const boost = G.bombFx ? 1 : 1; // (kept for future warp effects)
  void boost;
  for (const s of G.stars) {
    s.y += s.speed * dt;
    if (s.y > CFG.H + 2) { s.y = -2; s.x = Math.random() * CFG.W; }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, s.r, s.r * (s.speed > 90 ? 2.4 : 1.2));
  }
  ctx.globalAlpha = 1;
}

/* ----------------------------------------------------------------- player -- */
function drawShip() {
  const P = G.player;
  if (P.dead) return;
  const blink = P.invuln > 0 && Math.floor(G.time * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  ctx.translate(P.x, P.y);

  // Engine flame (flickers).
  const fl = 14 + 7 * Math.sin(G.time * 42) + rand(0, 3);
  const fg = ctx.createLinearGradient(0, 10, 0, 10 + fl + 8);
  fg.addColorStop(0, "rgba(255,255,255,0.9)");
  fg.addColorStop(0.4, "rgba(255,209,61,0.8)");
  fg.addColorStop(1, "rgba(255,90,60,0)");
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-5, 10);
  ctx.lineTo(0, 10 + fl + 8);
  ctx.lineTo(5, 10);
  ctx.closePath();
  ctx.fill();

  // Hull.
  ctx.shadowColor = "#4dd8ff";
  ctx.shadowBlur = 14;
  const hg = ctx.createLinearGradient(0, -16, 0, 12);
  hg.addColorStop(0, "#ffffff");
  hg.addColorStop(0.4, "#4dd8ff");
  hg.addColorStop(1, "#123a66");
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 8);
  ctx.lineTo(6, 12);
  ctx.lineTo(0, 7);
  ctx.lineTo(-6, 12);
  ctx.lineTo(-11, 8);
  ctx.closePath();
  ctx.fill();

  // Cockpit.
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#bff3ff";
  ctx.beginPath();
  ctx.ellipse(0, -4, 2.6, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wing tips.
  ctx.fillStyle = "#ff9d2e";
  ctx.fillRect(-11, 5, 3, 5);
  ctx.fillRect(8, 5, 3, 5);

  // Shield bubble.
  if (P.shield > 0) {
    const a = P.shield < 1.5 ? 0.35 + 0.3 * Math.sin(G.time * 12) : 0.55;
    ctx.strokeStyle = "rgba(61, 123, 255, " + a + ")";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#3d7bff";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, -2, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/* ---------------------------------------------------------------- enemies -- */
function drawEnemy(e) {
  const info = ENEMIES[e.type];
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = info.color;
  ctx.shadowBlur = 12;

  const flash = e.hitFlash > 0;
  const body = flash ? "#ffffff" : info.color;
  const dark = flash ? "#dddddd" : shade(info.color, -40);

  switch (e.type) {
    case "drone": {
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(0, 13);
      ctx.lineTo(12, -9);
      ctx.lineTo(0, -4);
      ctx.lineTo(-12, -9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(0, -1, 3.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "darter": {
      ctx.rotate(e.angle || 0);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(0, 16);
      ctx.lineTo(7, -10);
      ctx.lineTo(0, -5);
      ctx.lineTo(-7, -10);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "weaver": {
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.lineTo(0, -12);
      ctx.lineTo(16, -4);
      ctx.lineTo(8, 10);
      ctx.lineTo(-8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "gunner": {
      ctx.fillStyle = body;
      roundRect(ctx, -14, -12, 28, 24, 7);
      ctx.fill();
      ctx.fillStyle = dark;
      roundRect(ctx, -9, -7, 18, 14, 4);
      ctx.fill();
      // Barrel points at the player.
      const a = e.aimAngle != null ? e.aimAngle : Math.PI / 2;
      ctx.strokeStyle = body;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
      ctx.stroke();
      ctx.fillStyle = "#ffd9c0";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 16, Math.sin(a) * 16, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "elite": {
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(0, 15);
      ctx.lineTo(13, 0);
      ctx.lineTo(0, -15);
      ctx.lineTo(-13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, -8);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "tank": {
      ctx.fillStyle = body;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = Math.cos(a) * 24, py = Math.sin(a) * 24;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = dark;
      roundRect(ctx, -13, -13, 26, 26, 6);
      ctx.fill();
      // Glowing core, pulses as it takes damage.
      const pulse = 0.5 + 0.5 * Math.sin(G.time * 5);
      ctx.shadowColor = "#ffd23d";
      ctx.shadowBlur = 10 + 8 * pulse;
      ctx.fillStyle = "#ffd23d";
      ctx.beginPath();
      ctx.arc(0, 0, 6 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

// Darkens/lightens a "#rrggbb" colour by `amt` (-255..255).
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return "rgb(" + r + "," + g + "," + b + ")";
}

/* ----------------------------------------------------------------- boss -- */
function drawBoss() {
  const B = G.boss;
  if (!B) return;
  ctx.save();
  ctx.translate(B.x, B.y);
  const flash = B.hitFlash > 0;
  const body = flash ? "#ffffff" : B.color;
  const dark = flash ? "#dddddd" : shade(B.color, -50);

  ctx.shadowColor = B.color;
  ctx.shadowBlur = 22;

  // Wings.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-95, -8);
  ctx.lineTo(-30, -26);
  ctx.lineTo(-20, 18);
  ctx.lineTo(-60, 26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(95, -8);
  ctx.lineTo(30, -26);
  ctx.lineTo(20, 18);
  ctx.lineTo(60, 26);
  ctx.closePath();
  ctx.fill();

  // Hull.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.lineTo(46, 6);
  ctx.lineTo(38, -26);
  ctx.lineTo(0, -14);
  ctx.lineTo(-38, -26);
  ctx.lineTo(-46, 6);
  ctx.closePath();
  ctx.fill();

  // Bridge.
  ctx.shadowBlur = 0;
  ctx.fillStyle = shade(B.color, 60);
  roundRect(ctx, -18, -8, 36, 16, 5);
  ctx.fill();

  // Core (pulses faster as HP drops).
  const frac = B.hp / B.maxHp;
  const pulse = 0.5 + 0.5 * Math.sin(G.time * (3 + (1 - frac) * 8));
  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = 14 + 12 * pulse;
  ctx.fillStyle = flash ? "#ffffff" : "rgba(255,255,255," + (0.6 + 0.4 * pulse) + ")";
  ctx.beginPath();
  ctx.arc(0, 8, 8 + 3 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/* ------------------------------------------------------------- bullets -- */
function drawBullets() {
  ctx.save();
  // Player bolts.
  ctx.shadowColor = "#ffe14d";
  ctx.shadowBlur = 8;
  for (const b of G.bullets) {
    const g = ctx.createLinearGradient(b.x, b.y - 9, b.x, b.y + 9);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#ffb02e");
    ctx.fillStyle = g;
    roundRect(ctx, b.x - 2.2, b.y - 9, 4.4, 18, 2.2);
    ctx.fill();
  }
  // Enemy orbs.
  ctx.shadowColor = "#ff4d6d";
  for (const e of G.ebullets) {
    const g = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, e.r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, "#ff8aa0");
    g.addColorStop(1, "#ff2d55");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------ powerups -- */
function drawPowerups() {
  for (const p of G.powerups) {
    const info = POWERUPS[p.type];
    const bob = Math.sin(G.time * 5 + p.x * 0.05) * 3;
    const x = p.x, y = p.y + bob;
    ctx.save();
    ctx.shadowColor = info.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = "rgba(8, 10, 24, 0.9)";
    roundRect(ctx, x - 15, y - 15, 30, 30, 8);
    ctx.fill();
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2;
    roundRect(ctx, x - 15, y - 15, 30, 30, 8);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = info.color;
    ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(info.label, x, y + 1);
    ctx.restore();
  }
}

/* ------------------------------------------------------------- particles -- */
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

function drawBombFx() {
  if (!G.bombFx) return;
  const f = G.bombFx;
  const k = f.t / f.max;
  ctx.save();
  ctx.globalAlpha = (1 - k) * 0.8;
  ctx.strokeStyle = "#ffe14d";
  ctx.lineWidth = 14 * (1 - k) + 2;
  ctx.shadowColor = "#ffe14d";
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.arc(f.x, f.y, 60 + k * 900, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = (1 - k) * 0.25;
  ctx.fillStyle = "#fff7c0";
  ctx.beginPath();
  ctx.arc(f.x, f.y, 60 + k * 900, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ frame -- */
function render(dt) {
  ctx.save();
  if (G.shake > 0.1) {
    ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  }

  drawBackground(dt);

  if (G.state !== "menu") {
    drawBombFx();
    for (const e of G.enemies) drawEnemy(e);
    drawBoss();
    drawBullets();
    drawPowerups();
    drawShip();
  }
  drawParticles();

  ctx.restore();

  // Vignette (no shake).
  const v = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, CFG.H * 0.35, CFG.W / 2, CFG.H / 2, CFG.H * 0.72);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.4)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
}
