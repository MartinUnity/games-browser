/* ============================================================================
 * BASTION — main game logic: state machine, wave director, tower targeting,
 * projectiles, placement/upgrade/sell, highscores and input.
 * ==========================================================================*/
"use strict";

/* ============================================================== path data */
const WPTS = PATH.map(([c, r]) => ({
  x: (c + 0.5) * CFG.CELL,
  y: (r + 0.5) * CFG.CELL,
}));

const segLens = [];
let pathLen = 0;
for (let i = 0; i < WPTS.length - 1; i++) {
  const L = Math.hypot(WPTS[i + 1].x - WPTS[i].x, WPTS[i + 1].y - WPTS[i].y);
  segLens.push(L);
  pathLen += L;
}

// Point + heading at distance d along the path.
function pointAt(d) {
  let rem = Math.max(0, d);
  for (let i = 0; i < segLens.length; i++) {
    if (rem <= segLens[i] || i === segLens.length - 1) {
      const f = Math.min(1, rem / segLens[i]);
      const a = WPTS[i], b = WPTS[i + 1];
      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        ang: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
    rem -= segLens[i];
  }
  const last = WPTS[WPTS.length - 1];
  return { x: last.x, y: last.y, ang: 0 };
}

// Cells the road (and the core pad) occupies — not buildable.
const PATH_CELLS = new Set();
for (let i = 0; i < PATH.length - 1; i++) {
  let [c, r] = PATH[i];
  const [c2, r2] = PATH[i + 1];
  const dc = Math.sign(c2 - c), dr = Math.sign(r2 - r);
  while (c !== c2 || r !== r2) {
    if (c >= 0 && c < CFG.COLS && r >= 0 && r < CFG.ROWS) PATH_CELLS.add(c + "," + r);
    c += dc; r += dr;
  }
  if (c2 >= 0 && c2 < CFG.COLS && r2 >= 0 && r2 < CFG.ROWS) PATH_CELLS.add(c2 + "," + r2);
}
PATH_CELLS.add(CFG.CORE_CELL[0] + "," + CFG.CORE_CELL[1]);

/* =================================================================== state */
const G = {
  state: "menu",            // menu | playing | paused | over | win
  phase: "intermission",    // intermission | wave
  wave: 0,                  // 0-based index of current/next wave
  score: 0,
  best: 0,
  gold: CFG.START_GOLD,
  core: CFG.CORE_MAX,

  towers: [], occ: new Map(),
  enemies: [], shots: [], shells: [], arcs: [],
  particles: [],
  spawnQueue: [], waveT: 0,

  time: 0,
  shake: 0,
  bgDirty: true,

  build: null,              // tower type id being placed
  sel: null,                // selected placed tower
  ghost: null,              // { c, r, ok }
  banner: null,             // { text, sub, t }
  mouse: { x: 0, y: 0, in: false },
};

let muted = false;

/* ================================================================= helpers */
const $ = (id) => document.getElementById(id);
function rand(a, b) { return a + Math.random() * (b - a); }

function setText(id, v) {
  const el = $(id);
  if (el._last !== v) { el._last = v; el.textContent = v; }
}

function setBanner(text, sub, t) {
  G.banner = { text, sub: sub || null, t: t || 2 };
}

function spawnText(x, y, text, color, size) {
  G.particles.push({ x, y, vx: 0, vy: -36, life: 1.1, max: 1.1, text, color, size: size || 14 });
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
      p.vy += 50 * dt;
    }
  }
  G.particles = G.particles.filter(p => p.life > 0);
}

/* ================================================================== towers */
function towerStats(tw) {
  const d = TOWERS[tw.type];
  const m = tw.lvl - 1;
  return {
    range: d.range * Math.pow(1.07, m),
    dmg: d.dmg * Math.pow(1.45, m),
    rate: d.rate * Math.pow(0.9, m),
  };
}

function upgradeCost(tw) {
  return tw.lvl < CFG.MAX_LEVEL ? TOWERS[tw.type].upg[tw.lvl - 1] : null;
}

function sellValue(tw) {
  return Math.floor(tw.spent * CFG.SELL_RATIO);
}

function canBuild(c, r) {
  return c >= 0 && c < CFG.COLS && r >= 0 && r < CFG.ROWS
    && !PATH_CELLS.has(c + "," + r)
    && !G.occ.has(c + "," + r);
}

function placeTower(type, c, r) {
  const def = TOWERS[type];
  if (G.gold < def.cost || !canBuild(c, r)) return false;
  G.gold -= def.cost;
  const tw = {
    type, c, r,
    x: (c + 0.5) * CFG.CELL, y: (r + 0.5) * CFG.CELL,
    lvl: 1, cd: 0, angle: -Math.PI / 2, flash: 0,
    spent: def.cost,
  };
  G.towers.push(tw);
  G.occ.set(c + "," + r, tw);
  sfx.place();
  burst(tw.x, tw.y, def.color, 14, 130);
  updateHud();
  return true;
}

function updateTowers(dt) {
  for (const tw of G.towers) {
    tw.cd -= dt;
    if (tw.flash > 0) tw.flash -= dt;
    if (tw.cd > 0) continue;
    const def = TOWERS[tw.type];
    const st = towerStats(tw);

    // Target the foe closest to the core within range.
    let best = null;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dist = Math.hypot(e.x - tw.x, e.y - tw.y);
      if (dist <= st.range + e.r && (!best || e.d > best.d)) best = e;
    }
    if (!best) continue;

    tw.cd = st.rate;
    tw.flash = 0.1;
    tw.angle = Math.atan2(best.y - tw.y, best.x - tw.x);

    if (def.kind === "bullet") {
      const dx = best.x - tw.x, dy = best.y - tw.y;
      const dl = Math.hypot(dx, dy) || 1;
      G.shots.push({
        x: tw.x, y: tw.y,
        vx: dx / dl * CFG.BULLET_SPEED, vy: dy / dl * CFG.BULLET_SPEED,
        target: best, speed: CFG.BULLET_SPEED,
        dmg: st.dmg, slow: !!def.slow, color: def.color, life: 1.6,
      });
      if (def.slow) sfx.frostshot(); else sfx.shoot();
    } else if (def.kind === "arc") {
      sfx.zap();
      const hitList = [best];
      damage(best, st.dmg);
      let lastE = best;
      for (let i = 1; i < (def.chains || 1); i++) {
        let nxt = null, nd = CFG.CHAIN_RANGE;
        for (const e of G.enemies) {
          if (e.dead || hitList.indexOf(e) >= 0) continue;
          const dist = Math.hypot(e.x - lastE.x, e.y - lastE.y);
          if (dist < nd) { nd = dist; nxt = e; }
        }
        if (!nxt) break;
        hitList.push(nxt);
        damage(nxt, st.dmg * Math.pow(CFG.CHAIN_FALLOFF, i));
        lastE = nxt;
      }
      const pts = [{ x: tw.x, y: tw.y }];
      let from = { x: tw.x, y: tw.y };
      for (const h of hitList) {
        pts.push({ x: (from.x + h.x) / 2 + rand(-9, 9), y: (from.y + h.y) / 2 + rand(-9, 9) });
        pts.push({ x: h.x, y: h.y });
        from = h;
      }
      G.arcs.push({ pts, t: 0.14, max: 0.14 });
    } else if (def.kind === "shell") {
      sfx.mortar();
      const dist = Math.hypot(best.x - tw.x, best.y - tw.y);
      G.shells.push({
        x0: tw.x, y0: tw.y, x1: best.x, y1: best.y,
        t: 0, dur: 0.5 + dist / 700,
        dmg: st.dmg, splash: def.splash,
      });
    }
  }
}

function updateShots(dt) {
  for (const s of G.shots) {
    s.life -= dt;
    if (s.target && !s.target.dead) {
      const dx = s.target.x - s.x, dy = s.target.y - s.y;
      const dl = Math.hypot(dx, dy) || 1;
      s.vx = dx / dl * s.speed;
      s.vy = dy / dl * s.speed;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    let hitE = null;
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - s.x, e.y - s.y) < e.r + 4) { hitE = e; break; }
    }
    if (hitE) {
      if (s.slow) hitE.slowT = CFG.SLOW_DUR;
      damage(hitE, s.dmg);
      sfx.hit();
      s.dead = true;
    } else if (s.life <= 0) {
      s.dead = true;
    }
  }
  G.shots = G.shots.filter(s => !s.dead);
}

function updateShells(dt) {
  for (const s of G.shells) {
    s.t += dt;
    if (s.t >= s.dur) {
      s.dead = true;
      sfx.boom();
      G.shake = Math.max(G.shake, 3);
      burst(s.x1, s.y1, "#ff7a3d", 22, 200);
      burst(s.x1, s.y1, "#ffd23d", 10, 120);
      for (const e of G.enemies) {
        if (e.dead) continue;
        const dist = Math.hypot(e.x - s.x1, e.y - s.y1);
        if (dist <= s.splash + e.r) {
          damage(e, dist < s.splash * 0.5 ? s.dmg : s.dmg * 0.7);
        }
      }
    }
  }
  G.shells = G.shells.filter(s => !s.dead);
}

/* ================================================================ enemies */
function spawnEnemy(type, atD) {
  const d = ENEMIES[type];
  const scale = 1 + 0.12 * G.wave;
  const e = {
    type,
    d: atD == null ? 0 : atD,
    hp: d.hp * scale, maxhp: d.hp * scale,
    shield: (d.shield || 0) * scale, maxshield: (d.shield || 0) * scale,
    x: WPTS[0].x, y: WPTS[0].y, ang: 0,
    r: d.r,
    slowT: 0, hitT: 0, dead: false,
    sum1: false, sum2: false,
  };
  const p = pointAt(e.d);
  e.x = p.x; e.y = p.y; e.ang = p.ang;
  G.enemies.push(e);
}

function summonMites(boss, n) {
  for (let i = 0; i < n; i++) {
    spawnEnemy("mite", Math.max(0, boss.d - 30 - i * 26));
  }
  spawnText(boss.x, boss.y - 30, "REPLICATING", "#b06be8", 13);
  sfx.zap();
}

function damage(e, amt) {
  if (e.dead) return;
  if (e.maxshield > 0 && e.shield > 0) {
    e.shield -= amt;
    if (e.shield < 0) {
      e.hp += e.shield;
      e.shield = 0;
      sfx.shieldBreak();
      burst(e.x, e.y, "#b06be8", 10, 130);
    }
  } else {
    e.hp -= amt;
  }
  e.hitT = 0.08;

  // The Overseer replicates on the way down.
  if (e.type === "overseer") {
    if (!e.sum1 && e.hp < e.maxhp * 0.66) { e.sum1 = true; summonMites(e, 4); }
    else if (!e.sum2 && e.hp < e.maxhp * 0.33) { e.sum2 = true; summonMites(e, 4); }
  }

  if (e.hp <= 0) kill(e);
}

function kill(e) {
  if (e.dead) return;
  e.dead = true;
  const d = ENEMIES[e.type];
  const mult = 1 + 0.1 * G.wave;
  G.score += Math.round(d.pts * mult);
  G.gold += d.gold;
  if (d.boss) {
    sfx.bigkill();
    G.shake = 12;
    spawnText(e.x, e.y - 24, d.name + " DOWN", "#ff8ba0", 18);
  } else {
    sfx.kill(300 - e.r * 7);
  }
  spawnText(e.x, e.y - 8, "+" + d.gold + " \u25C8", "#ffd23d", 12);
  burst(e.x, e.y, d.color, d.boss ? 60 : 12, d.boss ? 280 : 140);
  updateHud();
}

function coreHit(e) {
  if (G.state !== "playing") return;
  const d = ENEMIES[e.type];
  G.core = Math.max(0, G.core - d.core);
  G.shake = 9;
  sfx.coreHit();
  const c = corePos();
  burst(c.x, c.y, "#ff4d6d", 24, 220);
  spawnText(c.x, c.y - 44, "-" + d.core, "#ff4d6d", 18);
  updateHud();
  if (G.core <= 0) gameOver();
}

function updateEnemies(dt) {
  for (const e of G.enemies) {
    if (e.slowT > 0) e.slowT -= dt;
    if (e.hitT > 0) e.hitT -= dt;
    const d = ENEMIES[e.type];
    const sp = d.speed * (e.slowT > 0 ? CFG.SLOW_FACTOR : 1);
    e.d += sp * dt;
    if (e.d >= pathLen) {
      e.dead = true;
      coreHit(e);
      continue;
    }
    const p = pointAt(e.d);
    e.x = p.x; e.y = p.y; e.ang = p.ang;
  }
  G.enemies = G.enemies.filter(e => !e.dead);
}

/* =================================================================== waves */
function startWave() {
  if (G.state !== "playing" || G.phase !== "intermission") return;
  const w = G.wave;
  const q = [];
  for (const g of WAVES[w]) {
    for (let i = 0; i < g.n; i++) q.push({ t: g.t, at: g.delay + i * g.gap });
  }
  q.sort((a, b) => a.at - b.at);
  G.spawnQueue = q;
  G.waveT = 0;
  G.phase = "wave";
  sfx.waveStart();
  setBanner(
    "WAVE " + (w + 1),
    w + 1 === CFG.MAX_WAVE ? "THE OVERSEER APPROACHES" : null,
    1.8);
  Music.play(BOSS_WAVES[w] ? "boss" : "battle");
  if (BOSS_WAVES[w]) sfx.bossIntro();
  updateHud();
}

function waveUpdate(dt) {
  G.waveT += dt;
  while (G.spawnQueue.length && G.spawnQueue[0].at <= G.waveT) {
    const ev = G.spawnQueue.shift();
    spawnEnemy(ev.t);
  }
  if (!G.spawnQueue.length && !G.enemies.length) waveCleared();
}

function waveCleared() {
  if (G.state !== "playing") return;
  const w = G.wave;
  const bonus = CFG.WAVE_GOLD_BASE + CFG.WAVE_GOLD_PER * (w + 1);
  G.gold += bonus;
  G.score += CFG.WAVE_SCORE_BASE * (w + 1);
  if (w + 1 >= CFG.MAX_WAVE) { winGame(); return; }
  G.wave++;
  G.phase = "intermission";
  sfx.waveClear();
  setBanner("WAVE CLEARED", "+" + bonus + " \u25C8 \u00B7 build, then call wave " + (G.wave + 1), 2.2);
  Music.play("battle");
  updateHud();
}

/* ====================================================== game over / win === */
function finishRun(kind) {
  const qualifies = HighScores.qualifies(G.score);
  const prevBest = G.best;
  G.best = Math.max(prevBest, G.score);
  G.state = kind;
  G.build = null; G.sel = null; G.ghost = null;
  Music.stop();
  if (kind === "win") sfx.win(); else sfx.over();

  const scoreEl = $(kind === "win" ? "win-score" : "over-score");
  const newEl = $(kind === "win" ? "win-new" : "over-new");
  const entryEl = $(kind === "win" ? "win-entry" : "over-entry");
  scoreEl.textContent = G.score;
  newEl.classList.toggle("hidden", !qualifies);
  entryEl.classList.toggle("hidden", !qualifies);
  $(kind === "win" ? "win-form" : "hs-form").reset();

  $("hud").classList.add("hidden");
  $("buildbar").classList.add("hidden");
  showScreen(kind === "win" ? "screen-win" : "screen-over");
  updateHud();
}

function gameOver() { finishRun("over"); }
function winGame() {
  G.score += G.core * 100; // integrity bonus
  $("win-bonus").textContent = "+" + G.core * 100;
  finishRun("win");
}

/* ============================================================== game flow */
function resetGame() {
  G.phase = "intermission";
  G.wave = 0;
  G.score = 0;
  G.gold = CFG.START_GOLD;
  G.core = CFG.CORE_MAX;
  G.towers = []; G.occ = new Map();
  G.enemies = []; G.shots = []; G.shells = []; G.arcs = [];
  G.particles = [];
  G.spawnQueue = []; G.waveT = 0;
  G.shake = 0;
  G.build = null; G.sel = null; G.ghost = null; G.banner = null;
  G.bgDirty = true;
  buildBg();
}

function startGame() {
  Audio.init();
  resetGame();
  G.state = "playing";
  $("hud").classList.remove("hidden");
  $("buildbar").classList.remove("hidden");
  showScreen(null);
  Music.play("battle");
  setBanner("HOLD THE LINE", "build towers, then call wave 1", 2.4);
  updateHud();
}

function showMenu() {
  G.state = "menu";
  G.build = null; G.sel = null; G.ghost = null; G.banner = null;
  resetGame();
  G.best = topScore();
  $("hud").classList.add("hidden");
  $("buildbar").classList.add("hidden");
  showScreen("screen-menu");
  Music.play("menu");
  renderHSList(HighScores.load());
  updateHud();
}

function togglePause() {
  if (G.state === "playing") {
    G.state = "paused";
    Music.pause();
    Audio.suspend();
    showScreen("screen-pause");
  } else if (G.state === "paused") {
    G.state = "playing";
    Music.resume();
    Audio.resume();
    showScreen(null);
  }
  updateHud();
}

function toggleMute() {
  muted = !muted;
  setAllMuted(muted);
  $("btn-mute").innerHTML = muted ? "&#128263;" : "&#128266;";
}

function topScore() {
  const list = HighScores.load();
  return list.length ? list[0].score : 0;
}

/* ======================================================================= UI */
function showScreen(id) {
  const overlay = $("overlay");
  overlay.classList.toggle("hidden", !id);
  document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));
  if (id) $(id).classList.remove("hidden");
}

function renderHSList(list) {
  const el = $("hs-list");
  el.innerHTML = "";
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "hs-empty";
    li.textContent = "no records yet";
    el.appendChild(li);
    return;
  }
  list.forEach((h, i) => {
    const li = document.createElement("li");
    const rank = document.createElement("span");
    rank.className = "hs-rank";
    rank.textContent = i + 1;
    const name = document.createElement("span");
    name.className = "hs-name";
    name.textContent = h.name;
    const score = document.createElement("span");
    score.className = "hs-score";
    score.textContent = h.score.toLocaleString();
    li.append(rank, name, score);
    el.appendChild(li);
  });
}

function wireHSForm(formId, inputId, wrapId) {
  $(formId).addEventListener("submit", (ev) => {
    ev.preventDefault();
    let name = ($(inputId).value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);
    if (!name) name = "???";
    const list = HighScores.add(name, G.score);
    G.best = Math.max(G.best, list[0].score);
    renderHSList(list);
    $(wrapId).classList.add("hidden");
    sfx.click();
  });
}

function updateHud() {
  setText("hud-score", Math.round(G.score).toLocaleString());
  setText("hud-best", Math.round(G.best).toLocaleString());
  setText("hud-wave", Math.min(G.wave + 1, CFG.MAX_WAVE) + "/" + CFG.MAX_WAVE);
  setText("hud-phase", G.phase === "wave" ? "DEFEND" : "STANDBY");
  setText("hud-gold", "\u25C8 " + G.gold);

  const corePct = Math.max(0, G.core / CFG.CORE_MAX) * 100;
  const fill = $("core-fill");
  if (fill._last !== corePct) {
    fill._last = corePct;
    fill.style.width = corePct + "%";
    fill.className = "core-fill" + (corePct > 50 ? " ok" : corePct > 25 ? " warn" : " bad");
  }

  const waveBtn = $("btn-wave");
  const canCall = G.state === "playing" && G.phase === "intermission";
  waveBtn.classList.toggle("hidden", !canCall);
  setText("btn-wave-label", "CALL WAVE " + Math.min(G.wave + 1, CFG.MAX_WAVE));

  for (const id of TOWER_ORDER) {
    const btn = $("tb-" + id);
    btn.classList.toggle("off", G.gold < TOWERS[id].cost);
    btn.classList.toggle("active", G.build === id);
  }
  updatePanel();
}

function updatePanel() {
  const panel = $("tower-panel");
  if (!G.sel) { panel.classList.add("hidden"); return; }
  const tw = G.sel;
  const def = TOWERS[tw.type];
  const st = towerStats(tw);
  panel.classList.remove("hidden");
  panel.style.borderColor = def.color;
  setText("panel-name", def.name);
  setText("panel-lvl", "LV " + tw.lvl + (tw.lvl === CFG.MAX_LEVEL ? " \u2605" : ""));
  setText("panel-stats",
    "DMG " + Math.round(st.dmg) +
    " \u00B7 RNG " + Math.round(st.range) +
    " \u00B7 " + (1 / st.rate).toFixed(1) + "/s");
  const upBtn = $("btn-upgrade");
  const cost = upgradeCost(tw);
  if (cost == null) {
    upBtn.textContent = "MAX LEVEL";
    upBtn._last = "MAX LEVEL"; // keep the setText cache honest
    upBtn.disabled = true;
  } else {
    setText("btn-upgrade", "UPGRADE \u25C8" + cost);
    upBtn.disabled = G.gold < cost;
  }
  setText("btn-sell", "SELL \u25C8" + sellValue(tw));
}

function setBuild(type) {
  if (G.state !== "playing") return;
  G.build = G.build === type ? null : type;
  G.sel = null;
  sfx.click();
  updateGhost();
  updateHud();
}

function doUpgrade() {
  const tw = G.sel;
  if (!tw) return;
  const cost = upgradeCost(tw);
  if (cost == null || G.gold < cost) { sfx.deny(); return; }
  G.gold -= cost;
  tw.spent += cost;
  tw.lvl++;
  sfx.upgrade();
  burst(tw.x, tw.y, TOWERS[tw.type].color, 18, 150);
  updateHud();
}

function doSell() {
  const tw = G.sel;
  if (!tw) return;
  G.gold += sellValue(tw);
  G.occ.delete(tw.c + "," + tw.r);
  G.towers.splice(G.towers.indexOf(tw), 1);
  G.sel = null;
  sfx.sell();
  burst(tw.x, tw.y, "#9fe8bd", 12, 110);
  updateHud();
}

/* ================================================================== input */
let SFX = null;
Object.defineProperty(window, "sfx", {
  get() {
    if (!SFX) SFX = Audio.sfx();
    return SFX;
  },
});

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * CFG.W / rect.width,
    y: (ev.clientY - rect.top) * CFG.H / rect.height,
  };
}

function updateGhost() {
  G.ghost = null;
  if (G.state !== "playing" || !G.build || !G.mouse.in) return;
  const c = Math.floor(G.mouse.x / CFG.CELL);
  const r = Math.floor(G.mouse.y / CFG.CELL);
  if (c < 0 || c >= CFG.COLS || r < 0 || r >= CFG.ROWS) return;
  G.ghost = { c, r, ok: canBuild(c, r) && G.gold >= TOWERS[G.build].cost };
}

function wireInput() {
  canvas.addEventListener("mousemove", (ev) => {
    const p = canvasPos(ev);
    G.mouse.x = p.x; G.mouse.y = p.y; G.mouse.in = true;
    updateGhost();
  });
  canvas.addEventListener("mouseleave", () => {
    G.mouse.in = false;
    G.ghost = null;
  });
  canvas.addEventListener("click", (ev) => {
    Audio.init();
    if (G.state !== "playing") return;
    const p = canvasPos(ev);
    const c = Math.floor(p.x / CFG.CELL);
    const r = Math.floor(p.y / CFG.CELL);
    const tw = G.occ.get(c + "," + r);

    if (G.build) {
      if (tw) {
        G.sel = tw; G.build = null;
        sfx.click();
      } else if (canBuild(c, r) && G.gold >= TOWERS[G.build].cost) {
        placeTower(G.build, c, r);
      } else {
        sfx.deny();
      }
    } else if (tw) {
      G.sel = tw;
      sfx.click();
    } else {
      G.sel = null;
    }
    updateHud();
  });
  canvas.addEventListener("contextmenu", (ev) => {
    ev.preventDefault();
    G.build = null; G.sel = null;
    updateHud();
  });

  // First gesture: unlock Web Audio and retry blocked autoplay.
  window.addEventListener("pointerdown", () => {
    Audio.init();
    if (G.state === "menu") Music.play("menu");
    else if (G.state === "playing") Music.resume();
  });

  window.addEventListener("keydown", (ev) => {
    if (ev.target && ev.target.tagName === "INPUT") return;
    const k = ev.key;
    if (k === "m" || k === "M") { toggleMute(); return; }
    if (k === "p" || k === "P") {
      if (G.state === "playing" || G.state === "paused") togglePause();
      return;
    }
    if (k === "Escape") {
      if (G.state === "playing") { G.build = null; G.sel = null; updateHud(); }
      return;
    }
    if (k === " ") {
      ev.preventDefault();
      Audio.init();
      if (G.state === "playing") startWave();
      else if (G.state === "menu") startGame();
      return;
    }
    if (k >= "1" && k <= "4") {
      Audio.init();
      setBuild(TOWER_ORDER[+k - 1]);
    }
  });

  $("btn-play").addEventListener("click", () => startGame());
  $("btn-retry").addEventListener("click", () => startGame());
  $("btn-win-retry").addEventListener("click", () => startGame());
  $("btn-menu").addEventListener("click", () => showMenu());
  $("btn-win-menu").addEventListener("click", () => showMenu());
  $("btn-resume").addEventListener("click", () => togglePause());
  $("btn-quit").addEventListener("click", () => showMenu());
  $("btn-pause").addEventListener("click", () => {
    if (G.state === "playing" || G.state === "paused") togglePause();
  });
  $("btn-mute").addEventListener("click", () => toggleMute());
  $("btn-wave").addEventListener("click", () => { Audio.init(); startWave(); });
  $("btn-upgrade").addEventListener("click", () => doUpgrade());
  $("btn-sell").addEventListener("click", () => doSell());

  for (const id of TOWER_ORDER) {
    $("tb-" + id).addEventListener("click", () => {
      Audio.init();
      setBuild(id);
    });
  }

  wireHSForm("hs-form", "hs-input", "over-entry");
  wireHSForm("win-form", "win-input", "win-entry");
}

/* ================================================================ main loop */
function update(dt) {
  if (G.phase === "wave") waveUpdate(dt);
  if (G.state !== "playing") return;
  updateEnemies(dt);
  if (G.state !== "playing") return;
  updateTowers(dt);
  updateShots(dt);
  updateShells(dt);
  for (const a of G.arcs) a.t -= dt;
  G.arcs = G.arcs.filter(a => a.t > 0);
  G.shake = Math.max(0, G.shake - 26 * dt);
  updateGhost();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  if (G.state === "playing") update(dt);
  updateParticles(dt);
  if (G.banner) {
    G.banner.t -= dt;
    if (G.banner.t <= 0) G.banner = null;
  }
  draw();
  requestAnimationFrame(frame);
}

/* ===================================================================== boot */
(function boot() {
  resizeCanvas();
  buildVignette();
  resetGame();
  wireInput();
  G.best = topScore();
  showMenu();
  updateHud();
  requestAnimationFrame(frame);
})();
