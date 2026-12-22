// Anti-mash regression test for game25 (Neon Beat) — run: node tools/mash-check.js
//
// Guards the exploit reported 2026-12-22: press+release all four lane keys
// (D F J K) as fast as possible without looking at the screen and every track
// is cleared. Root cause: empty presses were free, so mash rate alone put a
// press inside every note's +/-140 ms window (same-lane notes are >= 0.2 s
// apart) and nothing punished the extra presses.
//
// Drives the REAL game scripts through tools/harness.js and asserts:
//   1. ghost-tap unit behavior — a mid-song press with no note in the window
//      breaks combo, drains HP (CFG.GHOST_HP x track drain), increments
//      counts.empty and counts in the accuracy denominator; count-in presses
//      and presses after the last note was judged stay free; the pointer
//      path penalizes the same way;
//   2. blind mash bots (all 4 keys every 60 ms and every 200 ms) FAIL all
//      5 tracks — they may never reach "results";
//   3. a timed bot (each note pressed at its exact time via real key events)
//      still clears all 5 tracks at 100% accuracy with zero ghost taps —
//      the fix must not punish legitimate play.
//
// Mutation evidence: against the pre-fix code this tool FAILS (mashers clear
// every track, ghost taps are free); against the fixed code it passes.
"use strict";
const path = require("path");
const createHarness = require("./harness");

const h = createHarness(path.resolve(__dirname, ".."), { quiet: true });
const R = h.R;

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`[${ok ? " ok " : "FAIL"}] ${name}${detail ? "  — " + detail : ""}`);
}

const KEYS = ["d", "f", "j", "k"];
const BESTS_KEY = "neon-beat-bests-v1";
const empty = () => R("G.counts.empty") || 0; // pre-fix code has no empty field

function unlockAll() {
  const map = {};
  for (const s of R("SONGS")) {
    map[s.id] = { name: "AAA", score: 1, acc: 0, grade: "D", fc: false, ap: false };
  }
  h.store.set(BESTS_KEY, JSON.stringify(map));
}

// Press+release all four lanes once — what a masher does each cycle.
function mashOnce() {
  for (const k of KEYS) { h.key(k, true); h.key(k, false); }
}

// Pointer path: dispatch pointerdown on the canvas at a lane's center.
function pointerDown(lane) {
  const x = R("CFG.LANE_X")[lane] + R("CFG.LANE_W") / 2;
  const el = h.getEl("game");
  (el._listeners.pointerdown || []).forEach((fn) => fn({ clientX: x, clientY: 500 }));
}

// Hit every note at its exact time through the real key path. With
// finish=false the song is left mid-flight (state "playing", all notes
// judged); with finish=true it runs to the results screen.
function playTimed(trackIndex, finish) {
  R("startSong")(trackIndex);
  h.frame(1);
  const st = R("Music.startTime");
  const notes = R("G.notes").map((n) => ({ time: n.time, lane: n.lane }));
  let i = 0;
  while (i < notes.length) {
    const t = notes[i].time;
    h.setAudioTime(st + t);
    let j = i;
    while (j < notes.length && notes[j].time === t) {
      h.key(KEYS[notes[j].lane], true);
      h.key(KEYS[notes[j].lane], false);
      j++;
    }
    i = j;
    h.frame(1);
  }
  if (finish) {
    h.setAudioTime(st + R("songDuration")(R("G.song")) + 2);
    h.frame(3);
  }
  return { st, notes };
}

// One full song with a bot mashing all 4 lanes every `interval` seconds,
// never looking at the screen. Returns the end state.
function runMashBot(trackIndex, interval) {
  R("startSong")(trackIndex);
  const st = R("Music.startTime");
  const dur = R("songDuration")(R("G.song"));
  let t = -1.0, guard = 0; // start inside the count-in (>= 1.5 s on every track)
  while (R("G.state") === "playing" && t < dur + 3 && guard++ < 20000) {
    h.setAudioTime(st + t);
    mashOnce();
    h.frame(1);
    t += interval;
  }
  return { state: R("G.state"), t, counts: R("G.counts"), health: R("G.health") };
}

console.log("game25 anti-mash checks (this tool FAILS against pre-fix code)\n");

// ---------- boot ----------
h.frame(4);
check("no load/frame errors after boot", h.errors.length === 0, h.errors.slice(0, 3).join(" | "));

// ---------- 1a. count-in presses stay free (preservation) ----------
unlockAll();
R("startSong")(0);
h.frame(1);
const st1 = R("Music.startTime");
h.setAudioTime(st1 - 1.0);
const hpCountIn = R("G.health");
mashOnce();
check("count-in mashing stays free (no ghost tap, no HP loss)",
  empty() === 0 && R("G.health") === hpCountIn,
  `empty=${empty()} hp=${R("G.health")}/${hpCountIn}`);

// ---------- 1b. mid-song ghost tap is penalized (mutation) ----------
R("startSong")(0);
h.frame(1);
const stB = R("Music.startTime");
const notesB = R("G.notes").map((n) => ({ time: n.time, lane: n.lane }));
for (let k = 0; k < 2; k++) { // build a combo with two on-time hits
  h.setAudioTime(stB + notesB[k].time);
  h.key(KEYS[notesB[k].lane], true);
  h.key(KEYS[notesB[k].lane], false);
  h.frame(1);
}
check("setup: combo built from two on-time hits", R("G.combo") === 2, `combo=${R("G.combo")}`);

// find a mid-song instant where lane 0 has no note within +/-WIN_GOOD
const win = R("CFG.WIN_GOOD");
const lane0Times = notesB.filter((n) => n.lane === 0).map((n) => n.time);
let ghostT = null;
for (let k = 0; k + 1 < lane0Times.length; k++) {
  const gap = lane0Times[k + 1] - lane0Times[k];
  const mid = (lane0Times[k] + lane0Times[k + 1]) / 2;
  if (gap > 2 * win + 0.1 && mid > notesB[1].time + 0.3) { ghostT = mid; break; }
}
check("setup: found a note-free instant in lane 0", ghostT !== null,
  `t=${ghostT === null ? "none" : ghostT.toFixed(2)}`);

const hpBefore = R("G.health");
const scoreBefore = R("G.score");
const drain = R("G.song.drain");
const ghostHp = R("CFG.GHOST_HP");
h.setAudioTime(stB + ghostT);
h.key("d", true); h.key("d", false);
check("ghost tap breaks the combo", R("G.combo") === 0, `combo=${R("G.combo")}`);
check("ghost tap drains HP by GHOST_HP x track drain",
  Math.abs(R("G.health") - Math.max(0, hpBefore - ghostHp * drain)) < 1e-9,
  `hp ${hpBefore.toFixed(2)} -> ${R("G.health").toFixed(2)} (GHOST_HP=${ghostHp}, drain=${drain})`);
check("ghost tap increments counts.empty", empty() === 1, `empty=${empty()}`);
check("ghost tap leaves the score unchanged", R("G.score") === scoreBefore,
  `score=${R("G.score")}`);

// accuracy denominator must include the ghost tap
const c1 = R("G.counts");
const JA = R("JUDGE_ACC");
const weighted1 = c1.perfect * JA.perfect + c1.great * JA.great + c1.good * JA.good + c1.miss * JA.miss;
const expectedAcc = weighted1 / (R("G.notes.length") + c1.empty) * 100; // raw: NaN pre-fix -> FAIL
const actualAcc = R("accuracyOf")(c1, R("G.notes.length"));
check("ghost tap counts in the accuracy denominator",
  Math.abs(actualAcc - expectedAcc) < 1e-9,
  `acc=${actualAcc.toFixed(3)} expected=${expectedAcc.toFixed(3)}`);

// pointer path penalizes the same way
h.setAudioTime(stB + ghostT);
pointerDown(0);
check("pointer ghost tap penalizes too (counts.empty == 2)", empty() === 2, `empty=${empty()}`);

// ---------- 1c. presses after the last note are free again (preservation) ----------
unlockAll();
const timed = playTimed(0, false);
const lastT = timed.notes[timed.notes.length - 1].time;
h.setAudioTime(timed.st + lastT + 0.5); // past the last note, before song end
h.frame(1);
check("setup: still playing after the last note", R("G.state") === "playing", R("G.state"));
const hpEnd = R("G.health");
const emptyEnd = empty();
mashOnce();
pointerDown(1);
check("presses after the last note are free",
  empty() === emptyEnd && R("G.health") === hpEnd,
  `empty=${empty()} hp=${R("G.health")}/${hpEnd}`);

// ---------- 2. blind mash bots must FAIL every track (mutation) ----------
unlockAll();
for (const interval of [0.06, 0.2]) {
  for (let track = 0; track < R("SONGS").length; track++) {
    const title = R("SONGS")[track].title;
    const r = runMashBot(track, interval);
    check(`mash bot @${Math.round(interval * 1000)}ms FAILS "${title}"`,
      r.state === "fail" && (r.counts.empty || 0) > 0,
      `state=${r.state} t=${r.t.toFixed(1)}s empty=${r.counts.empty} miss=${r.counts.miss} hp=${Number(r.health).toFixed(1)}`);
  }
}

// ---------- 3. legitimate timed play still clears every track (preservation) ----------
unlockAll();
for (let track = 0; track < R("SONGS").length; track++) {
  const title = R("SONGS")[track].title;
  playTimed(track, true);
  const total = R("G.notes.length");
  const c = R("G.counts");
  const res = R("G.result");
  check(`timed bot CLEARS "${title}" (S, 100% acc, no ghost taps)`,
    R("G.state") === "results" && !!res && res.grade === "S" &&
    Math.abs(res.acc - 100) < 1e-9 && (c.empty || 0) === 0 && c.perfect === total,
    `state=${R("G.state")} grade=${res && res.grade} acc=${res && res.acc.toFixed(2)} empty=${c.empty} perfect=${c.perfect}/${total}`);
}

// ---------- summary ----------
check("no harness errors in entire run", h.errors.length === 0, h.errors.slice(0, 5).join(" | "));
console.log(failures ? `\n${failures} FAILURES` : "\nALL CHECKS PASSED");
process.exit(failures || h.errors.length ? 1 : 0);
