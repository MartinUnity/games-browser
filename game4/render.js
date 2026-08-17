/* ============================================================================
 * BASTION — canvas rendering: circuit-board floor, glowing path, core,
 * towers, enemies, shots, lightning, shells, particles and vignette.
 * All drawing reads shared state (G) defined in game.js — no game logic here.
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
// Circuit-board floor + road, pre-rendered once (G.bgDirty flags a rebuild).
let bgCanvas = null;
let vignette = null;

function buildBg() {
  const rnd = mulberry32(20240607);
  bgCanvas = document.createElement("canvas");
  bgCanvas.width = CFG.W;
  bgCanvas.height = CFG.H;
  const c = bgCanvas.getContext("2d");
  const C = CFG.CELL;

  // Base floor.
  c.fillStyle = "#07110c";
  c.fillRect(0, 0, CFG.W, CFG.H);

  // Faint tiles.
  for (let ty = 0; ty < CFG.H; ty += C) {
    for (let tx = 0; tx < CFG.W; tx += C) {
      c.fillStyle = rnd() < 0.5 ? "#08140e" : "#07120d";
      c.fillRect(tx, ty, C, C);
      c.strokeStyle = "rgba(61,255,143,0.05)";
      c.lineWidth = 1;
      c.strokeRect(tx + 0.5, ty + 0.5, C, C);
    }
  }

  // Circuit traces: right-angled polylines with solder pads.
  for (let i = 0; i < 46; i++) {
    let x = rnd() * CFG.W, y = rnd() * CFG.H;
    c.strokeStyle = "rgba(61,255,143," + (0.03 + rnd() * 0.05).toFixed(3) + ")";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, y);
    const segs = 2 + Math.floor(rnd() * 3);
    for (let s = 0; s < segs; s++) {
      if (s % 2 === 0) x += (rnd() - 0.5) * 180;
      else y += (rnd() - 0.5) * 180;
      c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = "rgba(61,255,143,0.08)";
    c.beginPath();
    c.arc(x, y, 2.5, 0, Math.PI * 2);
    c.fill();
  }

  // The road: glow underlay, then a dark lane.
  const pts = WPTS;
  function trace(width, style) {
    c.strokeStyle = style;
    c.lineWidth = width;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.stroke();
  }
  trace(46, "rgba(61,255,143,0.10)");
  trace(38, "#04100a");
  trace(34, "#061710");

  // Lane edge lines.
  c.strokeStyle = "rgba(61,255,143,0.30)";
  c.lineWidth = 2;
  c.lineJoin = "round";
  for (const side of [-1, 1]) {
    c.beginPath();
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const nx = (-dy / len) * 16 * side, ny = (dx / len) * 16 * side;
      if (i === 0) c.moveTo(a.x + nx, a.y + ny);
      c.lineTo(b.x + nx, b.y + ny);
    }
    c.stroke();
  }

  // Core pad.
  const core = corePos();
  c.fillStyle = "rgba(61,255,143,0.07)";
  c.beginPath();
  c.arc(core.x, core.y, 34, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgba(61,255,143,0.35)";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(core.x, core.y, 30, 0, Math.PI * 2);
  c.stroke();
}

function buildVignette() {
  vignette = document.createElement("canvas");
  vignette.width = CFG.W;
  vignette.height = CFG.H;
  const c = vignette.getContext("2d");
  const g = c.createRadialGradient(
    CFG.W / 2, CFG.H / 2, CFG.H * 0.42,
    CFG.W / 2, CFG.H / 2, CFG.H * 0.85);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.55)");
  c.fillStyle = g;
  c.fillRect(0, 0, CFG.W, CFG.H);
}

/* -------------------------------------------------------------- helpers -- */
function corePos() {
  const [cc, cr] = CFG.CORE_CELL;
  return { x: (cc + 0.5) * CFG.CELL, y: (cr + 0.5) * CFG.CELL };
}

function poly(c, x, y, r, sides, rot) {
  c.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/* ------------------------------------------------------------------ draw -- */
function draw() {
  const t = G.time;
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate(
      Math.cos(t * 61) * G.shake,
      Math.sin(t * 53) * G.shake);
  }

  if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0);
  else { ctx.fillStyle = "#07110c"; ctx.fillRect(0, 0, CFG.W, CFG.H); }

  drawPathFlow(t);
  drawSpawn(t);
  drawCore(t);
  if (G.state === "playing" && G.build && G.ghost) drawGhost();

  for (const tw of G.towers) drawTower(tw, t);
  drawShots();
  drawShells(t);
  drawArcs();
  for (const e of G.enemies) drawEnemy(e);
  drawParticles();
  drawBanner();

  ctx.restore();
  if (vignette) ctx.drawImage(vignette, 0, 0);
}

/* -------------------------------------------------------- path animation -- */
function drawPathFlow(t) {
  ctx.save();
  ctx.strokeStyle = "rgba(61,255,143,0.4)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.setLineDash([10, 26]);
  ctx.lineDashOffset = -t * 60;
  ctx.beginPath();
  ctx.moveTo(WPTS[0].x, WPTS[0].y);
  for (let i = 1; i < WPTS.length; i++) ctx.lineTo(WPTS[i].x, WPTS[i].y);
  ctx.stroke();
  ctx.restore();
}

function drawSpawn(t) {
  const p = WPTS[0];
  const pulse = 0.6 + 0.4 * Math.sin(t * 4);
  ctx.save();
  ctx.globalAlpha = 0.5 + 0.3 * pulse;
  ctx.strokeStyle = "#ff4d6d";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(Math.max(p.x, 8), p.y, 14 + pulse * 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#ff4d6d";
  ctx.beginPath();
  ctx.arc(Math.max(p.x, 8), p.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCore(t) {
  const p = corePos();
  const frac = Math.max(0, G.core / CFG.CORE_MAX);
  const pulse = 0.7 + 0.3 * Math.sin(t * 3);
  const col = frac > 0.5 ? "#3dff8f" : frac > 0.25 ? "#ffd23d" : "#ff4d6d";

  ctx.save();
  // Outer spinning ring.
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.5 * pulse;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.lineDashOffset = -t * 30;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Body hexagon.
  ctx.globalAlpha = 1;
  poly(ctx, p.x, p.y, 16, 6, t * 0.5);
  ctx.fillStyle = "#0a1f16";
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Heart.
  ctx.globalAlpha = 0.5 + 0.5 * pulse;
  ctx.fillStyle = col;
  poly(ctx, p.x, p.y, 7, 6, -t * 0.5);
  ctx.fill();

  // Glow.
  ctx.globalAlpha = 0.14 * pulse;
  const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 44);
  g.addColorStop(0, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* --------------------------------------------------------- build ghost -- */
function drawGhost() {
  const gh = G.ghost;
  const C = CFG.CELL;
  const x = gh.c * C, y = gh.r * C;
  const def = TOWERS[G.build];

  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = gh.ok ? "rgba(61,255,143,0.22)" : "rgba(255,77,109,0.25)";
  ctx.fillRect(x + 2, y + 2, C - 4, C - 4);
  ctx.strokeStyle = gh.ok ? "#3dff8f" : "#ff4d6d";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 2, y + 2, C - 4, C - 4);

  if (gh.ok) {
    const cx = x + C / 2, cy = y + C / 2;
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(cx, cy, def.range, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, def.range, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------------------------------------------------------------- towers -- */
function drawTower(tw, t) {
  const def = TOWERS[tw.type];
  const C = CFG.CELL;
  const x = tw.c * C, y = tw.r * C;
  const cx = x + C / 2, cy = y + C / 2;
  const lvl = tw.lvl;

  // Range ring for the selected tower.
  if (G.sel === tw) {
    const st = towerStats(tw);
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(cx, cy, st.range, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, st.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  // Base plate.
  roundRect(ctx, x + 4, y + 4, C - 8, C - 8, 6);
  ctx.fillStyle = "#0c1a14";
  ctx.fill();
  ctx.strokeStyle = def.color;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Muzzle flash.
  if (tw.flash > 0) {
    ctx.globalAlpha = Math.min(1, tw.flash * 8);
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(cx, cy, 8 + (1 - tw.flash * 8) * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  if (tw.type === "pulse") {
    ctx.translate(cx, cy);
    ctx.rotate(tw.angle);
    ctx.fillStyle = "#123041";
    ctx.fillRect(0, -3 - lvl, 12 + lvl * 4, 6 + lvl * 2);
    ctx.fillStyle = def.color;
    ctx.fillRect(10 + lvl * 4, -2 - lvl, 4, 4 + lvl * 2);
    ctx.rotate(-tw.angle);
    ctx.beginPath();
    ctx.arc(0, 0, 7 + lvl, 0, Math.PI * 2);
    ctx.fillStyle = "#0e2431";
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (tw.type === "frost") {
    ctx.translate(cx, cy);
    const spin = t * 0.8;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i / 3) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -(5 + lvl * 1.5));
      ctx.lineTo(3 + lvl, 4 + lvl);
      ctx.lineTo(-3 - lvl, 4 + lvl);
      ctx.closePath();
      ctx.fillStyle = "#10202e";
      ctx.fill();
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = def.color;
    ctx.fill();
  } else if (tw.type === "tesla") {
    const orb = 6 + lvl * 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, orb, 0, Math.PI * 2);
    ctx.fillStyle = "#2a230a";
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Core + crackling sparks (deterministic wobble).
    const wob = Math.sin(t * 13 + tw.c * 3) * 2;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(cx + wob * 0.4, cy, 3 + lvl * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,210,61,0.7)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 2; i++) {
      const a = t * 5 + i * Math.PI + tw.r;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * (orb + 3 + wob), cy + Math.sin(a) * (orb + 3 - wob));
      ctx.stroke();
    }
  } else if (tw.type === "mortar") {
    ctx.translate(cx, cy);
    ctx.rotate(tw.angle);
    ctx.fillStyle = "#241209";
    ctx.fillRect(-2, -5 - lvl, 16 + lvl * 3, 10 + lvl * 2);
    ctx.fillStyle = def.color;
    ctx.fillRect(12 + lvl * 3, -4 - lvl, 4, 8 + lvl * 2);
    ctx.rotate(-tw.angle);
    ctx.beginPath();
    ctx.arc(0, 0, 8 + lvl, 0, Math.PI * 2);
    ctx.fillStyle = "#1c1108";
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();

  // Level pips (own transform: branches above may have translated).
  ctx.save();
  for (let i = 0; i < lvl; i++) {
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(x + C / 2 - (lvl - 1) * 4 + i * 8, y + C - 8, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ----------------------------------------------------------------- shots -- */
function drawShots() {
  for (const s of G.shots) {
    ctx.save();
    ctx.fillStyle = s.color;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.slow ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShells(t) {
  for (const s of G.shells) {
    const f = Math.min(1, s.t / s.dur);
    const x = s.x0 + (s.x1 - s.x0) * f;
    const y = s.y0 + (s.y1 - s.y0) * f;
    const h = Math.sin(Math.PI * f) * 46;
    // Shadow on the ground.
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(x, y, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shell.
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffb37a";
    ctx.beginPath();
    ctx.arc(x, y - h, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff7a3d";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

/* -------------------------------------------------------------- lightning -- */
function drawArcs() {
  for (const a of G.arcs) {
    const alpha = Math.max(0, a.t / a.max);
    ctx.save();
    ctx.globalAlpha = alpha * 0.8;
    ctx.strokeStyle = "#fff8d0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.pts[0].x, a.pts[0].y);
    for (const p of a.pts) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.4;
    ctx.strokeStyle = "#ffd23d";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }
}

/* --------------------------------------------------------------- enemies -- */
function drawEnemy(e) {
  const d = ENEMIES[e.type];
  const r = e.r;

  ctx.save();
  // Chilled tint underlay.
  if (e.slowT > 0) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#8fc7ff";
    ctx.beginPath();
    ctx.arc(e.x, e.y, r + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Body.
  poly(ctx, e.x, e.y, r, d.sides || 5, e.ang + Math.PI / 2);
  ctx.fillStyle = d.color;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Inner detail.
  poly(ctx, e.x, e.y, r * 0.55, d.sides || 5, -e.ang);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fill();

  // Hit flash.
  if (e.hitT > 0) {
    ctx.globalAlpha = Math.min(1, e.hitT * 10);
    poly(ctx, e.x, e.y, r, d.sides || 5, e.ang + Math.PI / 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Shield ring.
  if (e.maxshield > 0 && e.shield > 0) {
    const frac = e.shield / e.maxshield;
    ctx.strokeStyle = "rgba(176,107,232,0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r + 5, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }

  // HP bar.
  const bw = d.boss ? r * 2.6 : Math.max(18, r * 2.2);
  const bh = d.boss ? 6 : 4;
  const bx = e.x - bw / 2;
  const by = e.y - r - (d.boss ? 18 : 11);
  const frac = Math.max(0, e.hp / e.maxhp);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.fillStyle = frac > 0.5 ? "#3dff8f" : frac > 0.25 ? "#ffd23d" : "#ff4d6d";
  ctx.fillRect(bx, by, bw * frac, bh);
  if (e.maxshield > 0 && e.shield > 0) {
    ctx.fillStyle = "#b06be8";
    ctx.fillRect(bx, by - 4, bw * (e.shield / e.maxshield), 2.5);
  }

  // Boss name plate.
  if (d.boss) {
    ctx.fillStyle = "#ff8ba0";
    ctx.font = "700 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(d.name, e.x, by - 8);
  }
  ctx.restore();
}

/* --------------------------------------------------------------- effects -- */
function drawParticles() {
  for (const p of G.particles) {
    const a = Math.max(0, p.life / p.max);
    if (p.text) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.fillStyle = p.color;
      ctx.font = "700 " + p.size + "px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawBanner() {
  if (!G.banner) return;
  const b = G.banner;
  const a = Math.min(1, b.t * 2.5);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = "center";
  ctx.fillStyle = "#eafff2";
  ctx.shadowColor = "#3dff8f";
  ctx.shadowBlur = 22;
  ctx.font = "900 44px 'Segoe UI', sans-serif";
  ctx.fillText(b.text, CFG.W / 2, CFG.H / 2 - 40);
  if (b.sub) {
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#9fe8bd";
    ctx.font = "600 18px 'Segoe UI', sans-serif";
    ctx.fillText(b.sub, CFG.W / 2, CFG.H / 2 - 8);
  }
  ctx.restore();
}
