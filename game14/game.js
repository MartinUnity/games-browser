const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);

const hudCache = { score: -1, level: "", gems: -1 };

function updateHUD() {
  if (hudCache.score !== G.score) {
    hudCache.score = G.score;
    $("hud-score").textContent = G.score;
  }
  if (hudCache.level !== G.levelName) {
    hudCache.level = G.levelName;
    $("hud-level").textContent = G.levelName;
  }
  if (hudCache.gems !== G.orbsCollected) {
    hudCache.gems = G.orbsCollected;
    $("hud-gems").textContent = "ORBS " + G.orbsCollected + "/" + G.totalOrbs;
  }
}

function showScreen(name) {
  const screens = ["menu", "intro-overlay", "pause-overlay", "over", "win"];
  for (const s of screens) {
    $(s).style.display = s === name ? "flex" : "none";
  }
}

function bind(id, fn) { $(id).addEventListener("click", fn); }

function submitScore() {
  const form = $("form-score") || $("form-win");
  if (!form) return;
  const input = form.querySelector("input");
  const name = (input?.value || "XXX").toUpperCase().slice(0, 3).replace(/[^A-Z]/g, "X") || "XXX";
  const list = HighScores.add(name, G.score);
  renderScoreList($("menu-highscores"));
  renderScoreList($("over-highscores"));
  renderScoreList($("win-highscores"));
  form.querySelector(".score-entry")?.classList.remove("show");
}

function renderScoreList(el) {
  if (!el) return;
  const list = HighScores.load();
  el.innerHTML = list.map((s, i) =>
    `<li><span class="rank">${i + 1}.</span><span class="name">${s.name}</span><span class="score">${s.score}</span></li>`
  ).join("");
}

function spawnParts(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = Math.random() * speed + speed * 0.3;
    G.parts.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      r: Math.random() * 3 + 1,
      color,
      life: 1,
      maxLife: 1,
      decay: 0.015 + Math.random() * 0.02,
    });
  }
}

function rectCollide(ax, ay, aw, ah, bx, by, br) {
  return ax < bx + br && ax + aw > bx - br && ay < by + br && ay + ah > by - br;
}

function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return (dx * dx + dy * dy) < (cr * cr);
}

function circleCircleCollide(x1, y1, r1, x2, y2, r2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return (dx * dx + dy * dy) < ((r1 + r2) * (r1 + r2));
}

const G = {
  state: "menu",
  levelIdx: 0,
  score: 0,
  best: 0,
  orbsCollected: 0,
  totalOrbs: 0,
  t: 0,
  player: null,
  parts: [],
  keys: {},
  muted: false,
  flash: 0,
  shake: 0,
  introT: 0,
  levelName: "",
  hudCache: { score: -1, level: "", gems: -1 },
};

function resetPlayer(x, y) {
  return {
    x: x || 80,
    y: y || CFG.gravityY,
    vy: 0,
    gravity: 1,
    alive: true,
    flipCooldown: 0,
    trail: [],
  };
}

function startLevel(idx) {
  if (idx >= LEVELS.length) {
    G.state = "win";
    if (G.score > G.best) G.best = G.score;
    HighScores.add("???", G.best);
    renderScoreList($("win-highscores"));
    showScreen("win");
    Music.stop();
    Music.play("menu");
    SFX.win();
    return;
  }

  G.levelIdx = idx;
  const level = LEVELS[idx];
  G.levelName = level.name;
  G.orbsCollected = 0;
  G.totalOrbs = level.orbs.length;
  G.player = resetPlayer(level.start?.x || 80, level.start?.y || CFG.gravityY);
  G.parts = [];
  G.flash = 0;
  G.shake = 0;
  G.state = "intro";
  G.introT = 1.4;

  // Reset orb collection state
  for (const orb of level.orbs) {
    orb.collected = false;
  }

  showScreen("intro-overlay");
  $("intro-level").textContent = "LEVEL " + (idx + 1);
  $("intro-name").textContent = level.name;
  Music.play("gameplay");

  // Use timeout to ensure intro screen is always visible for the full duration
  if (G._introTimeout) clearTimeout(G._introTimeout);
  G._introTimeout = setTimeout(() => {
    if (G.state === "intro") {
      G.state = "play";
      $("hud").classList.remove("hidden");
      $("hud").classList.add("visible");
      $("intro-overlay").style.display = "none";
      $("pause-overlay").style.display = "none";
    }
  }, 1400);
}

function die() {
  const p = G.player;
  if (!p || !p.alive) return;
  p.alive = false;
  G.state = "over";
  SFX.die();
  G.shake = 15;
  G.flash = 0.6;

  const px = p.x - G.camera.x;
  spawnParts(p.x, p.y, "var(--cyan)", 30, 200);
  spawnParts(p.x, p.y, "var(--magenta)", 20, 150);

  setTimeout(() => {
    showScreen("over");
    Music.stop();
    Music.play("menu");
    SFX.over();
    $("hud").classList.add("hidden");

    if (G.score > G.best) G.best = G.score;
    if (HighScores.qualifies(G.score)) {
      $("form-score").classList.add("show");
    }
    renderScoreList($("over-highscores"));
  }, 800);
}

function collectOrb(orb) {
  orb.collected = true;
  G.score += CFG.orbPts;
  G.orbsCollected++;
  SFX.grab();
  spawnParts(orb.x, orb.y, "var(--gold)", 10, 100);
}

function checkCollisions() {
  const p = G.player;
  if (!p || !p.alive) return;
  const level = LEVELS[G.levelIdx];
  const camX = G.camera.x;
  const pr = CFG.playerR;

  // Check orbs
  for (const orb of level.orbs) {
    if (orb.collected) continue;
    if (circleCircleCollide(p.x, p.y, pr, orb.x, orb.y, 6)) {
      collectOrb(orb);
    }
  }

  // Check obstacles
  for (const obs of level.obstacles) {
    if (obs.type === "platform") {
      const ox = obs.x - camX;
      if (circleRectCollide(p.x, p.y, pr, obs.x, obs.y, obs.w, obs.h)) {
        // Push player out
        const cx = obs.x + obs.w / 2;
        const cy = obs.y + obs.h / 2;
        const dx = p.x - cx;
        const dy = p.y - cy;
        if (Math.abs(dy / (obs.h / 2)) > Math.abs(dx / (obs.w / 2))) {
          // Vertical collision
          p.y = dy > 0 ? obs.y + obs.h + pr : obs.y - pr;
          p.vy = dy > 0 ? 0 : -Math.abs(p.vy) * 0.3;
        } else {
          p.x = dx > 0 ? obs.x + obs.w + pr : obs.x - pr;
        }
      }
    } else if (obs.type === "spinner") {
      const angle = G.t * 0.002 + obs.x;
      for (let i = 0; i < 2; i++) {
        const a = angle + i * Math.PI;
        const armStartX = obs.x - Math.cos(a) * obs.armLen;
        const armStartY = obs.y - Math.sin(a) * obs.armLen;
        const armEndX = obs.x + Math.cos(a) * obs.armLen;
        const armEndY = obs.y + Math.sin(a) * obs.armLen;
        // Simple distance check to spinner center
        if (circleCircleCollide(p.x, p.y, pr, obs.x, obs.y, obs.r * 0.3 + 5)) {
          die();
          return;
        }
        // Check distance to arm line segments
        const distToLine = pointToSegmentDist(p.x, p.y, armStartX, armStartY, armEndX, armEndY);
        if (distToLine < pr + 4) {
          die();
          return;
        }
      }
    } else if (obs.type === "falling") {
      const phase = (G.t * 0.001 * obs.speed * 0.01) % 1;
      const fy = obs.y + phase * (CFG.H - obs.y - obs.h) * 0.6;
      if (circleRectCollide(p.x, p.y, pr, obs.x, fy, obs.w, obs.h)) {
        die();
        return;
      }
    } else if (obs.type === "corridor") {
      if (p.x > obs.x && p.x < obs.x + obs.w) {
        if (p.y - pr < obs.topH) {
          p.y = obs.topH + pr;
          p.vy = Math.abs(p.vy) * 0.3;
        }
        if (p.y + pr > CFG.H - obs.botH) {
          p.y = CFG.H - obs.botH - pr;
          p.vy = -Math.abs(p.vy) * 0.3;
        }
      }
    }
  }

  // Floor and ceiling
  if (p.y + pr > CFG.H) {
    die();
    return;
  }
  if (p.y - pr < 0) {
    die();
    return;
  }

  // Goal check
  if (p.x >= level.worldW - 100) {
    G.state = "intro";
    G.score += CFG.clearBonus;
    SFX.reach();
    G.flash = 0.5;
    spawnParts(level.worldW, CFG.H / 2, "#3dff8f", 40, 250);
    setTimeout(() => startLevel(G.levelIdx + 1), 1000);
  }
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function flipGravity() {
  const p = G.player;
  if (!p || !p.alive) return;
  if (p.flipCooldown > 0) return;
  p.gravity *= -1;
  p.flipCooldown = CFG.flipCooldown;
  SFX.flip();

  // Spawn flip particles
  const dir = p.gravity > 0 ? 1 : -1;
  for (let i = 0; i < 8; i++) {
    G.parts.push({
      x: p.x + (Math.random() - 0.5) * 10,
      y: p.y + dir * CFG.playerR,
      vx: (Math.random() - 0.5) * 40,
      vy: dir * (Math.random() * 60 + 20),
      r: Math.random() * 2 + 1,
      color: p.gravity > 0 ? "rgba(77, 224, 255, 0.7)" : "rgba(255, 93, 154, 0.7)",
      life: 1,
      maxLife: 1,
      decay: 0.04,
    });
  }
}

function update(dt) {
  // Update particles
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= p.decay;
    if (p.life <= 0) G.parts.splice(i, 1);
  }

  if (G.state === "intro") {
    // Intro screen is handled by timeout in startLevel()
    // Just keep showing the intro overlay until timeout fires
    return;
  }

  if (G.state !== "play") return;

  const p = G.player;
  if (!p || !p.alive) return;

  G.t += dt * 1000;

  // Flip cooldown
  if (p.flipCooldown > 0) p.flipCooldown -= dt;

  // Gravity physics
  p.vy += CFG.gravity * p.gravity * dt;
  p.y += p.vy * dt;

  // Auto-scroll
  p.x += CFG.scrollSpeed * dt;

  // Trail
  p.trail.unshift({ x: p.x, y: p.y });
  if (p.trail.length > CFG.trailLen) p.trail.pop();

  // Camera follows player
  G.camera.x = p.x - 200;
  if (G.camera.x < 0) G.camera.x = 0;

  checkCollisions();
  updateHUD();
}

function initCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CFG.W * dpr;
  canvas.height = CFG.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  stars = [];
  for (let i = 0; i < CFG.bgStars; i++) {
    stars.push({
      x: Math.random() * CFG.W,
      y: Math.random() * CFG.H,
      r: Math.random() * 1.2 + 0.3,
      a: Math.random() * 0.5 + 0.2,
      speed: Math.random() * 0.3 + 0.1,
    });
  }
  G.camera = { x: 0, y: 0 };
}

G.camera = { x: 0, y: 0 };

function bindEvents() {
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      if (G.state === "play") flipGravity();
    }
    if (e.code === "Escape") {
      if (G.state === "play") {
        G.state = "pause";
        Music.pause();
        showScreen("pause-overlay");
        SFX.click();
      } else if (G.state === "pause") {
        G.state = "play";
        Music.play("gameplay");
        showScreen(null);
        SFX.click();
      }
    }
  });

  document.addEventListener("keyup", (e) => {
    G.keys[e.code] = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (G.state === "play") flipGravity();
  });

  bind("btn-start", () => {
    G.score = 0;
    startLevel(0);
    SFX.click();
  });

  bind("btn-next", () => {
    startLevel(G.levelIdx + 1);
    SFX.click();
  });

  bind("btn-retry", () => {
    G.score = Math.max(0, G.score - CFG.clearBonus);
    startLevel(G.levelIdx);
    SFX.click();
  });

  bind("btn-menu", () => {
    toMenu();
    SFX.click();
  });

  bind("btn-resume", () => {
    G.state = "play";
    Music.play("gameplay");
    showScreen(null);
    SFX.click();
  });

  bind("mute-btn", () => {
    G.muted = !G.muted;
    setAllMuted(G.muted);
    $("mute-btn").classList.toggle("muted", G.muted);
    $("mute-btn").textContent = G.muted ? "M" : "♪";
    SFX.click();
  });

  $("form-score")?.addEventListener("submit", (e) => {
    e.preventDefault();
    submitScore();
  });

  $("form-win")?.addEventListener("submit", (e) => {
    e.preventDefault();
    submitScore();
  });
}

function toMenu() {
  G.state = "menu";
  G.score = 0;
  G.levelIdx = 0;
  showScreen("menu");
  $("hud").classList.remove("visible");
  Music.stop();
  Music.play("menu");
  renderScoreList($("menu-highscores"));
}

// Boot
initCanvas();
window.addEventListener("resize", initCanvas);
showScreen("menu");
renderScoreList($("menu-highscores"));
Music.play("menu");
bindEvents();

let lastT = 0;
function frame(t) {
  const dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016);
  lastT = t;
  update(dt);
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
