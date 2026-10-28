// NEON LANDER - game20
// State, physics, update loop, input, UI wiring

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);
const W = CFG.W, H = CFG.H;

const G = {
  state: "menu",       // menu | intro | playing | landed | crashed | levelClear | over | win
  paused: false,
  level: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.LIVES,
  extraLifeGiven: false,
  muted: false,
  t: 0,
  elapsed: 0,
  introT: 0,
  landedT: 0,
  crashedT: 0,
  clearT: 0,
  shake: 0,
  // world
  terrain: null,       // Float32Array
  rawTerrain: null,    // Float32Array (before pad flattening, for moving-pad restoration)
  pads: [],            // [{ x, startX, endX, y, w, move, baseX, landed }]
  fuelPickups: [],     // [{ x, y, collected }]
  // ship
  ship: null,          // { x, y, vx, vy, angle, angularVel, thrusting, fuel, landed, crashed, invuln, landedPad }
  // effects
  popups: [],
  parts: [],
  // input
  keys: {},
  lowFuelWarned: false,
};

const SCREENS = ["menu", "intro-overlay", "pause-overlay", "over", "win"];

function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
}

// ---------- effects ----------

function addPopup(x, y, txt, color) {
  G.popups.push({ x, y, txt, color, t: 1.2, life: 1.2 });
}

function addPart(x, y, color, size) {
  G.parts.push({
    x, y,
    vx: (Math.random() - 0.5) * 260,
    vy: (Math.random() - 0.5) * 260 - 40,
    t: 0.5 + Math.random() * 0.4,
    life: 0.5 + Math.random() * 0.4,
    color,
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
    addPopup(W / 2, 80, "EXTRA LIFE!", "#ffd44d");
  }
}

// ---------- level setup ----------

function makeShip(level) {
  return {
    x: W / 2,
    y: 80,
    vx: 0,
    vy: 0,
    angle: 0,
    angularVel: 0,
    thrusting: false,
    fuel: level.fuel,
    landed: false,
    crashed: false,
    invuln: 0,
    landedPad: null,
  };
}

function buildLevel(li) {
  const L = LEVELS[li];
  const result = generateTerrain(L.seed, L.pads);
  G.terrain = result.heights;
  G.rawTerrain = result.rawHeights;
  G.pads = result.pads.map((p) => Object.assign({}, p, { landed: false }));

  // fuel pickups — scatter above terrain
  G.fuelPickups = [];
  const rnd = seededRand(L.seed + 555);
  for (let i = 0; i < L.pickups; i++) {
    let x, y, tries = 0;
    do {
      x = 60 + rnd() * (W - 120);
      y = 60 + rnd() * (H * 0.5);
      tries++;
    } while (tries < 20 && terrainAt(G.terrain, x) - y < 50);
    G.fuelPickups.push({ x, y, collected: false });
  }

  G.ship = makeShip(L);
  G.elapsed = 0;
  G.popups = [];
  G.parts = [];
  G.lowFuelWarned = false;
}

// ---------- physics ----------

function updateShip(dt) {
  const s = G.ship;
  const L = LEVELS[G.level];

  if (s.landed || s.crashed) return;

  s.invuln = Math.max(0, s.invuln - dt);

  // --- rotation input ---
  let rotInput = 0;
  if (G.keys["left"]) rotInput -= 1;
  if (G.keys["right"]) rotInput += 1;

  if (rotInput !== 0) {
    s.angularVel = rotInput * CFG.ROT_SPEED;
  } else {
    // damping
    s.angularVel *= Math.pow(CFG.ROT_DAMP, dt * 60);
  }
  s.angle += s.angularVel * dt;

  // normalize angle to [-PI, PI]
  while (s.angle > Math.PI) s.angle -= Math.PI * 2;
  while (s.angle < -Math.PI) s.angle += Math.PI * 2;

  // --- thrust ---
  const wantThrust = G.keys["thrust"] && s.fuel > 0;
  if (wantThrust && !s.thrusting) {
    SFX.thrustOn();
  } else if (!wantThrust && s.thrusting) {
    SFX.thrustOff();
  }
  s.thrusting = wantThrust;

  // --- forces ---
  // gravity
  s.vy += L.gravity * dt;
  // wind (horizontal acceleration)
  if (L.wind !== 0) {
    s.vx += L.wind * dt * 0.6;
  }
  // thrust: direction is "up" relative to ship angle
  if (s.thrusting) {
    s.vx += Math.sin(s.angle) * CFG.THRUST * dt;
    s.vy -= Math.cos(s.angle) * CFG.THRUST * dt;
    s.fuel = Math.max(0, s.fuel - CFG.FUEL_RATE * dt);
    // exhaust particles
    if (Math.random() < dt * 60) {
      const ex = s.x - Math.sin(s.angle) * 10 + (Math.random() - 0.5) * 6;
      const ey = s.y + Math.cos(s.angle) * 10 + (Math.random() - 0.5) * 6;
      addPart(ex, ey, Math.random() < 0.5 ? "#ff9d40" : "#ffd44d", 3);
    }
  }

  // air resistance (slight)
  s.vx *= Math.pow(0.999, dt * 60);
  s.vy *= Math.pow(0.9995, dt * 60);

  // --- integrate ---
  s.x += s.vx * dt;
  s.y += s.vy * dt;

  // clamp to screen edges
  if (s.x < CFG.SHIP_R) { s.x = CFG.SHIP_R; s.vx = Math.abs(s.vx) * 0.3; }
  if (s.x > W - CFG.SHIP_R) { s.x = W - CFG.SHIP_R; s.vx = -Math.abs(s.vx) * 0.3; }

  // ceiling — can't fly off the top
  if (s.y < CFG.SHIP_R) { s.y = CFG.SHIP_R; s.vy = Math.abs(s.vy) * 0.3; }

  // --- terrain collision ---
  const groundY = terrainAt(G.terrain, s.x);
  if (s.y + CFG.SHIP_R >= groundY) {
    handleGroundContact(groundY);
  }

  // --- fuel pickups ---
  for (const fp of G.fuelPickups) {
    if (fp.collected) continue;
    const dx = s.x - fp.x, dy = s.y - fp.y;
    if (dx * dx + dy * dy < (CFG.SHIP_R + 14) ** 2) {
      fp.collected = true;
      const L2 = LEVELS[G.level];
      s.fuel = Math.min(L2.fuel + 30, s.fuel + 35);
      addScore(CFG.PICKUP_SCORE, fp.x, fp.y - 10, "#3dff8f");
      addPopup(fp.x, fp.y - 16, "FUEL +35", "#3dff8f");
      burst(fp.x, fp.y, "#3dff8f", 10, 4);
      SFX.pickup();
    }
  }

  // --- low fuel warning ---
  if (s.fuel > 0 && s.fuel < 15 && !G.lowFuelWarned) {
    G.lowFuelWarned = true;
    SFX.lowFuel();
    addPopup(s.x, s.y - 30, "LOW FUEL!", "#ff4d88");
  }
  if (s.fuel >= 15) G.lowFuelWarned = false;
}

function handleGroundContact(groundY) {
  const s = G.ship;
  const pad = padAt(G.pads, s.x);

  // snap to ground
  s.y = groundY - CFG.SHIP_R;

  if (pad && !pad.landed) {
    // check landing conditions
    const vyOk = Math.abs(s.vy) <= CFG.MAX_VY;
    const vxOk = Math.abs(s.vx) <= CFG.MAX_VX;
    const tiltOk = Math.abs(s.angle) <= CFG.MAX_TILT;

    if (vyOk && vxOk && tiltOk) {
      // safe landing!
      safeLanding(pad);
    } else {
      // crash on pad
      crashShip("TOO HARD!");
    }
  } else {
    // crash on terrain
    crashShip("CRASH!");
  }
}

function safeLanding(pad) {
  const s = G.ship;
  const L = LEVELS[G.level];
  SFX.thrustOff();

  // capture landing velocity before zeroing
  const landVy = Math.abs(s.vy);
  const landFuel = s.fuel;

  s.landed = true;
  s.landedPad = pad;
  pad.landed = true;
  s.vx = 0;
  s.vy = 0;
  s.thrusting = false;
  s.angle = 0;
  s.angularVel = 0;

  // scoring
  const fuelBonus = Math.round(landFuel) * CFG.FUEL_BONUS;
  const softness = Math.max(0, 1 - landVy / CFG.MAX_VY);
  const softBonus = Math.round(softness * CFG.SOFT_BONUS);
  const timeBonus = Math.max(0, Math.round(L.par - G.elapsed)) * CFG.PAR_BONUS;
  const total = CFG.LAND_BASE + fuelBonus + softBonus + timeBonus;

  addScore(total, s.x, s.y - 30, "#3dff8f");
  addPopup(s.x, s.y - 50, "TOUCHDOWN!", "#3dff8f");
  if (fuelBonus > 0) addPopup(s.x + 40, s.y - 30, "FUEL +" + fuelBonus, "#4dd8ff");
  if (softBonus > 0) addPopup(s.x - 40, s.y - 30, "SOFT +" + softBonus, "#ffd44d");
  burst(s.x, s.y + CFG.SHIP_R, "#3dff8f", 14, 4);
  SFX.land();

  G.state = "landed";
  G.landedT = 2.0;
}

function crashShip(reason) {
  const s = G.ship;
  SFX.thrustOff();

  s.crashed = true;
  s.thrusting = false;
  G.state = "crashed";
  G.crashedT = 1.8;
  G.shake = 1;

  burst(s.x, s.y, "#ff4d88", 30, 6);
  burst(s.x, s.y, "#ff9d40", 20, 5);
  burst(s.x, s.y, "#ffd44d", 12, 4);
  addPopup(s.x, s.y - 30, reason, "#ff4d88");
  SFX.crash();
}

// ---------- flow ----------

function startIntro() {
  G.state = "intro";
  G.introT = 2.2;
  const L = LEVELS[G.level];
  $("intro-title").textContent = "SITE " + (G.level + 1) + " / " + LEVELS.length;
  $("intro-name").textContent = L.name;
  $("intro-quirks").textContent = quirksOf(L);
  showScreen("intro-overlay");
}

function startLevel(li) {
  G.level = li;
  buildLevel(li);
  Music.play(LEVELS[li].boss ? "boss" : "gameplay");
  startIntro();
}

function respawn() {
  buildLevel(G.level);
  G.ship.invuln = 1.5;
  G.state = "playing";
  showScreen(null);
}

function nextLevel() {
  if (G.level + 1 >= LEVELS.length) {
    winGame();
  } else {
    startLevel(G.level + 1);
  }
}

function gameOver() {
  G.state = "over";
  SFX.thrustOff();
  SFX.over();
  Music.play("menu");
  $("over-final").textContent = G.score;
  renderScoreList("over-list");
  showScoreForm("over");
  showScreen("over");
}

function winGame() {
  G.state = "win";
  SFX.thrustOff();
  addScore(CFG.WIN_BONUS, W / 2, 80, "#ffd44d");
  SFX.win();
  Music.play("menu");
  $("win-title").textContent = "ALL SITES LANDED!";
  $("win-title").style.color = "var(--gold)";
  $("win-blurb").textContent = "Nine sites, nine perfect touchdowns. The neon frontier is yours.";
  $("win-score-line").style.display = "block";
  $("win-final").textContent = G.score;
  renderScoreList("win-list");
  showScoreForm("win");
  showScreen("win");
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

  if (G.state === "landed") {
    G.landedT -= dt;
    // check if all pads landed
    const allLanded = G.pads.every((p) => p.landed);
    if (allLanded || G.landedT <= 0) {
      G.state = "levelClear";
      G.clearT = 1.8;
      SFX.levelClear();
      const bonus = CFG.CLEAR_BONUS + Math.max(0, Math.round(LEVELS[G.level].par - G.elapsed)) * CFG.PAR_BONUS;
      addScore(bonus, W / 2, 100, "#ffd44d");
      addPopup(W / 2, 70, "SITE CLEARED", "#3dff8f");
    }
    return;
  }

  if (G.state === "levelClear") {
    G.clearT -= dt;
    if (G.clearT <= 0) nextLevel();
    return;
  }

  if (G.state === "crashed") {
    G.crashedT -= dt;
    if (G.crashedT <= 0) {
      G.lives--;
      if (G.lives <= 0) gameOver();
      else respawn();
    }
    return;
  }

  if (G.state !== "playing") return;

  G.elapsed += dt;

  // update moving pads
  let padsMoved = false;
  for (const p of G.pads) {
    if (p.move !== 0 && !p.landed) {
      p.x += p.move * dt;
      // bounce off screen edges
      const halfW = p.w / 2;
      if (p.x - halfW < 10) { p.x = 10 + halfW; p.move = Math.abs(p.move); }
      if (p.x + halfW > W - 10) { p.x = W - 10 - halfW; p.move = -Math.abs(p.move); }
      p.startX = Math.round(p.x - halfW);
      p.endX = Math.round(p.x + halfW);
      padsMoved = true;
    }
  }
  // rebuild terrain from raw + current pad positions (prevents scars from moving pads)
  if (padsMoved && G.rawTerrain) {
    applyPadsToTerrain(G.rawTerrain, G.pads, G.terrain);
  }

  updateShip(dt);
}

function updateEffects(dt) {
  for (const p of G.popups) p.t -= dt;
  G.popups = G.popups.filter((p) => p.t > 0);
  for (const p of G.parts) {
    p.t -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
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
  $("hud-level").textContent = G.terrain ? (G.level + 1) + " / " + LEVELS.length : "—";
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
  G.keys = {};
  Audio.init();
  startLevel(0);
}

function toMenu() {
  G.state = "menu";
  G.paused = false;
  G.terrain = null;
  G.rawTerrain = null;
  G.pads = [];
  G.fuelPickups = [];
  G.ship = null;
  G.keys = {};
  SFX.thrustOff();
  Music.play("menu");
  renderScoreList("menu-list");
  showScreen("menu");
}

function togglePause() {
  if (G.state !== "playing" && G.state !== "intro") return;
  G.paused = !G.paused;
  if (G.paused) {
    showScreen("pause-overlay");
    SFX.thrustOff();
    if (G.ship) G.ship.thrusting = false;
    Music.pause();
    SFX.pause();
  } else {
    showScreen(G.state === "intro" ? "intro-overlay" : null);
    Music.play(LEVELS[G.level].boss ? "boss" : "gameplay");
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

    switch (e.code) {
      case "KeyA": case "ArrowLeft": G.keys["left"] = true; e.preventDefault(); break;
      case "KeyD": case "ArrowRight": G.keys["right"] = true; e.preventDefault(); break;
      case "KeyW": case "ArrowUp": case "Space": G.keys["thrust"] = true; e.preventDefault(); break;
      case "KeyP": case "Escape": togglePause(); break;
      case "KeyM": toggleMute(); break;
    }
  });

  window.addEventListener("keyup", (e) => {
    switch (e.code) {
      case "KeyA": case "ArrowLeft": G.keys["left"] = false; break;
      case "KeyD": case "ArrowRight": G.keys["right"] = false; break;
      case "KeyW": case "ArrowUp": case "Space": G.keys["thrust"] = false; break;
    }
  });

  window.addEventListener("blur", () => {
    G.keys = {};
    if (G.ship) G.ship.thrusting = false;
    SFX.thrustOff();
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
  Music.play("menu"); // retries on the first gesture if autoplay is blocked
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

init();
