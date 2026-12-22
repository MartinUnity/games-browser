// Pure validation of game25 song data — loads songs.js plus every drop-in
// file in game25/songs/ into a minimal vm sandbox (no DOM), then checks chart
// generation, playability constraints and every scoring helper.
// Run: node tools/chart-check.js
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const DIR = path.resolve(__dirname, "..");
const sb = {
  Math, JSON, console, Object, Array, Number, String, Boolean, Set, Map,
  Error, TypeError, isNaN, parseInt, parseFloat,
};
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(DIR, "songs.js"), "utf8"), sb, { filename: "songs.js" });

// Drop-in song files (game25/songs/*.js) each push onto SONGS — load them in
// sorted filename order so results never depend on directory listing order.
const songsDir = path.join(DIR, "songs");
if (fs.existsSync(songsDir)) {
  for (const f of fs.readdirSync(songsDir).filter((f) => f.endsWith(".js")).sort()) {
    vm.runInContext(fs.readFileSync(path.join(songsDir, f), "utf8"), sb, { filename: "songs/" + f });
  }
}
const R = (expr) => vm.runInContext(expr, sb);

const SONGS = R("SONGS");
const CFG = R("CFG");
const buildChart = R("buildChart");
const songDuration = R("songDuration");
const judgeTiming = R("judgeTiming");
const comboMultiplier = R("comboMultiplier");
const accuracyOf = R("accuracyOf");
const gradeFor = R("gradeFor");
const isFullCombo = R("isFullCombo");
const isAllPerfect = R("isAllPerfect");
const midiToFreq = R("midiToFreq");
const degreeToMidi = R("degreeToMidi");
const parseLead = R("parseLead");
const parseDrums = R("parseDrums");
const songById = R("songById");

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`[${ok ? " ok " : "FAIL"}] ${name}${detail ? "  — " + detail : ""}`);
}

// Recompute expected chart times straight from the lead patterns — independent
// of buildChart's lane assignment, so a dropped/added note is caught.
function expectedNoteTimes(song) {
  const spb = 60 / song.bpm;
  const times = [];
  for (let bar = 0; bar < song.bars; bar++) {
    for (let s = 0; s < 16; s++) {
      const entry = song.lead[(bar % 2) * 16 + s];
      if (entry == null) continue;
      const degs = Array.isArray(entry) ? entry : [entry];
      for (let k = 0; k < degs.length; k++) {
        times.push(+((bar * 4 + s * 0.25) * spb).toFixed(6));
      }
    }
  }
  return times.sort((a, b) => a - b);
}

console.log(`validating ${SONGS.length} songs\n`);

for (const song of SONGS) {
  const chart = buildChart(song);
  const dur = songDuration(song);

  // determinism (high scores must be comparable across runs)
  check(`${song.id}: chart is deterministic`,
    JSON.stringify(chart) === JSON.stringify(buildChart(song)));

  // sorted by time, then lane
  let sorted = true;
  for (let i = 1; i < chart.length; i++) {
    const a = chart[i - 1], b = chart[i];
    if (b.time < a.time || (b.time === a.time && b.lane < a.lane)) { sorted = false; break; }
  }
  check(`${song.id}: notes sorted by (time, lane)`, sorted);

  // every chart note corresponds to a lead entry, none dropped or added
  const expected = expectedNoteTimes(song);
  const actual = chart.map((n) => +n.time.toFixed(6)).sort((a, b) => a - b);
  check(`${song.id}: chart matches lead pattern exactly (${actual.length} notes)`,
    JSON.stringify(actual) === JSON.stringify(expected),
    `expected ${expected.length}, got ${actual.length}`);

  // notes fit inside the song
  check(`${song.id}: notes within [0, duration)`,
    chart.length > 0 && chart[0].time >= 0 && chart[chart.length - 1].time < dur,
    `first ${chart[0] && chart[0].time.toFixed(2)}s, last ${chart[chart.length - 1] && chart[chart.length - 1].time.toFixed(2)}s of ${dur.toFixed(1)}s`);

  // playability: same-lane gap
  const byLane = [[], [], [], []];
  chart.forEach((n) => byLane[n.lane].push(n.time));
  let minGap = Infinity;
  byLane.forEach((arr) => {
    for (let i = 1; i < arr.length; i++) minGap = Math.min(minGap, arr[i] - arr[i - 1]);
  });
  check(`${song.id}: min same-lane gap >= 0.19s`, minGap >= 0.19, `min gap ${minGap.toFixed(3)}s`);

  // playability: at most 2 notes at once, distinct lanes
  let maxSimul = 0, dupLane = false;
  for (let i = 0; i < chart.length;) {
    let j = i;
    while (j < chart.length && chart[j].time === chart[i].time) j++;
    maxSimul = Math.max(maxSimul, j - i);
    const lanes = new Set(chart.slice(i, j).map((n) => n.lane));
    if (lanes.size !== j - i) dupLane = true;
    i = j;
  }
  check(`${song.id}: <=2 simultaneous notes, distinct lanes`, maxSimul <= 2 && !dupLane, `max simultaneous ${maxSimul}`);

  // all lanes used, sane size
  check(`${song.id}: all 4 lanes used`, byLane.every((arr) => arr.length > 0),
    byLane.map((arr) => arr.length).join("/"));
  check(`${song.id}: note count in [40, 600]`, chart.length >= 40 && chart.length <= 600, `${chart.length} notes`);
}

// lane geometry inside the canvas
check("lane geometry fits the canvas",
  CFG.LANE_X.length === 4 && CFG.LANE_X[0] >= 0 &&
  CFG.LANE_X[3] + CFG.LANE_W <= CFG.W,
  `x=${CFG.LANE_X.join(",")} w=${CFG.LANE_W}`);

// judgement windows: boundaries and symmetry
check("judgeTiming boundaries",
  judgeTiming(0) === "perfect" &&
  judgeTiming(0.045) === "perfect" &&
  judgeTiming(0.0451) === "great" &&
  judgeTiming(0.09) === "great" &&
  judgeTiming(0.0901) === "good" &&
  judgeTiming(0.14) === "good" &&
  judgeTiming(0.1401) === "miss");
check("judgeTiming symmetric for early hits",
  judgeTiming(-0.03) === "perfect" && judgeTiming(-0.07) === "great" &&
  judgeTiming(-0.12) === "good" && judgeTiming(-0.2) === "miss");

// combo multiplier
check("comboMultiplier 1x..2x",
  comboMultiplier(0) === 1 && comboMultiplier(50) === 1.5 &&
  comboMultiplier(100) === 2 && comboMultiplier(500) === 2 && comboMultiplier(-5) === 1);

// accuracy math
check("accuracyOf all perfect = 100",
  accuracyOf({ perfect: 10, great: 0, good: 0, miss: 0 }, 10) === 100);
check("accuracyOf all miss = 0",
  accuracyOf({ perfect: 0, great: 0, good: 0, miss: 10 }, 10) === 0);
check("accuracyOf mixed math",
  Math.abs(accuracyOf({ perfect: 1, great: 1, good: 1, miss: 1 }, 4) - 52.5) < 1e-9,
  String(accuracyOf({ perfect: 1, great: 1, good: 1, miss: 1 }, 4)));

// grades
check("gradeFor boundaries",
  gradeFor(95) === "S" && gradeFor(94.9) === "A" && gradeFor(90) === "A" &&
  gradeFor(89.9) === "B" && gradeFor(80) === "B" && gradeFor(79.9) === "C" &&
  gradeFor(70) === "C" && gradeFor(69.9) === "D");

// combo flags
check("isFullCombo / isAllPerfect",
  isFullCombo({ miss: 0 }) === true && isFullCombo({ miss: 1 }) === false &&
  isAllPerfect({ perfect: 5 }, 5) === true && isAllPerfect({ perfect: 4 }, 5) === false);

// anti-mash (rule 22): ghost taps — presses with no note in the window —
// count against accuracy and the combo flags. Against the pre-fix code the
// first and third checks below FAIL (empty presses were free).
check("accuracyOf counts ghost taps in the denominator",
  Math.abs(accuracyOf({ perfect: 10, great: 0, good: 0, miss: 0, empty: 10 }, 10) - 50) < 1e-9,
  String(accuracyOf({ perfect: 10, great: 0, good: 0, miss: 0, empty: 10 }, 10)));
check("accuracyOf without an empty field is unchanged (backward compat)",
  accuracyOf({ perfect: 10, great: 0, good: 0, miss: 0 }, 10) === 100 &&
  Math.abs(accuracyOf({ perfect: 1, great: 1, good: 1, miss: 1 }, 4) - 52.5) < 1e-9);
check("isFullCombo / isAllPerfect require zero ghost taps",
  isFullCombo({ miss: 0, empty: 2 }) === false &&
  isFullCombo({ miss: 0, empty: 0 }) === true &&
  isFullCombo({ miss: 0 }) === true &&
  isAllPerfect({ perfect: 5, empty: 1 }, 5) === false &&
  isAllPerfect({ perfect: 5, empty: 0 }, 5) === true &&
  isAllPerfect({ perfect: 5 }, 5) === true);

// pitch helpers
check("midiToFreq(69) = 440", Math.abs(midiToFreq(69) - 440) < 1e-9);
check("degreeToMidi octave wrap",
  degreeToMidi(57, 0) === 57 && degreeToMidi(57, 7) === 69 && degreeToMidi(57, -1) === 55);

// pattern parsers really validate (mutation-style: bad input must throw)
let threw = 0;
try { parseLead("0 - -", "bad"); } catch (e) { threw++; }
try { parseLead(Array(33).fill("0").join(" "), "bad"); } catch (e) { threw++; }
try { parseLead(Array(32).fill("x").join(" "), "bad"); } catch (e) { threw++; }
try { parseDrums(Array(16).fill("q").join(" "), "bad"); } catch (e) { threw++; }
check("pattern parsers reject bad input (4 cases)", threw === 4, `${threw}/4 threw`);

// song lookup
check("songById finds all songs, null for unknown",
  SONGS.every((s) => songById(s.id) === s) && songById("nope") === null);

// drop-in safety: duplicate ids would collide in localStorage bests
check("song ids are unique",
  new Set(SONGS.map((s) => s.id)).size === SONGS.length,
  SONGS.map((s) => s.id).join(", "));

console.log(failures ? `\n${failures} FAILURES` : "\nALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
