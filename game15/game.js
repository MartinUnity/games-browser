const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

const COLS = CFG.COLS, ROWS = CFG.ROWS, CELL = CFG.CELL;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const KEYDIR = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

let grid = null;
let blocks = null;
let claimedCount = 0;
let openTotal = 0;

const G = {
  state: "menu",
  levelIdx: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.LIVES,
  keys: {},
  lastDir: null,
  muted: false,
  flash: 0,
  shake: 0,
  introT: 0,
  elapsed: 0,
  invuln: 0,
  freezeT: 0,
  sparkT: 0,
  puT: 0,
  bossSpawnT: 0,
  track: "gameplay",
  t: 0,
  popups: [],
  parts: [],
};

let player = null;
let enemies = [];
let powerups = [];

const SCREENS = ["menu", "intro-overlay", "pause-overlay", "over", "win"];

function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
  const hudOn = name === null || name === "intro-overlay" || name === "pause-overlay";
  $("hud").style.display = hudOn ? "flex" : "none";
}

function idx(x, y) { return y * COLS + x; }
function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }

function addPopup(x, y, txt, color) {
  G.popups.push({ x, y, txt, color, t: 0.9, life: 0.9 });
}

function addPart(x, y, color) {
  G.parts.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, t: 0.5, color });
}

function addScore(pts, x, y, color) {
  G.score += pts;
  addPopup(x, y, "+" + pts, color);
  if (G.score > G.best) G.best = G.score;
}

function respawnPlayer() {
  const cx = 1, cy = ROWS - 1;
  player = { cx, cy, tx: cx, ty: cy, px: cx * CELL + CELL / 2, py: cy * CELL + CELL / 2, onTrail: false };
}

function makeEnemy(type, speed, hp) {
  let cx = 1, cy = 0;
  for (let tries = 0; tries < 60; tries++) {
    const side = Math.floor(Math.random() * 4);
    if (side === 0) { cx = 1 + Math.floor(Math.random() * (COLS - 2)); cy = 0; }
    else if (side === 1) { cx = 1 + Math.floor(Math.random() * (COLS - 2)); cy = ROWS - 1; }
    else if (side === 2) { cx = 0; cy = 1 + Math.floor(Math.random() * (ROWS - 2)); }
    else { cx = COLS - 1; cy = 1 + Math.floor(Math.random() * (ROWS - 2)); }
    if (blocks[idx(cx, cy)]) continue;
    if (player && Math.abs(cx - player.cx) + Math.abs(cy - player.cy) < 5) continue;
    break;
  }
  const r = type === "reaper" ? 24 : 12;
  return {
    type, speed, cx, cy, tx: cx, ty: cy,
    px: cx * CELL + CELL / 2, py: cy * CELL + CELL / 2,
    dx: 0, dy: 0, hp, r,
    turn: Math.random() < 0.5 ? 1 : -1,
    dead: false,
  };
}

function loadLevel(n) {
  const L = LEVELS[n];
  grid = new Uint8Array(COLS * ROWS);
  blocks = new Uint8Array(COLS * ROWS);
  for (let x = 0; x < COLS; x++) { grid[idx(x, 0)] = 2; grid[idx(x, ROWS - 1)] = 2; }
  for (let y = 0; y < ROWS; y++) { grid[idx(0, y)] = 2; grid[idx(COLS - 1, y)] = 2; }
  for (const v of L.voids) {
    for (let y = v.y; y < v.y + v.h; y++) {
      for (let x = v.x; x < v.x + v.w; x++) blocks[idx(x, y)] = 1;
    }
  }
  claimedCount = 0;
  openTotal = 0;
  for (let i = 0; i < grid.length; i++) {
    if (blocks[i]) continue;
    openTotal++;
    if (grid[i] === 2) claimedCount++;
  }
  enemies = [];
  for (const def of L.enemies) {
    for (let k = 0; k < def.n; k++) enemies.push(makeEnemy(def.type, def.speed, def.hp || 0));
  }
  powerups = [];
  G.popups = [];
  G.parts = [];
  G.elapsed = 0;
  G.freezeT = 0;
  G.sparkT = 0;
  G.invuln = 1;
  G.puT = 6;
  G.bossSpawnT = 5;
  respawnPlayer();
}

function beginLevel(n) {
  loadLevel(n);
  G.levelIdx = n;
  G.track = n === LEVELS.length - 1 ? "boss" : "gameplay";
  G.state = "intro";
  G.introT = 1.6;
  showScreen("intro-overlay");
  $("intro-text").textContent = "LV " + (n + 1) + "  " + LEVELS[n].name;
  Music.play(G.track);
  updateHUD();
}

function canEnter(x, y) {
  return inBounds(x, y) && !blocks[idx(x, y)] && grid[idx(x, y)] !== 1;
}

function heldDir() {
  if (G.lastDir) {
    for (const code in KEYDIR) {
      if (KEYDIR[code] === G.lastDir && G.keys[code]) return G.lastDir;
    }
  }
  for (const code in KEYDIR) {
    if (G.keys[code]) return KEYDIR[code];
  }
  return null;
}

function movePlayer(dt) {
  if (player.cx === player.tx && player.cy === player.ty) {
    const d = heldDir();
    if (d) {
      const nx = player.cx + d[0], ny = player.cy + d[1];
      if (canEnter(nx, ny)) {
        player.tx = nx;
        player.ty = ny;
      }
    }
  }
  const gx = player.tx * CELL + CELL / 2, gy = player.ty * CELL + CELL / 2;
  const step = CFG.PLAYER_SPEED * CELL * dt;
  const dx = gx - player.px, dy = gy - player.py;
  const dist = Math.hypot(dx, dy);
  if (dist <= step || dist === 0) {
    player.px = gx;
    player.py = gy;
    if (player.tx !== player.cx || player.ty !== player.cy) {
      player.cx = player.tx;
      player.cy = player.ty;
      enterPlayerCell();
    }
  } else {
    player.px += (dx / dist) * step;
    player.py += (dy / dist) * step;
  }
}

function enterPlayerCell() {
  const i = idx(player.cx, player.cy);
  if (grid[i] === 0) {
    grid[i] = 1;
    player.onTrail = true;
  } else if (grid[i] === 2 && player.onTrail) {
    player.onTrail = false;
    closeTrail();
  }
  pickupAt(player.cx, player.cy);
}

function closeTrail() {
  const reach = new Uint8Array(COLS * ROWS);
  const stack = [];
  const push = (i) => {
    if (!blocks[i] && grid[i] !== 2 && !reach[i]) { reach[i] = 1; stack.push(i); }
  };
  for (let x = 1; x < COLS - 1; x++) { push(idx(x, 1)); push(idx(x, ROWS - 2)); }
  for (let y = 1; y < ROWS - 1; y++) { push(idx(1, y)); push(idx(COLS - 2, y)); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % COLS, y = (i - x) / COLS;
    for (const d of DIRS) {
      const nx = x + d[0], ny = y + d[1];
      if (inBounds(nx, ny)) push(idx(nx, ny));
    }
  }
  let n = 0, sx = 0, sy = 0;
  for (let i = 0; i < grid.length; i++) {
    if (!blocks[i] && grid[i] !== 2 && !reach[i]) {
      grid[i] = 2;
      claimedCount++;
      n++;
      const x = i % COLS;
      sx += x * CELL + CELL / 2;
      sy += ((i - x) / COLS) * CELL + CELL / 2;
    }
  }
  if (n > 0) {
    let pts = n * (10 + Math.min(n, 40));
    if (G.sparkT > 0) pts *= 2;
    addScore(pts, sx / n, sy / n, "#4de0ff");
    SFX.claim();
    const burst = Math.min(n, 40);
    for (let k = 0; k < burst; k++) addPart(sx / n, sy / n, "#4de0ff");
  }
}

function pickupAt(cx, cy) {
  for (let k = powerups.length - 1; k >= 0; k--) {
    const p = powerups[k];
    if (p.x === cx && p.y === cy) {
      powerups.splice(k, 1);
      applyPower(p.kind, cx, cy);
    }
  }
}

function applyPower(kind, cx, cy) {
  const px = cx * CELL + CELL / 2, py = cy * CELL + CELL / 2;
  if (kind === "freeze") {
    G.freezeT = CFG.FREEZE_TIME;
    SFX.freeze();
    addPopup(px, py - 20, "FREEZE", "#4de0ff");
    return;
  }
  if (kind === "spark") {
    G.sparkT = CFG.SPARK_TIME;
    SFX.spark();
    addPopup(px, py - 20, "SPARK x2", "#ffe14d");
    return;
  }
  SFX.bomb();
  G.shake = 8;
  G.flash = 0.12;
  let n = 0, sx = 0, sy = 0;
  for (let y = Math.max(0, cy - CFG.BOMB_R); y <= Math.min(ROWS - 1, cy + CFG.BOMB_R); y++) {
    for (let x = Math.max(0, cx - CFG.BOMB_R); x <= Math.min(COLS - 1, cx + CFG.BOMB_R); x++) {
      const i = idx(x, y);
      if (!blocks[i] && grid[i] !== 2) {
        grid[i] = 2;
        claimedCount++;
        n++;
        sx += x * CELL + CELL / 2;
        sy += y * CELL + CELL / 2;
      }
    }
  }
  if (n > 0) {
    let pts = n * 40;
    if (G.sparkT > 0) pts *= 2;
    addScore(pts, sx / n, sy / n, "#ffe14d");
  }
  for (let k = 0; k < 24; k++) addPart(px, py, "#ffe14d");
  for (const e of enemies) {
    if (e.type === "reaper" && Math.hypot(e.px - px, e.py - py) <= (CFG.BOMB_R + 0.5) * CELL) {
      e.hp -= 6;
      addPopup(e.px, e.py - 30, "-6", "#c060ff");
      if (e.hp <= 0) killReaper(e);
    }
  }
}

function spawnPowerups(dt) {
  G.puT -= dt;
  if (G.puT > 0) return;
  G.puT = Math.max(4.5, 9 - G.levelIdx * 0.5);
  if (powerups.length >= 3) return;
  for (let tries = 0; tries < 40; tries++) {
    const x = 1 + Math.floor(Math.random() * (COLS - 2));
    const y = 1 + Math.floor(Math.random() * (ROWS - 2));
    const i = idx(x, y);
    if (blocks[i]) continue;
    if (Math.abs(x - player.cx) + Math.abs(y - player.cy) < 4) continue;
    const kinds = ["freeze", "bomb", "spark"];
    powerups.push({ x, y, kind: kinds[Math.floor(Math.random() * kinds.length)] });
    return;
  }
}

function huntDir(e) {
  const start = idx(e.cx, e.cy);
  const goal = idx(player.cx, player.cy);
  if (start === goal) return null;
  const prev = new Int32Array(COLS * ROWS).fill(-1);
  const seen = new Uint8Array(COLS * ROWS);
  const q = [start];
  seen[start] = 1;
  let head = 0;
  while (head < q.length) {
    const i = q[head++];
    if (i === goal) break;
    const x = i % COLS, y = (i - x) / COLS;
    for (const d of DIRS) {
      const nx = x + d[0], ny = y + d[1];
      if (!inBounds(nx, ny)) continue;
      const j = idx(nx, ny);
      if (seen[j] || blocks[j]) continue;
      seen[j] = 1;
      prev[j] = i;
      q.push(j);
    }
  }
  if (!seen[goal]) return null;
  let cur = goal;
  while (prev[cur] !== start && prev[cur] !== -1) cur = prev[cur];
  const sx = cur % COLS;
  return [sx - e.cx, ((cur - sx) / COLS) - e.cy];
}

function chooseEnemyDir(e) {
  const opts = [];
  for (const d of DIRS) {
    const nx = e.cx + d[0], ny = e.cy + d[1];
    if (inBounds(nx, ny) && !blocks[idx(nx, ny)]) opts.push(d);
  }
  if (!opts.length) { e.tx = e.cx; e.ty = e.cy; return; }
  let pick = null;
  if (e.type === "hunter" || e.type === "reaper") {
    const h = huntDir(e);
    if (h) {
      for (const d of opts) {
        if (d[0] === h[0] && d[1] === h[1]) { pick = d; break; }
      }
    }
  } else if (e.type === "weaver") {
    const order = [];
    if (e.dx || e.dy) {
      order.push([e.dx, e.dy]);
      const t = e.turn;
      order.push([e.dy * t, -e.dx * t]);
      order.push([-e.dy * t, e.dx * t]);
      order.push([-e.dx, -e.dy]);
    }
    for (const d of order) {
      for (const o of opts) {
        if (o[0] === d[0] && o[1] === d[1]) { pick = o; break; }
      }
      if (pick) break;
    }
  }
  if (!pick) {
    const nonRev = opts.filter((d) => !(d[0] === -e.dx && d[1] === -e.dy));
    const pool = nonRev.length ? nonRev : opts;
    pick = pool[Math.floor(Math.random() * pool.length)];
  }
  e.dx = pick[0];
  e.dy = pick[1];
  e.tx = e.cx + e.dx;
  e.ty = e.cy + e.dy;
}

function updateEnemies(dt) {
  for (const e of enemies) {
    if (e.dead) continue;
    if (G.freezeT > 0) {
      if (e.type === "reaper") {
        e.hp -= 2 * dt;
        if (e.hp <= 0) killReaper(e);
      }
      continue;
    }
    if (e.cx === e.tx && e.cy === e.ty) chooseEnemyDir(e);
    const gx = e.tx * CELL + CELL / 2, gy = e.ty * CELL + CELL / 2;
    const step = e.speed * CELL * dt;
    const dx = gx - e.px, dy = gy - e.py;
    const dist = Math.hypot(dx, dy);
    if (dist <= step || dist === 0) {
      e.px = gx;
      e.py = gy;
      if (e.tx !== e.cx || e.ty !== e.cy) {
        e.cx = e.tx;
        e.cy = e.ty;
        const i = idx(e.cx, e.cy);
        if (grid[i] === 1) grid[i] = 0;
      }
    } else {
      e.px += (dx / dist) * step;
      e.py += (dy / dist) * step;
    }
  }
  enemies = enemies.filter((e) => !e.dead);
}

function killReaper(e) {
  e.dead = true;
  addScore(5000, e.px, e.py, "#c060ff");
  SFX.warn();
  SFX.win();
  G.shake = 10;
  for (let k = 0; k < 40; k++) addPart(e.px, e.py, "#c060ff");
}

function checkDanger() {
  if (G.invuln > 0) return;
  for (const e of enemies) {
    const rr = e.type === "reaper" ? 30 : 20;
    if (Math.hypot(e.px - player.px, e.py - player.py) < rr) {
      killPlayer();
      return;
    }
  }
}

function killPlayer() {
  G.lives--;
  G.shake = 10;
  G.flash = 0.2;
  SFX.hurt();
  for (let k = 0; k < 20; k++) addPart(player.px, player.py, "#ff4060");
  if (G.lives <= 0) {
    gameOver();
    return;
  }
  respawnPlayer();
  G.invuln = CFG.INVULN;
}

function checkClear() {
  if (openTotal === 0) return;
  const L = LEVELS[G.levelIdx];
  if (claimedCount / openTotal < L.target) return;
  let bonus = 1000;
  if (G.elapsed < L.par) bonus += Math.round((L.par - G.elapsed) * 10);
  addScore(bonus, CFG.W / 2, CFG.H / 2, "#3dff8f");
  SFX.win();
  if (G.levelIdx >= LEVELS.length - 1) winGame();
  else beginLevel(G.levelIdx + 1);
}

function gameOver() {
  G.state = "over";
  Music.stop();
  SFX.die();
  showScreen("over");
  $("final-score").textContent = String(G.score);
  $("score-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("score-list"));
}

function winGame() {
  G.state = "win";
  Music.stop();
  showScreen("win");
  $("win-score").textContent = String(G.score);
  $("win-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("win-list"));
}

function toMenu() {
  G.state = "menu";
  Music.play("menu");
  showScreen("menu");
}

function startGame() {
  G.score = 0;
  G.lives = CFG.LIVES;
  beginLevel(0);
}

function togglePause() {
  if (G.state === "play") {
    G.state = "pause";
    Music.pause();
    showScreen("pause-overlay");
    SFX.pause();
  } else if (G.state === "pause") {
    G.state = "play";
    Music.play(G.track);
    showScreen(null);
  }
}

const hudCache = {};
function setHud(id, val) {
  if (hudCache[id] === val) return;
  hudCache[id] = val;
  $(id).textContent = val;
}

function updateHUD() {
  setHud("hud-score", String(G.score));
  setHud("hud-level", (G.levelIdx + 1) + "/" + LEVELS.length);
  setHud("hud-claim", openTotal ? Math.round((claimedCount / openTotal) * 100) + "%" : "0%");
  setHud("hud-lives", String(G.lives));
  setHud("hud-best", String(G.best));
  let pw = "";
  if (G.freezeT > 0) pw = "FREEZE " + G.freezeT.toFixed(1);
  else if (G.sparkT > 0) pw = "SPARK x2";
  setHud("hud-power", pw);
}

function update(dt) {
  G.flash = Math.max(0, G.flash - dt);
  G.shake = Math.max(0, G.shake - dt * 20);
  for (const p of G.popups) p.t -= dt;
  G.popups = G.popups.filter((p) => p.t > 0);
  for (const p of G.parts) p.t -= dt;
  G.parts = G.parts.filter((p) => p.t > 0);
  if (G.state === "intro") {
    G.introT -= dt;
    if (G.introT <= 0) {
      G.state = "play";
      showScreen(null);
    }
  } else if (G.state === "play") {
    updatePlay(dt);
  }
}

function updatePlay(dt) {
  G.elapsed += dt;
  G.invuln = Math.max(0, G.invuln - dt);
  G.freezeT = Math.max(0, G.freezeT - dt);
  G.sparkT = Math.max(0, G.sparkT - dt);
  movePlayer(dt);
  updateEnemies(dt);
  spawnPowerups(dt);
  const reaper = enemies.find((e) => e.type === "reaper");
  if (reaper) {
    G.bossSpawnT -= dt;
    if (G.bossSpawnT <= 0) {
      G.bossSpawnT = 5;
      if (enemies.length < 9) enemies.push(makeEnemy("drifter", 3.8, 0));
    }
  }
  checkDanger();
  if (G.state === "play") checkClear();
  updateHUD();
}

let gestured = false;
function firstGesture() {
  if (gestured) return;
  gestured = true;
  Audio.init();
}

window.addEventListener("keydown", (ev) => {
  firstGesture();
  if (G.keys[ev.code]) return;
  G.keys[ev.code] = true;
  if (KEYDIR[ev.code]) G.lastDir = KEYDIR[ev.code];
  if (ev.code === "KeyP" || ev.code === "Escape") togglePause();
  if (ev.code === "KeyM") {
    G.muted = !G.muted;
    setAllMuted(G.muted);
  }
});

window.addEventListener("keyup", (ev) => {
  G.keys[ev.code] = false;
  if (KEYDIR[ev.code]) G.lastDir = null;
});

function bind(id, fn) {
  const el = $(id);
  if (el) el.addEventListener("click", (ev) => { firstGesture(); ev.preventDefault(); fn(); });
}

bind("start-btn", () => { SFX.click(); startGame(); });
bind("over-retry", () => { SFX.click(); startGame(); });
bind("menu-btn-over", toMenu);
bind("win-again", toMenu);
bind("pause-resume", togglePause);
bind("mute-btn", () => { G.muted = !G.muted; setAllMuted(G.muted); });

function renderScoreList(el) {
  if (!el) return;
  const list = HighScores.load();
  el.innerHTML = list.map((e, i) => "<li>" + (i + 1) + ". " + e.name + " \u2014 " + e.score + "</li>").join("");
}

function submitScore() {
  for (const fid of ["score-entry", "win-entry"]) {
    const form = $(fid);
    if (!form) continue;
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const input = $(fid + "-name") || $("score-entry-name") || $("win-entry-name");
      const raw = input && input.value ? input.value : "AAA";
      const name = raw.toUpperCase().replace(/[^A-Z]/g, "").padEnd(3, "A").slice(0, 3);
      HighScores.add(name, G.score);
      if (G.score > G.best) G.best = G.score;
      const list = fid === "score-entry" ? $("score-list") : $("win-list");
      renderScoreList(list);
      form.style.display = "none";
    });
  }
}

initCanvas();
window.addEventListener("resize", initCanvas);
showScreen("menu");
renderScoreList($("menu-highscores"));
Music.play("menu");
submitScore();

let lastT = 0;
function frame(t) {
  const dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016);
  lastT = t;
  update(dt);
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
