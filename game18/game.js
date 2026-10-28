// NEON CASCADE - game18
// State, update loop, piece logic, well rules, input, UI wiring

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

const COLS = CFG.COLS, ROWS = CFG.ROWS, CELL = CFG.CELL;
const CMD = {
  ArrowLeft: "left",   KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowDown: "down",   KeyS: "down",
  ArrowUp: "cw",       KeyX: "cw",
  KeyZ: "ccw",
  KeyC: "hold",
  Space: "drop",
};
// tried in order when a rotation is attempted (the well is only 10 wide, so
// big offsets are rarely needed but they keep tall pieces out of corners)
const KICKS = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]];

let board = null;     // Uint8Array: 0 = open, otherwise the shape id
let piece = null;     // the piece in flight
let queue = [];       // upcoming pieces, oldest first (shape keys)
let bag = [];         // the 7-bag being drawn from
let holdKey = null;   // piece parked in the hold box
let holdUsed = false; // the current piece already came out of the hold box
let flash = null;     // { rows: [y], t: s } — full rows waiting to collapse
let prize = null;     // { x, y, t } — bonus cell the stack can collect

const G = {
  state: "menu",
  paused: false,
  levelIdx: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.LIVES,
  extraLifeGiven: false,
  muted: false,
  t: 0,
  elapsed: 0,
  introT: 0,
  freezeT: 0,
  lines: 0,
  combo: 0,
  backBack: false,
  spike: "none",   // none | warn | active
  spikeT: 0,
  spikeNext: 0,
  prizeSpawned: 0,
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
function cellPX(x) { return CFG.WELL_X + x * CELL + CELL / 2; }
function cellPY(y) { return CFG.WELL_Y + y * CELL + CELL / 2; }
function level() { return LEVELS[G.levelIdx]; }

function addPopup(x, y, txt, color) {
  G.popups.push({ x, y, txt, color, t: 1.0, life: 1.0 });
}

function addPart(x, y, color) {
  G.parts.push({ x, y, vx: (Math.random() - 0.5) * 190, vy: (Math.random() - 0.5) * 190 - 30, t: 0.55, life: 0.55, color });
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) addPart(x, y, color);
}

// every locked block turns into one escaping particle
function shatterBoard(color) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const id = board[idx(x, y)];
      if (!id) continue;
      addPart(cellPX(x), cellPY(y), color || SHAPES[id - 1].color);
    }
  }
}

function addScore(pts, x, y, color) {
  G.score += pts;
  if (x !== undefined) addPopup(x, y, "+" + pts, color);
  if (G.score > G.best) G.best = G.score;
  if (!G.extraLifeGiven && G.score >= CFG.EXTRA_LIFE_AT) {
    G.extraLifeGiven = true;
    G.lives++;
    SFX.extraLife();
    addPopup(CFG.W / 2, CFG.H / 2 - 40, "EXTRA LIFE!", "#ffd44d");
  }
}

// ---------- well / level setup ----------

// Ruins are seeded per well, so a retry after topping out rebuilds the same
// broken floor you were playing. Heights per column keep holes unreachable-free.
function seededRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

function buildRuins(rows, rnd) {
  if (!rows) return;
  const openA = Math.floor(rnd() * COLS);
  let openB = Math.floor(rnd() * COLS);
  if (openB === openA) openB = (openB + 3) % COLS;
  for (let x = 0; x < COLS; x++) {
    if (x === openA || x === openB) continue;
    const h = 1 + Math.floor(rnd() * rows);
    for (let k = 0; k < h; k++) {
      board[idx(x, ROWS - 1 - k)] = 1 + Math.floor(rnd() * SHAPES.length);
    }
  }
}

function pullKey() {
  if (!bag.length) {
    bag = SHAPES.map((s) => s.key);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
  }
  return bag.pop();
}

function refillQueue() {
  while (queue.length < 4) queue.push(pullKey());
}

function buildWell() {
  const L = level();
  board = new Uint8Array(COLS * ROWS);
  buildRuins(L.garbage, seededRand(1217 + G.levelIdx * 977));
  bag = [];
  queue = [];
  piece = null;
  holdKey = null;
  holdUsed = false;
  flash = null;
  prize = null;
  G.lines = 0;
  G.elapsed = 0;
  G.combo = 0;
  G.backBack = false;
  G.spike = "none";
  G.spikeT = 0;
  G.spikeNext = 5 + Math.random() * 6;
  G.prizeSpawned = 0;
  G.freezeT = 0;
  G.flashT = 0;
  G.shake = 0;
  G.dying = false;
  G.popups = [];
  G.parts = [];
}

function loadLevel(n) {
  G.levelIdx = n;
  buildWell();
  Music.play(level().boss ? "boss" : "gameplay");
  startIntro();
}

function startIntro() {
  G.state = "intro";
  G.introT = 2.2;
  showScreen("intro-overlay");
  $("intro-title").textContent = "LEVEL " + (G.levelIdx + 1);
  $("intro-name").textContent = LEVELS[G.levelIdx].name;
  $("intro-quirks").textContent = quirksOf(LEVELS[G.levelIdx]);
}

function resetAfterDeath() {
  buildWell();
  startIntro();
}

// ---------- piece logic ----------

function pieceCells(p) {
  const out = [];
  for (const [cx, cy] of SHAPES[p.si].rots[p.rot]) out.push([p.x + cx, p.y + cy]);
  return out;
}

function collidesAt(si, rot, x, y) {
  for (const [cx, cy] of SHAPES[si].rots[rot]) {
    const gx = x + cx, gy = y + cy;
    if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
    if (gy >= 0 && board[idx(gx, gy)]) return true;
  }
  return false;
}

function canFall() {
  return !collidesAt(piece.si, piece.rot, piece.x, piece.y + 1);
}

function movePiece(dx, dy) {
  if (!piece) return false;
  if (collidesAt(piece.si, piece.rot, piece.x + dx, piece.y + dy)) return false;
  piece.x += dx;
  piece.y += dy;
  return true;
}

// a move or a turn renews the lock delay — but only TAPS_PER_PIECE times, so
// a piece can never be spun in place forever
function tap() {
  if (!piece) return;
  if (piece.taps < CFG.TAPS_PER_PIECE) {
    piece.taps++;
    piece.lockT = 0;
  }
}

function rotatePiece(dir) {
  if (!piece) return false;
  const rot = (piece.rot + dir + 4) % 4;
  if (rot === piece.rot) return false;
  for (const [kx, ky] of KICKS) {
    if (collidesAt(piece.si, rot, piece.x + kx, piece.y + ky)) continue;
    piece.rot = rot;
    piece.x += kx;
    piece.y += ky;
    piece.spun = true;
    tap();
    SFX.turn();
    return true;
  }
  SFX.deny();
  return false;
}

function makePiece(key, spin) {
  const si = SHAPE_OF[key];
  const s = SHAPES[si];
  let rot = 0;
  if (spin && s.box !== 2) rot = Math.floor(Math.random() * 4);
  piece = { si, rot, x: s.spawnX, y: 0, fallT: 0, lockT: 0, taps: 0, spun: false };
  if (collidesAt(si, rot, piece.x, piece.y)) {
    SFX.deny();
    startDeath();
    return;
  }
  addPart(cellPX(piece.x + 1), CFG.WELL_Y + CELL * 0.3, s.color);
}

function spawnNext() {
  if (G.state !== "playing" || piece) return;
  refillQueue();
  holdUsed = false; // a fresh piece from the queue may use the hold box
  makePiece(queue.shift(), level().spin);
}

function holdSwap() {
  if (holdUsed) {
    SFX.deny();
    return;
  }
  if (holdKey && holdKey === SHAPES[piece.si].key) {
    SFX.deny(); // swapping a piece for itself does nothing
    return;
  }
  const parked = holdKey;
  holdKey = SHAPES[piece.si].key;
  holdUsed = true;
  SFX.hold();
  if (parked) makePiece(parked, false);
  else {
    refillQueue();
    makePiece(queue.shift(), false);
  }
}

function updatePiece(dt) {
  if (!piece) return;
  const L = level();
  const mult = G.spike === "active" ? CFG.SPIKE_MULT : 1;
  piece.fallT += dt * mult;
  while (piece.fallT >= L.gravity && canFall()) {
    piece.y++;
    piece.fallT -= L.gravity;
  }
  if (canFall()) {
    piece.lockT = 0;
  } else {
    piece.fallT = 0; // don't bank fall time while resting, or it free-falls
                      // the moment a move frees it
    piece.lockT += dt * mult;
    if (piece.lockT >= CFG.LOCK_DELAY) lockPiece();
  }
}

function hardDrop() {
  let dy = 0;
  while (canFall()) {
    piece.y++;
    dy++;
  }
  G.shake = 0.3;
  G.freezeT = 0.07;
  SFX.thud();
  for (const [cx, cy] of SHAPES[piece.si].rots[piece.rot]) {
    addPart(cellPX(piece.x + cx), cellPY(piece.y + cy) - CELL * 0.4, SHAPES[piece.si].color);
  }
  lockPiece();
}

function cmd(name) {
  if (G.state !== "playing" || !piece || flash || G.freezeT > 0) return;
  if (name === "left" || name === "right") {
    const dx = name === "left" ? -1 : 1;
    if (movePiece(dx, 0)) tap();
    else SFX.deny();
  } else if (name === "down") {
    if (movePiece(0, 1)) piece.fallT = 0;
    else SFX.deny();
  } else if (name === "cw") {
    rotatePiece(1);
  } else if (name === "ccw") {
    rotatePiece(-1);
  } else if (name === "drop") {
    hardDrop();
  } else if (name === "hold") {
    holdSwap();
  }
}

// ---------- locking, clears, scoring ----------

function fullRows() {
  const rows = [];
  for (let y = 0; y < ROWS; y++) {
    let full = true;
    for (let x = 0; x < COLS; x++) {
      if (!board[idx(x, y)]) { full = false; break; }
    }
    if (full) rows.push(y);
  }
  return rows;
}

// a T is worth extra credit when it has wedged itself into a slot: three of
// the four corners around its centre are blocked
function tSlot() {
  if (!piece) return false;
  const cx = piece.x + 1, cy = piece.y + 1;
  let blocked = 0;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = cx + dx, y = cy + dy;
    if (x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[idx(x, y)])) blocked++;
  }
  return blocked >= 3;
}

function scoreLock(n, tspin) {
  if (!n) {
    G.combo = 0;
    return tspin ? 400 : 0;
  }
  let pts = CLEAR_PTS[n];
  const tough = n === 4 || tspin;
  if (tspin) pts += 400;
  if (tough && G.backBack) pts += 200;
  G.combo++;
  pts += 50 * G.combo;
  G.backBack = tough;
  return pts;
}

function lockPiece() {
  if (!piece) return;
  const s = SHAPES[piece.si];
  const cells = pieceCells(piece);
  let topped = false;
  for (const [x, y] of cells) {
    board[idx(x, y)] = s.id;
    if (y <= 0) topped = true;
  }
  const tspin = piece.si === SHAPE_OF["T"] && piece.spun && tSlot();
  const rows = fullRows();
  G.lines += rows.length;
  const pts = scoreLock(rows.length, tspin);
  piece = null;

  if (prize) {
    for (const [x, y] of cells) {
      if (x !== prize.x || y !== prize.y) continue;
      const bonus = 400 + 100 * (G.levelIdx + 1);
      addScore(bonus, cellPX(x), cellPY(y), "#ffd44d");
      SFX.prize();
      burst(cellPX(x), cellPY(y), "#ffd44d", 12);
      prize = null;
      break;
    }
  }

  if (pts > 0) {
    const cx = cellPX((COLS - 1) / 2);
    const cy = cellPY(rows.length ? rows[0] : topRow());
    const color = rows.length ? CLEAR_COLOR[rows.length] : "#9d4dff";
    const label = (CLEAR_NAME[rows.length] ? CLEAR_NAME[rows.length] + " " : "") +
      (tspin ? "T-SPIN" : CLEAR_NAME[rows.length]);
    addScore(pts, cx, cy, color);
    addPopup(cx, cy - 24, label.trim() + "!", color);
    if (tspin) SFX.tspin();
    else if (rows.length === 4) SFX.tetris();
    else if (rows.length === 3) SFX.clear3();
    else if (rows.length === 2) SFX.clear2();
    else SFX.clear1();
    if (G.combo > 1) SFX.combo();
  } else {
    SFX.lock();
  }

  if (topped) {
    startDeath();
    return;
  }
  if (rows.length) {
    flash = { rows, t: CFG.FLASH_TIME };
    G.freezeT = Math.max(G.freezeT, CFG.FLASH_TIME);
    return;
  }
  afterLock();
}

// the well collapses once the completed rows have finished flashing
function collapseRows(rows) {
  const skip = new Set(rows);
  const next = new Uint8Array(COLS * ROWS);
  let w = ROWS - 1;
  for (let y = ROWS - 1; y >= 0; y--) {
    if (skip.has(y)) continue;
    for (let x = 0; x < COLS; x++) next[w * COLS + x] = board[y * COLS + x];
    w--;
  }
  board = next;
}

function perfectClear() {
  for (let i = 0; i < board.length; i++) if (board[i]) return false;
  return true;
}

function afterLock() {
  if (G.state !== "playing") return;
  if (G.lines >= level().lines) {
    startClear();
    return;
  }
  schedulePrize();
  spawnNext();
}

function topRow() {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) if (board[idx(x, y)]) return y;
  }
  return ROWS;
}

// ---------- prize cell ----------

function schedulePrize() {
  const L = level();
  const frac = CFG.PRIZE_AT[G.prizeSpawned];
  if (frac === undefined || G.lines < frac * L.lines) return;
  G.prizeSpawned++;
  for (let tries = 0; tries < 200; tries++) {
    const x = Math.floor(Math.random() * COLS);
    const y = 1 + Math.floor(Math.random() * (ROWS - 1));
    if (!board[idx(x, y)] && !board[idx(x, y - 1)]) {
      prize = { x, y, t: CFG.PRIZE_TIME };
      addPopup(cellPX(x), cellPY(y) - 14, "PRIZE", "#ffd44d");
      return;
    }
  }
}

// ---------- flow ----------

function startDeath() {
  G.state = "dying";
  G.dying = true;
  G.deathT = 1.15;
  G.shake = 0.9;
  G.combo = 0;
  flash = null;
  piece = null;
  shatterBoard("#ff4d88");
  SFX.die();
}

function startClear() {
  const L = level();
  const bonus = Math.max(0, Math.round(L.par - G.elapsed)) * 10;
  addScore(1000 + bonus, cellPX((COLS - 1) / 2), cellPY(ROWS / 2 - 0.5), "#ffd44d");
  SFX.levelClear();
  shatterBoard("#ffd44d");
  board.fill(0);
  piece = null;
  flash = null;
  G.state = "clear";
  G.clearT = 1.9;
  G.flashT = 1.9;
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

// ---------- update loop ----------

function updateSpike(dt) {
  if (!level().spike) return;
  if (G.spike === "none") {
    G.spikeNext -= dt;
    if (G.spikeNext <= 0) {
      G.spike = "warn";
      G.spikeT = CFG.SPIKE_WARN;
      SFX.surge();
      addPopup(cellPX((COLS - 1) / 2), cellPY(2), "SURGE", "#ff9d40");
    }
  } else if (G.spike === "warn") {
    G.spikeT -= dt;
    if (G.spikeT <= 0) {
      G.spike = "active";
      G.spikeT = CFG.SPIKE_TIME;
    }
  } else {
    G.spikeT -= dt;
    if (G.spikeT <= 0) {
      G.spike = "none";
      G.spikeNext = 7 + Math.random() * 7;
    }
  }
}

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
  updateSpike(dt);

  if (prize) {
    prize.t -= dt;
    if (prize.t <= 0) prize = null;
  }

  if (G.freezeT > 0) G.freezeT -= dt;

  if (flash) {
    flash.t -= dt;
    if (flash.t <= 0) {
      for (const y of flash.rows) {
        for (let x = 0; x < COLS; x++) addPart(cellPX(x), cellPY(y), SHAPES[board[idx(x, y)] - 1] ? SHAPES[board[idx(x, y)] - 1].color : "#ffffff");
      }
      collapseRows(flash.rows);
      flash = null;
      if (prize && board[idx(prize.x, prize.y)]) prize = null;
      if (perfectClear()) {
        addScore(2000, cellPX((COLS - 1) / 2), cellPY(ROWS / 2 - 0.5), "#aef4ff");
        addPopup(cellPX((COLS - 1) / 2), cellPY(ROWS / 2 - 0.5) - 24, "PERFECT!", "#aef4ff");
        SFX.perfect();
      }
      afterLock();
    }
    return;
  }

  if (G.freezeT > 0) return;

  if (!piece) {
    spawnNext();
    return;
  }
  updatePiece(dt);
}

function updateEffects(dt) {
  for (const p of G.popups) p.t -= dt;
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
  $("hud-level").textContent = (G.levelIdx + 1);
  $("hud-lines").textContent = G.lines + " / " + level().lines;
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
  loadLevel(0);
}

function toMenu() {
  G.state = "menu";
  G.paused = false;
  board = null;
  piece = null;
  flash = null;
  prize = null;
  queue = [];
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
    Music.play(level().boss ? "boss" : "gameplay");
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
    if (CMD[e.code] && !typing) {
      e.preventDefault();
      cmd(CMD[e.code]);
    } else if (e.code === "KeyP" || e.code === "Escape") {
      togglePause();
    } else if (e.code === "KeyM") {
      toggleMute();
    }
  });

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
