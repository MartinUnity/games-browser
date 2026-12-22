/* ============================================================================
 * NEON NONOGRAM — main game logic: state, puzzle flow, input, UI wiring.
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

/* ------------------------------------------------------------------ state -- */
const G = {
  state: "menu",           // menu | select | playing | paused | levelComplete | win
  pausedFrom: "playing",
  currentPuzzle: null,
  puzzleIndex: 0,
  clues: null,
  cellStates: [],          // 0=empty, 1=filled, 2=marked
  layout: null,
  score: 0,
  totalScore: 0,
  hintsUsed: 0,
  startTime: 0,
  elapsedTime: 0,
  completedPuzzles: new Set(),
  particles: [],
  floatingTexts: [],
  mouse: { x: 0, y: 0, down: false },
  pendingSave: false,
};

/* ------------------------------------------------------------ puzzle setup -- */
function loadPuzzle(index) {
  if (index < 0 || index >= PUZZLES.length) return false;

  const puzzle = PUZZLES[index];
  G.currentPuzzle = puzzle;
  G.puzzleIndex = index;
  G.clues = computeClues(puzzle.solution);

  // Initialize cell states (all empty)
  G.cellStates = [];
  for (let r = 0; r < puzzle.size; r++) {
    G.cellStates.push(new Array(puzzle.size).fill(0));
  }

  // Calculate layout
  calculateLayout(puzzle.size);

  // Reset per-puzzle state
  G.hintsUsed = 0;
  G.startTime = performance.now();
  G.elapsedTime = 0;

  return true;
}

function calculateLayout(size) {
  // Reserve clue space based on the ACTUAL clues (widest row-clue column,
  // tallest column-clue stack) — not a per-size guess.
  let maxRowClues = 1, maxColClues = 1;
  for (const clue of G.clues.rows) maxRowClues = Math.max(maxRowClues, clue.length);
  for (const clue of G.clues.cols) maxColClues = Math.max(maxColClues, clue.length);

  const HUD_H = 64;   // top strip occupied by the DOM HUD
  const MARGIN = 24;

  // Clue metrics scale with cell size, so iterate until the cell size
  // and the reserved clue space agree (converges in a few steps).
  let cellSize = CFG.CELL_MAX;
  let clueFontSize = 12, clueSlot = 15, clueW = 0, clueH = 0;
  for (let i = 0; i < 8; i++) {
    clueFontSize = clamp(cellSize * 0.42, 10, 22);
    clueSlot = clueFontSize * 1.25;
    clueW = maxRowClues * clueSlot + 12;  // left clue column width
    clueH = maxColClues * clueSlot + 12;  // top clue stack height
    const availW = CFG.W - clueW - MARGIN * 2;
    const availH = CFG.H - clueH - HUD_H - MARGIN * 2;
    const next = Math.max(CFG.CELL_MIN, Math.min(
      Math.floor(availW / size),
      Math.floor(availH / size),
      CFG.CELL_MAX
    ));
    if (next === cellSize) break;  // converged: metrics match cellSize
    cellSize = next;
  }

  const gridW = cellSize * size;
  const gridH = cellSize * size;
  const blockW = clueW + gridW;
  const blockH = clueH + gridH;

  G.layout = {
    cellSize,
    cols: size,
    rows: size,
    clueFontSize,
    clueSlot,
    clueW,
    clueH,
    // Center the whole block (clues + grid) in the canvas; the grid itself
    // sits right of the row clues and below the column clues.
    gridX: MARGIN + clueW + Math.max(0, (CFG.W - MARGIN * 2 - blockW) / 2),
    gridY: HUD_H + MARGIN + clueH + Math.max(0, (CFG.H - HUD_H - MARGIN * 2 - blockH) / 2),
  };
}

/* --------------------------------------------------------------- scoring -- */
function calculateScore() {
  const puzzle = G.currentPuzzle;
  const baseScore = puzzle.size * puzzle.size * 10; // 10 points per cell
  const timeBonus = Math.max(0, Math.floor((puzzle.par - G.elapsedTime / 1000) * CFG.SPEED_BONUS));
  const perfectBonus = G.hintsUsed === 0 ? CFG.PERFECT_BONUS : 0;
  const hintPenalty = G.hintsUsed * CFG.HINT_COST;

  return {
    base: baseScore,
    time: timeBonus,
    perfect: perfectBonus,
    hint: -hintPenalty,
    total: Math.max(0, baseScore + timeBonus + perfectBonus - hintPenalty),
  };
}

/* ------------------------------------------------------------ game flow -- */
function startGame() {
  G.totalScore = 0;
  G.completedPuzzles.clear();
  showScreen("select");
  buildPuzzleSelect();
}

function selectPuzzle(index) {
  if (!loadPuzzle(index)) return;
  G.state = "playing";
  hideOverlays();
  $("hud").classList.remove("hidden");
  updateHUD();
  Audio.sfx().click();
}

function checkPuzzleComplete() {
  if (isPuzzleComplete(G.cellStates, G.currentPuzzle.solution)) {
    completePuzzle();
  }
}

function completePuzzle() {
  G.state = "levelComplete";
  G.completedPuzzles.add(G.puzzleIndex);

  const scores = calculateScore();
  G.score = scores.total;
  G.totalScore += scores.total;

  // Play completion sound
  Audio.sfx().levelComplete();

  // Spawn celebration particles
  spawnCelebration();

  // Show completion screen
  setTimeout(() => {
    showLevelComplete(scores);
  }, 800);
}

function showLevelComplete(scores) {
  $("lc-puzzle-name").textContent = G.currentPuzzle.name;
  $("lc-base").textContent = scores.base;
  $("lc-time").textContent = "+" + scores.time;
  $("lc-perfect").textContent = scores.perfect ? "+" + scores.perfect : "0";
  $("lc-hint").textContent = scores.hint ? scores.hint : "0";
  $("lc-total").textContent = scores.total;

  const isLast = G.puzzleIndex >= PUZZLES.length - 1;
  $("btn-next").textContent = isLast ? "FINISH" : "NEXT PUZZLE";
  $("btn-next").style.display = "";

  showScreen("level-complete");
  $("hud").classList.add("hidden");
}

function nextPuzzle() {
  if (G.puzzleIndex >= PUZZLES.length - 1) {
    // All puzzles complete!
    showWinScreen();
  } else {
    selectPuzzle(G.puzzleIndex + 1);
  }
}

function showWinScreen() {
  G.state = "win";
  Audio.sfx().allComplete();

  $("win-score").textContent = G.totalScore;

  if (HighScores.qualifies(G.totalScore)) {
    G.pendingSave = true;
    $("win-new").classList.remove("hidden");
    $("win-entry").classList.remove("hidden");
    setTimeout(() => $("win-input").focus(), 100);
  } else {
    $("win-new").classList.add("hidden");
    $("win-entry").classList.add("hidden");
  }

  showScreen("win");
  $("hud").classList.add("hidden");
}

/* ---------------------------------------------------------------- hints -- */
function useHint() {
  if (G.state !== "playing") return;

  // Find a cell that needs to be filled
  const puzzle = G.currentPuzzle;
  const solution = puzzle.solution;

  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      const expected = solution[r][c];
      const actual = G.cellStates[r][c] === 1 ? 1 : 0;
      if (expected !== actual) {
        // Found a wrong cell, fix it
        if (expected === 1) {
          G.cellStates[r][c] = 1;
          spawnCellParticles(r, c, "#00f0ff");
        } else {
          G.cellStates[r][c] = 0;
          spawnCellParticles(r, c, "#ff2d95");
        }
        G.hintsUsed++;
        Audio.sfx().hint();
        updateHUD();
        checkPuzzleComplete();
        return;
      }
    }
  }
}

/* -------------------------------------------------------------- particles -- */
function spawnCellParticles(row, col, color) {
  const { gridX, gridY, cellSize } = G.layout;
  const cx = gridX + col * cellSize + cellSize / 2;
  const cy = gridY + row * cellSize + cellSize / 2;

  for (let i = 0; i < 8; i++) {
    G.particles.push({
      x: cx,
      y: cy,
      vx: rand(-50, 50),
      vy: rand(-50, 50),
      size: rand(2, 5),
      color,
      life: 1,
      maxLife: 1,
    });
  }
}

function spawnCelebration() {
  const { gridX, gridY, cellSize, cols, rows } = G.layout;
  const centerX = gridX + (cols * cellSize) / 2;
  const centerY = gridY + (rows * cellSize) / 2;

  for (let i = 0; i < 40; i++) {
    const angle = (Math.PI * 2 * i) / 40;
    const speed = rand(100, 200);
    G.particles.push({
      x: centerX,
      y: centerY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: rand(3, 6),
      color: i % 3 === 0 ? "#00f0ff" : i % 3 === 1 ? "#ff2d95" : "#ffe14d",
      life: 1.5,
      maxLife: 1.5,
    });
  }
}

function spawnFloatingText(text, x, y, color) {
  G.floatingTexts.push({
    text,
    x,
    y,
    color: color || "#00f0ff",
    size: 20,
    life: 1,
    maxLife: 1,
  });
}

/* ------------------------------------------------------------------ HUD -- */
function updateHUD() {
  if (!G.currentPuzzle) return;

  $("hud-puzzle-icon").textContent = G.currentPuzzle.icon;
  $("hud-puzzle-name").textContent = G.currentPuzzle.name.toUpperCase();
  $("hud-score").textContent = G.totalScore + (G.state === "playing" ? calculateScore().total : 0);

  const secs = Math.floor(G.elapsedTime / 1000);
  const mins = Math.floor(secs / 60);
  const remaining = secs % 60;
  $("hud-time").textContent = `${mins}:${remaining.toString().padStart(2, "0")}`;

  $("hud-hints").textContent = G.hintsUsed;
}

/* ------------------------------------------------------------- UI wiring -- */
function showScreen(name) {
  hideOverlays();
  $("overlay").classList.remove("hidden");
  const screen = $("screen-" + name);
  if (screen) screen.classList.remove("hidden");
}

function hideOverlays() {
  $("overlay").classList.add("hidden");
  document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));
}

function buildPuzzleSelect() {
  const grid = $("puzzle-grid");
  grid.innerHTML = "";

  PUZZLES.forEach((puzzle, i) => {
    const btn = document.createElement("button");
    btn.className = "puzzle-btn";
    if (G.completedPuzzles.has(i)) btn.classList.add("completed");

    btn.innerHTML = `
      <span class="p-icon">${puzzle.icon}</span>
      <span class="p-name">${escapeHtml(puzzle.name)}</span>
      <span class="p-size">${puzzle.size}×${puzzle.size}</span>
    `;

    btn.addEventListener("click", () => {
      Audio.init();
      selectPuzzle(i);
    });

    grid.appendChild(btn);
  });
}

function renderHighScores() {
  const list = HighScores.load();
  const ol = $("hs-list");
  ol.innerHTML = "";

  if (list.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No scores yet — be the first!";
    ol.appendChild(li);
    return;
  }

  list.forEach((entry, i) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="pos">${i + 1}.</span>
      <span class="ini">${escapeHtml(entry.name)}</span>
      <span class="pts">${entry.score}</span>
    `;
    ol.appendChild(li);
  });
}

/* ---------------------------------------------------------------- input -- */
function getCellFromMouse(mx, my) {
  if (!G.layout) return null;
  const { gridX, gridY, cellSize, cols, rows } = G.layout;

  const c = Math.floor((mx - gridX) / cellSize);
  const r = Math.floor((my - gridY) / cellSize);

  if (r < 0 || r >= rows || c < 0 || c >= cols) return null;
  return { r, c };
}

function toggleCell(r, c, markOnly) {
  const current = G.cellStates[r][c];

  if (markOnly) {
    // Right-click: toggle mark (0 <-> 2)
    G.cellStates[r][c] = current === 2 ? 0 : 2;
    Audio.sfx().mark();
  } else {
    // Left-click: toggle fill (0 <-> 1, 2 -> 1)
    if (current === 1) {
      G.cellStates[r][c] = 0;
      Audio.sfx().unfill();
    } else {
      G.cellStates[r][c] = 1;
      Audio.sfx().fill();
      spawnCellParticles(r, c, "#00f0ff");
    }
  }

  checkPuzzleComplete();
}

/* ------------------------------------------------------------ event wiring -- */
function initEvents() {
  // Canvas mouse events
  canvas.addEventListener("mousedown", (e) => {
    Audio.init();
    const rect = canvas.getBoundingClientRect();
    const scaleX = CFG.W / rect.width;
    const scaleY = CFG.H / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    if (G.state !== "playing") return;

    const cell = getCellFromMouse(mx, my);
    if (cell) {
      toggleCell(cell.r, cell.c, e.button === 2);
    }
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CFG.W / rect.width;
    const scaleY = CFG.H / rect.height;
    G.mouse.x = (e.clientX - rect.left) * scaleX;
    G.mouse.y = (e.clientY - rect.top) * scaleY;
  });

  // Keyboard events
  document.addEventListener("keydown", (e) => {
    Audio.init();

    // Don't preventDefault on Enter when a button is focused
    if (e.key === "Enter" && document.activeElement && document.activeElement.tagName === "BUTTON") {
      return;
    }

    switch (e.key.toLowerCase()) {
      case "h":
        if (G.state === "playing") useHint();
        break;
      case "p":
      case "escape":
        togglePause();
        break;
      case "m":
        toggleMute();
        break;
    }
  });

  // Button events
  $("btn-play").addEventListener("click", () => {
    Audio.init();
    Audio.sfx().click();
    startGame();
  });

  $("btn-select-back").addEventListener("click", () => {
    Audio.sfx().click();
    G.state = "menu";
    showScreen("menu");
    renderHighScores();
  });

  $("btn-hint").addEventListener("click", () => {
    Audio.init();
    useHint();
  });

  $("btn-pause").addEventListener("click", () => {
    Audio.init();
    togglePause();
  });

  $("btn-mute").addEventListener("click", () => {
    Audio.init();
    toggleMute();
  });

  $("btn-resume").addEventListener("click", () => {
    Audio.sfx().click();
    togglePause();
  });

  $("btn-quit").addEventListener("click", () => {
    Audio.sfx().click();
    quitToMenu();
  });

  $("btn-next").addEventListener("click", () => {
    Audio.sfx().click();
    nextPuzzle();
  });

  $("btn-lc-menu").addEventListener("click", () => {
    Audio.sfx().click();
    quitToMenu();
  });

  $("btn-win-retry").addEventListener("click", () => {
    Audio.sfx().click();
    startGame();
  });

  $("btn-win-menu").addEventListener("click", () => {
    Audio.sfx().click();
    quitToMenu();
  });

  // High score forms
  $("win-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("win-input").value.toUpperCase().slice(0, 3) || "AAA";
    HighScores.add(name, G.totalScore);
    G.pendingSave = false;
    $("win-entry").classList.add("hidden");
    renderHighScores();
    Audio.sfx().click();
  });
}

function togglePause() {
  if (G.state === "playing") {
    G.pausedFrom = "playing";
    G.state = "paused";
    Audio.pauseMusic();
    showScreen("pause");
  } else if (G.state === "paused") {
    G.state = G.pausedFrom;
    Audio.resumeMusic();
    hideOverlays();
  }
}

function toggleMute() {
  Audio.setMuted(!Audio.muted);
  $("btn-mute").classList.toggle("muted", Audio.muted);
  $("btn-mute").textContent = Audio.muted ? "🔇" : "🔊";
}

function quitToMenu() {
  G.state = "menu";
  G.currentPuzzle = null;
  Audio.stopMusic();
  $("hud").classList.add("hidden");
  showScreen("menu");
  renderHighScores();
}

/* -------------------------------------------------------------- game loop -- */
let lastTime = 0;

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  // Update
  if (G.state === "playing") {
    G.elapsedTime = performance.now() - G.startTime;
    updateHUD();
  }

  // Update particles
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 100 * dt; // gravity
    p.life -= dt;
    if (p.life <= 0) G.particles.splice(i, 1);
  }

  // Update floating texts
  for (let i = G.floatingTexts.length - 1; i >= 0; i--) {
    const t = G.floatingTexts[i];
    t.y -= 30 * dt;
    t.life -= dt;
    if (t.life <= 0) G.floatingTexts.splice(i, 1);
  }

  // Render
  render(timestamp / 1000, dt);

  requestAnimationFrame(gameLoop);
}

/* ------------------------------------------------------------------ boot -- */
function boot() {
  resizeCanvas();
  initEvents();
  renderHighScores();
  showScreen("menu");

  // Start music on first interaction
  const startAudio = () => {
    Audio.init();
    Audio.startMusic();
    document.removeEventListener("click", startAudio);
    document.removeEventListener("keydown", startAudio);
  };
  document.addEventListener("click", startAudio);
  document.addEventListener("keydown", startAudio);

  requestAnimationFrame(gameLoop);
}

boot();
