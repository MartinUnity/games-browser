/* ============================================================================
 * STARFALL — main game logic: state, waves, boss, collisions, flow, input.
 * ==========================================================================*/
"use strict";

/* ----------------------------------------------------------------- helpers */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);

function weightedPick(table) {
  const total = table.reduce((s, e) => s + e[1], 0);
  let r = Math.random() * total;
  for (const [k, w] of table) { r -= w; if (r <= 0) return k; }
  return table[0][0];
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]
  ));
}

// Weapon levels 1..4: barrel offsets (px) and angles (rad from vertical).
const WEAPONS = [
  [{ dx: 0, a: 0 }],
  [{ dx: -6, a: 0 }, { dx: 6, a: 0 }],
  [{ dx: 0, a: 0 }, { dx: -9, a: -0.15 }, { dx: 9, a: 0.15 }],
  [{ dx: -6, a: 0 }, { dx: 6, a: 0 }, { dx: -11, a: -0.22 }, { dx: 11, a: 0.22 }],
];

/* ------------------------------------------------------------------ state -- */
const G = {
  state: "menu",        // menu | intro | playing | clearing | paused | over | win
  pausedFrom: "playing",
  stage: 0,
  score: 0,
  best: 0,
  lives: CFG.START_LIVES,
  bombs: CFG.START_BOMBS,
  weapon: 1,
  combo: 0,
  comboTimer: 0,
  time: 0,
  stageTime: 0,
  introTimer: 0,
  clearTimer: 0,
  deathTimer: 0,
  fireCd: 0,
  player: { x: CFG.W / 2, y: CFG.H - 90, tx: CFG.W / 2, ty: CFG.H - 90,
            invuln: 0, shield: 0, rapid: 0, dead: false },
  bullets: [],
  ebullets: [],
  enemies: [],
  powerups: [],
  spawnQueue: [],
  waves: [],
  boss: null,
  bossPending: false,
  bossWarn: 0,
  bossWait: 0,
  bombFx: null,
  particles: [],
  stars: [],
  shake: 0,
  pendingSave: false,
};

/* ------------------------------------------------------------------ level -- */
function startLevel(idx) {
  G.stage = idx;
  const stg = STAGES[idx];
  G.waves = stg.waves.map(w => ({ t: w.t, done: false, items: w.items }));
  G.spawnQueue = [];
  G.stageTime = 0;
  G.bullets = [];
  G.ebullets = [];
  G.enemies = [];
  G.powerups = [];
  G.boss = null;
  G.bossPending = false;
  G.bossWarn = 0;
  G.bossWait = 0;
  G.combo = 0;
  G.comboTimer = 0;
  G.player.dead = false;
  G.player.invuln = 1;
  G.player.shield = 0;
  G.player.rapid = 0;

  updateHud();
  $("level-title").textContent = "STAGE " + (idx + 1);
  $("level-name").textContent = stg.name;
  G.state = "intro";
  G.introTimer = CFG.STAGE_INTRO_TIME;
  showScreen("level");
  Music.play(stg.music);
}

/* ---------------------------------------------------------------- spawning */
function spawnEnemy(type, x, y) {
  const info = ENEMIES[type];
  const hp = info.hp + Math.floor(G.stage / 3);
  const stg = STAGES[G.stage];
  const e = {
    type, x, y,
    r: info.r,
    hp, maxHp: hp,
    t: 0,
    hitFlash: 0,
    fireCd: rand(0.6, 1.6) / stg.bullet,
    baseX: x,
    phase: rand(0, Math.PI * 2),
    dead: false,
  };
  switch (type) {
    case "drone":
      e.vy = info.speed * stg.speed;
      e.freq = rand(1.4, 2.4);
      e.amp = rand(35, 85);
      break;
    case "darter": {
      const P = G.player;
      const a = Math.atan2(P.y - y, P.x - x);
      const sp = (info.speed + 130) * stg.speed;
      e.vx = Math.cos(a) * sp;
      e.vy = Math.sin(a) * sp;
      e.angle = a;
      break;
    }
    case "weaver":
      e.vx = (e.x < CFG.W / 2 ? 1 : -1) * info.speed * stg.speed;
      e.vy = 22;
      e.fireCd = rand(0.4, 1.0);
      break;
    case "gunner":
      e.vy = info.speed * stg.speed;
      e.targetY = rand(110, 230);
      e.hold = 0;
      e.holding = false;
      e.aimAngle = Math.PI / 2;
      break;
    case "elite":
      e.vy = info.speed * stg.speed;
      e.amp = rand(70, 120);
      break;
    case "tank":
      e.vy = info.speed * stg.speed;
      e.targetY = rand(150, 210);
      break;
  }
  G.enemies.push(e);
}

function spawnBoss() {
  const b = STAGES[G.stage].boss;
  G.boss = {
    x: CFG.W / 2, y: -120,
    hp: b.hp, maxHp: b.hp,
    name: b.name, color: b.color,
    t: 0, entering: true,
    fireCd: 1, shots: 0, spiralA: 0,
    hitFlash: 0, dead: false, deathT: 0,
  };
  updateHud();
}

function spawnEB(x, y, angle, speed) {
  G.ebullets.push({
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: 5,
    dead: false,
  });
}

function spawnPowerup(x, y) {
  const type = weightedPick(POWERUP_TABLE);
  G.powerups.push({ x, y, vy: CFG.POWERUP_FALL, type, t: 0, dead: false });
}

/* --------------------------------------------------------------- director -- */
function updateDirector(dt) {
  G.stageTime += dt;
  const stg = STAGES[G.stage];

  for (const w of G.waves) {
    if (!w.done && G.stageTime >= w.t) {
      w.done = true;
      for (const it of w.items) {
        for (let i = 0; i < it.n; i++) {
          const cx = it.x * CFG.W + (i - (it.n - 1) / 2) * (it.spread || 0);
          G.spawnQueue.push({
            at: G.stageTime + i * it.gap,
            type: it.type,
            x: it.side ? -40 : clamp(cx, 24, CFG.W - 24),
            y: it.y != null ? it.y * CFG.H : -30,
          });
        }
      }
    }
  }

  for (const s of G.spawnQueue) {
    if (s.at <= G.stageTime) {
      spawnEnemy(s.type, s.x, s.y);
      s.done = true;
    }
  }
  G.spawnQueue = G.spawnQueue.filter(s => !s.done);

  // Boss trigger: at bossAt, wait for the field to clear (max 4 s).
  if (!G.boss && !G.bossPending && G.stageTime >= stg.boss.bossAt) {
    if (G.enemies.length === 0) {
      G.bossPending = true;
      G.bossWarn = 2.0;
      Audio.sfx().alarm();
      spawnText(CFG.W / 2, CFG.H / 2 - 40, "!! WARNING !!", "#ff2d55");
    } else {
      G.bossWait += dt;
      if (G.bossWait > 4) {
        G.bossPending = true;
        G.bossWarn = 2.0;
        Audio.sfx().alarm();
        spawnText(CFG.W / 2, CFG.H / 2 - 40, "!! WARNING !!", "#ff2d55");
      }
    }
  }
  if (G.bossPending) {
    G.bossWarn -= dt;
    if (G.bossWarn <= 0) {
      G.bossPending = false;
      spawnBoss();
      Music.stopOnce();
      Music.playOnce("boss_intro", () => Music.play("boss_main"));
    }
  }
}

/* --------------------------------------------------------------- enemies -- */
function updateEnemies(dt) {
  const stg = STAGES[G.stage];
  const P = G.player;
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.t += dt;
    if (e.hitFlash > 0) e.hitFlash -= dt;

    switch (e.type) {
      case "drone":
        e.y += e.vy * dt;
        e.x = clamp(e.baseX + Math.sin(e.t * e.freq + e.phase) * e.amp, 18, CFG.W - 18);
        break;
      case "darter":
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        break;
      case "weaver":
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x > 30 && e.x < CFG.W - 30) {
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            e.fireCd = 1.4 / stg.bullet;
            for (let i = -1; i <= 1; i++) spawnEB(e.x, e.y + 8, Math.PI / 2 + i * 0.28, CFG.EBULLET_SPEED * stg.bullet);
            Audio.sfx().eshoot();
          }
        }
        break;
      case "gunner":
        if (!e.holding) {
          e.y += e.vy * dt;
          if (e.y >= e.targetY) { e.holding = true; e.hold = 5; }
        } else {
          e.hold -= dt;
          e.x += Math.sin(e.t * 0.8) * 18 * dt;
          e.aimAngle = Math.atan2(P.y - e.y, P.x - e.x);
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            e.fireCd = 1.15 / stg.bullet;
            spawnEB(e.x + Math.cos(e.aimAngle) * 16, e.y + Math.sin(e.aimAngle) * 16, e.aimAngle, CFG.EBULLET_SPEED * stg.bullet);
            Audio.sfx().eshoot();
          }
          if (e.hold <= 0) { e.holding = false; e.vy = 170; }
        }
        break;
      case "elite":
        e.y += e.vy * dt;
        e.x = clamp(e.baseX + Math.sin(e.t * 2.6 + e.phase) * e.amp, 18, CFG.W - 18);
        e.fireCd -= dt;
        if (e.fireCd <= 0 && e.y > 40) {
          e.fireCd = 1.1 / stg.bullet;
          const a = Math.atan2(P.y - e.y, P.x - e.x);
          spawnEB(e.x, e.y + 10, a, CFG.EBULLET_SPEED * stg.bullet * 1.1);
          Audio.sfx().eshoot();
        }
        break;
      case "tank":
        if (e.y < e.targetY) e.y += e.vy * dt;
        else {
          e.y += 22 * dt;
          e.x = clamp(e.baseX + Math.sin(e.t * 0.5) * 40, 40, CFG.W - 40);
        }
        e.fireCd -= dt;
        if (e.fireCd <= 0 && e.y > 40) {
          e.fireCd = 1.8 / stg.bullet;
          for (let i = -1; i <= 1; i++) spawnEB(e.x, e.y + 18, Math.PI / 2 + i * 0.34, CFG.EBULLET_SPEED * stg.bullet * 0.9);
          Audio.sfx().eshoot();
        }
        break;
    }

    if (e.y > CFG.H + 50 || e.x < -70 || e.x > CFG.W + 70) e.dead = true;
  }
  G.enemies = G.enemies.filter(e => !e.dead);
}

/* ------------------------------------------------------------------- boss -- */
function updateBoss(dt) {
  const B = G.boss;
  if (!B) return;
  if (B.hitFlash > 0) B.hitFlash -= dt;

  if (B.dead) {
    B.deathT += dt;
    if (Math.random() < dt * 16) {
      burst(B.x + rand(-85, 85), B.y + rand(-30, 30), B.color, 12, 240);
      Audio.sfx().boom();
    }
    if (B.deathT > 1.3) {
      G.boss = null;
      stageClear();
    }
    return;
  }

  if (B.entering) {
    B.y += 80 * dt;
    if (B.y >= 110) { B.y = 110; B.entering = false; }
    return;
  }

  B.t += dt;
  const stg = STAGES[G.stage];
  const final = G.stage === STAGES.length - 1;
  B.x = CFG.W / 2 + Math.sin(B.t * (final ? 0.72 : 0.55)) * 160;

  const patDur = final ? 3.0 : 3.8;
  const nPat = G.stage >= 4 ? 4 : 3;
  const pat = Math.floor(B.t / patDur) % nPat;

  B.fireCd -= dt;
  if (B.fireCd <= 0) {
    const sp = CFG.EBULLET_SPEED * stg.bullet * (final ? 1.18 : 0.95);
    const P = G.player;
    switch (pat) {
      case 0: { // aimed burst
        const a = Math.atan2(P.y - B.y, P.x - B.x);
        spawnEB(B.x, B.y + 22, a + rand(-0.05, 0.05), sp);
        B.shots++;
        B.fireCd = B.shots >= 9 ? 1.1 : 0.28;
        if (B.shots >= 9) B.shots = 0;
        break;
      }
      case 1: { // rotating rings
        const n = 14;
        for (let i = 0; i < n; i++) {
          spawnEB(B.x, B.y + 16, (Math.PI * 2 / n) * i + B.spiralA, sp * 0.75);
        }
        B.spiralA += 0.37;
        B.fireCd = 0.66;
        break;
      }
      case 2: { // downward fan
        for (let i = -2; i <= 2; i++) spawnEB(B.x, B.y + 24, Math.PI / 2 + i * 0.22, sp);
        B.fireCd = 0.85;
        break;
      }
      case 3: { // twin spiral
        spawnEB(B.x, B.y + 12, B.spiralA, sp * 0.85);
        spawnEB(B.x, B.y + 12, B.spiralA + Math.PI, sp * 0.85);
        B.spiralA += 0.46;
        B.fireCd = 0.11;
        break;
      }
    }
    Audio.sfx().eshoot();
  }
}

/* -------------------------------------------------------------- collisions -- */
function hitEnemy(e, dmg) {
  e.hp -= dmg;
  e.hitFlash = 0.1;
  if (e.hp <= 0 && !e.dead) killEnemy(e);
  else Audio.sfx().pop();
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  G.combo = Math.min(G.combo + 1, 12);
  G.comboTimer = CFG.COMBO_WINDOW;
  const info = ENEMIES[e.type];
  const pts = info.pts * comboMultiplier();
  G.score += pts;
  spawnText(e.x, e.y, "+" + pts, G.combo > 2 ? "#ffd23d" : "#eaf6ff");
  burst(e.x, e.y, info.color, e.type === "tank" ? 30 : 16, e.type === "tank" ? 300 : 220);
  if (e.type === "tank") Audio.sfx().bigboom();
  else Audio.sfx().boom();
  G.shake = Math.min(G.shake + (e.type === "tank" ? 5 : 2), 14);
  if (e.type === "tank" || Math.random() < DROP_CHANCE) spawnPowerup(e.x, e.y);
  updateHud();
}

function hitBoss(dmg) {
  const B = G.boss;
  if (!B || B.entering || B.dead) return;
  B.hp -= dmg;
  B.hitFlash = 0.08;
  updateBossBar();
  if (B.hp <= 0) {
    B.dead = true;
    B.deathT = 0;
    G.ebullets = [];
    const bonus = 2000 + (G.stage + 1) * 300;
    G.score += bonus;
    spawnText(B.x, B.y, "BOSS DOWN  +" + bonus, "#3dff8f");
    Audio.sfx().bigboom();
    G.shake = 20;
    spawnPowerup(B.x - 60, B.y + 20);
    spawnPowerup(B.x + 60, B.y + 20);
    updateHud();
  }
}

function handleCollisions() {
  const P = G.player;

  // Player bullets vs enemies / boss / enemy bullets.
  for (const b of G.bullets) {
    if (b.dead) continue;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = b.x - e.x, dy = b.y - e.y;
      if (dx * dx + dy * dy < (e.r + 4) * (e.r + 4)) {
        b.dead = true;
        hitEnemy(e, 1);
        break;
      }
    }
    if (b.dead) continue;
    const B = G.boss;
    if (B && !B.entering && !B.dead) {
      const dx = b.x - B.x, dy = b.y - B.y;
      if (Math.abs(dx) < 60 && Math.abs(dy) < 34) {
        b.dead = true;
        hitBoss(1);
        burst(b.x, b.y, "#ffe14d", 4, 120);
        continue;
      }
    }
    // Shooting down enemy fire scores a little.
    for (const eb of G.ebullets) {
      if (eb.dead) continue;
      const dx = b.x - eb.x, dy = b.y - eb.y;
      if (dx * dx + dy * dy < (eb.r + 5) * (eb.r + 5)) {
        b.dead = true;
        eb.dead = true;
        G.score += CFG.BULLET_PTS;
        burst(eb.x, eb.y, "#ff8aa0", 4, 100);
        Audio.sfx().pop();
        updateHud();
        break;
      }
    }
  }
  G.bullets = G.bullets.filter(b => !b.dead);
  G.ebullets = G.ebullets.filter(e => !e.dead);

  if (P.dead || G.state !== "playing") return;

  // Enemy bullets vs player.
  for (const eb of G.ebullets) {
    const dx = eb.x - P.x, dy = eb.y - P.y;
    const rr = eb.r + CFG.PLAYER_R * 0.75;
    if (dx * dx + dy * dy < rr * rr) {
      eb.dead = true;
      hitPlayer();
      break;
    }
  }
  G.ebullets = G.ebullets.filter(e => !e.dead);
  if (P.dead) return;

  // Ramming.
  for (const e of G.enemies) {
    if (e.dead) continue;
    const dx = e.x - P.x, dy = e.y - P.y;
    const rr = e.r + CFG.PLAYER_R * 0.8;
    if (dx * dx + dy * dy < rr * rr) {
      killEnemy(e);
      hitPlayer();
      break;
    }
  }
  const B = G.boss;
  if (B && !B.entering && !B.dead) {
    const dx = B.x - P.x, dy = B.y - P.y;
    if (Math.abs(dx) < 70 && Math.abs(dy) < 44) hitPlayer();
  }

  // Powerups.
  for (const p of G.powerups) {
    const dx = p.x - P.x, dy = p.y - P.y;
    const rr = CFG.POWERUP_R + CFG.PLAYER_R;
    if (dx * dx + dy * dy < rr * rr) {
      p.dead = true;
      applyPowerup(p.type);
    }
  }
  G.powerups = G.powerups.filter(p => !p.dead);
}

/* -------------------------------------------------------------- powerups -- */
function applyPowerup(type) {
  const P = G.player;
  switch (type) {
    case "POWER":
      if (G.weapon < WEAPONS.length) {
        G.weapon++;
        spawnText(P.x, P.y - 26, "WEAPON " + G.weapon, "#ffe14d");
      } else {
        G.score += 500;
        spawnText(P.x, P.y - 26, "MAX POWER  +500", "#ffe14d");
      }
      break;
    case "SHIELD":
      P.shield = 9;
      break;
    case "RAPID":
      P.rapid = CFG.RAPID_TIME;
      break;
    case "BOMB":
      if (G.bombs < CFG.MAX_BOMBS) G.bombs++;
      else G.score += 300;
      break;
    case "LIFE":
      if (G.lives < CFG.MAX_LIVES) G.lives++;
      else G.score += 1000;
      break;
  }
  if (type === "LIFE") Audio.sfx().life();
  else Audio.sfx().power();
  spawnText(P.x, P.y - 44, POWERUPS[type].name.toUpperCase(), POWERUPS[type].color);
  burst(P.x, P.y, POWERUPS[type].color, 14, 170);
  updateHud();
}

/* ----------------------------------------------------------------- damage -- */
function hitPlayer() {
  const P = G.player;
  if (P.invuln > 0 || P.dead) return;
  if (P.shield > 0) {
    P.shield = 0;
    P.invuln = 1.2;
    Audio.sfx().shield();
    burst(P.x, P.y, "#3d7bff", 20, 200);
    return;
  }
  G.lives--;
  G.combo = 0;
  G.comboTimer = 0;
  G.weapon = Math.max(1, G.weapon - 1);
  G.shake = 16;
  Audio.sfx().hit();
  Audio.sfx().bigboom();
  burst(P.x, P.y, "#ff9d2e", 42, 330);
  burst(P.x, P.y, "#ffffff", 22, 230);
  G.ebullets = [];
  if (G.lives <= 0) {
    P.dead = true;
    G.deathTimer = 1.4;
  } else {
    P.x = CFG.W / 2; P.y = CFG.H - 90;
    P.tx = P.x; P.ty = P.y;
    P.invuln = CFG.RESPAWN_INVULN;
  }
  updateHud();
}

function fireBomb() {
  if (G.bombs <= 0 || G.player.dead) return;
  if (G.state !== "playing" && G.state !== "intro") return;
  G.bombs--;
  G.bombFx = { x: G.player.x, y: G.player.y, t: 0, max: 0.7 };
  Audio.sfx().bomb();
  G.shake = 18;
  for (const e of G.ebullets) burst(e.x, e.y, "#ff4d6d", 3, 90);
  G.ebullets = [];
  for (const e of G.enemies) {
    e.hp -= CFG.BOMB_DAMAGE;
    e.hitFlash = 0.15;
    if (e.hp <= 0) killEnemy(e);
  }
  G.enemies = G.enemies.filter(e => !e.dead);
  hitBoss(CFG.BOMB_DAMAGE);
  updateHud();
}

/* ----------------------------------------------------------------- scoring -- */
function comboMultiplier() {
  return 1 + Math.floor(Math.min(G.combo, 12) / 3);
}

/* ------------------------------------------------------------- particles -- */
function burst(x, y, color, n, speed) {
  n = n || 14; speed = speed || 220;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(speed * 0.3, speed);
    G.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(0.3, 0.7), max: 0.7, color, size: rand(1.5, 3.5),
    });
  }
  if (G.particles.length > 500) G.particles.splice(0, G.particles.length - 500);
}

function spawnText(x, y, txt, color) {
  G.particles.push({ x, y, vx: 0, vy: -40, life: 1.0, max: 1.0, color, text: txt, size: 16 });
}

/* -------------------------------------------------------------------- HUD -- */
function updateHud() {
  $("hud-score").textContent = G.score.toLocaleString();
  $("hud-best").textContent = Math.max(G.best, G.score).toLocaleString();
  $("hud-stage").textContent = (G.stage + 1) + "/" + STAGES.length;
  let lives = "";
  for (let i = 0; i < G.lives; i++) lives += "▲";
  $("hud-lives").textContent = lives || "—";
  $("hud-weapon").textContent = "PWR " + "▮".repeat(G.weapon) + "▯".repeat(WEAPONS.length - G.weapon);
  $("btn-bomb").textContent = "BOMB ×" + G.bombs;
  updateComboHud();
  updateBossBar();
}

function updateComboHud() {
  const el = $("hud-combo");
  if (G.combo >= 3) {
    el.textContent = "COMBO x" + comboMultiplier();
    el.classList.remove("hidden");
  } else {
    el.classList.add("hidden");
  }
}

function updateBossBar() {
  const B = G.boss;
  const bar = $("boss-bar");
  if (B && !B.dead) {
    bar.classList.remove("hidden");
    $("boss-name").textContent = B.name;
    $("boss-fill").style.width = (100 * Math.max(0, B.hp) / B.maxHp) + "%";
  } else {
    bar.classList.add("hidden");
  }
}

function renderHighScores() {
  const list = HighScores.load();
  const el = $("hs-list");
  el.innerHTML = "";
  if (!list.length) {
    el.innerHTML = '<li class="empty">No scores yet — be the first!</li>';
    return;
  }
  list.forEach((e, i) => {
    const li = document.createElement("li");
    li.innerHTML =
      '<span class="pos">' + (i + 1) + '.</span>' +
      '<span class="ini">' + escapeHtml(e.name || "???") + "</span>" +
      '<span class="pts">' + e.score.toLocaleString() + "</span>";
    el.appendChild(li);
  });
}

/* ---------------------------------------------------------------- screens -- */
const SCREENS = ["menu", "level", "pause", "over", "win"];

function showScreen(name) {
  $("overlay").classList.toggle("hidden", !name);
  for (const s of SCREENS) {
    $("screen-" + s).classList.toggle("hidden", s !== name);
  }
  $("hud").classList.toggle("hidden", name === "menu");
  $("topbar").classList.toggle("hidden", name === "menu");
  $("btn-bomb").classList.toggle("hidden", name === "menu");
}

/* -------------------------------------------------------------------- flow -- */
function startGame() {
  G.score = 0;
  G.lives = CFG.START_LIVES;
  G.bombs = CFG.START_BOMBS;
  G.weapon = 1;
  G.player.x = CFG.W / 2; G.player.y = CFG.H - 90;
  G.player.tx = G.player.x; G.player.ty = G.player.y;
  G.player.dead = false;
  updateHud();
  Music.playOnce("jingle_intro");
  startLevel(0);
}

function toMenu() {
  G.state = "menu";
  Music.stop();
  Music.stopOnce();
  G.bullets = [];
  G.ebullets = [];
  G.enemies = [];
  G.powerups = [];
  G.boss = null;
  G.particles = [];
  G.pendingSave = false;
  renderHighScores();
  updateHud();
  showScreen("menu");
}

function stageClear() {
  const bonus = 500 + (G.stage + 1) * 250;
  G.score += bonus;
  updateHud();
  Music.stopOnce();
  Music.playOnce("jingle_warp");
  spawnText(CFG.W / 2, CFG.H / 2 - 30, "STAGE CLEAR  +" + bonus, "#3dff8f");
  G.state = "clearing";
  G.clearTimer = CFG.CLEAR_DELAY;
  showScreen(null);
}

function endGame(win) {
  Music.stop();
  Music.stopOnce();
  if (win) {
    G.state = "win";
    Music.playOnce("jingle_win");
    $("win-score").textContent = G.score.toLocaleString();
  } else {
    G.state = "over";
    Audio.sfx().over();
    $("over-score").textContent = G.score.toLocaleString();
  }
  const qualifies = HighScores.qualifies(G.score);
  const newEl = $(win ? "win-new" : "over-new");
  const entryEl = $(win ? "win-entry" : "over-entry");
  if (newEl) newEl.classList.toggle("hidden", !qualifies);
  if (entryEl) entryEl.classList.toggle("hidden", !qualifies);
  G.pendingSave = qualifies;
  const inputEl = $(win ? "win-input" : "hs-input");
  if (qualifies && inputEl) {
    inputEl.value = "";
    setTimeout(() => { try { inputEl.focus(); } catch (e) {} }, 80);
  }
  showScreen(win ? "win" : "over");
}

function savePendingScore(inputEl) {
  if (!G.pendingSave) return;
  let name = ((inputEl && inputEl.value) || "AAA")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3);
  if (!name) name = "AAA";
  HighScores.add(name, G.score);
  G.pendingSave = false;
  renderHighScores();
}

function togglePause() {
  if (G.state === "playing" || G.state === "intro") {
    G.pausedFrom = G.state;
    G.state = "paused";
    showScreen("pause");
    Music.pause();
    Audio.suspend();
    Audio.sfx().click();
  } else if (G.state === "paused") {
    G.state = G.pausedFrom;
    showScreen(G.pausedFrom === "intro" ? "level" : null);
    Music.resume();
    Audio.resume();
    Audio.sfx().click();
  }
}

function toggleMute() {
  Audio.init();
  const m = !Music.muted;
  setAllMuted(m);
  const btn = $("btn-mute");
  btn.classList.toggle("muted", m);
  btn.innerHTML = m ? "&#128263;" : "&#128266;";
}

/* ---------------------------------------------------------------- update -- */
function updatePlayer(dt) {
  const P = G.player;
  if (P.dead) return;

  let dx = 0, dy = 0;
  if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) dx -= 1;
  if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) dx += 1;
  if (keys.has("ArrowUp") || keys.has("w") || keys.has("W")) dy -= 1;
  if (keys.has("ArrowDown") || keys.has("s") || keys.has("S")) dy += 1;
  if (dx || dy) {
    const m = Math.hypot(dx, dy);
    P.tx += (dx / m) * CFG.PLAYER_SPEED * dt;
    P.ty += (dy / m) * CFG.PLAYER_SPEED * dt;
  }
  P.tx = clamp(P.tx, 18, CFG.W - 18);
  P.ty = clamp(P.ty, 26, CFG.H - 26);

  const k = Math.min(1, dt * 16);
  P.x += (P.tx - P.x) * k;
  P.y += (P.ty - P.y) * k;
}

function updateFiring(dt) {
  const P = G.player;
  if (P.dead) return;
  G.fireCd -= dt;
  const rate = CFG.FIRE_RATE * (P.rapid > 0 ? CFG.RAPID_MULT : 1);
  let guard = 0;
  while (G.fireCd <= 0 && guard++ < 8) {
    G.fireCd += 1 / rate;
    for (const bar of WEAPONS[G.weapon - 1]) {
      G.bullets.push({
        x: P.x + bar.dx,
        y: P.y - 16,
        vx: Math.sin(bar.a) * CFG.BULLET_SPEED,
        vy: -Math.cos(bar.a) * CFG.BULLET_SPEED,
        dead: false,
      });
    }
    Audio.sfx().shoot();
  }
}

function updateBullets(dt) {
  for (const b of G.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -24 || b.x < -20 || b.x > CFG.W + 20) b.dead = true;
  }
  G.bullets = G.bullets.filter(b => !b.dead);
  for (const e of G.ebullets) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.y < -24 || e.y > CFG.H + 24 || e.x < -24 || e.x > CFG.W + 24) e.dead = true;
  }
  G.ebullets = G.ebullets.filter(e => !e.dead);
}

function updatePowerups(dt) {
  for (const p of G.powerups) {
    p.y += p.vy * dt;
    p.t += dt;
    if (p.y - CFG.POWERUP_R > CFG.H) p.dead = true;
  }
  G.powerups = G.powerups.filter(p => !p.dead);
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (!p.text) p.vy += 260 * dt;
    p.life -= dt;
  }
  G.particles = G.particles.filter(p => p.life > 0);
}

function updateTimers(dt) {
  const P = G.player;
  if (P.invuln > 0) P.invuln -= dt;
  if (P.shield > 0) P.shield -= dt;
  if (P.rapid > 0) P.rapid -= dt;
  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) { G.combo = 0; updateComboHud(); }
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
  if (G.bombFx) {
    G.bombFx.t += dt;
    if (G.bombFx.t >= G.bombFx.max) G.bombFx = null;
  }
}

function update(dt) {
  G.time += dt;

  if (G.state === "intro") {
    G.introTimer -= dt;
    if (G.introTimer <= 0) {
      G.state = "playing";
      showScreen(null);
    }
  }

  if (G.state === "playing" || G.state === "intro") {
    updatePlayer(dt);
    updateFiring(dt);
  }

  if (G.state === "playing" || G.state === "clearing") {
    if (G.state === "playing") updateDirector(dt);
    updateEnemies(dt);
    updateBoss(dt);
    updateBullets(dt);
    updatePowerups(dt);
    handleCollisions();
  }

  if (G.state === "clearing") {
    G.clearTimer -= dt;
    if (G.clearTimer <= 0) {
      if (G.stage >= STAGES.length - 1) endGame(true);
      else startLevel(G.stage + 1);
    }
  }

  if (G.player.dead) {
    G.deathTimer -= dt;
    if (G.deathTimer <= 0) endGame(false);
  }

  if (G.state !== "paused") {
    updateTimers(dt);
    updateParticles(dt);
  }
}

/* ------------------------------------------------------------------- input -- */
const keys = new Set();

function canvasPos(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * CFG.W,
    y: ((clientY - rect.top) / rect.height) * CFG.H,
  };
}

const stage = $("stage");
let lastTouch = null;

stage.addEventListener("mousemove", (e) => {
  if (G.state !== "playing" && G.state !== "intro") return;
  const p = canvasPos(e.clientX, e.clientY);
  G.player.tx = p.x;
  G.player.ty = p.y;
});

stage.addEventListener("mousedown", (e) => {
  Audio.init();
  if (e.target.closest && e.target.closest("button, input, a")) return;
  if (e.button === 2) fireBomb();
});

stage.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  fireBomb();
});

stage.addEventListener("touchstart", (e) => {
  Audio.init();
  if (e.target.closest && e.target.closest("button, input, a")) return;
  e.preventDefault();
  const t = e.changedTouches[0];
  lastTouch = { x: t.clientX, y: t.clientY };
  const p = canvasPos(t.clientX, t.clientY);
  G.player.tx = p.x;
  G.player.ty = p.y;
}, { passive: false });

stage.addEventListener("touchmove", (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  if (lastTouch) {
    const rect = canvas.getBoundingClientRect();
    const sx = CFG.W / rect.width;
    const sy = CFG.H / rect.height;
    G.player.tx += (t.clientX - lastTouch.x) * sx * 1.5;
    G.player.ty += (t.clientY - lastTouch.y) * sy * 1.5;
  }
  lastTouch = { x: t.clientX, y: t.clientY };
}, { passive: false });

stage.addEventListener("touchend", () => { lastTouch = null; });

window.addEventListener("keydown", (e) => {
  keys.add(e.key);
  if (e.key === " " || e.key === "ArrowLeft" || e.key === "ArrowRight" ||
      e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
  }
  const active = document.activeElement;
  if ((e.key === " " || e.key === "Enter") && active && active.tagName === "BUTTON") {
    active.blur();
  }
  Audio.init();
  if (e.repeat) return;

  switch (e.key) {
    case " ":
      if (G.state === "menu") startGame();
      else fireBomb();
      break;
    case "Enter":
      if (G.state === "menu") startGame();
      break;
    case "p": case "P": case "Escape":
      togglePause();
      break;
    case "m": case "M":
      toggleMute();
      break;
  }
});

window.addEventListener("keyup", (e) => keys.delete(e.key));

document.addEventListener("visibilitychange", () => {
  if (document.hidden && (G.state === "playing" || G.state === "intro")) togglePause();
});

/* --------------------------------------------------------------- UI wiring -- */
$("btn-play").addEventListener("click", () => {
  Audio.init();
  Audio.sfx().click();
  startGame();
});
$("btn-retry").addEventListener("click", () => {
  Audio.sfx().click();
  savePendingScore($("hs-input"));
  startGame();
});
$("btn-win-retry").addEventListener("click", () => {
  Audio.sfx().click();
  savePendingScore($("win-input"));
  startGame();
});
$("btn-menu").addEventListener("click", () => {
  Audio.sfx().click();
  savePendingScore($("hs-input"));
  toMenu();
});
$("btn-win-menu").addEventListener("click", () => {
  Audio.sfx().click();
  savePendingScore($("win-input"));
  toMenu();
});
$("btn-pause").addEventListener("click", () => {
  if (G.state !== "menu") togglePause();
});
$("btn-resume").addEventListener("click", () => togglePause());
$("btn-quit").addEventListener("click", () => {
  Audio.sfx().click();
  toMenu();
});
$("btn-mute").addEventListener("click", toggleMute);
$("btn-bomb").addEventListener("click", () => {
  Audio.init();
  Audio.sfx().click();
  fireBomb();
});

function wireEntryForm(formId, inputId) {
  const form = $(formId);
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    savePendingScore($(inputId));
    Audio.sfx().click();
    const entryEl = $(inputId === "hs-input" ? "over-entry" : "win-entry");
    if (entryEl) entryEl.classList.add("hidden");
  });
}
wireEntryForm("hs-form", "hs-input");
wireEntryForm("win-form", "win-input");

/* ------------------------------------------------------------------ boot -- */
const firstHS = HighScores.load();
G.best = firstHS.length ? firstHS[0].score : 0;

resizeCanvas();
initStars();
renderHighScores();
updateHud();
showScreen("menu");

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05; // clamp after tab switches
  update(dt);
  render(dt);
}
requestAnimationFrame(frame);


