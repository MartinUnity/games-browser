// NEON BOMBER - game19
// State, update loop, grid movement, bombs, blasts, enemy AI, boss, input, UI wiring

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

const COLS = CFG.COLS, ROWS = CFG.ROWS, CELL = CFG.CELL;
const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const DIR_LIST = [DIRS.up, DIRS.down, DIRS.left, DIRS.right];
const OPPOSITE = { up: "down", down: "up", left: "right", right: "left" };
const KEY_DIR = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
};

let tiles = null;      // Uint8Array of TILE codes
let bombs = [];        // { x, y, fuse, power, chain, dead }
let blasts = [];       // { x, y, t, life, kind, chain }
let enemies = [];      // grid walkers
let powerups = [];     // { x, y, kind }
let portal = null;     // { x, y, revealed, open }
let boss = null;       // final grid only

const P = {
  x: 1, y: 1,
  fromX: 1, fromY: 1, toX: 1, toY: 1,
  moveT: 0, moving: false, dir: "down",
  bombs: 1, fire: 1, speed: 1,
  shield: 0, invuln: 0, alive: true,
};

const G = {
  state: "menu",
  paused: false,
  gridIdx: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.LIVES,
  extraLifeGiven: false,
  muted: false,
  t: 0,
  elapsed: 0,
  introT: 0,
  deathT: 0,
  clearT: 0,
  shake: 0,
  bestChain: 0,
  crates: 0,
  popups: [],
  parts: [],
};

const SCREENS = ["menu", "intro-overlay", "pause-overlay", "over", "win"];
const heldDirs = [];

function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
}

function idx(x, y) { return y * COLS + x; }
function cellCX(x) { return CFG.BOARD_X + x * CELL + CELL / 2; }
function cellCY(y) { return CFG.BOARD_Y + y * CELL + CELL / 2; }
function grid() { return GRIDS[G.gridIdx]; }
function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}
function playerPX() { return cellCX(P.x); }
function playerPY() { return cellCY(P.y); }
function enemyPX(e) { return cellCX(e.x); }
function enemyPY(e) { return cellCY(e.y); }

function addPopup(x, y, txt, color) {
  G.popups.push({ x, y, txt, color, t: 1.0, life: 1.0 });
}

function addPart(x, y, color, size) {
  G.parts.push({
    x, y,
    vx: (Math.random() - 0.5) * 220,
    vy: (Math.random() - 0.5) * 220 - 30,
    t: 0.55, life: 0.55, color,
    size: size || 4,
  });
}

function burst(x, y, color, n, size) {
  for (let i = 0; i < n; i++) addPart(x, y, color, size);
}

function addScore(pts, x, y, color) {
  G.score += pts;
  if (x !== undefined) addPopup(x, y, "+" + pts, color);
  if (G.score > G.best) G.best = G.score;
  if (!G.extraLifeGiven && G.score >= CFG.EXTRA_LIFE_AT) {
    G.extraLifeGiven = true;
    G.lives = Math.min(CFG.MAX_LIVES, G.lives + 1);
    SFX.extraLife();
    addPopup(CFG.W / 2, CFG.H / 2 - 40, "EXTRA LIFE!", "#ffd44d");
  }
}

// ---------- grid construction ----------

function seededRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

function shuffle(list, rnd) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

// The arena is seeded per grid, so a retry after dying rebuilds the same
// layout you were learning. Border and even/even pillars are hard walls.
function buildGrid(gi) {
  const L = GRIDS[gi];
  const rnd = seededRand(9001 + gi * 733);
  tiles = new Uint8Array(COLS * ROWS);
  bombs = [];
  blasts = [];
  enemies = [];
  powerups = [];
  boss = null;

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) tiles[idx(x, y)] = TILE.HARD;
      else if (x % 2 === 0 && y % 2 === 0) tiles[idx(x, y)] = TILE.HARD;
    }
  }

  // keep the spawn corner open so the bomber never starts boxed in
  const spawnSafe = (x, y) => (x <= 2 && y <= 2) || (x === 3 && y === 1) || (x === 1 && y === 3);
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (tiles[idx(x, y)] !== TILE.EMPTY) continue;
      if (spawnSafe(x, y)) continue;
      if (rnd() < L.density) tiles[idx(x, y)] = TILE.SOFT;
    }
  }

  // the exit hides under a crate far from the spawn
  const soft = [];
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (tiles[idx(x, y)] !== TILE.SOFT) continue;
      soft.push({ x, y, d: Math.abs(x - 1) + Math.abs(y - 1) });
    }
  }
  soft.sort((a, b) => b.d - a.d);
  const far = soft.filter((c) => c.d >= 8);
  const pool = far.length ? far : soft;
  if (pool.length) {
    const pick = pool[Math.floor(rnd() * pool.length)];
    portal = { x: pick.x, y: pick.y, revealed: false, open: false };
  } else {
    // no crates at all (shouldn't happen) — drop the exit on open floor
    portal = { x: COLS - 2, y: ROWS - 2, revealed: true, open: false };
  }

  // hostiles start well away from the spawn corner
  const spots = [];
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (tiles[idx(x, y)] !== TILE.EMPTY) continue;
      if (x === portal.x && y === portal.y) continue;
      if (Math.abs(x - 1) + Math.abs(y - 1) < 6) continue;
      spots.push({ x, y });
    }
  }
  shuffle(spots, rnd);
  for (const type of Object.keys(L.enemies)) {
    for (let i = 0; i < L.enemies[type]; i++) {
      const s = spots.pop();
      if (!s) break;
      enemies.push(makeEnemy(type, s.x, s.y));
    }
  }

  if (L.boss) {
    boss = {
      x: cellCX(COLS - 2), y: cellCY(ROWS - 2),
      hp: 12, maxHp: 12, r: 30,
      hurtT: 0, spawnT: 5, dead: false,
    };
  }
}

function makeEnemy(type, x, y) {
  const T = ENEMY_TYPES[type];
  return {
    type, x, y,
    fromX: x, fromY: y, toX: x, toY: y,
    moveT: 0, moving: false, dir: "down", alive: true,
    dur: T.speed / grid().speed,
    wait: 0.15 + Math.random() * 0.35,
  };
}

function resetPlayer() {
  P.x = 1; P.y = 1;
  P.fromX = 1; P.fromY = 1; P.toX = 1; P.toY = 1;
  P.moveT = 0; P.moving = false; P.dir = "down";
  P.bombs = 1; P.fire = 1; P.speed = 1;
  P.shield = 0; P.invuln = 0; P.alive = true;
}

// ---------- bombs and blasts ----------

function bombAt(x, y) {
  for (const b of bombs) if (!b.dead && b.x === x && b.y === y) return b;
  return null;
}

function canEnter(cx, cy, fromX, fromY) {
  if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return false;
  if (tiles[idx(cx, cy)] !== TILE.EMPTY) return false;
  const b = bombAt(cx, cy);
  // you may always step off the bomb you are standing on
  if (b && !(cx === fromX && cy === fromY)) return false;
  return true;
}

function placeBomb() {
  if (G.state !== "playing" || !P.alive) return;
  const cx = Math.round(P.x), cy = Math.round(P.y);
  if (bombAt(cx, cy)) { SFX.deny(); return; }
  if (bombs.length >= P.bombs) { SFX.deny(); return; }
  bombs.push({ x: cx, y: cy, fuse: CFG.FUSE, power: P.fire, chain: 0, dead: false });
  SFX.place();
}

function destroySoft(x, y, chain) {
  tiles[idx(x, y)] = TILE.EMPTY;
  addScore(10 * (1 + chain), cellCX(x), cellCY(y), "#8b83a8");
  burst(cellCX(x), cellCY(y), "#9d4dff", 7, 5);
  SFX.crate();
  if (portal && portal.x === x && portal.y === y) {
    portal.revealed = true;
    SFX.portal();
    addPopup(cellCX(x), cellCY(y) - 18, "EXIT FOUND", "#3dff8f");
    checkPortal(); // the grid may already be clear — open it right away
    return;
  }
  if (Math.random() < CFG.POWERUP_CHANCE) {
    const kind = POWERUP_BAG[Math.floor(Math.random() * POWERUP_BAG.length)];
    powerups.push({ x, y, kind });
  }
}

function explode(bomb, chain) {
  bomb.dead = true;
  const cells = [{ x: bomb.x, y: bomb.y, kind: "center" }];

  for (const d of DIR_LIST) {
    for (let r = 1; r <= bomb.power; r++) {
      const cx = bomb.x + d.x * r, cy = bomb.y + d.y * r;
      if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) break;
      const t = tiles[idx(cx, cy)];
      if (t === TILE.HARD) break;
      if (t === TILE.SOFT) {
        cells.push({ x: cx, y: cy, kind: "end" });
        break;
      }
      cells.push({ x: cx, y: cy, kind: r === bomb.power ? "end" : "arm" });
      const other = bombAt(cx, cy);
      if (other && !other.dead) {
        other.chain = Math.max(other.chain, chain + 1);
        other.fuse = Math.min(other.fuse, 0.07);
      }
    }
  }

  for (const c of cells) {
    blasts.push({ x: c.x, y: c.y, t: CFG.BLAST_TIME, life: CFG.BLAST_TIME, kind: c.kind, chain });
  }
  // crates go after the cell list is built, so a crate still stops the arm
  for (const c of cells) {
    if (tiles[idx(c.x, c.y)] === TILE.SOFT) destroySoft(c.x, c.y, chain);
  }

  G.shake = Math.max(G.shake, 0.35 + chain * 0.12);
  if (chain > 0) {
    G.bestChain = Math.max(G.bestChain, chain + 1);
    addPopup(cellCX(bomb.x), cellCY(bomb.y) - 20, "CHAIN x" + (chain + 1), "#ff9d40");
    SFX.chain();
  } else {
    SFX.boom();
  }
}

function updateBombs(dt) {
  for (const b of bombs) {
    if (b.dead) continue;
    b.fuse -= dt;
    if (b.fuse <= 0) explode(b, b.chain);
  }
  bombs = bombs.filter((b) => !b.dead);
}

function updateBlasts(dt) {
  for (const b of blasts) b.t -= dt;
  blasts = blasts.filter((b) => b.t > 0);
  if (G.state !== "playing") return;

  if (P.alive && P.invuln <= 0) {
    for (const b of blasts) {
      if (dist2(playerPX(), playerPY(), cellCX(b.x), cellCY(b.y)) < (CELL * 0.42) ** 2) {
        hitPlayer();
        break;
      }
    }
  }

  for (const e of enemies) {
    if (!e.alive) continue;
    for (const b of blasts) {
      if (dist2(enemyPX(e), enemyPY(e), cellCX(b.x), cellCY(b.y)) < (CELL * 0.45) ** 2) {
        killEnemy(e, b.chain);
        break;
      }
    }
  }

  if (boss && !boss.dead) {
    boss.hurtT = Math.max(0, boss.hurtT - dt);
    for (const b of blasts) {
      if (boss.hurtT > 0) break;
      if (dist2(boss.x, boss.y, cellCX(b.x), cellCY(b.y)) < (boss.r + CELL * 0.3) ** 2) {
        damageBoss(1);
        boss.hurtT = 0.3;
      }
    }
  }
}

function killEnemy(e, chain) {
  e.alive = false;
  const T = ENEMY_TYPES[e.type];
  addScore(T.score * (1 + chain), enemyPX(e), enemyPY(e) - 10, T.color);
  burst(enemyPX(e), enemyPY(e), T.color, 12, 5);
  SFX.boom();
  checkPortal();
}

function hitPlayer() {
  if (!P.alive) return;
  if (P.shield > 0) {
    P.shield = 0;
    P.invuln = 1.6;
    SFX.shield();
    addPopup(playerPX(), playerPY() - 22, "SHIELD DOWN", "#4dd8ff");
    return;
  }
  startDeath();
}

// ---------- player ----------

function heldDir() {
  return heldDirs.length ? heldDirs[heldDirs.length - 1] : null;
}

function onEnterCell(x, y) {
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    if (p.x !== x || p.y !== y) continue;
    applyPowerup(p.kind);
    powerups.splice(i, 1);
  }
  if (portal && portal.open && portal.x === x && portal.y === y) startClear();
}

function applyPowerup(kind) {
  const def = POWERUPS[kind];
  if (kind === "bomb") P.bombs = Math.min(CFG.MAX_BOMBS, P.bombs + 1);
  else if (kind === "fire") P.fire = Math.min(CFG.MAX_FIRE, P.fire + 1);
  else if (kind === "speed") P.speed = Math.min(CFG.MAX_SPEED, P.speed + 0.18);
  else if (kind === "life") G.lives = Math.min(CFG.MAX_LIVES, G.lives + 1);
  else if (kind === "shield") P.shield = 12;
  addScore(50, playerPX(), playerPY() - 18, def.color);
  addPopup(playerPX(), playerPY() - 34, def.label, def.color);
  burst(playerPX(), playerPY(), def.color, 10, 4);
  SFX.pickup();
}

function updatePlayer(dt) {
  if (!P.alive) return;
  P.invuln = Math.max(0, P.invuln - dt);
  P.shield = Math.max(0, P.shield - dt);

  if (P.moving) {
    P.moveT += dt;
    const dur = CFG.MOVE_TIME / P.speed;
    const k = Math.min(1, P.moveT / dur);
    P.x = P.fromX + (P.toX - P.fromX) * k;
    P.y = P.fromY + (P.toY - P.fromY) * k;
    if (k >= 1) {
      P.moving = false;
      P.x = P.toX; P.y = P.toY;
      P.fromX = P.toX; P.fromY = P.toY;
      onEnterCell(P.toX, P.toY);
    }
    return;
  }

  const d = heldDir();
  if (!d) return;
  P.dir = d;
  const nx = P.fromX + DIRS[d].x, ny = P.fromY + DIRS[d].y;
  if (!canEnter(nx, ny, P.fromX, P.fromY)) return;
  P.toX = nx; P.toY = ny;
  P.moveT = 0;
  P.moving = true;
}

// ---------- enemies ----------

function enemyCanEnter(e, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const t = tiles[idx(x, y)];
  if (t === TILE.HARD) return false;
  if (t === TILE.SOFT && !ENEMY_TYPES[e.type].passSoft) return false;
  if (bombAt(x, y)) return false;
  return true;
}

// first step of the shortest path from (sx,sy) to (tx,ty), or null
function bfsStep(sx, sy, tx, ty, passSoft) {
  if (sx === tx && sy === ty) return null;
  const start = sy * COLS + sx;
  const prev = new Int16Array(COLS * ROWS).fill(-1);
  const seen = new Uint8Array(COLS * ROWS);
  const q = [start];
  seen[start] = 1;
  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    const cx = cur % COLS, cy = (cur - cx) / COLS;
    if (cx === tx && cy === ty) {
      let node = cur;
      while (prev[node] !== -1 && prev[node] !== start) node = prev[node];
      if (prev[node] === -1) return null;
      return { x: node % COLS, y: Math.floor(node / COLS) };
    }
    for (const d of DIR_LIST) {
      const nx = cx + d.x, ny = cy + d.y;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx;
      if (seen[ni]) continue;
      const t = tiles[ni];
      if (t === TILE.HARD) continue;
      if (t === TILE.SOFT && !passSoft) continue;
      if (bombAt(nx, ny)) continue;
      seen[ni] = 1;
      prev[ni] = cur;
      q.push(ni);
    }
  }
  return null;
}

function chooseStep(e) {
  const T = ENEMY_TYPES[e.type];
  if (T.chase) {
    const step = bfsStep(e.fromX, e.fromY, Math.round(P.x), Math.round(P.y), T.passSoft);
    if (step) return step;
  }
  const opts = [];
  for (const name of Object.keys(DIRS)) {
    const d = DIRS[name];
    const nx = e.fromX + d.x, ny = e.fromY + d.y;
    if (!enemyCanEnter(e, nx, ny)) continue;
    opts.push({ x: nx, y: ny, name });
  }
  if (!opts.length) return null;
  const forward = opts.filter((o) => o.name !== OPPOSITE[e.dir]);
  const pool = forward.length ? forward : opts;
  return pool[Math.floor(Math.random() * pool.length)];
}

function updateEnemies(dt) {
  for (const e of enemies) {
    if (!e.alive) continue;
    if (e.moving) {
      e.moveT += dt;
      const k = Math.min(1, e.moveT / e.dur);
      e.x = e.fromX + (e.toX - e.fromX) * k;
      e.y = e.fromY + (e.toY - e.fromY) * k;
      if (k >= 1) {
        e.moving = false;
        e.x = e.toX; e.y = e.toY;
        e.fromX = e.toX; e.fromY = e.toY;
        e.wait = 0.02;
      }
      continue;
    }
    e.wait -= dt;
    if (e.wait > 0) continue;
    const step = chooseStep(e);
    if (!step) { e.wait = 0.25; continue; }
    e.dir = step.name || "down";
    e.toX = step.x; e.toY = step.y;
    e.moveT = 0;
    e.moving = true;
  }
}

function checkContact() {
  if (!P.alive || P.invuln > 0) return;
  const px = playerPX(), py = playerPY();
  for (const e of enemies) {
    if (!e.alive) continue;
    if (dist2(px, py, enemyPX(e), enemyPY(e)) < (CELL * 0.55) ** 2) {
      hitPlayer();
      return;
    }
  }
}

// ---------- boss ----------

function updateBoss(dt) {
  if (!boss || boss.dead) return;
  boss.hurtT = Math.max(0, boss.hurtT - dt);
  const px = playerPX(), py = playerPY();
  const dx = px - boss.x, dy = py - boss.y;
  const d = Math.hypot(dx, dy) || 1;
  const sp = 54 + G.gridIdx * 4;
  boss.x += (dx / d) * sp * dt;
  boss.y += (dy / d) * sp * dt;
  boss.x = Math.max(CFG.BOARD_X + boss.r, Math.min(CFG.BOARD_X + COLS * CELL - boss.r, boss.x));
  boss.y = Math.max(CFG.BOARD_Y + boss.r, Math.min(CFG.BOARD_Y + ROWS * CELL - boss.r, boss.y));

  if (P.alive && P.invuln <= 0 && Math.hypot(px - boss.x, py - boss.y) < boss.r + CELL * 0.3) hitPlayer();

  boss.spawnT -= dt;
  if (boss.spawnT <= 0) {
    boss.spawnT = 6.5;
    spawnMinion();
  }
}

function spawnMinion() {
  const spots = [];
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (tiles[idx(x, y)] !== TILE.EMPTY) continue;
      if (bombAt(x, y)) continue;
      if (Math.abs(x - P.x) + Math.abs(y - P.y) < 4) continue;
      spots.push({ x, y });
    }
  }
  if (!spots.length) return;
  const s = spots[Math.floor(Math.random() * spots.length)];
  const type = Math.random() < 0.5 ? "drifter" : "hunter";
  enemies.push(makeEnemy(type, s.x, s.y));
  burst(cellCX(s.x), cellCY(s.y), ENEMY_TYPES[type].color, 8, 4);
  addPopup(cellCX(s.x), cellCY(s.y) - 16, "SPAWN", "#ff4d88");
}

function damageBoss(n) {
  if (!boss || boss.dead) return;
  boss.hp -= n;
  boss.hurtT = 0.3;
  SFX.bossHit();
  burst(boss.x, boss.y, "#ffd44d", 6, 4);
  if (boss.hp > 0) return;
  boss.dead = true;
  G.shake = 1;
  addScore(3000, boss.x, boss.y - 30, "#ff4d88");
  addPopup(boss.x, boss.y - 54, "CORE WARDEN DOWN", "#ffd44d");
  burst(boss.x, boss.y, "#ff4d88", 40, 6);
  burst(boss.x, boss.y, "#ffd44d", 24, 5);
  SFX.bossDie();
  checkPortal();
}

// ---------- flow ----------

function checkPortal() {
  if (!portal || !portal.revealed || portal.open) return;
  if (enemies.some((e) => e.alive)) return;
  if (boss && !boss.dead) return;
  portal.open = true;
  SFX.portal();
  addPopup(cellCX(portal.x), cellCY(portal.y) - 20, "EXIT OPEN", "#3dff8f");
}

function startDeath() {
  P.alive = false;
  G.state = "dying";
  G.deathT = 1.5;
  G.shake = 0.9;
  burst(playerPX(), playerPY(), "#4dd8ff", 26, 6);
  burst(playerPX(), playerPY(), "#ff4d88", 14, 5);
  SFX.die();
}

function startClear() {
  const L = grid();
  const bonus = Math.max(0, Math.round(L.par - G.elapsed)) * 10;
  addScore(1000 + bonus, cellCX(COLS / 2), cellCY(ROWS / 2), "#ffd44d");
  addPopup(cellCX(COLS / 2), cellCY(ROWS / 2) - 26, "GRID CLEARED", "#3dff8f");
  SFX.exit();
  G.state = "clear";
  G.clearT = 2.0;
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
  addScore(5000, CFG.W / 2, CFG.H / 2 - 40, "#ffd44d");
  SFX.win();
  Music.play("menu");
  $("win-final").textContent = G.score;
  renderScoreList("win-list");
  showScoreForm("win");
  showScreen("win");
}

function startIntro() {
  G.state = "intro";
  G.introT = 2.2;
  showScreen("intro-overlay");
  $("intro-title").textContent = "GRID " + (G.gridIdx + 1);
  $("intro-name").textContent = GRIDS[G.gridIdx].name;
  $("intro-quirks").textContent = quirksOf(GRIDS[G.gridIdx]);
}

function startGrid(gi) {
  G.gridIdx = gi;
  buildGrid(gi);
  resetPlayer();
  G.elapsed = 0;
  G.bestChain = 0;
  G.popups = [];
  G.parts = [];
  Music.play(GRIDS[gi].boss ? "boss" : "gameplay");
  startIntro();
}

function respawn() {
  buildGrid(G.gridIdx);
  resetPlayer();
  P.invuln = CFG.INVULN;
  G.state = "playing";
  showScreen(null);
}

// ---------- update loop ----------

function update(dt) {
  G.t += dt;
  G.shake = Math.max(0, G.shake - dt * 2);

  if (G.paused) return;

  if (G.state === "intro") {
    G.introT -= dt;
    $("intro-count").textContent = G.introT > 0.7 ? String(Math.max(1, Math.ceil(G.introT))) : "GO!";
    if (G.introT <= 0) {
      G.state = "playing";
      showScreen(null);
    }
    return;
  }

  if (G.state === "dying") {
    G.deathT -= dt;
    if (G.deathT <= 0) {
      G.lives--;
      if (G.lives <= 0) gameOver();
      else respawn();
    }
    return;
  }

  if (G.state === "clear") {
    G.clearT -= dt;
    if (G.clearT <= 0) {
      if (G.gridIdx + 1 >= GRIDS.length) winGame();
      else startGrid(G.gridIdx + 1);
    }
    return;
  }

  if (G.state !== "playing") return;

  G.elapsed += dt;
  updatePlayer(dt);
  updateEnemies(dt);
  updateBombs(dt);
  updateBlasts(dt);
  updateBoss(dt);
  checkContact();

  if (portal && portal.open && P.alive && !P.moving &&
      Math.round(P.x) === portal.x && Math.round(P.y) === portal.y) {
    startClear();
  }
}

function updateEffects(dt) {
  for (const p of G.popups) p.t -= dt;
  G.popups = G.popups.filter((p) => p.t > 0);
  for (const p of G.parts) {
    p.t -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 220 * dt;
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
  $("hud-grid").textContent = (G.gridIdx + 1) + " / " + GRIDS.length;
  $("hud-lives").textContent = G.lives > 0 ? "● ".repeat(G.lives).trim() : "—";
  if (tiles) {
    let n = 0;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === TILE.SOFT) n++;
    G.crates = n;
  }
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
  heldDirs.length = 0;
  Audio.init();
  startGrid(0);
}

function toMenu() {
  G.state = "menu";
  G.paused = false;
  tiles = null;
  bombs = [];
  blasts = [];
  enemies = [];
  powerups = [];
  portal = null;
  boss = null;
  heldDirs.length = 0;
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
    Music.play(grid().boss ? "boss" : "gameplay");
  }
}

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

function setupInput() {
  window.addEventListener("keydown", (e) => {
    const typing = document.activeElement && document.activeElement.tagName === "INPUT";
    if (typing) return;
    const dir = KEY_DIR[e.code];
    if (dir) {
      e.preventDefault();
      if (!heldDirs.includes(dir)) heldDirs.push(dir);
      return;
    }
    if (e.code === "Space" || e.code === "KeyX") {
      e.preventDefault();
      placeBomb();
    } else if (e.code === "KeyP" || e.code === "Escape") {
      togglePause();
    } else if (e.code === "KeyM") {
      toggleMute();
    }
  });

  window.addEventListener("keyup", (e) => {
    const dir = KEY_DIR[e.code];
    if (!dir) return;
    const i = heldDirs.indexOf(dir);
    if (i >= 0) heldDirs.splice(i, 1);
  });

  window.addEventListener("blur", () => { heldDirs.length = 0; });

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
  Music.play("menu"); // retries on the first gesture if autoplay is blocked
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

init();
