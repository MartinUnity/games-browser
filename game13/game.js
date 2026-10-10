// Neon Tether — game state, pendulum physics, collisions, input, UI

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

const G = {
  state: "menu",
  levelIdx: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  gems: 0,
  distTracked: 0,
  t: 0,
  ship: null,
  pegs: [],
  gemArr: [],
  spikes: [],
  camera: { x: 0, y: 0 },
  worldW: 1340,
  goalX: 1240,
  tether: null,
  holding: false,
  keys: {},
  muted: false,
  flash: 0,
  shake: 0,
  parts: [],
  introT: 0,
};

function rand() { return Math.random(); }

function burst(x, y, col, n) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, sp = 40 + rand() * 240;
    G.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3 + rand() * 0.4, maxLife: 0.7, col, size: 1.5 + rand() * 3 });
  }
}

function updateParts(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
    if (p.life <= 0) G.parts.splice(i, 1);
  }
}

function loadLevel(idx) {
  const L = LEVELS[idx];
  G.levelIdx = idx;
  G.pegs = L.pegs.map((p) => ({ x: p.x, y: p.y }));
  G.gemArr = L.gems.map((g) => ({ x: g.x, y: g.y, r: 11, taken: false }));
  G.spikes = (L.spikes || []).map((s) => {
    const baseX = s.baseX !== undefined ? s.baseX : s.x;
    return { x: baseX, baseX, amp: s.amp, y: s.y, w: s.w, h: s.h, speed: s.speed, phase: rand() * 6.28 };
  });
  G.worldW = L.worldW || 1340;
  G.goalX = L.goalX;
  const st = L.start || CFG.start;
  G.ship = { x: st.x, y: st.y, vx: st.vx, vy: st.vy, r: 10, ang: 0 };
  G.tether = null;
  G.camera.x = 0;
  G.camera.y = 0;
}

function beginLevel(idx) {
  loadLevel(idx);
  G.distTracked = G.ship.x;
  G.state = "intro";
  G.introT = 1.4;
  showScreen("intro-overlay");
  $("intro-text").textContent = "LV " + (idx + 1) + "  " + LEVELS[idx].name;
  Music.play("play");
  SFX.warn();
  updateHUD();
}

function startGame() {
  Audio.init();
  Music.init();
  G.score = 0;
  G.gems = 0;
  beginLevel(0);
}

// ---------- tether ----------

function findBestPeg() {
  const s = G.ship;
  let best = null, bestScore = -Infinity;
  for (const p of G.pegs) {
    const dx = p.x - s.x, dy = p.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > CFG.maxTether || d < 20) continue;
    if (dy > 30) continue; // peg must be roughly above the ship
    const score = (p.x - s.x) - d * 0.2; // prefer pegs ahead, closer first
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

function updateTether(dt) {
  const s = G.ship;
  if (G.holding && !G.tether) {
    const peg = findBestPeg();
    if (peg) {
      G.tether = { peg: peg, len: Math.hypot(peg.x - s.x, peg.y - s.y) };
      SFX.grab();
    }
  } else if (!G.holding && G.tether) {
    G.tether = null;
  }
}

// ---------- physics ----------

function updatePhysics(dt) {
  const s = G.ship;
  s.vy += CFG.gravity * dt;
  if (G.tether) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const dx = s.x - G.tether.peg.x, dy = s.y - G.tether.peg.y;
    const d = Math.hypot(dx, dy);
    if (d > G.tether.len && d > 0) {
      const nx = dx / d, ny = dy / d;
      s.x = G.tether.peg.x + nx * G.tether.len;
      s.y = G.tether.peg.y + ny * G.tether.len;
      const radial = s.vx * nx + s.vy * ny;
      if (radial > 0) { s.vx -= radial * nx; s.vy -= radial * ny; }
    }
  } else {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  if (s.y < 0) { s.y = 0; if (s.vy < 0) s.vy = 0; }
  s.ang = Math.atan2(s.vy, s.vx);
}

function updateSpikes(dt) {
  for (const sp of G.spikes) {
    if (sp.amp !== undefined) {
      sp.phase += dt * sp.speed;
      sp.x = sp.baseX + Math.sin(sp.phase) * sp.amp;
    }
  }
}

function checkCollisions() {
  const s = G.ship;
  for (const gem of G.gemArr) {
    if (gem.taken) continue;
    if (Math.hypot(gem.x - s.x, gem.y - s.y) < s.r + gem.r) {
      gem.taken = true;
      G.gems++;
      G.score += CFG.gemPts;
      SFX.gem();
      burst(gem.x, gem.y, "#ffe14d", 12);
    }
  }
  for (const sp of G.spikes) {
    if (s.x > sp.x + 4 && s.x < sp.x + sp.w - 4 && s.y > sp.y - sp.h + 4 && s.y < sp.y) {
      die();
      return;
    }
  }
  if (s.y >= CFG.groundY) { die(); return; }
}

function reachedGoal() {
  const s = G.ship;
  SFX.reach();
  SFX.win();
  G.flash = 0.5;
  G.shake = 6;
  G.score += CFG.clearBonus;
  burst(s.x, s.y, "#3dff8f", 24);
  if (G.levelIdx + 1 < LEVELS.length) {
    beginLevel(G.levelIdx + 1);
  } else {
    G.state = "win";
    Music.stop();
    if (G.score > G.best) G.best = G.score;
    $("win-final-score").textContent = String(G.score);
    showScreen("win");
    $("win-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
    renderScoreList($("win-score-list"));
    updateHUD();
  }
}

function die() {
  if (G.state !== "play") return;
  const s = G.ship;
  G.state = "over";
  Music.stop();
  SFX.die();
  burst(s.x, s.y, "#4de0ff", 26);
  G.shake = Math.max(G.shake, 8);
  G.flash = Math.max(G.flash, 0.5);
  if (G.score > G.best) G.best = G.score;
  $("final-score").textContent = String(G.score);
  showScreen("over");
  $("score-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("score-list"));
  updateHUD();
}

// ---------- play update ----------

function updatePlay(dt) {
  updateTether(dt);
  updatePhysics(dt);
  updateSpikes(dt);
  checkCollisions();
  if (G.state !== "play") return;
  if (G.ship.x > G.distTracked) { G.score += (G.ship.x - G.distTracked) * CFG.distPerPx; G.distTracked = G.ship.x; }
  if (G.ship.x >= G.goalX) reachedGoal();
  // camera follow
  const targetX = Math.max(0, Math.min(G.worldW - CFG.W, G.ship.x - CFG.W * 0.35));
  G.camera.x += (targetX - G.camera.x) * Math.min(1, dt * 6);
}

// ---------- screens ----------

const SCREENS = ["menu", "intro-overlay", "pause-overlay", "over", "win"];

function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
}

function renderScoreList(el) {
  if (!el) return;
  const list = HighScores.load();
  el.innerHTML = list.map((s, i) =>
    `<li><span>${i + 1}. ${s.name}</span><span>${s.score}</span></li>`).join("");
}

// ---------- HUD ----------

const hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }

function updateHUD() {
  const hudEl = $("hud");
  if (G.state === "menu") { if (!hudEl.classList.contains("hidden")) hudEl.classList.add("hidden"); }
  else if (hudEl.classList.contains("hidden")) hudEl.classList.remove("hidden");
  setTxt("score", String(G.score));
  setTxt("gems", "GEMS " + G.gems);
  setTxt("best", "BEST " + String(Math.max(G.best, G.score)));
  setTxt("level", "LV " + (G.levelIdx + 1) + " " + (LEVELS[G.levelIdx] ? LEVELS[G.levelIdx].name : ""));
}

// ---------- input ----------

window.addEventListener("keydown", (ev) => {
  const code = ev.code;
  if (code === "KeyM") { toggleMute(); return; }
  if (code === "KeyP" || code === "Escape") { togglePause(); return; }
  if (code === "Space" || code === "ArrowDown") {
    ev.preventDefault();
    if (G.state === "menu" || G.state === "over" || G.state === "win") { SFX.click(); startGame(); return; }
    if (G.state === "pause") { togglePause(); return; }
    G.holding = true;
    return;
  }
  G.keys[code] = true;
});

window.addEventListener("keyup", (ev) => {
  const code = ev.code;
  if (code === "Space" || code === "ArrowDown") { G.holding = false; }
  G.keys[code] = false;
});

window.addEventListener("mousedown", (ev) => {
  if (ev.button !== 0) return;
  const t = ev.target;
  if (t && (t.tagName === "A" || t.tagName === "BUTTON" || t.tagName === "INPUT")) return;
  if (G.state === "menu" || G.state === "over" || G.state === "win") { SFX.click(); startGame(); return; }
  if (G.state === "play") G.holding = true;
});
window.addEventListener("mouseup", () => { if (G.state === "play") G.holding = false; });
window.addEventListener("contextmenu", (ev) => {
  if (G.state === "play") {
    const t = ev.target;
    if (t && (t.tagName === "A" || t.tagName === "BUTTON" || t.tagName === "INPUT")) return;
    ev.preventDefault();
    G.holding = false;
  }
});

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").classList.toggle("off", G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

function togglePause() {
  if (G.state === "play") {
    G.state = "pause";
    Music.pause();
    SFX.pause();
    showScreen("pause-overlay");
  } else if (G.state === "pause") {
    G.state = "play";
    showScreen(null);
    Music.play("play");
  }
}

// ---------- buttons ----------

function bind(id, fn) { const el = $(id); if (el) el.addEventListener("click", fn); }

bind("start-btn", () => { Audio.init(); Music.init(); SFX.click(); startGame(); });
bind("mute-btn", () => { Audio.init(); toggleMute(); });
bind("resume-btn", togglePause);
bind("menu-btn", toMenu);
bind("over-retry", () => { SFX.click(); startGame(); });
bind("menu-btn-over", toMenu);
bind("win-retry", () => { SFX.click(); startGame(); });
bind("win-menu-btn", toMenu);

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
      G.best = Math.max(G.best, G.score);
      renderScoreList($(fid === "score-entry" ? "score-list" : "win-score-list"));
      form.style.display = "none";
      updateHUD();
    });
  }
}
submitScore();

function toMenu() {
  G.state = "menu";
  G.parts = [];
  G.ship = null;
  showScreen("menu");
  renderScoreList($("menu-highscores"));
  Music.play("menu");
  updateHUD();
}

// ---------- boot ----------

initCanvas();
window.addEventListener("resize", initCanvas);
showScreen("menu");
renderScoreList($("menu-highscores"));
Music.play("menu");

let lastT = 0;
function frame(t) {
  const dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016);
  lastT = t;
  update(dt);
  render(t);
  requestAnimationFrame(frame);
}

function update(dt) {
  G.shake = Math.max(0, G.shake - dt * 8);
  G.flash = Math.max(0, G.flash - dt * 2);
  updateParts(dt);
  if (G.state === "intro") {
    G.introT -= dt;
    if (G.introT <= 0) { G.state = "play"; showScreen(null); }
  } else if (G.state === "play") {
    updatePlay(dt);
  }
  updateHUD();
}

requestAnimationFrame(frame);
