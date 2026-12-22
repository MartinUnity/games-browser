/* ============================================================================
 * NEON BEAT — canvas rendering: background, visualizer, lanes, notes, HUD,
 * hit effects. All gameplay read-outs are drawn on canvas; DOM is only used
 * for the overlay screens (menu / select / pause / results / fail).
 * ==========================================================================*/
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let dpr = 1;

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(CFG.W * dpr);
  canvas.height = Math.round(CFG.H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resizeCanvas);

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const MONO = '"Consolas", "Courier New", monospace';
const JUDGE_COLORS = { perfect: "#00f0ff", great: "#3dff8f", good: "#ffe14d", miss: "#ff2d95" };

/* ------------------------------------------------------------ background -- */
function drawBackground(time) {
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.H);
  grad.addColorStop(0, "#0d0d1f");
  grad.addColorStop(0.5, "#0a0a14");
  grad.addColorStop(1, "#0f0a1f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.W, CFG.H);

  ctx.strokeStyle = "rgba(0, 240, 255, 0.03)";
  ctx.lineWidth = 1;
  const spacing = 40;
  const offset = (time * 10) % spacing;
  for (let x = -spacing + offset; x < CFG.W; x += spacing) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CFG.H); ctx.stroke();
  }
  for (let y = -spacing + offset; y < CFG.H; y += spacing) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CFG.W, y); ctx.stroke();
  }
}

/* ------------------------------------------------------------ visualizer -- */
function drawVisualizer(time) {
  const N = 64;
  const barW = CFG.W / N;
  const baseY = CFG.H - 4;
  const maxH = 46;
  let data = null;
  if (Audio.analyser && Audio.freqData && (G.state === "playing" || G.state === "paused")) {
    Audio.analyser.getByteFrequencyData(Audio.freqData);
    data = Audio.freqData;
  }
  for (let i = 0; i < N; i++) {
    let v;
    if (data) {
      v = data[i] / 255;
    } else {
      // Idle animation for menus (no analyser data yet).
      v = 0.08 + 0.06 * Math.sin(time * 2 + i * 0.35) + 0.04 * Math.sin(time * 3.7 + i * 0.13);
    }
    const h = Math.max(2, v * maxH);
    const hue = 190 + (i / N) * 90; // cyan -> purple
    ctx.fillStyle = `hsla(${hue}, 100%, 60%, ${data ? 0.5 : 0.25})`;
    ctx.fillRect(i * barW + 1, baseY - h, barW - 2, h);
  }
}

/* ---------------------------------------------------------------- lanes -- */
function noteY(noteTime, songTime) {
  return CFG.HIT_Y - ((noteTime - songTime) / CFG.APPROACH) * (CFG.HIT_Y - CFG.SPAWN_Y);
}

function drawLanes(time) {
  const songTime = Music.songTime();
  const spb = 60 / G.song.bpm;
  const x0 = CFG.LANE_X[0];
  const x1 = CFG.LANE_X[CFG.LANES - 1] + CFG.LANE_W;

  // Lane backgrounds + press flash
  for (let i = 0; i < CFG.LANES; i++) {
    const x = CFG.LANE_X[i];
    const grad = ctx.createLinearGradient(0, 60, 0, CFG.HIT_Y + 40);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.015)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0.05)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 60, CFG.LANE_W, CFG.HIT_Y - 20);

    const flash = G.laneFlash[i];
    if (flash > 0 || G.lanePress[i]) {
      ctx.fillStyle = LANE_COLORS[i];
      ctx.globalAlpha = 0.08 + 0.14 * Math.max(flash, G.lanePress[i] ? 0.6 : 0);
      ctx.fillRect(x, 60, CFG.LANE_W, CFG.HIT_Y - 20);
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = LANE_COLORS[i];
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 60); ctx.lineTo(x + 0.5, CFG.HIT_Y + 40);
    ctx.moveTo(x + CFG.LANE_W - 0.5, 60); ctx.lineTo(x + CFG.LANE_W - 0.5, CFG.HIT_Y + 40);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Beat lines scrolling with the music (bar lines brighter)
  const totalBeats = G.song.bars * 4;
  const b0 = Math.max(0, Math.floor((songTime - 0.3) / spb) - 1);
  const b1 = Math.min(totalBeats, Math.ceil((songTime + CFG.APPROACH) / spb) + 1);
  for (let b = b0; b <= b1; b++) {
    const y = noteY(b * spb, songTime);
    if (y < 60 || y > CFG.HIT_Y + 40) continue;
    const isBar = b % 4 === 0;
    ctx.strokeStyle = isBar ? "rgba(255, 255, 255, 0.14)" : "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = isBar ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x0, y); ctx.lineTo(x1, y);
    ctx.stroke();
  }

  // Hit line
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.shadowColor = "rgba(255, 255, 255, 0.4)";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(x0, CFG.HIT_Y); ctx.lineTo(x1, CFG.HIT_Y);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Receptors + key labels
  const keys = ["D", "F", "J", "K"];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < CFG.LANES; i++) {
    const x = CFG.LANE_X[i] + 10;
    const w = CFG.LANE_W - 20;
    const flash = Math.max(G.laneFlash[i], G.lanePress[i] ? 0.6 : 0);
    ctx.fillStyle = flash > 0 ? LANE_COLORS[i] : "rgba(255, 255, 255, 0.06)";
    ctx.globalAlpha = flash > 0 ? 0.25 + 0.45 * flash : 1;
    ctx.fillRect(x, CFG.HIT_Y - 9, w, 18);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = LANE_COLORS[i];
    ctx.lineWidth = 2;
    ctx.shadowColor = LANE_COLORS[i];
    ctx.shadowBlur = 6 + 10 * flash;
    ctx.strokeRect(x, CFG.HIT_Y - 9, w, 18);
    ctx.shadowBlur = 0;

    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = G.lanePress[i] ? LANE_COLORS[i] : "rgba(139, 147, 184, 0.8)";
    ctx.fillText(keys[i], CFG.LANE_X[i] + CFG.LANE_W / 2, CFG.HIT_Y + 32);
  }
}

/* ---------------------------------------------------------------- notes -- */
function drawNotes() {
  const songTime = Music.songTime();
  for (const note of G.notes) {
    if (note.judged) continue;
    const y = noteY(note.time, songTime);
    if (y < CFG.SPAWN_Y - CFG.NOTE_H || y > CFG.HIT_Y + 50) continue;
    const x = CFG.LANE_X[note.lane] + 12;
    const w = CFG.LANE_W - 24;
    const color = LANE_COLORS[note.lane];
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.globalAlpha = 0.95;
    ctx.fillRect(x, y - CFG.NOTE_H / 2, w, CFG.NOTE_H);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.fillRect(x + 3, y - CFG.NOTE_H / 2 + 3, w - 6, 4);
  }
}

/* ------------------------------------------------------------------ HUD -- */
function drawHud(time) {
  const songTime = Music.songTime();
  const spb = 60 / G.song.bpm;
  const duration = songDuration(G.song);

  // Progress bar (top edge)
  const frac = clamp(songTime / duration, 0, 1);
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fillRect(0, 0, CFG.W, 5);
  ctx.fillStyle = G.song.color;
  ctx.shadowColor = G.song.color;
  ctx.shadowBlur = 8;
  ctx.fillRect(0, 0, CFG.W * frac, 5);
  ctx.shadowBlur = 0;

  // Song title + accuracy (top left)
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = G.song.color;
  ctx.shadowColor = G.song.color;
  ctx.shadowBlur = 10;
  ctx.fillText(G.song.title.toUpperCase(), 24, 40);
  ctx.shadowBlur = 0;
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = "rgba(139, 147, 184, 0.9)";
  const judged = G.counts.perfect + G.counts.great + G.counts.good + G.counts.miss;
  const acc = judged ? accuracyOf(G.counts, judged) : 100;
  ctx.fillText(`ACC ${acc.toFixed(1)}%`, 24, 62);

  // Score (top left, under the title — the top-right corner belongs to the
  // DOM topbar, which stays fixed-size while canvas coordinates scale)
  ctx.textAlign = "left";
  ctx.font = `bold 32px ${MONO}`;
  ctx.fillStyle = "#eaf6ff";
  ctx.shadowColor = "rgba(0, 240, 255, 0.6)";
  ctx.shadowBlur = 10;
  ctx.fillText(String(G.score).padStart(6, "0"), 24, 102);
  ctx.shadowBlur = 0;

  // Combo (center)
  if (G.combo >= 2) {
    const scale = 1 + 0.25 * G.comboPulse;
    ctx.save();
    ctx.translate(CFG.W / 2, 205);
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold 56px ${MONO}`;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = G.song.color;
    ctx.shadowBlur = 18;
    ctx.fillText(String(G.combo), 0, 0);
    ctx.shadowBlur = 0;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = "rgba(139, 147, 184, 0.9)";
    ctx.fillText("COMBO", 0, 40);
    ctx.restore();
  }

  // Health bar (left, vertical — below the score read-out)
  const hx = 28, hy = 170, hh = 290, hw = 16;
  ctx.strokeStyle = "rgba(139, 147, 184, 0.4)";
  ctx.lineWidth = 1;
  ctx.strokeRect(hx, hy, hw, hh);
  const hFrac = clamp(G.health / CFG.HEALTH_MAX, 0, 1);
  const hColor = hFrac > 0.5 ? "#3dff8f" : hFrac > 0.25 ? "#ffe14d" : "#ff4d4d";
  ctx.fillStyle = hColor;
  ctx.shadowColor = hColor;
  ctx.shadowBlur = 10;
  ctx.fillRect(hx + 2, hy + hh - (hh - 4) * hFrac, hw - 4, (hh - 4) * hFrac);
  ctx.shadowBlur = 0;
  ctx.textAlign = "center";
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = "rgba(139, 147, 184, 0.9)";
  ctx.fillText("HP", hx + hw / 2, hy - 10);

  // Count-in / GO!
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (songTime < 0) {
    const n = Math.ceil(-songTime / spb);
    ctx.font = `bold 96px ${MONO}`;
    ctx.fillStyle = "#ffe14d";
    ctx.shadowColor = "#ffe14d";
    ctx.shadowBlur = 24;
    ctx.fillText(String(n), CFG.W / 2, 300);
    ctx.shadowBlur = 0;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = "rgba(139, 147, 184, 0.95)";
    ctx.fillText("GET READY", CFG.W / 2, 220);
  } else if (songTime < 0.35) {
    ctx.globalAlpha = 1 - songTime / 0.35;
    ctx.font = `bold 72px ${MONO}`;
    ctx.fillStyle = "#3dff8f";
    ctx.shadowColor = "#3dff8f";
    ctx.shadowBlur = 24;
    ctx.fillText("GO!", CFG.W / 2, 300);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

/* -------------------------------------------------------------- effects -- */
function drawRings() {
  for (const r of G.rings) {
    const k = r.life / r.maxLife;
    ctx.globalAlpha = k;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3 * k + 1;
    ctx.shadowColor = r.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r + (r.maxR - r.r) * (1 - k), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function drawParticles(particles) {
  for (const p of particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function drawFloatingTexts(texts) {
  for (const t of texts) {
    const alpha = t.life / t.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = t.color;
    ctx.font = `bold ${t.size}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = t.color;
    ctx.shadowBlur = 10;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

/* ------------------------------------------------------------ main draw -- */
function render(time, dt) {
  drawBackground(time);
  drawVisualizer(time);

  if ((G.state === "playing" || G.state === "paused") && G.song) {
    drawLanes(time);
    drawNotes();
    drawHud(time);
  }

  drawRings();
  drawParticles(G.particles);
  drawFloatingTexts(G.floaters);
}
