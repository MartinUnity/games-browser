// Frostfall — game state, physics, collisions, input, UI

const $ = (id) => document.getElementById(id);

const G = {
  state: "menu",
  level: 1,
  score: 0,
  best: 0,
  lives: CFG.START_LIVES,
  fragments: 0,
  upgrades: { over: 0, bulk: 0, ammo: 0, score: 0, chain: 0, net: 0, life: 0 },
  crystals: [],
  crystalTotal: 0,
  balls: [],
  ballsLeft: 0,
  net: 0,
  powerups: [],
  particles: [],
  popups: [],
  zaps: [],
  combo: 1,
  comboT: 0,
  freezeT: 0,
  wideT: 0,
  pierceT: 0,
  multi: 0,
  shake: 0,
  time: 0,
  stateT: 0,
  aim: 0,
  launch: { x: CFG.LAUNCH_X, y: CFG.LAUNCH_Y },
  netBall: null,
  aimPreview: [],
  boss: null,
  coreTimer: 6,
  muted: false,
};

// ---- small helpers ----

function ballRadius() {
  return CFG.BASE_BALL_R * (1 + 0.12 * G.upgrades.bulk) * (G.wideT > 0 ? 1.4 : 1);
}

function ballDamage() {
  return 1 + G.upgrades.over;
}

function crystalsAlive() {
  let n = 0;
  for (const c of G.crystals) if (!c.dead) n++;
  return n;
}

function nearestCrystal(c, maxD) {
  let best = null, bd = maxD;
  for (const o of G.crystals) {
    if (o === c || o.dead) continue;
    const d = Math.hypot(o.x - c.x, o.y - c.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return [
    (e.clientX - rect.left) / rect.width * CFG.W,
    (e.clientY - rect.top) / rect.height * CFG.H,
  ];
}

function updateAim(x, y) {
  const dx = x - G.launch.x;
  const dy = G.launch.y - y; // positive when the pointer is above the launcher
  let ang = Math.atan2(dx, dy);
  G.aim = Math.max(-CFG.AIM_MAX, Math.min(CFG.AIM_MAX, ang));
  computePreview();
}

function computePreview() {
  const pts = [];
  let x = G.launch.x + Math.sin(G.aim) * 30;
  let y = G.launch.y - 40;
  let vx = Math.sin(G.aim) * CFG.FIRE_SPEED;
  let vy = -Math.cos(G.aim) * CFG.FIRE_SPEED;
  const r = ballRadius();
  const dt = 1 / 90;
  for (let i = 0; i < 46; i++) {
    vy += CFG.GRAV * dt;
    x += vx * dt;
    y += vy * dt;
    if (x < r) { x = r; vx = -vx * CFG.WALL_E; }
    else if (x > CFG.W - r) { x = CFG.W - r; vx = -vx * CFG.WALL_E; }
    if (y < r) { y = r; vy = -vy * CFG.WALL_E; }
    if (y > CFG.H) break;
    pts.push([x, y]);
  }
  G.aimPreview = pts;
}

// ---- level & crystals ----

function makeCrystal(type, x, y) {
  const def = CRYSTAL_TYPES[type];
  return {
    type, x, y, baseX: x, baseY: y,
    r: def.r, hp: def.hp,
    flash: 0, cd: 0, dead: false,
    phase: Math.random() * Math.PI * 2,
  };
}

function startLevel(n) {
  G.level = n;
  const lvl = LEVELS[n - 1];
  G.crystals = lvl.crystals.map(([t, x, y]) => makeCrystal(t, x, y));
  G.crystalTotal = lvl.crystals.length;
  G.balls = [];
  G.powerups = [];
  G.zaps = [];
  G.popups = [];
  G.ballsLeft = lvl.balls + G.upgrades.ammo;
  G.net = G.upgrades.net;
  G.netBall = null;
  G.combo = 1; G.comboT = 0;
  G.freezeT = 0; G.wideT = 0; G.pierceT = 0; G.multi = 0;
  G.shake = 0;
  G.time = 0;
  G.aim = 0;
  G.boss = lvl.boss ? G.crystals.find(c => c.type === "core") : null;
  G.coreTimer = 6;
  computePreview();
  if (lvl.boss) Music.play("boss"); else Music.play("play");
  G.state = "intro";
  G.stateT = 2.2;
  showLevel(n, lvl);
  showScreen("level-overlay");
  updateHUD();
}

function showLevel(n, lvl) {
  $("level-num").textContent = "CAVERN " + n;
  $("level-name").textContent = lvl.name;
  $("level-goal").textContent = lvl.boss
    ? "Shatter the Glacial Core before you run dry."
    : `Break all ${lvl.crystals.length} crystals with ${lvl.balls + G.upgrades.ammo} balls.`;
}

function moveCrystals(t) {
  if (G.freezeT > 0) return;
  for (const c of G.crystals) {
    if (c.dead) continue;
    if (c.type === "frost") {
      c.x = c.baseX + Math.sin(t * 0.6 + c.phase) * 70;
      c.y = c.baseY;
    } else if (c.type === "shard") {
      c.x = c.baseX + Math.sin(t * 0.9 + c.phase) * 45;
      c.y = c.baseY + Math.cos(t * 0.8 + c.phase) * 35;
    } else if (c.type === "guard") {
      c.x = c.baseX;
      c.y = c.baseY + Math.sin(t * 0.5 + c.phase) * 60;
    } else {
      c.x = c.baseX; c.y = c.baseY;
    }
  }
}

function updateCore(dt) {
  if (!G.boss) return;
  if (G.boss.dead) { G.boss = null; return; }
  G.coreTimer -= dt;
  const enraged = G.boss.hp < CRYSTAL_TYPES.core.hp * 0.5;
  const interval = enraged ? 3.5 : 6;
  if (G.coreTimer <= 0) {
    G.coreTimer = interval;
    if (crystalsAlive() - 1 < 3) { // keep side crystals manageable
      const sx = 110 + Math.random() * (CFG.W - 220);
      const sy = 130 + Math.random() * 80;
      G.crystals.push(makeCrystal("ice", sx, sy));
      G.crystalTotal += 1;
      Audio.sfx.warn();
    }
  }
}

// ---- firing & ball physics ----

function spawnBall(ang, r) {
  G.balls.push({
    x: G.launch.x + Math.sin(ang) * 30,
    y: G.launch.y - 40,
    vx: Math.sin(ang) * CFG.FIRE_SPEED,
    vy: -Math.cos(ang) * CFG.FIRE_SPEED,
    r,
    pierce: G.pierceT > 0,
  });
}

function fire() {
  if (G.state !== "play") return;
  if (G.netBall) {
    const nb = G.netBall;
    G.netBall = null;
    spawnBall(G.aim, nb.r);
    Audio.sfx.shot();
    updateHUD();
    return;
  }
  if (G.ballsLeft <= 0) return;
  const r = ballRadius();
  const shots = G.multi > 0 ? 3 : 1;
  if (G.multi > 0) G.multi--;
  for (let i = 0; i < shots; i++) {
    const spread = (i - (shots - 1) / 2) * 0.13;
    spawnBall(G.aim + spread, r);
  }
  G.ballsLeft--;
  Audio.sfx.shot();
  updateHUD();
}

function moveBalls(dt) {
  for (const b of G.balls) {
    b.vy += CFG.GRAV * dt;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > CFG.MAX_SPEED) { b.vx *= CFG.MAX_SPEED / sp; b.vy *= CFG.MAX_SPEED / sp; }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < b.r) { b.x = b.r; b.vx = -b.vx * CFG.WALL_E; if (Math.abs(b.vx) > 180) Audio.sfx.bounce(); }
    else if (b.x > CFG.W - b.r) { b.x = CFG.W - b.r; b.vx = -b.vx * CFG.WALL_E; if (Math.abs(b.vx) > 180) Audio.sfx.bounce(); }
    if (b.y < b.r) { b.y = b.r; b.vy = -b.vy * CFG.WALL_E; if (Math.abs(b.vy) > 180) Audio.sfx.bounce(); }
    ballCrystalCollisions(b);
  }
}

function ballCrystalCollisions(b) {
  for (const c of G.crystals) {
    if (c.dead || c.cd > 0) continue;
    const dx = b.x - c.x, dy = b.y - c.y;
    const d = Math.hypot(dx, dy);
    const minD = b.r + c.r;
    if (d >= minD || d === 0) continue;
    const nx = dx / d, ny = dy / d;
    b.x = c.x + nx * minD;
    b.y = c.y + ny * minD;
    const vn = b.vx * nx + b.vy * ny; // >0 means separating
    if (b.pierce) {
      if (vn < 0) damageCrystal(c, ballDamage());
      continue;
    }
    if (vn < 0) {
      b.vx = (b.vx - 2 * vn * nx) * CFG.CRYSTAL_E;
      b.vy = (b.vy - 2 * vn * ny) * CFG.CRYSTAL_E;
      c.cd = 0.25;
      damageCrystal(c, ballDamage());
    }
  }
}

function ballBallCollisions() {
  for (let i = 0; i < G.balls.length; i++) {
    for (let j = i + 1; j < G.balls.length; j++) {
      const a = G.balls[i], b = G.balls[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.r + b.r;
      if (d >= minD || d === 0) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (minD - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const va = a.vx * nx + a.vy * ny;
      const vb = b.vx * nx + b.vy * ny;
      const dv = va - vb;
      if (dv > 0) {
        a.vx -= dv * nx; a.vy -= dv * ny;
        b.vx += dv * nx; b.vy += dv * ny;
      }
    }
  }
}

function handleDrain() {
  for (let i = G.balls.length - 1; i >= 0; i--) {
    const b = G.balls[i];
    if (b.y > CFG.H + 60) {
      if (G.net > 0) {
        G.net--;
        G.netBall = { x: G.launch.x, y: G.launch.y - 22, r: b.r };
        Audio.sfx.net();
        addPopup(G.launch.x, G.launch.y - 44, "CAUGHT!", "#7dffc0");
      }
      G.balls.splice(i, 1);
      updateHUD();
    }
  }
}

// ---- damage, destruction, scoring ----

function damageCrystal(c, dmg) {
  if (c.dead) return;
  const def = CRYSTAL_TYPES[c.type];
  c.hp -= dmg;
  c.flash = 0.12;
  c.cd = Math.max(c.cd, 0.2);
  if (c.hp <= 0) {
    destroyCrystal(c);
  } else {
    c.cd = Math.max(c.cd, 0.2);
    G.comboT = CFG.COMBO_WINDOW;
    burst(c.x, c.y, def.color, c.r * 0.5, 6);
    Audio.sfx.hit();
    if (c.type === "core") Audio.sfx.bossHit();
  }
}

function destroyCrystal(c) {
  if (c.dead) return;
  c.dead = true;
  const def = CRYSTAL_TYPES[c.type];
  G.combo = Math.min(5, G.combo + 1);
  G.comboT = CFG.COMBO_WINDOW;
  addScore(def.pts, c.x, c.y);
  burst(c.x, c.y, def.color, c.r, 16);
  if (c.type === "ember") {
    aoeDamage(c);
    Audio.sfx.ember();
    G.shake = Math.max(G.shake, 0.45);
  } else if (c.type === "split") {
    spawnShards(c);
  } else if (c.type === "core") {
    G.shake = Math.max(G.shake, 0.7);
    Audio.sfx.bossDie();
  } else {
    Audio.sfx.brk(G.combo);
  }
  if (G.upgrades.chain > 0 && c.type !== "core" && Math.random() < 0.3 * G.upgrades.chain) {
    const n = nearestCrystal(c, 130);
    if (n) {
      G.zaps.push({ x1: c.x, y1: c.y, x2: n.x, y2: n.y, t: 0.2, life: 0.2 });
      damageCrystal(n, 1);
    }
  }
  if (c.type !== "shard" && c.type !== "core" && Math.random() < CFG.POWERUP_DROP) {
    dropPowerup(c.x, c.y);
  }
}

function aoeDamage(src) {
  for (const o of G.crystals) {
    if (o === src || o.dead) continue;
    const d = Math.hypot(o.x - src.x, o.y - src.y);
    if (d < 72 + o.r) damageCrystal(o, 1);
  }
}

function spawnShards(c) {
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = makeCrystal("shard", c.x + Math.cos(a) * 12, c.y + Math.sin(a) * 12);
    s.baseX = s.x; s.baseY = s.y;
    G.crystals.push(s);
    G.crystalTotal += 1;
  }
}

function addScore(base, x, y) {
  const total = Math.round(base * G.combo * (1 + 0.25 * G.upgrades.score));
  G.score += total;
  addPopup(x, y - 6, "+" + total, "#ffd240");
  updateHUD();
}

function burst(x, y, color, r, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 200;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0.5, life: 0.5, color, size: 2 + Math.random() * 3 });
  }
}

function addPopup(x, y, txt, color) {
  G.popups.push({ x, y, txt, color, t: 0.9, life: 0.9 });
}

// ---- power-ups ----

function dropPowerup(x, y) {
  const total = POWERUPS.reduce((s, p) => s + p.w, 0);
  let r = Math.random() * total, pick = POWERUPS[0];
  for (const p of POWERUPS) { r -= p.w; if (r <= 0) { pick = p; break; } }
  G.powerups.push({ x, y, vy: 30, id: pick.id, icon: pick.icon, t: 0 });
}

function movePowerups(dt) {
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const p = G.powerups[i];
    p.t += dt;
    p.vy += 20 * dt;
    p.y += p.vy * dt;
    let got = false;
    for (const b of G.balls) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + 16) { collectPowerup(p.id); got = true; break; }
    }
    if (got || p.t > CFG.POWERUP_LIFE || p.y > CFG.H + 20) G.powerups.splice(i, 1);
  }
}

function collectPowerup(id) {
  const p = POWERUPS.find(x => x.id === id);
  Audio.sfx.powerup();
  addPopup(G.launch.x, G.launch.y - 70, p ? p.name : id, "#7dffc0");
  if (id === "multi") G.multi += 2;
  else if (id === "freeze") G.freezeT = p ? p.dur : 8;
  else if (id === "wide") G.wideT = p ? p.dur : 12;
  else if (id === "pierce") G.pierceT = p ? p.dur : 8;
  else if (id === "net") G.net = Math.min(3, G.net + 1);
  updateHUD();
}

// ---- particle / popup / zap updates ----

function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.t -= dt;
    if (p.t <= 0) { G.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 320 * dt; p.vx *= 0.98;
  }
}

function updatePopups(dt) {
  for (let i = G.popups.length - 1; i >= 0; i--) {
    G.popups[i].t -= dt;
    if (G.popups[i].t <= 0) G.popups.splice(i, 1);
  }
}

function updateZaps(dt) {
  for (let i = G.zaps.length - 1; i >= 0; i--) {
    G.zaps[i].t -= dt;
    if (G.zaps[i].t <= 0) G.zaps.splice(i, 1);
  }
}

// ---- level flow ----

function levelCleared() {
  const bonus = 150 * G.level + 40 * G.ballsLeft;
  const frag = CFG.CLEAR_FRAG + 2 * (G.level + 1);
  G.score += bonus;
  G.fragments += frag;
  G.shake = 0.3;
  if (G.level >= LEVELS.length) {
    victory();
    return;
  }
  Audio.sfx.levelClear();
  G.state = "clear";
  G.stateT = 2.4;
  showClear(bonus, frag);
  showScreen("clear-overlay");
  updateHUD();
}

function victory() {
  const lifeBonus = 100 * G.lives;
  G.score += lifeBonus;
  Music.stop();
  Audio.sfx.win();
  G.state = "win";
  showWin(lifeBonus);
  showScreen("win");
  updateHUD();
}

function gameOver() {
  Music.stop();
  Audio.sfx.over();
  G.state = "over";
  showOver();
  showScreen("over");
  updateHUD();
}

function handleFail() {
  G.lives--;
  if (G.lives <= 0) {
    gameOver();
    return;
  }
  Audio.sfx.fail();
  G.state = "fail";
  G.stateT = 1.4;
  showFail();
  showScreen("fail-overlay");
  updateHUD();
}

// ---- HUD & screens ----

const SCREENS = ["menu", "level-overlay", "fail-overlay", "pause-overlay", "clear-overlay", "over", "win", "shop-overlay"];

function showScreen(id) {
  for (const s of SCREENS) {
    const el = $(s);
    if (el) el.style.display = (id && s === id) ? "flex" : "none";
  }
}

function updateHUD() {
  $("hud").classList.toggle("hidden", G.state !== "play");
  $("score").textContent = G.score;
  $("best").textContent = Math.max(G.best, G.score);
  const combo = $("combo");
  combo.textContent = "x" + G.combo;
  combo.style.opacity = G.combo > 1 ? 1 : 0.35;
  $("level-display").textContent = "CAVERN " + G.level;
  $("goal").textContent = "CRYSTALS " + (G.crystalTotal - crystalsAlive()) + "/" + G.crystalTotal;
  $("balls").textContent = G.ballsLeft > 0 ? "\u25CF".repeat(G.ballsLeft) : "\u2014";
  $("nets").textContent = G.net;
  $("lives").textContent = "\u2665".repeat(Math.max(0, G.lives));
  let buffs = "";
  if (G.multi > 0) buffs += '<span class="buff">\u00D73 \u00D7' + G.multi + "</span>";
  if (G.freezeT > 0) buffs += '<span class="buff">\u2744 ' + Math.ceil(G.freezeT) + "</span>";
  if (G.wideT > 0) buffs += '<span class="buff">\u25CE ' + Math.ceil(G.wideT) + "</span>";
  if (G.pierceT > 0) buffs += '<span class="buff">\u21F6 ' + Math.ceil(G.pierceT) + "</span>";
  $("buffs").innerHTML = buffs;
  if (G.boss && !G.boss.dead) {
    $("boss-bar").style.display = "block";
    $("boss-name").textContent = "THE GLACIAL CORE";
    $("boss-hp-bar").style.width = (G.boss.hp / CRYSTAL_TYPES.core.hp * 100) + "%";
  } else {
    $("boss-bar").style.display = "none";
  }
}

function renderScoreList(id) {
  const list = HighScores.load();
  $(id).innerHTML = list.map((s, i) => `<li><span>${i + 1}. ${s.name}</span><span>${s.score}</span></li>`).join("");
}

function showMenuHighscores() {
  const list = HighScores.load();
  $("menu-highscores").innerHTML = list.slice(0, 5)
    .map((s, i) => `<li><span>${i + 1}. ${s.name}</span><span>${s.score}</span></li>`).join("");
}

function showClear(bonus, frag) {
  $("clear-bonus").innerHTML = `Clear bonus: <strong>+${bonus}</strong> &nbsp;\u2022&nbsp; Shards: <strong>+${frag}</strong>`;
}

function showFail() {
  $("fail-lives").innerHTML = G.lives > 0
    ? `Lives left: <strong>${"\u2665".repeat(G.lives)}</strong>`
    : "No lives remaining...";
}

function showOver() {
  $("final-score").textContent = G.score;
  renderScoreList("score-list");
  $("score-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
}

function showWin(lifeBonus) {
  $("win-final-score").textContent = G.score;
  $("win-bonus").textContent = "Life bonus: +" + lifeBonus;
  renderScoreList("win-score-list");
  $("win-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
}

// ---- shop ----

function openShop() {
  G.state = "shop";
  Music.pause();
  buildShop();
  showScreen("shop-overlay");
  updateHUD();
}

function buildShop() {
  const box = $("shop-items");
  box.innerHTML = "";
  $("frag-display").textContent = G.fragments;
  for (const it of SHOP) {
    const lvl = G.upgrades[it.id] || 0;
    const maxed = lvl >= it.max;
    const cost = it.cost + it.per * lvl;
    const div = document.createElement("div");
    div.className = "shop-item";
    div.innerHTML =
      `<div class="shop-icon">${it.icon}</div>` +
      `<div class="shop-name">${it.name}${maxed ? " (MAX)" : " (" + lvl + "/" + it.max + ")"}</div>` +
      `<div class="shop-desc">${it.desc}</div>`;
    const btn = document.createElement("button");
    btn.className = "shop-btn";
    btn.textContent = maxed ? "MAXED" : "BUY " + cost;
    btn.disabled = maxed || G.fragments < cost;
    btn.onclick = () => {
      if (maxed) return;
      if (G.fragments < cost) { Audio.sfx.deny(); return; }
      G.fragments -= cost;
      G.upgrades[it.id] = lvl + 1;
      if (it.id === "life") G.lives = Math.min(CFG.MAX_LIVES, G.lives + 1);
      Audio.sfx.buy();
      buildShop();
      updateHUD();
    };
    div.appendChild(btn);
    box.appendChild(div);
  }
}

// ---- score entry ----

function submitScore(formId) {
  const inputId = formId === "win-entry" ? "win-entry-name" : "score-entry-name";
  const input = $(inputId);
  let name = (input.value || "AAA").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) || "AAA";
  HighScores.add(name, G.score);
  input.value = "";
  const listId = formId === "win-entry" ? "win-score-list" : "score-list";
  renderScoreList(listId);
  $(formId).style.display = "none";
}

// ---- run control ----

function startGame() {
  G.score = 0;
  G.lives = CFG.START_LIVES;
  G.fragments = 0;
  G.upgrades = { over: 0, bulk: 0, ammo: 0, score: 0, chain: 0, net: 0, life: 0 };
  G.best = (HighScores.load()[0] || { score: 0 }).score;
  Audio.init();
  Music.play("play");
  Audio.sfx.click();
  startLevel(1);
}

function toMenu() {
  G.state = "menu";
  Music.play("menu");
  Audio.sfx.click();
  showMenuHighscores();
  showScreen("menu");
}

function togglePause() {
  if (G.state === "play") {
    G.state = "pause";
    Music.pause();
    Audio.sfx.click();
    showScreen("pause-overlay");
    updateHUD();
  } else if (G.state === "pause") {
    resumeGame();
  }
}

function resumeGame() {
  G.state = "play";
  Music.play(G.boss ? "boss" : "play");
  Audio.sfx.click();
  showScreen(null);
  updateHUD();
}

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

// ---- main update ----

function update(dt) {
  G.shake = Math.max(0, G.shake - dt * 2);
  updateParticles(dt);
  updatePopups(dt);
  updateZaps(dt);

  if (G.state !== "play") {
    if (G.stateT > 0) {
      G.stateT -= dt;
      if (G.stateT <= 0) {
        if (G.state === "intro") { G.state = "play"; G.time = 0; showScreen(null); updateHUD(); }
        else if (G.state === "fail") { startLevel(G.level); }
        else if (G.state === "clear") { openShop(); }
      }
    }
    return;
  }

  // --- playing ---
  G.time += dt;
  G.comboT -= dt;
  if (G.comboT <= 0 && G.combo > 1) { G.combo = 1; updateHUD(); }
  G.freezeT = Math.max(0, G.freezeT - dt);
  G.wideT = Math.max(0, G.wideT - dt);
  G.pierceT = Math.max(0, G.pierceT - dt);

  for (const c of G.crystals) {
    c.cd = Math.max(0, c.cd - dt);
    c.flash = Math.max(0, c.flash - dt);
  }

  moveCrystals(G.time);
  updateCore(dt);

  const steps = Math.min(8, Math.max(1, Math.ceil(dt * CFG.SUBSTEP)));
  const sdt = dt / steps;
  for (let s = 0; s < steps; s++) {
    moveBalls(sdt);
    ballBallCollisions();
  }
  handleDrain();
  movePowerups(dt);

  G.crystals = G.crystals.filter(c => !c.dead);

  if (crystalsAlive() === 0) { levelCleared(); return; }
  if (G.ballsLeft === 0 && G.balls.length === 0 && G.netBall === null && crystalsAlive() > 0) {
    handleFail();
    return;
  }
  updateHUD();
}

let last = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  update(dt);
  render(now);
  requestAnimationFrame(loop);
}

// ---- input ----

let touchAiming = false;

function bindInput() {
  canvas.addEventListener("mousemove", (e) => {
    const [x, y] = canvasPos(e);
    if (G.state === "play" || G.state === "intro") updateAim(x, y);
  });
  canvas.addEventListener("mousedown", (e) => {
    const [x, y] = canvasPos(e);
    if (G.state === "play") { updateAim(x, y); fire(); }
  });

  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    Audio.init(); Music.init();
    const [x, y] = canvasPos(e.touches[0]);
    touchAiming = true;
    if (G.state === "play" || G.state === "intro") updateAim(x, y);
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (!touchAiming) return;
    const [x, y] = canvasPos(e.touches[0]);
    if (G.state === "play" || G.state === "intro") updateAim(x, y);
  }, { passive: false });
  canvas.addEventListener("touchend", (e) => {
    e.preventDefault();
    if (touchAiming && G.state === "play") fire();
    touchAiming = false;
  }, { passive: false });

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a") { G.aim = Math.max(-CFG.AIM_MAX, G.aim - 0.06); computePreview(); }
    else if (e.key === "ArrowRight" || e.key === "d") { G.aim = Math.min(CFG.AIM_MAX, G.aim + 0.06); computePreview(); }
    else if (e.key === " " || e.key === "ArrowUp" || e.key === "w") {
      e.preventDefault();
      if (G.state === "play") fire();
    }
    else if (e.key === "p" || e.key === "Escape") togglePause();
    else if (e.key === "m" || e.key === "M") toggleMute();
  });
}

function bindButtons() {
  $("start-btn").onclick = startGame;
  $("resume-btn").onclick = resumeGame;
  $("menu-btn").onclick = toMenu;
  $("menu-btn-over").onclick = toMenu;
  $("menu-btn-win").onclick = toMenu;
  $("over-retry").onclick = startGame;
  $("win-retry").onclick = startGame;
  $("continue-btn").onclick = () => { Audio.sfx.click(); startLevel(G.level + 1); };
  $("mute-btn").onclick = toggleMute;
  $("score-entry").onsubmit = (e) => { e.preventDefault(); submitScore("score-entry"); };
  $("win-entry").onsubmit = (e) => { e.preventDefault(); submitScore("win-entry"); };
}

function boot() {
  initCanvas();
  G.best = (HighScores.load()[0] || { score: 0 }).score;
  showMenuHighscores();
  updateHUD();
  showScreen("menu");
  bindInput();
  bindButtons();
  const firstGesture = () => { Audio.init(); Music.init(); };
  $("stage").addEventListener("pointerdown", firstGesture);
  window.addEventListener("blur", () => { if (G.state === "play") togglePause(); });
  requestAnimationFrame(loop);
}

boot();
