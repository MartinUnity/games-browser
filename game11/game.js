// Hollow Pulse — game state, update loop, collisions, input, UI

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);
const D2R = Math.PI / 180;

const G = {
  state: "menu",
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  lives: CFG.player.lives,
  bombs: CFG.player.bombs,
  card: 0,
  cardT: 0,
  timer: 0,
  introT: 0,
  flash: 0,
  shake: 0,
  noMiss: true,
  noBomb: true,
  grazes: 0,
  grazeSnd: 0,
  player: { x: CFG.W / 2, y: CFG.H - 70, inv: 0 },
  boss: { x: 0, y: 0, ang: 0, t: 0, dir: 1 },
  bullets: [],
  parts: [],
  emit: [],
  keys: {},
  muted: false,
};

function rand(a, b) { return a + Math.random() * (b - a); }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

function burst(x, y, col, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 220;
    G.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, col, size: 1.5 + Math.random() * 3.5 });
  }
}

function updateParts(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
    if (p.life <= 0) G.parts.splice(i, 1);
  }
}

function spawnCard(i) {
  G.card = i;
  const S = SPELLS[i], P = S.path, b = G.boss;
  G.cardT = S.dur;
  G.timer = S.dur;
  G.bullets = [];
  G.emit = S.emitters.map((e) => {
    const r = Object.assign({}, e);
    r.t = e.t0 !== undefined ? e.t0 : e.every;
    r.ang = 0;
    return r;
  });
  b.t = 0; b.ang = 0; b.dir = 1;
  if (P.kind === "circle" || P.kind === "eight") { b.x = P.cx; b.y = P.cy; }
  else if (P.kind === "slideH") { b.x = P.x0; b.y = P.y; }
  else { b.x = P.x; b.y = P.y0; }
  G.state = "intro";
  G.introT = 2.5;
  showScreen("intro-overlay");
  $("intro-text").textContent =
    (G.lastBonus > 0 && G.card > 0 ? SPELLS[G.card - 1].name + " CAPTURED +" + G.lastBonus + "  \u00b7  " : "") + S.name;
  G.lastBonus = 0;
  SFX.warn();
  updateHUD();
}

function startGame() {
  G.score = 0;
  G.lives = CFG.player.lives;
  G.bombs = CFG.player.bombs;
  G.grazes = 0; G.grazeSnd = 0;
  G.lastBonus = 0;
  G.noMiss = true; G.noBomb = true;
  G.card = 0;
  G.bullets = []; G.parts = [];
  G.player = { x: CFG.W / 2, y: CFG.H - 70, inv: 1 };
  spawnCard(0);
}

// ---------- boss motion ----------

function updateBoss(dt) {
  const P = SPELLS[G.card].path, b = G.boss;
  if (P.kind === "circle") {
    b.t += P.spd * dt;
    b.x = P.cx + P.r * Math.cos(b.t);
    b.y = P.cy + P.r * Math.sin(b.t);
  } else if (P.kind === "eight") {
    b.t += P.spd * dt;
    b.x = P.cx + P.rx * Math.sin(b.t);
    b.y = P.cy + P.ry * Math.sin(b.t * 2);
  } else if (P.kind === "slideH") {
    const span = P.x1 - P.x0;
    b.t += P.spd * dt;
    const u = ((b.t % (span * 2)) + span * 2) % (span * 2);
    b.x = u <= span ? P.x0 + u : P.x1 - (u - span);
    b.y = P.y;
  } else {
    const span = P.y1 - P.y0;
    b.t += P.spd * dt;
    const u = ((b.t % (span * 2)) + span * 2) % (span * 2);
    b.y = u <= span ? P.y0 + u : P.y1 - (u - span);
    b.x = P.x;
  }
  b.ang += 1.4 * dt;
}

// ---------- emitters ----------

function pushBullet(x, y, vx, vy, e) {
  G.bullets.push({ x, y, vx, vy, r: e.size, color: e.col, grazed: false, kind: e.size >= 5 ? "big" : "dot" });
}

function fireEmitter(e) {
  const b = G.boss, p = G.player;
  const full = G.bullets.length >= CFG.bulletMax;
  if (e.kind === "spiral") {
    if (!full) for (let k = 0; k < e.a; k++) {
      const ang = e.ang + k * (Math.PI * 2 / e.a);
      pushBullet(b.x, b.y, Math.cos(ang) * e.spd, Math.sin(ang) * e.spd, e);
    }
    e.ang += e.d * D2R;
  } else if (e.kind === "ring") {
    if (!full) for (let k = 0; k < e.n; k++) {
      const ang = e.ang + k * (Math.PI * 2 / e.n);
      pushBullet(b.x, b.y, Math.cos(ang) * e.spd, Math.sin(ang) * e.spd, e);
    }
    e.ang += e.d * D2R;
  } else if (e.kind === "aim") {
    if (!full) {
      const base = Math.atan2(p.y - b.y, p.x - b.x);
      for (let k = 0; k < e.n; k++) {
        const off = e.n === 1 ? 0 : -e.spread / 2 + e.spread * k / (e.n - 1);
        const ang = base + off * D2R;
        pushBullet(b.x, b.y, Math.cos(ang) * e.spd, Math.sin(ang) * e.spd, e);
      }
    }
  } else if (e.kind === "wall") {
    if (!full) {
      const start = Math.floor(rand(0, e.n - e.gap + 1));
      for (let k = 0; k < e.n; k++) {
        if (k >= start && k < start + e.gap) continue;
        pushBullet((k + 0.5) * CFG.W / e.n, 4, 0, e.spd, e);
      }
    }
  } else if (e.kind === "orbit") {
    if (!full) for (let k = 0; k < e.n; k++) {
      const ang = e.ang + k * (Math.PI * 2 / e.n);
      pushBullet(b.x + e.rad * Math.cos(ang), b.y + e.rad * Math.sin(ang), Math.cos(ang) * e.spd, Math.sin(ang) * e.spd, e);
    }
  }
}

// ---------- per-play update ----------

function updatePlay(dt) {
  const p = G.player;
  p.inv = Math.max(0, p.inv - dt);

  let mx = 0, my = 0;
  if (G.keys.ArrowLeft || G.keys.KeyA) mx -= 1;
  if (G.keys.ArrowRight || G.keys.KeyD) mx += 1;
  if (G.keys.ArrowUp || G.keys.KeyW) my -= 1;
  if (G.keys.ArrowDown || G.keys.KeyS) my += 1;
  if (mx || my) {
    const m = Math.hypot(mx, my);
    p.x += mx / m * CFG.player.speed * dt;
    p.y += my / m * CFG.player.speed * dt;
  }
  const pad = CFG.player.r + 4;
  p.x = Math.min(CFG.W - pad, Math.max(pad, p.x));
  p.y = Math.min(CFG.H - pad, Math.max(pad, p.y));

  updateBoss(dt);

  for (const e of G.emit) {
    if (e.kind === "orbit") e.ang += e.spin * D2R * dt;
    e.t -= dt;
    if (e.t <= 0) { fireEmitter(e); e.t += e.every; if (e.t <= 0) e.t = e.every; }
  }

  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -40 || b.x > CFG.W + 40 || b.y < -40 || b.y > CFG.H + 40) { G.bullets.splice(i, 1); continue; }
    const d2 = dist2(p.x, p.y, b.x, b.y);
    if (d2 < (CFG.player.r + b.r) * (CFG.player.r + b.r)) {
      if (p.inv <= 0) { G.bullets.splice(i, 1); hitPlayer(); return; }
    } else if (!b.grazed && d2 < (CFG.player.grazeR + b.r) * (CFG.player.grazeR + b.r)) {
      b.grazed = true;
      G.grazes++;
      G.score += CFG.grazePts;
      G.grazeSnd++;
      if (G.grazeSnd % 4 === 0) SFX.graze();
    }
  }

  G.timer -= dt;
  if (G.timer <= 0) capture();
}

// ---------- damage ----------

function hitPlayer() {
  if (G.player.inv > 0) return;
  SFX.hurt();
  burst(G.player.x, G.player.y, "#4de0ff", 26);
  G.shake = Math.max(G.shake, 6);
  G.flash = Math.max(G.flash, 0.35);
  if (G.lives <= 1) { die(); return; }
  G.lives--;
  G.noMiss = false;
  G.player.inv = 1.5;
}

function die() {
  G.lives--;
  G.noMiss = false;
  SFX.die();
  if (G.lives <= 0) { gameOver(); return; }
  for (const b of G.bullets) burst(b.x, b.y, b.color, 2);
  G.bullets = [];
  G.player = { x: CFG.W / 2, y: CFG.H - 70, inv: 2.5 };
  updateHUD();
}

function useBomb() {
  if (G.state !== "play") return;
  if (G.bombs <= 0) { SFX.deny(); return; }
  G.bombs--;
  G.noBomb = false;
  G.flash = 0.7;
  G.shake = 8;
  G.player.inv = Math.max(G.player.inv, 1.2);
  for (const b of G.bullets) { G.score += CFG.bombPts; burst(b.x, b.y, b.color, 3); }
  G.bullets = [];
  SFX.bomb();
  updateHUD();
}

function capture() {
  const i = G.card;
  let pts = CFG.capBase * (i + 1);
  if (G.noMiss) pts += CFG.capNoMiss;
  if (G.noBomb) pts += CFG.capNoBomb;
  for (const b of G.bullets) { pts += CFG.bombPts; burst(b.x, b.y, b.color, 3); }
  G.bullets = [];
  G.score += pts;
  SFX.capture();
  G.flash = Math.max(G.flash, 0.5);
  G.lastBonus = pts;
  if (i + 1 < SPELLS.length) { spawnCard(i + 1); return; }
  $("win-final-score").textContent = String(G.score);
  G.state = "win";
  Music.stop();
  SFX.win();
  if (G.score > G.best) G.best = G.score;
  showScreen("win");
  $("win-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("win-score-list"));
  updateHUD();
}

function gameOver() {
  $("final-score").textContent = String(G.score);
  G.state = "over";
  Music.stop();
  SFX.over();
  if (G.score > G.best) G.best = G.score;
  showScreen("over");
  $("score-entry").style.display = HighScores.qualifies(G.score) ? "flex" : "none";
  renderScoreList($("score-list"));
  updateHUD();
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
  setTxt("grazes", "GRAZE " + G.grazes);
  setTxt("best", String(Math.max(G.best, G.score)));
  setTxt("lives", "\u2665".repeat(Math.max(0, G.lives)));
  setTxt("bombs", "\u{1F4A3}".repeat(Math.min(3, Math.max(0, G.bombs))));
  const S = SPELLS[G.card];
  setTxt("card-name", G.state === "menu" ? "" : (S ? S.name : ""));
  const tb = $("card-timer-bar");
  if (tb) {
    const pct = G.cardT > 0 ? 100 * Math.max(0, G.timer) / G.cardT : 0;
    tb.style.width = pct + "%";
  }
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
    if (G.state === "over" || G.state === "win") { SFX.click(); startGame(); return; }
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
  G.bullets = []; G.parts = []; G.emit = [];
  G.player = { x: CFG.W / 2, y: CFG.H - 70, inv: 0 };
  G.boss = { x: 0, y: 0, ang: 0, t: 0, dir: 1 };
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
    if (G.introT <= 0) { G.state = "play"; showScreen(null); Music.play("play"); }
  } else if (G.state === "play") {
    updatePlay(dt);
  }
  updateHUD();
}

requestAnimationFrame(frame);
