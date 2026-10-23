// NEON CHOMP - game17
// State, update loop, ghost AI, collisions, input, UI wiring

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

const COLS = CFG.COLS, ROWS = CFG.ROWS, CELL = CFG.CELL;
const KEYDIR = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

let maze = null;        // active MAZES entry
let walls = null;       // Uint8Array: 1 = wall
let penFlag = null;     // Uint8Array: pen interior (no pellets, ghosts may pass)
let doorFlag = null;    // Uint8Array: ghost door
let pellets = null;     // Uint8Array: 0 none, 1 pellet, 2 power pellet
let pelletsLeft = 0;
let pelletsEaten = 0;
let player = null;
let ghosts = [];

const G = {
  state: "menu",
  paused: false,
  levelIdx: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.LIVES,
  extraLifeGiven: false,
  muted: false,
  keys: {},
  nextDir: null,
  t: 0,
  elapsed: 0,
  introT: 0,
  freezeT: 0,
  frightT: 0,
  chain: 0,
  modePhase: 0,
  modeT: 0,
  fruitActive: false,
  fruitT: 0,
  fruitSpawned: 0,
  dying: false,
  deathT: 0,
  clearT: 0,
  flashT: 0,
  shake: 0,
  popups: [],
  parts: [],
};

const SCREENS = ["menu", "intro-overlay", "pause-overlay", "over", "win"];

function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
}

function idx(x, y) { return y * COLS + x; }
function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
function center(x) { return x * CELL + CELL / 2; }

function isWall(x, y) {
  if (!inBounds(x, y)) return y !== maze.tunnelRow;
  return walls[idx(x, y)] === 1;
}

// Player can never enter the door or pen interior
function walkPlayer(x, y) {
  if (y === maze.tunnelRow && (x === -1 || x === COLS)) return true;
  if (!inBounds(x, y)) return false;
  if (walls[idx(x, y)] === 1 || doorFlag[idx(x, y)] || penFlag[idx(x, y)]) return false;
  return true;
}

// Ghosts may use the door and pen when entering/leaving only
function walkGhost(x, y, allowPen) {
  if (y === maze.tunnelRow && (x === -1 || x === COLS)) return true;
  if (!inBounds(x, y)) return false;
  if (walls[idx(x, y)] === 1) return false;
  if (!allowPen && (doorFlag[idx(x, y)] || penFlag[idx(x, y)])) return false;
  return true;
}

// BFS shortest path — returns the first step from (sx,sy) toward (tx,ty)
function bfsStep(sx, sy, tx, ty, allowPen) {
  // clamp the goal into the grid (ambusher aims 4 tiles ahead and can
  // overshoot the border); reject unreachable goals
  tx = Math.max(0, Math.min(COLS - 1, tx));
  ty = Math.max(0, Math.min(ROWS - 1, ty));
  if (sx === tx && sy === ty) return null;
  if (!walkGhost(tx, ty, allowPen)) return null;
  const start = idx(sx, sy), goal = idx(tx, ty);
  const prev = new Int32Array(COLS * ROWS).fill(-1);
  prev[start] = start;
  const q = [start];
  while (q.length) {
    const cur = q.shift();
    if (cur === goal) break;
    const cx = cur % COLS, cy = (cur / COLS) | 0;
    for (const [dx, dy] of DIRS) {
      let nx = cx + dx, ny = cy + dy;
      if (ny === maze.tunnelRow) {
        if (nx < 0) nx = COLS - 1;
        else if (nx >= COLS) nx = 0;
      }
      if (!walkGhost(nx, ny, allowPen)) continue;
      const ni = idx(nx, ny);
      if (prev[ni] !== -1) continue;
      prev[ni] = cur;
      q.push(ni);
    }
  }
  if (prev[goal] === -1) return null;
  let cur = goal;
  while (prev[cur] !== start) cur = prev[cur];
  return [cur % COLS, (cur / COLS) | 0];
}

function randomWalkableCell() {
  for (let tries = 0; tries < 200; tries++) {
    const x = 1 + Math.floor(Math.random() * (COLS - 2));
    const y = 1 + Math.floor(Math.random() * (ROWS - 2));
    if (walkGhost(x, y, false) && !penFlag[idx(x, y)] && !doorFlag[idx(x, y)]) return [x, y];
  }
  return maze.start;
}

function addPopup(x, y, txt, color) {
  G.popups.push({ x, y, txt, color, t: 1.0, life: 1.0 });
}

function addPart(x, y, color) {
  G.parts.push({ x, y, vx: (Math.random() - 0.5) * 170, vy: (Math.random() - 0.5) * 170, t: 0.5, life: 0.5, color });
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) addPart(x, y, color);
}

function addScore(pts, x, y, color, silent) {
  G.score += pts;
  if (!silent && x !== undefined) addPopup(x, y, "+" + pts, color);
  if (G.score > G.best) G.best = G.score;
  if (!G.extraLifeGiven && G.score >= CFG.EXTRA_LIFE_AT) {
    G.extraLifeGiven = true;
    G.lives++;
    SFX.extraLife();
    addPopup(CFG.W / 2, CFG.H / 2 - 40, "EXTRA LIFE!", "#ffd44d");
  }
}

// ---------- level / entity setup ----------

function loadLevel(n) {
  G.levelIdx = n;
  const L = LEVELS[n];
  maze = MAZES[L.maze];
  walls = new Uint8Array(COLS * ROWS);
  penFlag = new Uint8Array(COLS * ROWS);
  doorFlag = new Uint8Array(COLS * ROWS);
  for (const [x, y, w, h] of maze.walls) {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) walls[idx(xx, yy)] = 1;
    }
  }
  for (const [x, y] of maze.penCells) penFlag[idx(x, y)] = 1;
  for (const [x, y] of maze.door) {
    doorFlag[idx(x, y)] = 1;
    walls[idx(x, y)] = 0; // carve the door out of the pen's top wall
  }

  pellets = new Uint8Array(COLS * ROWS);
  pelletsLeft = 0;
  pelletsEaten = 0;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (walls[idx(x, y)] || penFlag[idx(x, y)] || doorFlag[idx(x, y)]) continue;
      pellets[idx(x, y)] = 1;
      pelletsLeft++;
    }
  }
  for (const [x, y] of maze.power) {
    if (pellets[idx(x, y)] === 1) pellets[idx(x, y)] = 2;
  }

  ghosts = L.ghosts.map((type, k) => makeGhost(type, k, L.speed));
  player = makePlayer();

  G.modePhase = 0;
  G.modeT = 0;
  G.frightT = 0;
  G.chain = 0;
  G.fruitActive = false;
  G.fruitSpawned = 0;
  G.elapsed = 0;
  G.freezeT = 0;
  G.dying = false;
  G.flashT = 0;
  G.shake = 0;
  G.popups = [];
  G.parts = [];
  G.nextDir = null;

  Render.buildWalls(walls);
  startIntro();
}

function makePlayer() {
  const [sx, sy] = maze.start;
  return { cx: sx, cy: sy, tx: sx, ty: sy, px: center(sx), py: center(sy), dir: [1, 0], moving: false };
}

const PEN_SLOTS = [[15, 9], [14, 9], [17, 9], [15, 10]];

function makeGhost(type, k, speed) {
  const info = GHOST_INFO[type];
  const [sx, sy] = PEN_SLOTS[k % PEN_SLOTS.length];
  return {
    type,
    color: info.color,
    corner: info.corner,
    cx: sx, cy: sy, tx: sx, ty: sy,
    px: center(sx), py: center(sy),
    dir: [0, -1],
    state: "pen",
    releaseT: k * 1.8,
    speed,
    wanderCell: randomWalkableCell(),
    wanderT: 0,
  };
}

function startIntro() {
  G.state = "intro";
  G.introT = 2.2;
  showScreen("intro-overlay");
  $("intro-title").textContent = "LEVEL " + (G.levelIdx + 1);
  $("intro-name").textContent = LEVELS[G.levelIdx].name;
  $("intro-maze").textContent = MAZES[LEVELS[G.levelIdx].maze].name;
}

function resetAfterDeath() {
  player = makePlayer();
  const L = LEVELS[G.levelIdx];
  ghosts = L.ghosts.map((type, k) => makeGhost(type, k, L.speed));
  G.modePhase = 0;
  G.modeT = 0;
  G.frightT = 0;
  G.chain = 0;
  G.nextDir = null;
  startIntro();
}

// ---------- movement ----------

function moveEntity(e, speedTiles, dt) {
  const step = speedTiles * CELL * dt;
  const gx = center(e.tx), gy = center(e.ty);
  const dx = gx - e.px, dy = gy - e.py;
  const dist = Math.abs(dx) + Math.abs(dy);
  if (step >= dist) {
    e.px = gx;
    e.py = gy;
    e.cx = e.tx;
    e.cy = e.ty;
    // wrap through the tunnel
    if (e.cx === -1) { e.cx = COLS - 1; e.px = center(COLS - 1); e.tx = COLS - 1; }
    else if (e.cx === COLS) { e.cx = 0; e.px = center(0); e.tx = 0; }
    return true;
  }
  if (Math.abs(dx) >= Math.abs(dy)) e.px += Math.sign(dx) * step;
  else e.py += Math.sign(dy) * step;
  return false;
}

function updatePlayer(dt) {
  const p = player;
  if (!p.moving) {
    // try to start moving with the buffered direction
    if (G.nextDir && walkPlayer(p.cx + G.nextDir[0], p.cy + G.nextDir[1])) {
      p.dir = G.nextDir;
      p.tx = p.cx + p.dir[0];
      p.ty = p.cy + p.dir[1];
      p.moving = true;
    }
  }
  if (!p.moving) return;
  const speed = G.frightT > 0 ? CFG.PLAYER_SPEED * 1.05 : CFG.PLAYER_SPEED;
  if (moveEntity(p, speed, dt)) onPlayerArrive();
}

function onPlayerArrive() {
  const p = player;
  eatAt(p.cx, p.cy);

  // buffered turn first, then keep going straight
  if (G.nextDir && (G.nextDir[0] !== p.dir[0] || G.nextDir[1] !== p.dir[1])) {
    if (walkPlayer(p.cx + G.nextDir[0], p.cy + G.nextDir[1])) {
      p.dir = G.nextDir;
    }
  }
  if (walkPlayer(p.cx + p.dir[0], p.cy + p.dir[1])) {
    p.tx = p.cx + p.dir[0];
    p.ty = p.cy + p.dir[1];
  } else {
    p.moving = false;
  }
}

function eatAt(x, y) {
  const i = idx(x, y);
  const p = pellets[i];
  if (!p) return;
  pellets[i] = 0;
  pelletsLeft--;
  pelletsEaten++;
  if (p === 1) {
    addScore(10, undefined, undefined, undefined, true);
    SFX.waka();
  } else {
    addScore(50, undefined, undefined, undefined, true);
    startFright();
    burst(center(x), center(y), "#ffd44d", 12);
    addPopup(center(x), center(y), "POWER!", "#ffd44d");
  }
  // fruit spawn thresholds
  const frac = CFG.FRUIT_AT[G.fruitSpawned];
  if (frac !== undefined && pelletsEaten >= frac * (pelletsEaten + pelletsLeft)) {
    G.fruitActive = true;
    G.fruitT = CFG.FRUIT_TIME;
    G.fruitSpawned++;
  }
  if (pelletsLeft <= 0) startClear();
}

function startFright() {
  SFX.power();
  G.frightT = LEVELS[G.levelIdx].fright;
  G.chain = 0;
  for (const g of ghosts) {
    if (g.state === "normal") {
      g.state = "fright";
      reverseGhost(g);
    }
  }
}

function reverseGhost(g) {
  if (g.tx === g.cx && g.ty === g.cy) return;
  const ocx = g.cx, ocy = g.cy;
  g.cx = g.tx; g.cy = g.ty;
  g.tx = ocx; g.ty = ocy;
  g.dir = [-g.dir[0], -g.dir[1]];
}

// ---------- ghosts ----------

function ghostTarget(g) {
  const L = LEVELS[G.levelIdx];
  const scatter = G.modePhase % 2 === 0;
  if (scatter) return g.corner;
  const pc = player ? [player.cx, player.cy] : maze.start;
  switch (g.type) {
    case "hunter": return pc;
    case "ambusher": return [pc[0] + player.dir[0] * 4, pc[1] + player.dir[1] * 4];
    case "wanderer":
      g.wanderT -= 0.4;
      if (g.wanderT <= 0) { g.wanderCell = randomWalkableCell(); g.wanderT = 4; }
      return g.wanderCell;
    case "bouncer": {
      const d = Math.abs(g.cx - pc[0]) + Math.abs(g.cy - pc[1]);
      return d > 8 ? pc : g.corner;
    }
  }
  return pc;
}

function ghostSpeed(g) {
  if (g.state === "eyes") return CFG.EYES_SPEED;
  if (g.state === "fright") return CFG.FRIGHT_SPEED;
  return g.speed;
}

function randomGhostStep(g, allowPen) {
  const opts = [];
  const rev = [-g.dir[0], -g.dir[1]];
  for (const [dx, dy] of DIRS) {
    if (dx === rev[0] && dy === rev[1]) continue;
    if (walkGhost(g.cx + dx, g.cy + dy, allowPen)) opts.push([dx, dy]);
  }
  if (!opts.length && walkGhost(g.cx + rev[0], g.cy + rev[1], allowPen)) opts.push(rev);
  if (!opts.length) return null;
  const d = opts[Math.floor(Math.random() * opts.length)];
  return [g.cx + d[0], g.cy + d[1]];
}

function onGhostArrive(g) {
  let next = null;
  if (g.state === "eyes") {
    if (g.cx === maze.penCenter[0] && g.cy === maze.penCenter[1]) {
      g.state = "pen";
      g.releaseT = 2.2;
      return;
    }
    next = bfsStep(g.cx, g.cy, maze.penCenter[0], maze.penCenter[1], true);
  } else if (g.state === "leaving") {
    if (g.cx === maze.exit[0] && g.cy === maze.exit[1]) {
      g.state = G.frightT > 0 ? "fright" : "normal";
      return;
    }
    next = bfsStep(g.cx, g.cy, maze.exit[0], maze.exit[1], true);
  } else if (g.state === "fright") {
    next = randomGhostStep(g, false);
  } else {
    const t = ghostTarget(g);
    next = bfsStep(g.cx, g.cy, t[0], t[1], false) || randomGhostStep(g, false);
  }
  if (next) {
    g.tx = next[0];
    g.ty = next[1];
    g.dir = [next[0] - g.cx, next[1] - g.cy];
  }
}

function updateGhosts(dt) {
  for (const g of ghosts) {
    if (g.state === "pen") {
      g.py = center(g.cy) + Math.sin(G.t * 4 + g.px) * 4;
      g.releaseT -= dt;
      if (g.releaseT <= 0) {
        g.state = "leaving";
      }
      continue;
    }
    if (moveEntity(g, ghostSpeed(g), dt)) onGhostArrive(g);
  }
}

// ---------- collisions / flow ----------

function checkCollisions() {
  const p = player;
  // fruit
  if (G.fruitActive) {
    const [fx, fy] = maze.fruit;
    if (Math.abs(p.px - center(fx)) < CELL * 0.5 && Math.abs(p.py - center(fy)) < CELL * 0.5) {
      G.fruitActive = false;
      const pts = 400 + 100 * (G.levelIdx + 1);
      addScore(pts, center(fx), center(fy), "#ff4d88");
      SFX.fruit();
      burst(center(fx), center(fy), "#ff4d88", 14);
    }
  }
  for (const g of ghosts) {
    if (g.state === "eyes" || g.state === "pen" || g.state === "leaving") continue;
    const d = Math.hypot(p.px - g.px, p.py - g.py);
    if (d > CELL * 0.55) continue;
    if (g.state === "fright") {
      const pts = 200 * Math.pow(2, Math.min(3, G.chain));
      G.chain++;
      g.state = "eyes";
      addScore(pts, g.px, g.py, "#aef4ff");
      SFX.eatGhost();
      burst(g.px, g.py, g.color, 16);
      G.freezeT = 0.45;
    } else {
      startDeath();
      return;
    }
  }
}

function startDeath() {
  G.dying = true;
  G.deathT = 1.1;
  G.state = "dying";
  G.shake = 0.6;
  SFX.die();
}

function startClear() {
  const L = LEVELS[G.levelIdx];
  const bonus = Math.max(0, Math.round((L.par - G.elapsed)) * 10);
  addScore(1000 + bonus, CFG.W / 2, CFG.H / 2, "#ffd44d");
  SFX.levelClear();
  G.state = "clear";
  G.clearT = 1.8;
  G.flashT = 1.8;
  G.frightT = 0;
}

function gameOver() {
  G.state = "over";
  SFX.over();
  Music.play("menu");
  $("over-final").textContent = G.score;
  renderScoreList("over-list");
  showScoreForm("over");
  showScreen("over");
}

function winGame() {
  G.state = "win";
  addScore(5000, CFG.W / 2, CFG.H / 2, "#ffd44d");
  SFX.win();
  Music.play("menu");
  $("win-final").textContent = G.score;
  renderScoreList("win-list");
  showScoreForm("win");
  showScreen("win");
}

// ---------- update loop ----------

function update(dt) {
  G.t += dt;
  G.shake = Math.max(0, G.shake - dt * 2);
  G.flashT = Math.max(0, G.flashT - dt);

  if (G.paused) return;

  if (G.state === "intro") {
    G.introT -= dt;
    const s = Math.max(1, Math.ceil(G.introT));
    $("intro-count").textContent = G.introT > 0.7 ? String(s) : "GO!";
    if (G.introT <= 0) {
      G.state = "playing";
      showScreen(null);
    }
    return;
  }

  if (G.state === "dying") {
    G.deathT -= dt;
    if (G.deathT <= 0) {
      G.dying = false;
      G.lives--;
      if (G.lives <= 0) gameOver();
      else resetAfterDeath();
    }
    return;
  }

  if (G.state === "clear") {
    G.clearT -= dt;
    if (G.clearT <= 0) {
      if (G.levelIdx + 1 >= LEVELS.length) winGame();
      else loadLevel(G.levelIdx + 1);
    }
    return;
  }

  if (G.state !== "playing") return;

  G.elapsed += dt;
  if (G.freezeT > 0) {
    G.freezeT -= dt;
    return;
  }

  // ghost modes
  const phaseLen = G.modePhase % 2 === 0 ? CFG.SCATTER_TIME : CFG.CHASE_TIME;
  G.modeT += dt;
  if (G.modeT >= phaseLen) {
    G.modeT = 0;
    G.modePhase++;
    for (const g of ghosts) {
      if (g.state === "normal") reverseGhost(g);
    }
  }

  // fright timer
  if (G.frightT > 0) {
    G.frightT -= dt;
    if (G.frightT <= 0) {
      G.frightT = 0;
      G.chain = 0;
      for (const g of ghosts) {
        if (g.state === "fright") g.state = "normal";
      }
    }
  }

  // fruit timer
  if (G.fruitActive) {
    G.fruitT -= dt;
    if (G.fruitT <= 0) G.fruitActive = false;
  }

  updatePlayer(dt);
  updateGhosts(dt);
  checkCollisions();
}

function updateEffects(dt) {
  for (const p of G.popups) {
    p.t -= dt;
  }
  G.popups = G.popups.filter((p) => p.t > 0);
  for (const p of G.parts) {
    p.t -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  G.parts = G.parts.filter((p) => p.t > 0);
}

let lastTime = 0;
function gameLoop(time) {
  const dt = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  update(dt);
  updateEffects(dt);
  Render.draw();
  updateHUD();
  requestAnimationFrame(gameLoop);
}

// ---------- HUD / UI ----------

function updateHUD() {
  $("hud-score").textContent = G.score;
  $("hud-best").textContent = G.best;
  $("hud-level").textContent = (G.levelIdx + 1) + " · " + (LEVELS[G.levelIdx] ? LEVELS[G.levelIdx].name : "");
  $("hud-lives").textContent = G.lives > 0 ? "● ".repeat(G.lives).trim() : "—";
}

function renderScoreList(elId) {
  const el = $(elId);
  el.innerHTML = "";
  const list = HighScores.load();
  if (!list.length) {
    const li = document.createElement("li");
    li.innerHTML = "<span>no scores yet</span>";
    el.appendChild(li);
    return;
  }
  for (const s of list) {
    const li = document.createElement("li");
    li.innerHTML = "<span>" + s.name + "</span><span>" + s.score + "</span>";
    el.appendChild(li);
  }
}

function showScoreForm(which) {
  const form = $(which === "win" ? "win-entry" : "score-entry");
  form.style.display = HighScores.qualifies(G.score) ? "flex" : "none";
}

function wireScoreForm(formId, inputId) {
  $(formId).addEventListener("submit", (e) => {
    e.preventDefault();
    let name = $(inputId).value.trim().toUpperCase().slice(0, 3);
    if (!name) name = "AAA";
    HighScores.add(name, G.score);
    $(formId).style.display = "none";
    renderScoreList(formId === "win-entry" ? "win-list" : "over-list");
    renderScoreList("menu-list");
    SFX.click();
  });
}

function startGame() {
  G.score = 0;
  G.lives = CFG.LIVES;
  G.extraLifeGiven = false;
  G.paused = false;
  Audio.init();
  Music.play("gameplay");
  loadLevel(0);
}

function toMenu() {
  G.state = "menu";
  G.paused = false;
  player = null;
  ghosts = [];
  Music.play("menu");
  renderScoreList("menu-list");
  showScreen("menu");
}

function togglePause() {
  if (G.state !== "playing" && G.state !== "intro") return;
  G.paused = !G.paused;
  if (G.paused) {
    showScreen("pause-overlay");
    Music.pause();
    SFX.pause();
  } else {
    showScreen(G.state === "intro" ? "intro-overlay" : null);
    Music.play("gameplay");
  }
}

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

function setupInput() {
  window.addEventListener("keydown", (e) => {
    if (KEYDIR[e.code]) {
      G.nextDir = KEYDIR[e.code];
      e.preventDefault();
    } else if (e.code === "KeyP" || e.code === "Escape") {
      togglePause();
    } else if (e.code === "KeyM") {
      toggleMute();
    }
  });
  window.addEventListener("keyup", (e) => { delete G.keys[e.code]; });

  $("start-btn").addEventListener("click", () => { SFX.click(); startGame(); });
  $("retry-btn").addEventListener("click", () => { SFX.click(); startGame(); });
  $("win-retry").addEventListener("click", () => { SFX.click(); startGame(); });
  $("resume-btn").addEventListener("click", () => { SFX.click(); togglePause(); });
  $("menu-btn").addEventListener("click", () => { SFX.click(); toMenu(); });
  $("menu-btn-over").addEventListener("click", () => { SFX.click(); toMenu(); });
  $("menu-btn-win").addEventListener("click", () => { SFX.click(); toMenu(); });
  $("mute-btn").addEventListener("click", toggleMute);

  wireScoreForm("score-entry", "score-name");
  wireScoreForm("win-entry", "win-name");
}

function init() {
  Render.init();
  setupInput();
  renderScoreList("menu-list");
  showScreen("menu");
  Music.play("menu"); // retries on first gesture if blocked
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

init();
