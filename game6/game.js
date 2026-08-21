let G = {};
let rafId = null;

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const comboMultiplier = () => 1 + Math.floor(G.combo / 5);

function pushBullet(b) { if (G.bullets.length < CFG.MAX_BULLETS) G.bullets.push(b); }
function pushEBullet(b) { if (G.ebullets.length < CFG.MAX_EBULLETS) G.ebullets.push(b); }

function spawnText(x, y, text, color, size) {
  if (G.particles.length >= CFG.MAX_PARTICLES) return;
  G.particles.push({ x, y, text, color: color || "#fff", size: size || 13, life: 1.0, maxLife: 1.0, vx: 0, vy: -40, type: "text" });
}

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n && G.particles.length < CFG.MAX_PARTICLES; i++) {
    const a = Math.PI * 2 * i / n + Math.random() * 0.5;
    const s = speed * (0.5 + Math.random() * 0.5);
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, maxLife: 0.8, color, size: 1.5 + Math.random() * 2, type: "dot" });
  }
}

function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.type === "dot") { p.vy += 60 * dt; p.vx *= 0.97; p.vy *= 0.97; }
    p.life -= dt;
    if (p.life <= 0) G.particles.splice(i, 1);
  }
}

function applyUpgrades() {
  const p = G.player;
  const ul = G.upLevels;
  p.dmg = CFG.PLAYER_DMG * Math.pow(1.15, ul.dmg || 0);
  p.fireDelay = CFG.PLAYER_FIRE_DELAY / Math.pow(1.12, ul.rate || 0);
  p.speed = CFG.PLAYER_SPEED * Math.pow(1.08, ul.speed || 0);
  p.maxHp = CFG.PLAYER_HP + 25 * (ul.vitality || 0);
  p.pierce = ul.pierce || 0;
  p.hp = Math.min(p.hp, p.maxHp);
  p.lives = ul.lives != null ? CFG.START_LIVES + ul.lives : CFG.START_LIVES;
}

function makePlayer() {
  return {
    x: CFG.W / 2, y: CFG.H / 2, vx: 0, vy: 0,
    ax: 1, ay: 0, hurtTimer: 0, hurtFlash: false,
    hp: CFG.PLAYER_HP, maxHp: CFG.PLAYER_HP,
    fireTimer: 0, fireRate: 0, spreadShot: 0, homingShot: 0,
    shield: false, nukeActive: false, nukeTimer: 0,
    dmg: CFG.PLAYER_DMG, fireDelay: CFG.PLAYER_FIRE_DELAY,
    speed: CFG.PLAYER_SPEED, pierce: 0, lives: CFG.START_LIVES,
  };
}

function genWaves(levelIdx) {
  const waves = [];
  const nWaves = CFG.WAVES_PER_LEVEL[levelIdx];
  const pool = getPool(levelIdx);
  for (let w = 0; w < nWaves; w++) {
    const groups = [];
    const nGroups = 1 + Math.floor(Math.random() * (1 + levelIdx * 0.3));
    for (let g = 0; g < nGroups; g++) {
      const types = pool[Math.min(w, pool.length - 1)];
      const type = Array.isArray(types) ? types[randi(0, types.length - 1)] : types;
      const count = 2 + levelIdx + w + g;
      groups.push({ type, count, gap: 0.4 - Math.min(0.2, levelIdx * 0.015) });
    }
    waves.push({ groups, delay: 2.5 + w * 0.5 });
  }
  return waves;
}

function getPool(levelIdx) {
  const pools = [
    ["drifter", "blitzer"],
    ["drifter", "blitzer", "turret"],
    ["drifter", "turret", "bruiser"],
    ["blitzer", "turret", "bomber", "shooter"],
    ["turret", "bruiser", "bomber", "shooter"],
    ["blitzer", "turret", "bruiser", "shooter", "swarm"],
    ["bomber", "shooter", "bruiser", "swarm"],
    ["turret", "bruiser", "shooter", "swarm", "blitzer"],
    ["bomber", "turret", "bruiser", "shooter", "swarm"],
    ["blitzer", "turret", "bruiser", "bomber", "shooter", "swarm"],
  ];
  return pools[levelIdx];
}

function spawnPoint(avoid) {
  for (let i = 0; i < 15; i++) {
    const x = rand(60, CFG.W - 60), y = rand(60, CFG.H - 60);
    if (avoid && dist({ x, y }, G.player) < 100) continue;
    return { x, y };
  }
  return { x: 30, y: 30 };
}

function spawnEnemy(type, x, y) {
  if (G.enemies.length >= CFG.MAX_ENEMIES) return;
  const def = ENEMY_TYPES[type];
  const sc = 1 + G.wave * 0.15;
  const hp = Math.ceil(def.hp * sc);
  G.enemies.push({
    type, x, y, vx: 0, vy: 0, hp, maxHp: hp,
    speed: def.speed * (1 + G.wave * 0.03),
    r: def.r, pts: def.pts, touch: def.touch, gold: def.gold,
    color: def.color, behavior: def.behavior, shoot: def.shoot,
    shootTimer: rand(0.5, 1.5), hitFlash: false, hurtTimer: 0,
  });
}

function spawnBoss() {
  const bt = BOSS_TYPES[G.level];
  G.boss = {
    ...bt,
    hp: bt.hp * (1 + G.level * 0.08),
    maxHp: bt.hp * (1 + G.level * 0.08),
    x: 0, y: 0, vx: 0, vy: 0,
    patternIdx: 0, patternTimer: 0,
    dashState: null, dashTimer: 0, dashTarget: { x: 0, y: 0 },
    roamTimer: 0, spawnScale: 2.0, gold: bt.gold,
    final: bt.final, name: bt.name,
    hitFlash: false, hurtTimer: 0,
  };
  const corners = [{ x: 60, y: 60 }, { x: CFG.W - 60, y: 60 }, { x: 60, y: CFG.H - 60 }, { x: CFG.W - 60, y: CFG.H - 60 }];
  const corner = corners[randi(0, 3)];
  G.boss.x = corner.x; G.boss.y = corner.y;
  Audio.sfx().bossIntro();
}

function bossShoot(b) {
  const sfx = Audio.sfx();
  const px = G.player.x, py = G.player.y;
  const pat = b.patterns[b.patternIdx % b.patterns.length];
  if (pat === "aimed") {
    const n = 3 + G.level;
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(py - b.y, px - b.x) + (i - (n - 1) / 2) * 0.2;
      pushEBullet({ x: b.x, y: b.y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, life: 2.5, dmg: 8 + G.level, color: "#ff6040" });
    }
  } else if (pat === "ring") {
    const n = 10 + G.level * 2;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n + G.time;
      pushEBullet({ x: b.x, y: b.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 3, dmg: 7 + G.level, color: "#ff4080" });
    }
  } else if (pat === "spiral") {
    const a = G.time * 3;
    pushEBullet({ x: b.x, y: b.y, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, life: 2.5, dmg: 8, color: "#e060f0" });
    pushEBullet({ x: b.x, y: b.y, vx: Math.cos(a + Math.PI) * 180, vy: Math.sin(a + Math.PI) * 180, life: 2.5, dmg: 8, color: "#e060f0" });
  } else if (pat === "dash") {
    b.dashState = "windup";
    b.dashTimer = 0.6;
    const ba = Math.atan2(py - b.y, px - b.x);
    b.dashTarget = { x: px, y: py };
  }
  sfx.eshoot();
}

function spawnPowerup(x, y) {
  if (G.powerups.length >= CFG.MAX_POWERUPS) return;
  const type = POWERUP_TYPES[randi(0, POWERUP_TYPES.length - 1)];
  G.powerups.push({ x, y, ...type, life: CFG.POWERUP_LIFE, vx: 0, vy: 0 });
}

function activatePowerup(pu) {
  const p = G.player;
  const sfx = Audio.sfx();
  sfx.powerup();
  burst(pu.x, pu.y, pu.color, 12, 80);
  switch (pu.id) {
    case "shield": p.shield = true; break;
    case "rapid": p.fireRate = pu.dur; p.spreadShot = 0; p.homingShot = 0; p.nukeActive = false; break;
    case "spread": p.spreadShot = pu.dur; p.fireRate = 0; p.homingShot = 0; p.nukeActive = false; break;
    case "homing": p.homingShot = pu.dur; p.fireRate = 0; p.spreadShot = 0; p.nukeActive = false; break;
    case "emp":
      sfx.emp();
      for (let i = G.enemies.length - 1; i >= 0; i--) {
        const e = G.enemies[i];
        G.score += e.pts;
        burst(e.x, e.y, e.color, 6, 60);
        G.gems += randi(e.gold[0], e.gold[1]);
        G.enemies.splice(i, 1);
      }
      G.ebullets.length = 0;
      if (G.boss) { G.boss.hp -= G.boss.maxHp * 0.2; G.boss.hitFlash = true; }
      break;
    case "nuke":
      sfx.nuke();
      p.nukeActive = true; p.nukeTimer = 5;
      for (let i = G.enemies.length - 1; i >= 0; i--) {
        const e = G.enemies[i];
        G.score += e.pts;
        burst(e.x, e.y, e.color, 8, 70);
        G.gems += randi(e.gold[0], e.gold[1]);
        G.enemies.splice(i, 1);
      }
      G.ebullets.length = 0;
      break;
  }
  spawnText(pu.x, pu.y - 20, pu.desc, pu.color, 11);
}

function openShop() {
  G.state = "shop";
  Music.pause();
  buildShopUI();
  $("shop-overlay").style.display = "flex";
  updateShopUI();
}

function buildShopUI() {
  const cont = $("shop-items");
  cont.innerHTML = "";
  for (const u of SHOP_UPGRADES) {
    const div = document.createElement("div");
    div.className = "shop-item";
    div.innerHTML = `<span class="shop-icon">${u.icon}</span><span class="shop-name">${u.name}</span><span class="shop-desc">${u.desc}</span>`;
    div.addEventListener("click", () => buyUpgrade(u));
    const btn = document.createElement("button");
    btn.className = "shop-btn";
    div.appendChild(btn);
    cont.appendChild(div);
  }
}

function upgradeCost(u) { const lvl = G.upLevels[u.id] || 0; return lvl < u.max ? u.costs[lvl] : null; }

function updateShopUI() {
  const items = $("shop-items").children;
  for (let i = 0; i < items.length; i++) {
    const u = SHOP_UPGRADES[i];
    const cost = upgradeCost(u);
    const lvl = G.upLevels[u.id] || 0;
    const btn = items[i].querySelector(".shop-btn");
    btn.disabled = cost === null || G.gems < cost;
    if (u.id === "heal") {
      btn.textContent = `${u.icon} Recover [${lvl}] ${u.costs[0]}g`;
    } else {
      btn.textContent = lvl >= u.max ? `MAX [${lvl}]` : `${u.icon} ${cost}g [${lvl}/${u.max}]`;
    }
  }
  $("gems-display").textContent = G.gems;
}

function buyUpgrade(u) {
  const sfx = Audio.sfx();
  const cost = upgradeCost(u);
  if (cost === null || G.gems < cost) { sfx.deny(); return; }
  sfx.buy();
  G.gems -= cost;
  if (!(u.id in G.upLevels)) G.upLevels[u.id] = 0;
  G.upLevels[u.id]++;
  if (u.id === "heal") {
    G.player.hp = Math.min(G.player.hp + Math.ceil(G.player.maxHp * 0.5), G.player.maxHp);
  } else if (u.id === "lives") {
    G.player.lives++;
  } else {
    applyUpgrades();
  }
  updateShopUI();
}

function showScreen(name) {
  hideAllScreens();
  const el = $(name);
  if (el) el.style.display = "flex";
}

function hideAllScreens() {
  ["menu", "level-overlay", "pause-overlay", "over", "win", "win-entry", "shop-overlay"].forEach(s => {
    const el = $(s); if (el) el.style.display = "none";
  });
}

function showBossBar(name) {
  $("boss-name").textContent = name;
  $("boss-bar").style.display = "block";
  $("boss-hp-bar").style.width = "100%";
}

function updateBossBar(ratio) {
  $("boss-hp-bar").style.width = `${clamp(ratio, 0, 1) * 100}%`;
}

function hideBossBar() { $("boss-bar").style.display = "none"; }

function hurtPlayer(dmg) {
  const p = G.player;
  if (p.hurtTimer > 0) return;
  if (p.nukeActive) return;
  if (p.shield) {
    p.shield = false;
    p.hurtTimer = CFG.HURT_INV;
    p.hurtFlash = true;
    burst(p.x, p.y, "#40d0ff", 8, 60);
    Audio.sfx().hit();
    return;
  }
  p.hp -= dmg;
  p.hurtTimer = CFG.HURT_INV;
  p.hurtFlash = true;
  G.shake = 8;
  Audio.sfx().hurt();
  burst(p.x, p.y, "#f44", 6, 50);
  if (p.hp <= 0) loseLife();
}

function loseLife() {
  G.player.lives--;
  burst(G.player.x, G.player.y, "#f44", 15, 80);
  Audio.sfx().die();
  G.shake = 12;
  if (G.player.lives <= 0) { endGame(false); return; }
  G.player.hp = G.player.maxHp;
  G.player.x = CFG.W / 2; G.player.y = CFG.H / 2;
  G.player.hurtTimer = 1.5;
  G.player.shield = false;
}

function updateHud() {
  $("score").textContent = G.score.toLocaleString();
  $("best").textContent = G.best.toLocaleString();
  $("gems").textContent = G.gems;
  $("lives").textContent = "x".repeat(Math.max(0, G.player.lives));
  const hpEl = $("hp-bar");
  hpEl.style.width = `${clamp(G.player.hp / G.player.maxHp, 0, 1) * 100}%`;
  hpEl.classList.toggle("low", G.player.hp / G.player.maxHp <= 0.3);
  if (G.combo >= 5) { $("combo").textContent = `x${comboMultiplier()}`; $("combo").style.opacity = "1"; }
  else { $("combo").style.opacity = "0.3"; }
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * CFG.W / r.width, y: (e.clientY - r.top) * CFG.H / r.height };
}

let canvas;
const Input = { mouse: { x: 0, y: 0, down: false }, keys: {}, touch: { active: false, ax: 0, ay: 0, dx: 0, dy: 0 } };

function setupInput() {
  canvas = $("game-canvas");
  canvas.addEventListener("mousemove", (e) => {
    const p = canvasPos(e);
    Input.mouse.x = p.x; Input.mouse.y = p.y;
  });
  canvas.addEventListener("mousedown", (e) => { Input.mouse.down = true; e.preventDefault(); });
  canvas.addEventListener("mouseup", () => { Input.mouse.down = false; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const p = canvasPos(t);
    Input.touch.active = true;
    Input.touch.ax = p.x; Input.touch.ay = p.y;
    Input.mouse.down = true;
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const p = canvasPos(t);
    Input.touch.dx = p.x - Input.touch.ax;
    Input.touch.dy = p.y - Input.touch.ay;
  }, { passive: false });
  canvas.addEventListener("touchend", (e) => {
    e.preventDefault();
    Input.touch.active = false; Input.touch.dx = 0; Input.touch.dy = 0;
    Input.mouse.down = false;
  }, { passive: false });
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    Input.keys[k] = true;
    if (e.key === " ") e.preventDefault();
    if (e.key === "Escape" || k === "p") togglePause();
    if (k === "m") setAllMuted(G.muted = !G.muted);
  });
  window.addEventListener("keyup", (e) => { Input.keys[e.key.toLowerCase()] = false; });
  $("mute-btn").addEventListener("click", () => { setAllMuted(G.muted = !G.muted); });
}

function firstGesture() {
  Audio.init();
  if (G.state === "menu") Music.play("menu");
}

function togglePause() {
  if (G.state === "playing") { G.state = "paused"; G.pausedFrom = "playing"; Music.pause(); showScreen("pause-overlay"); }
  else if (G.state === "shop") { G.state = "paused"; G.pausedFrom = "shop"; Music.pause(); showScreen("pause-overlay"); }
  else if (G.state === "paused") {
    hideAllScreens();
    if (G.pausedFrom === "shop") {
      G.state = "shop"; buildShopUI(); updateShopUI(); $("shop-overlay").style.display = "flex";
    } else {
      G.state = "playing"; Music.play("play");
    }
  }
}

function startLevel(idx) {
  G.level = idx;
  G.wave = 0;
  G.state = "intro";
  G.introT = CFG.INTRO_T;
  G.spawnQueue = [];
  G.enemies = [];
  G.boss = null;
  G.ebullets = [];
  G.bullets = [];
  G.powerups = [];
  G.particles = [];
  G.waveDefs = [];
  G.waveTimer = 0;
  G.bossActive = false;
  G.combo = 0; G.comboTimer = 0;
  G.player.x = CFG.W / 2; G.player.y = CFG.H / 2;
  G.player.hp = G.player.maxHp;
  G.player.shield = false; G.player.fireRate = 0;
  G.player.spreadShot = 0; G.player.homingShot = 0;
  G.player.nukeActive = false; G.player.nukeTimer = 0;
  G.player.fireTimer = 0; G.player.hurtTimer = 0;
  G.player.hurtFlash = false;
  $("level-name").textContent = LEVEL_NAMES[G.level];
  hideBossBar();
  showScreen("level-overlay");
}

function startGame() {
  G.score = 0; G.gems = 0; G.level = 0;
  G.upLevels = {};
  G.best = (HighScores.load()[0] || { score: 0 }).score;
  G.player = makePlayer();
  applyUpgrades();
  G.shake = 0; G.time = 0; G.state = "playing";
  $("hud").classList.remove("hidden");
  startLevel(0);
}

function endGame(win) {
  G.state = win ? "win" : "over";
  Music.pause();
  const winBonus = win ? Math.ceil(G.player.hp / G.player.maxHp * 500) : 0;
  G.score += winBonus;
  if (G.score > G.best) G.best = G.score;
  if (!win) Audio.sfx().over();
  const qualifies = HighScores.qualifies(G.score);
  if (win) {
    $("win-final-score").textContent = G.score.toLocaleString();
    $("win-score-bonus").textContent = winBonus > 0 ? `+${winBonus} HP bonus` : "";
    $("win-final-score-entry").textContent = G.score.toLocaleString();
    showScreen(qualifies ? "win-entry" : "win");
  } else {
    $("final-score").textContent = G.score.toLocaleString();
    $("score-bonus").textContent = winBonus > 0 ? `+${winBonus} HP bonus` : "";
    $("score-entry-form").style.display = qualifies ? "flex" : "none";
    showScreen("over");
  }
  const list = HighScores.load();
  const listEl = $("score-list");
  const winListEl = $("win-score-list");
  const winEntryListEl = $("win-entry-list");
  listEl.innerHTML = "";
  if (winListEl) winListEl.innerHTML = "";
  if (winEntryListEl) winEntryListEl.innerHTML = "";
  for (let i = 0; i < Math.min(10, list.length); i++) {
    const e = list[i];
    listEl.innerHTML += `<li>${e.name} - ${e.score.toLocaleString()}</li>`;
    if (winListEl) winListEl.innerHTML += `<li>${e.name} - ${e.score.toLocaleString()}</li>`;
    if (winEntryListEl) winEntryListEl.innerHTML += `<li>${e.name} - ${e.score.toLocaleString()}</li>`;
  }
}

function toMenu() {
  hideAllScreens();
  G.state = "menu";
  Music.play("menu");
  applyUpgrades();
  $("hud").classList.add("hidden");
  showScreen("menu");
  const list = HighScores.load();
  const el = $("menu-highscores");
  el.innerHTML = "";
  for (let i = 0; i < Math.min(10, list.length); i++) {
    el.innerHTML += `<li>${list[i].name} - ${list[i].score.toLocaleString()}</li>`;
  }
}

function update(dt) {
  const s = G.state;
  if (s === "menu" || s === "over" || s === "win" || s === "paused") {
    updateParticles(dt); return;
  }
  if (s === "intro") {
    G.introT -= dt;
    updateParticles(dt);
    if (G.introT <= 0) {
      G.state = "playing";
      hideAllScreens();
      G.waveTimer = 1.5;
      G.waveDefs = genWaves(G.level);
      G.wave = 0;
      G.bossActive = false;
    }
    return;
  }
  if (s !== "playing") { updateParticles(dt); return; }

  const p = G.player;
  const sfx = Audio.sfx();
  G.time += dt;
  G.shake *= 0.9;
  if (G.shake < 0.2) G.shake = 0;

  // Powerup timers
  p.fireRate = Math.max(0, p.fireRate - dt);
  p.spreadShot = Math.max(0, p.spreadShot - dt);
  p.homingShot = Math.max(0, p.homingShot - dt);
  if (p.nukeActive) { p.nukeTimer -= dt; if (p.nukeTimer <= 0) p.nukeActive = false; }
  if (p.hurtTimer > 0) { p.hurtTimer -= dt; p.hurtFlash = p.hurtTimer > 0; }
  if (G.comboTimer > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 0; }

  // Movement
  let mx = 0, my = 0;
  if (Input.keys["w"] || Input.keys["arrowup"]) my -= 1;
  if (Input.keys["s"] || Input.keys["arrowdown"]) my += 1;
  if (Input.keys["a"] || Input.keys["arrowleft"]) mx -= 1;
  if (Input.keys["d"] || Input.keys["arrowright"]) mx += 1;
  if (Input.touch.active && (Math.abs(Input.touch.dx) > 5 || Math.abs(Input.touch.dy) > 5)) {
    mx = Input.touch.dx; my = Input.touch.dy;
  }
  const ml = Math.sqrt(mx * mx + my * my);
  if (ml > 0) { mx /= ml; my /= ml; }
  p.vx = mx * p.speed; p.vy = my * p.speed;
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.x = clamp(p.x, CFG.PLAYER_R, CFG.W - CFG.PLAYER_R);
  p.y = clamp(p.y, CFG.PLAYER_R, CFG.H - CFG.PLAYER_R);

  // Aiming
  if (Input.touch.active && ml > 10) {
    p.ax = mx; p.ay = my;
  } else {
    p.ax = Input.mouse.x - p.x;
    p.ay = Input.mouse.y - p.y;
  }

  // Firing
  const fireHeld = Input.mouse.down || Input.keys[" "] || Input.touch.active;
  p.fireTimer -= dt;
  const effectiveDelay = p.fireRate > 0 ? p.fireDelay / 2 : p.fireDelay;
  if (fireHeld && p.fireTimer <= 0) {
    p.fireTimer = effectiveDelay;
    const n = p.spreadShot > 0 ? 3 : 1;
    const spread = 0.22;
    const baseA = Math.atan2(p.ay, p.ax);
    for (let i = 0; i < n; i++) {
      const a = n === 1 ? baseA : baseA - spread / 2 + spread * i / Math.max(1, n - 1);
      const bx = Math.cos(a) * CFG.BULLET_SPEED;
      const by = Math.sin(a) * CFG.BULLET_SPEED;
      pushBullet({
        x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14,
        vx: bx, vy: by, life: CFG.BULLET_LIFE, dmg: p.dmg,
        pierce: p.pierce, homing: p.homingShot > 0, target: null,
      });
    }
    sfx.shoot();
  }

  // Wave director
  if (G.wave < G.waveDefs.length && !G.bossActive) {
    G.waveTimer -= dt;
    if (G.waveTimer <= 0) {
      const wave = G.waveDefs[G.wave];
      let totalSpawns = 0;
      for (const g of wave.groups) totalSpawns += g.count;
      let spawnIdx = 0;
      for (const group of wave.groups) {
        for (let i = 0; i < group.count; i++) {
          const sp = spawnPoint(G.player);
          G.spawnQueue.push({ type: group.type, x: sp.x, y: sp.y, r: ENEMY_TYPES[group.type].r, t: (totalSpawns - spawnIdx - 1) * CFG.SPAWN_GAP });
          spawnIdx++;
        }
      }
      G.waveTimer = wave.delay || 4;
      G.wave++;
      $("wave-display").textContent = `Wave ${G.wave + 1}/${CFG.WAVES_PER_LEVEL[G.level]}`;
    }
  }

  // Spawn queue
  for (let i = G.spawnQueue.length - 1; i >= 0; i--) {
    G.spawnQueue[i].t -= dt;
    if (G.spawnQueue[i].t <= 0) {
      const sq = G.spawnQueue[i];
      spawnEnemy(sq.type, sq.x, sq.y);
      G.spawnQueue.splice(i, 1);
    }
  }

  // Update enemies
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    e.hurtTimer = Math.max(0, e.hurtTimer - dt);
    e.hitFlash = e.hurtTimer > 0;
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    switch (e.behavior) {
      case "chase":
        e.vx = Math.cos(a) * e.speed; e.vy = Math.sin(a) * e.speed; break;
      case "erratic":
        e.vx = Math.cos(a) * e.speed + Math.sin(G.time * 8 + i) * 60;
        e.vy = Math.sin(a) * e.speed + Math.cos(G.time * 7 + i) * 60; break;
      case "swarm":
        e.vx = Math.cos(a) * e.speed; e.vy = Math.sin(a) * e.speed; break;
      case "bomber":
        e.vx = Math.cos(a) * e.speed; e.vy = Math.sin(a) * e.speed; break;
      case "shoot": {
        const d = dist(e, p);
        const desiredDist = 160 + G.level * 8;
        if (d > desiredDist + 30) { e.vx = Math.cos(a) * e.speed; e.vy = Math.sin(a) * e.speed; }
        else if (d < desiredDist - 30) { e.vx = -Math.cos(a) * e.speed * 0.5; e.vy = -Math.sin(a) * e.speed * 0.5; }
        else { e.vx = Math.cos(a + Math.PI / 2) * e.speed * 0.4; e.vy = Math.sin(a + Math.PI / 2) * e.speed * 0.4; }
        if (e.shoot) {
          e.shootTimer -= dt;
          if (e.shootTimer <= 0 && d < 400) {
            e.shootTimer = e.shoot.cd[0] + Math.random() * (e.shoot.cd[1] - e.shoot.cd[0]);
            const bn = e.shoot.n || 1;
            for (let j = 0; j < bn; j++) {
              const sa = bn === 1 ? a : a - (e.shoot.spread || 0.3) / 2 + (e.shoot.spread || 0.3) * j / Math.max(1, bn - 1);
              pushEBullet({ x: e.x, y: e.y, vx: Math.cos(sa) * e.shoot.speed, vy: Math.sin(sa) * e.shoot.speed, life: 2.5, dmg: e.shoot.dmg, color: "#ff6040" });
            }
            sfx.eshoot();
          }
        }
        break;
      }
    }
    e.x += e.vx * dt; e.y += e.vy * dt;
    e.x = clamp(e.x, 10, CFG.W - 10); e.y = clamp(e.y, 10, CFG.H - 10);
  }

  // Update boss
  if (G.boss) {
    const b = G.boss;
    b.hurtTimer = Math.max(0, b.hurtTimer - dt);
    b.hitFlash = b.hurtTimer > 0;
    if (b.spawnScale > 1) { b.spawnScale -= dt * 2; }
    if (b.spawnScale <= 1) {
      b.patternTimer += dt;
      if (b.dashState === "windup") {
        b.dashTimer -= dt;
        if (b.dashTimer <= 0) { b.dashState = "charging"; b.dashTimer = 0.4; }
      } else if (b.dashState === "charging") {
        b.dashTimer -= dt;
        const ca = Math.atan2(b.dashTarget.y - b.y, b.dashTarget.x - b.x);
        b.vx = Math.cos(ca) * 350; b.vy = Math.sin(ca) * 350;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.x = clamp(b.x, b.r, CFG.W - b.r); b.y = clamp(b.y, b.r, CFG.H - b.r);
        pushEBullet({ x: b.x, y: b.y, vx: Math.cos(ca) * 220, vy: Math.sin(ca) * 220, life: 2, dmg: 10, color: "#ff2020" });
        if (b.dashTimer <= 0) { b.dashState = null; }
      } else {
        const px = G.player.x, py = G.player.y;
        const ba = Math.atan2(py - b.y, px - b.x);
        const desiredDist = 140 + G.level * 5;
        const bd = dist(b, p);
        if (bd > desiredDist + 40) { b.vx = Math.cos(ba) * b.speed; b.vy = Math.sin(ba) * b.speed; }
        else if (bd < desiredDist - 40) { b.vx = -Math.cos(ba) * b.speed; b.vy = -Math.sin(ba) * b.speed; }
        else { b.vx = Math.cos(ba + Math.PI / 2) * b.speed * 0.6; b.vy = Math.sin(ba + Math.PI / 2) * b.speed * 0.6; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.x = clamp(b.x, b.r, CFG.W - b.r); b.y = clamp(b.y, b.r, CFG.H - b.r);
        if (b.patternTimer >= 2.5) { b.patternTimer = 0; b.patternIdx++; bossShoot(b); }
      }
    }
    updateBossBar(b.hp / b.maxHp);
  }

  // Update player bullets
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    if (b.homing && G.enemies.length > 0) {
      if (!b.target || b.target.hp <= 0 || dist(b, b.target) > 200) {
        let nearest = null, nearD = Infinity;
        for (const e of G.enemies) {
          const d = dist(b, e);
          if (d < nearD) { nearest = e; nearD = d; }
        }
        b.target = nearest;
      }
      if (b.target) {
        const ta = Math.atan2(b.target.y - b.y, b.target.x - b.x);
        const ca = Math.atan2(b.vy, b.vx);
        const diff = ta - ca;
        const turn = 3.5 * dt;
        const nd = Math.max(-turn, Math.min(turn, diff));
        const na = ca + nd;
        b.vx = Math.cos(na) * CFG.BULLET_SPEED;
        b.vy = Math.sin(na) * CFG.BULLET_SPEED;
      }
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > CFG.W + 20 || b.y < -20 || b.y > CFG.H + 20) {
      G.bullets.splice(i, 1);
    }
  }

  // Update enemy bullets
  for (let i = G.ebullets.length - 1; i >= 0; i--) {
    const eb = G.ebullets[i];
    eb.x += eb.vx * dt; eb.y += eb.vy * dt;
    eb.life -= dt;
    if (eb.life <= 0 || eb.x < -20 || eb.x > CFG.W + 20 || eb.y < -20 || eb.y > CFG.H + 20) {
      G.ebullets.splice(i, 1);
    }
  }

  // Update powerups
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const pu = G.powerups[i];
    pu.life -= dt;
    if (pu.life <= 0) { G.powerups.splice(i, 1); continue; }
    const d = dist(pu, p);
    if (d < CFG.POWERUP_MAGNET + 20) {
      const pa = Math.atan2(p.y - pu.y, p.x - pu.x);
      const ps = pu.dur === 0 ? 150 : 100;
      pu.x += Math.cos(pa) * ps * dt;
      pu.y += Math.sin(pa) * ps * dt;
    }
    if (d < CFG.PLAYER_R + 14) { activatePowerup(pu); G.powerups.splice(i, 1); }
  }

  // Collision: bullets vs enemies
  for (let bi = G.bullets.length - 1; bi >= 0; bi--) {
    const b = G.bullets[bi];
    for (let ei = G.enemies.length - 1; ei >= 0; ei--) {
      const e = G.enemies[ei];
      if (dist(b, e) < e.r + CFG.BULLET_R) {
        e.hp -= b.dmg;
        e.hurtTimer = 0.1;
        burst(b.x, b.y, e.color, 3, 40);
        Audio.sfx().hit();
        b.pierce--;
        if (e.hp <= 0) {
          const mult = comboMultiplier();
          const pts = e.pts * mult;
          G.score += pts;
          if (mult > 1) spawnText(e.x, e.y - 10, `${pts} (x${mult})`, "#ffe080", 12);
          else spawnText(e.x, e.y - 10, `${pts}`, "#fff", 11);
          G.gems += randi(e.gold[0], e.gold[1]);
          burst(e.x, e.y, e.color, 8, 60);
          Audio.sfx().kill(parseInt(e.color.replace("#", ""), 16) % 500 + 200);
          G.combo++; G.comboTimer = CFG.COMBO_WINDOW;
          if (Math.random() < 0.25) spawnPowerup(e.x, e.y);
          G.enemies.splice(ei, 1);
        }
        if (b.pierce < 0) { G.bullets.splice(bi, 1); break; }
      }
    }
  }

  // Collision: bullets vs boss
  if (G.boss) {
    const b = G.boss;
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const bl = G.bullets[i];
      if (dist(bl, b) < b.r * b.spawnScale + CFG.BULLET_R) {
        b.hp -= bl.dmg;
        b.hurtTimer = 0.08;
        bl.pierce--;
        burst(bl.x, bl.y, b.color, 3, 40);
        Audio.sfx().hit();
        if (b.hp <= 0) {
          G.score += b.gold * 10;
          spawnText(b.x, b.y, `${b.gold * 10}`, "#ffe080", 16);
          G.gems += b.gold;
          burst(b.x, b.y, b.color, 20, 100);
          Audio.sfx().bigboom();
          G.shake = 15;
          G.boss = null;
          hideBossBar();
          break;
        }
        if (bl.pierce < 0) { G.bullets.splice(i, 1); continue; }
      }
    }
  }

  // Collision: enemies vs player
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.behavior === "bomber" && dist(e, p) < 35) {
      hurtPlayer(12);
      burst(e.x, e.y, "#ff4040", 12, 80);
      Audio.sfx().bigboom();
      G.shake = 10;
      G.enemies.splice(i, 1);
      continue;
    }
    if (dist(e, p) < e.r + CFG.PLAYER_R) {
      hurtPlayer(e.touch);
    }
  }

  // Collision: enemy bullets vs player
  for (let i = G.ebullets.length - 1; i >= 0; i--) {
    const eb = G.ebullets[i];
    if (dist(eb, p) < CFG.PLAYER_R + 4) {
      hurtPlayer(eb.dmg);
      G.ebullets.splice(i, 1);
    }
  }

  // Collision: boss body vs player
  if (G.boss && G.boss.spawnScale <= 1 && G.boss.dashState !== "windup") {
    if (dist(G.boss, p) < G.boss.r + CFG.PLAYER_R) {
      hurtPlayer(12);
    }
  }

  // Wave completion -> boss or next wave
  if (!G.bossActive && G.wave >= G.waveDefs.length && G.enemies.length === 0 && G.spawnQueue.length === 0) {
    spawnBoss();
    G.bossActive = true;
    showBossBar(G.boss.name);
  }

  // Boss death -> shop or win
  if (G.bossActive && !G.boss) {
    if (G.level < CFG.MAX_WAVE - 1) {
      G.state = "shop";
      Music.pause();
      Audio.sfx().floorClear();
      setTimeout(() => { if (G.state === "shop") openShop(); }, 300);
    } else {
      Audio.sfx().win();
      setTimeout(() => { if (G.state === "playing") endGame(true); }, 500);
    }
  }

  updateHud();
  updateParticles(dt);
}

// High score entry
function submitScore() {
  const nameEl = G.state === "win" ? $("win-entry-name") : $("score-name");
  if (!nameEl) return;
  const name = (nameEl.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) || "UNK";
  HighScores.add(name, G.score);
  nameEl.value = "";
  if (nameEl.form) nameEl.form.style.display = "none";
  showScreen(G.state);
}

// Main loop
let lastTime = 0;
function loop(ts) {
  const dt = Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  if (G.state === "playing" || G.state === "intro" || G.state === "paused") update(dt);
  else if (G.state === "shop") updateParticles(dt);
  Render.render();
  rafId = requestAnimationFrame(loop);
}

// Boot
(function boot() {
  const canvasEl = $("game-canvas");
  G.time = 0; G.state = "menu"; G.muted = false; G.shake = 0;
  G.score = 0; G.best = 0; G.gems = 0; G.level = 0;
  G.player = makePlayer();
  G.enemies = []; G.bullets = []; G.ebullets = [];
  G.spawnQueue = []; G.powerups = []; G.particles = [];
  G.boss = null;
  G.upLevels = {};

  const r = Render.boot(canvasEl);
  setupInput();
  applyUpgrades();

  $("start-btn").addEventListener("click", () => { firstGesture(); startGame(); });
  $("continue-btn").addEventListener("click", () => {
    $("shop-overlay").style.display = "none";
    Music.play("play");
    startLevel(G.level + 1);
  });
  $("resume-btn").addEventListener("click", () => {
    if (G.pausedFrom === "shop") {
      G.state = "shop"; hideAllScreens(); buildShopUI(); updateShopUI(); $("shop-overlay").style.display = "flex";
    } else {
      G.state = G.pausedFrom || "playing";
      hideAllScreens();
      Music.play("play");
    }
  });
  $("menu-btn").addEventListener("click", toMenu);
  $("menu-btn-over").addEventListener("click", toMenu);
  $("menu-btn-win").addEventListener("click", toMenu);
  $("over-retry").addEventListener("click", () => { firstGesture(); startGame(); });
  $("win-retry").addEventListener("click", () => { firstGesture(); startGame(); });
  $("win-retry-2").addEventListener("click", () => { firstGesture(); startGame(); });

  $("score-entry-form").addEventListener("submit", (e) => { e.preventDefault(); submitScore(); });
  $("win-entry-form").addEventListener("submit", (e) => { e.preventDefault(); submitScore(); });

  Music.play("menu");
  G.state = "menu";
  showScreen("menu");

  const list = HighScores.load();
  const menuListEl = $("menu-highscores");
  menuListEl.innerHTML = "";
  for (let i = 0; i < Math.min(10, list.length); i++) {
    const e = list[i];
    menuListEl.innerHTML += `<li>${e.name} - ${e.score.toLocaleString()}</li>`;
  }

  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);
})();
