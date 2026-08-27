/* ============================================================================
 * BUBBLE CAVERNS — game state, update loop, AI, collisions, input, UI.
 * Boots the requestAnimationFrame loop on load.
 * ==========================================================================*/
"use strict";

const cvs = document.getElementById("game");
const g2d = cvs.getContext("2d");

/* ------------------------------------------------------------ constants -- */
const GRAV = 1300;
const JUMP_V = 520;
const WALK_SPEED = 150;
const SHOE_SPEED = 70;
const BUBBLE_SPEED = 380;
const FAST_BUBBLE_SPEED = 520;
const FIRE_CD = 0.35;
const FAST_FIRE_CD = 0.16;
const KISS_RANGE = 46;
const BUBBLE_RISE = 30;
const POP_VALS = [1000, 2000, 4000, 8000, 16000, 32000, 64000];
const FOOD_VALS = [100, 200, 300, 400, 500, 600, 700];
const EXTRA_LIFE_AT = [30000, 100000, 400000];
const ENEMY_SPEEDS = { walker: 55, roller: 45, drunk: 70, whale: 90, pulpul: 140 };

const ENEMY_RADII = { walker: 13, roller: 13, drunk: 13, whale: 14, pulpul: 13, balloon: 12, skel: 15 };

/* ------------------------------------------------------------- game state -- */
const G = {
  state: "menu",        // menu | play | pause | clear | over | win
  level: 0,
  score: 0,
  best: 0,
  lives: 3,
  clock: 0,             // global animation clock (always advances)
  timer: 240,           // level countdown
  intro: 0,             // seconds of "CAVE n" banner left
  clearT: 0,
  angry: false,
  hurryT: 0,
  front: [], back: [],  // parsed grids: front[r][c] = 1|0, back[r][c] = 2|0
  player: null,
  bubbles: [], enemies: [], spawnQueue: [], spawnT: 0,
  rocks: [], bottles: [], foods: [], powers: [],
  waters: [], lightning: [],
  particles: [], popups: [],
  fastBubbles: false, shoeT: 0, freezeT: 0,
  powerT: 12, bonusT: 0,
  extraLifeIdx: 0,
  spawnX: 64,
  sfx: null,
};

/* ----------------------------------------------------------- level load -- */
function loadLevel(i) {
  const lv = LEVELS[i];
  G.level = i;
  G.front = []; G.back = [];
  for (let r = 0; r < ROWS; r++) {
    const fr = [], bk = [];
    for (let c = 0; c < COLS; c++) {
      const ch = lv.grid[r][c];
      fr.push(ch === "#" ? 1 : 0);
      bk.push(ch === "-" ? 2 : 0);
    }
    G.front.push(fr);
    G.back.push(bk);
  }
  G.timer = lv.time;
  G.intro = 2;
  G.angry = false;
  G.hurryT = 0;
  G.bubbles = []; G.enemies = []; G.rocks = []; G.bottles = [];
  G.foods = []; G.powers = []; G.waters = []; G.lightning = [];
  G.particles = []; G.popups = [];
  G.fastBubbles = false; G.shoeT = 0; G.freezeT = 0;
  G.powerT = 12;
  G.bonusT = lv.bonusItem || 0;
  G.spawnQueue = [];
  for (const [type, n] of lv.enemies) for (let k = 0; k < n; k++) G.spawnQueue.push(type);
  if (lv.balloons) for (let k = 0; k < lv.balloons; k++) G.spawnQueue.push("balloon");
  // Shuffle-ish: interleave so types are mixed.
  for (let i = G.spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [G.spawnQueue[i], G.spawnQueue[j]] = [G.spawnQueue[j], G.spawnQueue[i]];
  }
  G.spawnT = 1;
  G.spawnX = 64;
  scheduleLightning(); // cave 9: a lightning bubble drifts in
  // Spawn point: find a floor column near the left.
  for (let c = 1; c < 8; c++) {
    if (G.front[ROWS - 1][c] === 1) { G.spawnX = c * TILE + 16; break; }
  }
  respawnPlayer(true);
  hudLevel();
}

function respawnPlayer(hard) {
  G.player = {
    x: G.spawnX, y: TOP + (ROWS - 1) * TILE - 14,
    vx: 0, vy: 0, hw: 10, hh: 14,
    z: 0, facing: 1, grounded: false,
    dead: false, deadT: 0, invuln: hard ? 1 : 2,
    fireT: 0,
  };
}

/* -------------------------------------------------------------- solidity -- */
function solidTile(z, px, py) {
  if (px < 0 || px >= COLS * TILE) return true;
  const c = Math.floor(px / TILE);
  const r = Math.floor((py - TOP) / TILE);
  if (r < 0) return false;
  if (r >= ROWS) return py > 600 ? false : false;
  return z === 0 ? G.front[r][c] === 1 : G.back[r][c] === 2;
}
function solidAny(px, py) {
  const c = Math.floor(px / TILE);
  const r = Math.floor((py - TOP) / TILE);
  if (px < 0 || px >= COLS * TILE) return true;
  if (r < 0 || r >= ROWS) return false;
  return G.front[r][c] === 1 || G.back[r][c] === 2;
}
function rectSolid(z, x, y, hw, hh) {
  return solidTile(z, x - hw, y - hh + 2) || solidTile(z, x + hw, y - hh + 2) ||
         solidTile(z, x - hw, y) || solidTile(z, x + hw, y) ||
         solidTile(z, x - hw, y + hh - 2) || solidTile(z, x + hw, y + hh - 2) ||
         solidTile(z, x, y + hh - 2);
}

/* ------------------------------------------------------------ particles -- */
function burst(x, y, color, n, spd) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * (spd || 160);
    G.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.5 + Math.random() * 0.4, max: 0.9,
      size: 2 + Math.random() * 3, color: color,
    });
  }
}
function popup(x, y, text, color) {
  G.popups.push({ x: x, y: y, text: text, color: color || "#fff", life: 0.9, max: 0.9 });
}

/* --------------------------------------------------------------- scoring -- */
function addScore(n, x, y) {
  G.score += n;
  if (x != null) popup(x, y, String(n), "#ffd23d");
  while (G.extraLifeIdx < EXTRA_LIFE_AT.length && G.score >= EXTRA_LIFE_AT[G.extraLifeIdx]) {
    G.lives++;
    G.extraLifeIdx++;
    G.sfx.extraLife();
    popup(G.player ? G.player.x : 480, (G.player ? G.player.y : 300) - 40, "1UP!", "#6fe08a");
  }
  if (G.score > G.best) G.best = G.score;
}

/* -------------------------------------------------------------- input -- */
const keys = {};
let jumpPressed = false, bubblePressed = false;

window.addEventListener("keydown", (e) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
  const k = e.key.toLowerCase();
  if (!keys[k]) {
    if (k === " " || k === "arrowup" || k === "w") jumpPressed = true;
    if (k === "x" || k === "k" || k === "c") bubblePressed = true;
  }
  keys[k] = true;
  if (k === "p") togglePause();
  if (k === "m") toggleMute();
});
window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });

function inLeft() { return keys["arrowleft"] || keys["a"]; }
function inRight() { return keys["arrowright"] || keys["d"]; }

/* --------------------------------------------------------------- player -- */
function updatePlayer(dt) {
  const p = G.player;
  if (!p) return;

  if (p.dead) {
    p.deadT -= dt;
    if (p.deadT <= 0) {
      if (G.lives <= 0) { gameOver(); return; }
      respawnPlayer(false);
    }
    return;
  }
  p.invuln -= dt;
  p.fireT -= dt;

  const speed = WALK_SPEED + (G.shoeT > 0 ? SHOE_SPEED : 0);
  p.vx = 0;
  if (inLeft()) { p.vx = -speed; p.facing = -1; }
  if (inRight()) { p.vx = speed; p.facing = 1; }

  if (jumpPressed && p.grounded) {
    p.vy = -JUMP_V;
    p.grounded = false;
    G.sfx.jump();
  }
  if (bubblePressed) tryFireBubble();

  if (!p.grounded) p.vy = Math.min(900, p.vy + GRAV * dt);

  // --- horizontal
  const px = p.x;
  p.x += p.vx * dt;
  p.x = Math.max(10, Math.min(950, p.x));
  if (rectSolid(p.z, p.x, p.y, p.hw, p.hh)) {
    p.x = px;
    p.vx = 0;
  }

  // --- depth transitions
  if (p.z === 0 && p.vy < 0) {
    // Rising in front: stick to a back platform whose top is near the feet.
    const c = Math.floor(p.x / TILE);
    for (let dc = -1; dc <= 1; dc++) {
      const cc = c + dc;
      if (cc < 0 || cc >= COLS) continue;
      for (let r = 0; r < ROWS; r++) {
        if (G.back[r][cc] !== 2) continue;
        const topY = TOP + r * TILE;
        const foot = p.y + p.hh;
        if (foot > topY - 14 && foot < topY + 10) {
          p.z = 1;
          p.y = topY - p.hh;
          p.vy = 0;
          p.grounded = true;
          break;
        }
      }
      if (p.z === 1) break;
    }
  } else if (p.z === 1 && !p.grounded && p.vy > 0) {
    // Fell off the edge of a back platform: drop into the front layer.
    p.z = 0;
  }

  // --- vertical
  p.y += p.vy * dt;
  if (p.vy > 0) {
    if (rectSolid(p.z, p.x, p.y, p.hw, p.hh)) {
      // land on top of the tile the bottom probe entered
      const r = Math.floor((p.y + p.hh - 2 - TOP) / TILE);
      const topY = TOP + r * TILE;
      p.y = topY - p.hh;
      p.vy = 0;
      if (!p.grounded) G.sfx.land();
      p.grounded = true;
    } else {
      // grounded probe: feet within 3px of a surface
      p.grounded = rectSolid(p.z, p.x, p.y + 3, p.hw, p.hh);
    }
  } else if (p.vy < 0) {
    if (rectSolid(p.z, p.x, p.y, p.hw, p.hh)) {
      const r = Math.floor((p.y - p.hh + 2 - TOP) / TILE);
      p.y = TOP + (r + 1) * TILE + p.hh;
      p.vy = 0;
    }
    p.grounded = false;
  }

  // fell into the pit
  if (p.y - p.hh > 600) killPlayer();

  // power-up timers
  G.shoeT -= dt;
  G.freezeT -= dt;
}

function killPlayer() {
  const p = G.player;
  if (!p || p.dead || p.invuln > 0) return;
  p.dead = true;
  p.deadT = 1.4;
  G.lives--;
  G.sfx.death();
  burst(p.x, p.y, "#5ecb6a", 24, 220);
  // skel is dismissed by a freshly-dead player
  for (const e of G.enemies) if (e.type === "skel") e.dead = true;
}

/* -------------------------------------------------------------- bubbles -- */
function tryFireBubble() {
  const p = G.player;
  if (p.dead || p.fireT > 0) return;
  p.fireT = G.fastBubbles ? FAST_FIRE_CD : FIRE_CD;
  const speed = G.fastBubbles ? FAST_BUBBLE_SPEED : BUBBLE_SPEED;
  const b = {
    x: p.x + p.facing * 18, y: p.y - 6,
    vx: p.facing * speed, z: p.z,
    state: "fly", enemy: null, type: "normal",
    phase: Math.random() * Math.PI * 2,
  };
  G.bubbles.push(b);
  G.sfx.spit();

  // "Kiss": near-range shots capture and pop instantly.
  for (const e of G.enemies) {
    if (e.dead || e.type === "skel") continue;
    const dx = e.x - b.x, dy = e.y - b.y;
    if (dx * p.facing > -6 && Math.abs(dy) < 28 && Math.abs(dx) < KISS_RANGE) {
      b.state = "rise";
      b.enemy = e;
      e.dead = true;
      popBubble(b);
      return;
    }
  }
}

// A trapped mob re-enters play where it was caught, so it can't pop
// out mid-air (e.g. at the top of the cave) and wander as if the air
// were a platform.
function releaseTrapped(b) {
  const e = b.enemy;
  if (e) {
    e.dead = false;
    e.x = b.capX != null ? b.capX : b.x;
    e.y = b.capY != null ? b.capY : b.y;
    while (e.y > TOP + 16 && rectSolid(0, e.x, e.y, e.hw, e.hh)) e.y -= 8;
    e.vx = 0; e.vy = 0;
    e.grounded = false;
    e.facing = Math.random() < 0.5 ? -1 : 1;
    G.enemies.push(e);
    b.enemy = null;
    burst(e.x, e.y, "#ff5d75", 10, 140);
  }
  popBubble(b, 0);
}

function updateBubbles(dt) {
  const p = G.player;
  for (const b of G.bubbles) {
    if (b.dead) continue;
    if (b.type === "lightning") {
      // drifts down from the top until popped or landed
      b.y += 40 * dt;
      b.x += Math.sin(G.clock * 1.5 + b.phase) * 24 * dt;
      if (b.y > 560) { fireLightning(b); b.dead = true; }
      if (p && !p.dead && Math.abs(p.x - b.x) < 20 && Math.abs(p.y - b.y) < 22) fireLightning(b);
      continue;
    }
    if (b.state === "fly") {
      b.x += b.vx * dt;
      if (b.x < 8 || b.x > 952) { popBubble(b, 10); continue; }
      // wall
      if (solidTile(b.z, b.x + (b.vx > 0 ? BUBBLE_R : -BUBBLE_R), b.y)) {
        popBubble(b, 10);
        continue;
      }
      // capture an enemy
      let hit = null;
      for (const e of G.enemies) {
        if (e.dead || e.type === "skel") continue;
        const dx = e.x - b.x, dy = e.y - b.y;
        if (dx * dx + dy * dy < Math.pow(BUBBLE_R + ENEMY_RADII[e.type], 2)) { hit = e; break; }
      }
      if (hit) {
        b.state = "rise";
        b.enemy = hit;
        b.capX = hit.x; b.capY = hit.y; // where it was caught
        hit.dead = true;
        b.trapT = 8; // enemies escape if not popped in time
        continue;
      }
      // player pops it
      if (p && !p.dead && Math.abs(p.x - b.x) < BUBBLE_R + p.hw && Math.abs(p.y - 4 - b.y) < BUBBLE_R + p.hh) {
        popBubble(b, b.enemy ? 0 : 10);
        continue;
      }
    } else {
      // rise / stuck
      if (b.state === "rise") {
        b.y -= BUBBLE_RISE * dt;
        b.x += Math.sin(G.clock * 2 + b.phase) * 12 * dt;
        if (b.state === "rise" && solidTile(b.z, b.x, b.y - BUBBLE_R)) b.state = "stuck";
        if (b.y <= TOP + BUBBLE_R) {
          // Reached the top of the cave. The player can't reach up
          // there, so pop now and drop the mob back where it was caught
          // instead of hanging out of reach.
          b.y = TOP + BUBBLE_R;
          releaseTrapped(b);
          continue;
        }
      }
      // trapped enemies escape after a while (back where they were caught)
      if (b.enemy) {
        b.trapT -= dt;
        if (b.trapT <= 0) {
          releaseTrapped(b);
          continue;
        }
      }
      // player contact pops
      if (p && !p.dead && Math.abs(p.x - b.x) < BUBBLE_R + p.hw && Math.abs(p.y - 4 - b.y) < BUBBLE_R + p.hh) {
        popBubble(b, 0);
        continue;
      }
    }
  }
  G.bubbles = G.bubbles.filter((b) => !b.dead);
}

function popBubble(b, emptyPts) {
  if (b.dead) return;
  // chain: pull in neighboring non-flying bubbles in the same layer
  const chain = [b];
  for (const o of G.bubbles) {
    if (o === b || o.dead || o.state === "fly" || o.z !== b.z || o.type === "lightning") continue;
    const dx = o.x - b.x, dy = o.y - b.y;
    if (dx * dx + dy * dy < Math.pow(BUBBLE_R * 2 - 6, 2)) chain.push(o);
  }
  let kills = 0;
  for (const bb of chain) {
    bb.dead = true;
    burst(bb.x, bb.y, "#bfe8ff", 8, 120);
    if (bb.enemy) {
      killEnemy(bb.enemy, kills, bb.x, bb.y);
      kills++;
    }
  }
  if (kills > 0) G.sfx.bigpop(kills);
  else { G.sfx.pop(); if (emptyPts) addScore(emptyPts, b.x, b.y - 10); }
}

function killEnemy(e, nth, x, y) {
  e.dead = true;
  nth = Math.min(nth, POP_VALS.length - 1);
  addScore(POP_VALS[nth], x, y);
  G.sfx.kill(nth + 1);
  burst(x, y, "#ff9ad5", 14, 180);
  // Water balloons release a flood when popped.
  if (e.type === "balloon") releaseWater(x, y);
  // Drop a collectable food bonus.
  G.foods.push({
    x: x, y: y, vy: -90, rank: nth,
    life: 12,
  });
}

/* ----------------------------------------------------------- enemies -- */
function spawnEnemy(type) {
  const e = {
    type: type,
    x: 40 + Math.random() * 880,
    y: -30,
    vx: 0, vy: 0,
    hw: 11, hh: 12,
    z: 0, facing: Math.random() < 0.5 ? -1 : 1,
    grounded: false,
    dead: false, frozen: false,
    phase: Math.random() * Math.PI * 2,
    throwT: 2 + Math.random() * 3,
    dashT: 0, pauseT: 0,
  };
  if (type === "whale" || type === "pulpul") {
    const sp = ENEMY_SPEEDS[type];
    const a = (Math.random() < 0.5 ? 1 : -1);
    e.dx = a; e.dy = 1;
    e.x = 60 + Math.random() * 840;
    e.y = 40 + Math.random() * 120;
  }
  if (type === "balloon") {
    e.x = 80 + Math.random() * 800;
    e.y = -20;
  }
  G.enemies.push(e);
}

function updateSpawns(dt) {
  if (G.spawnQueue.length === 0) return;
  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    G.spawnT = 2.2;
    spawnEnemy(G.spawnQueue.shift());
  }
}

function groundEnemyUpdate(e, dt, speed) {
  const p = G.player;
  const mul = G.angry ? 1.6 : 1;
  e.vx = e.facing * speed * mul;

  const aheadX = e.x + e.facing * (e.hw + 5);
  const footY = e.y + e.hh + 3;
  const headY = e.y - e.hh + 6;
  const groundAhead = solidTile(0, aheadX, footY);
  const wallAhead = solidTile(0, aheadX, e.y);
  const stepUp = solidTile(0, aheadX, e.y - 10) && !solidTile(0, aheadX, e.y + 4);

  const playerAbove = p && !p.dead && Math.abs(p.x - e.x) < 30 && p.y < e.y - 40;
  const playerBelow = p && !p.dead && Math.abs(p.x - e.x) < 60 && p.y > e.y + 30;

  if (wallAhead) {
    e.facing *= -1;
  } else if (stepUp) {
    // jump up onto ledges (towards the player when possible)
    if (playerAbove || Math.random() < dt * 2.5) {
      e.vy = -JUMP_V;
      e.grounded = false;
    }
  } else if (!groundAhead) {
    if (playerBelow) {
      // drop off toward the player
    } else {
      e.facing *= -1;
    }
  }

  if (!e.grounded) e.vy = Math.min(900, e.vy + GRAV * dt);
  e.x += e.vx * dt;
  e.x = Math.max(12, Math.min(948, e.x));
  if (rectSolid(0, e.x, e.y, e.hw, e.hh)) e.x -= e.vx * dt;
  e.y += e.vy * dt;
  if (e.vy > 0) {
    if (rectSolid(0, e.x, e.y, e.hw, e.hh)) {
      const r = Math.floor((e.y + e.hh - 2 - TOP) / TILE);
      e.y = TOP + r * TILE - e.hh;
      e.vy = 0;
      e.grounded = true;
    } else {
      e.grounded = rectSolid(0, e.x, e.y + 3, e.hw, e.hh);
    }
  } else if (e.vy < 0) {
    if (rectSolid(0, e.x, e.y, e.hw, e.hh)) {
      const r = Math.floor((e.y - e.hh + 2 - TOP) / TILE);
      e.y = TOP + (r + 1) * TILE + e.hh;
      e.vy = 0;
    }
    e.grounded = false;
  }

  // pit
  if (e.y - e.hh > 620) {
    const lv = LEVELS[G.level];
      if (lv.holes) {
        e.x = 60 + Math.random() * 840;
        e.y = -30;
        e.vy = 0;
        e.grounded = false;
        burst(e.x, 30, "#bfe8ff", 6, 80);
    } else {
      e.dead = true; // walked into the abyss — counts as cleared
    }
  }
}

function flyerUpdate(e, dt) {
  const p = G.player;
  const mul = G.angry ? 1.6 : 1;
  const sp = ENEMY_SPEEDS[e.type] * mul;
  // Pulpuls gently home on the player; whales bounce in fixed diagonals.
  if (e.type === "pulpul" && p && !p.dead) {
    const wantX = Math.sign(p.x - e.x) || 1;
    const wantY = Math.sign(p.y - e.y) || 1;
    e.dx = wantX; e.dy = wantY;
  }
  const nx = e.x + e.dx * sp * dt;
  const ny = e.y + e.dy * sp * dt;
  const lv = LEVELS[G.level];
  if (nx < 16 || nx > 944 || solidAny(nx, e.y)) e.dx *= -1;
  if (ny < TOP + 14 || solidAny(e.x, ny)) e.dy *= 1;
  e.x += e.dx * sp * dt;
  e.y += e.dy * sp * dt;
  e.facing = e.dx < 0 ? -1 : 1;
  // wrap or bounce at the floor
  if (e.y > 585) {
    if (lv.holes) { e.y = -20; }
    else e.dy = -1;
  }
  if (e.y < -30) e.y = -30;
}

function balloonUpdate(e, dt) {
  const mul = G.angry ? 1.6 : 1;
  e.y += 26 * mul * dt;
  e.x += Math.sin(G.clock * 1.2 + e.phase) * 22 * dt;
  e.x = Math.max(20, Math.min(940, e.x));
  if (e.vy === 0 && solidTile(0, e.x, e.y + e.hh + 3)) {
    // hover just above whatever is below
  }
  const r = Math.floor((e.y + e.hh - TOP) / TILE);
  if (r >= 0 && r < ROWS && G.front[r][Math.floor(e.x / TILE)] === 1) {
    e.y = TOP + r * TILE - e.hh;
  }
}

function skelUpdate(e, dt) {
  const p = G.player;
  const accel = 1 + Math.min(1.2, G.hurryT * 0.06);
  if (e.pauseT > 0) { e.pauseT -= dt; return; }
  if (e.dashT <= 0) {
    e.dashT = 1.5 / accel;
    const adx = p ? Math.abs(p.x - e.x) : 100;
    const ady = p ? Math.abs(p.y - e.y) : 1;
    if (adx > ady) { e.dx = p && p.x < e.x ? -1 : 1; e.dy = 0; }
    else { e.dy = p && p.y < e.y ? -1 : 1; e.dx = 0; }
  }
  const sp = 240 * accel;
  e.x += e.dx * sp * dt;
  e.y += e.dy * sp * dt;
  if (e.x < 20 || e.x > 940 || e.y < TOP + 20 || e.y > 580) {
    e.x = Math.max(20, Math.min(940, e.x));
    e.y = Math.max(TOP + 20, Math.min(580, e.y));
    e.pauseT = 0.35;
  }
}

function updateEnemies(dt) {
  const p = G.player;
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.frozen = G.freezeT > 0 && e.type !== "skel";
    if (e.frozen) continue;
    switch (e.type) {
      case "walker": groundEnemyUpdate(e, dt, ENEMY_SPEEDS.walker); break;
      case "roller":
        groundEnemyUpdate(e, dt, ENEMY_SPEEDS.roller);
        // hurl a rock when the player shares the platform
        e.throwT -= dt;
        if (e.throwT <= 0 && p && !p.dead) {
          e.throwT = 3 + Math.random() * 2;
          if (Math.abs(p.y - e.y) < 20 && Math.abs(p.x - e.x) < 240 && Math.abs(p.x - e.x) > 24) {
            G.rocks.push({ x: e.x + e.facing * 14, y: e.y - 4, vx: e.facing * 130, dead: false });
            G.sfx.rock();
          }
        }
        break;
      case "drunk":
        groundEnemyUpdate(e, dt, ENEMY_SPEEDS.drunk);
        e.throwT -= dt;
        if (e.throwT <= 0 && p && !p.dead) {
          e.throwT = 2.6 + Math.random() * 2;
          if (Math.abs(p.x - e.x) < 280) {
            const f = p.x < e.x ? -1 : 1;
            e.facing = f;
            G.bottles.push({ x: e.x + f * 14, y: e.y - 12, vx: f * 190, vy: -170, rot: 0, bounce: 0, life: 5, dead: false });
            G.sfx.throwB();
          }
        }
        break;
      case "whale": flyerUpdate(e, dt); break;
      case "pulpul": flyerUpdate(e, dt); break;
      case "balloon": balloonUpdate(e, dt); break;
      case "skel": skelUpdate(e, dt); break;
    }

    // player contact
    if (p && !p.dead) {
      const rad = ENEMY_RADII[e.type] + (e.type === "skel" ? 4 : 2);
      const dx = e.x - p.x, dy = e.y - p.y;
      if (dx * dx + dy * dy < rad * rad) {
        if (e.frozen) {
          // frozen enemies die to a bump
          addScore(1000, e.x, e.y);
          e.dead = true;
          burst(e.x, e.y, "#bfe8ff", 16, 160);
          G.sfx.kill(1);
        } else {
          killPlayer();
        }
      }
    }
  }
  G.enemies = G.enemies.filter((e) => !e.dead);
}

/* -------------------------------------------------- rocks & bottles -- */
function updateRocks(dt) {
  const p = G.player;
  for (const r of G.rocks) {
    r.x += r.vx * dt;
    const ground = solidTile(0, r.x, r.y + 12);
    if (!ground || solidTile(0, r.x + r.vx * 0.02, r.y) || r.x < 10 || r.x > 950) {
      burst(r.x, r.y, "#8a6a48", 6, 90);
      r.dead = true;
      continue;
    }
    // bubble can pop rocks
    for (const b of G.bubbles) {
      if (b.dead || b.state !== "fly") continue;
      const dx = b.x - r.x, dy = b.y - r.y;
      if (dx * dx + dy * dy < Math.pow(BUBBLE_R + 8, 2)) {
        popBubble(b, 25);
        r.dead = true;
        burst(r.x, r.y, "#8a6a48", 10, 120);
        break;
      }
    }
    if (r.dead) continue;
    if (p && !p.dead && Math.abs(p.x - r.x) < p.hw + 8 && Math.abs(p.y - r.y) < p.hh + 8) killPlayer();
  }
  G.rocks = G.rocks.filter((r) => !r.dead);
}

function updateBottles(dt) {
  const p = G.player;
  for (const b of G.bottles) {
    b.life -= dt;
    b.vy += 500 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += b.vx * 0.03 * dt * 60;
    if ((b.x < 12 || b.x > 948) && Math.abs(b.vx) > 1) {
      b.vx *= -1;
      b.x = Math.max(12, Math.min(948, b.x));
      b.bounce++;
    }
    if (b.y > 590 || b.bounce > 2 || b.life <= 0) {
      burst(b.x, b.y, "#bfe8ff", 6, 90);
      b.dead = true;
      continue;
    }
    for (const bb of G.bubbles) {
      if (bb.dead || bb.state !== "fly") continue;
      const dx = bb.x - b.x, dy = bb.y - b.y;
      if (dx * dx + dy * dy < Math.pow(BUBBLE_R + 7, 2)) {
        popBubble(bb, 25);
        b.dead = true;
        burst(b.x, b.y, "#bfe8ff", 10, 120);
        break;
      }
    }
    if (b.dead) continue;
    if (p && !p.dead && Math.abs(p.x - b.x) < p.hw + 6 && Math.abs(p.y - b.y) < p.hh + 6) killPlayer();
  }
  G.bottles = G.bottles.filter((b) => !b.dead);
}

/* ---------------------------------------------------------------- water -- */
function releaseWater(x, y) {
  G.sfx.water();
  G.waters.push({ kind: "column", x: x, bottom: Math.max(TOP + 4, y), row: -1, r: 0, cx: x, life: 6, dead: false });
}

function updateWaters(dt) {
  for (const w of G.waters) {
    if (w.dead) continue;
    if (w.kind === "column") {
      // fall until hitting the floor
      w.bottom += 520 * dt;
      const c = Math.floor(w.x / TILE);
      let floorY = 596;
      const r0 = Math.max(0, Math.floor((w.bottom - TOP) / TILE));
      for (let r = r0; r < ROWS; r++) {
        if (G.front[r][c] === 1) { floorY = TOP + r * TILE; break; }
      }
      if (w.bottom >= floorY) {
        w.kind = "pool";
        w.cx = w.x;
        w.row = Math.floor((floorY - TOP) / TILE);
        w.r = 14;
      }
    } else {
      w.life -= dt;
      if (w.life <= 0) { w.dead = true; continue; }
      // spread across the surface until blocked
      const y = TOP + w.row * TILE;
      const canL = w.cx - w.r > 8 && !solidTile(0, w.cx - w.r - 4, y + 10);
      const canR = w.cx + w.r < 952 && !solidTile(0, w.cx + w.r + 4, y + 10);
      if (canL) w.r += 150 * dt;
      if (canR) w.r += 150 * dt;
      w.r = Math.min(w.r, 470);
    }
    // sweep enemies
    for (const e of G.enemies) {
      if (e.dead || e.type === "skel") continue;
      let hit = false;
      if (w.kind === "column") {
        hit = Math.abs(e.x - w.x) < 18 && e.y > TOP && e.y < w.bottom;
      } else {
        const y = TOP + w.row * TILE;
        hit = Math.abs(e.x - w.cx) < w.r + 10 && Math.abs(e.y - (y - 6)) < 22;
      }
      if (hit) {
        e.dead = true;
        addScore(300, e.x, e.y);
        burst(e.x, e.y, "#8fd8ff", 14, 160);
        G.sfx.kill(2);
      }
    }
  }
  G.waters = G.waters.filter((w) => !w.dead);
  G.enemies = G.enemies.filter((e) => !e.dead);
}

/* ------------------------------------------------------------ lightning -- */
function scheduleLightning() {
  const n = LEVELS[G.level].lightning || 0;
  for (let i = 0; i < n; i++) {
    G.bubbles.push({
      x: 100 + Math.random() * 760, y: -20,
      vx: 0, z: 0, state: "rise", enemy: null, type: "lightning",
      phase: Math.random() * Math.PI * 2, dead: false,
    });
  }
}

function fireLightning(b) {
  b.dead = true;
  G.sfx.lightning();
  G.lightning.push({ y: b.y, life: 0.4, max: 0.4 });
  for (const e of G.enemies) {
    if (e.dead || e.type === "skel") continue;
    if (Math.abs(e.y - b.y) < 24) {
      e.dead = true;
      addScore(500, e.x, e.y);
      burst(e.x, e.y, "#ffe066", 14, 180);
      G.sfx.kill(3);
    }
  }
}

function updateLightning(dt) {
  for (const L of G.lightning) L.life -= dt;
  G.lightning = G.lightning.filter((L) => L.life > 0);
}

/* ------------------------------------------------------ foods & powers -- */
function updateFoods(dt) {
  const p = G.player;
  for (const f of G.foods) {
    f.life -= dt;
    if (f.life <= 0) { f.dead = true; continue; }
    f.vy = Math.min(400, f.vy + 700 * dt);
    const ny = f.y + f.vy * dt;
    if (f.vy > 0 && solidTile(0, f.x, ny + 8)) {
      const r = Math.floor((ny + 8 - TOP) / TILE);
      f.y = TOP + r * TILE - 8;
      f.vy = 0;
    } else f.y = ny;
    if (p && !p.dead && Math.abs(p.x - f.x) < p.hw + 8 && Math.abs(p.y - f.y) < p.hh + 8) {
      addScore(FOOD_VALS[f.rank], f.x, f.y - 10);
      G.sfx.item();
      f.dead = true;
    }
  }
  G.foods = G.foods.filter((f) => !f.dead);
}

function spawnPower(type) {
  const p = G.player;
  G.powers.push({
    type: type,
    x: p && Math.random() < 0.5 ? p.x : 60 + Math.random() * 840,
    y: -16, vy: 70, life: 22, dead: false,
  });
}

function updatePowers(dt) {
  const p = G.player;
  const lv = LEVELS[G.level];

  G.powerT -= dt;
  if (G.powerT <= 0) {
    G.powerT = 26 + Math.random() * 8;
    let type = ["candy", "shoes", "heart"][Math.floor(Math.random() * 3)];
    if (lv.itemBias && Math.random() < 0.55) type = lv.itemBias;
    spawnPower(type);
  }
  if (G.bonusT > 0) {
    G.bonusT -= dt;
    if (G.bonusT <= 0 && p) {
      spawnPower(["candy", "shoes", "heart"][Math.floor(Math.random() * 3)]);
    }
  }

  for (const pw of G.powers) {
    pw.life -= dt;
    if (pw.life <= 0) { pw.dead = true; continue; }
    if (pw.vy > 0) {
      const ny = pw.y + pw.vy * dt;
      if (solidTile(0, pw.x, ny + 10)) {
        const r = Math.floor((ny + 10 - TOP) / TILE);
        pw.y = TOP + r * TILE - 10;
        pw.vy = 0;
      } else {
        pw.y = ny;
      }
    }
    if (p && !p.dead && Math.abs(p.x - pw.x) < p.hw + 10 && Math.abs(p.y - pw.y) < p.hh + 10) {
      pw.dead = true;
      G.sfx.powerup();
      if (pw.type === "candy") {
        G.fastBubbles = true;
        popup(pw.x, pw.y - 16, "FAST BUBBLES!", "#6fe08a");
      } else if (pw.type === "shoes") {
        G.shoeT = 20;
        popup(pw.x, pw.y - 16, "RUNNING SHOES!", "#ffd23d");
      } else {
        G.freezeT = 5;
        for (const e of G.enemies) if (e.type === "skel") e.dead = true;
        popup(pw.x, pw.y - 16, "FREEZE!", "#8fd8ff");
      }
    }
  }
  G.powers = G.powers.filter((pw) => !pw.dead);
}

/* -------------------------------------------------------------- timers -- */
function updateTimers(dt) {
  if (G.intro > 0) { G.intro -= dt; return; }
  G.timer -= dt;
  if (G.timer <= 0 && !G.angry) {
    G.angry = true;
    G.sfx.hurry();
  }
  if (G.angry) {
    G.hurryT += dt;
    if (G.hurryT >= 10 && !G.enemies.some((e) => e.type === "skel")) {
      G.enemies.push({
        type: "skel",
        x: 480, y: TOP + 40,
        vx: 0, vy: 0, hw: 13, hh: 13, z: 0, facing: 1,
        grounded: false, dead: false, frozen: false,
        phase: 0, throwT: 0, dx: 1, dy: 0, dashT: 0, pauseT: 0,
      });
      G.sfx.skel();
    }
  }
}

/* ------------------------------------------------------------ game flow -- */
function checkLevelClear() {
  if (G.player && G.player.dead) return;
  if (G.spawnQueue.length > 0 || G.enemies.length > 0) return;
  // also require no bubbles still holding enemies
  if (G.bubbles.some((b) => b.enemy)) return;
  G.state = "clear";
  G.clearT = 2.6;
  const bonus = Math.max(0, Math.ceil(G.timer)) * 10;
  G.score += bonus;
  if (G.score > G.best) G.best = G.score;
  G.lastBonus = bonus;
  G.sfx.levelClear();
  hudScore();
}

function nextLevel() {
  if (G.level + 1 >= LEVELS.length) { winGame(); return; }
  loadLevel(G.level + 1);
  G.state = "play";
}

function winGame() {
  G.state = "win";
  G.score += 10000;
  G.lastBonus = 10000;
  G.sfx.win();
  Music.pause();
  showEndScreen("win");
}

function gameOver() {
  G.state = "over";
  G.sfx.gameOver();
  Music.pause();
  showEndScreen("over");
}

/* ----------------------------------------------------------------- HUD -- */
const $ = (id) => document.getElementById(id);

function hudScore() {
  $("hud-score").textContent = G.score.toLocaleString();
  $("hud-best").textContent = G.best.toLocaleString();
}
function hudLevel() {
  $("hud-level").textContent = (G.level + 1) + "/" + LEVELS.length;
}
function hudLives() {
  $("hud-lives").textContent = "\uD83E\uDD95".repeat(Math.max(0, G.lives)) || "-";
}
function hudTick() {
  hudScore();
  hudLives();
  const t = Math.max(0, G.timer);
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  $("hud-time").textContent = m + ":" + String(s).padStart(2, "0");
  const ph = $("hud-phase");
  if (G.state === "clear") {
    ph.textContent = "CAVE CLEAR!";
    ph.classList.remove("hurry");
  } else if (G.angry) {
    ph.textContent = "HURRY UP!";
    ph.classList.add("hurry");
  } else if (G.intro > 0) {
    ph.textContent = LEVELS[G.level].name.toUpperCase();
    ph.classList.remove("hurry");
  } else {
    ph.textContent = "CAVE " + (G.level + 1);
    ph.classList.remove("hurry");
  }
  const pw = $("hud-power");
  const parts = [];
  if (G.fastBubbles) parts.push("FAST BUBBLES");
  if (G.shoeT > 0) parts.push("SHOES " + Math.ceil(G.shoeT) + "s");
  if (G.freezeT > 0) parts.push("FREEZE " + Math.ceil(G.freezeT) + "s");
  pw.textContent = parts.join(" · ");
}

function renderHighScores() {
  const list = HighScores.load();
  const ol = $("hs-list");
  ol.innerHTML = "";
  if (list.length === 0) {
    const li = document.createElement("li");
    li.textContent = "no scores yet — be the first";
    li.style.color = "var(--dim)";
    ol.appendChild(li);
    return;
  }
  list.forEach((h, i) => {
    const li = document.createElement("li");
    li.innerHTML = "<b>" + (i + 1) + ".</b> " + h.name + " — " + h.score.toLocaleString();
    ol.appendChild(li);
  });
}

/* ------------------------------------------------------------- screens -- */
function showScreen(id) {
  for (const s of document.querySelectorAll("#overlay .screen")) {
    s.classList.toggle("hidden", s.id !== id);
  }
}
function hideScreens() {
  for (const s of document.querySelectorAll("#overlay .screen")) s.classList.add("hidden");
}

function showEndScreen(kind) {
  const isWin = kind === "win";
  const scoreEl = $(isWin ? "win-score" : "over-score");
  const bonusEl = $("win-bonus");
  const newEl = $(isWin ? "win-new" : "over-new");
  const entryEl = $(isWin ? "win-entry" : "over-entry");
  scoreEl.textContent = G.score.toLocaleString();
  if (bonusEl) bonusEl.textContent = "+" + (G.lastBonus || 0).toLocaleString();
  const qualifies = HighScores.qualifies(G.score);
  newEl.classList.toggle("hidden", !qualifies);
  entryEl.classList.toggle("hidden", !qualifies);
  if (qualifies) {
    const input = $(isWin ? "win-input" : "hs-input");
    input.value = "";
    setTimeout(() => input.focus(), 60);
  }
  $("hud").classList.add("hidden");
  showScreen(isWin ? "screen-win" : "screen-over");
}

function startGame() {
  G.score = 0;
  G.lives = 3;
  G.extraLifeIdx = 0;
  G.best = HighScores.load()[0] ? HighScores.load()[0].score : 0;
  G.state = "play";
  loadLevel(0);
  hideScreens();
  $("hud").classList.remove("hidden");
  Audio.init();
  Audio.resume();
  Music.play("music");
  hudScore();
  hudLives();
}

function toMenu() {
  G.state = "menu";
  G.enemies = [];
  G.bubbles = [];
  loadLevel(0);
  G.player.dead = false;
  Music.stop();
  hideScreens();
  $("hud").classList.add("hidden");
  renderHighScores();
  showScreen("screen-menu");
}

function togglePause() {
  if (G.state === "play") {
    G.state = "pause";
    Music.pause();
    Audio.suspend();
    showScreen("screen-pause");
  } else if (G.state === "pause") {
    G.state = "play";
    Music.resume();
    Audio.resume();
    hideScreens();
  }
}

let muted = false;
function toggleMute() {
  muted = !muted;
  setAllMuted(muted);
  $("btn-mute").textContent = muted ? "\uD83D\uDD07" : "\uD83D\uDD0A";
}

/* -------------------------------------------------------- UI wiring -- */
$("btn-play").addEventListener("click", () => { Audio.init(); G.sfx = Audio.sfx(); G.sfx.click(); startGame(); });
$("btn-resume").addEventListener("click", () => { Audio.init(); G.sfx = Audio.sfx(); G.sfx.click(); togglePause(); });
$("btn-quit").addEventListener("click", () => { G.sfx = Audio.sfx(); G.sfx.click(); toMenu(); });
$("btn-retry").addEventListener("click", () => { Audio.init(); G.sfx = Audio.sfx(); G.sfx.click(); startGame(); });
$("btn-menu").addEventListener("click", () => { G.sfx = Audio.sfx(); G.sfx.click(); toMenu(); });
$("btn-win-retry").addEventListener("click", () => { Audio.init(); G.sfx = Audio.sfx(); G.sfx.click(); startGame(); });
$("btn-win-menu").addEventListener("click", () => { G.sfx = Audio.sfx(); G.sfx.click(); toMenu(); });
$("btn-pause").addEventListener("click", togglePause);
$("btn-mute").addEventListener("click", () => { Audio.init(); toggleMute(); });

function wireHighScoreForm(formId, inputId) {
  $(formId).addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = $(inputId).value.trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
    const name = raw || "???";
    HighScores.add(name, G.score);
    renderHighScores();
    toMenu();
  });
}
wireHighScoreForm("hs-form", "hs-input");
wireHighScoreForm("win-form", "win-input");

// First user gesture unlocks audio (autoplay policy).
window.addEventListener("pointerdown", function once() {
  Audio.init();
  Audio.resume();
  if (G.state === "play" || G.state === "pause") Music.resume();
}, { once: true });

/* ----------------------------------------------------------- main loop -- */
let lastT = performance.now();

function frame(now) {
  let dt = (now - lastT) / 1000;
  lastT = now;
  if (dt > 0.05) dt = 0.05; // clamp big frame gaps
  G.clock += dt;

  if (G.state === "play") {
    updateSpawns(dt);
    updatePlayer(dt);
    updateBubbles(dt);
    updateEnemies(dt);
    updateRocks(dt);
    updateBottles(dt);
    updateWaters(dt);
    updateLightning(dt);
    updateFoods(dt);
    updatePowers(dt);
    updateTimers(dt);
    // particles & popups always animate
    for (const pt of G.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 500 * dt;
      pt.life -= dt;
    }
    G.particles = G.particles.filter((pt) => pt.life > 0);
    for (const pop of G.popups) { pop.y -= 30 * dt; pop.life -= dt; }
    G.popups = G.popups.filter((pop) => pop.life > 0);

    hudTick();
    checkLevelClear();
  } else if (G.state === "clear") {
    G.clearT -= dt;
    for (const pt of G.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 500 * dt; pt.life -= dt; }
    G.particles = G.particles.filter((pt) => pt.life > 0);
    for (const pop of G.popups) { pop.y -= 30 * dt; pop.life -= dt; }
    G.popups = G.popups.filter((pop) => pop.life > 0);
    if (G.clearT <= 0) nextLevel();
  }

  // idle animation in menus
  jumpPressed = false;
  bubblePressed = false;

  draw(g2d, G);
  requestAnimationFrame(frame);
}

/* ---------------------------------------------------------------- boot -- */
buildSprites();
G.sfx = { noop() {} };
const noSfx = new Proxy({}, { get: () => () => {} });
G.sfx = noSfx;
loadLevel(0);
renderHighScores();
showScreen("screen-menu");
$("hud").classList.add("hidden");
requestAnimationFrame((t) => { lastT = t; requestAnimationFrame(frame); });
