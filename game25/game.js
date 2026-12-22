/* ============================================================================
 * NEON BEAT — main game logic: state machine, input, judgement, scoring,
 * song flow and UI wiring.
 *
 * States: menu | select | playing | paused | results | fail
 * "playing" includes the count-in (Music.songTime() < 0), which satisfies the
 * level-flow rule: every track starts with an intro countdown, the chart is
 * generated on entry, and all entity arrays are reset per track.
 * ==========================================================================*/
"use strict";

/* ----------------------------------------------------------------- helpers */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]
  ));
}

/* ------------------------------------------------------------------ state -- */
const G = {
  state: "menu",
  song: null,
  songIndex: 0,
  notes: [],            // chart for the current song (from buildChart)
  missCursor: 0,        // first not-yet-auto-missed note index
  score: 0,
  combo: 0,
  maxCombo: 0,
  counts: { perfect: 0, great: 0, good: 0, miss: 0, empty: 0 },
  health: CFG.HEALTH_START,
  laneFlash: [0, 0, 0, 0],
  lanePress: [false, false, false, false],
  particles: [],
  rings: [],
  floaters: [],
  comboPulse: 0,
  result: null,
};

/* ------------------------------------------------------------- effects -- */
function spawnFloater(text, x, y, color, size) {
  G.floaters.push({ text, x, y, color, size: size || 24, life: 0.7, maxLife: 0.7 });
}

function spawnHitEffects(x, y, color, result) {
  const n = result === "perfect" ? 14 : 8;
  for (let i = 0; i < n; i++) {
    const ang = rand(0, Math.PI * 2);
    const sp = rand(60, result === "perfect" ? 260 : 160);
    const life = rand(0.25, 0.5);
    G.particles.push({
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 60,
      size: rand(2, 5),
      color,
      life, maxLife: life,
    });
  }
  G.rings.push({
    x, y, r: 10,
    maxR: result === "perfect" ? 60 : 40,
    life: 0.3, maxLife: 0.3, color,
  });
}

function updateEffects(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 220 * dt;
    p.life -= dt;
    if (p.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.rings.length - 1; i >= 0; i--) {
    const r = G.rings[i];
    r.life -= dt;
    if (r.life <= 0) G.rings.splice(i, 1);
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i];
    f.y -= 40 * dt;
    f.life -= dt;
    if (f.life <= 0) G.floaters.splice(i, 1);
  }
}

/* ------------------------------------------------------------ judgement -- */
function applyJudgement(note, result, delta) {
  note.judged = true;
  note.result = result;
  note.hitDelta = delta;
  G.counts[result]++;

  if (result === "miss") {
    G.combo = 0;
  } else {
    G.combo++;
    if (G.combo > G.maxCombo) G.maxCombo = G.combo;
    G.comboPulse = 1;
  }

  const mult = result === "miss" ? 1 : comboMultiplier(G.combo);
  G.score += Math.round(JUDGE_POINTS[result] * mult);

  const dHealth = HEALTH_DELTA[result] * (result === "miss" ? G.song.drain : 1);
  G.health = clamp(G.health + dHealth, 0, CFG.HEALTH_MAX);

  const cx = CFG.LANE_X[note.lane] + CFG.LANE_W / 2;
  G.laneFlash[note.lane] = 1;
  if (result === "miss") {
    Audio.sfx().miss();
    spawnFloater("MISS", CFG.W / 2, 430, JUDGE_COLORS.miss, 26);
  } else {
    Audio.sfx().hit(note.lane);
    spawnFloater(result.toUpperCase(), CFG.W / 2, 430,
      JUDGE_COLORS[result], result === "perfect" ? 30 : 24);
    spawnHitEffects(cx, CFG.HIT_Y, LANE_COLORS[note.lane], result);
  }

  if (G.health <= 0 && G.state === "playing") failSong();
}

// Player pressed a lane: judge the closest unjudged note in that lane that
// lies inside the good window. A press with no note in the window is a GHOST
// TAP (rule 22): it breaks the combo, drains HP and counts against accuracy —
// otherwise mashing all four keys clears every chart blind (rate alone puts a
// press inside every note's window). Presses during the count-in (t < 0) or
// once every note is judged stay free.
function hitLane(lane) {
  if (G.state !== "playing" || !G.song) return;
  G.laneFlash[lane] = 1;
  const t = Music.songTime();
  let best = null, bestDelta = 0;
  for (const n of G.notes) {
    if (n.judged || n.lane !== lane) continue;
    const d = t - n.time;
    if (Math.abs(d) > CFG.WIN_GOOD) continue;
    if (!best || Math.abs(d) < Math.abs(bestDelta)) { best = n; bestDelta = d; }
  }
  if (!best) {
    if (t >= 0 && G.notes.some((n) => !n.judged)) ghostTap(lane);
    else Audio.sfx().empty();
    return;
  }
  applyJudgement(best, judgeTiming(bestDelta), bestDelta);
}

// Anti-mash penalty for an empty press (rule 22). HP drain scales with the
// track's drain like misses do, so easy tracks stay forgiving.
function ghostTap(lane) {
  G.counts.empty++;
  G.combo = 0;
  G.health = clamp(G.health - CFG.GHOST_HP * G.song.drain, 0, CFG.HEALTH_MAX);
  Audio.sfx().empty();
  const cx = CFG.LANE_X[lane] + CFG.LANE_W / 2;
  spawnFloater("×", cx, CFG.HIT_Y - 46, "rgba(160, 170, 200, 0.95)", 22);
  if (G.health <= 0 && G.state === "playing") failSong();
}

/* ------------------------------------------------------------ song flow -- */
function startSong(index) {
  if (index < 0 || index >= SONGS.length) return;
  if (!BestScores.isUnlocked(index)) return;
  Audio.init();
  const song = SONGS[index];

  G.song = song;
  G.songIndex = index;
  G.notes = buildChart(song);
  G.missCursor = 0;
  G.score = 0;
  G.combo = 0;
  G.maxCombo = 0;
  G.counts = { perfect: 0, great: 0, good: 0, miss: 0, empty: 0 };
  G.health = CFG.HEALTH_START;
  G.laneFlash = [0, 0, 0, 0];
  G.lanePress = [false, false, false, false];
  G.particles = [];
  G.rings = [];
  G.floaters = [];
  G.comboPulse = 0;
  G.result = null;
  G.state = "playing";

  hideOverlays();
  Music.start(song);
  Audio.sfx().click();
}

function finishSong() {
  if (G.state !== "playing") return;
  G.state = "results";
  Music.stop();

  const total = G.notes.length;
  const acc = accuracyOf(G.counts, total);
  const grade = gradeFor(acc);
  const fc = isFullCombo(G.counts);
  const ap = isAllPerfect(G.counts, total);
  const res = BestScores.submit(G.song.id, {
    name: "AAA",
    score: G.score,
    acc: Math.round(acc * 10) / 10,
    grade, fc, ap,
  });
  G.result = { acc, grade, fc, ap, isNew: res.isNew };

  Audio.sfx().clear();
  if (res.isNew) setTimeout(() => Audio.sfx().newBest(), 400);
  showResults();
}

function failSong() {
  if (G.state !== "playing") return;
  G.state = "fail";
  Music.stop();
  // Duck the music bus; Music.start() restores it for the next track.
  if (Audio.ctx && Audio.musicGain) {
    Audio.musicGain.gain.setTargetAtTime(0.0001, Audio.ctx.currentTime, 0.03);
  }
  Audio.sfx().fail();
  $("fail-song").textContent = G.song ? G.song.title.toUpperCase() : "";
  $("fail-score").textContent = G.score;
  showScreen("fail");
}

function togglePause() {
  if (G.state === "playing") {
    G.state = "paused";
    Music.pause();
    showScreen("pause");
  } else if (G.state === "paused") {
    G.state = "playing";
    Music.resume();
    hideOverlays();
  }
}

function quitToMenu() {
  Music.stop();
  if (Audio.ctx && Audio.musicGain) {
    Audio.musicGain.gain.setValueAtTime(0.22, Audio.ctx.currentTime);
  }
  G.state = "menu";
  G.song = null;
  G.notes = [];
  G.particles = [];
  G.rings = [];
  G.floaters = [];
  updateMenuCleared();
  showScreen("menu");
}

/* ------------------------------------------------------------------ HUD -- */
function updateMenuCleared() {
  const el = $("menu-cleared");
  if (!el) return;
  const campaignTotal = SONGS.filter((s) => !s.bonus).length;
  el.textContent = `TRACKS CLEARED ${BestScores.clearedCount()}/${campaignTotal}`;
}

function showResults() {
  const r = G.result;
  $("res-title").textContent = G.song.title.toUpperCase() + " CLEAR!";
  $("res-grade").textContent = r.grade;
  $("res-grade").className = "big grade grade-" + r.grade;
  $("res-score").textContent = G.score;
  $("res-acc").textContent = r.acc.toFixed(1) + "%";
  $("res-combo").textContent = G.maxCombo;
  $("res-perfect").textContent = G.counts.perfect;
  $("res-great").textContent = G.counts.great;
  $("res-good").textContent = G.counts.good;
  $("res-miss").textContent = G.counts.miss;
  $("res-empty").textContent = G.counts.empty;

  const flags = [];
  if (r.ap) flags.push("ALL PERFECT!");
  else if (r.fc) flags.push("FULL COMBO!");
  $("res-flags").textContent = flags.join(" ");
  $("res-flags").classList.toggle("hidden", flags.length === 0);

  $("res-new").classList.toggle("hidden", !r.isNew);
  $("res-entry").classList.toggle("hidden", !r.isNew);
  // NEXT only walks the campaign progression: hidden on bonus tracks, after
  // the last campaign track, or while the next campaign track is locked.
  const nextSong = SONGS[G.songIndex + 1];
  const hasNext = !G.song.bonus && !!nextSong && !nextSong.bonus &&
    BestScores.isUnlocked(G.songIndex + 1);
  $("btn-next").classList.toggle("hidden", !hasNext);
  if (r.isNew) {
    setTimeout(() => {
      const el = $("res-input");
      if (el && el.focus) el.focus();
    }, 100);
  }
  showScreen("results");
}

/* ------------------------------------------------------------- UI wiring -- */
function showScreen(name) {
  hideOverlays();
  $("overlay").classList.remove("hidden");
  const screen = $("screen-" + name);
  if (screen) screen.classList.remove("hidden");
}

function hideOverlays() {
  $("overlay").classList.add("hidden");
  document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));
}

function makeSongButton(song, i) {
  const unlocked = BestScores.isUnlocked(i);
  const best = BestScores.get(song.id);
  const btn = document.createElement("button");
  btn.className = "song-btn" + (unlocked ? "" : " locked");
  btn.style.setProperty("--song-color", song.color);
  const stars = "★".repeat(song.difficulty) + "☆".repeat(5 - song.difficulty);
  const bestText = best
    ? `BEST ${best.score} · ${best.grade}${best.fc ? " · FC" : ""}`
    : (unlocked ? "NOT PLAYED YET" : "🔒 CLEAR THE PREVIOUS TRACK");
  btn.innerHTML =
    `<span class="s-title">${escapeHtml(song.title)}</span>` +
    `<span class="s-sub">${escapeHtml(song.subtitle)}</span>` +
    `<span class="s-meta">${song.bpm} BPM · ${stars}</span>` +
    `<span class="s-best">${escapeHtml(bestText)}</span>`;
  if (unlocked) {
    btn.addEventListener("click", () => {
      Audio.init();
      startSong(i);
    });
  }
  return btn;
}

// Select screen: campaign tracks on the left, bonus tracks (always open) on
// the right. Bonus songs are appended at the end of SONGS so campaign indices
// and existing save data stay stable.
function buildSongList() {
  const list = $("song-list");
  const bonusList = $("bonus-list");
  list.innerHTML = "";
  bonusList.innerHTML = "";
  let bonusCount = 0;
  SONGS.forEach((song, i) => {
    const btn = makeSongButton(song, i);
    if (song.bonus) { bonusList.appendChild(btn); bonusCount++; }
    else list.appendChild(btn);
  });
  $("bonus-col").classList.toggle("hidden", bonusCount === 0);
}

// Generic score submit (rule 10): looks the initials input up by several
// possible IDs so results/fail/win screens can share one handler.
function submitScore() {
  const ids = ["res-input", "fail-input", "win-input", "hs-input", "score-input"];
  let input = null;
  for (const id of ids) {
    const el = $(id);
    if (el) { input = el; break; }
  }
  if (!input) input = document.querySelector("input");
  if (!input || !G.song || !G.result) return;
  const name = (input.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) || "AAA";
  BestScores.submit(G.song.id, {
    name,
    score: G.score,
    acc: Math.round(G.result.acc * 10) / 10,
    grade: G.result.grade,
    fc: G.result.fc,
    ap: G.result.ap,
  });
  G.result.isNew = false;
  $("res-entry").classList.add("hidden");
  $("res-new").classList.add("hidden");
  Audio.sfx().click();
}

function toggleMute() {
  Audio.setMuted(!Audio.muted);
  $("btn-mute").classList.toggle("muted", Audio.muted);
  $("btn-mute").textContent = Audio.muted ? "🔇" : "🔊";
}

function laneAtX(x) {
  for (let i = 0; i < CFG.LANES; i++) {
    if (x >= CFG.LANE_X[i] && x < CFG.LANE_X[i] + CFG.LANE_W) return i;
  }
  return null;
}

/* ---------------------------------------------------------------- input -- */
function initEvents() {
  document.addEventListener("keydown", (e) => {
    Audio.init();
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;   // typing initials
    if (e.key === "Enter" && tag === "BUTTON") return;   // rule 14

    const k = e.key.toLowerCase();
    const lane = CFG.KEY_LANES[k];
    if (lane !== undefined) {
      if (G.state === "playing") {
        e.preventDefault();
        G.lanePress[lane] = true;
        if (!e.repeat) hitLane(lane);
      }
      return;
    }
    if (k === "p" || k === "escape") { togglePause(); return; }
    if (k === "m") { toggleMute(); return; }
  });

  document.addEventListener("keyup", (e) => {
    const lane = CFG.KEY_LANES[e.key.toLowerCase()];
    if (lane !== undefined) G.lanePress[lane] = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    Audio.init();
    if (G.state !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (CFG.W / rect.width);
    const lane = laneAtX(x);
    if (lane == null) return;
    G.lanePress[lane] = true;
    hitLane(lane);
  });
  window.addEventListener("pointerup", () => {
    G.lanePress = [false, false, false, false];
  });

  $("btn-play").addEventListener("click", () => {
    Audio.init();
    Audio.sfx().click();
    G.state = "select";
    buildSongList();
    showScreen("select");
  });
  $("btn-select-back").addEventListener("click", () => {
    Audio.sfx().click();
    G.state = "menu";
    updateMenuCleared();
    showScreen("menu");
  });
  $("btn-pause").addEventListener("click", () => { Audio.init(); togglePause(); });
  $("btn-mute").addEventListener("click", () => { Audio.init(); toggleMute(); });
  $("btn-resume").addEventListener("click", () => { Audio.sfx().click(); togglePause(); });
  $("btn-restart").addEventListener("click", () => { Audio.sfx().click(); startSong(G.songIndex); });
  $("btn-quit").addEventListener("click", () => { Audio.sfx().click(); quitToMenu(); });
  $("btn-retry").addEventListener("click", () => { Audio.sfx().click(); startSong(G.songIndex); });
  $("btn-next").addEventListener("click", () => { Audio.sfx().click(); startSong(G.songIndex + 1); });
  $("btn-res-menu").addEventListener("click", () => { Audio.sfx().click(); quitToMenu(); });
  $("btn-fail-retry").addEventListener("click", () => { Audio.sfx().click(); startSong(G.songIndex); });
  $("btn-fail-quit").addEventListener("click", () => { Audio.sfx().click(); quitToMenu(); });
  $("res-form").addEventListener("submit", (e) => {
    e.preventDefault();
    submitScore();
  });
}

/* ------------------------------------------------------------- main loop -- */
function update(dt) {
  for (let i = 0; i < CFG.LANES; i++) {
    G.laneFlash[i] = Math.max(0, G.laneFlash[i] - dt * 4);
  }
  G.comboPulse = Math.max(0, G.comboPulse - dt * 5);
  updateEffects(dt);

  if (G.state !== "playing" || !G.song) return;
  Music.pump();
  const t = Music.songTime();

  // Auto-miss notes that slid past the good window (cursor walks the sorted
  // chart; judged notes are skipped so early hits out of order are safe).
  while (G.missCursor < G.notes.length) {
    const n = G.notes[G.missCursor];
    if (n.judged) { G.missCursor++; continue; }
    if (t > n.time + CFG.WIN_GOOD) {
      applyJudgement(n, "miss", t - n.time);
      G.missCursor++;
      if (G.state !== "playing") return;
      continue;
    }
    break;
  }

  if (t > songDuration(G.song) + 1.2) finishSong();
}

let lastTime = 0;
function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;
  update(dt);
  render(timestamp / 1000, dt);
  requestAnimationFrame(gameLoop);
}

/* ------------------------------------------------------------------ boot -- */
function boot() {
  resizeCanvas();
  initEvents();
  updateMenuCleared();
  showScreen("menu");

  // Backup scheduler pump so music keeps scheduling even if a frame is late
  // (the game loop also calls Music.pump() every frame).
  if (typeof setInterval === "function") {
    setInterval(() => Music.pump(), 40);
  }

  requestAnimationFrame(gameLoop);
}

boot();
