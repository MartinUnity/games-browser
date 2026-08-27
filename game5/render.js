/* ============================================================================
 * BUBBLE CAVERNS — all canvas drawing. Reads shared state from game.js.
 * Sprites are hand-authored pixel maps rendered to offscreen canvases at boot
 * (scale 2). No external image assets.
 * ==========================================================================*/
"use strict";

const TILE = 32;
const COLS = 30;
const ROWS = 18;
const TOP = 12;               // grid y-offset inside the 960x600 canvas
const SPR = 2;                // pixel-art scale

/* ------------------------------------------------ pixel map helpers -- */

// Builds an offscreen canvas from a row array + palette. `.` is transparent.
function makeSprite(rows, pal, scale) {
  scale = scale || SPR;
  const h = rows.length, w = rows[0].length;
  const c = document.createElement("canvas");
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext("2d");
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === "." || ch === " ") continue;
      const col = pal[ch];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

// Returns a horizontally mirrored copy of a sprite canvas.
function mirrorSprite(c) {
  const m = document.createElement("canvas");
  m.width = c.width;
  m.height = c.height;
  const g = m.getContext("2d");
  g.translate(c.width, 0);
  g.scale(-1, 1);
  g.drawImage(c, 0, 0);
  return m;
}

/* ------------------------------------------------------ player dino -- */
const DINO_PAL = {
  G: "#5ecb6a", D: "#2e8f47", L: "#a5e8a0",
  W: "#ffffff", B: "#1c2340", R: "#ff8f6b", Y: "#ffe08a",
};
const DINO = [
  "....GGGGG...",
  "...GGGGGGG..",
  "...GWGBGWG..",
  "...GGGGGGG..",
  "..RRGGGGRR..",
  "..GGGGGGGG..",
  ".GLYGGGGYLG.",
  ".GGGGGGGGGG.",
  "..GGGGGGGG..",
  "..DGGGGGGD..",
  "...GGGGGG...",
  "...GG..GG...",
  "..DD....DD..",
  "............",
];

/* ----------------------------------------------------------- enemies -- */
const WALKER_PAL = {
  C: "#7f8fbf", D: "#46557e", L: "#b9c6ea",
  W: "#ffffff", B: "#141a30", A: "#ffd23d",
};
const WALKER = [
  ".....A......",
  ".....C......",
  "..LLLLLL....",
  ".LCCWCCCL...",
  ".CCCWCCCCC..",
  "CCCCCCCCCC..",
  "CCDDCCDDCC..",
  "CCCCCCCCCC..",
  "CDCCCCCCCCD.",
  ".CCCCCCCC...",
  ".DD....DD...",
  "............",
];

const WHALE_PAL = {
  B: "#5a7fe0", D: "#3a55a8", L: "#cfe0ff",
  W: "#ffffff", Bk: "#141a30", F: "#8aa4f0",
};
const WHALE = [
  "...BBBBBBB....",
  "..BBBBBBBBB...",
  ".BWBBBBBBBBB..",
  "BBBBBBBBBBBB..",
  "BLBBBBBBBBBF..",
  "BBBBBBBBBBBF..",
  ".BBBBBBBBBB...",
  "..BBBBBBBB....",
  "...BBBBBB.....",
  "..............",
];

const PULPUL_PAL = {
  P: "#f077b4", D: "#b44a80", L: "#ffc0dd",
  W: "#ffffff", B: "#2a1430", R: "#8fd8ff",
};
const PULPUL = [
  "....RRRR....",
  "....P..P....",
  "..PPPPPPPP..",
  ".PWPPPPWPP..",
  ".PPPPPPPPP..",
  ".PLBBBBBLPP.",
  "PPPPPPPPPPP.",
  "P.PPPPPP.P..",
  ".P.PPPP.P...",
  "....PPPP....",
  "...PP..PP...",
  "............",
];

const ROLLER_PAL = {
  R: "#b07a4e", D: "#6e4426", L: "#d8a874",
  W: "#ffffff", B: "#2a1608", K: "#e8e0d0",
};
const ROLLER = [
  "...RRRRRR...",
  "..RRRRRRRR..",
  ".RRWRRRWRR..",
  ".RBRRRRBRR..",
  ".RRRRRRRRR..",
  "RRRDDDRRRR..",
  "RRKRRRRKRR..",
  "RRRRRRRRRR..",
  ".RRRRRRRRR..",
  ".RRDDDDRRR..",
  ".RRR..RRR...",
  "............",
];

const DRUNK_PAL = {
  H: "#c94f4f", B: "#3f7f5f", D: "#2a5640", Y: "#ffd9a0",
  W: "#ffffff", K: "#141a30", G: "#bfe8ff",
};
const DRUNK = [
  "...HHHHH....",
  "..HHHHHH....",
  "..YYYYYY....",
  "..YKYYKY....",
  "...YYYYY....",
  "..BBBBBGG...",
  ".BBBBBBGG...",
  ".BBBB.GG....",
  ".DBBBBG.....",
  ".BBBBBB.....",
  ".BB..BB.....",
  ".DD..DD.....",
];

const BALLOON_PAL = {
  B: "#4f9fe0", D: "#2f6ba8", L: "#c8e8ff", S: "#9fb8d8",
};
const BALLOON = [
  "...BBBBB....",
  "..BLLLLBB...",
  ".BLLBBBBB...",
  ".BBBBBBBB...",
  ".BBBBBBBBD..",
  ".BBBBBBBD...",
  "..BBBBBB....",
  "....BB......",
  "....S.......",
  "...S........",
  "....S.......",
  "....S.......",
];

const SKEL_PAL = {
  W: "#e8f0f0", D: "#9aa8b0", B: "#141a30",
};
const SKEL = [
  "...WWWWWW.....",
  "..WWWWWWWW....",
  "..WBWWBWWW....",
  "..WWWWWWWW....",
  "...WDDDW......",
  "..WWWWWWWW....",
  ".W.WWWW.WW....",
  "..WWWWWWWW....",
  "...WWWWWW.....",
  "..WWWWWWWW....",
  ".W.WWWW.WW....",
  "..WWWWWWWW....",
  "...WWWWWW.....",
  "....WW.WW.....",
];

/* ------------------------------------------------------ foods & items -- */
const FOOD_PAL = {
  A: "#ff5d5d", D: "#a83030", L: "#ffc0c0", G: "#5ecb6a",
  O: "#e8a050", C: "#fff0d8", K: "#b8552a",
  E: "#5a7fe0", I: "#8fd8ff", S: "#ffd23d",
};
// Seven fruit bonus items (one per chain rank).
const FOODS = [
  ["....AA..", "...AALA.", "..AALLAA", ".AAAALAA", "AAADDAAD", ".AAAADAA", "..ADDDA.", "....G..."], // apple
  ["........", "..OOOO..", ".OOCCOO.", "OOCSSCOO", ".OOCCOO.", "..OOOO..", "........", "........"], // donut
  ["...G....", "...GG...", "..SSSS..", ".SSSSSS.", ".SSSSSS.", "..SSSS..", "..KKKK..", "...KK..."], // star carrot
  ["..EE..EE", ".EEEEEE.", "EEEEELEE", "EEEEEELE", ".EEEEEE.", "..EE..EE", "....G...", "........"], // cherry
  ["........", "..IIII..", ".IIIIII.", "IILIIIII", ".IIIIII.", "..IIII..", "........", "........"], // ice
  ["..SSSS..", ".SSSSSS.", "SSSSSSSS", "SSDSSDSS", "SSSSSSSS", ".SSSSSS.", "..SSSS..", "........"], // lemon
  ["..GGGG..", ".KKKKKK.", "KWWKKWWK", ".KKKKKK.", "..KKKK..", "........", "........", "........"], // cake
];
const FOOD_NAMES = ["apple", "donut", "carrot", "cherry", "ice", "lemon", "cake"];

const POWER_PAL = {
  C: "#6fe08a", D: "#2e8f47", L: "#c8ffd8",
  Y: "#ffd23d", K: "#b8860b",
  H: "#ff5d75", R: "#c23048", W: "#ffd8e0",
};
const POWER_CANDY = [
  "..CCCC..",
  ".CLLCCD.",
  "CCLLLCCD",
  "CCCLLCCD",
  ".CCCLCD.",
  "..CCCC..",
];
const POWER_SHOES = [
  "........",
  "........",
  ".YYYYYY.",
  "YYYYYYK.",
  "YYYYYYK.",
  "KKKKKKK.",
  "KKKKKKK.",
];
const POWER_HEART = [
  "..HH.HH.",
  ".HWHHHH.",
  "HWWHHHH.",
  "HHHHHHHH",
  ".HHHHHH.",
  "..HHHH..",
  "...HH...",
];

/* ----------------------------------------------------- sprite bank -- */
const S = {
  dino: null, dinoFlip: null,
  walker: null, walkerFlip: null,
  whale: null, whaleFlip: null,
  pulpul: null, pulpulFlip: null,
  roller: null, rollerFlip: null,
  drunk: null, drunkFlip: null,
  balloon: null,
  skel: null,
  foods: [],
  candy: null, shoes: null, heart: null,
};

function pair(main, flip) { return { main: main, flip: flip }; }

function buildSprites() {
  const dino = makeSprite(DINO, DINO_PAL);
  S.dino = pair(dino, mirrorSprite(dino));
  const walker = makeSprite(WALKER, WALKER_PAL);
  S.walker = pair(walker, mirrorSprite(walker));
  const whale = makeSprite(WHALE, WHALE_PAL);
  S.whale = pair(whale, mirrorSprite(whale));
  const pulpul = makeSprite(PULPUL, PULPUL_PAL);
  S.pulpul = pair(pulpul, mirrorSprite(pulpul));
  const roller = makeSprite(ROLLER, ROLLER_PAL);
  S.roller = pair(roller, mirrorSprite(roller));
  const drunk = makeSprite(DRUNK, DRUNK_PAL);
  S.drunk = pair(drunk, mirrorSprite(drunk));
  S.balloon = makeSprite(BALLOON, BALLOON_PAL);
  S.skel = makeSprite(SKEL, SKEL_PAL);
  // Pre-render red "angry" variants (source-atop tint on a transparent canvas).
  for (const k of ["dino", "walker", "whale", "pulpul", "roller", "drunk"]) {
    S[k].angry = tintSprite(S[k].main);
    S[k].angryFlip = mirrorSprite(S[k].angry);
  }
  S.foods = FOODS.map((f) => makeSprite(f, FOOD_PAL, 2));
  S.candy = makeSprite(POWER_CANDY, POWER_PAL, 2);
  S.shoes = makeSprite(POWER_SHOES, POWER_PAL, 2);
  S.heart = makeSprite(POWER_HEART, POWER_PAL, 2);
}

// Red-tinted copy of a sprite (tint only hits the sprite's opaque pixels).
function tintSprite(main) {
  const c = document.createElement("canvas");
  c.width = main.width;
  c.height = main.height;
  const g = c.getContext("2d");
  g.drawImage(main, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(255, 48, 48, 0.5)";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

// Draws a sprite centered on (x, y); `angry` swaps in the red variant.
function blit(g, spr, x, y, flip, angry) {
  let img;
  if (flip) img = angry && spr.angryFlip ? spr.angryFlip : spr.flip;
  else img = angry && spr.angry ? spr.angry : spr.main;
  g.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
}

/* -------------------------------------------------------- background -- */
// Deterministic pseudo-random from level index for cave decorations.
function caveRand(seed) {
  let s = seed * 9301 + 49297;
  return function () {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function drawBackground(g, level, t) {
  const hue = level.hue;
  const grad = g.createLinearGradient(0, 0, 0, 600);
  grad.addColorStop(0, `hsl(${hue}, 45%, 16%)`);
  grad.addColorStop(0.55, `hsl(${hue}, 40%, 24%)`);
  grad.addColorStop(1, `hsl(${hue}, 45%, 12%)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 960, 600);

  // Distant stalagmite / stalactite silhouettes (two parallax-ish bands).
  const rnd = caveRand(level.name.length * 31 + 7);
  const shapes = [];
  for (let i = 0; i < 26; i++) shapes.push({ x: rnd() * 960, w: 24 + rnd() * 60, h: 40 + rnd() * 120, top: rnd() > 0.45 });
  g.fillStyle = `hsla(${hue}, 38%, 30%, 0.35)`;
  for (const s of shapes) {
    const h = s.h * (s.top ? 1 : 0.7);
    if (s.top) {
      g.beginPath();
      g.moveTo(s.x - s.w / 2, 0);
      g.lineTo(s.x + s.w / 2, 0);
      g.lineTo(s.x, h);
      g.closePath(); g.fill();
    } else {
      g.beginPath();
      g.moveTo(s.x - s.w / 2, 600);
      g.lineTo(s.x + s.w / 2, 600);
      g.lineTo(s.x, 600 - h);
      g.closePath(); g.fill();
    }
  }

  // Twinkling crystals.
  for (let i = 0; i < 14; i++) {
    const cx = caveRand(i * 13 + level.name.length)();
    const cy = caveRand(i * 7 + 3)() * 560 + 20;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + i * 1.7));
    g.fillStyle = `hsla(${(hue + 160) % 360}, 80%, 75%, ${0.25 * tw})`;
    g.beginPath();
    g.arc(cx * 960, cy, 1.6, 0, Math.PI * 2);
    g.fill();
  }
}

/* -------------------------------------------------------- platforms -- */
function tileColor(hue, kind, r) {
  if (kind === 2) { // back
    return `hsl(${hue}, 30%, ${26 - (r % 2) * 3}%)`;
  }
  if (r % 2) return `hsl(${hue}, 42%, 40%)`;
  return `hsl(${hue}, 45%, 46%)`;
}

function drawPlatforms(g, level, front, back) {
  const hue = level.hue;
  // Back platforms first (dimmer, slightly inset, thin ledge).
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (back[r][c] !== 2) continue;
      const x = c * TILE, y = TOP + r * TILE;
      g.fillStyle = `hsl(${hue}, 28%, 32%)`;
      g.fillRect(x + 3, y + 2, TILE - 6, 4);        // top lip
      g.fillStyle = `hsl(${hue}, 26%, 24%)`;
      g.fillRect(x + 3, y + 6, TILE - 6, 8);        // body
      g.fillRect(x + 7, y + 14, TILE - 14, 5);      // step
      g.fillRect(x + 14, y + 19, 4, 5);             // root tip
    }
  }
  // Front platforms: grass lip on top, dirt body tapering into a root,
  // so floating ledges read as cave shelves instead of solid slabs
  // hanging in the air. (Collision stays the full tile; only the
  // underside is cosmetic.)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (front[r][c] !== 1) continue;
      const x = c * TILE, y = TOP + r * TILE;
      const below = r + 1 < ROWS && front[r + 1][c] === 1;
      const floor = r === ROWS - 1;
      g.fillStyle = tileColor(hue, 1, r);
      if (below || floor) {
        g.fillRect(x, y, TILE, TILE);               // floor / stacked mass
      } else {
        g.fillRect(x, y + 8, TILE, 8);              // body
        g.fillRect(x + 6, y + 16, TILE - 12, 5);    // step
        g.fillRect(x + 14, y + 21, 4, 6);           // root tip
      }
      g.fillStyle = `hsl(${hue}, 50%, 62%)`;
      g.fillRect(x, y, TILE, 6);                    // grass lip
      g.fillStyle = `hsl(${hue}, 40%, 30%)`;
      g.fillRect(x, y + 6, TILE, 2);                // shadow under lip
    }
  }
}

/* --------------------------------------------------------- bubbles -- */
const BUBBLE_R = 15;

function drawBubble(g, b) {
  const x = b.x, y = b.y;
  g.globalAlpha = b.type === "lightning" ? 0.95 : 0.8;
  const grad = g.createRadialGradient(x - 5, y - 6, 2, x, y, BUBBLE_R);
  if (b.type === "lightning") {
    grad.addColorStop(0, "#fff8c8");
    grad.addColorStop(0.6, "#ffe066");
    grad.addColorStop(1, "rgba(255,180,40,0.25)");
  } else {
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.35, "rgba(190,232,255,0.55)");
    grad.addColorStop(1, "rgba(120,190,255,0.35)");
  }
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, BUBBLE_R, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.75)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, y, BUBBLE_R, 0, Math.PI * 2);
  g.stroke();
  // highlight
  g.strokeStyle = "rgba(255,255,255,0.9)";
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y, BUBBLE_R - 5, -2.2, -1.2);
  g.stroke();
  if (b.type === "lightning") {
    g.fillStyle = "#fff";
    g.font = "bold 13px monospace";
    g.textAlign = "center";
    g.fillText("\u26A1", x, y + 5);
  }
  g.globalAlpha = 1;
}

/* -------------------------------------------------------- entities -- */
function drawEntities(g, state) {
  const t = state.clock;

  // Water pools and columns (behind actors).
  for (const w of state.waters) {
    g.fillStyle = "rgba(90,170,255,0.55)";
    if (w.kind === "column") {
      g.fillRect(w.x - 10, TOP, 20, w.bottom - TOP);
    } else {
      const y = TOP + w.row * TILE;
      g.fillRect(w.cx - w.r, y - 8, w.r * 2, 8 + 26);
      g.fillStyle = "rgba(160,220,255,0.7)";
      g.fillRect(w.cx - w.r, y - 8, w.r * 2, 4);
      // waves
      g.fillStyle = "rgba(255,255,255,0.35)";
      for (let i = -w.r + 8; i < w.r - 4; i += 16) {
        const wx = w.cx + i + Math.sin(t * 4 + i * 0.3) * 2;
        g.fillRect(wx, y - 6, 6, 2);
      }
    }
  }

  // Food bonuses and power-ups.
  for (const f of state.foods) {
    const spr = S.foods[f.rank];
    if (f.life < 2 && Math.floor(t * 8) % 2 === 0) continue; // blink out
    g.drawImage(spr, Math.round(f.x - spr.width / 2), Math.round(f.y - spr.height / 2));
  }
  for (const p of state.powers) {
    const spr = p.type === "candy" ? S.candy : p.type === "shoes" ? S.shoes : S.heart;
    const bob = Math.sin(t * 3 + p.x * 0.1) * 3;
    g.drawImage(spr, Math.round(p.x - spr.width / 2), Math.round(p.y - spr.height / 2 + bob));
  }

  // Rocks and bottles.
  for (const r of state.rocks) {
    g.fillStyle = "#8a6a48";
    g.beginPath(); g.arc(r.x, r.y, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#6e4426";
    g.beginPath(); g.arc(r.x + 2, r.y + 2, 5, 0, Math.PI * 2); g.fill();
  }
  for (const b of state.bottles) {
    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.rot);
    g.fillStyle = "#bfe8ff";
    g.fillRect(-3, -7, 6, 14);
    g.fillRect(-2, -10, 4, 4);
    g.restore();
  }

  // Enemies.
  for (const e of state.enemies) {
    if (e.dead) continue;
    if (e.type === "balloon") {
      g.drawImage(S.balloon, Math.round(e.x - 11), Math.round(e.y - 13));
      continue;
    }
    if (e.type === "skel") {
      const fl = Math.floor(t * 6) % 2 === 0;
      g.drawImage(fl ? S.skel : S.skel, Math.round(e.x - 14), Math.round(e.y - 14));
      g.globalAlpha = 0.25 + 0.2 * Math.sin(t * 10);
      g.fillStyle = "#ffffff";
      g.beginPath(); g.arc(e.x, e.y, 18, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      continue;
    }
    const spr = S[e.type];
    const flip = e.facing < 0;
    const wob = e.frozen ? 0 : Math.sin(t * 8 + e.phase) * (e.type === "whale" || e.type === "pulpul" ? 2 : 1);
    blit(g, spr, e.x, e.y + wob, flip, state.angry && e.type !== "skel");
    if (e.frozen) {
      g.globalAlpha = 0.45;
      g.strokeStyle = "#bfe8ff";
      g.lineWidth = 2;
      g.beginPath(); g.arc(e.x, e.y, 18, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
    }
  }

  // Bubbles with trapped enemies.
  for (const b of state.bubbles) {
    if (b.enemy) {
      const spr = b.enemy.type === "balloon" ? null : S[b.enemy.type];
      if (spr) {
        const wob = Math.sin(t * 10 + b.phase) * 2;
        blit(g, spr, b.x, b.y + wob, b.enemy.facing < 0, false);
      }
    }
  }

  // Player (blink while invincible or dead).
  const p = state.player;
  if (!(p.dead && Math.floor(t * 12) % 2 === 0) &&
      !(p.invuln > 0 && Math.floor(t * 14) % 2 === 0)) {
    blit(g, S.dino, p.x, p.y - 14, p.facing < 0, false);
  }

  // Bubbles on top of actors.
  for (const b of state.bubbles) drawBubble(g, b);

  // Lightning bolts.
  for (const L of state.lightning) {
    g.strokeStyle = "#fff6c0";
    g.lineWidth = 3;
    g.beginPath();
    let y = L.y;
    for (let x = 0; x <= 960; x += 24) {
      const j = Math.sin(x * 0.35 + t * 60) * 8;
      if (x === 0) g.moveTo(x, y + j); else g.lineTo(x, y + j);
    }
    g.stroke();
    g.strokeStyle = "rgba(255,220,80,0.5)";
    g.lineWidth = 8;
    g.stroke();
  }

  // Particles.
  for (const pt of state.particles) {
    g.globalAlpha = Math.max(0, pt.life / pt.max);
    g.fillStyle = pt.color;
    g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  g.globalAlpha = 1;

  // Floating score popups.
  g.textAlign = "center";
  g.font = "bold 15px monospace";
  for (const pop of state.popups) {
    g.globalAlpha = Math.max(0, pop.life / pop.max);
    g.fillStyle = pop.color;
    g.fillText(String(pop.text), pop.x, pop.y);
  }
  g.globalAlpha = 1;
}

/* ----------------------------------------------------- main draw -- */
function draw(g, state) {
  const level = LEVELS[state.level];
  drawBackground(g, level, state.clock);
  drawPlatforms(g, level, state.front, state.back);
  drawEntities(g, state);
}
