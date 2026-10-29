// NEON RINK - game22
// State, puck physics, rival AI, input, match flow, UI wiring

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);
const W = CFG.W, H = CFG.H;

const KEY_VECTORS = {
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};
const P1_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD"];
const P2_KEYS = ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
const SOLO_KEYS = P1_KEYS.concat(P2_KEYS);

const G = {
  mode: "solo", // solo | versus
  state: "menu", // menu | intro | playing | matchClear | over | win
  paused: false,
  muted: false,
  t: 0,
  rivalIdx: 0,
  rival: null,
  score: 0,
  best: (HighScores.load()[0] || {}).score || 0,
  matchesWon: 0,
  introT: 0,
  clearT: 0,
  shake: 0,
  puck: null,
  posts: [],
  mallets: [],
  goals: { me: 0, them: 0 },
  matchTime: 0,
  overtime: false,
  otCount: 0,
  faceT: 0,
  stallT: 0,
  pendingGoal: 0,
  lastMyGoalT: -99,
  streak: 0,
  lastClack: -9,
  lastPost: -9,
  lastWall: -9,
  lastShove: -9,
  lastMode: "solo",
  popups: [],
  parts: [],
  ripples: [],
  banner: null,
  aim: { x: MIDX, y: CY },
  keys: {},
};

const SCREENS = ["menu", "intro-overlay", "match-clear", "pause-overlay", "over", "win"];

function showScreen(name) {
  for (const id of SCREENS) $(id).style.display = name === id ? "flex" : "none";
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function currentMult() {
  return G.mode === "solo" ? multOf(G.rivalIdx + 1) : 1;
}

function currentRace() {
  return G.mode === "versus" ? CFG.VERSUS_GOALS : RIVALS[G.rivalIdx].race;
}

function currentClock() {
  return G.mode === "versus" ? CFG.VERSUS_TIME : RIVALS[G.rivalIdx].time;
}

// ---------- effects ----------

function addPopup(x, y, txt, color) {
  G.popups.push({ x, y, txt, color, t: 1.5, life: 1.5 });
}

function addPart(x, y, color, size) {
  G.parts.push({
    x, y,
    vx: (Math.random() - 0.5) * 300,
    vy: (Math.random() - 0.5) * 300,
    t: 0.35 + Math.random() * 0.4,
    life: 0.35 + Math.random() * 0.4,
    color,
    size: size || 4,
  });
}

function burst(x, y, color, n, size) {
  for (let i = 0; i < n; i++) addPart(x, y, color, size);
}

function addRipple(x, y, grow, life, color) {
  G.ripples.push({ x, y, r: 4, grow, t: life, life, color });
}

function addScore(pts, x, y, color) {
  G.score += pts;
  if (x !== undefined) addPopup(x, y, "+" + pts, color);
  if (G.score > G.best) G.best = G.score;
}

function setBanner(txt, sub, color, dur) {
  G.banner = { txt, sub, color, t: dur };
}

function clearEffects() {
  G.popups = [];
  G.parts = [];
  G.ripples = [];
  G.banner = null;
}

// ---------- geometry helpers ----------

function zoneX(m) {
  // legal x band for a mallet: its own half, never inside a net
  const lo = CFG.RINK_X0 + m.r;
  const hi = CFG.RINK_X1 - m.r;
  if (m.side < 0) return { lo, hi: Math.min(hi, MIDX - m.r) };
  return { lo: Math.max(lo, MIDX + m.r), hi };
}

function clampZone(m) {
  const zx = zoneX(m);
  m.x = clamp(m.x, zx.lo, zx.hi);
  m.y = clamp(m.y, CFG.RINK_Y0 + m.r, CFG.RINK_Y1 - m.r);
}

function homeX(m) {
  if (m.side < 0) return MIDX - 150;
  if (m.role === "guard") return CFG.RINK_X1 - (G.rival ? G.rival.depth : 66);
  return MIDX + 150;
}

function makeMallet(side, r, col, role, keys) {
  const m = {
    side, r, col, role, keys,
    x: homeX({ side, role }), y: CY,
    vx: 0, vy: 0, curvx: 0, curvy: 0, dvx: 0, dvy: 0,
    aim: { x: MIDX, y: CY },
  };
  m.mouseDriven = side < 0; // the left mallet answers to the pointer unless keys take over
  return m;
}

// ---------- rink setup ----------

function setupMatch(idx) {
  G.rivalIdx = idx;
  G.rival = G.mode === "versus" ? null : RIVALS[idx];
  G.goals = { me: 0, them: 0 };
  G.matchTime = currentClock();
  G.overtime = false;
  G.otCount = 0;
  G.streak = 0;
  G.lastMyGoalT = -99;
  G.faceT = 0;
  G.pendingGoal = 0;
  G.stallT = 0;
  clearEffects();

  G.puck = { x: MIDX, y: CY, vx: 0, vy: 0, r: CFG.PUCK_R, spin: 0, shot: 0, trail: [] };

  G.posts = [];
  const mTop = CY - HALF_MOUTH;
  const mBot = CY + HALF_MOUTH;
  for (const gx of [CFG.RINK_X0, CFG.RINK_X1]) {
    for (const gy of [mTop, mBot]) G.posts.push({ x: gx, y: gy, r: CFG.POST_R });
  }

  const pr = CFG.MALLET_R;
  G.mallets = [];
  if (G.mode === "solo") {
    G.mallets.push(makeMallet(-1, pr, "#4dd8ff", "player", SOLO_KEYS));
  } else {
    G.mallets.push(makeMallet(-1, pr, "#4dd8ff", "player", P1_KEYS));
    G.mallets.push(makeMallet(1, pr, "#ff4d88", "player", P2_KEYS));
  }
  if (!G.rival) return;

  const scale = G.rival.size || 1;
  const rr = pr * scale;
  if (G.rival.mallets >= 2) {
    G.mallets.push(makeMallet(1, rr, "#ff4d88", "guard", []));
    G.mallets.push(makeMallet(1, rr, "#ff8d5d", "strike", []));
  } else {
    G.mallets.push(makeMallet(1, rr, "#ff4d88", "strike", []));
  }
}

function faceoff(seconds, side) {
  G.faceT = seconds;
  G.stallT = 0;
  if (G.puck) {
    G.puck.x = MIDX + side * 96;
    G.puck.y = CY;
    G.puck.vx = 0;
    G.puck.vy = 0;
    G.puck.trail = [];
    G.puck.shot = 0;
  }
  for (const m of G.mallets) {
    m.x = homeX(m);
    m.y = CY;
    m.curvx = 0;
    m.curvy = 0;
    m.dvx = 0;
    m.dvy = 0;
    m.vx = 0;
    m.vy = 0;
  }
  SFX.whistle();
}

// ---------- match flow ----------

function startIntro() {
  G.state = "intro";
  G.introT = 2.6;
  if (G.mode === "versus") {
    $("intro-title").textContent = "DUEL";
    $("intro-name").textContent = "FIRST TO " + CFG.VERSUS_GOALS;
    $("intro-quirks").textContent = "P1 WASD (LEFT NET) · P2 ARROWS (RIGHT NET)";
  } else {
    const R = RIVALS[G.rivalIdx];
    $("intro-title").textContent = "RIVAL " + (G.rivalIdx + 1) + " / " + RIVALS.length;
    $("intro-name").textContent = R.name;
    $("intro-quirks").textContent = quirksOf(R);
  }
  showScreen("intro-overlay");
}

function beginPlaying() {
  G.state = "playing";
  showScreen(null);
  Music.play(G.rival && G.rival.boss ? "boss" : "gameplay");
  faceoff(1.2, 0);
  const R = G.rival;
  if (R && R.boss) setBanner(R.name, "BOSS MATCH", "#ff4d88", 2.4);
}

function startMatch(idx) {
  setupMatch(idx);
  startIntro();
}

function scoreGoal(side) {
  const p = G.puck;
  const mouthX = side > 0 ? CFG.RINK_X1 : CFG.RINK_X0;
  const mult = currentMult();

  if (side > 0) G.goals.me++;
  else G.goals.them++;

  burst(mouthX, CY, side > 0 ? "#ff4d88" : "#4dd8ff", 26, 5);
  burst(mouthX, CY, "#ffd44d", 14, 4);
  G.shake = 1.1;
  addRipple(mouthX, CY, 130, 0.8, side > 0 ? "#ff4d88" : "#4dd8ff");

  if (side > 0) {
    SFX.goalMe();
    addScore(CFG.GOAL_BASE * mult, MIDX, CY - 40, "#ffd44d");
    addPopup(mouthX - 40, CY - 26, "GOAL!", "#ffd44d");
    // ripper bonus — the harder the last strike, the more it is worth
    const shot = p ? p.shot : 0;
    if (shot > 300) {
      const pts = Math.floor(shot / 100) * CFG.SHOT_BONUS * mult;
      addScore(pts, mouthX - 30, CY + 26, "#4dd8ff");
      if (shot > 700) addPopup(mouthX - 70, CY + 44, "RIPPER", "#4dd8ff");
    }
    // rally bonus — goals inside RAPID_WINDOW keep the streak
    if (G.t - G.lastMyGoalT <= CFG.RAPID_WINDOW) {
      G.streak++;
      const pts = CFG.RAPID_BONUS * G.streak * mult;
      addScore(pts, MIDX, CY + 40, "#3dff8f");
      addPopup(MIDX, CY - 64, "RALLY ×" + G.streak, "#3dff8f");
      SFX.rapid();
    } else {
      G.streak = 0;
    }
    G.lastMyGoalT = G.t;
  } else {
    SFX.goalThem();
    addPopup(mouthX + 40, CY - 26, side > 0 ? "GOAL!" : "THEY SCORE", "#ff5d4d");
  }

  // golden goal ends the match on any goal
  if (G.overtime) {
    endMatch(side > 0);
    return;
  }
  if (G.goals.me >= currentRace()) { endMatch(true); return; }
  if (G.goals.them >= currentRace()) { endMatch(false); return; }

  faceoff(1.2, side); // the side that was caught scores serves toward the other half
}

function endMatch(won) {
  if (won) {
    $("match-title").textContent = G.mode === "versus" ? "P1 WINS THE DUEL" : "MATCH WON";
    $("next-note").textContent =
      G.mode === "solo" && G.rivalIdx + 1 < RIVALS.length
        ? "NEXT UP: " + RIVALS[G.rivalIdx + 1].name
        : "";
    if (G.mode === "solo") {
      const mult = currentMult();
      const margin = (G.goals.me - G.goals.them) * CFG.MARGIN_BONUS * mult;
      const timeLeft = Math.floor(G.matchTime / 5) * CFG.TIME_BONUS * mult;
      const shutout = G.goals.them === 0 ? CFG.SHUTOUT_BONUS * mult : 0;
      const rows = [];
      if (margin) rows.push(["GOAL MARGIN ×" + mult, margin]);
      if (timeLeft) rows.push(["SECONDS LEFT ×" + mult, timeLeft]);
      if (shutout) rows.push(["SHUTOUT ×" + mult, shutout]);
      addScore(margin + timeLeft + shutout);
      showBonusList(rows);
      SFX.matchClear();
    }
    G.matchesWon++;
    G.state = "matchClear";
    G.clearT = 3.2;
    showScreen("match-clear");
  } else {
    gameOver();
  }
}

function startOvertime() {
  G.overtime = true;
  G.otCount++;
  G.matchTime = CFG.OVERTIME;
  setBanner("GOLDEN GOAL", "next goal takes the ring", "#ffd44d", 2.6);
  SFX.warn();
  addPopup(MIDX, CY - 50, "OVERTIME", "#ffd44d");
  faceoff(1.4, 0);
}

function showBonusList(rows) {
  const el = $("bonus-list");
  el.innerHTML = "";
  for (const [label, pts] of rows) {
    const row = document.createElement("div");
    row.className = "row";
    const l = document.createElement("span");
    l.textContent = label;
    const p = document.createElement("span");
    p.className = "pts";
    p.textContent = "+" + pts;
    row.appendChild(l);
    row.appendChild(p);
    el.appendChild(row);
  }
}

function gameOver() {
  G.state = "over";
  SFX.over();
  Music.play("menu");
  const R = G.rival;
  $("over-final").textContent = G.score;
  const title = $("over-title");
  const tie = G.goals.me === G.goals.them;
  if (G.mode === "versus") {
    title.textContent = tie ? "RING SPLIT" : "P" + (G.goals.me > G.goals.them ? "1" : "2") + " TAKES THE RING";
    $("over-blurb").textContent = tie
      ? "Two hours of scoreless ice later, nobody broke the ring. Call it again."
      : "The duel went the other way — the ring is not yours.";
  } else {
    title.textContent = tie ? "NO GOLDEN GOAL" : (R ? R.name : "THE RIVAL") + " TAKES THE RING";
    $("over-blurb").textContent = tie
      ? "Two scoreless overtime periods — the rival keeps the ring."
      : "The rival held the ring longer. The season ends here — the rink lights go down.";
  }
  renderScoreList("over-list");
  showScoreForm("over");
  showScreen("over");
}

function winSeason() {
  G.state = "win";
  addScore(CFG.WIN_BONUS, MIDX, CY, "#ffd44d");
  SFX.win();
  Music.play("menu");
  $("win-title").textContent = "UNDEFEATED CHAMPION";
  $("win-blurb").textContent = "Nine rivals beaten without a single loss. The league is yours, the rink is quiet.";
  $("win-final").textContent = G.score;
  renderScoreList("win-list");
  showScoreForm("win");
  showScreen("win");
}

function nextMatchOrWin() {
  if (G.mode === "versus") {
    // versus duel ends on the duel screen
    G.state = "win";
    SFX.win();
    Music.play("menu");
    $("win-title").textContent = "P" + (G.goals.me > G.goals.them ? "1" : "2") + " WINS THE DUEL";
    $("win-blurb").textContent = "One keyboard, two players — the ring stays on the ice.";
    $("win-final").textContent = "0";
    $("win-score-line").textContent = "Final: P1 " + G.goals.me + " — " + G.goals.them + " P2";
    renderScoreList("win-list");
    showScoreForm("win");
    showScreen("win");
    return;
  }
  if (G.rivalIdx + 1 >= RIVALS.length) winSeason();
  else startMatch(G.rivalIdx + 1);
}

// ---------- mallets ----------

function updateHumanMallet(m, dt) {
  let ix = 0, iy = 0;
  for (const code of m.keys) {
    const v = KEY_VECTORS[code];
    if (v && G.keys[code]) { ix += v.x; iy += v.y; }
  }
  const held = ix !== 0 || iy !== 0;
  if (held) m.mouseDriven = false;

  if (held) {
    const len = Math.hypot(ix, iy);
    m.dvx = ix / len * CFG.P_SPEED;
    m.dvy = iy / len * CFG.P_SPEED;
  } else if (m.mouseDriven) {
    const dx = m.aim.x - m.x;
    const dy = m.aim.y - m.y;
    const d = Math.hypot(dx, dy);
    if (d > 1.5) {
      m.dvx = dx / d * CFG.P_SPEED;
      m.dvy = dy / d * CFG.P_SPEED;
    } else {
      m.dvx = 0;
      m.dvy = 0;
    }
  } else {
    m.dvx = 0;
    m.dvy = 0;
  }

  const px = m.x;
  const py = m.y;
  const k = 1 - Math.pow(CFG.P_STEER, dt);
  m.curvx += (m.dvx - m.curvx) * k;
  m.curvy += (m.dvy - m.curvy) * k;
  m.x += m.curvx * dt;
  m.y += m.curvy * dt;
  clampZone(m);
  if (dt > 0) {
    m.vx = (m.x - px) / dt;
    m.vy = (m.y - py) / dt;
  }
}

function guardSpot(m, R) {
  const p = G.puck;
  const lead = 0.16 * (1 - Math.min(1, R.react));
  const px = p.x + p.vx * lead;
  const py = p.y + p.vy * lead;
  const ownX = m.side > 0 ? CFG.RINK_X1 : CFG.RINK_X0;
  const gx = m.side > 0 ? ownX - R.depth : ownX + R.depth;
  const denom = ownX - px;
  let gy;
  if (Math.abs(denom) > 1) {
    const t = (gx - px) / denom;
    gy = py + (CY - py) * clamp(t, -1.6, 1.6);
  } else {
    gy = py;
  }
  gy += (Math.random() - 0.5) * (26 + R.error * 240);
  return { x: gx, y: clamp(gy, CY - HALF_MOUTH - 34, CY + HALF_MOUTH + 34) };
}

function strikeSpot(m, R) {
  const p = G.puck;
  const foeX = m.side > 0 ? CFG.RINK_X0 : CFG.RINK_X1;
  const px = p.x + p.vx * 0.1;
  const py = p.y + p.vy * 0.1;
  let dx = px - foeX;
  let dy = py - CY;
  const d = Math.hypot(dx, dy) || 1;
  dx /= d;
  dy /= d;
  const err = (Math.random() - 0.5) * 2 * R.error;
  const cos = Math.cos(err);
  const sin = Math.sin(err);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  const off = m.r + CFG.PUCK_R + 18 + Math.random() * 14;
  return { x: px + rx * off, y: py + ry * off };
}

function updateAIMallet(m, R, dt) {
  m.reactT = (m.reactT || 0) - dt;
  if (m.reactT <= 0) {
    m.reactT = R.react * (0.75 + Math.random() * 0.5);
    const p = G.puck;
    const inOwnHalf = m.side > 0 ? p.x > MIDX - 10 : p.x < MIDX + 10;
    const near = Math.hypot(p.x - m.x, p.y - m.y) < 190;
    const wantStrike = m.role === "strike" && (inOwnHalf || near);
    m.tgt = wantStrike ? strikeSpot(m, R) : guardSpot(m, R);
  }
  const t = m.tgt || { x: m.x, y: m.y };
  const dx = t.x - m.x;
  const dy = t.y - m.y;
  const d = Math.hypot(dx, dy);
  if (d > 3) {
    const sp = R.speed * clamp(d / 34, 0.25, 1);
    m.dvx = dx / d * sp;
    m.dvy = dy / d * sp;
  } else {
    m.dvx = 0;
    m.dvy = 0;
  }
  const px = m.x;
  const py = m.y;
  const k = 1 - Math.pow(CFG.AI_STEER, dt);
  m.curvx += (m.dvx - m.curvx) * k;
  m.curvy += (m.dvy - m.curvy) * k;
  m.x += m.curvx * dt;
  m.y += m.curvy * dt;
  clampZone(m);
  if (dt > 0) {
    m.vx = (m.x - px) / dt;
    m.vy = (m.y - py) / dt;
  }
}

function updateMallets(dt) {
  for (const m of G.mallets) {
    if (m.role === "player") updateHumanMallet(m, dt);
    else updateAIMallet(m, G.rival, dt);
  }
  separateMallets();
}

function separateMallets() {
  for (let i = 0; i < G.mallets.length; i++) {
    for (let j = i + 1; j < G.mallets.length; j++) {
      const a = G.mallets[i];
      const b = G.mallets[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + b.r;
      if (d >= min || d < 0.0001) continue;
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      clampZone(a);
      clampZone(b);
      if (G.t - G.lastShove > 0.12) {
        G.lastShove = G.t;
        SFX.shove();
      }
    }
  }
}

// ---------- puck ----------

function driftVector() {
  const R = G.rival;
  if (!R || !R.drift) return { x: 0, y: 0 };
  const sign = R.driftFlip ? ((Math.floor(G.t / R.driftFlip) % 2) ? -1 : 1) : 1;
  return { x: R.drift.x * sign, y: R.drift.y * sign };
}

function puckStep(dt) {
  const p = G.puck;
  if (!p || G.faceT > 0) return;
  const R = G.rival;

  // ice current
  if (R && R.drift) {
    const dv = driftVector();
    p.vx += dv.x * dt;
    p.vy += dv.y * dt;
  }

  // centre tractor
  if (R && R.vortex) {
    const dx = MIDX - p.x;
    const dy = CY - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      p.x += dx / d * R.vortex * dt;
      p.y += dy / d * R.vortex * dt;
    }
  }

  // friction — how much speed the ice keeps per second
  const slick = R && R.slick ? R.slick : 1;
  const retain = Math.min(0.94, CFG.PUCK_FRICTION * slick);
  const f = Math.pow(retain, dt);
  p.vx *= f;
  p.vy *= f;

  const travel = Math.hypot(p.vx, p.vy) * dt;
  const steps = Math.min(CFG.MAX_SUBSTEPS, Math.max(1, Math.ceil(travel / CFG.STEP_PX)));
  const sdt = dt / steps;
  for (let i = 0; i < steps; i++) {
    p.x += p.vx * sdt;
    p.y += p.vy * sdt;
    puckMallets(p);
    if (G.pendingGoal) return;
    puckPosts(p);
    if (G.pendingGoal) return;
    puckWalls(p);
    if (G.pendingGoal) return;
    clampPuckBounds(p);
  }

  // trail + spin dressing
  const sp = Math.hypot(p.vx, p.vy);
  p.spin += (sp / 240) * dt * 9;
  p.trail.push({ x: p.x, y: p.y, a: Math.min(1, sp / 520) });
  if (p.trail.length > 16) p.trail.shift();
  for (const s of p.trail) s.a *= Math.pow(0.2, dt);
}

function puckMallets(p) {
  for (const m of G.mallets) {
    const dx = p.x - m.x;
    const dy = p.y - m.y;
    const d = Math.hypot(dx, dy);
    const min = p.r + m.r;
    if (d >= min) continue;
    let nx;
    let ny;
    if (d > 0.0001) {
      nx = dx / d;
      ny = dy / d;
    } else {
      const l = Math.hypot(p.vx, p.vy);
      if (l > 0.001) {
        nx = -p.vx / l;
        ny = -p.vy / l;
      } else {
        nx = m.side > 0 ? -1 : 1;
        ny = 0;
      }
    }
    p.x = m.x + nx * min;
    p.y = m.y + ny * min;

    // puck velocity relative to the mallet, mirrored about the contact normal
    const push = CFG.MALLET_PUSH;
    let rx = p.vx - m.vx * push;
    let ry = p.vy - m.vy * push;
    const dot = rx * nx + ry * ny;
    if (dot < 0) {
      rx -= 2 * dot * nx;
      ry -= 2 * dot * ny;
    } else {
      rx += nx * 120;
      ry += ny * 120;
    }
    const mSpeed = Math.hypot(m.vx, m.vy);
    const boost = 1 + Math.min(0.5, mSpeed / 1300);
    p.vx = (rx + m.vx * push) * boost;
    p.vy = (ry + m.vy * push) * boost;

    let sp = Math.hypot(p.vx, p.vy);
    if (sp < 240) {
      p.vx = nx * 240;
      p.vy = ny * 240;
      sp = 240;
    }
    if (sp > CFG.PUCK_MAX_SPEED) {
      p.vx *= CFG.PUCK_MAX_SPEED / sp;
      p.vy *= CFG.PUCK_MAX_SPEED / sp;
      sp = CFG.PUCK_MAX_SPEED;
    }
    p.shot = sp;

    const hx = m.x + nx * (m.r - 2);
    const hy = m.y + ny * (m.r - 2);
    impact(hx, hy, m.role === "player" ? "#9de8ff" : "#ffb0c8", mSpeed + sp * 0.4);
    if (G.t - G.lastClack > 0.05) {
      G.lastClack = G.t;
      SFX.clack(mSpeed + sp * 0.4);
    }
    addRipple(hx, hy, 22 + sp * 0.04, 0.35, "#ffd44d");
  }
}

function puckPosts(p) {
  for (const q of G.posts) {
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    const d = Math.hypot(dx, dy);
    const min = p.r + q.r;
    if (d >= min) continue;
    const nx = d > 0.0001 ? dx / d : 1;
    const ny = d > 0.0001 ? dy / d : 0;
    p.x = q.x + nx * min;
    p.y = q.y + ny * min;
    const dot = p.vx * nx + p.vy * ny;
    if (dot < 0) {
      p.vx = (p.vx - 2 * dot * nx) * CFG.POST_BOUNCE;
      p.vy = (p.vy - 2 * dot * ny) * CFG.POST_BOUNCE;
    }
    if (G.t - G.lastPost > 0.09) {
      G.lastPost = G.t;
      SFX.post();
    }
    addRipple(q.x, q.y, 26, 0.3, "#e8e4f2");
  }
}

function puckWalls(p) {
  const x0 = CFG.RINK_X0;
  const x1 = CFG.RINK_X1;
  const y0 = CFG.RINK_Y0;
  const y1 = CFG.RINK_Y1;
  const r = p.r;
  const inMouth = Math.abs(p.y - CY) < HALF_MOUTH;
  const speed = Math.hypot(p.vx, p.vy);
  let hit = false;

  if (p.y - r < y0) {
    p.y = y0 + r;
    p.vy = Math.abs(p.vy) * CFG.WALL_BOUNCE;
    hit = true;
  } else if (p.y + r > y1) {
    p.y = y1 - r;
    p.vy = -Math.abs(p.vy) * CFG.WALL_BOUNCE;
    hit = true;
  }

  // left side: wall, or the pocket behind it
  if (p.x - r < x0) {
    if (inMouth) {
      if (p.x < x0 - CFG.GOAL_LINE) {
        G.pendingGoal = -1;
        return;
      }
      if (p.x - r < x0 - CFG.GOAL_DEPTH) {
        p.x = x0 - CFG.GOAL_DEPTH + r;
        p.vx = Math.abs(p.vx) * CFG.WALL_BOUNCE;
        hit = true;
      }
      const top = CY - HALF_MOUTH + r;
      const bot = CY + HALF_MOUTH - r;
      if (p.y < top) {
        p.y = top;
        p.vy = Math.abs(p.vy) * CFG.WALL_BOUNCE;
      } else if (p.y > bot) {
        p.y = bot;
        p.vy = -Math.abs(p.vy) * CFG.WALL_BOUNCE;
      }
    } else {
      p.x = x0 + r;
      p.vx = Math.abs(p.vx) * CFG.WALL_BOUNCE;
      hit = true;
    }
  }

  // right side
  if (p.x + r > x1) {
    if (inMouth) {
      if (p.x > x1 + CFG.GOAL_LINE) {
        G.pendingGoal = 1;
        return;
      }
      if (p.x + r > x1 + CFG.GOAL_DEPTH) {
        p.x = x1 + CFG.GOAL_DEPTH - r;
        p.vx = -Math.abs(p.vx) * CFG.WALL_BOUNCE;
        hit = true;
      }
      const top = CY - HALF_MOUTH + r;
      const bot = CY + HALF_MOUTH - r;
      if (p.y < top) {
        p.y = top;
        p.vy = Math.abs(p.vy) * CFG.WALL_BOUNCE;
      } else if (p.y > bot) {
        p.y = bot;
        p.vy = -Math.abs(p.vy) * CFG.WALL_BOUNCE;
      }
    } else {
      p.x = x1 - r;
      p.vx = -Math.abs(p.vx) * CFG.WALL_BOUNCE;
      hit = true;
    }
  }

  if (hit && G.t - G.lastWall > 0.04) {
    G.lastWall = G.t;
    SFX.wall(speed);
    addRipple(p.x, p.y, 20 + speed * 0.03, 0.3, "#9de8ff");
    G.shake = Math.max(G.shake, Math.min(0.5, speed / 2200));
  }
}

function clampPuckBounds(p) {
  const inMouth = Math.abs(p.y - CY) < HALF_MOUTH;
  const loX = inMouth ? CFG.RINK_X0 - CFG.GOAL_DEPTH + p.r : CFG.RINK_X0 + p.r;
  const hiX = inMouth ? CFG.RINK_X1 + CFG.GOAL_DEPTH - p.r : CFG.RINK_X1 - p.r;
  p.x = clamp(p.x, loX, hiX);
  p.y = clamp(p.y, CFG.RINK_Y0 + p.r, CFG.RINK_Y1 - p.r);
}

function impact(x, y, color, power) {
  const k = clamp(power / 1100, 0, 1);
  G.shake = Math.max(G.shake, k * 0.5);
  if (k > 0.2) burst(x, y, color, Math.round(2 + k * 12), 3);
}

function stallCheck(dt) {
  const p = G.puck;
  if (!p || G.faceT > 0) return;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp < CFG.PUCK_MIN_SPEED) G.stallT += dt;
  else G.stallT = 0;
  if (G.stallT >= CFG.STALL_LIMIT) {
    G.stallT = 0;
    addPopup(MIDX, CY - 40, "REPLAY · CENTRE ICE", "#8b83a8");
    SFX.warn();
    faceoff(1.2, 0);
  }
}

// ---------- update ----------

function update(dt) {
  G.t += dt;
  G.shake = Math.max(0, G.shake - dt * 2);
  if (G.banner) G.banner.t = Math.max(0, G.banner.t - dt);

  if (G.paused) return;

  if (G.state === "intro") {
    G.introT -= dt;
    $("intro-count").textContent = G.introT > 0.8 ? String(Math.max(1, Math.ceil(G.introT - 0.8))) : "GO!";
    if (G.introT <= 0) beginPlaying();
    return;
  }

  if (G.state === "matchClear") {
    G.clearT -= dt;
    if (G.clearT <= 0) nextMatchOrWin();
    return;
  }

  if (G.state !== "playing") return;

  if (G.faceT > 0) {
    G.faceT = Math.max(0, G.faceT - dt);
    if (G.faceT === 0) SFX.whistle();
    return;
  }

  updateClock(dt);
  if (G.state !== "playing") return;

  updateMallets(dt);
  puckStep(dt);
  if (G.pendingGoal) {
    const side = G.pendingGoal;
    G.pendingGoal = 0;
    scoreGoal(side);
    if (G.state !== "playing") return;
  }
  stallCheck(dt);
}

function updateClock(dt) {
  const before = G.matchTime;
  G.matchTime -= dt;
  if (before > CFG.WARN_AT && G.matchTime <= CFG.WARN_AT) {
    setBanner("FINAL WARNING", "clock running out", "#ff5d4d", 2.2);
    SFX.warn();
  }
  if (G.matchTime > 0) return;

  G.matchTime = 0;
  if (G.goals.me !== G.goals.them) {
    endMatch(G.goals.me > G.goals.them);
  } else if (!G.overtime) {
    startOvertime();
  } else if (G.otCount >= 2) {
    // two scoreless extra periods: the ring is split, the season gives it up
    setBanner("TIME OUT", "no golden goal", "#ff5d4d", 2.2);
    SFX.warn();
    gameOver();
  } else {
    // still tied in the extra period — replay it
    setBanner("STILL TIED", "golden goal again", "#ffd44d", 2.2);
    SFX.warn();
    G.otCount++;
    G.matchTime = CFG.OVERTIME;
  }
}

function updateEffects(dt) {
  for (const p of G.popups) {
    p.t -= dt;
    p.y -= 12 * dt;
  }
  G.popups = G.popups.filter((p) => p.t > 0);
  for (const p of G.parts) {
    p.t -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.2, dt);
    p.vy *= Math.pow(0.2, dt);
  }
  G.parts = G.parts.filter((p) => p.t > 0);
  for (const rp of G.ripples) rp.t -= dt;
  G.ripples = G.ripples.filter((rp) => rp.t > 0);
}

let lastTime = 0;
function gameLoop(time) {
  const dt = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  update(dt);
  updateEffects(dt);
  Render.draw();
  updateHUD();
  requestAnimationFrame(gameLoop);
}

// ---------- HUD / UI ----------

function fmtClock(s) {
  const v = Math.max(0, Math.ceil(s));
  const mm = Math.floor(v / 60);
  const ss = v % 60;
  return mm + ":" + (ss < 10 ? "0" : "") + ss;
}

function updateHUD() {
  $("hud-score").textContent = G.score;
  $("hud-best").textContent = G.best;
  $("hud-rival").textContent =
    G.state === "menu"
      ? "—"
      : G.mode === "versus"
        ? "DUEL"
        : G.rivalIdx + 1 + " / " + RIVALS.length;
  $("hud-goals-label").textContent = G.mode === "versus" ? "P1 · P2" : "YOU · RIVAL";
  $("hud-goals").textContent = G.goals.me + " · " + G.goals.them;
  $("hud-time").textContent = (G.overtime ? "OT " : "") + fmtClock(G.matchTime);
}

function renderScoreList(elId) {
  const el = $(elId);
  el.innerHTML = "";
  const list = HighScores.load();
  if (!list.length) {
    const li = document.createElement("li");
    li.innerHTML = "<span>no scores yet</span>";
    el.appendChild(li);
    return;
  }
  for (const s of list) {
    const li = document.createElement("li");
    li.innerHTML = "<span>" + s.name + "</span><span>" + s.score + "</span>";
    el.appendChild(li);
  }
}

function showScoreForm(which) {
  const form = $(which === "win" ? "win-entry" : "score-entry");
  form.style.display = HighScores.qualifies(G.score) ? "flex" : "none";
}

function wireScoreForm(formId, inputId) {
  $(formId).addEventListener("submit", (e) => {
    e.preventDefault();
    let name = $(inputId).value.trim().toUpperCase().slice(0, 3);
    if (!name) name = "AAA";
    HighScores.add(name, G.score);
    $(formId).style.display = "none";
    renderScoreList(formId === "win-entry" ? "win-list" : "over-list");
    renderScoreList("menu-list");
    SFX.click();
  });
}

function startGame(mode) {
  G.mode = mode;
  G.lastMode = mode;
  G.score = 0;
  G.matchesWon = 0;
  G.paused = false;
  G.overtime = false;
  Audio.init();
  setupMatch(0);
  startMatch(0);
}

function toMenu() {
  G.state = "menu";
  G.paused = false;
  G.overtime = false;
  G.matchTime = 0;
  clearEffects();
  Music.play("menu");
  renderScoreList("menu-list");
  showScreen("menu");
}

function togglePause() {
  if (G.state !== "playing" && G.state !== "intro") return;
  G.paused = !G.paused;
  if (G.paused) {
    showScreen("pause-overlay");
    Music.pause();
    SFX.pause();
  } else {
    showScreen(G.state === "intro" ? "intro-overlay" : null);
    if (G.rival) Music.play(G.rival.boss ? "boss" : "gameplay");
  }
}

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

function canvasPos(ev) {
  const r = document.getElementById("game-canvas").getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) / r.width * W,
    y: (ev.clientY - r.top) / r.height * H,
  };
}

function setupInput() {
  document.addEventListener("pointermove", (e) => {
    G.aim = canvasPos(e);
    const m = G.mallets[0];
    if (m) {
      m.aim = G.aim;
      m.mouseDriven = true;
    }
  });

  document.addEventListener("keydown", (e) => {
    const typing = document.activeElement && document.activeElement.tagName === "INPUT";
    if (typing) return;
    if (e.code === "KeyP" || e.code === "Escape") {
      togglePause();
      return;
    }
    if (e.code === "KeyM") {
      toggleMute();
      return;
    }
    G.keys[e.code] = true;
    for (const m of G.mallets) if (m.keys.indexOf(e.code) >= 0) m.mouseDriven = false;
  });

  document.addEventListener("keyup", (e) => {
    G.keys[e.code] = false;
  });

  $("start-btn").addEventListener("click", () => {
    SFX.click();
    startGame("solo");
  });
  $("start2-btn").addEventListener("click", () => {
    SFX.click();
    startGame("versus");
  });
  $("retry-btn").addEventListener("click", () => {
    SFX.click();
    startGame(G.lastMode || "solo");
  });
  $("win-retry").addEventListener("click", () => {
    SFX.click();
    startGame(G.lastMode || "solo");
  });
  $("resume-btn").addEventListener("click", () => {
    SFX.click();
    togglePause();
  });
  $("menu-btn").addEventListener("click", () => {
    SFX.click();
    toMenu();
  });
  $("menu-btn-over").addEventListener("click", () => {
    SFX.click();
    toMenu();
  });
  $("menu-btn-win").addEventListener("click", () => {
    SFX.click();
    toMenu();
  });
  $("mute-btn").addEventListener("click", toggleMute);

  wireScoreForm("score-entry", "score-name");
  wireScoreForm("win-entry", "win-name");
}

function init() {
  G.lastMode = "solo";
  Render.init();
  setupInput();
  setupMatch(0); // so the menu shows a dressed rink behind it
  renderScoreList("menu-list");
  showScreen("menu");
  Music.play("menu"); // retries on the first gesture if autoplay is blocked
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

init();
