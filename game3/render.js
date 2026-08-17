/* ============================================================================
 * GRIM DELVE — canvas rendering: stone dungeon background, torches, player,
 * enemies, boss, bolts, gems, stairs, particles, screen shake and vignette.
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

/* --------------------------------------------------- deterministic random -- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------ background -- */
// The stone floor + walls are pre-rendered to an offscreen canvas once per
// floor (G.bgDirty is set by game.js).
let bgCanvas = null;

function buildFloorBg() {
  const rnd = mulberry32(1234 + G.floor * 777);
  bgCanvas = document.createElement("canvas");
  bgCanvas.width = CFG.W;
  bgCanvas.height = CFG.H;
  const c = bgCanvas.getContext("2d");

  // Base floor.
  c.fillStyle = "#151220";
  c.fillRect(0, 0, CFG.W, CFG.H);

  // Stone tiles.
  const T = 40;
  const shades = ["#191527", "#1b1729", "#171322", "#1a1626", "#181424"];
  for (let ty = 0; ty < CFG.H; ty += T) {
    for (let tx = 0; tx < CFG.W; tx += T) {
      c.fillStyle = shades[Math.floor(rnd() * shades.length)];
      c.fillRect(tx, ty, T, T);
      c.strokeStyle = "rgba(0,0,0,0.35)";
      c.lineWidth = 1;
      c.strokeRect(tx + 0.5, ty + 0.5, T, T);
      // Occasional cracks and scuffs.
      if (rnd() < 0.16) {
        c.strokeStyle = "rgba(0,0,0,0.4)";
        c.beginPath();
        const cx = tx + rnd() * T, cy = ty + rnd() * T;
        c.moveTo(cx, cy);
        c.lineTo(cx + (rnd() - 0.5) * 26, cy + (rnd() - 0.5) * 26);
        c.stroke();
      }
      if (rnd() < 0.1) {
        c.fillStyle = "rgba(90,80,60,0.12)";
        c.beginPath();
        c.arc(tx + rnd() * T, ty + rnd() * T, 2 + rnd() * 4, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  // Walls: block border with a bevel.
  const W = CFG.WALL;
  const blocks = [
    [0, 0, CFG.W, W],
    [0, CFG.H - W, CFG.W, W],
    [0, 0, W, CFG.H],
    [CFG.W - W, 0, W, CFG.H],
  ];
  for (const [bx, by, bw, bh] of blocks) {
    c.fillStyle = "#0d0b14";
    c.fillRect(bx, by, bw, bh);
    for (let i = bx; i < bx + bw; i += 26) {
      for (let j = by; j < by + bh; j += 26) {
        c.fillStyle = rnd() < 0.5 ? "#141021" : "#120e1d";
        c.fillRect(i + 1, j + 1, 24, 24);
        c.strokeStyle = "rgba(0,0,0,0.5)";
        c.strokeRect(i + 1.5, j + 1.5, 24, 24);
      }
    }
    // Inner edge highlight so the arena reads as a pit.
    c.strokeStyle = "rgba(255,170,80,0.14)";
    c.lineWidth = 2;
    c.strokeRect(W + 1, W + 1, CFG.W - W * 2 - 2, CFG.H - W * 2 - 2);
  }

  // Scattered bones and pebbles in the pit.
  for (let i = 0; i < 26; i++) {
    const x = W + 20 + rnd() * (CFG.W - W * 2 - 40);
    const y = W + 20 + rnd() * (CFG.H - W * 2 - 40);
    c.fillStyle = rnd() < 0.4 ? "rgba(210,205,190,0.16)" : "rgba(0,0,0,0.25)";
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * Math.PI);
    c.fillRect(-4, -1.5, 8, 3);
    c.restore();
  }

  G.bgDirty = false;
}

function drawBackground() {
  if (G.bgDirty) buildFloorBg();
  ctx.drawImage(bgCanvas, 0, 0);

  // Torch glow: warm flickering light pools.
  for (const t of G.torches) {
    const flicker = 0.82 + 0.18 * Math.sin(G.time * 9 + t.phase) *
      (0.6 + 0.4 * Math.sin(G.time * 23 + t.phase * 3));
    const r = 130 * flicker;
    const g = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, r);
    g.addColorStop(0, "rgba(255, 166, 74, " + (0.20 * flicker) + ")");
    g.addColorStop(0.5, "rgba(255, 130, 50, " + (0.08 * flicker) + ")");
    g.addColorStop(1, "rgba(255, 120, 40, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(t.x - r, t.y - r, r * 2, r * 2);

    // Torch body + flame.
    ctx.fillStyle = "#3a2c1c";
    ctx.fillRect(t.x - 2.5, t.y - 2, 5, 12);
    const fh = 7 + 3 * Math.sin(G.time * 14 + t.phase);
    const grad = ctx.createRadialGradient(t.x, t.y - 5, 1, t.x, t.y - 5, fh);
    grad.addColorStop(0, "#fff3c4");
    grad.addColorStop(0.45, "#ffb44d");
    grad.addColorStop(1, "rgba(255,90,20,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(t.x, t.y - 5, fh * 0.55, fh, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ----------------------------------------------------------------- player -- */
function drawPlayer() {
  const P = G.player;
  if (!P) return;
  ctx.save();
  if (P.inv > 0 && Math.floor(G.time * 18) % 2 === 0) ctx.globalAlpha = 0.45;

  ctx.translate(P.x, P.y);
  ctx.rotate(P.angle);

  // Crossbow.
  ctx.fillStyle = "#4a3b2a";
  ctx.fillRect(2, -2, 17, 4);
  ctx.fillStyle = "#c9a227";
  ctx.fillRect(15, -1.5, 6, 3);
  ctx.strokeStyle = "rgba(230,225,210,0.8)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(8, -6);
  ctx.quadraticCurveTo(13, 0, 8, 6);
  ctx.stroke();

  // Muzzle flash.
  if (P.fireFlash > 0) {
    const a = Math.min(1, P.fireFlash / 0.06);
    ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(23, 0, 1, 23, 0, 10);
    g.addColorStop(0, "#fff7c0");
    g.addColorStop(0.5, "#ffb44d");
    g.addColorStop(1, "rgba(255,120,40,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(23, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = P.inv > 0 && Math.floor(G.time * 18) % 2 === 0 ? 0.45 : 1;
  }

  // Body: oiled steel.
  const g = ctx.createRadialGradient(-3, -3, 2, 0, 0, P.r);
  g.addColorStop(0, "#d9d5c9");
  g.addColorStop(0.6, "#9aa0ad");
  g.addColorStop(1, "#565d6b");
  ctx.fillStyle = g;
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(0, 0, P.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#23262f";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Amulet (purple gem — the only bright thing left in you).
  ctx.fillStyle = "#9d4dff";
  ctx.shadowColor = "#9d4dff";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();

  // Low-HP heartbeat ring.
  if (P.hp < P.maxHp * 0.3) {
    const a = 0.25 + 0.25 * Math.sin(G.time * 8);
    ctx.save();
    ctx.strokeStyle = "rgba(255, 60, 70, " + a + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(P.x, P.y, P.r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/* ---------------------------------------------------------------- enemies -- */
function drawEnemy(e) {
  const def = ENEMIES[e.type];
  ctx.save();
  ctx.translate(e.x, e.y);

  const t = G.time + e.phase;
  if (e.type === "goblin") {
    const sq = 1 + 0.06 * Math.sin(t * 10);
    ctx.scale(1, sq);
    ctx.fillStyle = def.color;
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Ears.
    ctx.fillStyle = "#5d9c50";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 8, -8);
      ctx.lineTo(s * 15, -14);
      ctx.lineTo(s * 12, -3);
      ctx.closePath();
      ctx.fill();
    }
    // Angry eyes.
    ctx.fillStyle = "#ff4040";
    ctx.beginPath(); ctx.arc(-4, -3, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -3, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === "bat") {
    const flap = Math.sin(t * 16) * 0.55 + 0.75;
    ctx.fillStyle = def.color;
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 8;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s * flap, 1);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.quadraticCurveTo(20, -12, 26, 2);
      ctx.quadraticCurveTo(18, 2, 6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffe14d";
    ctx.beginPath(); ctx.arc(-3, -2, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3, -2, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === "skeleton") {
    ctx.fillStyle = def.color;
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 5;
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#8d93a5";
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, e.r * i / 4, 0.4, Math.PI - 0.4);
      ctx.stroke();
    }
    // Eye sockets.
    ctx.fillStyle = "#1c1e28";
    ctx.beginPath(); ctx.arc(-4.5, -4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4.5, -4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9d2e";
    ctx.beginPath(); ctx.arc(-4.5, -4, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4.5, -4, 1.1, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === "slime") {
    const sq = 0.14 * Math.sin(t * 5);
    ctx.scale(1 + sq, 1 - sq);
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = def.color;
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.beginPath();
    ctx.ellipse(-5, -7, 6, 3.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0d2b23";
    ctx.beginPath(); ctx.arc(-5, -1, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5, -1, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === "cultist") {
    ctx.fillStyle = def.color;
    ctx.shadowColor = "#ff4020";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Hood.
    ctx.fillStyle = "#6e271c";
    ctx.beginPath();
    ctx.arc(0, -2, e.r * 0.75, Math.PI, 0);
    ctx.fill();
    // Glowing eyes.
    ctx.fillStyle = "#ffe14d";
    ctx.shadowColor = "#ffe14d";
    ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.arc(-4, 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  } else if (e.type === "wraith") {
    const ghost = 0.55 + 0.2 * Math.sin(t * 4);
    ctx.globalAlpha = ghost;
    ctx.fillStyle = def.color;
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI);
    // Wavy tail.
    const w = Math.sin(t * 8) * 3;
    ctx.quadraticCurveTo(e.r, e.r + 6, e.r * 0.5 + w, e.r + 10);
    ctx.quadraticCurveTo(0, e.r + 4, -e.r * 0.5 - w, e.r + 10);
    ctx.quadraticCurveTo(-e.r, e.r + 6, -e.r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#0b1020";
    ctx.beginPath(); ctx.arc(-4, -3, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -3, 2.4, 0, Math.PI * 2); ctx.fill();
  }

  ctx.globalAlpha = 1;

  // Dash windup telegraph (wraiths).
  if (e.dash && e.dash.windup) {
    ctx.strokeStyle = "rgba(127,212,255," + (0.4 + 0.4 * Math.sin(G.time * 25)) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hit flash.
  if (e.hitFlash > 0) {
    ctx.globalAlpha = Math.min(1, e.hitFlash / 0.12) * 0.75;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // HP bar (only when damaged).
  if (e.hp < e.maxHp) {
    const w = e.r * 2;
    const f = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(e.x - w / 2, e.y - e.r - 10, w, 4);
    ctx.fillStyle = f > 0.4 ? "#3dff8f" : "#ff4d6d";
    ctx.fillRect(e.x - w / 2, e.y - e.r - 10, w * f, 4);
  }
}

/* ------------------------------------------------------------------- boss -- */
function drawBoss() {
  const B = G.boss;
  if (!B) return;
  ctx.save();
  ctx.translate(B.x, B.y);

  // Scale up during the spawn intro.
  const s = B.spawnT > 0 ? clamp(1 - B.spawnT / 1.4, 0.1, 1) : 1;
  ctx.scale(s, s);

  const t = G.time;
  // Dash windup shake + telegraph.
  if (B.dash && B.dash.windup) {
    ctx.translate(rand(-2, 2), rand(-2, 2));
    ctx.strokeStyle = "rgba(255, 60, 60, " + (0.5 + 0.4 * Math.sin(t * 25)) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, B.r + 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.shadowColor = B.color;
  ctx.shadowBlur = 24;
  const g = ctx.createRadialGradient(-B.r / 3, -B.r / 3, B.r / 6, 0, 0, B.r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.25, B.color);
  g.addColorStop(1, "#1a1626");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, B.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Horns.
  ctx.fillStyle = "#d9d2c0";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * B.r * 0.55, -B.r * 0.6);
    ctx.lineTo(side * B.r * 1.25, -B.r * 1.25);
    ctx.lineTo(side * B.r * 0.85, -B.r * 0.25);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing eyes.
  ctx.fillStyle = B.final ? "#ff3c3c" : "#ffb44d";
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 10;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * B.r * 0.32, -B.r * 0.15, B.r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  // The Lich King wears a crown.
  if (B.final) {
    ctx.fillStyle = "#ffd23d";
    ctx.shadowColor = "#ffd23d";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    const cy = -B.r * 0.85, cw = B.r * 0.55;
    ctx.moveTo(-cw, cy + 10);
    ctx.lineTo(-cw, cy);
    ctx.lineTo(-cw * 0.5, cy + 6);
    ctx.lineTo(0, cy - 4);
    ctx.lineTo(cw * 0.5, cy + 6);
    ctx.lineTo(cw, cy);
    ctx.lineTo(cw, cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Hit flash.
  if (B.hitFlash > 0) {
    ctx.globalAlpha = Math.min(1, B.hitFlash / 0.12) * 0.7;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, B.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/* ------------------------------------------------------------------ bolts -- */
function drawBolts() {
  ctx.save();
  ctx.lineCap = "round";
  for (const b of G.bolts) {
    const a = Math.atan2(b.vy, b.vx);
    ctx.strokeStyle = "#c9a2ff";
    ctx.shadowColor = "#9d4dff";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(b.x - Math.cos(a) * 8, b.y - Math.sin(a) * 8);
    ctx.lineTo(b.x + Math.cos(a) * 6, b.y + Math.sin(a) * 6);
    ctx.stroke();
    ctx.fillStyle = "#f2e6ff";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEBullets() {
  ctx.save();
  for (const b of G.ebullets) {
    const g = ctx.createRadialGradient(b.x, b.y, 0.5, b.x, b.y, b.r + 3);
    g.addColorStop(0, "#ffe9a0");
    g.addColorStop(0.5, "#ff9d2e");
    g.addColorStop(1, "rgba(255,70,30,0)");
    ctx.fillStyle = g;
    ctx.shadowColor = "#ff6a1c";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------- gems -- */
function drawGems() {
  ctx.save();
  for (const g of G.gemsArr) {
    const bob = Math.sin(G.time * 5 + g.phase) * 2;
    ctx.save();
    ctx.translate(g.x, g.y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = "#4dd8ff";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#4dd8ff";
    ctx.fillRect(-CFG.GEM_R * 0.75, -CFG.GEM_R * 0.75, CFG.GEM_R * 1.5, CFG.GEM_R * 1.5);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(-CFG.GEM_R * 0.75, -CFG.GEM_R * 0.75, CFG.GEM_R * 0.75, CFG.GEM_R * 0.75);
    ctx.restore();
  }
  ctx.restore();
}

/* ----------------------------------------------------------------- stairs -- */
function drawStairs() {
  const S = G.stairs;
  if (!S) return;
  ctx.save();
  ctx.translate(S.x, S.y);

  // Hole.
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, S.r);
  g.addColorStop(0, "#000000");
  g.addColorStop(0.7, "#0a0614");
  g.addColorStop(1, "#1c1233");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, S.r, 0, Math.PI * 2);
  ctx.fill();

  // Swirling rim.
  ctx.strokeStyle = "#9d4dff";
  ctx.shadowColor = "#9d4dff";
  ctx.shadowBlur = 16;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a0 = G.time * 1.6 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, S.r - 3 - i * 4, a0, a0 + Math.PI * 0.9);
    ctx.stroke();
  }

  // Pulsing beckon ring.
  const p = (G.time * 0.8) % 1;
  ctx.globalAlpha = (1 - p) * 0.5;
  ctx.strokeStyle = "#c9a2ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, S.r + p * 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.restore();
}

/* -------------------------------------------------------- spawn telegraphs -- */
function drawSpawnQueue() {
  for (const s of G.spawnQueue) {
    const f = 1 - s.t / (CFG.SPAWN_WARN + CFG.SPAWN_GAP * 4);
    const a = 0.3 + 0.5 * Math.abs(Math.sin(G.time * 10));
    ctx.save();
    ctx.strokeStyle = "rgba(157, 77, 255, " + a + ")";
    ctx.shadowColor = "#9d4dff";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, ENEMIES[s.type].r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, f) * 0.25;
    ctx.fillStyle = "#9d4dff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, ENEMIES[s.type].r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* -------------------------------------------------------------- particles -- */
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

/* ------------------------------------------------------------------ frame -- */
function render() {
  ctx.save();
  if (G.shake > 0.1) {
    ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  }

  drawBackground();
  drawStairs();
  drawSpawnQueue();
  drawGems();
  for (const e of G.enemies) drawEnemy(e);
  drawBoss();
  drawEBullets();
  drawBolts();
  if (G.state !== "menu" && G.state !== "shop") drawPlayer();
  drawParticles();

  ctx.restore();

  // Vignette (no shake).
  const v = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, CFG.H * 0.42, CFG.W / 2, CFG.H / 2, CFG.H * 0.95);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
}
