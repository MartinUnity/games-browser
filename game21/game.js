// NEON SENTINEL - game21
// State, update loop, spawning, collisions, input, UI wiring

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);
const W = CFG.W, H = CFG.H;

const G = {
  state: "menu",       // menu | intro | playing | waveClear | over | win
  paused: false,
  muted: false,
  t: 0,
  wave: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  clearedWaves: 0,
  introT: 0,
  clearT: 0,
  bannerT: 0,
  shake: 0,
  // entities
  cities: [],          // { x, alive, blocks, rubble, flash }
  batteries: [],       // { x, alive, ammo, flash }
  enemies: [],         // warheads / mirvs / seekers
  interceptors: [],
  blasts: [],
  carrier: null,
  smarts: 0,
  // wave spawning
  spawnQueue: 0,
  spawnT: 0,
  waveDuration: 0,
  // effects
  popups: [],
  parts: [],
  // input
  aim: { x: W / 2, y: H / 2 },
};

const SCREENS = ["menu", "intro-overlay", "wave-clear", "pause-overlay", "over", "win"];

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
}

// ---------- setup ----------

function makeCityBlocks(x) {
  const rnd = seededRand(x | 0);
  const blocks = [];
  const palette = ["rgba(61, 255, 143, 0.55)", "rgba(77, 216, 255, 0.55)", "rgba(157, 77, 255, 0.55)"];
  let dx = -14;
  while (dx < 12) {
    const w = 6 + Math.floor(rnd() * 7);
    const h = 10 + Math.floor(rnd() * 18);
    blocks.push({ dx, w, h, fill: palette[Math.floor(rnd() * palette.length)] });
    dx += w + 2;
  }
  const rubble = [
    { dx: -12, w: 8, h: 4 }, { dx: -2, w: 9, h: 6 }, { dx: 8, w: 7, h: 3 },
  ];
  return { blocks, rubble };
}

function setupGround() {
  G.cities = [];
  for (const x of CITY_X) {
    const made = makeCityBlocks(x);
    G.cities.push({ x, alive: true, blocks: made.blocks, rubble: made.rubble, flash: 0 });
  }
  G.batteries = BATTERY_X.map((x) => ({ x, alive: true, ammo: 0, flash: 0 }));
}

// ---------- wave flow ----------

function startIntro() {
  G.state = "intro";
  G.introT = 2.2;
  const Wv = WAVES[G.wave];
  $("intro-title").textContent = "WAVE " + (G.wave + 1) + " / " + WAVES.length;
  $("intro-name").textContent = Wv.name;
  $("intro-quirks").textContent = quirksOf(Wv);
  showScreen("intro-overlay");
}

function startWave(wi) {
  G.wave = wi;
  const Wv = WAVES[wi];

  // keep city/battery damage across waves; reload ammo and smarts
  for (const b of G.batteries) if (b.alive) b.ammo = CFG.BATTERY_AMMO;
  G.smarts = CFG.SMARTS_PER_WAVE;

  G.enemies = [];
  G.interceptors = [];
  G.blasts = [];
  G.carrier = null;
  G.popups = [];
  G.parts = [];
  G.spawnQueue = Wv.count;
  G.spawnT = 1.2;
  G.bannerT = 2.2;
  G.extraSpawns = [];

  if (Wv.boss) {
    G.carrier = {
      x: W / 2, y: 70, vx: 70,
      hp: 12, maxHp: 12, dropT: 2.5, dead: false, hitT: 0,
    };
  }

  Music.play(Wv.boss ? "boss" : "gameplay");
  startIntro();
}

function beginPlaying() {
  G.state = "playing";
  showScreen(null);
}

function spawnEnemy() {
  const Wv = WAVES[G.wave];
  const rnd = Math.random;
  const speed = CFG.WARHEAD_SPEED * Wv.speed;

  const isSeeker = !Wv.boss && Wv.seekers > 0 &&
    G.spawnQueue > 0 && rnd() < Wv.seekers / Math.max(1, Wv.count * 0.5);

  let targets = aliveTargets();
  const tx = targets[Math.floor(rnd() * targets.length)] + (rnd() - 0.5) * 40;
  const sx = 40 + rnd() * (W - 80);

  if (isSeeker) {
    G.enemies.push({
      kind: "seeker", x: sx, y: -10, tx, ty: CFG.GROUND_Y,
      vx: (tx - sx) / ((CFG.GROUND_Y + 20) / (speed * 0.8)),
      vy: speed * 0.8,
      r: 5, col: "#ffd44d", trailCol: "rgba(255, 212, 77, 0.5)",
      tx0: sx, ty0: -10, dodge: CFG.SEEKER_DODGE,
    });
  } else {
    const isMirv = rnd() < Wv.mirv;
    G.enemies.push({
      kind: isMirv ? "mirv" : "warhead", x: sx, y: -10, tx, ty: CFG.GROUND_Y,
      vx: (tx - sx) / ((CFG.GROUND_Y + 20) / speed),
      vy: speed,
      r: isMirv ? 4.5 : 3.5,
      col: isMirv ? "#ff4d88" : "#ff5d4d",
      trailCol: isMirv ? "rgba(255, 77, 136, 0.5)" : "rgba(255, 93, 77, 0.45)",
      tx0: sx, ty0: -10, splitY: H * CFG.MIRV_SPLIT_Y,
    });
  }
}

function aliveTargets() {
  const t = [];
  for (const c of G.cities) if (c.alive) t.push(c.x);
  for (const b of G.batteries) if (b.alive) t.push(b.x);
  if (!t.length) t.push(W / 2);
  return t;
}

// ---------- player actions ----------

function launchAt(tx, ty) {
  if (ty > CFG.GROUND_Y - 10) ty = CFG.GROUND_Y - 10;
  // choose the alive battery with ammo closest to the target
  let best = null, bestD = Infinity;
  for (const b of G.batteries) {
    if (!b.alive || b.ammo <= 0) continue;
    const d = Math.abs(b.x - tx);
    if (d < bestD) { bestD = d; best = b; }
  }
  if (!best) { SFX.deny(); return; }

  best.ammo--;
  const sx = best.x, sy = CFG.GROUND_Y - 16;
  const dist = Math.hypot(tx - sx, ty - sy);
  const sp = CFG.INTERCEPTOR_SPEED;
  G.interceptors.push({
    sx, sy, x: sx, y: sy, tx, ty,
    vx: (tx - sx) / dist * sp, vy: (ty - sy) / dist * sp,
  });
  SFX.launch();
}

function useSmartBomb() {
  if (G.state !== "playing" || G.paused) return;
  if (G.smarts <= 0) { SFX.deny(); return; }
  G.smarts--;
  G.blasts.push({
    x: W / 2, y: H * 0.42, r: 0, maxR: CFG.SMART_BLAST_MAX_R,
    phase: "grow", hold: 0.3, col: "#4dd8ff", fill: "rgba(77, 216, 255, 0.25)",
    smart: true,
  });
  G.shake = 0.8;
  SFX.smart();
  addPopup(W / 2, H * 0.42 - 40, "SMART BOMB!", "#4dd8ff");
}

// ---------- update ----------

function update(dt) {
  G.t += dt;
  G.shake = Math.max(0, G.shake - dt * 2);
  G.bannerT = Math.max(0, G.bannerT - dt);

  if (G.paused) return;

  if (G.state === "intro") {
    G.introT -= dt;
    $("intro-count").textContent = G.introT > 0.7 ? String(Math.max(1, Math.ceil(G.introT))) : "GO!";
    if (G.introT <= 0) beginPlaying();
    return;
  }

  if (G.state === "waveClear") {
    G.clearT -= dt;
    if (G.clearT <= 0) {
      if (G.wave + 1 >= WAVES.length) winGame();
      else startWave(G.wave + 1);
    }
    return;
  }

  if (G.state !== "playing") return;

  updateSpawning(dt);
  updateEnemies(dt);
  updateInterceptors(dt);
  updateBlasts(dt);
  updateCarrier(dt);
  checkWaveEnd();
}

function updateSpawning(dt) {
  const Wv = WAVES[G.wave];
  if (G.spawnQueue <= 0) return;
  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    spawnEnemy();
    G.spawnQueue--;
    // seed the wave's seekers in a spread through the second half
    if (Wv.seekers > 0 && G.spawnQueue === Math.floor(Wv.count / 2) && !Wv.boss) {
      for (let i = 0; i < Wv.seekers; i++) queueSpawn(0.35 * (i + 1));
    }
    G.spawnT = Wv.salvo * (0.55 + Math.random() * 0.9);
  }
}

// queue a short-delay extra spawn without timers
function queueSpawn(delay) {
  G.extraSpawns.push({ t: delay });
}

function processExtraSpawns(dt) {
  if (!G.extraSpawns) return;
  for (const e of G.extraSpawns) e.t -= dt;
  G.extraSpawns = G.extraSpawns.filter((e) => {
    if (e.t <= 0) { spawnEnemy(); return false; }
    return true;
  });
}

function updateEnemies(dt) {
  processExtraSpawns(dt);

  for (const e of G.enemies) {
    // seeker dodge: steer away from nearby blasts
    if (e.kind === "seeker") {
      let ax = 0, ay = 0;
      for (const b of G.blasts) {
        if (b.smart) continue; // seekers only dodge interceptor blasts
        const dx = e.x - b.x, dy = e.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < 140 && d > 0.001) {
          ax += (dx / d) * e.dodge;
          ay += (dy / d) * e.dodge;
        }
      }
      e.vx += ax * dt;
      e.vy += ay * dt;
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;

    // MIRV split
    if (e.kind === "mirv" && e.y >= e.splitY) {
      e.kind = "warhead-splitting";
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        const targets = aliveTargets();
        const tx = targets[Math.floor(Math.random() * targets.length)] + (Math.random() - 0.5) * 40;
        const speed = CFG.WARHEAD_SPEED * WAVES[G.wave].speed * 1.1;
        G.enemies.push({
          kind: "warhead", x: e.x, y: e.y,
          tx, ty: CFG.GROUND_Y,
          vx: (tx - e.x) / ((CFG.GROUND_Y - e.y) / speed),
          vy: speed,
          r: 3.5, col: "#ff4d88", trailCol: "rgba(255, 77, 136, 0.5)",
          tx0: e.x, ty0: e.y,
        });
      }
      burst(e.x, e.y, "#ff4d88", 8, 3);
      SFX.split();
    }
  }

  // ground impacts
  const remaining = [];
  for (const e of G.enemies) {
    if (e.kind === "warhead-splitting") continue;
    if (e.y >= CFG.GROUND_Y) {
      groundImpact(e);
    } else {
      remaining.push(e);
    }
  }
  G.enemies = remaining;
}

function groundImpact(e) {
  const big = e.kind === "seeker";
  const r = big ? 70 : 55;
  G.blasts.push({
    x: e.x, y: CFG.GROUND_Y, r: 0, maxR: r,
    phase: "grow", hold: 0.25, col: "#ff5d4d", fill: "rgba(255, 93, 77, 0.25)",
    enemy: true,
  });
  burst(e.x, CFG.GROUND_Y - 6, "#ff9d40", 16, 4);
  G.shake = Math.max(G.shake, 0.6);
  big ? SFX.bigBoom() : SFX.cityHit();

  // damage structures near impact
  for (const c of G.cities) {
    if (c.alive && Math.abs(c.x - e.x) < r) {
      c.alive = false;
      c.flash = 1;
      addPopup(c.x, CFG.GROUND_Y - 40, "CITY LOST", "#ff4d88");
      burst(c.x, CFG.GROUND_Y - 12, "#ff4d88", 24, 5);
    }
  }
  for (const b of G.batteries) {
    if (b.alive && Math.abs(b.x - e.x) < r) {
      b.alive = false;
      addPopup(b.x, CFG.GROUND_Y - 40, "BATTERY DOWN", "#ff9d40");
      burst(b.x, CFG.GROUND_Y - 12, "#ff9d40", 20, 5);
    }
  }
}

function updateInterceptors(dt) {
  const remaining = [];
  for (const it of G.interceptors) {
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    if ((it.vx >= 0 && it.x >= it.tx) || (it.vx < 0 && it.x <= it.tx) ||
        (it.vy >= 0 && it.y >= it.ty) || (it.vy < 0 && it.y <= it.ty)) {
      G.blasts.push({
        x: it.tx, y: it.ty, r: 0, maxR: CFG.BLAST_MAX_R,
        phase: "grow", hold: CFG.BLAST_HOLD, col: "#4dd8ff", fill: "rgba(77, 216, 255, 0.22)",
        enemy: false,
      });
      SFX.pop();
    } else {
      remaining.push(it);
    }
  }
  G.interceptors = remaining;
}

function updateBlasts(dt) {
  const remaining = [];
  for (const b of G.blasts) {
    if (b.phase === "grow") {
      b.r += CFG.BLAST_GROW * dt;
      if (b.r >= b.maxR) { b.r = b.maxR; b.phase = "hold"; }
    } else if (b.phase === "hold") {
      b.hold -= dt;
      if (b.hold <= 0) b.phase = "shrink";
    } else {
      b.r -= CFG.BLAST_GROW * 0.7 * dt;
    }
    if (b.r > 0) {
      if (b.enemy) {
        // enemy ground blasts don't destroy airborne stuff, only structures (handled at impact)
      } else {
        destroyEnemiesInBlast(b);
        if (G.carrier && !G.carrier.dead && hitCarrier(b)) damageCarrier(b);
      }
      remaining.push(b);
    }
  }
  G.blasts = remaining.filter((b) => b.r > 0);
}

function destroyEnemiesInBlast(b) {
  const mult = multOf(G.wave + 1);
  const remaining = [];
  for (const e of G.enemies) {
    const d = Math.hypot(e.x - b.x, e.y - b.y);
    if (d < b.r + e.r) {
      const base = e.kind === "seeker" ? CFG.SEEKER_BASE : e.kind === "mirv" ? CFG.MIRV_BASE : CFG.WARHEAD_BASE;
      addScore(base * mult, e.x, e.y - 10, "#ffd44d");
      burst(e.x, e.y, e.col, 10, 4);
      SFX.pop();
    } else {
      remaining.push(e);
    }
  }
  G.enemies = remaining;
}

function hitCarrier(b) {
  const c = G.carrier;
  return Math.abs(c.x - b.x) < 55 + b.r && Math.abs(c.y - b.y) < 16 + b.r;
}

function damageCarrier(b) {
  const c = G.carrier;
  c.hp--;
  c.hitT = 0.25;
  burst(b.x, b.y, "#9d4dff", 14, 4);
  SFX.bigBoom();
  if (c.hp <= 0) {
    c.dead = true;
    const mult = multOf(G.wave + 1);
    addScore(CFG.CARRIER_BASE * mult, c.x, c.y - 24, "#ffd44d");
    addPopup(c.x, c.y - 44, "CARRIER DOWN!", "#ffd44d");
    burst(c.x, c.y, "#9d4dff", 40, 6);
    burst(c.x, c.y, "#ff9d40", 30, 5);
    G.shake = 1.2;
    SFX.cityHit();
  }
}

function updateCarrier(dt) {
  const c = G.carrier;
  if (!c || c.dead) return;
  c.hitT = Math.max(0, (c.hitT || 0) - dt);

  // drift back and forth near the top
  c.x += c.vx * dt;
  if (c.x < 120) { c.x = 120; c.vx = Math.abs(c.vx); }
  if (c.x > W - 120) { c.x = W - 120; c.vx = -Math.abs(c.vx); }
  c.y = 70 + Math.sin(G.t * 1.4) * 18;

  // drop warheads
  c.dropT -= dt;
  if (c.dropT <= 0) {
    const targets = aliveTargets();
    const tx = targets[Math.floor(Math.random() * targets.length)];
    const speed = CFG.WARHEAD_SPEED * WAVES[G.wave].speed;
    G.enemies.push({
      kind: "warhead", x: c.x, y: c.y + 14, tx, ty: CFG.GROUND_Y,
      vx: (tx - c.x) / ((CFG.GROUND_Y - c.y) / speed),
      vy: speed,
      r: 3.5, col: "#ff5d4d", trailCol: "rgba(255, 93, 77, 0.45)",
      tx0: c.x, ty0: c.y,
    });
    c.dropT = 1.4 * (0.7 + Math.random() * 0.7);
  }
}

function checkWaveEnd() {
  const carrierAlive = G.carrier && !G.carrier.dead;
  if (G.spawnQueue > 0 || G.enemies.length > 0 || carrierAlive) return;
  if (G.extraSpawns && G.extraSpawns.length > 0) return;

  // wave cleared — tally bonuses
  const mult = multOf(G.wave + 1);
  const ammoLeft = G.batteries.reduce((n, b) => n + (b.alive ? b.ammo : 0), 0);
  const citiesAlive = G.cities.filter((c) => c.alive).length;
  const ammoBonus = ammoLeft * CFG.AMMO_BONUS * mult;
  const cityBonus = citiesAlive * CFG.CITY_BONUS * mult;
  addScore(ammoBonus + cityBonus);

  // rebuild one city after every two cleared waves (if any survived)
  let rebuilt = false;
  G.clearedWaves++;
  if (G.clearedWaves % CFG.REBUILD_EVERY === 0 && citiesAlive > 0) {
    const dead = G.cities.find((c) => !c.alive);
    if (dead) {
      dead.alive = true;
      dead.blocks = makeCityBlocks(dead.x).blocks;
      rebuilt = true;
    }
  }

  // re-arm batteries for the bonus display (ammo was already counted)
  const rows = [
    ["INTERCEPTORS LEFT ×" + mult, ammoBonus],
    ["CITIES STANDING ×" + mult, cityBonus],
  ];
  const el = $("bonus-list");
  el.innerHTML = "";
  for (const [label, pts] of rows) {
    const row = document.createElement("div");
    row.className = "row";
    const l = document.createElement("span");
    l.textContent = label;
    const p = document.createElement("span");
    p.className = "pts";
    p.textContent = "+" + pts;
    row.appendChild(l);
    row.appendChild(p);
    el.appendChild(row);
  }
  $("rebuild-note").textContent = rebuilt
    ? "ENGINEERS REBUILT A CITY"
    : G.clearedWaves % CFG.REBUILD_EVERY === 0 && citiesAlive === 0
      ? "no cities left to rebuild"
      : "";

  if (citiesAlive === 0) {
    gameOver();
    return;
  }

  SFX.levelClear();
  G.state = "waveClear";
  G.clearT = 3.0;
  showScreen("wave-clear");
}

// ---------- flow ----------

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
  addScore(CFG.WIN_BONUS, W / 2, 120, "#ffd44d");
  SFX.win();
  Music.play("menu");
  $("win-title").textContent = "ALL WAVES REPELLED!";
  $("win-final").textContent = G.score;
  renderScoreList("win-list");
  showScoreForm("win");
  showScreen("win");
}

// ---------- update effects ----------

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
  $("hud-wave").textContent = G.state === "menu" ? "—" : (G.wave + 1) + " / " + WAVES.length;
  $("hud-mult").textContent = "×" + multOf(G.wave + 1);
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
  G.clearedWaves = 0;
  G.paused = false;
  G.extraSpawns = [];
  Audio.init();
  setupGround();
  startWave(0);
}

function toMenu() {
  G.state = "menu";
  G.paused = false;
  G.cities = [];
  G.batteries = [];
  G.enemies = [];
  G.interceptors = [];
  G.blasts = [];
  G.carrier = null;
  G.popups = [];
  G.parts = [];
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
    Music.play(WAVES[G.wave].boss ? "boss" : "gameplay");
  }
}

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

function canvasPos(e) {
  const r = document.getElementById("game-canvas").getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / r.width * W,
    y: (e.clientY - r.top) / r.height * H,
  };
}

function setupInput() {
  window.addEventListener("mousemove", (e) => {
    G.aim = canvasPos(e);
  });

  window.addEventListener("mousedown", (e) => {
    if (G.state !== "playing" || G.paused) return;
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (e.button === 2) { useSmartBomb(); return; }
    if (e.button !== 0) return;
    const p = canvasPos(e);
    launchAt(p.x, p.y);
  });

  window.addEventListener("contextmenu", (e) => e.preventDefault());

  window.addEventListener("keydown", (e) => {
    const typing = document.activeElement && document.activeElement.tagName === "INPUT";
    if (typing) return;

    switch (e.code) {
      case "KeyX": case "KeyC": useSmartBomb(); break;
      case "KeyP": case "Escape": togglePause(); break;
      case "KeyM": toggleMute(); break;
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
  setupGround(); // so the menu shows the skyline behind the overlay
  renderScoreList("menu-list");
  showScreen("menu");
  Music.play("menu"); // retries on the first gesture if autoplay is blocked
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

init();
