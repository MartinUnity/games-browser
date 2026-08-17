/* ============================================================================
 * GRIM DELVE — main game logic: state machine, wave director, enemy AI,
 * bosses, collision, gems, shop, highscores and input.
 * ==========================================================================*/
"use strict";

/* =================================================================== state */
const G = {
  state: "menu",           // menu | intro | playing | paused | shop | over | win
  pausedFrom: "playing",
  floor: 0,                // 0-based floor index
  score: 0,
  best: 0,
  gems: 0,
  lives: CFG.START_LIVES,
  upLevels: {},            // upgrade id -> times bought

  floorTime: 0,
  floorPhase: "waves",     // waves | bossWait | boss | stairs
  waves: [],
  preBossT: 0,
  clearT: 0,
  introT: 0,

  combo: 0,
  comboTimer: 0,

  time: 0,
  shake: 0,
  bgDirty: true,
  torches: [],
  pillars: [],

  player: null,
  stairs: null,
  spawnQueue: [],
  enemies: [],
  boss: null,
  ebullets: [],
  bolts: [],
  gemsArr: [],
  particles: [],

  currentTrack: "menu",
  touch: { active: false, ax: 0, ay: 0, dx: 0, dy: 0 },
};

const keys = new Set();
let mouseHeld = false;
let spaceHeld = false;
const mouse = { x: CFG.W / 2, y: CFG.H / 3 };

/* ================================================================= helpers */
const $ = (id) => document.getElementById(id);
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randi(a, b) { return Math.floor(rand(a, b + 1)); }

function comboMultiplier() {
  return Math.min(1 + Math.floor(G.combo / 3), 5);
}

function spawnText(x, y, text, color, size) {
  G.particles.push({ x, y, vx: 0, vy: -40, life: 1.1, max: 1.1, text, color, size: size || 16 });
}

function burst(x, y, color, n, speed) {
  if (G.particles.length > 450) return;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(speed * 0.3, speed);
    G.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(0.3, 0.7), max: 0.7,
      size: rand(1.5, 3.5), color,
    });
  }
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (!p.text) {
      p.vx *= Math.max(0, 1 - 2.5 * dt);
      p.vy *= Math.max(0, 1 - 2.5 * dt);
      p.vy += 60 * dt;
    }
  }
  G.particles = G.particles.filter(p => p.life > 0);
}

/* ======================================================= floor generation */
function makeTorches(floorIdx) {
  const rnd = mulberry32(555000 + floorIdx * 777);
  const W = CFG.W, H = CFG.H, WAll = CFG.WALL;
  const spots = [
    [WAll + 34, WAll + 46], [W - WAll - 34, WAll + 46],
    [WAll + 34, H - WAll - 26], [W - WAll - 34, H - WAll - 26],
    [W / 2, WAll + 36],
  ];
  return spots.map(([x, y]) => ({ x: x + rnd() * 8 - 4, y: y + rnd() * 8 - 4, phase: rnd() * 6.28 }));
}

function genPillars(floorIdx) {
  const rnd = mulberry32(987654321 + floorIdx * 31337);
  const rects = [];
  const W = CFG.W, H = CFG.H, WAll = CFG.WALL;
  const n = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const w = 40 + rnd() * 60;
    const h = 40 + rnd() * 60;
    let x = 0, y = 0, ok = false, tries = 0;
    while (!ok && ++tries < 50) {
      ok = true;
      x = WAll + 40 + rnd() * (W - 2 * WAll - 80 - w);
      y = WAll + 40 + rnd() * (H - 2 * WAll - 80 - h);
      if (Math.hypot(x + w / 2 - W / 2, y + h / 2 - H * 0.72) < 140) ok = false;
      for (const r of rects) {
        if (x < r.x + r.w + 34 && x + w + 34 > r.x && y < r.y + r.h + 34 && y + h + 34 > r.y) {
          ok = false;
          break;
        }
      }
    }
    if (ok) rects.push({ x, y, w, h });
  }
  return rects;
}

function pointInPillar(x, y) {
  for (const r of G.pillars) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
  }
  return false;
}

// Push a circle out of a rect; returns the correction or null.
function resolveCircleRect(px, py, r, rect) {
  const cx = clamp(px, rect.x, rect.x + rect.w);
  const cy = clamp(py, rect.y, rect.y + rect.h);
  const dx = px - cx, dy = py - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 === 0) {
    const left = px - rect.x, right = rect.x + rect.w - px;
    const top = py - rect.y, bottom = rect.y + rect.h - py;
    const m = Math.min(left, right, top, bottom);
    if (m === left) return { x: -(left + r), y: 0 };
    if (m === right) return { x: right + r, y: 0 };
    if (m === top) return { x: 0, y: -(top + r) };
    return { x: 0, y: bottom + r };
  }
  const d = Math.sqrt(d2);
  const push = (r - d) / d;
  return { x: dx * push, y: dy * push };
}

function collidePillars(ent) {
  for (const r of G.pillars) {
    const p = resolveCircleRect(ent.x, ent.y, ent.r, r);
    if (p) { ent.x += p.x; ent.y += p.y; }
  }
  ent.x = clamp(ent.x, CFG.WALL + ent.r, CFG.W - CFG.WALL - ent.r);
  ent.y = clamp(ent.y, CFG.WALL + ent.r, CFG.H - CFG.WALL - ent.r);
}

function genWaves(floorIdx) {
  const pool = FLOOR_POOL[floorIdx];
  const waves = [];
  const nWaves = 3 + Math.min(2, Math.floor(floorIdx / 3));
  let t = 1.2;
  for (let w = 0; w < nWaves; w++) {
    const items = [];
    const nGroups = 1 + (w >= 1 ? 1 : 0) + (floorIdx >= 5 && w >= 2 ? 1 : 0);
    for (let g = 0; g < nGroups; g++) {
      const type = pool[Math.floor(rand(0, pool.length))];
      const n = randi(2, 3) + Math.floor(floorIdx / 4) + (g > 0 ? 1 : 0);
      items.push({ type, n, at: t + g * 1.1, done: false });
    }
    t += 5.5 + floorIdx * 0.35;
    waves.push({ items });
  }
  return waves;
}

function spawnPoint() {
  const P = G.player;
  for (let i = 0; i < 12; i++) {
    const x = rand(CFG.WALL + 40, CFG.W - CFG.WALL - 40);
    const y = rand(CFG.WALL + 40, CFG.H - CFG.WALL - 40);
    if (Math.hypot(x - P.x, y - P.y) < 160) continue;
    if (pointInPillar(x, y)) continue;
    return { x, y };
  }
  return { x: CFG.W / 2, y: CFG.WALL + 60 };
}

/* ================================================================== player */
function makePlayer() {
  G.player = {
    x: CFG.W / 2, y: CFG.H * 0.72,
    r: CFG.PLAYER_R,
    hp: CFG.PLAYER_HP, maxHp: CFG.PLAYER_HP,
    angle: -Math.PI / 2,
    fireCd: 0, fireFlash: 0, inv: 0,
    speed: CFG.PLAYER_SPEED,
    dmg: CFG.PLAYER_DMG,
    fireDelay: CFG.FIRE_DELAY,
    pierce: 0,
  };
}

function applyUpgrades() {
  const P = G.player;
  if (!P) return;
  const L = G.upLevels;
  P.dmg = Math.round(CFG.PLAYER_DMG * Math.pow(1.15, L.dmg || 0));
  P.fireDelay = CFG.FIRE_DELAY / Math.pow(1.12, L.rate || 0);
  P.speed = CFG.PLAYER_SPEED * Math.pow(1.08, L.speed || 0);
  P.pierce = L.pierce || 0;
  const newMax = CFG.PLAYER_HP + 25 * (L.vitality || 0);
  if (newMax > P.maxHp) P.hp += newMax - P.maxHp;
  P.maxHp = newMax;
  P.hp = Math.min(P.hp, P.maxHp);
  updateHud();
}

function nearestTarget() {
  // Auto-aim helper: the closest enemy, or the boss if the field is clear.
  const P = G.player;
  let best = null, bd = Infinity;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - P.x, e.y - P.y);
    if (d < bd) { bd = d; best = e; }
  }
  const B = G.boss;
  if (B && B.spawnT <= 0) {
    const d = Math.hypot(B.x - P.x, B.y - P.y);
    if (d < bd) best = B;
  }
  return best;
}

function updatePlayer(dt) {
  const P = G.player;
  let dx = 0, dy = 0;
  if (keys.has("a") || keys.has("ArrowLeft")) dx -= 1;
  if (keys.has("d") || keys.has("ArrowRight")) dx += 1;
  if (keys.has("w") || keys.has("ArrowUp")) dy -= 1;
  if (keys.has("s") || keys.has("ArrowDown")) dy += 1;

  if (G.touch.active) {
    const len = Math.hypot(G.touch.dx, G.touch.dy);
    if (len > 8) {
      const m = Math.min(1, len / 60);
      dx = G.touch.dx / len * m;
      dy = G.touch.dy / len * m;
    }
  }
  const dl = Math.hypot(dx, dy);
  if (dl > 1) { dx /= dl; dy /= dl; }
  P.x += dx * P.speed * dt;
  P.y += dy * P.speed * dt;
  collidePillars(P);

  // Aim: mouse normally, nearest foe when playing with touch.
  let tx = mouse.x, ty = mouse.y;
  if (G.touch.active) {
    const t = nearestTarget();
    if (t) { tx = t.x; ty = t.y; }
  }
  P.angle = Math.atan2(ty - P.y, tx - P.x);

  // Fire.
  P.fireCd -= dt;
  if ((mouseHeld || spaceHeld || G.touch.active) && P.fireCd <= 0) {
    P.fireCd = P.fireDelay;
    P.fireFlash = 0.06;
    const a = P.angle;
    G.bolts.push({
      x: P.x + Math.cos(a) * (P.r + 6),
      y: P.y + Math.sin(a) * (P.r + 6),
      vx: Math.cos(a) * CFG.BOLT_SPEED,
      vy: Math.sin(a) * CFG.BOLT_SPEED,
      life: CFG.BOLT_LIFE,
      pierce: P.pierce,
      dead: false,
    });
    Audio.sfx().shoot();
  }
}

function hurtPlayer(dmg, kx, ky) {
  const P = G.player;
  if (P.inv > 0 || G.state !== "playing") return;
  P.hp -= dmg;
  P.inv = CFG.HURT_INV;
  G.combo = 0;
  G.comboTimer = 0;
  G.shake = Math.min(G.shake + 8, 16);
  Audio.sfx().hurt();
  burst(P.x, P.y, "#ff4d6d", 12, 180);
  if (kx || ky) { P.x += kx; P.y += ky; collidePillars(P); }
  updateHud();
  if (P.hp <= 0) {
    P.hp = 0;
    loseLife();
  }
}

function loseLife() {
  G.lives--;
  Audio.sfx().die();
  G.shake = 18;
  const P = G.player;
  burst(P.x, P.y, "#ff4d6d", 40, 320);
  updateHud();
  if (G.lives <= 0) {
    endGame(false);
    return;
  }
  // The floor reopens behind you: same floor, fresh waves, full health.
  P.hp = P.maxHp;
  startFloor(G.floor);
}

/* ================================================================== waves */
function spawnEnemy(type, x, y) {
  const def = ENEMIES[type];
  const hp = Math.round(def.hp * (1 + G.floor * 0.18));
  const e = {
    type, x, y, r: def.r,
    hp, maxHp: hp,
    speed: def.speed * (1 + G.floor * 0.05),
    phase: rand(0, Math.PI * 2),
    t: 0,
    fireCd: def.shoot ? rand(def.shoot.cd[0], def.shoot.cd[1]) : rand(0.6, 1.6),
    hitFlash: 0,
    dead: false,
  };
  if (def.dash) e.dash = { state: "idle", t: rand(1.5, 3), windup: false, vx: 0, vy: 0 };
  G.enemies.push(e);
  burst(x, y, def.color, 8, 120);
}

function updateDirector(dt) {
  G.floorTime += dt;

  for (const w of G.waves) {
    for (const it of w.items) {
      if (!it.done && G.floorTime >= it.at) {
        it.done = true;
        for (let i = 0; i < it.n; i++) {
          const p = spawnPoint();
          G.spawnQueue.push({
            type: it.type, x: p.x, y: p.y,
            t: CFG.SPAWN_WARN + i * CFG.SPAWN_GAP,
          });
        }
      }
    }
  }
  G.waves = G.waves.filter(w => w.items.some(it => !it.done));

  for (const s of G.spawnQueue) s.t -= dt;
  for (const s of G.spawnQueue) {
    if (s.t <= 0) { spawnEnemy(s.type, s.x, s.y); s.gone = true; }
  }
  G.spawnQueue = G.spawnQueue.filter(s => !s.gone);

  if (G.floorPhase === "waves" && G.waves.length === 0 &&
      G.enemies.length === 0 && G.spawnQueue.length === 0) {
    G.floorPhase = "bossWait";
    G.preBossT = CFG.BOSS_DELAY;
    spawnText(CFG.W / 2, CFG.H / 2 - 30, "SOMETHING STIRS BELOW…", "#ff2d55", 20);
    Audio.sfx().bossIntro();
  }
  if (G.floorPhase === "bossWait") {
    G.preBossT -= dt;
    if (G.preBossT <= 0) spawnBoss();
  }
}

/* =============================================================== enemies */
function enemyShoot(e, dt) {
  const sh = ENEMIES[e.type].shoot;
  e.fireCd -= dt;
  if (e.fireCd > 0) return;
  e.fireCd = rand(sh.cd[0], sh.cd[1]);
  const P = G.player;
  const base = Math.atan2(P.y - e.y, P.x - e.x);
  for (let i = 0; i < sh.n; i++) {
    const a = sh.n === 1 ? base : base + (i - (sh.n - 1) / 2) * (sh.spread || 0.3);
    spawnEBullet(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, a, sh.speed, sh.dmg);
  }
  Audio.sfx().eshoot();
}

function updateWraithDash(e, dt, nx, ny) {
  const D = e.dash;
  D.t -= dt;
  if (D.state === "idle") {
    if (D.t <= 0) { D.state = "windup"; D.t = 0.7; D.windup = true; }
    return 0.85;
  }
  if (D.state === "windup") {
    if (D.t <= 0) {
      D.state = "dashing"; D.t = 0.32; D.windup = false;
      D.vx = nx * 430; D.vy = ny * 430;
      Audio.sfx().eshoot();
    }
    return 0;
  }
  // dashing
  e.x += D.vx * dt;
  e.y += D.vy * dt;
  if (D.t <= 0) { D.state = "idle"; D.t = rand(2.2, 3.4); }
  return 0;
}

function updateEnemies(dt) {
  const P = G.player;
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.t += dt;
    const dx = P.x - e.x, dy = P.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d, ny = dy / d;

    switch (e.type) {
      case "goblin": {
        const a = Math.atan2(ny, nx) + Math.sin(e.t * 6 + e.phase) * 0.25;
        e.x += Math.cos(a) * e.speed * dt;
        e.y += Math.sin(a) * e.speed * dt;
        break;
      }
      case "bat": {
        const perp = Math.sin(e.t * 7 + e.phase);
        e.x += (nx - ny * perp * 0.9) * e.speed * dt;
        e.y += (ny + nx * perp * 0.9) * e.speed * dt;
        break;
      }
      case "skeleton":
      case "cultist": {
        const want = e.type === "skeleton" ? 230 : 280;
        const dir = d > want + 20 ? 1 : d < want - 20 ? -1 : 0;
        e.x += nx * dir * e.speed * dt;
        e.y += ny * dir * e.speed * dt;
        enemyShoot(e, dt);
        break;
      }
      case "slime":
        e.x += nx * e.speed * dt;
        e.y += ny * e.speed * dt;
        break;
      case "wraith": {
        const mv = updateWraithDash(e, dt, nx, ny);
        e.x += nx * e.speed * mv * dt;
        e.y += ny * e.speed * mv * dt;
        break;
      }
    }
    collidePillars(e);
  }
  G.enemies = G.enemies.filter(e => !e.dead);
}

/* =================================================================== boss */
function spawnBoss() {
  const def = BOSSES[G.floor];
  const P = G.player;
  const WAll = CFG.WALL;
  const spots = [
    [WAll + 80, WAll + 80], [CFG.W - WAll - 80, WAll + 80],
    [WAll + 80, CFG.H - WAll - 80], [CFG.W - WAll - 80, CFG.H - WAll - 80],
    [CFG.W / 2, WAll + 70], [CFG.W / 2, CFG.H - WAll - 70],
  ];
  let sx = spots[0][0], sy = spots[0][1], bd = -1;
  for (const [x, y] of spots) {
    const d = Math.hypot(x - P.x, y - P.y);
    if (d > bd) { bd = d; sx = x; sy = y; }
  }
  G.boss = {
    x: sx, y: sy, r: def.r,
    hp: def.hp, maxHp: def.hp,
    name: def.name, color: def.color, final: !!def.final,
    speed: def.speed,
    patterns: def.patterns,
    patIdx: 0, patT: 0,
    fireCd: 1.2, spiralA: rand(0, Math.PI * 2),
    tx: CFG.W / 2, ty: CFG.H / 2,
    retarget: 0,
    spawnT: 1.4,
    hitFlash: 0,
    dash: def.patterns.includes("dash") ? { state: "idle", t: 2.6, windup: false, vx: 0, vy: 0 } : null,
    t: 0,
  };
  G.floorPhase = "boss";
  showBossBar();
  G.currentTrack = "boss";
  Music.play("boss");
  spawnText(CFG.W / 2, CFG.H / 2 - 70, def.name, "#ff2d55", 26);
  updateHud();
}

function spawnEBullet(x, y, angle, speed, dmg) {
  G.ebullets.push({
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: CFG.EBULLET_R,
    dmg: dmg != null ? dmg : 10,
    dead: false,
  });
}

function updateBoss(dt) {
  const B = G.boss;
  if (!B) return;
  if (B.spawnT > 0) { B.spawnT -= dt; return; }
  B.t += dt;

  const P = G.player;
  let dashing = false;

  // Dash state machine (only for bosses with the "dash" pattern).
  if (B.dash) {
    const D = B.dash;
    D.t -= dt;
    if (D.state === "idle") {
      if (D.t <= 0) { D.state = "windup"; D.t = 0.65; D.windup = true; }
    } else if (D.state === "windup") {
      dashing = true;
      if (D.t <= 0) {
        D.state = "dashing"; D.t = 0.5; D.windup = false;
        const a = Math.atan2(P.y - B.y, P.x - B.x);
        D.vx = Math.cos(a) * 560; D.vy = Math.sin(a) * 560;
        Audio.sfx().eshoot();
      }
    } else if (D.state === "dashing") {
      dashing = true;
      B.x += D.vx * dt;
      B.y += D.vy * dt;
      for (const r of G.pillars) {
        const p = resolveCircleRect(B.x, B.y, B.r, r);
        if (p) { B.x += p.x; B.y += p.y; D.state = "idle"; }
      }
      if (B.x < CFG.WALL + B.r || B.x > CFG.W - CFG.WALL - B.r ||
          B.y < CFG.WALL + B.r || B.y > CFG.H - CFG.WALL - B.r) {
        B.x = clamp(B.x, CFG.WALL + B.r, CFG.W - CFG.WALL - B.r);
        B.y = clamp(B.y, CFG.WALL + B.r, CFG.H - CFG.WALL - B.r);
        D.state = "idle";
      }
      if (D.state === "dashing" && D.t <= 0) D.state = "idle";
      if (D.state === "idle") D.t = 2.6;
    }
  }

  // Roam toward wandering targets.
  if (!dashing) {
    B.retarget -= dt;
    if (B.retarget <= 0) {
      B.retarget = rand(1.6, 3.2);
      B.tx = rand(CFG.WALL + 90, CFG.W - CFG.WALL - 90);
      B.ty = rand(CFG.WALL + 90, CFG.H - CFG.WALL - 90);
    }
    const dx = B.tx - B.x, dy = B.ty - B.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      B.x += (dx / d) * B.speed * dt;
      B.y += (dy / d) * B.speed * dt;
    }
    collidePillars(B);
  }

  // Attack patterns.
  B.patT += dt;
  if (B.patT >= 4.2) {
    B.patT = 0;
    B.patIdx = (B.patIdx + 1) % B.patterns.length;
    B.fireCd = Math.min(B.fireCd, 0.5);
  }
  const pat = B.patterns[B.patIdx];
  B.fireCd -= dt;
  if (B.fireCd <= 0 && !dashing) {
    const sp = B.final ? 250 : 200;
    if (pat === "aimed") {
      const base = Math.atan2(P.y - B.y, P.x - B.x);
      for (let i = -1; i <= 1; i++) {
        spawnEBullet(B.x, B.y, base + i * 0.16, sp * 1.15, 12);
      }
      B.fireCd = 0.95;
    } else if (pat === "ring") {
      const n = 12 + Math.floor(G.floor / 2);
      for (let i = 0; i < n; i++) {
        spawnEBullet(B.x, B.y, (Math.PI * 2 / n) * i + B.spiralA, sp * 0.8, 10);
      }
      B.spiralA += 0.3;
      B.fireCd = 1.5;
    } else if (pat === "spiral") {
      spawnEBullet(B.x, B.y, B.spiralA, sp, 10);
      spawnEBullet(B.x, B.y, B.spiralA + Math.PI, sp, 10);
      B.spiralA += 0.42;
      B.fireCd = 0.14;
    } else { // dash
      B.fireCd = 2.2;
      if (B.dash && B.dash.state === "idle") {
        B.dash.state = "windup";
        B.dash.t = 0.65;
        B.dash.windup = true;
      }
    }
    Audio.sfx().eshoot();
  }
}

/* =============================================================== bullets */
function updateBolts(dt) {
  for (const b of G.bolts) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < CFG.WALL || b.x > CFG.W - CFG.WALL ||
        b.y < CFG.WALL || b.y > CFG.H - CFG.WALL ||
        pointInPillar(b.x, b.y)) {
      b.dead = true;
    }
  }
  G.bolts = G.bolts.filter(b => !b.dead);
}

function updateEBullets(dt) {
  for (const b of G.ebullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < CFG.WALL + 4 || b.x > CFG.W - CFG.WALL - 4 ||
        b.y < CFG.WALL + 4 || b.y > CFG.H - CFG.WALL - 4 ||
        pointInPillar(b.x, b.y)) {
      b.dead = true;
    }
  }
  G.ebullets = G.ebullets.filter(b => !b.dead);
}

/* ================================================================== gems */
function spawnGem(x, y) {
  const a = rand(0, Math.PI * 2), s = rand(50, 190);
  G.gemsArr.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, phase: rand(0, 6), dead: false });
}

function updateGems(dt) {
  const P = G.player;
  for (const g of G.gemsArr) {
    const dx = P.x - g.x, dy = P.y - g.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < CFG.GEM_MAGNET) {
      const pull = 200 + 900 * (1 - d / CFG.GEM_MAGNET);
      g.vx += (dx / d) * pull * dt;
      g.vy += (dy / d) * pull * dt;
    }
    g.vx *= Math.max(0, 1 - 3.5 * dt);
    g.vy *= Math.max(0, 1 - 3.5 * dt);
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.x = clamp(g.x, CFG.WALL + 8, CFG.W - CFG.WALL - 8);
    g.y = clamp(g.y, CFG.WALL + 8, CFG.H - CFG.WALL - 8);
    if (d < P.r + CFG.GEM_R + 4) {
      g.dead = true;
      G.gems++;
      Audio.sfx().gem();
      burst(g.x, g.y, "#4dd8ff", 5, 100);
      updateHud();
    }
  }
  G.gemsArr = G.gemsArr.filter(g => !g.dead);
}

/* ============================================================= collisions */
const KILL_PITCH = { goblin: 330, bat: 520, skeleton: 240, slime: 150, cultist: 280, wraith: 400 };

function hitEnemy(e, dmg) {
  e.hp -= dmg;
  e.hitFlash = 0.12;
  burst(e.x + rand(-6, 6), e.y + rand(-6, 6), ENEMIES[e.type].color, 3, 90);
  if (e.hp <= 0) killEnemy(e);
  else Audio.sfx().hit();
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  G.combo = Math.min(G.combo + 1, 12);
  G.comboTimer = CFG.COMBO_WINDOW;
  const def = ENEMIES[e.type];
  const pts = def.pts * comboMultiplier();
  G.score += pts;
  spawnText(e.x, e.y, "+" + pts, G.combo > 2 ? "#ffd23d" : "#eaf6ff");
  burst(e.x, e.y, def.color, e.type === "slime" ? 24 : 14, 200);
  Audio.sfx().kill(KILL_PITCH[e.type]);
  G.shake = Math.min(G.shake + 1.5, 10);
  const n = randi(def.gems[0], def.gems[1]);
  for (let i = 0; i < n; i++) spawnGem(e.x, e.y);
  updateHud();
}

function hitBoss(dmg) {
  const B = G.boss;
  if (!B || B.spawnT > 0) return;
  B.hp -= dmg;
  B.hitFlash = 0.1;
  Audio.sfx().hit();
  updateBossBar();
  if (B.hp <= 0) killBoss();
}

function killBoss() {
  const B = G.boss;
  const bonus = (400 + G.floor * 100) * comboMultiplier();
  G.combo = Math.min(G.combo + 1, 12);
  G.comboTimer = CFG.COMBO_WINDOW;
  G.score += bonus;
  G.ebullets = [];
  for (const e of G.enemies) burst(e.x, e.y, ENEMIES[e.type].color, 8, 160);
  G.enemies = [];
  G.bolts = [];
  burst(B.x, B.y, B.color, 50, 340);
  burst(B.x, B.y, "#ffffff", 26, 240);
  Audio.sfx().bigboom();
  G.shake = 22;
  spawnText(B.x, B.y - 30, "BOSS DOWN  +" + bonus, "#3dff8f", 22);
  for (let i = 0; i < 10 + G.floor; i++) {
    spawnGem(B.x + rand(-30, 30), B.y + rand(-30, 30));
  }
  G.boss = null;
  hideBossBar();
  G.floorPhase = "clear";
  G.clearT = CFG.CLEAR_DELAY;
  G.pendingWin = !!B.final;
  updateHud();
}

function openStairs() {
  const WAll = CFG.WALL;
  let sx = CFG.W / 2, sy = CFG.H / 2, bd = -1;
  const spots = [
    [WAll + 90, WAll + 90], [CFG.W - WAll - 90, WAll + 90],
    [WAll + 90, CFG.H - WAll - 90], [CFG.W - WAll - 90, CFG.H - WAll - 90],
    [CFG.W / 2, WAll + 80], [CFG.W / 2, CFG.H - WAll - 80],
  ];
  for (const [x, y] of spots) {
    if (pointInPillar(x, y)) continue;
    const d = Math.hypot(x - G.player.x, y - G.player.y);
    if (d > bd) { bd = d; sx = x; sy = y; }
  }
  G.stairs = { x: sx, y: sy, r: CFG.STAIRS_R };
  G.floorPhase = "stairs";
  Audio.sfx().portal();
  spawnText(sx, sy - 40, "THE WAY DOWN OPENS", "#9d4dff", 18);
}

function floorClear() {
  const bonus = 250 + G.floor * 50;
  G.score += bonus;
  spawnText(CFG.W / 2, CFG.H / 2, "FLOOR CLEARED  +" + bonus, "#3dff8f", 22);
  Audio.sfx().floorClear();
  updateHud();
  if (G.floor + 1 >= CFG.MAX_FLOOR) endGame(true);
  else openShop();
}

function handleCollisions() {
  const P = G.player;

  // Player bolts vs enemies and boss.
  for (const b of G.bolts) {
    if (b.dead) continue;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - b.x, dy = e.y - b.y;
      const min = e.r + CFG.BOLT_R;
      if (dx * dx + dy * dy < min * min) {
        hitEnemy(e, P.dmg);
        if (b.pierce > 0) b.pierce--;
        else { b.dead = true; break; }
      }
    }
    if (b.dead) continue;
    const B = G.boss;
    if (B && B.spawnT <= 0) {
      const dx = B.x - b.x, dy = B.y - b.y;
      const min = B.r + CFG.BOLT_R;
      if (dx * dx + dy * dy < min * min) {
        hitBoss(P.dmg);
        burst(b.x, b.y, "#c9a2ff", 4, 110);
        if (b.pierce > 0) b.pierce--;
        else b.dead = true;
      }
    }
  }
  G.bolts = G.bolts.filter(b => !b.dead);
  G.enemies = G.enemies.filter(e => !e.dead);
  if (G.state !== "playing") return;

  // Enemy bullets vs player.
  for (const b of G.ebullets) {
    const dx = b.x - P.x, dy = b.y - P.y;
    const rr = b.r + P.r * 0.8;
    if (dx * dx + dy * dy < rr * rr) {
      b.dead = true;
      hurtPlayer(b.dmg);
      if (G.state !== "playing") return;
    }
  }
  G.ebullets = G.ebullets.filter(b => !b.dead);

  // Enemy body contact.
  for (const e of G.enemies) {
    if (e.dead) continue;
    const dx = e.x - P.x, dy = e.y - P.y;
    const rr = e.r + P.r * 0.8;
    if (dx * dx + dy * dy < rr * rr) {
      const d = Math.hypot(dx, dy) || 1;
      hurtPlayer(ENEMIES[e.type].touch, (P.x - e.x) / d * 26, (P.y - e.y) / d * 26);
      if (G.state !== "playing") return;
    }
  }

  // Boss body contact.
  const B = G.boss;
  if (B && B.spawnT <= 0) {
    const dx = B.x - P.x, dy = B.y - P.y;
    const rr = B.r + P.r * 0.8;
    if (dx * dx + dy * dy < rr * rr) {
      const d = Math.hypot(dx, dy) || 1;
      hurtPlayer(16, (P.x - B.x) / d * 30, (P.y - B.y) / d * 30);
      if (G.state !== "playing") return;
    }
  }

  // Stairs.
  if (G.floorPhase === "stairs" && G.stairs) {
    const S = G.stairs;
    const dx = P.x - S.x, dy = P.y - S.y;
    if (dx * dx + dy * dy < (S.r - 4) * (S.r - 4)) floorClear();
  }
}

/* =================================================================== shop */
function openShop() {
  G.state = "shop";
  G.currentTrack = "menu";
  Music.play("menu");
  $("shop-floor").textContent = FLOORS[G.floor] + " cleared";
  buildShopUI();
  showScreen("shop");
  updateHud();
}

function upgradeCost(u) {
  const lvl = G.upLevels[u.id] || 0;
  if (lvl >= u.max) return null;
  return u.costs[lvl];
}

function buildShopUI() {
  const list = $("shop-list");
  list.innerHTML = "";
  $("shop-gems").textContent = G.gems;
  for (const u of UPGRADES) {
    const lvl = G.upLevels[u.id] || 0;
    const cost = upgradeCost(u);
    const row = document.createElement("button");
    row.className = "shop-item" + (cost == null || cost > G.gems ? " disabled" : "");
    let right;
    if (cost == null) right = "MAXED";
    else right = cost + " ◆";
    const extra = (u.id === "heal") && G.player.hp >= G.player.maxHp ? " (full HP)" : "";
    row.innerHTML =
      '<span class="shop-icon">' + u.icon + '</span>' +
      '<span class="shop-mid"><span class="shop-name">' + u.name +
      (lvl > 0 ? ' <em>lv' + lvl + '</em>' : '') + '</span>' +
      '<span class="shop-desc">' + u.desc + extra + '</span></span>' +
      '<span class="shop-cost">' + right + '</span>';
    row.addEventListener("click", () => buyUpgrade(u));
    list.appendChild(row);
  }
}

function buyUpgrade(u) {
  const cost = upgradeCost(u);
  if (cost == null) { Audio.sfx().deny(); return; }
  if (u.id === "heal" && G.player.hp >= G.player.maxHp) { Audio.sfx().deny(); return; }
  if (cost > G.gems) { Audio.sfx().deny(); return; }
  G.gems -= cost;
  G.upLevels[u.id] = (G.upLevels[u.id] || 0) + 1;
  Audio.sfx().buy();
  if (u.id === "lives") {
    G.lives = Math.min(G.lives + 1, CFG.MAX_LIVES);
    spawnText(CFG.W / 2, CFG.H / 2, "+1 LIFE", "#3dff8f", 22);
  } else if (u.id === "heal") {
    const P = G.player;
    P.hp = Math.min(P.maxHp, P.hp + Math.round(P.maxHp * 0.5));
  } else {
    applyUpgrades();
  }
  buildShopUI();
  updateHud();
}

function descend() {
  G.stairs = null;
  G.gemsArr = [];
  startFloor(G.floor + 1);
}

/* =================================================================== HUD */
function updateHud() {
  $("hud-score").textContent = G.score.toLocaleString();
  $("hud-best").textContent = Math.max(G.best, G.score).toLocaleString();
  $("hud-floor").textContent = (G.floor + 1) + "/" + CFG.MAX_FLOOR;
  $("hud-gems").textContent = "\u25C6 " + G.gems;
  let hearts = "";
  for (let i = 0; i < G.lives; i++) hearts += "♥";
  $("hud-lives").textContent = hearts || "—";
  const P = G.player;
  if (P) {
    const f = clamp(P.hp / P.maxHp, 0, 1);
    const fill = $("hp-fill");
    fill.style.width = (f * 100) + "%";
    fill.style.background = f > 0.35
      ? "linear-gradient(90deg, #3dff8f, #a0ffb8)"
      : "linear-gradient(90deg, #ff4d6d, #ff9d8a)";
  }
  const combo = $("hud-combo");
  if (G.combo >= 2) {
    combo.textContent = "COMBO x" + comboMultiplier();
    combo.classList.remove("hidden");
  } else {
    combo.classList.add("hidden");
  }
}

function showBossBar() {
  const B = G.boss;
  if (!B) return;
  $("boss-name").textContent = B.name;
  updateBossBar();
  $("boss-bar").classList.remove("hidden");
}

function hideBossBar() {
  $("boss-bar").classList.add("hidden");
}

function updateBossBar() {
  const B = G.boss;
  if (!B) return;
  $("boss-fill").style.width = Math.max(0, 100 * B.hp / B.maxHp) + "%";
}

/* ================================================================ screens */
const SCREENS = ["menu", "level", "pause", "shop", "over", "win"];

function showScreen(name) {
  $("overlay").classList.toggle("hidden", !name);
  for (const s of SCREENS) $("screen-" + s).classList.toggle("hidden", s !== name);
  $("hud").classList.toggle("hidden", name === "menu");
  $("topbar").classList.toggle("hidden", name === "menu");
}

/* ================================================================ flow */
function startGame() {
  G.floor = 0;
  G.score = 0;
  G.gems = 0;
  G.lives = CFG.START_LIVES;
  G.upLevels = {};
  G.particles = [];
  G.pendingWin = false;
  makePlayer();
  applyUpgrades();
  G.best = Math.max(G.best, G.score);
  startFloor(0);
}

function startFloor(i) {
  G.floor = i;
  G.floorTime = 0;
  G.floorPhase = "waves";
  G.preBossT = 0;
  G.clearT = 0;
  G.pendingWin = false;
  G.waves = genWaves(i);
  G.spawnQueue = [];
  G.enemies = [];
  G.ebullets = [];
  G.bolts = [];
  G.gemsArr = [];
  G.boss = null;
  G.stairs = null;
  G.pillars = genPillars(i);
  G.torches = makeTorches(i);
  G.bgDirty = true;
  G.combo = 0;
  G.comboTimer = 0;
  const P = G.player;
  P.x = CFG.W / 2;
  P.y = CFG.H * 0.72;
  P.inv = CFG.RESPAWN_INV;
  hideBossBar();
  G.state = "intro";
  G.introT = CFG.FLOOR_INTRO_TIME;
  $("level-title").textContent = "FLOOR " + (i + 1);
  $("level-name").textContent = FLOORS[i];
  showScreen("level");
  G.currentTrack = "dungeon";
  Music.play("dungeon");
  updateHud();
}

function endGame(win) {
  G.state = win ? "win" : "over";
  G.currentTrack = null;
  Music.stop();
  Audio.sfx()[win ? "win" : "over"]();
  $(win ? "win-score" : "over-score").textContent = G.score.toLocaleString();
  const qualifies = HighScores.qualifies(G.score);
  $(win ? "win-new" : "over-new").classList.toggle("hidden", !qualifies);
  $(win ? "win-entry" : "over-entry").classList.toggle("hidden", !qualifies);
  G.pendingSave = qualifies;
  if (qualifies) {
    const inputEl = $(win ? "win-input" : "hs-input");
    inputEl.value = "";
    setTimeout(() => { try { inputEl.focus(); } catch (e) { /* ignore */ } }, 80);
  }
  showScreen(win ? "win" : "over");
}

function toMenu() {
  G.state = "menu";
  G.currentTrack = "menu";
  G.best = Math.max(G.best, G.score);
  G.enemies = [];
  G.bolts = [];
  G.ebullets = [];
  G.gemsArr = [];
  G.spawnQueue = [];
  G.boss = null;
  G.stairs = null;
  G.particles = [];
  hideBossBar();
  Music.play("menu");
  renderHighScores();
  showScreen("menu");
  updateHud();
}

function savePendingScore(inputId, recordId) {
  if (!G.pendingSave) return;
  const name = $(inputId).value.trim().toUpperCase().slice(0, 3) || "???";
  G.best = Math.max(G.best, G.score);
  HighScores.add(name, G.score);
  G.pendingSave = false;
  $(recordId).classList.add("hidden");
  renderHighScores();
  toMenu();
}

function renderHighScores() {
  const list = $("hs-list");
  const scores = HighScores.load();
  list.innerHTML = "";
  if (scores.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "no scores yet — be the first";
    list.appendChild(li);
    return;
  }
  scores.forEach((s, i) => {
    const li = document.createElement("li");
    li.innerHTML = '<span class="pos">' + (i + 1) + '</span>' +
      '<span class="ini">' + s.name + '</span>' +
      '<span class="pts">' + s.score.toLocaleString() + '</span>';
    list.appendChild(li);
  });
}

function togglePause() {
  if (G.state === "playing" || G.state === "intro") {
    G.pausedFrom = G.state;
    G.state = "paused";
    showScreen("pause");
    Music.pause();
    Audio.suspend();
  } else if (G.state === "paused") {
    G.state = G.pausedFrom;
    showScreen(G.pausedFrom === "intro" ? "level" : null);
    Music.resume();
    Audio.resume();
  }
}

function toggleMute() {
  const m = !Audio.muted;
  setAllMuted(m);
  $("btn-mute").classList.toggle("muted", m);
  $("btn-mute").innerHTML = m ? "&#128263;" : "&#128266;";
}

/* ================================================================ input */
const stageEl = $("stage");

function canvasPos(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * CFG.W,
    y: ((clientY - rect.top) / rect.height) * CFG.H,
  };
}

function firstGesture() {
  Audio.init();
  if (G.currentTrack) Music.play(G.currentTrack);
}

stageEl.addEventListener("mousemove", (e) => {
  const p = canvasPos(e.clientX, e.clientY);
  mouse.x = p.x;
  mouse.y = p.y;
});

stageEl.addEventListener("mousedown", (e) => {
  firstGesture();
  if (e.target.closest && e.target.closest("button, input, a")) return;
  if (e.button === 0) mouseHeld = true;
});
window.addEventListener("mouseup", () => { mouseHeld = false; });
stageEl.addEventListener("contextmenu", (e) => e.preventDefault());

stageEl.addEventListener("touchstart", (e) => {
  firstGesture();
  if (e.target.closest && e.target.closest("button, input, a")) return;
  e.preventDefault();
  const t = e.changedTouches[0];
  const p = canvasPos(t.clientX, t.clientY);
  G.touch = { active: true, ax: p.x, ay: p.y, dx: 0, dy: 0 };
  mouse.x = p.x;
  mouse.y = p.y;
}, { passive: false });

stageEl.addEventListener("touchmove", (e) => {
  if (!G.touch.active) return;
  e.preventDefault();
  const t = e.changedTouches[0];
  const p = canvasPos(t.clientX, t.clientY);
  G.touch.dx = p.x - G.touch.ax;
  G.touch.dy = p.y - G.touch.ay;
}, { passive: false });

function endTouch() {
  G.touch.active = false;
  G.touch.dx = 0;
  G.touch.dy = 0;
}
stageEl.addEventListener("touchend", endTouch);
stageEl.addEventListener("touchcancel", endTouch);

window.addEventListener("keydown", (e) => {
  keys.add(e.key);
  if (e.key === " " || e.key.startsWith("Arrow")) e.preventDefault();
  const active = document.activeElement;
  const inInput = active && active.tagName === "INPUT";
  if ((e.key === " " || e.key === "Enter") && active && active.tagName === "BUTTON") {
    active.blur();
  }
  firstGesture();
  if (e.repeat) return;
  if (e.key === " " && !inInput) spaceHeld = true;
  if (inInput) return;
  switch (e.key) {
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

window.addEventListener("keyup", (e) => {
  keys.delete(e.key);
  if (e.key === " ") spaceHeld = false;
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && (G.state === "playing" || G.state === "intro")) togglePause();
});

/* UI buttons */
$("btn-play").addEventListener("click", () => { Audio.init(); Audio.sfx().click(); startGame(); });
$("btn-resume").addEventListener("click", () => { Audio.sfx().click(); togglePause(); });
$("btn-quit").addEventListener("click", () => { Audio.sfx().click(); toMenu(); });
$("btn-pause").addEventListener("click", () => togglePause());
$("btn-mute").addEventListener("click", () => toggleMute());
$("btn-retry").addEventListener("click", () => { Audio.sfx().click(); startGame(); });
$("btn-menu").addEventListener("click", () => { Audio.sfx().click(); toMenu(); });
$("btn-win-retry").addEventListener("click", () => { Audio.sfx().click(); startGame(); });
$("btn-win-menu").addEventListener("click", () => { Audio.sfx().click(); toMenu(); });
$("btn-descend").addEventListener("click", () => { Audio.sfx().click(); descend(); });
$("hs-form").addEventListener("submit", (e) => {
  e.preventDefault();
  savePendingScore("hs-input", "over-new");
});
$("win-form").addEventListener("submit", (e) => {
  e.preventDefault();
  savePendingScore("win-input", "win-new");
});

/* ================================================================= update */
function updateTimers(dt) {
  const P = G.player;
  if (P) {
    if (P.inv > 0) P.inv -= dt;
    if (P.fireFlash > 0) P.fireFlash -= dt;
  }
  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) {
      G.combo = 0;
      $("hud-combo").classList.add("hidden");
    }
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
  for (const e of G.enemies) if (e.hitFlash > 0) e.hitFlash -= dt;
  const B = G.boss;
  if (B && B.hitFlash > 0) B.hitFlash -= dt;
}

function update(dt) {
  G.time += dt;

  if (G.state === "intro") {
    G.introT -= dt;
    updateTimers(dt);
    updateParticles(dt);
    if (G.introT <= 0) {
      G.state = "playing";
      showScreen(null);
    }
    return;
  }

  if (G.state !== "playing") {
    updateParticles(dt);
    return;
  }

  updateTimers(dt);
  updatePlayer(dt);
  if (G.floorPhase === "waves" || G.floorPhase === "bossWait") updateDirector(dt);
  updateEnemies(dt);
  updateBoss(dt);
  updateBolts(dt);
  updateEBullets(dt);
  updateGems(dt);
  handleCollisions();
  updateParticles(dt);

  if (G.state !== "playing") return; // player died mid-update

  // Boss death -> stairs (or victory on the final floor).
  if (G.floorPhase === "clear") {
    G.clearT -= dt;
    if (G.clearT <= 0) {
      if (G.pendingWin) endGame(true);
      else openStairs();
    }
  }
}

/* ================================================================ boot */
(function boot() {
  const first = HighScores.load();
  G.best = first.length ? first[0].score : 0;
  G.torches = makeTorches(0);
  G.pillars = genPillars(0);
  resizeCanvas();
  renderHighScores();
  updateHud();
  showScreen("menu");

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    update(dt);
    render();
  }
  requestAnimationFrame(frame);
})();
