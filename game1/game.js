/* ============================================================================
 * NEON BREAKER — main game logic: state, physics, power-ups, flow, input.
 * ==========================================================================*/
"use strict";

/* ----------------------------------------------------------------- helpers */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function weightedPick(table) {
  const total = table.reduce((s, e) => s + e[1], 0);
  let r = Math.random() * total;
  for (const [k, w] of table) { r -= w; if (r <= 0) return k; }
  return table[0][0];
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]
  ));
}

/* ------------------------------------------------------------------ state -- */
const G = {
  state: "menu",        // menu | intro | playing | clearing | paused | over | win
  pausedFrom: "playing",
  level: 0,
  score: 0,
  best: 0,
  lives: CFG.START_LIVES,
  combo: 0,
  comboTimer: 0,
  time: 0,
  paddle: { x: CFG.W / 2, w: CFG.PADDLE_W, targetW: CFG.PADDLE_W, wide: 0, laser: false },
  balls: [],
  bricks: [],
  powerups: [],
  lasers: [],
  particles: [],
  stars: [],
  shake: 0,
  laserCd: 0,
  fire: 0,
  slow: 0,
  shield: 0,
  clearTimer: 0,
  pendingSave: false,
};

function ballSpeed() {
  const base = CFG.BALL_SPEED + G.level * CFG.SPEEDUP_PER_LEVEL;
  return Math.min(CFG.BALL_SPEED_MAX, base) * (G.slow > 0 ? 0.62 : 1);
}

function makeBall(x, y, angle, speed) {
  const sp = speed != null ? speed : ballSpeed();
  return {
    x, y, r: CFG.BALL_R,
    vx: Math.cos(angle) * sp,
    vy: Math.sin(angle) * sp,
    stuck: false,
    trail: [],
  };
}

/* ------------------------------------------------------------------ level -- */
function buildLevel(idx) {
  const def = LEVELS[idx];
  const bricks = [];
  const cols = CFG.BRICK_COLS;
  const usable = CFG.W - CFG.BRICK_SIDE * 2;
  const bw = (usable - (cols - 1) * CFG.BRICK_GAP) / cols;
  def.grid.forEach((row, r) => {
    for (let c = 0; c < cols; c++) {
      const code = +row[c] || 0;
      if (!code) continue;
      const info = BRICK_INFO[code];
      bricks.push({
        x: CFG.BRICK_SIDE + c * (bw + CFG.BRICK_GAP),
        y: CFG.BRICK_TOP + r * (CFG.BRICK_H + CFG.BRICK_GAP),
        w: bw, h: CFG.BRICK_H,
        hp: info.hp, maxHp: info.hp,
        pts: info.pts, color: info.color,
        bonus: code === 5,
        unbreakable: code === 4,
        alive: true,
        hitFlash: 0,
      });
    }
  });
  G.bricks = bricks;
}

function startLevel(idx) {
  G.level = idx;
  buildLevel(idx);
  G.balls = [makeBall(G.paddle.x, CFG.PADDLE_Y - CFG.BALL_R - 2, -Math.PI / 2)];
  G.balls[0].stuck = true;
  G.powerups = [];
  G.lasers = [];
  G.particles = [];
  G.combo = 0;
  G.comboTimer = 0;
  G.fire = 0; G.slow = 0; G.shield = 0;
  G.laserCd = 0;
  G.paddle.w = CFG.PADDLE_W;
  G.paddle.targetW = CFG.PADDLE_W;
  G.paddle.wide = 0;
  G.paddle.laser = false;
  updateHud();
  $("level-title").textContent = "LEVEL " + (idx + 1);
  $("level-name").textContent = LEVELS[idx].name;
  G.state = "intro";
  showScreen("level");
  Audio.startMusic();
}

function launchBall() {
  let launched = false;
  for (const b of G.balls) {
    if (b.stuck) {
      b.stuck = false;
      const a = -Math.PI / 2 + rand(-0.28, 0.28);
      const sp = ballSpeed();
      b.vx = Math.cos(a) * sp;
      b.vy = Math.sin(a) * sp;
      b.trail = [];
      launched = true;
    }
  }
  if (launched) Audio.sfx().paddle();
  if (G.state === "intro") {
    G.state = "playing";
    showScreen(null);
  }
}

function resetBallOnPaddle() {
  G.balls = [makeBall(G.paddle.x, CFG.PADDLE_Y - CFG.BALL_R - 2, -Math.PI / 2)];
  G.balls[0].stuck = true;
}

/* --------------------------------------------------------------- scoring -- */
function comboMultiplier() {
  return 1 + Math.floor(Math.min(G.combo, 12) / 3);
}

function addScore(pts, x, y) {
  const total = pts * comboMultiplier();
  G.score += total;
  if (total > 0) spawnText(x, y, "+" + total, G.combo > 2 ? "#ffd23d" : "#eaf6ff");
  updateHud();
}

/* ------------------------------------------------------------- particles -- */
function burst(x, y, color, n, speed) {
  n = n || 14; speed = speed || 220;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(speed * 0.3, speed);
    G.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(0.3, 0.7), max: 0.7, color, size: rand(1.5, 3.5),
    });
  }
  if (G.particles.length > 500) G.particles.splice(0, G.particles.length - 500);
}

function spawnText(x, y, txt, color) {
  G.particles.push({ x, y, vx: 0, vy: -40, life: 0.9, max: 0.9, color, text: txt, size: 15 });
}

/* ---------------------------------------------------------------- damage -- */
// Returns true if the brick was destroyed.
function hitBrick(brick, isFire) {
  brick.hitFlash = 0.12;
  if (brick.unbreakable) {
    if (!isFire) Audio.sfx().steel();
    return false;
  }
  brick.hp -= 1;
  const cx = brick.x + brick.w / 2;
  const cy = brick.y + brick.h / 2;
  if (brick.hp <= 0) {
    brick.alive = false;
    G.combo = Math.min(G.combo + 1, 12);
    G.comboTimer = CFG.COMBO_WINDOW;
    addScore(brick.pts, cx, cy);
    burst(cx, cy, brick.color, brick.bonus ? 26 : 16, brick.bonus ? 300 : 220);
    Audio.sfx().brick(G.combo);
    G.shake = Math.min(G.shake + (brick.bonus ? 5 : 3), 12);
    if (brick.bonus) spawnPowerup(cx, cy);
    else if (Math.random() < 0.14) spawnPowerup(cx, cy);
    return true;
  }
  Audio.sfx().brick(0);
  burst(cx, cy, brick.color, 6, 120);
  return false;
}

/* -------------------------------------------------------------- powerups -- */
function spawnPowerup(x, y) {
  const type = weightedPick(POWERUP_TABLE);
  G.powerups.push({
    x, y,
    w: CFG.POWERUP_W, h: CFG.POWERUP_H,
    type, vy: CFG.POWERUP_FALL, t: 0,
  });
}

function applyPowerup(type) {
  const P = G.paddle;
  switch (type) {
    case "WIDE":
      P.targetW = CFG.PADDLE_W_WIDE;
      P.wide = CFG.WIDE_TIME;
      break;
    case "MULTI": {
      const moving = G.balls.filter(b => !b.stuck);
      const src = moving.length ? moving : G.balls;
      const count = Math.min(CFG.MAX_BALLS - G.balls.length, 3);
      for (let i = 0; i < count; i++) {
        const b = src[i % src.length];
        const off = (i % 2 === 0 ? 1 : -1) * 0.5 * (i + 1) * 0.35;
        G.balls.push(makeBall(b.x, b.y, Math.atan2(b.vy, b.vx) + off));
      }
      break;
    }
    case "SLOW":
      G.slow = CFG.SLOW_TIME;
      break;
    case "LASER":
      P.laser = true;
      G.laserCd = 0;
      break;
    case "FIRE":
      G.fire = CFG.FIRE_TIME;
      break;
    case "SHIELD":
      G.shield = CFG.SHIELD_TIME;
      break;
    case "LIFE":
      if (G.lives < CFG.MAX_LIVES) G.lives++;
      updateHud();
      Audio.sfx().life();
      break;
  }
  if (type !== "LIFE") Audio.sfx().power();
  spawnText(P.x, CFG.PADDLE_Y - 22, POWERUPS[type].name.toUpperCase(), POWERUPS[type].color);
}

/* -------------------------------------------------------------------- HUD -- */
function updateHud() {
  $("hud-score").textContent = G.score.toLocaleString();
  $("hud-best").textContent = Math.max(G.best, G.score).toLocaleString();
  $("hud-level").textContent = G.level + 1;
  let hearts = "";
  for (let i = 0; i < G.lives; i++) hearts += "●";
  $("hud-lives").textContent = hearts || "—";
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

/* ---------------------------------------------------------------- screens -- */
const SCREENS = ["menu", "level", "pause", "over", "win"];

function showScreen(name) {
  $("overlay").classList.toggle("hidden", !name);
  for (const s of SCREENS) {
    $("screen-" + s).classList.toggle("hidden", s !== name);
  }
  $("hud").classList.toggle("hidden", name === "menu");
  $("topbar").classList.toggle("hidden", name === "menu");
}

/* -------------------------------------------------------------------- flow -- */
function startGame() {
  G.score = 0;
  G.lives = CFG.START_LIVES;
  G.paddle.x = CFG.W / 2;
  G.paddle.laser = false;
  updateHud();
  startLevel(0);
}

function toMenu() {
  G.state = "menu";
  Audio.stopMusic();
  G.balls = [];
  G.powerups = [];
  G.lasers = [];
  G.particles = [];
  G.pendingSave = false;
  renderHighScores();
  showScreen("menu");
}

function checkLevelClear() {
  let remaining = false;
  for (const b of G.bricks) {
    if (b.alive && !b.unbreakable) { remaining = true; break; }
  }
  if (remaining) return;

  const bonus = 250 + (G.level + 1) * 100;
  G.score += bonus;
  updateHud();
  Audio.sfx().level();
  spawnText(CFG.W / 2, CFG.H / 2, "LEVEL CLEAR  +" + bonus, "#3dff8f");
  G.state = "clearing";
  G.clearTimer = CFG.CLEAR_DELAY;
  showScreen(null);
}

function loseLife() {
  if (G.state !== "playing") return;
  G.lives--;
  G.combo = 0;
  G.comboTimer = 0;
  updateHud();
  Audio.sfx().lose();
  G.shake = 14;
  if (G.lives <= 0) {
    gameOver();
    return;
  }
  // Clear temporary effects, keep the fight going.
  G.fire = 0; G.slow = 0; G.shield = 0;
  G.paddle.laser = false;
  G.paddle.wide = 0;
  G.paddle.targetW = CFG.PADDLE_W;
  G.powerups = [];
  G.lasers = [];
  resetBallOnPaddle();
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

function gameOver() { endGame(false); }
function winGame() { endGame(true); }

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

/* ---------------------------------------------------------------- update -- */
function updatePaddle(dt) {
  const P = G.paddle;
  let dir = 0;
  if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) dir -= 1;
  if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) dir += 1;
  if (dir) {
    P.x = clamp(P.x + dir * CFG.PADDLE_SPEED * dt, P.w / 2 + 4, CFG.W - P.w / 2 - 4);
  }
  // Smooth width changes.
  P.w += (P.targetW - P.w) * Math.min(1, dt * 8);
  if (P.wide > 0) {
    P.wide -= dt;
    if (P.wide <= 0) P.targetW = CFG.PADDLE_W;
  }
  // Stuck balls ride the paddle.
  for (const b of G.balls) {
    if (b.stuck) {
      b.x = P.x;
      b.y = CFG.PADDLE_Y - CFG.BALL_R - 2;
    }
  }
}

function handleWalls(b) {
  let hit = false;
  if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); hit = true; }
  else if (b.x + b.r > CFG.W) { b.x = CFG.W - b.r; b.vx = -Math.abs(b.vx); hit = true; }
  if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); hit = true; }
  if (hit) Audio.sfx().wall();
}

function handlePaddle(b) {
  const P = G.paddle;
  if (b.vy <= 0) return;
  const withinX = Math.abs(b.x - P.x) <= P.w / 2 + b.r;
  const top = CFG.PADDLE_Y;
  if (withinX && b.y + b.r >= top && b.y + b.r <= top + CFG.PADDLE_H + 12) {
    const rel = clamp((b.x - P.x) / (P.w / 2), -1, 1);
    const ang = rel * (Math.PI / 3); // up to 60° off vertical
    const sp = ballSpeed();
    b.vx = Math.sin(ang) * sp;
    b.vy = -Math.cos(ang) * sp;
    b.y = top - b.r;
    G.combo = 0;
    Audio.sfx().paddle();
  }
}

function handleBricks(b) {
  const isFire = G.fire > 0;
  for (const br of G.bricks) {
    if (!br.alive) continue;
    if (b.x + b.r < br.x || b.x - b.r > br.x + br.w ||
        b.y + b.r < br.y || b.y - b.r > br.y + br.h) continue;

    hitBrick(br, isFire);
    if (isFire) continue; // fireball pierces through

    // Reflect along the axis of least penetration.
    const overL = (b.x + b.r) - br.x;
    const overR = (br.x + br.w) - (b.x - b.r);
    const overT = (b.y + b.r) - br.y;
    const overB = (br.y + br.h) - (b.y - b.r);
    const m = Math.min(overL, overR, overT, overB);
    if (m === overT)      { b.vy = -Math.abs(b.vy); b.y = br.y - b.r; }
    else if (m === overB) { b.vy =  Math.abs(b.vy); b.y = br.y + br.h + b.r; }
    else if (m === overL) { b.vx = -Math.abs(b.vx); b.x = br.x - b.r; }
    else                  { b.vx =  Math.abs(b.vx); b.x = br.x + br.w + b.r; }
    break; // one brick per substep
  }
}

function updateBalls(dt) {
  const sp = ballSpeed();
  let lostAny = false;

  for (const b of G.balls) {
    if (b.stuck) continue;

    // Keep speed constant (slow-mo scales the target).
    const cur = Math.hypot(b.vx, b.vy);
    if (cur > 0.001) {
      b.vx = (b.vx / cur) * sp;
      b.vy = (b.vy / cur) * sp;
    }

    // Substeps prevent tunnelling through thin bricks.
    const dist = sp * dt;
    const steps = Math.max(1, Math.ceil(dist / CFG.BALL_R));
    const sdt = dt / steps;

    for (let s = 0; s < steps; s++) {
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      handleWalls(b);
      handlePaddle(b);
      handleBricks(b);

      if (b.y - b.r > CFG.H + 10) {
        if (G.shield > 0) {
          // Shield catches the ball.
          G.shield = 0;
          b.y = CFG.H - b.r;
          b.vy = -Math.abs(b.vy);
          spawnText(b.x, b.y - 24, "SHIELD!", "#3d7bff");
          Audio.sfx().life();
        } else {
          b.dead = true;
          lostAny = true;
        }
        break;
      }
    }

    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 8) b.trail.shift();
  }

  if (lostAny) {
    G.balls = G.balls.filter(b => !b.dead);
    if (G.balls.length === 0) loseLife();
  }
}

function updateLasers(dt) {
  const P = G.paddle;
  if (P.laser && (G.state === "playing" || G.state === "clearing")) {
    G.laserCd -= dt;
    if (G.laserCd <= 0) {
      G.laserCd = CFG.LASER_CD;
      G.lasers.push({ x: P.x - P.w / 2 + 8, y: CFG.PADDLE_Y - 10 });
      G.lasers.push({ x: P.x + P.w / 2 - 8, y: CFG.PADDLE_Y - 10 });
      Audio.sfx().laser();
    }
  }
  for (const l of G.lasers) {
    l.y -= 700 * dt;
    for (const br of G.bricks) {
      if (!br.alive) continue;
      if (l.x >= br.x && l.x <= br.x + br.w && l.y >= br.y && l.y <= br.y + br.h) {
        hitBrick(br, false);
        burst(l.x, br.y + 2, br.color, 5, 120);
        l.y = -100; // consumed
        break;
      }
    }
  }
  G.lasers = G.lasers.filter(l => l.y > -20);
}

function updatePowerups(dt) {
  const P = G.paddle;
  for (const p of G.powerups) {
    p.y += p.vy * dt;
    p.t += dt;
    const caught =
      p.y + p.h / 2 >= CFG.PADDLE_Y &&
      p.y - p.h / 2 <= CFG.PADDLE_Y + CFG.PADDLE_H &&
      Math.abs(p.x - P.x) <= P.w / 2 + p.w / 2;
    if (caught) {
      applyPowerup(p.type);
      burst(P.x, CFG.PADDLE_Y, POWERUPS[p.type].color, 12, 160);
      p.dead = true;
    } else if (p.y - p.h / 2 > CFG.H) {
      p.dead = true;
    }
  }
  G.powerups = G.powerups.filter(p => !p.dead);
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (!p.text) p.vy += 300 * dt;
    p.life -= dt;
  }
  G.particles = G.particles.filter(p => p.life > 0);
}

function updateTimers(dt) {
  if (G.fire > 0) G.fire -= dt;
  if (G.slow > 0) G.slow -= dt;
  if (G.shield > 0) G.shield -= dt;
  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) G.combo = 0;
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
  for (const b of G.bricks) if (b.hitFlash > 0) b.hitFlash -= dt;
}

function update(dt) {
  G.time += dt;

  if (G.state === "playing" || G.state === "intro") updatePaddle(dt);

  if (G.state === "playing" || G.state === "clearing") {
    updateBalls(dt);
    updateLasers(dt);
    updatePowerups(dt);
  }

  if (G.state === "playing") checkLevelClear();

  if (G.state === "clearing") {
    G.clearTimer -= dt;
    if (G.clearTimer <= 0) {
      if (G.level >= CFG.MAX_LEVEL - 1) winGame();
      else startLevel(G.level + 1);
    }
  }

  if (G.state !== "paused") {
    updateTimers(dt);
    updateParticles(dt);
  }
}

/* ------------------------------------------------------------------- input -- */
const keys = new Set();

function canvasX(clientX) {
  const rect = canvas.getBoundingClientRect();
  return ((clientX - rect.left) / rect.width) * CFG.W;
}

function movePaddleTo(clientX) {
  const P = G.paddle;
  P.x = clamp(canvasX(clientX), P.w / 2 + 4, CFG.W - P.w / 2 - 4);
}

const stage = $("stage");

stage.addEventListener("mousemove", (e) => {
  if (G.state === "playing" || G.state === "intro") movePaddleTo(e.clientX);
});

stage.addEventListener("mousedown", (e) => {
  Audio.init();
  if (G.state === "intro" ||
      (G.state === "playing" && G.balls.some(b => b.stuck))) {
    launchBall();
  }
});

stage.addEventListener("touchstart", (e) => {
  Audio.init();
  // Let taps on buttons/inputs behave natively (don't swallow the click).
  if (e.target.closest && e.target.closest("button, input, a")) return;
  e.preventDefault();
  const t = e.changedTouches[0];
  movePaddleTo(t.clientX);
  if (G.state === "intro" ||
      (G.state === "playing" && G.balls.some(b => b.stuck))) {
    launchBall();
  }
}, { passive: false });

stage.addEventListener("touchmove", (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  if (G.state === "playing" || G.state === "intro") movePaddleTo(t.clientX);
}, { passive: false });

window.addEventListener("keydown", (e) => {
  keys.add(e.key);
  if (e.key === " " || e.key === "ArrowLeft" || e.key === "ArrowRight" ||
      e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
  }
  // A focused button would otherwise re-fire on Space/Enter (restarting the game).
  const active = document.activeElement;
  if ((e.key === " " || e.key === "Enter") && active && active.tagName === "BUTTON") {
    active.blur();
  }
  Audio.init();
  if (e.repeat) return;

  switch (e.key) {
    case " ":
      if (G.state === "menu") startGame();
      else if (G.state === "intro" ||
               (G.state === "playing" && G.balls.some(b => b.stuck))) launchBall();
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

window.addEventListener("keyup", (e) => keys.delete(e.key));

document.addEventListener("visibilitychange", () => {
  if (document.hidden && (G.state === "playing" || G.state === "intro")) togglePause();
});

/* --------------------------------------------------------------- UI wiring -- */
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

/* ------------------------------------------------------------------ boot -- */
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
  if (dt > 0.05) dt = 0.05; // clamp after tab switches
  update(dt);
  render(dt);
}
requestAnimationFrame(frame);
