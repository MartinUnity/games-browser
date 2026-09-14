// Neon Viper — game state, update loop, AI, collisions, input, UI

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

const G = {
  state: "menu",
  level: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.START_LIVES,
  maxLives: CFG.START_LIVES,
  orbs: 0,
  snake: { cells: [], dir: [1, 0], queue: [] },
  enemies: [],
  orbsF: [],
  powerup: null,
  powerupT: 0,
  bossGoldT: 0,
  boss: null,
  bossRef: null,
  walls: [],
  spikes: [],
  wallSet: new Set(),
  spikeSet: new Set(),
  timeLeft: 0,
  tickMs: 140,
  tickAcc: 0,
  eaten: 0,
  combo: 1,
  comboT: 0,
  buffs: { ghost: 0, slow: 0, double: 0 },
  shields: 0,
  invulnT: 0,
  upg: { cryo: 0, shield: 0, magnet: 0, time: 0, score: 0, life: 0, phase: 0 },
  particles: [],
  popups: [],
  shake: 0,
  introT: 0,
  dyingT: 0,
  clearT: 0,
  lastWarnSec: -1,
  timeout: false,
  muted: false,
};

const key = (x, y) => x + "," + y;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < CFG.COLS && y < CFG.ROWS;
const isWall = (x, y) => G.wallSet.has(key(x, y));
const isSpike = (x, y) => G.spikeSet.has(key(x, y));
const manhattan = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const START_POS = [2, 7];

function occupiedSet() {
  const s = new Set(G.wallSet);
  G.spikeSet.forEach(k => s.add(k));
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.cells.forEach(c => s.add(key(c[0], c[1])));
  }
  return s;
}

function randomEmptyCell(minDist, occupied) {
  for (let tries = 0; tries < 250; tries++) {
    const x = (Math.random() * CFG.COLS) | 0, y = (Math.random() * CFG.ROWS) | 0;
    if (!inBounds(x, y) || isWall(x, y) || isSpike(x, y)) continue;
    if (occupied.has(key(x, y))) continue;
    if (G.snake.cells.some(c => c[0] === x && c[1] === y)) continue;
    if (minDist && manhattan([x, y], G.snake.cells[0] || START_POS) < minDist) continue;
    return [x, y];
  }
  return null;
}

function burst(cx, cy, color, n) {
  const [x, y] = [cx * CFG.CELL, cy * CFG.CELL];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 160;
    G.particles.push({
      x: x + 20, y: y + 20,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      t: 0.5 + Math.random() * 0.4, life: 0.9,
      color, size: 2 + Math.random() * 4,
    });
  }
}

function addPopup(cx, cy, txt, color) {
  G.popups.push({ x: cx * CFG.CELL + 20, y: cy * CFG.CELL + 12, txt, color, t: 1.1, life: 1.1 });
}

function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.t -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    if (p.t <= 0) G.particles.splice(i, 1);
  }
}

function updatePopups(dt) {
  for (let i = G.popups.length - 1; i >= 0; i--) {
    G.popups[i].t -= dt;
    if (G.popups[i].t <= 0) G.popups.splice(i, 1);
  }
}

// ---------- spawning ----------

function spawnOrb(kind) {
  const occ = occupiedSet();
  G.orbsF.forEach(o => occ.add(key(o.x, o.y)));
  if (G.powerup) occ.add(key(G.powerup.x, G.powerup.y));
  const cell = randomEmptyCell(3, occ);
  if (!cell) return;
  G.orbsF.push({ x: cell[0], y: cell[1], kind });
}

function rollOrbKind() {
  const r = Math.random();
  if (G.bossRef) return r < 0.25 ? "toxin" : "food"; // gold comes from the sting timer
  if (r < 0.15) return "gold";
  if (r < 0.30) return "toxin";
  return "food";
}

function spawnPowerup() {
  const total = POWERUPS.reduce((a, p) => a + p.w, 0);
  let r = Math.random() * total, def = POWERUPS[0];
  for (const p of POWERUPS) { r -= p.w; if (r <= 0) { def = p; break; } }
  const occ = occupiedSet();
  G.orbsF.forEach(o => occ.add(key(o.x, o.y)));
  const cell = randomEmptyCell(4, occ);
  if (!cell) return;
  G.powerup = { x: cell[0], y: cell[1], kind: def.id, icon: def.icon, t: CFG.POWERUP_LIFE };
}

function spawnEnemy(type, every) {
  const def = ENEMY_TYPES[type];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let tries = 0; tries < 300; tries++) {
    const x = (Math.random() * CFG.COLS) | 0, y = (Math.random() * CFG.ROWS) | 0;
    if (!inBounds(x, y) || isWall(x, y) || isSpike(x, y)) continue;
    if (manhattan([x, y], START_POS) < 7) continue;
    if (G.enemies.some(e => manhattan([x, y], e.cells[0]) < 5)) continue;
    const dir = dirs[(Math.random() * 4) | 0];
    const cells = [[x, y]];
    let ok = true;
    for (let i = 1; i < def.len; i++) {
      const nx = x - dir[0] * i, ny = y - dir[1] * i;
      if (!inBounds(nx, ny) || isWall(nx, ny) || isSpike(nx, ny) ||
          G.snake.cells.some(c => c[0] === nx && c[1] === ny) ||
          G.enemies.some(e => e.cells.some(c => c[0] === nx && c[1] === ny))) { ok = false; break; }
    }
    if (!ok) continue;
    G.enemies.push({
      type, cells, dir: dir.slice(), every,
      acc: 0,
      path: null, repath: (Math.random() * 8) | 0,
      turnTimer: 6 + ((Math.random() * 8) | 0),
      turnSide: Math.random() < 0.5 ? 1 : -1,
      dead: false,
      hp: type === "boss" && G.boss ? G.boss.hp : 0,
      rageT: 0,
    });
    return;
  }
}

// ---------- level lifecycle ----------

function respawn() {
  const s = G.snake;
  s.cells = [];
  for (let i = 0; i < CFG.START_LEN; i++) s.cells.push([START_POS[0] - i, START_POS[1]]);
  s.dir = [1, 0];
  s.queue = [];
}

function startLevel(i) {
  G.level = i;
  const L = LEVELS[i];
  G.walls = L.walls;
  G.spikes = L.spikes;
  G.wallSet = new Set();
  L.walls.forEach(([x, y, w, h]) => {
    for (let a = x; a < x + w; a++) for (let b = y; b < y + h; b++) G.wallSet.add(key(a, b));
  });
  G.spikeSet = new Set(L.spikes.map(c => key(c[0], c[1])));
  G.enemies = [];
  G.boss = null;
  G.bossRef = null;
  L.enemies.forEach(s => { for (let n = 0; n < s.n; n++) spawnEnemy(s.t, s.every); });
  if (L.boss) {
    G.boss = { name: L.boss.name, hp: L.boss.hp, maxHp: L.boss.hp };
    spawnEnemy("boss", 1);
    G.bossRef = G.enemies[G.enemies.length - 1];
  }
  G.orbsF = [];
  G.powerup = null;
  G.powerupT = CFG.POWERUP_EVERY[0] + Math.random() * (CFG.POWERUP_EVERY[1] - CFG.POWERUP_EVERY[0]);
  G.bossGoldT = 4;
  respawn();
  for (let n = 0; n < CFG.MAX_ORBS; n++) spawnOrb(rollOrbKind());
  G.eaten = 0;
  G.timeLeft = L.time * (1 + 0.15 * G.upg.time);
  G.tickMs = L.tick * Math.max(0.5, 1 - 0.08 * G.upg.cryo);
  G.tickAcc = 0;
  G.combo = 1;
  G.comboT = 0;
  G.buffs = { ghost: G.upg.phase > 0 ? 3 * G.upg.phase : 0, slow: 0, double: 0 };
  G.shields = Math.min(3, G.upg.shield);
  G.invulnT = 1.5;
  G.lastWarnSec = -1;
  G.timeout = false;
  $("level-num").textContent = "LEVEL " + (i + 1);
  $("level-name").textContent = L.name;
  $("level-goal").textContent = L.boss
    ? "Eat " + L.boss.hp + " gold stings to kill " + L.boss.name
    : "Collect " + L.food + " orbs before time runs out";
  G.state = "intro";
  G.introT = 2.2;
  showScreen("level-overlay");
  Music.play(i === LEVELS.length - 1 ? "boss" : "play");
  updateHUD();
}

function startGame() {
  G.score = 0;
  G.orbs = 0;
  G.maxLives = CFG.START_LIVES;
  G.lives = CFG.START_LIVES;
  G.upg = { cryo: 0, shield: 0, magnet: 0, time: 0, score: 0, life: 0, phase: 0 };
  G.particles = [];
  G.popups = [];
  startLevel(0);
}

// ---------- per-tick simulation ----------

function step() {
  playerStep();
  if (G.state !== "play") return;
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.acc++;
    if (e.acc >= e.every) {
      e.acc = 0;
      moveEnemy(e);
      if (e.type === "boss" && e.rageT > 0) moveEnemy(e);
    }
  }
  for (let n = 0; n < 4; n++) {
    const regular = G.orbsF.filter(o => !G.bossRef || o.kind !== "gold").length;
    if (regular >= CFG.MAX_ORBS) break;
    spawnOrb(rollOrbKind());
  }
}

function playerStep() {
  const s = G.snake;
  if (s.queue.length) {
    const d = s.queue.shift();
    if (!(d[0] === -s.dir[0] && d[1] === -s.dir[1])) s.dir = d;
  }
  const [hx, hy] = s.cells[0];
  const nx = hx + s.dir[0], ny = hy + s.dir[1];
  const orb = G.orbsF.find(o => o.x === nx && o.y === ny) || null;
  const pw = G.powerup && G.powerup.x === nx && G.powerup.y === ny ? G.powerup : null;
  const growing = orb ? (orb.kind === "toxin" ? CFG.TOXIN_GROW : 1) : 0;
  const body = s.cells.slice(0, s.cells.length - (growing ? 0 : 1));
  const hitSelf = body.some(c => c[0] === nx && c[1] === ny);
  const hitEnemy = G.enemies.some(e => !e.dead && e.cells.some(c => c[0] === nx && c[1] === ny));
  const hitWall = !inBounds(nx, ny) || isWall(nx, ny) || isSpike(nx, ny);
  const ghost = G.buffs.ghost > 0;
  const lethal = hitWall || (hitSelf && !ghost) || (hitEnemy && !ghost);
  if (lethal && G.invulnT <= 0) {
    if (G.shields > 0) {
      G.shields--;
      G.invulnT = 1.2;
      SFX.shieldBreak();
      addPopup(nx, ny, "BLOCKED", "#40d0ff");
      burst(nx, ny, "#40d0ff", 14);
      G.shake = Math.max(G.shake, 0.3);
      updateHUD();
    } else {
      die();
      return;
    }
  }
  s.cells.unshift([nx, ny]);
  if (growing) eatOrb(orb, nx, ny);
  else s.cells.pop();
  if (pw) collectPowerup(pw);
}

function eatOrb(o, x, y) {
  const idx = G.orbsF.indexOf(o);
  if (idx >= 0) G.orbsF.splice(idx, 1);
  G.combo = G.comboT > 0 ? Math.min(5, G.combo + 1) : 1;
  G.comboT = CFG.COMBO_WINDOW;
  const mult = (G.buffs.double > 0 ? 2 : 1) * (1 + 0.25 * G.upg.score) * G.combo;
  let pts, color;
  if (o.kind === "food") { pts = CFG.FOOD_PTS; color = "#40ff80"; SFX.eat(G.combo); }
  else if (o.kind === "gold") { pts = CFG.GOLD_PTS; color = "#ffd240"; SFX.gold(); }
  else { pts = CFG.TOXIN_PTS; color = "#c040ff"; SFX.toxin(); }
  pts = Math.round(pts * mult);
  G.score += pts;
  if (o.kind === "toxin") addPopup(x, y, "+4 LEN", "#c040ff");
  else addPopup(x, y, "+" + pts, color);
  burst(x, y, color, 10);
  if (o.kind !== "toxin") G.eaten++;
  if (o.kind === "gold" && G.bossRef) stingBoss(x, y);
  const L = LEVELS[G.level];
  if (!L.boss && G.eaten >= L.food) levelCleared();
  updateHUD();
}

function stingBoss(x, y) {
  const b = G.bossRef;
  if (!b || b.dead) return;
  b.hp--;
  G.boss.hp = Math.max(0, b.hp);
  b.rageT = 2.5;
  SFX.bossHit();
  G.shake = Math.max(G.shake, 0.4);
  burst(x, y, "#b060ff", 16);
  addPopup(x, y, "STING!", "#ffd240");
  if (b.hp <= 0) {
    b.dead = true;
    SFX.bossDie();
    G.shake = 1;
    b.cells.forEach(c => burst(c[0], c[1], "#b060ff", 12));
    G.score += 500;
    addPopup(12, 7, "+500", "#ffd240");
  }
  updateHUD();
  if (b.hp <= 0) levelCleared();
}

function collectPowerup(p) {
  G.powerup = null;
  SFX.powerup();
  burst(p.x, p.y, "#ffffff", 14);
  if (p.kind === "shield") {
    G.shields = Math.min(4, G.shields + 1);
    addPopup(p.x, p.y, "SHIELD +1", "#40d0ff");
  } else if (p.kind === "shrink") {
    const n = Math.min(5, G.snake.cells.length - CFG.START_LEN);
    G.snake.cells.splice(CFG.START_LEN, n);
    addPopup(p.x, p.y, "SHRINK", "#40ff80");
  } else {
    const def = POWERUPS.find(u => u.id === p.kind);
    G.buffs[p.kind] = Math.max(G.buffs[p.kind] || 0, def.dur);
    addPopup(p.x, p.y, def.name, "#ffffff");
  }
  updateHUD();
}

function die() {
  G.lives--;
  G.state = "dying";
  G.dyingT = 1.0;
  SFX.die();
  G.shake = 0.8;
  const [hx, hy] = G.snake.cells[0];
  burst(hx, hy, "#7dffc0", 30);
  G.combo = 1;
  G.comboT = 0;
  updateHUD();
}

function levelCleared() {
  if (G.state !== "play") return;
  const bonus = 200 * (G.level + 1) + Math.round(G.timeLeft) * 2;
  G.score += bonus;
  const orbGain = 8 + (G.level + 1) * 2;
  G.orbs += orbGain;
  G.state = "clear";
  G.clearT = 2.4;
  SFX.levelClear();
  Music.pause();
  $("clear-bonus").textContent = "Clear bonus +" + bonus + "   \u00B7   Orbs +" + orbGain;
  showScreen("clear-overlay");
  updateHUD();
}

// ---------- enemy AI ----------

function cellBlocked(x, y, self) {
  if (!inBounds(x, y) || isWall(x, y) || isSpike(x, y)) return true;
  if (self) {
    const cells = self.cells;
    for (let i = 0; i < cells.length - 1; i++) {
      if (cells[i][0] === x && cells[i][1] === y) return true;
    }
  }
  return false;
}

function bfs(sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const startK = key(sx, sy);
  const prev = new Map([[startK, null]]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      const k = key(nx, ny);
      if (!inBounds(nx, ny) || isWall(nx, ny) || isSpike(nx, ny) || prev.has(k)) continue;
      prev.set(k, key(x, y));
      q.push([nx, ny]);
    }
  }
  const tk = key(tx, ty);
  if (!prev.has(tk)) return null;
  const path = [];
  let cur = tk;
  while (cur !== startK) {
    const [cx, cy] = cur.split(",").map(Number);
    path.unshift([cx, cy]);
    cur = prev.get(cur);
  }
  return path;
}

const ALL_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function otherDirs(d) {
  return ALL_DIRS.filter(x => !(x[0] === -d[0] && x[1] === -d[1]));
}

function turn90(d, side) { return [d[1] * side, -d[0] * side]; }

function fallbackDir(e) {
  const h = e.cells[0];
  const cands = ALL_DIRS.slice().sort(() => Math.random() - 0.5);
  for (const d of cands) {
    if (!cellBlocked(h[0] + d[0], h[1] + d[1], e)) return d;
  }
  return e.dir;
}

function moveEnemy(e) {
  const h = e.cells[0];
  let dir = e.dir;
  if (e.type === "chaser" || e.type === "boss") {
    if (--e.repath <= 0) {
      const ph = G.snake.cells[0];
      e.path = bfs(h[0], h[1], ph[0], ph[1]);
      e.repath = e.type === "boss" ? (e.rageT > 0 ? 2 : 10) : 6;
    }
    if (e.path && e.path.length) {
      const n = e.path.shift();
      dir = [n[0] - h[0], n[1] - h[1]];
    } else {
      dir = fallbackDir(e);
    }
  } else if (e.type === "weaver") {
    if (--e.turnTimer <= 0) {
      dir = turn90(dir, e.turnSide);
      e.turnTimer = 6 + ((Math.random() * 8) | 0);
      e.turnSide = -e.turnSide;
    }
  }
  const cands = [dir].concat(otherDirs(dir));
  let moved = false;
  for (const d of cands) {
    const nx = h[0] + d[0], ny = h[1] + d[1];
    if (!cellBlocked(nx, ny, e)) {
      e.dir = d;
      e.cells.unshift([nx, ny]);
      e.cells.pop();
      moved = true;
      break;
    }
  }
  if (!moved) e.dir = [-dir[0], -dir[1]];
}

// ---------- end states ----------

function renderScoreList(el) {
  const list = HighScores.load();
  el.innerHTML = list.map((s, i) =>
    `<li><span>${i + 1}. ${s.name}</span><span>${s.score}</span></li>`).join("");
}

function victory() {
  const bonus = G.lives * 100;
  G.score += bonus;
  G.state = "win";
  Music.stop();
  SFX.win();
  $("win-final-score").textContent = G.score;
  $("win-bonus").textContent = "Life bonus: +" + bonus;
  $("win-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("win-score-list"));
  showScreen("win");
  updateHUD();
}

function gameOver() {
  G.state = "over";
  Music.stop();
  SFX.over();
  if (G.score > G.best) G.best = G.score;
  $("final-score").textContent = G.score;
  $("score-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("score-list"));
  showScreen("over");
  updateHUD();
}

// ---------- shop ----------

function shopCost(it) { return it.cost + it.per * G.upg[it.id]; }

function buildShop() {
  $("gems-display").textContent = G.orbs;
  const box = $("shop-items");
  box.innerHTML = "";
  for (const it of SHOP) {
    const lvl = G.upg[it.id];
    const maxed = lvl >= it.max;
    const cost = shopCost(it);
    const div = document.createElement("div");
    div.className = "shop-item";
    div.innerHTML =
      `<span class="shop-icon">${it.icon}</span>` +
      `<span class="shop-name">${it.name}${it.max < 99 ? " " + lvl + "/" + it.max : ""}</span>` +
      `<span class="shop-desc">${it.desc}</span>` +
      `<button class="shop-btn" ${maxed || G.orbs < cost ? "disabled" : ""}>${maxed ? "MAX" : cost + " \u25C8"}</button>`;
    div.querySelector("button").addEventListener("click", () => buyUpgrade(it));
    box.appendChild(div);
  }
}

function buyUpgrade(it) {
  const lvl = G.upg[it.id];
  if (lvl >= it.max) { SFX.deny(); return; }
  const cost = shopCost(it);
  if (G.orbs < cost) { SFX.deny(); return; }
  G.orbs -= cost;
  G.upg[it.id]++;
  SFX.buy();
  if (it.id === "life") {
    G.maxLives = Math.min(CFG.MAX_LIVES, G.maxLives + 1);
    G.lives = Math.min(CFG.MAX_LIVES, G.lives + 1);
  }
  buildShop();
  updateHUD();
}

function openShop() {
  G.state = "shop";
  $("clear-overlay").style.display = "none";
  buildShop();
  $("shop-overlay").style.display = "flex";
}

function toMenu() {
  G.state = "menu";
  G.snake = { cells: [], dir: [1, 0], queue: [] };
  G.enemies = [];
  G.orbsF = [];
  G.powerup = null;
  G.boss = null;
  G.bossRef = null;
  G.walls = [];
  G.spikes = [];
  G.wallSet = new Set();
  G.spikeSet = new Set();
  G.particles = [];
  G.popups = [];
  $("shop-overlay").style.display = "none";
  showScreen("menu");
  renderScoreList($("menu-highscores"));
  Music.play("menu");
  updateHUD();
}

// ---------- screens ----------

const SCREENS = ["menu", "level-overlay", "pause-overlay", "clear-overlay", "over", "win"];

function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
}

// ---------- HUD ----------

const hudCache = {};
function setTxt(id, v) {
  if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; }
}

function updateHUD() {
  const hudEl = $("hud");
  if (G.state === "menu") { if (!hudEl.classList.contains("hidden")) hudEl.classList.add("hidden"); }
  else { if (hudEl.classList.contains("hidden")) hudEl.classList.remove("hidden"); }
  setTxt("score", String(G.score));
  setTxt("best", String(Math.max(G.best, G.score)));
  const L = LEVELS[G.level] || LEVELS[0];
  const goal = L.boss && G.boss
    ? "BOSS " + G.boss.hp + "/" + G.boss.maxHp
    : "ORBS " + G.eaten + "/" + L.food;
  setTxt("goal", goal);
  const t = Math.max(0, Math.ceil(G.timeLeft));
  setTxt("timer", Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"));
  const tel = $("timer");
  if (tel.style.color !== (G.timeLeft <= 10 && G.state === "play" ? "#ff4455" : "")) tel.style.color = G.timeLeft <= 10 && G.state === "play" ? "#ff4455" : "";
  setTxt("gems", String(G.orbs));
  setTxt("lives", "\u2665".repeat(Math.max(0, G.lives)));
  setTxt("shields", G.shields > 0 ? "\u{1F6E1}\uFE0F\u00D7" + G.shields : "");
  setTxt("level-display", "LVL " + (G.level + 1) + " \u00B7 " + (L ? L.name : ""));
  const comboEl = $("combo");
  if (G.combo > 1 && G.comboT > 0 && G.state === "play") {
    comboEl.textContent = "\u00D7" + G.combo;
    comboEl.style.opacity = 1;
  } else comboEl.style.opacity = 0.25;
  let buffs = "";
  for (const k of ["ghost", "slow", "double"]) {
    if (G.buffs[k] > 0) {
      const def = POWERUPS.find(p => p.id === k);
      buffs += `<span class="buff">${def.icon} ${Math.ceil(G.buffs[k])}s</span>`;
    }
  }
  const bEl = $("buffs");
  if (bEl.innerHTML !== buffs) bEl.innerHTML = buffs;
  const bb = $("boss-bar");
  if (G.bossRef && !G.bossRef.dead && G.state !== "menu") {
    bb.style.display = "block";
    $("boss-name").textContent = G.boss.name;
    $("boss-hp-bar").style.width = (100 * Math.max(0, G.boss.hp) / G.boss.maxHp) + "%";
  } else bb.style.display = "none";
}

// ---------- per-frame update ----------

function update(dt) {
  G.shake = Math.max(0, G.shake - dt * 2);
  updateParticles(dt);
  updatePopups(dt);
  if (G.bossRef) G.bossRef.rageT = Math.max(0, G.bossRef.rageT - dt);

  if (G.state === "intro") {
    G.introT -= dt;
    if (G.introT <= 0) { G.state = "play"; showScreen(null); }
  } else if (G.state === "play") {
    G.invulnT = Math.max(0, G.invulnT - dt);
    G.comboT = Math.max(0, G.comboT - dt);
    if (G.comboT === 0 && G.combo > 1) G.combo = 1;
    for (const k of ["ghost", "slow", "double"]) G.buffs[k] = Math.max(0, G.buffs[k] - dt);

    G.powerupT -= dt;
    if (G.powerupT <= 0) {
      G.powerupT = CFG.POWERUP_EVERY[0] + Math.random() * (CFG.POWERUP_EVERY[1] - CFG.POWERUP_EVERY[0]);
      if (!G.powerup) spawnPowerup();
    }
    if (G.powerup) {
      G.powerup.t -= dt;
      if (G.powerup.t <= 0) G.powerup = null;
    }
    if (G.bossRef) {
      G.bossGoldT -= dt;
      if (G.bossGoldT <= 0) {
        G.bossGoldT = CFG.GOLD_EVERY;
        const golds = G.orbsF.filter(o => o.kind === "gold").length;
        if (golds < CFG.GOLD_MAX) spawnOrb("gold");
      }
    }
    if (G.upg.magnet > 0) {
      const range = 2 + G.upg.magnet;
      const h = G.snake.cells[0];
      for (let i = G.orbsF.length - 1; i >= 0; i--) {
        const o = G.orbsF[i];
        if (manhattan(h, [o.x, o.y]) <= range) {
          const eaten = G.orbsF.splice(i, 1)[0];
          eatOrb(eaten, o.x, o.y);
        }
      }
      if (G.powerup && manhattan(h, [G.powerup.x, G.powerup.y]) <= range + 1) collectPowerup(G.powerup);
    }

    G.timeLeft -= dt;
    if (G.timeLeft <= 10 && G.timeLeft > 0) {
      const s = Math.ceil(G.timeLeft);
      if (s !== G.lastWarnSec) { G.lastWarnSec = s; SFX.warn(); }
    }
    if (G.timeLeft <= 0 && G.state === "play") {
      G.lives--;
      G.timeout = true;
      G.state = "dying";
      G.dyingT = 1.0;
      SFX.die();
      G.shake = 0.6;
      updateHUD();
    }

    const stepMs = G.tickMs * (G.buffs.slow > 0 ? 1.5 : 1);
    G.tickAcc += dt * 1000;
    let guard = 0;
    while (G.tickAcc >= stepMs && G.state === "play" && guard++ < 4) {
      G.tickAcc -= stepMs;
      step();
    }
  } else if (G.state === "dying") {
    G.dyingT -= dt;
    if (G.dyingT <= 0) {
      if (G.lives <= 0) gameOver();
      else if (G.timeout) { G.timeout = false; startLevel(G.level); }
      else { respawn(); G.state = "play"; G.invulnT = 1.5; }
    }
  } else if (G.state === "clear") {
    G.clearT -= dt;
    if (G.clearT <= 0) {
      if (G.level >= LEVELS.length - 1) victory();
      else openShop();
    }
  }
  updateHUD();
}

// ---------- input ----------

const DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

function pushDir(d) {
  if (G.state !== "play" && G.state !== "intro") return;
  const q = G.snake.queue;
  const last = q.length ? q[q.length - 1] : G.snake.dir;
  if (d[0] === -last[0] && d[1] === -last[1]) return; // no 180
  if (d[0] === last[0] && d[1] === last[1]) return;   // no repeat
  q.push(d);
  if (q.length > 3) q.shift();
}

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

function togglePause() {
  if (G.state === "play") {
    G.state = "pause";
    Music.pause();
    showScreen("pause-overlay");
  } else if (G.state === "pause") {
    G.state = "play";
    showScreen(null);
    Music.play(G.level === LEVELS.length - 1 ? "boss" : "play");
  }
}

window.addEventListener("keydown", (ev) => {
  if (ev.code === "KeyM") { toggleMute(); return; }
  if (ev.code === "KeyP" || ev.code === "Escape") { togglePause(); return; }
  const d = DIRS[ev.code];
  if (d) {
    ev.preventDefault();
    pushDir(d);
  }
});

let touchStart = null;
canvas.addEventListener("touchstart", (ev) => {
  touchStart = [ev.touches[0].clientX, ev.touches[0].clientY];
  ev.preventDefault();
}, { passive: false });
canvas.addEventListener("touchend", (ev) => {
  if (!touchStart) return;
  const dx = ev.changedTouches[0].clientX - touchStart[0];
  const dy = ev.changedTouches[0].clientY - touchStart[1];
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  pushDir(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
  ev.preventDefault();
}, { passive: false });

// ---------- buttons ----------

$("start-btn").addEventListener("click", () => {
  Audio.init();
  Music.init();
  SFX.click();
  startGame();
});
$("resume-btn").addEventListener("click", togglePause);
$("menu-btn").addEventListener("click", toMenu);
$("menu-btn-over").addEventListener("click", toMenu);
$("menu-btn-win").addEventListener("click", toMenu);
$("over-retry").addEventListener("click", () => { SFX.click(); startGame(); });
$("win-retry").addEventListener("click", () => { SFX.click(); startGame(); });
$("continue-btn").addEventListener("click", () => {
  SFX.click();
  $("shop-overlay").style.display = "none";
  startLevel(G.level + 1);
});
$("mute-btn").addEventListener("click", () => { Audio.init(); toggleMute(); });

function submitScore(formId, listId) {
  $(formId).addEventListener("submit", (ev) => {
    ev.preventDefault();
    const input = $(formId + "-name");
    const name = (input.value || "AAA").toUpperCase().replace(/[^A-Z]/g, "").padEnd(3, "A").slice(0, 3);
    const score = parseInt($(formId === "score-entry" ? "final-score" : "win-final-score").textContent, 10) || 0;
    HighScores.add(name, score);
    G.best = Math.max(G.best, score);
    renderScoreList($(listId));
    $(formId).style.display = "none";
  });
}
submitScore("score-entry", "score-list");
submitScore("win-entry", "win-score-list");

// ---------- boot ----------

initCanvas();
window.addEventListener("resize", initCanvas);
renderScoreList($("menu-highscores"));
showScreen("menu");
Music.play("menu");

let lastT = 0;
function frame(t) {
  const dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016);
  lastT = t;
  update(dt);
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
