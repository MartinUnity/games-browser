/* ============================================================================
 * NEON PINBALL — main game logic: state, physics, flippers, collisions,
 * scoring, input, UI wiring.
 * ==========================================================================*/
"use strict";

/* ----------------------------------------------------------------- helpers */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]
  ));
}

/* --------------------------------------------------------------- state ---- */
const G = {
  state: "menu",       // menu | intro | playing | paused | over | win
  pausedFrom: "playing",
  tableIdx: 0,
  score: 0,
  best: 0,
  balls: CFG.BALLS_PER_GAME,
  time: 0,
  multiplier: 1,
  shake: 0,
  plungerCharging: 0,
  ball: null,
  lFlipper: { pivot: { ...CFG.L_FLIP_PIVOT }, angle: 0.35, targetAngle: 0.35, vel: 0 },
  rFlipper: { pivot: { ...CFG.R_FLIP_PIVOT }, angle: -0.35, targetAngle: -0.35, vel: 0 },
  particles: [],
  stars: [],
  combo: 0,
  comboTimer: 0,
  pendingSave: false,
  plungerWasCharging: false,
  clearTimer: 0,
  introTimer: 0,
};

/* --------------------------------------------------------------- table ---- */
function loadTable(idx) {
  G.tableIdx = idx;
  const tbl = TABLES[idx];
  G.table = tbl;
  // Reset bonus orbs and targets.
  for (const b of tbl.bonus) b.collected = false;
  for (const t of tbl.targets) { t.hit = 0; t.hitCount = 0; }
  G.multiplier = 1;
  G.combo = 0;
  G.comboTimer = 0;
}

function startTable(idx) {
  loadTable(idx);
  G.plungerCharging = 0;
  G.plungerWasCharging = false;
  newBall();
  G.state = "intro";
  G.introTimer = 2.0;
  $("level-title").textContent = "TABLE " + (idx + 1);
  $("level-name").textContent = G.table.name;
  showScreen("level");
  Audio.startMusic();
}

/* -------------------------------------------------------------- ball ----- */
function newBall() {
  G.ball = {
    x: CFG.LAUNCH_X,
    y: CFG.LAUNCH_Y,
    vx: 0,
    vy: 0,
    r: CFG.BALL_R,
    active: true,
    inLane: true,
    trail: [],
  };
}

function launchBall() {
  if (!G.ball || !G.ball.inLane) return;
  const power = G.plungerCharging > 0 ? G.plungerCharging : CFG.PLUNGER_POWER;
  G.ball.vy = -power;
  G.ball.vx = rand(-10, 10);
  G.ball.inLane = false;
  G.plungerCharging = 0;
  Audio.sfx().plunger();
  if (G.state === "intro") {
    G.state = "playing";
    showScreen(null);
  }
}

/* ----------------------------------------------------------- flippers ----- */
function updateFlippers(dt) {
  const speed = CFG.FLIPPER_SPEED;
  // Left flipper: angle goes from 0.35 (rest) to -0.45 (up)
  if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) {
    G.lFlipper.targetAngle = -0.45;
  } else {
    G.lFlipper.targetAngle = 0.35;
  }
  // Right flipper: angle goes from -0.35 (rest) to 0.45 (up)
  if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) {
    G.rFlipper.targetAngle = 0.45;
  } else {
    G.rFlipper.targetAngle = -0.35;
  }

  for (const f of [G.lFlipper, G.rFlipper]) {
    const diff = f.targetAngle - f.angle;
    f.vel = diff * speed;
    f.angle += diff * Math.min(1, dt * 18);
    // Clamp.
    if (f === G.lFlipper) f.angle = clamp(f.angle, -0.45, 0.45);
    else f.angle = clamp(f.angle, -0.45, 0.45);
  }
}

/* ---------------------------------------------------------- collisions ---- */
function ballVsFlipper(ball, f) {
  // Flipper is a line segment from pivot to tip.
  const tipX = f.pivot.x + Math.cos(f.angle) * CFG.FLIPPER_LEN;
  const tipY = f.pivot.y + Math.sin(f.angle) * CFG.FLIPPER_LEN;

  // Closest point on segment to ball.
  const dx = tipX - f.pivot.x;
  const dy = tipY - f.pivot.y;
  const len2 = dx * dx + dy * dy;
  let t = ((ball.x - f.pivot.x) * dx + (ball.y - f.pivot.y) * dy) / len2;
  t = clamp(t, 0, 1);
  const cx = f.pivot.x + t * dx;
  const cy = f.pivot.y + t * dy;

  const px = ball.x - cx;
  const py = ball.y - cy;
  const dist = Math.sqrt(px * px + py * py);
  const minDist = ball.r + CFG.FLIPPER_WIDTH / 2;

  if (dist < minDist && dist > 0.01) {
    // Normal.
    const nx = px / dist;
    const ny = py / dist;
    // Push ball out.
    ball.x = cx + nx * minDist;
    ball.y = cy + ny * minDist;
    // Reflect velocity.
    const dot = ball.vx * nx + ball.vy * ny;
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    // Add flipper angular velocity contribution.
    const flipBoost = Math.abs(f.vel) * CFG.FLIPPER_HIT_BOOST * 0.05;
    ball.vx += nx * flipBoost;
    ball.vy += ny * flipBoost;
    Audio.sfx().flipper();
  }
}

function ballVsBumper(ball, b) {
  const dx = ball.x - b.x;
  const dy = ball.y - b.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const minDist = ball.r + b.r;

  if (dist < minDist && dist > 0.01) {
    const nx = dx / dist;
    const ny = dy / dist;
    ball.x = b.x + nx * minDist;
    ball.y = b.y + ny * minDist;
    // Bounce with energy boost.
    const dot = ball.vx * nx + ball.vy * ny;
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    // Add energy.
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed > 0) {
      const boost = CFG.BUMPER_BOUNCE;
      ball.vx *= boost;
      ball.vy *= boost;
    }
    addScore(CFG.BUMPER_PTS * G.multiplier, ball.x, ball.y - 20);
    burst(ball.x, ball.y, "#ff5d9a", 10, 200);
    G.shake = Math.min(G.shake + 4, 10);
    Audio.sfx().bumper();
    bumpCombo();
  }
}

function ballVsTarget(ball, t) {
  if (ball.x + ball.r < t.x || ball.x - ball.r > t.x + t.w ||
      ball.y + ball.r < t.y || ball.y - ball.r > t.y + t.h) return;
  t.hit = 0.15;
  t.hitCount = (t.hitCount || 0) + 1;
  // Reflect.
  const cx = t.x + t.w / 2;
  const cy = t.y + t.h / 2;
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.vx = nx * 150;
  ball.vy = ny * 150;
  addScore(CFG.TARGET_PTS * G.multiplier, ball.x, ball.y - 20);
  burst(ball.x, ball.y, "#4de0ff", 8, 150);
  Audio.sfx().target(G.combo);
  bumpCombo();
}

function ballVsSling(ball, s) {
  // Check distance to each edge of the triangle.
  const edges = [
    [s.x1, s.y1, s.x2, s.y2],
    [s.x2, s.y2, s.x3, s.y3],
    [s.x3, s.y3, s.x1, s.y1],
  ];
  for (const [ax, ay, bx, by] of edges) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = ((ball.x - ax) * dx + (ball.y - ay) * dy) / len2;
    t = clamp(t, 0, 1);
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const px = ball.x - cx;
    const py = ball.y - cy;
    const dist = Math.sqrt(px * px + py * py);
    if (dist < ball.r + 4 && dist > 0.01) {
      const nx = px / dist;
      const ny = py / dist;
      ball.x = cx + nx * (ball.r + 4);
      ball.y = cy + ny * (ball.r + 4);
      const dot = ball.vx * nx + ball.vy * ny;
      ball.vx -= 2 * dot * nx;
      ball.vy -= 2 * dot * ny;
      ball.vx *= CFG.SLING_BOUNCE;
      ball.vy *= CFG.SLING_BOUNCE;
      addScore(CFG.SLING_PTS * G.multiplier, ball.x, ball.y - 15);
      Audio.sfx().sling();
      bumpCombo();
      return;
    }
  }
}

function ballVsWall(ball, w) {
  const dx = w.x2 - w.x1;
  const dy = w.y2 - w.y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return;
  let t = ((ball.x - w.x1) * dx + (ball.y - w.y1) * dy) / len2;
  t = clamp(t, 0, 1);
  const cx = w.x1 + t * dx;
  const cy = w.y1 + t * dy;
  const px = ball.x - cx;
  const py = ball.y - cy;
  const dist = Math.sqrt(px * px + py * py);
  if (dist < ball.r + CFG.WALL_THICK / 2 && dist > 0.01) {
    const nx = px / dist;
    const ny = py / dist;
    ball.x = cx + nx * (ball.r + CFG.WALL_THICK / 2);
    ball.y = cy + ny * (ball.r + CFG.WALL_THICK / 2);
    const dot = ball.vx * nx + ball.vy * ny;
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    Audio.sfx().wall();
  }
}

function ballVsBonus(ball, b) {
  if (b.collected) return;
  const dx = ball.x - b.x;
  const dy = ball.y - b.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < ball.r + b.r) {
    b.collected = true;
    addScore(CFG.BONUS_TARGET_PTS * G.multiplier, b.x, b.y - 20);
    burst(b.x, b.y, "#3dff8f", 14, 200);
    Audio.sfx().bonus();
    bumpCombo();
    // Check if all bonus collected → increase multiplier.
    const tbl = G.table;
    if (tbl.bonus.every(bb => bb.collected)) {
      G.multiplier = Math.min(CFG.MULTIPLIER_MAX, G.multiplier + 1);
      spawnText(CFG.W / 2, CFG.H / 2, "MULTIPLIER ×" + G.multiplier, "#ffd23d");
    }
  }
}

/* ----------------------------------------------------------- physics ------ */
function updateBall(dt) {
  const b = G.ball;
  if (!b || !b.active) return;

  // Gravity.
  b.vy += CFG.GRAVITY * dt;

  // Substeps for stability.
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  const maxSpeed = CFG.BALL_MAX_SPEED;
  if (speed > maxSpeed) {
    b.vx = (b.vx / speed) * maxSpeed;
    b.vy = (b.vy / speed) * maxSpeed;
  }

  const dist = Math.sqrt(b.vx * b.vx + b.vy * b.vy) * dt;
  const steps = Math.max(1, Math.ceil(dist / (b.r * 0.5)));
  const sdt = dt / steps;

  for (let s = 0; s < steps; s++) {
    b.x += b.vx * sdt;
    b.y += b.vy * sdt;

    // Lane walls (right side launch lane).
    if (b.inLane) {
      if (b.x > CFG.LAUNCH_X - 15) { b.x = CFG.LAUNCH_X - 15; b.vx = -Math.abs(b.vx) * 0.3; }
      if (b.x < CFG.LANE_LEFT + 20) { b.x = CFG.LANE_LEFT + 20; b.vx = Math.abs(b.vx) * 0.3; }
      // The plunger holds the ball at the bottom of the lane until it is
      // launched — without this the ball falls straight through and drains.
      if (b.y > CFG.LAUNCH_Y) { b.y = CFG.LAUNCH_Y; b.vy = 0; }
    }

    // Flippers.
    ballVsFlipper(b, G.lFlipper);
    ballVsFlipper(b, G.rFlipper);

    // Bumpers.
    for (const bm of G.table.bumpers) ballVsBumper(b, bm);

    // Targets.
    for (const t of G.table.targets) ballVsTarget(b, t);

    // Slings.
    for (const sl of G.table.slings) ballVsSling(b, sl);

    // Walls.
    for (const w of G.table.walls) ballVsWall(b, w);

    // Bonus orbs.
    for (const bn of G.table.bonus) ballVsBonus(b, bn);

    // Boundary.
    if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); }
    if (b.x + b.r > CFG.W) { b.x = CFG.W - b.r; b.vx = -Math.abs(b.vx); }
    if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); }
  }

  // Trail.
  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > 10) b.trail.shift();

  // Drain.
  if (b.y - b.r > CFG.DRAIN_Y) {
    loseBall();
  }
}

/* ------------------------------------------------------------- scoring ---- */
function bumpCombo() {
  G.combo = Math.min(G.combo + 1, 12);
  G.comboTimer = 1.5;
}

function addScore(pts, x, y) {
  G.score += pts;
  if (pts > 0) spawnText(x, y, "+" + pts, G.multiplier > 1 ? "#ffd23d" : "#eaf6ff");
  updateHud();
}

/* ------------------------------------------------------------- particles -- */
function burst(x, y, color, n, speed) {
  n = n || 12; speed = speed || 180;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(speed * 0.3, speed);
    G.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(0.3, 0.6), max: 0.6, color, size: rand(1.5, 3),
    });
  }
  if (G.particles.length > 400) G.particles.splice(0, G.particles.length - 400);
}

function spawnText(x, y, txt, color) {
  G.particles.push({ x, y, vx: 0, vy: -40, life: 1.0, max: 1.0, color, text: txt, size: 16 });
}

/* --------------------------------------------------------------- HUD ------ */
function updateHud() {
  $("hud-score").textContent = G.score.toLocaleString();
  $("hud-best").textContent = Math.max(G.best, G.score).toLocaleString();
  $("hud-table").textContent = G.tableIdx + 1;
  let dots = "";
  for (let i = 0; i < G.balls; i++) dots += "●";
  $("hud-balls").textContent = dots || "—";
}

function renderHighScores() {
  const list = HighScores.load();
  const el = $("hs-list");
  el.innerHTML = "";
  if (!list.length) {
    el.innerHTML = '<li class="empty">No scores yet — be the first!</li>';
    return;
  }
  list.forEach((e, i) => {
    const li = document.createElement("li");
    li.innerHTML =
      '<span class="pos">' + (i + 1) + '.</span>' +
      '<span class="ini">' + escapeHtml(e.name || "???") + "</span>" +
      '<span class="pts">' + e.score.toLocaleString() + "</span>";
    el.appendChild(li);
  });
}

/* -------------------------------------------------------------- screens --- */
const SCREENS = ["menu", "level", "pause", "over", "win"];

function showScreen(name) {
  $("overlay").classList.toggle("hidden", !name);
  for (const s of SCREENS) {
    $("screen-" + s).classList.toggle("hidden", s !== name);
  }
  $("hud").classList.toggle("hidden", name === "menu");
  $("topbar").classList.toggle("hidden", name === "menu");
}

/* --------------------------------------------------------------- flow ----- */
function startGame() {
  G.score = 0;
  G.balls = CFG.BALLS_PER_GAME;
  G.multiplier = 1;
  updateHud();
  startTable(0);
}

function toMenu() {
  G.state = "menu";
  Audio.stopMusic();
  G.ball = null;
  G.particles = [];
  G.plungerCharging = 0;
  G.pendingSave = false;
  renderHighScores();
  showScreen("menu");
}

function loseBall() {
  if (G.state !== "playing" && G.state !== "intro") return;
  G.balls--;
  G.combo = 0;
  G.comboTimer = 0;
  G.multiplier = 1;
  G.ball = null;
  updateHud();
  Audio.sfx().lose();
  G.shake = 12;

  if (G.balls <= 0) {
    endGame(false);
    return;
  }
  // Reset bonus orbs for next ball.
  for (const b of G.table.bonus) b.collected = false;
  newBall();
  G.state = "playing";
  showScreen(null);
}

function endGame(win) {
  Audio.stopMusic();
  if (win) {
    G.state = "win";
    Audio.sfx().win();
    $("win-score").textContent = G.score.toLocaleString();
  } else {
    G.state = "over";
    Audio.sfx().over();
    $("over-score").textContent = G.score.toLocaleString();
  }
  const qualifies = HighScores.qualifies(G.score);
  const newEl = $(win ? "win-new" : "over-new");
  const entryEl = $(win ? "win-entry" : "over-entry");
  if (newEl) newEl.classList.toggle("hidden", !qualifies);
  if (entryEl) entryEl.classList.toggle("hidden", !qualifies);
  G.pendingSave = qualifies;
  const inputEl = $(win ? "win-input" : "hs-input");
  if (qualifies && inputEl) {
    inputEl.value = "";
    setTimeout(() => { try { inputEl.focus(); } catch (e) {} }, 80);
  }
  showScreen(win ? "win" : "over");
}

function checkTableComplete() {
  // All bonus orbs collected → advance to next table.
  const tbl = G.table;
  const allBonus = tbl.bonus.every(b => b.collected);
  if (!allBonus) return;

  if (allBonus) {
    if (G.tableIdx >= CFG.TABLES - 1) {
      endGame(true);
    } else {
      const bonus = 500 + (G.tableIdx + 1) * 200;
      G.score += bonus;
      updateHud();
      Audio.sfx().bonus();
      spawnText(CFG.W / 2, CFG.H / 2, "TABLE CLEAR  +" + bonus, "#3dff8f");
      G.state = "clearing";
      G.clearTimer = 2.0;
    }
  }
}

function savePendingScore(inputEl) {
  if (!G.pendingSave) return;
  let name = ((inputEl && inputEl.value) || "AAA")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3);
  if (!name) name = "AAA";
  HighScores.add(name, G.score);
  G.pendingSave = false;
  renderHighScores();
}

function togglePause() {
  if (G.state === "playing" || G.state === "intro") {
    G.pausedFrom = G.state;
    G.state = "paused";
    showScreen("pause");
    Audio.sfx().click();
  } else if (G.state === "paused") {
    G.state = G.pausedFrom;
    showScreen(G.pausedFrom === "intro" ? "level" : null);
    Audio.sfx().click();
  }
}

function toggleMute() {
  Audio.init();
  Audio.setMuted(!Audio.muted);
  const btn = $("btn-mute");
  btn.classList.toggle("muted", Audio.muted);
  btn.innerHTML = Audio.muted ? "&#128263;" : "&#128266;";
}

/* -------------------------------------------------------------- update ---- */
function update(dt) {
  G.time += dt;

  if (G.state === "intro") {
    G.introTimer -= dt;
    if (G.introTimer <= 0) {
      G.state = "playing";
      showScreen(null);
    }
  }

  if (G.state === "playing" || G.state === "intro") {
    updateFlippers(dt);
    if (G.ball) updateBall(dt);

    // Plunger charge.
    if (G.ball && G.ball.inLane) {
      if (keys.has(" ") || keys.has("Space")) {
        G.plungerCharging = Math.min(CFG.PLUNGER_POWER, G.plungerCharging + 400 * dt);
      } else {
        G.plungerCharging = Math.max(0, G.plungerCharging - 800 * dt);
        if (G.plungerCharging <= 0 && G.plungerWasCharging) {
          launchBall();
        }
      }
      G.plungerWasCharging = G.plungerCharging > 20;
    }

    // Combo timer.
    if (G.comboTimer > 0) {
      G.comboTimer -= dt;
      if (G.comboTimer <= 0) G.combo = 0;
    }

    if (G.state === "playing") checkTableComplete();
  }

  if (G.state === "clearing") {
    G.clearTimer -= dt;
    if (G.clearTimer <= 0) {
      startTable(G.tableIdx + 1);
    }
  }

  if (G.state !== "paused") {
    // Shake decay.
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
    // Particles.
    for (const p of G.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.text) p.vy += 200 * dt;
      p.life -= dt;
    }
    G.particles = G.particles.filter(p => p.life > 0);
    // Target flash decay.
    if (G.table) {
      for (const t of G.table.targets) {
        if (t.hit > 0) t.hit -= dt;
      }
    }
  }
}

/* -------------------------------------------------------------- input ----- */
const keys = new Set();

window.addEventListener("keydown", (e) => {
  keys.add(e.key);
  if ([" ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
    e.preventDefault();
  }
  const active = document.activeElement;
  if ((e.key === " " || e.key === "Enter") && active && active.tagName === "BUTTON") {
    active.blur();
  }
  Audio.init();
  if (e.repeat) return;

  switch (e.key) {
    case " ":
      if (G.state === "menu") startGame();
      else if (G.state === "intro" || (G.ball && G.ball.inLane)) {
        // Hold to charge, release to launch (handled in update).
        if (G.plungerCharging > 0) {
          // Release handled by keyup.
        }
      }
      break;
    case "Enter":
      if (G.state === "menu") startGame();
      break;
    case "p": case "P": case "Escape":
      togglePause();
      break;
    case "m": case "M":
      toggleMute();
      break;
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.key);
  // Release plunger.
  if (e.key === " " && G.ball && G.ball.inLane && G.plungerCharging > 20) {
    launchBall();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && (G.state === "playing" || G.state === "intro")) togglePause();
});

/* ------------------------------------------------------------- UI wiring -- */
$("btn-play").addEventListener("click", () => {
  Audio.init();
  Audio.sfx().click();
  startGame();
});
$("btn-retry").addEventListener("click", () => {
  Audio.sfx().click();
  savePendingScore($("hs-input"));
  startGame();
});
$("btn-win-retry").addEventListener("click", () => {
  Audio.sfx().click();
  savePendingScore($("win-input"));
  startGame();
});
$("btn-menu").addEventListener("click", () => {
  Audio.sfx().click();
  savePendingScore($("hs-input"));
  toMenu();
});
$("btn-win-menu").addEventListener("click", () => {
  Audio.sfx().click();
  savePendingScore($("win-input"));
  toMenu();
});
$("btn-pause").addEventListener("click", () => {
  if (G.state !== "menu") togglePause();
});
$("btn-resume").addEventListener("click", () => togglePause());
$("btn-quit").addEventListener("click", () => {
  Audio.sfx().click();
  toMenu();
});
$("btn-mute").addEventListener("click", toggleMute);

function wireEntryForm(formId, inputId) {
  const form = $(formId);
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    savePendingScore($(inputId));
    Audio.sfx().click();
    const entryEl = $(inputId === "hs-input" ? "over-entry" : "win-entry");
    if (entryEl) entryEl.classList.add("hidden");
  });
}
wireEntryForm("hs-form", "hs-input");
wireEntryForm("win-form", "win-input");

/* ----------------------------------------------------------------- boot --- */
const firstHS = HighScores.load();
G.best = firstHS.length ? firstHS[0].score : 0;

resizeCanvas();
initStars();
renderHighScores();
updateHud();
showScreen("menu");

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  update(dt);
  render();
}
requestAnimationFrame(frame);
