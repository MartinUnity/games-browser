// RIFT RUNNER — game state, physics, collisions, AI, shop, input, boot

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

let CANYON = null;

const G = {
  state: "menu",
  sector: 0,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.START_LIVES, maxLives: CFG.START_LIVES,
  relics: 0, fuel: CFG.BASE_FUEL, shields: 0, invulnT: 0,
  camX: 0, scroll: 160, endX: 0,
  cpCols: [], cpIdx: 0, engageCamX: 0, engaged: false,
  craft: { y: 300, vy: 0, thrust: false },
  drones: [], crystals: [], pickups: [], bullets: [], ebullets: [],
  particles: [], popups: [],
  boss: null, bossT: 0, bossPattern: 0, bossFireT: 0,
  fireT: 0, combo: 1, comboT: 0,
  upg: { thrust: 0, tank: 0, blaster: 0, shield: 0, magnet: 0, score: 0, life: 0 },
  introT: 0, dyingT: 0, clearT: 0,
  lowWarnT: 0, shake: 0, muted: false,
};

const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);

function burst(wx, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 170;
    G.particles.push({
      x: wx, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      t: 0.4 + Math.random() * 0.4, life: 0.8,
      color, size: 2 + Math.random() * 4,
    });
  }
}

function addPopup(wx, y, txt, color) {
  G.popups.push({ x: wx, y, txt, color, t: 1.0, life: 1.0 });
}

function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
    if (p.t <= 0) G.particles.splice(i, 1);
  }
}

function updatePopups(dt) {
  for (let i = G.popups.length - 1; i >= 0; i--) {
    G.popups[i].t -= dt;
    if (G.popups[i].t <= 0) G.popups.splice(i, 1);
  }
}

function centerAt(worldX) {
  return (canyonSample(CANYON.effFloor, worldX) + canyonSample(CANYON.effCeil, worldX)) / 2;
}

function startLevel(i) {
  const s = SECTORS[i];
  G.sector = i;
  CANYON = buildCanyon(s, i * 7919 + 13);
  G.drones = CANYON.drones.map(d => ({ ...d }));
  G.crystals = CANYON.crystals.map(c => ({ ...c }));
  G.pickups = CANYON.pickups.map(p => ({ ...p, taken: false }));
  G.cpCols = CANYON.checkpoints.slice();
  G.cpIdx = 0; G.engaged = false; G.boss = null;
  G.endX = s.cols * CFG.COLW;
  G.scroll = s.scroll; G.camX = 0;

  const startWorld = CFG.CRAFT_X;
  G.craft.y = centerAt(startWorld);
  G.craft.vy = 0; G.craft.thrust = false;
  G.fuel = CFG.BASE_FUEL * (1 + 0.18 * G.upg.tank);
  G.shields = G.upg.shield; G.invulnT = 1.8;
  G.combo = 1; G.comboT = 0; G.fireT = 0; G.lowWarnT = 0;
  G.bullets = []; G.ebullets = []; G.particles = []; G.popups = [];

  $("sector-num").textContent = "SECTOR " + (i + 1);
  $("sector-name").textContent = s.name;
  $("sector-goal").textContent = s.boss
    ? "Destroy the Rift Warden"
    : "Fly the canyon to the rift gate";
  G.state = "intro"; G.introT = 2.0;
  showScreen("level-overlay");
  Music.play(s.boss ? "boss" : "play");
  updateHUD();
}

function startGame() {
  G.score = 0; G.relics = 0;
  G.maxLives = CFG.START_LIVES; G.lives = CFG.START_LIVES;
  G.upg = { thrust: 0, tank: 0, blaster: 0, shield: 0, magnet: 0, score: 0, life: 0 };
  G.particles = []; G.popups = [];
  startLevel(0);
}

function respawn() {
  G.cpIdx = clamp(G.cpIdx, 0, G.cpCols.length - 1);
  const s = SECTORS[G.sector];
  if (s.boss && G.engaged) {
    G.camX = G.engageCamX;
  } else {
    const col = G.cpCols[G.cpIdx];
    G.camX = Math.max(0, col * CFG.COLW - CFG.CRAFT_X);
  }
  G.scroll = s.scroll;
  G.craft.y = centerAt(G.camX + CFG.CRAFT_X);
  G.craft.vy = 0; G.craft.thrust = false;
  G.fuel = Math.max(G.fuel, CFG.BASE_FUEL * 0.6 * (1 + 0.18 * G.upg.tank));
  G.invulnT = 1.8; G.bullets = []; G.ebullets = [];
  G.combo = 1; G.comboT = 0; G.lowWarnT = 0;
}

function spawnEnemyBullet(x, y, vx, vy) {
  G.ebullets.push({ x, y, vx, vy, life: 4 });
}

function crash(reason) {
  const cW = G.camX + CFG.CRAFT_X;
  if (G.invulnT > 0) return;
  if (G.shields > 0) {
    G.shields--; G.invulnT = 1.3;
    SFX.shieldBreak(); G.shake = Math.max(G.shake, 0.4);
    burst(cW, G.craft.y, "#40d0ff", 16);
    addPopup(cW, G.craft.y - 24, "BLOCKED", "#40d0ff");
    updateHUD();
    return;
  }
  G.lives--;
  G.state = "dying"; G.dyingT = 1.0;
  G.combo = 1; G.comboT = 0;
  SFX.crash(); G.shake = 1;
  burst(cW, G.craft.y, "#ff6070", 34);
  updateHUD();
}

function updateBoss(dt) {
  const b = G.boss;
  if (!b || b.dead) return;
  const cW = G.camX + CFG.CRAFT_X;
  G.bossT += dt;
  const pattern = Math.floor(G.bossT / 2.6) % 3;
  G.bossFireT -= dt;
  if (G.bossFireT <= 0) {
    const ec = canyonSample(CANYON.effCeil, b.x) + 24;
    const ef = canyonSample(CANYON.effFloor, b.x) - 24;
    if (pattern === 0) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + G.bossT;
        spawnEnemyBullet(b.x, b.y, Math.cos(a) * 220, Math.sin(a) * 220);
      }
      G.bossFireT = 1.0;
    } else if (pattern === 1) {
      const ang = Math.atan2(G.craft.y - b.y, cW - b.x);
      for (let k = -1; k <= 1; k++) {
        const a = ang + k * 0.2;
        spawnEnemyBullet(b.x, b.y, Math.cos(a) * 300, Math.sin(a) * 300);
      }
      G.bossFireT = 0.8;
    } else {
      const gapY = ec + 30 + Math.random() * Math.max(10, ef - ec - 60);
      for (let y = ec; y <= ef; y += 30) {
        if (Math.abs(y - gapY) < 34) continue;
        spawnEnemyBullet(b.x - 20, y, -260, 0);
      }
      G.bossFireT = 1.7;
    }
    SFX.enemyShot();
  }
}

function engageBoss() {
  const cW = G.camX + CFG.CRAFT_X;
  G.engaged = true; G.scroll = 0; G.engageCamX = G.camX;
  const bx = cW + 470;
  G.boss = {
    x: bx, y: centerAt(bx), halfH: 150,
    hp: 80, maxHp: 80, name: "THE RIFT WARDEN", dead: false,
  };
  G.bossT = 0; G.bossFireT = 0.6;
  $("boss-name").textContent = G.boss.name;
}

function maxFuel() { return CFG.BASE_FUEL * (1 + 0.18 * G.upg.tank); }
function nowSec() { return performance.now() / 1000; }

function addScore(pts, wx, y, color) {
  const val = Math.round(pts * (1 + 0.25 * G.upg.score));
  G.score += val;
  addPopup(wx, y, "+" + val, color || "#40ff80");
}

function fireBlaster(cW) {
  G.bullets.push({ x: cW + 20, y: G.craft.y, vx: CFG.BULLET_SPEED, life: CFG.BULLET_LIFE });
  if (G.upg.blaster >= 4) G.bullets.push({ x: cW + 20, y: G.craft.y - 7, vx: CFG.BULLET_SPEED, life: CFG.BULLET_LIFE });
  SFX.blast();
}

function updateBullets(dt) {
  const cW = G.camX + CFG.CRAFT_X;
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.x += b.vx * dt; b.life -= dt;
    let hit = false;
    for (const d of G.drones) {
      if (d.dead) continue;
      if (d.x < G.camX - 20 || d.x > G.camX + CFG.W + 20) continue;
      const r = DRONE_TYPES[d.kind].r;
      const dx = b.x - d.x, dy = b.y - d.y;
      if (dx * dx + dy * dy < (r + 4) * (r + 4)) {
        d.hp--; hit = true; burst(d.x, d.y, "#40d0ff", 5);
        if (d.hp <= 0) {
          d.dead = true; SFX.droneDie(); burst(d.x, d.y, DRONE_TYPES[d.kind].color, 16);
          addScore(DRONE_TYPES[d.kind].pts, d.x, d.y, DRONE_TYPES[d.kind].color);
        }
        break;
      }
    }
    if (!hit) {
      for (const cr of G.crystals) {
        if (cr.dead) continue;
        const x0 = cr.x, x1 = cr.col1 * CFG.COLW;
        if (b.x < x0 || b.x > x1) continue;
        const base = cr.side === "floor" ? CANYON.floor[cr.col0] : CANYON.ceil[cr.col0];
        const lo = cr.side === "floor" ? base - cr.h : base - 2;
        const hi = cr.side === "floor" ? base + 2 : base + cr.h;
        if (b.y >= lo && b.y <= hi) {
          cr.hp--; hit = true; burst(b.x, b.y, "#70e0ff", 5);
          if (cr.hp <= 0) { cr.dead = true; SFX.crystalBreak(); burst((x0 + x1) / 2, base, "#50e0ff", 18); addScore(30, (x0 + x1) / 2, base, "#70e0ff"); }
          break;
        }
      }
    }
    if (!hit && G.boss && !G.boss.dead) {
      if (b.x >= G.boss.x - 28 && Math.abs(b.y - G.boss.y) <= G.boss.halfH) {
        G.boss.hp--; hit = true; SFX.bossHit(); burst(b.x, b.y, "#c060ff", 6);
        G.shake = Math.max(G.shake, 0.2);
        if (G.boss.hp <= 0) bossDead();
      }
    }
    if (hit || b.life <= 0 || b.x - G.camX > CFG.W + 40) G.bullets.splice(i, 1);
  }
}

function updateDrones(dt) {
  const cW = G.camX + CFG.CRAFT_X;
  const t = nowSec();
  for (const d of G.drones) {
    if (d.dead) continue;
    if (d.x < G.camX - 60) continue;
    if (d.x > G.camX + CFG.W + 60) continue;
    d.y = d.y0 + d.amp * Math.sin(t * d.speed + d.phase);
    const r = DRONE_TYPES[d.kind].r;
    const dx = cW - d.x, dy = G.craft.y - d.y;
    if (dx * dx + dy * dy < (r + CFG.CRAFT_R) * (r + CFG.CRAFT_R)) {
      if (G.invulnT <= 0) { crash("drone"); return; }
    }
    if (d.kind === "shooter" && d.x > G.camX + 20 && d.x < G.camX + CFG.W) {
      d.fireT -= dt;
      if (d.fireT <= 0) {
        d.fireT = DRONE_TYPES.shooter.fire;
        const ang = Math.atan2(G.craft.y - d.y, cW - d.x);
        spawnEnemyBullet(d.x, d.y, Math.cos(ang) * CFG.ENEMY_BULLET_SPEED, Math.sin(ang) * CFG.ENEMY_BULLET_SPEED);
        SFX.enemyShot();
      }
    }
  }
}

function updateEBullets(dt) {
  const cW = G.camX + CFG.CRAFT_X;
  for (let i = G.ebullets.length - 1; i >= 0; i--) {
    const b = G.ebullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    const dx = b.x - cW, dy = b.y - G.craft.y;
    if (dx * dx + dy * dy < (4.5 + CFG.CRAFT_R) * (4.5 + CFG.CRAFT_R)) {
      G.ebullets.splice(i, 1);
      if (G.invulnT <= 0) { crash("bullet"); return; }
      continue;
    }
    if (b.life <= 0 || b.x - G.camX < -40 || b.x - G.camX > CFG.W + 40 || b.y < -20 || b.y > CFG.H + 20) {
      G.ebullets.splice(i, 1);
    }
  }
}

function updatePickups(dt) {
  const cW = G.camX + CFG.CRAFT_X;
  const magnet = G.upg.magnet;
  for (const p of G.pickups) {
    if (p.taken) continue;
    if (p.x < G.camX - 30) continue;
    if (p.x > G.camX + CFG.W + 30) continue;
    if (magnet > 0) {
      const dx = cW - p.x, dy = G.craft.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 40 + magnet * 34) { p.x += dx * 0.16; p.y += dy * 0.16; }
    }
    const dx = cW - p.x, dy = G.craft.y - p.y;
    if (dx * dx + dy * dy < (14 + CFG.CRAFT_R) * (14 + CFG.CRAFT_R)) takePickup(p);
  }
}

function takePickup(p) {
  p.taken = true;
  G.combo = G.comboT > 0 ? Math.min(5, G.combo + 1) : 1;
  G.comboT = CFG.COMBO_WINDOW;
  const mult = 1 + 0.25 * G.upg.score;
  if (p.type === "relic") {
    const v = Math.round(20 * mult * G.combo);
    G.score += v; G.relics++;
    SFX.relic(); burst(p.x, p.y, "#ffd240", 12);
    addPopup(p.x, p.y, "\u25C8 +" + v, "#ffd240");
  } else if (p.type === "fuel") {
    G.fuel = Math.min(maxFuel(), G.fuel + CFG.FUEL_CELL);
    SFX.fuel(); burst(p.x, p.y, "#40d0ff", 12);
    addPopup(p.x, p.y, "+FUEL", "#40d0ff");
  } else {
    G.shields = Math.min(CFG.SHIELD_MAX, G.shields + 1);
    SFX.shieldPick(); burst(p.x, p.y, "#b060ff", 12);
    addPopup(p.x, p.y, "SHIELD", "#b060ff");
  }
  updateHUD();
}

function bossDead() {
  const b = G.boss;
  if (!b) return;
  b.dead = true;
  SFX.bossDie(); G.shake = 1.2;
  for (let k = 0; k < 8; k++) burst(b.x, b.y - b.halfH + (k / 7) * b.halfH * 2, "#c060ff", 12);
  addScore(1000, b.x, b.y, "#ffd240");
  updateHUD();
  victory();
}

function levelCleared() {
  if (G.state !== "play") return;
  const bonus = 200 * (G.sector + 1);
  const fuelBonus = Math.round(G.fuel);
  G.score += bonus + fuelBonus;
  const relicGain = 8 + G.sector * 3;
  G.relics += relicGain;
  G.state = "clear"; G.clearT = 2.2;
  SFX.levelClear(); Music.pause();
  $("clear-bonus").textContent =
    "Sector clear +" + bonus + "  \u00B7  Fuel bonus +" + fuelBonus + "  \u00B7  Relics +" + relicGain;
  showScreen("clear-overlay");
  updateHUD();
}

function victory() {
  const bonus = G.lives * 150;
  G.score += bonus;
  G.state = "win";
  Music.stop(); SFX.win();
  $("win-final-score").textContent = G.score;
  $("win-bonus").textContent = "Hull bonus +" + bonus + "  \u00B7  Relics banked " + G.relics;
  $("win-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("win-score-list"));
  showScreen("win");
  updateHUD();
}

function gameOver() {
  G.state = "over";
  Music.stop(); SFX.over();
  if (G.score > G.best) G.best = G.score;
  $("final-score").textContent = G.score;
  $("score-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("score-list"));
  showScreen("over");
  updateHUD();
}

function updatePlay(dt) {
  const s = SECTORS[G.sector];
  G.invulnT = Math.max(0, G.invulnT - dt);
  G.comboT = Math.max(0, G.comboT - dt);
  if (G.comboT === 0 && G.combo > 1) G.combo = 1;

  const thrust = !!G.keyUp;
  G.craft.thrust = thrust;
  let vy = G.craft.vy + CFG.GRAVITY * dt;
  if (thrust) vy -= CFG.THRUST * (1 + 0.12 * G.upg.thrust) * dt;
  vy = clamp(vy, -CFG.MAX_UP, CFG.MAX_DOWN);
  G.craft.vy = vy;
  G.craft.y = clamp(G.craft.y + vy * dt, 0, CFG.H);

  const drain = s.drain + (thrust ? CFG.THRUST_DRAIN : 0);
  G.fuel -= drain * dt;
  if (G.fuel < 25) { G.lowWarnT -= dt; if (G.lowWarnT <= 0) { G.lowWarnT = 0.7; SFX.warn(); } }
  if (G.fuel <= 0) { G.fuel = 0; crash("fuel"); return; }

  G.camX += G.scroll * dt;
  const cW = G.camX + CFG.CRAFT_X;
  const ef = canyonSample(CANYON.effFloor, cW);
  const ec = canyonSample(CANYON.effCeil, cW);
  if (G.craft.y + CFG.CRAFT_R >= ef || G.craft.y - CFG.CRAFT_R <= ec) { crash("wall"); return; }

  G.fireT -= dt;
  if (G.fireT <= 0) { fireBlaster(cW); G.fireT = CFG.FIRE_CD / (1 + 0.4 * G.upg.blaster); }

  updateBullets(dt); if (G.state !== "play") return;
  updateDrones(dt); if (G.state !== "play") return;
  updateEBullets(dt); if (G.state !== "play") return;
  updatePickups(dt);

  while (G.cpIdx < G.cpCols.length - 1 && G.cpCols[G.cpIdx + 1] * CFG.COLW <= cW) G.cpIdx++;

  if (s.boss) {
    if (!G.engaged) { if (cW >= CANYON.bossStartX - 470) engageBoss(); }
    else updateBoss(dt);
  } else if (cW >= G.endX) { levelCleared(); return; }
}

function update(dt) {
  G.shake = Math.max(0, G.shake - dt * 2);
  updateParticles(dt); updatePopups(dt);
  if (G.state === "intro") {
    G.introT -= dt;
    if (G.introT <= 0) { G.state = "play"; showScreen(null); }
  } else if (G.state === "play") {
    updatePlay(dt);
  } else if (G.state === "dying") {
    G.dyingT -= dt;
    if (G.dyingT <= 0) {
      if (G.lives <= 0) gameOver();
      else { respawn(); G.state = "play"; }
    }
  } else if (G.state === "clear") {
    G.clearT -= dt;
    if (G.clearT <= 0) {
      if (G.sector >= SECTORS.length - 1) victory(); else openShop();
    }
  }
  updateHUD();
}

const SCREENS = ["menu", "level-overlay", "pause-overlay", "clear-overlay", "over", "win"];
function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
}

function renderScoreList(el) {
  const list = HighScores.load();
  el.innerHTML = list.map((s, i) =>
    `<li><span>${i + 1}. ${s.name}</span><span>${s.score}</span></li>`).join("");
}

// ---------- shop ----------
function shopCost(it) { return it.cost + it.per * G.upg[it.id]; }

function buildShop() {
  $("relics-display").textContent = G.relics;
  const box = $("shop-items");
  box.innerHTML = "";
  for (const it of SHOP) {
    const lvl = G.upg[it.id];
    const maxed = lvl >= it.max;
    const cost = shopCost(it);
    const div = document.createElement("div");
    div.className = "shop-item";
    div.innerHTML =
      `<span class="shop-icon">${it.icon}</span>` +
      `<span class="shop-name">${it.name} \u00B7 ${lvl}/${it.max}</span>` +
      `<span class="shop-desc">${it.desc}</span>` +
      `<button class="shop-btn" ${maxed || G.relics < cost ? "disabled" : ""}>${maxed ? "MAX" : cost + " \u25C8"}</button>`;
    div.querySelector("button").addEventListener("click", () => buyUpgrade(it));
    box.appendChild(div);
  }
}

function buyUpgrade(it) {
  if (G.upg[it.id] >= it.max) { SFX.deny(); return; }
  const cost = shopCost(it);
  if (G.relics < cost) { SFX.deny(); return; }
  G.relics -= cost; G.upg[it.id]++;
  SFX.buy();
  if (it.id === "life") { G.maxLives = Math.min(CFG.MAX_LIVES, G.maxLives + 1); G.lives = Math.min(CFG.MAX_LIVES, G.lives + 1); }
  buildShop(); updateHUD();
}

function openShop() {
  G.state = "shop";
  $("clear-overlay").style.display = "none";
  buildShop();
  $("shop-overlay").style.display = "flex";
}

// ---------- HUD ----------
const hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }

function updateHUD() {
  const hudEl = $("hud");
  if (G.state === "menu") { if (!hudEl.classList.contains("hidden")) hudEl.classList.add("hidden"); }
  else if (hudEl.classList.contains("hidden")) hudEl.classList.remove("hidden");

  setTxt("score", String(G.score));
  setTxt("best", String(Math.max(G.best, G.score)));
  setTxt("relics", String(G.relics));
  setTxt("lives", "\u2665".repeat(Math.max(0, G.lives)));
  setTxt("shields", G.shields > 0 ? "\u{1F6E1}\uFE0F \u00D7" + G.shields : "");

  const s = SECTORS[G.sector];
  setTxt("sector-display", "SECTOR " + (G.sector + 1) + " \u00B7 " + s.name);
  const cW = G.camX + CFG.CRAFT_X;
  if (s.boss && G.engaged) setTxt("goal", "STRIKE THE WARDEN");
  else if (s.boss) setTxt("goal", "APPROACH WARDEN");
  else setTxt("goal", "GATE " + clamp(Math.round(100 * cW / G.endX), 0, 100) + "%");

  const fb = $("fuel-bar");
  if (fb) fb.style.width = clamp(100 * G.fuel / maxFuel(), 0, 100) + "%";
  const ft = $("fuel-low");
  if (ft) ft.style.opacity = G.fuel < 25 && G.state === "play" ? 1 : 0;

  const comboEl = $("combo");
  if (G.combo > 1 && G.comboT > 0 && G.state === "play") { comboEl.textContent = "\u00D7" + G.combo; comboEl.style.opacity = 1; }
  else comboEl.style.opacity = 0.2;

  const bb = $("boss-bar");
  if (G.boss && !G.boss.dead && G.state !== "menu") {
    bb.style.display = "block";
    $("boss-hp-bar").style.width = clamp(100 * G.boss.hp / G.boss.maxHp, 0, 100) + "%";
  } else bb.style.display = "none";
}

// ---------- to menu ----------
function toMenu() {
  G.state = "menu";
  G.boss = null; G.drones = []; G.crystals = []; G.pickups = [];
  G.bullets = []; G.ebullets = []; G.particles = []; G.popups = [];
  CANYON = null;
  $("shop-overlay").style.display = "none";
  showScreen("menu");
  renderScoreList($("menu-highscores"));
  Music.play("menu");
  updateHUD();
}

// ---------- input ----------
const THRUST_KEYS = { ArrowUp: 1, KeyW: 1, KeyX: 1, Space: 1 };

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

function togglePause() {
  if (G.state === "play") {
    G.state = "pause"; Music.pause(); showScreen("pause-overlay");
  } else if (G.state === "pause") {
    G.state = "play"; showScreen(null);
    Music.play(SECTORS[G.sector].boss ? "boss" : "play");
  }
}

window.addEventListener("keydown", (ev) => {
  if (ev.code === "KeyM") { toggleMute(); return; }
  if (ev.code === "KeyP" || ev.code === "Escape") { togglePause(); return; }
  if (THRUST_KEYS[ev.code]) { ev.preventDefault(); G.keyUp = true; }
});
window.addEventListener("keyup", (ev) => {
  if (THRUST_KEYS[ev.code]) { ev.preventDefault(); G.keyUp = false; }
});

canvas.addEventListener("touchstart", (ev) => { Audio.init(); G.keyUp = true; ev.preventDefault(); }, { passive: false });
canvas.addEventListener("touchend", (ev) => { G.keyUp = false; ev.preventDefault(); }, { passive: false });
canvas.addEventListener("touchmove", (ev) => { ev.preventDefault(); }, { passive: false });

// ---------- buttons ----------
$("start-btn").addEventListener("click", () => { Audio.init(); Music.init(); SFX.click(); startGame(); });
$("resume-btn").addEventListener("click", togglePause);
$("menu-btn").addEventListener("click", toMenu);
$("menu-btn-over").addEventListener("click", toMenu);
$("menu-btn-win").addEventListener("click", toMenu);
$("over-retry").addEventListener("click", () => { SFX.click(); startGame(); });
$("win-retry").addEventListener("click", () => { SFX.click(); startGame(); });
$("continue-btn").addEventListener("click", () => {
  SFX.click();
  $("shop-overlay").style.display = "none";
  startLevel(G.sector + 1);
});
$("mute-btn").addEventListener("click", () => { Audio.init(); toggleMute(); });

function submitScore(formId, listId, scoreId) {
  $(formId).addEventListener("submit", (ev) => {
    ev.preventDefault();
    const input = $(formId + "-name");
    const name = (input.value || "AAA").toUpperCase().replace(/[^A-Z]/g, "").padEnd(3, "A").slice(0, 3);
    const score = parseInt($(scoreId).textContent, 10) || 0;
    HighScores.add(name, score);
    G.best = Math.max(G.best, score);
    renderScoreList($(listId));
    $(formId).style.display = "none";
  });
}
submitScore("score-entry", "score-list", "final-score");
submitScore("win-entry", "win-score-list", "win-final-score");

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
requestAnimationFrame(frame);
