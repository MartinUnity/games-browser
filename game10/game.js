// Neon Drift — game state, update loop, collisions, input, UI

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

const G = {
  state: "menu",
  wave: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.START_LIVES,
  bombs: 1,
  ship: { x: 0, y: 0, vx: 0, vy: 0, angle: 0, thrusting: false, deadT: 0, invulnT: 0, trail: [] },
  bullets: [],
  rocks: [],
  particles: [],
  popups: [],
  powerups: [],
  pwT: 0,
  fireCooldown: 0,
  spread: 1,
  spreadT: 0,
  rapidT: 0,
  shields: 0,
  shake: 0,
  flash: 0,
  introT: 0,
  clearT: 0,
  starfield: [],
  bossRef: null,
  keys: {},
  muted: false,
};

function rand(a, b) { return a + Math.random() * (b - a); }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 220;
    G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0.4 + Math.random() * 0.4, life: 0.8, color, size: 2 + Math.random() * 4 });
  }
}
function addPopup(x, y, txt, color) { G.popups.push({ x, y, txt, color, t: 1.0, life: 1.0 }); }

function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
    if (p.t <= 0) G.particles.splice(i, 1);
  }
}
function updatePopups(dt) {
  for (let i = G.popups.length - 1; i >= 0; i--) { G.popups[i].t -= dt; if (G.popups[i].t <= 0) G.popups.splice(i, 1); }
}

function initStarfield() {
  G.starfield = [];
  for (let i = 0; i < 90; i++) {
    G.starfield.push({ x: Math.random() * CFG.W, y: Math.random() * CFG.H, s: Math.random() < 0.7 ? 1 : 2, a: 0.3 + Math.random() * 0.7, color: Math.random() < 0.5 ? "#6a78b0" : "#9d8bff", p: Math.random() * 10 });
  }
}

function spawnRock(size, x, y, vx, vy) {
  const def = ROCK_TYPES[size];
  const r = {
    size, x, y, vx, vy,
    radius: def.radius,
    hp: def.hp, maxHp: def.hp,
    angle: Math.random() * Math.PI * 2,
    spin: rand(-1.2, 1.2),
    verts: rockVerts(def.radius),
    isBoss: size === "boss",
  };
  G.rocks.push(r);
  return r;
}

function rockSpawnAway() {
  for (let tries = 0; tries < 120; tries++) {
    const x = rand(0, CFG.W), y = rand(0, CFG.H);
    if (dist2(x, y, G.ship.x, G.ship.y) > 180 * 180) return [x, y];
  }
  return [rand(0, CFG.W), rand(0, CFG.H)];
}

function spawnWaveRocks() {
  const L = WAVES[G.wave];
  L.rocks.forEach(size => {
    const [x, y] = rockSpawnAway();
    const a = Math.random() * Math.PI * 2, sp = rand(30, 70);
    spawnRock(size, x, y, Math.cos(a) * sp, Math.sin(a) * sp);
  });
  if (L.boss) {
    const [x, y] = rockSpawnAway();
    const boss = spawnRock("boss", x, y, rand(-30, 30), rand(-30, 30));
    boss.hp = L.boss.hp; boss.maxHp = L.boss.hp;
    G.bossRef = boss;
  }
}

function spawnPowerup() {
  const total = POWERUPS.reduce((a, p) => a + p.w, 0);
  let r = Math.random() * total, def = POWERUPS[0];
  for (const p of POWERUPS) { r -= p.w; if (r <= 0) { def = p; break; } }
  for (let tries = 0; tries < 120; tries++) {
    const x = rand(60, CFG.W - 60), y = rand(60, CFG.H - 60);
    if (dist2(x, y, G.ship.x, G.ship.y) > 120 * 120 && !G.rocks.some(rk => dist2(x, y, rk.x, rk.y) < (rk.radius + 30) * (rk.radius + 30))) {
      G.powerups.push({ x, y, kind: def.id, icon: def.icon, color: def.color, dur: def.dur, t: CFG.POWERUP_LIFE, phase: Math.random() * Math.PI * 2 });
      return;
    }
  }
}

function respawnShip() {
  const s = G.ship;
  s.x = CFG.W / 2; s.y = CFG.H / 2;
  s.vx = 0; s.vy = 0;
  s.angle = -Math.PI / 2;
  s.thrusting = false;
  s.deadT = 0;
  s.invulnT = CFG.INVULN_T;
  s.trail = [];
}

function startWave(i) {
  G.wave = i;
  const L = WAVES[i];
  G.rocks = [];
  G.bullets = [];
  G.powerups = [];
  G.bossRef = null;
  G.fireCooldown = 0;
  G.spread = 1; G.spreadT = 0; G.rapidT = 0;
  respawnShip();
  spawnWaveRocks();
  G.pwT = CFG.POWERUP_EVERY[0] + Math.random() * (CFG.POWERUP_EVERY[1] - CFG.POWERUP_EVERY[0]);
  G.shake = 0; G.flash = 0;
  $("wave-num").textContent = "WAVE " + (i + 1);
  $("wave-name").textContent = L.name;
  $("wave-sub").textContent = L.boss ? "BOSS — " + L.boss.name : "Clear all rocks to advance";
  G.state = "intro";
  G.introT = 2.0;
  showScreen("wave-overlay");
  Music.play(L.boss ? "boss" : "play");
  updateHUD();
}

function startGame() {
  G.score = 0;
  G.lives = CFG.START_LIVES;
  G.bombs = 1;
  G.shields = 0;
  G.wave = 0;
  startWave(0);
}

// ---------- firing ----------

function tryFire() {
  if (G.state !== "play" || G.fireCooldown > 0) return;
  const rate = G.rapidT > 0 ? CFG.FIRE_RATE * 0.45 : CFG.FIRE_RATE;
  G.fireCooldown = rate;
  const n = G.spread;
  const baseAngle = G.ship.angle;
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 0.22;
    const a = baseAngle + off;
    G.bullets.push({
      x: G.ship.x + Math.cos(baseAngle) * 16,
      y: G.ship.y + Math.sin(baseAngle) * 16,
      vx: Math.cos(a) * CFG.BULLET_SPEED + G.ship.vx,
      vy: Math.sin(a) * CFG.BULLET_SPEED + G.ship.vy,
      t: CFG.BULLET_LIFE,
    });
  }
  SFX.shoot();
}

// ---------- per-play update ----------

function updatePlay(dt) {
  const s = G.ship;

  if (s.deadT > 0) {
    s.deadT -= dt;
    if (s.deadT <= 0) respawnShip();
    return;
  }

  if (G.keys.ArrowLeft || G.keys.KeyA) s.angle -= CFG.ROT * dt;
  if (G.keys.ArrowRight || G.keys.KeyD) s.angle += CFG.ROT * dt;

  s.thrusting = !!(G.keys.ArrowUp || G.keys.KeyW);
  if (s.thrusting) {
    s.vx += Math.cos(s.angle) * CFG.THRUST * dt;
    s.vy += Math.sin(s.angle) * CFG.THRUST * dt;
    if (Math.random() < 0.6) SFX.thrust();
    s.trail.push({ x: s.x, y: s.y });
    if (s.trail.length > CFG.TRAIL_LEN) s.trail.shift();
  } else {
    s.trail = [];
  }
  if (G.keys.ArrowDown || G.keys.KeyS) { s.vx *= CFG.BRAKE; s.vy *= CFG.BRAKE; }

  const sp = Math.hypot(s.vx, s.vy);
  if (sp > CFG.MAX_SPEED) { s.vx = s.vx / sp * CFG.MAX_SPEED; s.vy = s.vy / sp * CFG.MAX_SPEED; }
  const damp = Math.max(0.0, 1 - CFG.FRICTION * dt);
  s.vx *= damp; s.vy *= damp;

  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.x < 0) s.x += CFG.W; else if (s.x > CFG.W) s.x -= CFG.W;
  if (s.y < 0) s.y += CFG.H; else if (s.y > CFG.H) s.y -= CFG.H;

  G.fireCooldown = Math.max(0, G.fireCooldown - dt);
  if (G.keys.Space) tryFire();

  if (G.rapidT > 0) G.rapidT -= dt;
  if (G.spreadT > 0) { G.spreadT -= dt; if (G.spreadT <= 0) G.spread = 1; }

  // power-up drift + expiry
  G.pwT -= dt;
  if (G.pwT <= 0) {
    G.pwT = CFG.POWERUP_EVERY[0] + Math.random() * (CFG.POWERUP_EVERY[1] - CFG.POWERUP_EVERY[0]);
    if (G.powerups.length < 2) spawnPowerup();
  }
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const p = G.powerups[i];
    p.t -= dt; p.phase += dt;
    p.x += Math.cos(p.phase) * 10 * dt; p.y += Math.sin(p.phase * 1.3) * 10 * dt;
    if (p.x < 0) p.x += CFG.W; else if (p.x > CFG.W) p.x -= CFG.W;
    if (p.y < 0) p.y += CFG.H; else if (p.y > CFG.H) p.y -= CFG.H;
    if (p.t <= 0) G.powerups.splice(i, 1);
  }

  // bullets
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.t -= dt;
    if (b.x < 0) b.x += CFG.W; else if (b.x > CFG.W) b.x -= CFG.W;
    if (b.y < 0) b.y += CFG.H; else if (b.y > CFG.H) b.y -= CFG.H;
    if (b.t <= 0) G.bullets.splice(i, 1);
  }

  // rocks physics
  for (const r of G.rocks) {
    r.x += r.vx * dt; r.y += r.vy * dt;
    r.angle += r.spin * dt;
    if (r.x < -r.radius) r.x = CFG.W + r.radius; else if (r.x > CFG.W + r.radius) r.x = -r.radius;
    if (r.y < -r.radius) r.y = CFG.H + r.radius; else if (r.y > CFG.H + r.radius) r.y = -r.radius;
  }

  // bullet vs rock
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    let consumed = false;
    for (let j = G.rocks.length - 1; j >= 0; j--) {
      const r = G.rocks[j];
      if (dist2(b.x, b.y, r.x, r.y) < (r.radius + 3) * (r.radius + 3)) { bulletHitRock(b, r); consumed = true; break; }
    }
    if (consumed) G.bullets.splice(i, 1);
  }

  // ship vs rock
  for (let i = G.rocks.length - 1; i >= 0; i--) {
    const r = G.rocks[i];
    if (s.invulnT > 0) continue;
    if (dist2(s.x, s.y, r.x, r.y) < r.radius + CFG.SHIP_R) { shipHit(r); break; }
  }

  // ship/powerup
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const p = G.powerups[i];
    if (dist2(s.x, s.y, p.x, p.y) < 22 * 22) { collectPowerup(p); G.powerups.splice(i, 1); break; }
  }

  s.invulnT = Math.max(0, s.invulnT - dt);

  if (G.rocks.length === 0) waveCleared();
}

function bulletHitRock(b, r) {
  if (r.isBoss) {
    r.hp--;
    SFX.boss();
    G.shake = Math.max(G.shake, 0.4);
    burst(b.x, b.y, "#c060ff", 10);
    addPopup(r.x, r.y - r.radius, (r.maxHp - r.hp) + "/" + r.maxHp, "#c060ff");
    if (r.hp <= 0) destroyBoss(r);
    return;
  }
  r.hp--;
  if (r.hp <= 0) {
    const def = ROCK_TYPES[r.size];
    spawnDeath(r);
    G.score += def.score;
    if (r.size === "large") SFX.large(); else if (r.size === "medium") SFX.medium(); else SFX.small();
    addPopup(r.x, r.y, "+" + def.score, def.color);
    G.shake = Math.max(G.shake, r.size === "large" ? 0.5 : 0.3);
    removeRock(r);
  } else {
    SFX.hit();
    burst(b.x, b.y, ROCK_TYPES[r.size].color, 6);
  }
}

function spawnDeath(r) {
  const def = ROCK_TYPES[r.size];
  if (def.splits.length) {
    def.splits.forEach(size => {
      const a = Math.atan2(r.vy, r.vx) + rand(-0.6, 0.6);
      const sp = rand(60, 120);
      spawnRock(size, r.x, r.y, Math.cos(a) * sp, Math.sin(a) * sp);
    });
  }
  for (const v of r.verts) burst(r.x + v[0], r.y + v[1], def.color, 1);
}

function removeRock(r) { const i = G.rocks.indexOf(r); if (i >= 0) G.rocks.splice(i, 1); }

function destroyBoss(r) {
  SFX.boss();
  G.score += 2000;
  G.shake = 1.2; G.flash = 0.6;
  addPopup(r.x, r.y, "+2000", "#c060ff");
  for (let k = 0; k < 6; k++) {
    const a = Math.random() * Math.PI * 2, sp = rand(60, 140);
    spawnRock("small", r.x, r.y, Math.cos(a) * sp, Math.sin(a) * sp);
  }
  removeRock(r);
  G.bossRef = null;
}

function shipHit(r) {
  if (G.shields > 0) {
    G.shields--;
    SFX.shield();
    burst(G.ship.x, G.ship.y, "#7dffc0", 16);
    const a = Math.atan2(G.ship.y - r.y, G.ship.x - r.x);
    r.vx += Math.cos(a) * 120; r.vy += Math.sin(a) * 120;
    G.ship.vx = -Math.cos(G.ship.angle) * 180; G.ship.vy = -Math.sin(G.ship.angle) * 180;
    G.ship.invulnT = 1.0;
    return;
  }
  shipDestroyed();
}

function shipDestroyed() {
  G.lives--;
  SFX.die();
  G.shake = 1;
  burst(G.ship.x, G.ship.y, "#8fefff", 40);
  G.ship.deadT = 1.2;
  if (G.lives <= 0) { gameOver(); return; }
}

function collectPowerup(p) {
  SFX.powerup();
  burst(p.x, p.y, p.color, 14);
  if (p.kind === "rapid") { G.rapidT = p.dur; addPopup(p.x, p.y, "RAPID", "#ffe14d"); }
  else if (p.kind === "spread") { G.spread = 3; G.spreadT = p.dur; addPopup(p.x, p.y, "SPREAD", "#4de0ff"); }
  else if (p.kind === "shield") { G.shields = Math.min(3, G.shields + 1); addPopup(p.x, p.y, "SHIELD +1", "#7dffc0"); }
  else if (p.kind === "bomb") { G.bombs = Math.min(3, G.bombs + 1); addPopup(p.x, p.y, "BOMB +1", "#ff5d7a"); }
  updateHUD();
}

function useBomb() {
  if (G.state !== "play" || G.bombs <= 0) { SFX.deny(); return; }
  G.bombs--;
  SFX.bomb();
  G.flash = 0.6; G.shake = 1.2;
  for (let i = G.rocks.length - 1; i >= 0; i--) {
    const r = G.rocks[i];
    if (!r.isBoss) {
      G.score += ROCK_TYPES[r.size].score;
      spawnDeath(r);
      removeRock(r);
    }
  }
  if (G.bossRef) {
    G.bossRef.hp -= 6;
    burst(G.bossRef.x, G.bossRef.y, "#c060ff", 30);
    if (G.bossRef.hp <= 0) destroyBoss(G.bossRef);
    else { SFX.boss(); addPopup(G.bossRef.x, G.bossRef.y, "-6", "#c060ff"); }
  }
  updateHUD();
}

// ---------- end states ----------

function waveCleared() {
  if (G.state !== "play") return;
  const bonus = CFG.CLEAR_BONUS_BASE + (G.wave + 1) * 200 + G.lives * 50;
  G.score += bonus;
  G.state = "clear";
  G.clearT = 1.8;
  SFX.waveClear();
  $("clear-bonus").textContent = "Wave bonus +" + bonus;
  showScreen("clear-overlay");
  updateHUD();
}

function victory() {
  const bonus = G.lives * CFG.VICTORY_PER_LIFE;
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

// ---------- screens ----------

const SCREENS = ["menu", "wave-overlay", "pause-overlay", "clear-overlay", "over", "win"];

function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
}

function renderScoreList(el) {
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
  else { if (hudEl.classList.contains("hidden")) hudEl.classList.remove("hidden"); }
  setTxt("score", String(G.score));
  setTxt("best", String(Math.max(G.best, G.score)));
  const L = WAVES[G.wave] || WAVES[0];
  setTxt("wave", "WAVE " + (G.wave + 1) + " \u00B7 " + (L ? L.name : ""));
  setTxt("lives", "\u2665".repeat(Math.max(0, G.lives)));
  setTxt("bombs", "\u{1F4A3}".repeat(Math.min(3, G.bombs)));
  setTxt("shields", G.shields > 0 ? "\u{1F6E1}\uFE0F\u00D7" + G.shields : "");
  let buffs = "";
  if (G.rapidT > 0) buffs += `<span class="buff">\u26A1 ${Math.ceil(G.rapidT)}s</span>`;
  if (G.spread > 1) buffs += `<span class="buff">\u2731 ${Math.ceil(G.spreadT)}s</span>`;
  const bEl = $("buffs");
  if (bEl.innerHTML !== buffs) bEl.innerHTML = buffs;
  const bb = $("boss-bar");
  if (G.bossRef && G.state === "play") {
    bb.style.display = "block";
    $("boss-name").textContent = L.boss.name;
    $("boss-hp-bar").style.width = (100 * Math.max(0, G.bossRef.hp) / G.bossRef.maxHp) + "%";
  } else bb.style.display = "none";
}

// ---------- input ----------

window.addEventListener("keydown", (ev) => {
  const code = ev.code;
  if (code === "KeyM") { toggleMute(); return; }
  if (code === "KeyP" || code === "Escape") { togglePause(); return; }
  if (code === "KeyB") { useBomb(); return; }
  if (code === "Space" || code === "Enter") {
    ev.preventDefault();
    if (G.state === "menu") { SFX.click(); startGame(); return; }
    if (G.state === "pause") { togglePause(); return; }
    if (G.state === "over") { SFX.click(); startGame(); return; }
    if (G.state === "win") { SFX.click(); startGame(); return; }
    if (G.state === "clear" && G.clearT < 1.2) { G.clearT = 0.2; return; }
  }
  G.keys[code] = true;
});

window.addEventListener("keyup", (ev) => { G.keys[ev.code] = false; });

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
    Music.play(WAVES[G.wave] && WAVES[G.wave].boss ? "boss" : "play");
  }
}

// ---------- buttons ----------

$("start-btn").addEventListener("click", () => { Audio.init(); Music.init(); SFX.click(); startGame(); });
$("resume-btn").addEventListener("click", togglePause);
$("menu-btn").addEventListener("click", toMenu);
$("menu-btn-over").addEventListener("click", toMenu);
$("menu-btn-win").addEventListener("click", toMenu);
$("over-retry").addEventListener("click", () => { SFX.click(); startGame(); });
$("win-retry").addEventListener("click", () => { SFX.click(); startGame(); });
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

function toMenu() {
  G.state = "menu";
  G.ship = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, thrusting: false, deadT: 0, invulnT: 0, trail: [] };
  G.rocks = []; G.bullets = []; G.powerups = [];
  G.particles = []; G.popups = [];
  showScreen("menu");
  renderScoreList($("menu-highscores"));
  Music.play("menu");
  updateHUD();
}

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

function update(dt) {
  G.shake = Math.max(0, G.shake - dt * 2);
  G.flash = Math.max(0, G.flash - dt * 2.5);
  updateParticles(dt);
  updatePopups(dt);
  if (G.state === "intro") {
    G.introT -= dt;
    if (G.introT <= 0) { G.state = "play"; showScreen(null); }
  } else if (G.state === "play") {
    updatePlay(dt);
  } else if (G.state === "clear") {
    G.clearT -= dt;
    if (G.clearT <= 0) {
      if (G.wave >= WAVES.length - 1) victory();
      else startWave(G.wave + 1);
    }
  }
  updateHUD();
}

requestAnimationFrame(frame);
