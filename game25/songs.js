/* ============================================================================
 * NEON BEAT — song data, chart generation and pure scoring helpers.
 *
 * The music is synthesized at runtime (see audio.js), so a song is just data:
 * a chord progression plus step patterns. The CHART (the notes you hit) is
 * generated from the same lead-pattern data the sequencer plays, which is why
 * what you hear is exactly what you hit — sample-accurate sync, no audio files.
 *
 * Pattern notation (whitespace-separated tokens, one per 16th note):
 *   lead: 32 tokens (2 bars) — "-" rest, "3" scale degree rel. to chord,
 *         "4+7" two degrees at once (a chord -> two lanes)
 *   bass: 16 tokens (1 bar)  — "-" rest, degree rel. to chord root
 *   drums: 16 tokens (1 bar)  — "-" rest, "x" hit, "X" accent
 *
 * This file is pure data + functions: no DOM, no Audio — it loads first and
 * is exercised headlessly by tools/chart-check.js.
 * ==========================================================================*/
"use strict";

const CFG = {
  W: 960,               // logical canvas width
  H: 600,               // logical canvas height
  LANES: 4,
  LANE_W: 120,
  LANE_GAP: 14,
  HIT_Y: 500,           // y of the hit line
  SPAWN_Y: -30,         // notes appear above this
  NOTE_H: 24,
  APPROACH: 1.5,        // seconds a note is visible before its hit time
  WIN_PERFECT: 0.045,   // judgement windows, seconds (absolute delta)
  WIN_GREAT: 0.09,
  WIN_GOOD: 0.14,
  HEALTH_START: 60,
  HEALTH_MAX: 100,
  COUNT_IN_BEATS: 4,
  MIN_LANE_GAP: 0.2,    // min seconds between two notes in the same lane
  GHOST_HP: 2,          // HP drain per ghost tap (x song drain) — anti-mash, rule 22
  KEY_LANES: {
    "d": 0, "f": 1, "j": 2, "k": 3,
    "arrowleft": 0, "arrowdown": 1, "arrowup": 2, "arrowright": 3,
  },
};
CFG.LANE_X = [];
{
  const total = CFG.LANES * CFG.LANE_W + (CFG.LANES - 1) * CFG.LANE_GAP;
  const x0 = Math.round((CFG.W - total) / 2);
  for (let i = 0; i < CFG.LANES; i++) CFG.LANE_X.push(x0 + i * (CFG.LANE_W + CFG.LANE_GAP));
}
CFG.LANES_TOTAL_W = CFG.LANES * CFG.LANE_W + (CFG.LANES - 1) * CFG.LANE_GAP;

const LANE_COLORS = ["#00f0ff", "#ff2d95", "#9d4dff", "#ffe14d"];
const SCALE = [0, 2, 3, 5, 7, 8, 10]; // natural minor

/* ------------------------------------------------------------- helpers -- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

// Scale degree (any integer, octaves wrap) -> MIDI note above `root`.
function degreeToMidi(root, deg) {
  const oct = Math.floor(deg / 7);
  const idx = ((deg % 7) + 7) % 7;
  return root + SCALE[idx] + 12 * oct;
}

/* --------------------------------------------------- pattern parsing -- */
function parseTokens(str, expected, what) {
  const tokens = str.split(/\s+/).filter(Boolean);
  if (tokens.length !== expected) {
    throw new Error(`${what}: expected ${expected} tokens, got ${tokens.length}`);
  }
  return tokens;
}

function parseLead(str, what) {
  return parseTokens(str, 32, what).map((tok) => {
    if (tok === "-") return null;
    const chord = tok.match(/^(\d+)\+(\d+)$/);
    if (chord) return [parseInt(chord[1], 10), parseInt(chord[2], 10)];
    if (/^\d+$/.test(tok)) return parseInt(tok, 10);
    throw new Error(`${what}: bad lead token "${tok}"`);
  });
}

function parseSteps(str, what) {
  return parseTokens(str, 16, what).map((tok) => {
    if (tok === "-") return null;
    if (/^\d+$/.test(tok)) return parseInt(tok, 10);
    throw new Error(`${what}: bad step token "${tok}"`);
  });
}

function parseDrums(str, what) {
  return parseTokens(str, 16, what).map((tok) => {
    if (tok === "-") return 0;
    if (tok === "x") return 1;
    if (tok === "X") return 2;
    throw new Error(`${what}: bad drum token "${tok}"`);
  });
}

function defineSong(def) {
  const id = def.id;
  const song = {
    id,
    title: def.title,
    subtitle: def.subtitle || "",
    bpm: def.bpm,
    bars: def.bars,
    root: def.root,
    leadOct: def.leadOct == null ? 12 : def.leadOct,
    difficulty: def.difficulty,
    drain: def.drain == null ? 1 : def.drain,
    bonus: !!def.bonus,   // bonus tracks: always unlocked, shown in the BONUS column
    seed: def.seed,
    color: def.color || "#00f0ff",
    progression: def.progression,
    lead: parseLead(def.lead, id + ".lead"),
    bass: parseSteps(def.bass, id + ".bass"),
    kick: parseDrums(def.kick, id + ".kick"),
    snare: parseDrums(def.snare, id + ".snare"),
    hat: parseDrums(def.hat, id + ".hat"),
    fill: def.fill ? { snare: parseDrums(def.fill, id + ".fill") } : null,
  };
  return song;
}

/* ------------------------------------------------------------- songs -- */
const SONGS = [
  defineSong({
    id: "first-light",
    title: "First Light",
    subtitle: "warm-up sunrise",
    bpm: 92, bars: 16, root: 57, leadOct: 12,
    difficulty: 1, drain: 0.5, seed: 101, color: "#00f0ff",
    progression: [0, 5, 2, 6], // Am F C G
    lead: `
      0 - - - 2 - - - 4 - - - 2 - - -
      4 - - - 2 - - - 0 - - - 2 - 0 -
    `,
    bass: `0 - - - 0 - - - 0 - - - 0 - 7 -`,
    kick:  `x - - - x - - - x - - - x - - -`,
    snare: `- - - - x - - - - - - - x - - -`,
    hat:   `x - x - x - x - x - x - x - x -`,
  }),
  defineSong({
    id: "neon-sunrise",
    title: "Neon Sunrise",
    subtitle: "sunset cruise",
    bpm: 110, bars: 18, root: 62, leadOct: 0,
    difficulty: 2, drain: 0.7, seed: 202, color: "#ff2d95",
    progression: [0, 5, 2, 6], // Dm Bb F C
    lead: `
      0 - 2 - 4 - 2 - 4 - 5 - 4 - 2 -
      0 - 2 - 4 - 5 - 4+7 - 5 - 4 - 2 -
    `,
    bass: `0 - 0 - 0 - 0 - 0 - 0 - 0 - 7 -`,
    kick:  `x - - - x - - - x - - - x - x -`,
    snare: `- - - - x - - - - - - - x - - -`,
    hat:   `x - x - x - x - x - x - x - x x`,
    fill:  `- - - - x - - - x - x - x x x X`,
  }),
  defineSong({
    id: "midnight-drive",
    title: "Midnight Drive",
    subtitle: "night highway",
    bpm: 128, bars: 24, root: 55, leadOct: 12,
    difficulty: 3, drain: 0.9, seed: 303, color: "#9d4dff",
    progression: [0, 6, 5, 4], // Gm F Eb D
    lead: `
      0 - 2 - 4 - 2 - 4 - 5 - 7 - 5 -
      4 - 2 0 2 - 4 - 2+5 - 4 - 2 - 0 2
    `,
    bass: `0 - 0 0 0 - 0 - 0 - 0 0 0 - 7 -`,
    kick:  `x - - x x - - - x - - x x - - -`,
    snare: `- - - - x - - - - - - - x - - x`,
    hat:   `x - x x x - x x x - x x x - x x`,
    fill:  `- - - - x - - - x x x - x X X X`,
  }),
  defineSong({
    id: "laser-grid",
    title: "Laser Grid",
    subtitle: "grid runner",
    bpm: 140, bars: 24, root: 59, leadOct: 12,
    difficulty: 4, drain: 1.0, seed: 404, color: "#ffe14d",
    progression: [0, 2, 5, 6], // Bm D G A
    lead: `
      0 2 4 2 5 4 2 0 4 5 7 5 4 2 0 2
      4 2 0 2 4 5 4 2 2+5 4 2 0 2 4 5 7
    `,
    bass: `0 - 0 - 0 0 0 - 0 - 0 - 0 0 7 -`,
    kick:  `x - - x x - x - x - - x x - x -`,
    snare: `- - - - x - - - - - x - x - - -`,
    hat:   `x x x x x x x x x x x x x x x x`,
    fill:  `- - x - x - x - x x x X X X X X`,
  }),
  defineSong({
    id: "overdrive",
    title: "Overdrive",
    subtitle: "final boss of the dancefloor",
    bpm: 160, bars: 32, root: 57, leadOct: 12,
    difficulty: 5, drain: 1.2, seed: 505, color: "#3dff8f",
    progression: [0, 5, 2, 6], // Am F C G
    lead: `
      0 2 4 5 7 - 4 2 0 2 4 5 4+7 - 4 2
      7 5 4 - 7 8 7 5 4+6 - 4 2 0 2 4 -
    `,
    bass: `0 0 0 - 0 0 0 - 0 0 0 - 0 0 7 7`,
    kick:  `x - x - x - x - x - x - x - x x`,
    snare: `- - - - x - - - - - - - x - x x`,
    hat:   `x x x x x x x x x x x x x x x x`,
    fill:  `- - x x x - x x x x X X X X X X`,
  }),
];

function songById(id) {
  for (const s of SONGS) if (s.id === id) return s;
  return null;
}

function songDuration(song) {
  return song.bars * 4 * (60 / song.bpm);
}

/* --------------------------------------------------- chart generation -- */
// One chart note per lead degree. Lane assignment is seeded (deterministic
// per song, so high scores are comparable) and constrained so a lane never
// repeats back-to-back and same-lane notes stay >= CFG.MIN_LANE_GAP apart.
function pickLane(rnd, prevLane, lastLaneTime, time) {
  for (let attempt = 0; attempt < 16; attempt++) {
    const lane = Math.floor(rnd() * CFG.LANES);
    if (lane === prevLane) continue;
    if (time - lastLaneTime[lane] < CFG.MIN_LANE_GAP) continue;
    return lane;
  }
  // Fallback: the eligible lane with the largest gap (never prevLane).
  let best = -1, bestGap = -Infinity;
  for (let lane = 0; lane < CFG.LANES; lane++) {
    if (lane === prevLane) continue;
    const gap = time - lastLaneTime[lane];
    if (gap > bestGap) { bestGap = gap; best = lane; }
  }
  return best < 0 ? (prevLane + 1) % CFG.LANES : best;
}

function buildChart(song) {
  const spb = 60 / song.bpm;
  const rnd = mulberry32(song.seed);
  const notes = [];
  const lastLaneTime = [-1e9, -1e9, -1e9, -1e9];
  let prevLane = -1;

  for (let bar = 0; bar < song.bars; bar++) {
    const chordDeg = song.progression[bar % song.progression.length];
    for (let s = 0; s < 16; s++) {
      const entry = song.lead[(bar % 2) * 16 + s];
      if (entry == null) continue;
      const time = (bar * 4 + s * 0.25) * spb;
      const degs = Array.isArray(entry) ? entry : [entry];
      for (const d of degs) {
        const lane = pickLane(rnd, prevLane, lastLaneTime, time);
        lastLaneTime[lane] = time;
        prevLane = lane;
        notes.push({
          time,
          lane,
          midi: degreeToMidi(song.root + song.leadOct, chordDeg + d),
          judged: false,
          result: null,
          hitDelta: 0,
        });
      }
    }
  }
  notes.sort((a, b) => (a.time - b.time) || (a.lane - b.lane));
  return notes;
}

/* --------------------------------------------------- scoring (pure) -- */
const JUDGE_POINTS = { perfect: 300, great: 200, good: 100, miss: 0 };
const JUDGE_ACC = { perfect: 1, great: 0.7, good: 0.4, miss: 0 };
const HEALTH_DELTA = { perfect: 2.5, great: 1.5, good: 0.5, miss: -5 };

function judgeTiming(delta) {
  const a = Math.abs(delta);
  if (a <= CFG.WIN_PERFECT) return "perfect";
  if (a <= CFG.WIN_GREAT) return "great";
  if (a <= CFG.WIN_GOOD) return "good";
  return "miss";
}

// 1x at combo 0, growing to 2x at combo 100+.
function comboMultiplier(combo) {
  return 1 + Math.min(Math.max(combo, 0), 100) / 100;
}

function accuracyOf(counts, totalNotes) {
  // Ghost taps (empty presses) add to the denominator — mashing tanks accuracy.
  const total = totalNotes + (counts.empty || 0);
  if (!total) return 0;
  const weighted =
    counts.perfect * JUDGE_ACC.perfect +
    counts.great * JUDGE_ACC.great +
    counts.good * JUDGE_ACC.good +
    counts.miss * JUDGE_ACC.miss;
  return (weighted / total) * 100;
}

function gradeFor(acc) {
  if (acc >= 95) return "S";
  if (acc >= 90) return "A";
  if (acc >= 80) return "B";
  if (acc >= 70) return "C";
  return "D";
}

function isFullCombo(counts) { return counts.miss === 0 && !counts.empty; }
function isAllPerfect(counts, total) {
  return total > 0 && counts.perfect === total && !counts.empty;
}
